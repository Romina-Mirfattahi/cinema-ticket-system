from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from decimal import Decimal
from threading import Barrier
from unittest.mock import patch

from django.db import connections
from django.utils import timezone
from rest_framework.test import APITestCase, APITransactionTestCase

from . import sales
from .models import Booking, Cinema, Hall, Movie, Payment, Seat, Showtime, User


class Fixtures:
    def setUp(self):
        self.user = User.objects.create_user('buyer')
        self.staff = User.objects.create_user('manager', is_staff=True)
        self.client.force_authenticate(self.user)
        self.hall = Hall.objects.create(cinema=Cinema.objects.create(name='Cinema'), name='Hall', capacity=2)
        self.seat = Seat.objects.create(hall=self.hall, row='A', number=1)
        self.other = Seat.objects.create(hall=self.hall, row='A', number=2)
        now = timezone.now()
        self.show = Showtime.objects.create(
            movie=Movie.objects.create(title='Film', duration=80, release_date=now.date()),
            hall=self.hall, start_time=now + timedelta(days=1),
            end_time=now + timedelta(days=1, hours=2), price=100,
        )

    def reserve(self, *seats):
        return self.client.post('/api/bookings/', {'showtime': self.show.pk, 'seats': seats}, format='json')

    def hold(self):
        response = self.reserve(self.seat.pk)
        self.assertEqual(response.status_code, 201, response.data)
        return '/api/bookings/{}/'.format(response.data['id'])


class SaleTests(Fixtures, APITestCase):
    def test_owner_cannot_rewrite_or_erase_sale(self):
        url = self.hold()
        receipt = self.client.post(url + 'pay/').data
        self.assertEqual(receipt, self.client.post(url + 'pay/').data)
        self.assertEqual(Payment.objects.count(), 1)
        self.assertEqual(self.client.patch(url, {'seats': [self.other.pk]}).status_code, 405)
        self.assertEqual(self.client.delete(url).status_code, 405)
        self.client.force_authenticate(self.staff)
        self.assertEqual(self.client.delete(f'/api/movies/{self.show.movie_id}/').status_code, 409)
        self.assertEqual(self.client.patch(f'/api/seats/{self.seat.pk}/', {'number': 9}).status_code, 400)
        self.assertEqual(self.client.get(url).data['payment_id'], receipt['payment_id'])

    def test_other_customer_has_no_access(self):
        url = self.hold()
        self.client.force_authenticate(User.objects.create_user('other'))
        self.assertEqual(self.client.get(url).status_code, 404)
        self.assertEqual(self.client.post(url + 'pay/').status_code, 404)

    def test_expiry_without_read_and_cancel(self):
        url = self.hold()
        Booking.objects.update(expires_at=timezone.now())
        self.assertEqual(self.reserve(self.seat.pk).status_code, 201)
        self.assertEqual(self.client.post(url + 'pay/').status_code, 409)
        cart = self.client.get('/api/bookings/cart/').data
        self.assertEqual(len(cart), 1)
        self.assertEqual(cart[0]['seats_detail'][0]['row'], 'A')
        self.assertEqual(self.client.post('/api/bookings/{}/cancel/'.format(cart[0]['id'])).status_code, 200)
        self.hold()

    def test_invalid_or_conflicting_selection(self):
        self.assertEqual(self.reserve(self.seat.pk, self.seat.pk).status_code, 400)
        self.hold()
        self.assertEqual(self.reserve(self.other.pk, self.seat.pk).status_code, 409)
        self.assertEqual(Booking.objects.count(), 1)
        Showtime.objects.update(start_time=timezone.now())
        self.assertEqual(self.reserve(self.other.pk).status_code, 400)

    def test_failed_confirmation_rolls_back_payment(self):
        self.hold()
        with patch.object(Booking, 'save', side_effect=RuntimeError), self.assertRaises(RuntimeError):
            sales.finish(Booking.objects.get().pk, pay=True)
        self.assertFalse(Payment.objects.exists())
        self.assertEqual(Booking.objects.get().status, 'pending')

    def test_staff_cannot_promote_or_reset_privileged_account(self):
        self.client.force_authenticate(self.staff)
        url = f'/api/users/{self.staff.pk}/'
        self.assertEqual(self.client.patch(url, {'is_superuser': True}).status_code, 403)
        self.assertEqual(self.client.patch(f'/api/users/{self.user.pk}/', {'is_staff': True}).status_code, 400)
        self.assertFalse(User.objects.get(pk=self.staff.pk).is_superuser)

    def test_schedule_capacity_and_input(self):
        self.client.force_authenticate(self.staff)
        data = dict(movie=self.show.movie_id, hall=self.hall.pk, price=100,
                    start_time=self.show.start_time, end_time=self.show.end_time)
        self.assertEqual(self.client.post('/api/showtimes/', data).status_code, 400)
        data.update(start_time=self.show.end_time)
        self.assertEqual(self.client.post('/api/showtimes/', data).status_code, 400)
        data.update(end_time=self.show.end_time + timedelta(hours=2))
        self.assertEqual(self.client.post('/api/showtimes/', data).status_code, 201)
        self.assertEqual(self.client.post('/api/seats/', dict(hall=self.hall.pk, row='B', number=1)).status_code, 400)
        self.assertEqual(self.client.get('/api/movies/by-genre/?limit=bad').status_code, 400)

    def test_contact_password_and_logout(self):
        self.client.force_authenticate(None)
        data = dict(username='new', email='new@example.org', phone='09123456789', password='1')
        self.assertEqual(self.client.post('/api/register/', data).status_code, 400)
        data['password'] = 'Example-Pass-835!'
        self.assertEqual(self.client.post('/api/register/', data).status_code, 201)
        self.assertEqual(User.objects.get(username='new').phone_number, data['phone'])
        tokens = self.client.post('/api/login/', data).data
        body = {'refresh': tokens['refresh']}
        self.assertEqual(self.client.post('/api/logout/', body).status_code, 200)
        self.assertEqual(self.client.post('/api/token/refresh/', body).status_code, 401)


class ConcurrentSales(Fixtures, APITransactionTestCase):
    def test_competing_buyers_and_retried_payment(self):
        self.seat.seat_type = 'vip'
        self.seat.price_extra = Decimal('25.50')
        self.seat.save()
        if connections['default'].creation.is_in_memory_db(connections['default'].settings_dict['NAME']):
            self.skipTest('Run with a file-backed SQLite test database to exercise writer locks')
        gate = Barrier(2)

        def compete(user):
            try:
                gate.wait(timeout=10)
                return sales.reserve(user, self.show, [self.seat]).pk
            except sales.Conflict:
                return None
            finally:
                connections.close_all()

        def pay(pk):
            try:
                gate.wait(timeout=10)
                return sales.finish(pk, pay=True).pk
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as pool:
            outcomes = list(pool.map(compete, [self.user, self.staff]))
            self.assertEqual(outcomes.count(None), 1)
            receipts = list(pool.map(pay, [Booking.objects.get().pk] * 2))
            self.assertEqual(receipts[0], receipts[1])
            self.assertEqual(Payment.objects.count(), 1)
            self.assertEqual(Booking.objects.get().total_price, Decimal('125.50'))
            self.assertEqual(Payment.objects.get().amount, Decimal('125.50'))
