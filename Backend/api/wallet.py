from datetime import timedelta
from decimal import Decimal, ROUND_HALF_UP

from django.db import transaction
from django.db.models import Sum
from django.utils import timezone
from rest_framework import serializers
from rest_framework.generics import get_object_or_404
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import AuditEvent, Booking, Refund, Ticket, User, WalletEntry
from .sales import Conflict, current_status


def balance(user_id):
    value = WalletEntry.objects.filter(user_id=user_id).aggregate(value=Sum('amount'))['value'] or Decimal('0.00')
    return value.quantize(Decimal('.01'))


def debit(booking, payment):
    User.objects.select_for_update().get(pk=booking.user_id)
    if balance(booking.user_id) < payment.amount:
        raise Conflict('موجودی کیف پول کافی نیست. کیف پول را شارژ کنید.')
    WalletEntry.objects.create(user_id=booking.user_id, kind='payment', amount=-payment.amount, payment=payment)


def refund_quote(booking, now=None):
    now = now or timezone.now()
    payment = booking.payments.filter(status='Success').first()
    if current_status(booking, now) != 'confirmed' or not payment:
        raise Conflict('فقط بلیط پرداخت‌شده قابل استرداد است.')
    if booking.showtime.start_time - now < timedelta(hours=2):
        raise Conflict('لغو بلیط فقط تا ۲ ساعت قبل از شروع سانس مجاز است.')
    if Ticket.objects.filter(booking=booking, used_at__isnull=False).exists():
        raise Conflict('بلیط استفاده‌شده قابل استرداد نیست.')
    penalty = (payment.amount * Decimal('.10')).quantize(Decimal('.01'), rounding=ROUND_HALF_UP)
    return payment, payment.amount - penalty, penalty


@transaction.atomic
def cancel(booking_id, actor):
    booking = get_object_or_404(Booking.objects.select_for_update(), pk=booking_id)
    previous = Refund.objects.filter(booking=booking).first()
    if previous:
        return previous
    if booking.status == 'canceled':
        return None
    if current_status(booking, timezone.now()) == 'pending':
        booking.status = 'canceled'
        booking.save(update_fields=['status'])
        return None
    # Match admission's booking-before-ticket lock order.
    list(Ticket.objects.select_for_update().filter(booking=booking))
    payment, amount, penalty = refund_quote(booking)
    User.objects.select_for_update().get(pk=booking.user_id)
    refund = Refund.objects.create(booking=booking, payment=payment, amount=amount, penalty=penalty)
    WalletEntry.objects.create(user_id=booking.user_id, kind='refund', amount=amount, refund=refund)
    booking.status = 'canceled'
    booking.save(update_fields=['status'])
    AuditEvent.objects.create(actor=actor, action='booking.refund', target=str(booking.pk))
    return refund


class TopupSerializer(serializers.Serializer):
    amount = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=Decimal('1000'), max_value=Decimal('10000000'))
    key = serializers.UUIDField()


class WalletView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        page = serializers.IntegerField(min_value=1, max_value=2**31-1).run_validation(request.query_params.get('page', 1))
        entries = WalletEntry.objects.filter(user=request.user)
        rows = entries[(page-1)*20:page*20]
        return Response({'balance': str(balance(request.user.pk)), 'count': entries.count(), 'results': [
            {'id': row.pk, 'kind': row.kind, 'amount': str(row.amount), 'created_at': row.created_at,
             'payment_id': row.payment_id, 'refund_id': row.refund_id} for row in rows]})

    @transaction.atomic
    def post(self, request):
        form = TopupSerializer(data=request.data)
        form.is_valid(raise_exception=True)
        amount, key = form.validated_data['amount'], form.validated_data['key']
        User.objects.select_for_update().get(pk=request.user.pk)
        previous = WalletEntry.objects.filter(user=request.user, key=key).first()
        if previous and (previous.kind != 'topup' or previous.amount != amount):
            raise Conflict('شناسه این درخواست قبلاً برای تراکنش دیگری استفاده شده است.')
        if not previous:
            if balance(request.user.pk) + amount > Decimal('99999999.99'):
                raise Conflict('موجودی کیف پول از سقف شارژ مجاز بیشتر می‌شود.')
            entry = WalletEntry.objects.create(user=request.user, kind='topup', amount=amount, key=key)
            AuditEvent.objects.create(actor=request.user, action='wallet.topup', target=str(entry.pk))
        return Response({'balance': str(balance(request.user.pk)), 'message': 'شارژ آزمایشی ثبت شد.'})
