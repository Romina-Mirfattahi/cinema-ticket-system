from datetime import timedelta
from decimal import Decimal
from unittest.mock import patch
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

from django.utils import timezone
from django.db import connections
from rest_framework.test import APITestCase, APITransactionTestCase

from .models import AuditEvent, Booking, Cinema, CinemaAccess, Discount, Payment, Ticket, User
from .tests import Fixtures


class TicketingTests(Fixtures, APITestCase):
    def discount(self, **overrides):
        now = timezone.now()
        values = dict(code='CINEMA10', kind='percent', value=10, starts_at=now - timedelta(hours=1),
                      ends_at=now + timedelta(days=2), usage_limit=2, per_user_limit=1)
        values.update(overrides)
        return Discount.objects.create(**values)

    def test_quote_payment_snapshot_and_idempotence(self):
        discount = self.discount(max_amount=7)
        url = self.hold()
        self.assertEqual(self.client.post(url + 'discount-quote/', {'code': 'cinema10'}).data['payable'], '93.00')
        result = self.client.post(url + 'pay/', {'discount_code': discount.code})
        self.assertEqual(result.status_code, 200, result.data)
        self.assertEqual(self.client.post(url + 'pay/', {'discount_code': 'OTHER'}).data, result.data)
        booking = Booking.objects.get(pk=url.split('/')[-2])
        self.assertEqual(booking.total_price, Decimal('100'))
        self.assertEqual(booking.discount_amount, Decimal('7'))
        self.assertEqual(Payment.objects.get().amount, Decimal('93'))
        self.assertEqual(Ticket.objects.count(), 1)

        discount.value = 90
        discount.save()
        booking.refresh_from_db()
        self.assertEqual(booking.discount_amount, Decimal('7'))

    def test_discount_expiry_limits_and_server_recheck(self):
        discount = self.discount()
        url = self.hold()
        self.assertEqual(self.client.post(url + 'discount-quote/', {'code': discount.code}).status_code, 200)
        discount.active = False
        discount.save()
        self.assertEqual(self.client.post(url + 'pay/', {'discount_code': discount.code}).status_code, 400)
        self.assertEqual(Payment.objects.count(), 0)
        discount.active, discount.value, discount.kind = True, 200, 'fixed'
        discount.save()
        self.assertEqual(self.client.post(url + 'pay/', {'discount_code': discount.code}).status_code, 200)
        self.assertEqual(Payment.objects.get().amount, 0)
        other_url = self.reserve(self.other.pk).data['id']
        self.assertEqual(self.client.post(f'/api/bookings/{other_url}/pay/', {'discount_code': discount.code}).status_code, 400)

    def test_ownership_pending_pdf_and_qr(self):
        url = self.hold()
        self.assertEqual(self.client.get(url + 'ticket/').status_code, 409)
        self.client.post(url + 'pay/')
        ticket = self.client.get(url + 'ticket/')
        self.assertEqual(ticket.status_code, 200)
        self.assertIn('<svg', ticket.data['qr_svg'])
        pdf = self.client.get(url + 'ticket/?output=pdf')
        self.assertEqual(pdf.status_code, 200)
        self.assertTrue(pdf.content.startswith(b'%PDF'))
        self.assertEqual(pdf['Cache-Control'], 'no-store')
        self.client.force_authenticate(User.objects.create_user('stranger'))
        self.assertEqual(self.client.get(url + 'ticket/').status_code, 404)

    def test_scoped_admission_time_and_single_use(self):
        url = self.hold()
        self.client.post(url + 'pay/')
        ticket = Ticket.objects.get()
        code = str(ticket.code)
        self.assertEqual(self.client.post('/api/admission/', {'code': code}).status_code, 403)
        gate = User.objects.create_user('gate')
        access = CinemaAccess.objects.create(user=gate, cinema=Cinema.objects.create(name='Other'), role='admission')
        self.client.force_authenticate(gate)
        self.assertEqual(self.client.post('/api/admission/', {'code': code}).status_code, 404)
        access.cinema = self.hall.cinema
        access.save()
        self.assertEqual(self.client.post('/api/admission/', {'code': code}).status_code, 409)
        with patch('api.ticketing.timezone.now', return_value=self.show.start_time):
            preview = self.client.post('/api/admission/', {'code': code})
            self.assertEqual(preview.status_code, 200)
            ticket.refresh_from_db()
            self.assertIsNone(ticket.used_at)
            self.assertEqual(self.client.post('/api/admission/', {'code': code, 'consume': True}).status_code, 200)
            self.assertEqual(self.client.post('/api/admission/', {'code': code, 'consume': True}).status_code, 409)
        ticket.refresh_from_db()
        self.assertEqual(ticket.used_by, gate)
        self.assertEqual(AuditEvent.objects.filter(action='ticket.admit').count(), 1)

    def test_discount_admin_validation_and_permissions(self):
        self.assertEqual(self.client.get('/api/discounts/').status_code, 403)
        self.client.force_authenticate(self.staff)
        now = timezone.now()
        data = dict(code='newcode', kind='percent', value=101, minimum=0,
                    starts_at=now.isoformat(), ends_at=(now + timedelta(days=1)).isoformat())
        self.assertEqual(self.client.post('/api/discounts/', data).status_code, 400)
        data['value'] = 20
        created = self.client.post('/api/discounts/', data)
        self.assertEqual(created.status_code, 201, created.data)
        self.assertEqual(created.data['code'], 'NEWCODE')
        self.assertEqual(self.client.post('/api/discounts/', data).status_code, 400)
        self.assertEqual(AuditEvent.objects.filter(action='discount.create').count(), 1)

    def test_legacy_paid_ticket_created_once(self):
        url = self.hold()
        booking = Booking.objects.get()
        booking.status = 'confirmed'
        booking.save()
        Payment.objects.create(booking=booking, amount=100, status='Success')
        first = self.client.get(url + 'ticket/').data['code']
        self.assertEqual(self.client.get(url + 'ticket/').data['code'], first)
        self.assertEqual(Ticket.objects.count(), 1)


