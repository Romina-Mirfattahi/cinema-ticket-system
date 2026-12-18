from datetime import timedelta
from decimal import Decimal

from django.utils import timezone
from rest_framework.test import APITestCase

from .models import Booking, BookingSeat, Payment, Seat, Showtime
from .tests import Fixtures


class SeatLayoutTests(Fixtures, APITestCase):
    def setUp(self):
        super().setUp()
        self.hall.capacity = 30
        self.hall.map_rows = 4
        self.hall.map_columns = 6
        self.hall.save()
        for column, seat in enumerate([self.seat, self.other], 1):
            seat.map_row, seat.map_column = 1, column
            seat.save()
        self.map_url = f'/api/showtimes/{self.show.pk}/seat-map/'
        self.suggest_url = f'/api/showtimes/{self.show.pk}/suggest-seats/'

    def test_server_prices_and_immutable_sale_snapshot(self):
        self.seat.seat_type = 'vip'
        self.seat.price_extra = Decimal('25.50')
        self.seat.save()
        response = self.client.post('/api/bookings/', {'showtime': self.show.pk, 'seats': [self.seat.pk, self.other.pk], 'total_price': '1'}, format='json')
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(Decimal(response.data['total_price']), Decimal('225.50'))
        self.assertEqual(BookingSeat.objects.get(seat=self.seat).unit_price, Decimal('125.50'))
        self.seat.price_extra = 999
        self.seat.seat_type = 'standard'
        self.seat.save()
        Showtime.objects.filter(pk=self.show.pk).update(price=300)
        url = f"/api/bookings/{response.data['id']}/"
        self.assertEqual(self.client.post(url + 'pay/').status_code, 200)
        self.assertEqual(Payment.objects.get().amount, Decimal('225.50'))
        item = next(item for item in self.client.get(url).data['line_items'] if item['seat_id'] == self.seat.pk)
        self.assertEqual(item, {'seat_id': self.seat.pk, 'unit_price': '125.50', 'seat_type': 'vip'})

    def test_capacity_holds_expiry_and_blocked_seats(self):
        self.other.is_active = False
        self.other.save()
        self.assertEqual(self.reserve(self.other.pk).status_code, 400)
        self.assertEqual(self.client.get(self.map_url).data['available_count'], 1)
        self.hold()
        self.assertEqual(self.client.get(self.map_url).data['available_count'], 0)
        self.assertEqual(self.client.get(f'/api/showtimes/{self.show.pk}/').data['remaining_seats'], 0)
        Booking.objects.update(expires_at=timezone.now() - timedelta(seconds=1))
        self.assertEqual(self.client.get(self.map_url).data['available_count'], 1)
        self.assertEqual(self.reserve(self.seat.pk).status_code, 201)

    def test_suggestion_prefers_center_and_never_crosses_aisle(self):
        group = [Seat.objects.create(hall=self.hall, row='C', number=column, map_row=3, map_column=column) for column in range(1, 7)]
        self.hall.aisle_after = [3]
        self.hall.save()
        response = self.client.get(self.suggest_url, {'count': 2})
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data['seat_ids'], [group[1].pk, group[2].pk])
        self.assertFalse(Booking.objects.exists())
        Seat.objects.exclude(pk__in=[group[2].pk, group[3].pk]).update(is_active=False)
        self.assertEqual(self.client.get(self.suggest_url, {'count': 2}).status_code, 409)
        self.assertEqual(self.client.get(self.suggest_url, {'count': 0}).status_code, 400)
        self.assertEqual(self.client.get(self.suggest_url, {'count': 11}).status_code, 400)

    def test_suggestion_filters_type_and_reservation_rechecks_conflicts(self):
        self.seat.seat_type = 'accessible'
        self.seat.save()
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get(self.map_url).status_code, 200)
        self.assertEqual(self.client.get(self.suggest_url, {'count': 1, 'type': 'accessible'}).data['seat_ids'], [self.seat.pk])
        self.assertEqual(self.client.get(self.suggest_url, {'count': 1, 'type': 'vip'}).status_code, 409)
        self.client.force_authenticate(self.staff)
        self.assertEqual(self.reserve(self.seat.pk).status_code, 201)
        self.client.force_authenticate(self.user)
        self.assertEqual(self.reserve(self.seat.pk).status_code, 409)

    def test_admin_validates_positions_dimensions_and_historic_identity(self):
        self.assertEqual(self.client.patch(f'/api/seats/{self.seat.pk}/', {'price_extra': 10}).status_code, 403)
        self.client.force_authenticate(self.staff)
        self.assertEqual(self.client.patch(f'/api/seats/{self.seat.pk}/', {'map_column': 7}).status_code, 400)
        self.assertEqual(self.client.patch(f'/api/seats/{self.seat.pk}/', {'map_column': 2}).status_code, 400)
        self.assertEqual(self.client.patch(f'/api/seats/{self.seat.pk}/', {'price_extra': -1}).status_code, 400)
        self.assertEqual(self.client.patch(f'/api/halls/{self.hall.pk}/', {'map_columns': 1}).status_code, 400)
        for aisles in [[6], [1, 1], ['2'], {'x': 2}]:
            self.assertEqual(self.client.patch(f'/api/halls/{self.hall.pk}/', {'aisle_after': aisles}, format='json').status_code, 400)
        self.hold()
        self.assertEqual(self.client.patch(f'/api/seats/{self.seat.pk}/', {'map_row': 2}).status_code, 400)
        self.assertEqual(self.client.patch(f'/api/seats/{self.seat.pk}/', {'is_active': False}).status_code, 400)

    def test_legacy_seat_creation_and_old_array_endpoint(self):
        self.client.force_authenticate(self.staff)
        result = self.client.post('/api/seats/', {'hall': self.hall.pk, 'row': 'A', 'number': 3})
        self.assertEqual(result.status_code, 201, result.data)
        self.assertEqual(result.data['map_column'], 3)
        self.assertEqual(self.client.post('/api/seats/', {'hall': self.hall.pk, 'row': 'A', 'number': 3}).status_code, 400)
        self.assertIsInstance(self.client.get(f'/api/showtimes/{self.show.pk}/seats/').data, list)
