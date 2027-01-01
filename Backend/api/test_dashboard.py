from datetime import datetime, timedelta, timezone as dt_timezone
from decimal import Decimal
from unittest.mock import patch

from rest_framework.test import APITestCase

from .models import Booking, BookingSeat, Payment, Refund, Review, WalletEntry
from .tests import Fixtures


class DashboardTests(Fixtures, APITestCase):
    def test_staff_booking_week_matches_dashboard_tehran_dates(self):
        now = datetime(2026, 12, 19, 16, tzinfo=dt_timezone.utc)
        start = datetime(2026, 12, 12, 20, 30, tzinfo=dt_timezone.utc)
        included = Booking.objects.create(user=self.user, showtime=self.show, status='confirmed')
        older = Booking.objects.create(user=self.user, showtime=self.show, status='confirmed')
        Booking.objects.filter(pk=included.pk).update(created_at=start)
        Booking.objects.filter(pk=older.pk).update(created_at=start - timedelta(seconds=1))
        self.client.force_authenticate(self.staff)

        with patch('api.dashboard.timezone.now', return_value=now):
            filtered = self.client.get('/api/bookings/?range=week&page=1').data
            all_bookings = self.client.get('/api/bookings/').data
            dashboard = self.client.get('/api/admin/dashboard/?range=week').data

        self.assertEqual(filtered['count'], dashboard['statuses']['confirmed'])
        self.assertEqual([row['id'] for row in filtered['results']], [included.pk])
        self.assertEqual(datetime.fromisoformat(filtered['results'][0]['created_at']), start)
        self.assertEqual(all_bookings['count'], 2)

    def test_dashboard_is_staff_only_and_range_is_validated(self):
        self.assertEqual(self.client.get('/api/admin/dashboard/').status_code, 403)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get('/api/admin/dashboard/').status_code, 401)
        self.client.force_authenticate(self.staff)
        self.assertEqual(self.client.get('/api/admin/dashboard/?range=bad').status_code, 400)

    def test_real_receipts_and_effective_expiry_without_writes(self):
        booking = Booking.objects.create(user=self.user, showtime=self.show, total_price=999, status='confirmed')
        Payment.objects.create(booking=booking, amount=Decimal('125.50'), status='Success')
        Payment.objects.create(booking=booking, amount=999, status='Failed')
        expired = Booking.objects.create(user=self.user, showtime=self.show, expires_at=self.show.start_time - timedelta(days=2))
        Review.objects.create(user=self.user, movie=self.show.movie, rating=4, text='Pending')
        self.client.force_authenticate(self.staff)
        response = self.client.get('/api/admin/dashboard/')
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(Decimal(response.data['revenue']), Decimal('125.50'))
        self.assertEqual(sum(Decimal(day['amount']) for day in response.data['trend']), Decimal('125.50'))
        self.assertEqual(response.data['statuses']['confirmed'], 1)
        self.assertEqual(response.data['statuses']['expired'], 1)
        self.assertEqual(response.data['pending_reviews'], 1)
        self.assertIsNone(response.data['occupancy'])
        expired.refresh_from_db()
        self.assertEqual(expired.status, 'pending')

    def test_trend_uses_tehran_midnight_and_search_matches_movies(self):
        booking = Booking.objects.create(user=self.user, showtime=self.show, status='confirmed')
        receipt = Payment.objects.create(booking=booking, amount=10, status='Success')
        Payment.objects.filter(pk=receipt.pk).update(created_at=datetime(2026, 12, 10, 21, 0, tzinfo=dt_timezone.utc))
        self.client.force_authenticate(self.staff)
        with patch('api.dashboard.timezone.now', return_value=datetime(2026, 12, 11, 10, 0, tzinfo=dt_timezone.utc)):
            response = self.client.get('/api/admin/dashboard/?range=week')
        self.assertEqual(response.data['trend'][-1], {'date': '2026-12-11', 'amount': '10'})
        self.assertEqual(self.client.get('/api/movies/?search=Film').data[0]['id'], self.show.movie_id)
        self.assertEqual(self.client.get('/api/movies/?search=not-a-film').data, [])

    def test_sales_transactions_include_refunds_from_older_bookings(self):
        now = datetime(2026, 12, 19, 16, tzinfo=dt_timezone.utc)
        old_booking = Booking.objects.create(user=self.user, showtime=self.show, status='canceled')
        new_booking = Booking.objects.create(user=self.user, showtime=self.show, status='confirmed')
        original = Payment.objects.create(booking=old_booking, amount=130000, status='Success')
        paid = Payment.objects.create(booking=new_booking, amount=260000, status='Success')
        failed = Payment.objects.create(booking=new_booking, amount=999, status='Failed')
        refund = Refund.objects.create(booking=old_booking, payment=original, amount=117000, penalty=13000)
        topup = WalletEntry.objects.create(user=self.user, kind='topup', amount=100000)
        Payment.objects.filter(pk=original.pk).update(created_at=now - timedelta(days=8))
        Payment.objects.filter(pk__in=[paid.pk, failed.pk]).update(created_at=now - timedelta(minutes=1))
        Refund.objects.filter(pk=refund.pk).update(created_at=now - timedelta(minutes=2))
        WalletEntry.objects.filter(pk=topup.pk).update(created_at=now - timedelta(minutes=3))
        self.client.force_authenticate(self.staff)

        with patch('api.dashboard.timezone.now', return_value=now):
            week = self.client.get('/api/admin/dashboard/?range=week').data
            month = self.client.get('/api/admin/dashboard/?range=month').data

        self.assertEqual(
            [(row['kind'], row['booking_id'], row['movie'], Decimal(row['amount'])) for row in week['transactions']],
            [
                ('payment', new_booking.pk, self.show.movie.title, Decimal('260000')),
                ('refund', old_booking.pk, self.show.movie.title, Decimal('-117000')),
            ],
        )
        self.assertEqual(Decimal(week['paid']), Decimal('260000'))
        self.assertEqual(Decimal(week['refunded']), Decimal('117000'))
        self.assertEqual(Decimal(week['revenue']), Decimal('143000'))
        self.assertEqual(sum(Decimal(day['amount']) for day in week['trend']), Decimal(week['revenue']))
        self.assertEqual(len(month['transactions']), 3)
        self.assertEqual(Decimal(month['revenue']), Decimal('273000'))

    def test_today_program_and_occupancy_use_registered_seats(self):
        now = datetime(2026, 12, 11, 8, 0, tzinfo=dt_timezone.utc)
        self.show.start_time = now + timedelta(hours=1)
        self.show.end_time = now + timedelta(hours=3)
        self.show.save()
        booking = Booking.objects.create(user=self.user, showtime=self.show, status='confirmed', total_price=100)
        Booking.objects.filter(pk=booking.pk).update(created_at=now - timedelta(hours=1))
        BookingSeat.objects.create(booking=booking, seat=self.seat)
        self.client.force_authenticate(self.staff)
        with patch('api.dashboard.timezone.now', return_value=now):
            response = self.client.get('/api/admin/dashboard/')
        self.assertEqual(response.data['today_shows'], 1)
        self.assertEqual(response.data['occupancy'], 50)
        self.assertEqual(response.data['upcoming_today'][0]['capacity'], 2)
        self.assertEqual(response.data['upcoming_today'][0]['occupied'], 1)
