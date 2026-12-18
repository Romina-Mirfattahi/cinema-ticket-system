"""Read-only administrator overview, with Tehran calendar boundaries."""
from datetime import datetime, time, timedelta
from decimal import Decimal
from zoneinfo import ZoneInfo

from django.db.models import Case, CharField, Count, F, Q, Sum, Value, When
from django.db.models.functions import TruncDate
from django.utils import timezone
from rest_framework import serializers
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Booking, BookingSeat, Cinema, Movie, Payment, Review, Showtime, Refund
from .sales import current_status, occupied


class DashboardView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        period = serializers.ChoiceField(choices=['week', 'month', 'year']).run_validation(request.query_params.get('range', 'week'))
        days = {'week': 7, 'month': 30, 'year': 365}[period]
        zone = ZoneInfo('Asia/Tehran')
        now = timezone.now()
        today = now.astimezone(zone).date()
        midnight = datetime.combine(today, time.min, tzinfo=zone)
        start = midnight - timedelta(days=days - 1)
        payments = Payment.objects.filter(status='Success', created_at__gte=start, created_at__lt=now)
        revenue = payments.aggregate(total=Sum('amount'))['total'] or Decimal('0.00')
        refunds = Refund.objects.filter(created_at__gte=start, created_at__lt=now)
        refunded = refunds.aggregate(total=Sum('amount'))['total'] or Decimal('0.00')
        revenue -= refunded
        previous = Payment.objects.filter(status='Success', created_at__gte=start - timedelta(days=days), created_at__lt=now - timedelta(days=days)).aggregate(total=Sum('amount'))['total'] or Decimal('0.00')
        previous -= Refund.objects.filter(created_at__gte=start - timedelta(days=days), created_at__lt=now - timedelta(days=days)).aggregate(total=Sum('amount'))['total'] or Decimal('0.00')
        growth = round((revenue - previous) * 100 / abs(previous), 1) if previous else None
        daily = {row['day']: row['total'] for row in payments.annotate(day=TruncDate('created_at', tzinfo=zone)).values('day').annotate(total=Sum('amount'))}
        for row in refunds.annotate(day=TruncDate('created_at', tzinfo=zone)).values('day').annotate(total=Sum('amount')):
            daily[row['day']] = daily.get(row['day'], Decimal('0.00')) - row['total']
        trend = [{'date': (start.date() + timedelta(days=i)).isoformat(), 'amount': str(daily.get(start.date() + timedelta(days=i), Decimal('0.00')))} for i in range(days)]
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
                         'revenue': str(revenue), 'refunded': str(refunded), 'previous_revenue': str(previous), 'revenue_growth': growth,
                         'statuses': statuses, 'trend': trend, 'today_shows': today_shows.count(),
                         'occupancy': round(sold * 100 / capacity, 1) if capacity else None,
                         'recent_bookings': recent, 'upcoming_today': upcoming,
                         'pending_reviews': Review.objects.filter(status='pending').count(),
                         'catalog': {'movies': Movie.objects.count(), 'cinemas': Cinema.objects.count()}})
