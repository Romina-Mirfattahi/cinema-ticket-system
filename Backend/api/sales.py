"""Sale transitions run inside SQLite IMMEDIATE transactions or lock the parent row."""
from datetime import timedelta
from decimal import Decimal

from django.conf import settings
from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from rest_framework.exceptions import APIException, ValidationError
from rest_framework.generics import get_object_or_404

from .models import Booking, BookingSeat, Payment, Seat, Showtime


class Conflict(APIException):
    status_code = 409
    default_code = 'conflict'


def live_holds(now):
    return Booking.objects.filter(status='pending', expires_at__gt=now, showtime__start_time__gt=now)


def occupied(showtime, now):
    return BookingSeat.objects.filter(booking__showtime=showtime).filter(
        Q(booking__status='confirmed') | Q(booking__in=live_holds(now))
    )


def current_status(booking, now):
    if booking.status == 'pending' and (
        not booking.expires_at or booking.expires_at <= now or booking.showtime.start_time <= now
    ):
        return 'expired'
    return booking.status


def expire_holds(bookings, now):
    return bookings.filter(status='pending').exclude(pk__in=live_holds(now)).update(status='expired')


@transaction.atomic
def reserve(user, showtime, seats):
    showtime = get_object_or_404(Showtime.objects.select_for_update(), pk=showtime.pk)
    ids = [seat.pk for seat in seats]
    if not ids or len(ids) != len(set(ids)):
        raise ValidationError({'seats': 'حداقل یک صندلی انتخاب کنید و شماره تکراری نفرستید.'})
    current_seats = list(Seat.objects.select_for_update().filter(hall=showtime.hall, pk__in=ids).order_by('pk'))
    if len(current_seats) != len(ids):
        raise ValidationError({'seats': 'صندلی‌ها باید متعلق به سالن سانس باشند.'})
    if any(not seat.is_active for seat in current_seats):
        raise ValidationError({'seats': 'صندلی غیرفعال قابل رزرو نیست.'})
    now = timezone.now()
    if showtime.start_time <= now or showtime.end_time <= showtime.start_time or showtime.price < 0:
        raise ValidationError({'showtime': 'فروش این سانس ممکن نیست.'})
    expire_holds(showtime.bookings, now)
    if occupied(showtime, now).filter(seat_id__in=ids).exists():
        raise Conflict('برخی صندلی‌ها قبلاً انتخاب شده‌اند. نقشه را دوباره بررسی کنید.')
    from .seat_layout import unit_price
    prices = {seat.pk: unit_price(showtime, seat) for seat in current_seats}
    total = sum(prices.values(), Decimal('0.00'))
    if total > Decimal('99999999.99'):
        raise ValidationError({'seats': 'مبلغ رزرو از سقف مجاز بیشتر است.'})
    booking = Booking.objects.create(
        user=user, showtime=showtime, total_price=total,
        expires_at=min(showtime.start_time, now + timedelta(minutes=settings.BOOKING_HOLD_MINUTES)),
    )
    BookingSeat.objects.bulk_create([BookingSeat(booking=booking, seat=seat, unit_price=prices[seat.pk], seat_type=seat.seat_type) for seat in current_seats])
    return booking


@transaction.atomic
def finish(booking_id, *, pay, discount_code=None, method='demo'):
    booking = get_object_or_404(Booking.objects.select_for_update(), pk=booking_id)
    state = current_status(booking, timezone.now())
    if pay and state == 'confirmed':
        receipt = booking.payments.filter(status='Success').first()
        if receipt:
            return receipt
    if state != 'pending':
        raise Conflict('مهلت رزرو تمام شده یا وضعیت آن تغییر کرده است.')
    receipt = None
    if pay:
        from .ticketing import discount_quote
        from .models import Ticket
        if discount_code:
            discount, amount = discount_quote(booking, discount_code)
            booking.discount = discount
            booking.discount_code = discount.code
            booking.discount_amount = amount
        receipt = Payment.objects.create(booking=booking, amount=booking.total_price - booking.discount_amount, status='Success', method=method)
        if method == 'wallet':
            from .wallet import debit
            debit(booking, receipt)
        booking.save(update_fields=['discount', 'discount_code', 'discount_amount'])
        Ticket.objects.get_or_create(booking=booking)
    booking.status = 'confirmed' if pay else 'canceled'
    booking.save(update_fields=['status'])
    return receipt

