"""Read-only administrator overview, with Tehran calendar boundaries."""
from collections import defaultdict
from datetime import datetime, time, timedelta
from decimal import Decimal
from zoneinfo import ZoneInfo

from django.db.models import Case, CharField, Count, F, Q, Sum, Value, When
from django.utils import timezone
from rest_framework import serializers
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Booking, BookingSeat, Cinema, Movie, Payment, Review, Showtime, Refund
from .sales import current_status, occupied


def tehran_period_start(now, days):
    zone = ZoneInfo('Asia/Tehran')
    return datetime.combine(now.astimezone(zone).date() - timedelta(days=days - 1), time.min, tzinfo=zone)


def transaction_rows(queryset, kind):
    return queryset.annotate(kind=Value(kind), movie=F('booking__showtime__movie__title')).values(
        'id', 'booking_id', 'kind', 'movie', 'amount', 'created_at',
    )


class DashboardView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        period = serializers.ChoiceField(choices=['week', 'month', 'year']).run_validation(request.query_params.get('range', 'week'))
        days = {'week': 7, 'month': 30, 'year': 365}[period]
        now = timezone.now()
        start = tehran_period_start(now, days)
        zone = start.tzinfo
        midnight = start + timedelta(days=days - 1)
        payments = Payment.objects.filter(status='Success', created_at__gte=start, created_at__lt=now)
        refunds = Refund.objects.filter(created_at__gte=start, created_at__lt=now)
        rows = transaction_rows(payments, 'payment').union(
            transaction_rows(refunds, 'refund'), all=True
        ).order_by('-created_at', 'kind', '-id')
        totals = {'payment': Decimal('0.00'), 'refund': Decimal('0.00')}
        daily = defaultdict(Decimal)
        transactions = []
        for row in rows:
            amount = row['amount']
            kind = row['kind']
            totals[kind] += amount
            day = row['created_at'].astimezone(zone).date()
            signed_amount = -amount if kind == 'refund' else amount
            daily[day] += signed_amount
            transactions.append({**row, 'amount': str(signed_amount)})
        paid = totals['payment']
        refunded = totals['refund']
        revenue = paid - refunded
        previous = Payment.objects.filter(status='Success', created_at__gte=start - timedelta(days=days), created_at__lt=now - timedelta(days=days)).aggregate(total=Sum('amount'))['total'] or Decimal('0.00')
        previous -= Refund.objects.filter(created_at__gte=start - timedelta(days=days), created_at__lt=now - timedelta(days=days)).aggregate(total=Sum('amount'))['total'] or Decimal('0.00')
        growth = round((revenue - previous) * 100 / abs(previous), 1) if previous else None
        trend = []
        for i in range(days):
            day = start.date() + timedelta(days=i)
            amount = format(daily[day].normalize(), 'f') if day in daily else '0.00'
            trend.append({'date': day.isoformat(), 'amount': amount})
        bookings = Booking.objects.filter(created_at__gte=start, created_at__lt=now)
        expired = Q(status='pending') & (Q(expires_at__isnull=True) | Q(expires_at__lte=now) | Q(showtime__start_time__lte=now))
        states = bookings.annotate(effective=Case(When(expired, then=Value('expired')), default=F('status'), output_field=CharField())).values('effective').annotate(count=Count('id'))
        statuses = {value: 0 for value in ['confirmed', 'pending', 'canceled', 'expired']}
        statuses.update({row['effective']: row['count'] for row in states})
        today_shows = Showtime.objects.filter(start_time__gte=midnight, start_time__lt=midnight + timedelta(days=1))
        capacity = sum(today_shows.annotate(registered=Count('hall__seats', distinct=True)).values_list('registered', flat=True))
        sold = BookingSeat.objects.filter(booking__showtime__in=today_shows, booking__status='confirmed').values('booking__showtime_id', 'seat_id').distinct().count()
        recent = []
        for booking in Booking.objects.select_related('user', 'showtime__movie', 'showtime__hall__cinema').order_by('-created_at', '-id')[:5]:
            recent.append({'id': booking.id, 'movie': booking.showtime.movie.title,
                           'poster': request.build_absolute_uri(booking.showtime.movie.poster.url) if booking.showtime.movie.poster else None,
                           'customer': booking.user.get_full_name() or booking.user.username,
                           'start_time': booking.showtime.start_time.isoformat(), 'amount': str(booking.total_price),
                           'status': current_status(booking, now)})
        upcoming = []
        for show in today_shows.filter(start_time__gt=now).select_related('movie', 'hall').order_by('start_time', 'id')[:3]:
            active = show.hall.seats.filter(is_active=True)
            total = active.count()
            available = active.exclude(pk__in=occupied(show, now).values('seat_id')).count()
            upcoming.append({'id': show.id, 'movie': show.movie.title, 'hall': show.hall.name,
                             'start_time': show.start_time.isoformat(), 'capacity': total, 'occupied': total - available})
        return Response({'range': period, 'from': start.isoformat(), 'server_time': now.isoformat(),
                         'revenue': str(revenue), 'paid': str(paid), 'refunded': str(refunded), 'transactions': transactions,
                         'previous_revenue': str(previous), 'revenue_growth': growth,
                         'statuses': statuses, 'trend': trend, 'today_shows': today_shows.count(),
                         'occupancy': round(sold * 100 / capacity, 1) if capacity else None,
                         'recent_bookings': recent, 'upcoming_today': upcoming,
                         'pending_reviews': Review.objects.filter(status='pending').count(),
                         'catalog': {'movies': Movie.objects.count(), 'cinemas': Cinema.objects.count()}})