class TicketingRaceTests(Fixtures, APITransactionTestCase):
    def race(self, actions):
        barrier = Barrier(len(actions))
        def run(action):
            try:
                barrier.wait()
                return action()
            finally:
                connections.close_all()
        with ThreadPoolExecutor(max_workers=len(actions)) as pool:
            return list(pool.map(run, actions))

    def test_last_discount_use_cannot_be_spent_twice(self):
        from . import sales
        from .sales import Conflict
        from rest_framework.exceptions import APIException
        now = timezone.now()
        discount = Discount.objects.create(code='LAST', kind='fixed', value=10, starts_at=now-timedelta(days=1),
                                           ends_at=now+timedelta(days=1), usage_limit=1, per_user_limit=2)
        one = sales.reserve(self.user, self.show, [self.seat])
        two = sales.reserve(self.user, self.show, [self.other])
        def pay(pk):
            try:
                sales.finish(pk, pay=True, discount_code=discount.code)
                return 'ok'
            except (APIException, Conflict):
                return 'denied'
        self.assertCountEqual(self.race([lambda: pay(one.pk), lambda: pay(two.pk)]), ['ok', 'denied'])
        self.assertEqual(Payment.objects.count(), 1)

    def test_simultaneous_admission_consumes_once(self):
        from . import sales
        from rest_framework.test import APIClient
        booking = sales.reserve(self.user, self.show, [self.seat])
        sales.finish(booking.pk, pay=True)
        code = str(Ticket.objects.get().code)
        def admit():
            client = APIClient()
            client.force_authenticate(self.staff)
            return client.post('/api/admission/', {'code': code, 'consume': True}).status_code
        with patch('api.ticketing.timezone.now', return_value=self.show.start_time):
            self.assertCountEqual(self.race([admit, admit]), [200, 409])
        self.assertEqual(AuditEvent.objects.filter(action='ticket.admit').count(), 1)
