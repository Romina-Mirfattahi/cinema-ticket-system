"""Discounts are quoted for display and revalidated under the payment transaction."""
from datetime import timedelta
from decimal import Decimal, ROUND_HALF_UP
from io import BytesIO
from zoneinfo import ZoneInfo

from django.db import transaction
from django.http import HttpResponse
from django.utils import timezone
from rest_framework import serializers, viewsets
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.generics import get_object_or_404
from rest_framework.permissions import IsAdminUser, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import AuditEvent, Booking, CinemaAccess, Discount, Ticket
from .sales import Conflict, current_status
from .serializers import CatalogSerializer


def discount_quote(booking, code):
    now = timezone.now()
    if current_status(booking, now) != 'pending':
        raise Conflict('فقط رزرو موقت معتبر تخفیف می‌گیرد.')
    discount = get_object_or_404(Discount.objects.select_for_update(), code=code.strip().upper())
    uses = Booking.objects.filter(discount=discount, payments__status='Success')
    if (not discount.active or not discount.starts_at <= now < discount.ends_at
            or booking.total_price < discount.minimum or uses.count() >= discount.usage_limit
            or uses.filter(user=booking.user).count() >= discount.per_user_limit):
        raise ValidationError('این کد برای این خرید قابل استفاده نیست.')
    amount = discount.value if discount.kind == 'fixed' else booking.total_price * discount.value / Decimal(100)
    if discount.max_amount is not None:
        amount = min(amount, discount.max_amount)
    return discount, min(amount, booking.total_price).quantize(Decimal('.01'), rounding=ROUND_HALF_UP)


class DiscountSerializer(CatalogSerializer):
    def validate_code(self, value):
        import re
        value = value.strip().upper()
        if not re.fullmatch(r'[A-Z0-9_-]{3,40}', value):
            raise ValidationError('کد باید ۳ تا ۴۰ حرف لاتین، عدد، خط تیره یا زیرخط باشد.')
        if Discount.objects.filter(code=value).exclude(pk=self.instance.pk if self.instance else None).exists():
            raise ValidationError('کد تکراری است.')
        return value

    class Meta:
        model = Discount
        fields = '__all__'


class DiscountViewSet(viewsets.ModelViewSet):
    create = transaction.atomic(viewsets.ModelViewSet.create)
    update = transaction.atomic(viewsets.ModelViewSet.update)
    queryset = Discount.objects.order_by('-id')
    serializer_class = DiscountSerializer
    permission_classes = [IsAdminUser]
    http_method_names = ['get', 'post', 'patch', 'head', 'options']

    def get_queryset(self):
        queryset = super().get_queryset()
        return queryset.select_for_update() if self.action in ['update', 'partial_update'] else queryset

    @transaction.atomic
    def perform_create(self, serializer):
        discount = serializer.save()
        AuditEvent.objects.create(actor=self.request.user, action='discount.create', target=str(discount.pk))

    @transaction.atomic
    def perform_update(self, serializer):
        # Serialize edits against payments consuming the same discount.
        serializer.instance = Discount.objects.select_for_update().get(pk=serializer.instance.pk)
        discount = serializer.save()
        AuditEvent.objects.create(actor=self.request.user, action='discount.update', target=str(discount.pk))


