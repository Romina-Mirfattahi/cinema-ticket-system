from datetime import timedelta
from decimal import Decimal
from uuid import uuid4
from unittest.mock import patch
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

from django.utils import timezone
from django.db import connections
from rest_framework.test import APITestCase, APITransactionTestCase

from .models import Booking, Discount, Payment, Refund, Ticket, User, WalletEntry
from .tests import Fixtures


class WalletTests(Fixtures, APITestCase):
    def topup(self, amount=1000, key=None):
        return self.client.post('/api/wallet/', {'amount': amount, 'key': str(key or uuid4())})

    def test_topup_once_and_private_ledger(self):
        key = uuid4()
        self.assertEqual(self.topup(key=key).status_code, 200)
        self.assertEqual(self.topup(key=key).status_code, 200)
        self.assertEqual(WalletEntry.objects.count(), 1)
        self.assertEqual(self.topup(2000, key).status_code, 409)
        self.assertEqual(self.topup(-1).status_code, 400)
        self.assertEqual(self.topup('NaN').status_code, 400)
        self.assertEqual(self.client.get('/api/wallet/').data['balance'], '1000.00')
        self.client.force_authenticate(User.objects.create_user('other-wallet'))
        data = self.client.get('/api/wallet/').data
        self.assertEqual(data['balance'], '0.00')
        self.assertEqual(data['count'], 0)

    def test_wallet_payment_atomic_and_retry(self):
        url = self.hold()
        self.assertEqual(self.client.post(url+'pay/', {'method':'wallet'}).status_code, 409)
        self.assertEqual(Payment.objects.count(), 0)
        self.assertEqual(Ticket.objects.count(), 0)
        self.topup()
        first = self.client.post(url+'pay/', {'method':'wallet'})
        self.assertEqual(first.status_code, 200)
        self.assertEqual(self.client.post(url+'pay/', {'method':'wallet'}).data, first.data)
        self.assertEqual(self.client.get('/api/wallet/').data['balance'], '900.00')
        self.assertEqual(WalletEntry.objects.filter(kind='payment').count(), 1)
        self.client.force_authenticate(self.staff)
        self.assertEqual(self.client.post(url+'pay/', {'method':'wallet'}).status_code, 403)

    def test_refund_discounted_receipt_not_gross_and_invalidate_ticket(self):
        url = self.hold()
        now = timezone.now()
        Discount.objects.create(code='SAVE', kind='fixed', value=20, starts_at=now-timedelta(hours=1), ends_at=now+timedelta(days=2))
        self.client.post(url+'pay/', {'discount_code':'SAVE'})
        quote = self.client.get(url+'refund-quote/')
        self.assertEqual(quote.data['refund_amount'], '72.00')
        self.assertEqual(quote.data['penalty'], '8.00')
        first = self.client.post(url+'cancel/')
        self.assertEqual(first.status_code, 200)
        self.assertEqual(self.client.post(url+'cancel/').data, first.data)
        self.assertEqual(self.client.get('/api/wallet/').data['balance'], '72.00')
        self.assertEqual(Refund.objects.count(), 1)
        self.assertEqual(WalletEntry.objects.filter(kind='refund').count(), 1)
        self.assertEqual(self.client.get(url+'ticket/').status_code, 409)
        self.assertEqual(self.client.post(url+'pay/').status_code, 409)
        self.assertEqual(self.reserve(self.seat.pk).status_code, 201)
        booking = self.client.get(url).data
        self.assertTrue(booking['refund_info']['refunded'])
        self.client.force_authenticate(self.staff)
        dashboard = self.client.get('/api/admin/dashboard/?range=week').data
        self.assertEqual(Decimal(dashboard['revenue']), Decimal('8'))
        self.assertEqual(sum(Decimal(day['amount']) for day in dashboard['trend']), Decimal('8'))

    def test_refund_boundary_used_and_owner(self):
        url = self.hold()
        self.client.post(url+'pay/')
        with patch('api.wallet.timezone.now', return_value=self.show.start_time-timedelta(hours=2)):
            self.assertEqual(self.client.get(url+'refund-quote/').status_code, 200)
        with patch('api.wallet.timezone.now', return_value=self.show.start_time-timedelta(hours=2)+timedelta(microseconds=1)):
            self.assertEqual(self.client.post(url+'cancel/').status_code, 409)
        Ticket.objects.update(used_at=timezone.now())
        self.assertEqual(self.client.post(url+'cancel/').status_code, 409)
        Ticket.objects.update(used_at=None)
        self.client.force_authenticate(User.objects.create_user('not-owner'))
        self.assertEqual(self.client.post(url+'cancel/').status_code, 404)
        self.assertEqual(Refund.objects.count(), 0)

    def test_pending_cancellation_has_no_refund(self):
        url = self.hold()
        self.assertEqual(self.client.post(url+'cancel/').status_code, 200)
        self.assertEqual(self.client.post(url+'cancel/').status_code, 200)
        self.assertEqual(Refund.objects.count(), 0)
        self.assertEqual(WalletEntry.objects.count(), 0)


class WalletRaceTests(Fixtures, APITransactionTestCase):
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

    def test_balance_cannot_be_spent_twice(self):
        from . import sales
        from .wallet import balance
        from rest_framework.exceptions import APIException
        self.show.price = 700
        self.show.save()
        one = sales.reserve(self.user, self.show, [self.seat])
        two = sales.reserve(self.user, self.show, [self.other])
        WalletEntry.objects.create(user=self.user, kind='topup', amount=1000)
        def pay(pk):
            try:
                sales.finish(pk, pay=True, method='wallet')
                return 'ok'
            except APIException:
                return 'denied'
        self.assertCountEqual(self.race([lambda: pay(one.pk), lambda: pay(two.pk)]), ['ok', 'denied'])
        self.assertEqual(balance(self.user.pk), Decimal('300'))
        self.assertEqual(Payment.objects.count(), 1)
        self.assertEqual(WalletEntry.objects.filter(kind='payment').count(), 1)

    def test_simultaneous_refund_credits_once(self):
        from . import sales
        from .wallet import balance, cancel
        booking = sales.reserve(self.user, self.show, [self.seat])
        sales.finish(booking.pk, pay=True)
        self.race([lambda: cancel(booking.pk, self.user), lambda: cancel(booking.pk, self.user)])
        self.assertEqual(Refund.objects.count(), 1)
        self.assertEqual(WalletEntry.objects.filter(kind='refund').count(), 1)
        self.assertEqual(balance(self.user.pk), Decimal('90'))