def ticket_response(booking, output=None):
    receipt = booking.payments.filter(status='Success').first()
    if booking.status != 'confirmed' or not receipt:
        raise Conflict('بلیط فقط برای رزرو پرداخت‌شده صادر می‌شود.')
    ticket, _ = Ticket.objects.get_or_create(booking=booking)
    from reportlab.graphics.barcode import createBarcodeDrawing
    qr = createBarcodeDrawing('QR', value=str(ticket.code), width=180, height=180)
    if output == 'pdf':
        from reportlab.graphics import renderPDF
        from reportlab.pdfgen.canvas import Canvas
        from .pdf_text import draw_right_text, wrap_text
        stream = BytesIO()
        pdf = Canvas(stream, pagesize=(420, 595))
        pdf.setTitle('Ticketino - Booking ' + str(booking.pk))
        pdf.setFillColorRGB(.14, .13, .15)
        pdf.rect(0, 0, 420, 595, fill=1, stroke=0)
        pdf.setFillColorRGB(.96, .92, .93)
        pdf.setFont('Helvetica-Bold', 25)
        pdf.drawString(32, 545, 'Ticketino')
        when = booking.showtime.start_time.astimezone(ZoneInfo('Asia/Tehran'))
        rows = [f'رزرو شماره {booking.pk}', booking.showtime.movie.title,
                booking.showtime.hall.cinema.name + ' · ' + booking.showtime.hall.name,
                f'زمان تهران: {when:%Y-%m-%d %H:%M}',
                'صندلی‌ها: ' + '، '.join(f'{s.row}-{s.number}' for s in booking.seats.all()),
                f'پرداخت‌شده: {receipt.amount:,.2f} تومان']
        y = 508
        for text in rows:
            for line in wrap_text(text, 11, 350):
                if y < 325:
                    pdf.showPage()
                    pdf.setFillColorRGB(.14, .13, .15)
                    pdf.rect(0, 0, 420, 595, fill=1, stroke=0)
                    pdf.setFillColorRGB(.96, .92, .93)
                    y = 550
                draw_right_text(pdf, 388, y, line)
                y -= 24
        pdf.setFillColorRGB(1, 1, 1)
        pdf.rect(112, 104, 196, 196, fill=1, stroke=0)
        renderPDF.draw(qr, pdf, 120, 112)
        pdf.setFillColorRGB(.96, .92, .93)
        pdf.setFont('Helvetica', 10)
        pdf.drawCentredString(210, 75, str(ticket.code))
        pdf.drawCentredString(210, 49, 'One admission for the entire booking. Keep this code private.')
        pdf.save()
        response = HttpResponse(stream.getvalue(), content_type='application/pdf')
        response['Content-Disposition'] = f'attachment; filename="ticketino-{booking.pk}.pdf"'
    else:
        response = Response({'code': str(ticket.code), 'used_at': ticket.used_at,
                             'qr_svg': qr.asString('svg')})
    response['Cache-Control'] = 'no-store'
    return response


class AdmissionView(APIView):
    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def post(self, request):
        code = serializers.UUIDField().run_validation(request.data.get('code'))
        # Unknown and out-of-scope tickets both return 404 without exposing sale details.
        allowed = Ticket.objects.all() if request.user.is_staff else Ticket.objects.filter(
            booking__showtime__hall__cinema_id__in=CinemaAccess.objects.filter(user=request.user, role__in=['manager', 'admission']).values('cinema_id'))
        if not request.user.is_staff and not CinemaAccess.objects.filter(user=request.user, role__in=['manager', 'admission']).exists():
            raise PermissionDenied('مجوز کنترل ورود ندارید.')
        ticket = get_object_or_404(allowed.select_related('booking__showtime__hall__cinema', 'booking__showtime__movie'), code=code)
        booking = Booking.objects.select_for_update().get(pk=ticket.booking_id)
        ticket = Ticket.objects.select_for_update().get(pk=ticket.pk)
        now = timezone.now()
        if booking.status != 'confirmed' or not booking.payments.filter(status='Success').exists():
            raise Conflict('این بلیط پرداخت معتبر ندارد.')
        if ticket.used_at:
            raise Conflict('ورود این بلیط قبلاً ثبت شده است.')
        show = ticket.booking.showtime
        if not show.start_time - timedelta(minutes=60) <= now < show.end_time:
            raise Conflict('ورود از یک ساعت قبل از سانس تا پایان سانس مجاز است.')
        consume = serializers.BooleanField().run_validation(request.data.get('consume', False))
        if consume:
            ticket.used_at, ticket.used_by = now, request.user
            ticket.save(update_fields=['used_at', 'used_by'])
            AuditEvent.objects.create(actor=request.user, action='ticket.admit', target=str(ticket.pk))
        return Response({'valid': True, 'consumed': consume, 'booking_id': booking.pk,
                         'movie': show.movie.title, 'cinema': show.hall.cinema.name, 'hall': show.hall.name,
                         'start_time': show.start_time, 'seats': [f'{s.row}-{s.number}' for s in booking.seats.all()]})
