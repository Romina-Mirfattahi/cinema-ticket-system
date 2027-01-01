import re
from collections import defaultdict

from django.conf import settings
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import send_mail
from django.db import transaction
from django.db.models import Exists, OuterRef, ProtectedError
from django.utils import timezone
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import generics, mixins, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import AllowAny, IsAdminUser, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework_simplejwt.views import TokenObtainPairView

from . import sales
from .dashboard import tehran_period_start
from .seat_layout import seat_map, suggest
from .film_content import film_queryset, favorite_response
from .models import Booking, Cinema, Hall, Movie, Seat, Showtime, User
from .serializers import (
    AdminTokenObtainSerializer, BookingSerializer, CinemaSerializer, ForgotPasswordSerializer,
    HallSerializer, MovieSerializer, ResetPasswordConfirmSerializer, SeatSerializer,
    ShowtimeSerializer, UserProfileSerializer, UserRegistrationSerializer, UserSerializer,
)


class LoginView(TokenObtainPairView):
    throttle_classes = [AnonRateThrottle]


class AdminLoginView(LoginView):
    serializer_class = AdminTokenObtainSerializer


class ManagedViewSet(viewsets.ModelViewSet):
    # Include validation in the write transaction, including schedule and capacity checks.
    create = transaction.atomic(viewsets.ModelViewSet.create)
    update = transaction.atomic(viewsets.ModelViewSet.update)
    destroy = transaction.atomic(viewsets.ModelViewSet.destroy)

    def perform_destroy(self, instance):
        try:
            instance.delete()
        except ProtectedError:
            raise sales.Conflict('این مورد سابقه رزرو دارد و قابل حذف نیست.')


class UserViewSet(ManagedViewSet):
    queryset = User.objects.order_by('id')
    serializer_class = UserSerializer
    permission_classes = [IsAdminUser]

    def get_object(self):
        target = super().get_object()
        actor = self.request.user
        if self.request.method not in ('GET', 'HEAD', 'OPTIONS'):
            if target.is_superuser or (target.is_staff and not actor.is_superuser):
                raise PermissionDenied('ویرایش این حساب از پنل کاربران مجاز نیست.')
        return target

    @action(detail=False, methods=['get'], permission_classes=[IsAuthenticated])
    def me(self, request):
        return Response(self.get_serializer(request.user).data)


def positive_id(value):
    return serializers.IntegerField(min_value=1, max_value=2**63 - 1).run_validation(value)


class MovieViewSet(ManagedViewSet):
    queryset = film_queryset()
    serializer_class = MovieSerializer
    pagination_class = None  # مهم: خاموش شدن pagination فقط برای فیلم‌ها

    def get_queryset(self):
        qs = super().get_queryset()
        search = self.request.query_params.get('search', '').strip()
        return qs.filter(title__icontains=search) if search else qs

    def get_permissions(self):
        if self.action == 'favorite':
            return [IsAuthenticated()]
        if self.action in ['list', 'retrieve', 'by_genre']:
            return [AllowAny()]
        return [IsAdminUser()]

    @action(detail=True, methods=['get', 'post', 'delete'])
    def favorite(self, request, pk=None):
        return favorite_response(self.get_object(), request)

    @action(detail=False, methods=['get'], url_path='by-genre')
    def by_genre(self, request):
        limit = serializers.IntegerField(min_value=1, max_value=100).run_validation(request.query_params.get('limit', 5))

        def normalize_genre(g: str) -> str:
            return re.sub(r"\s+", " ", (g or "").strip().lower())

        def split_genres(value: str):
            if not value:
                return []
            return [x.strip() for x in re.split(r"[،,|/]+", str(value)) if x.strip()]

        grouped = defaultdict(list)
        labels = {}  # normalized_key -> label نمایشی

        movies = film_queryset()
        for movie in movies:
            parts = split_genres(movie.genre)
            if not parts:
                continue

            for g in parts:
                key = normalize_genre(g)
                if key not in labels:
                    labels[key] = g

                if len(grouped[key]) >= limit:
                    continue

                if any(m.id == movie.id for m in grouped[key]):
                    continue

                grouped[key].append(movie)

        data = {
            labels[key]: MovieSerializer(lst, many=True, context={'request': request}).data
            for key, lst in grouped.items()
        }
        return Response(data)


class CinemaViewSet(ManagedViewSet):
    queryset = Cinema.objects.order_by('id')
    serializer_class = CinemaSerializer

    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            return [AllowAny()]
        return [IsAdminUser()]

    @action(detail=False, methods=['get'], url_path='all-for-select', pagination_class=None)
    def all_for_select(self, request):
        qs = self.get_queryset().order_by('name')
        serializer = self.get_serializer(qs, many=True)
        return Response(serializer.data)

class HallViewSet(ManagedViewSet):
    queryset = Hall.objects.order_by('id')
    serializer_class = HallSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['cinema']

    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            return [AllowAny()]
        return [IsAdminUser()]

    @action(detail=False, methods=['get'], url_path='all-for-select', pagination_class=None)
    def all_for_select(self, request):
        qs = self.get_queryset()

        cinema_id = request.query_params.get('cinema')
        if cinema_id:
            qs = qs.filter(cinema=positive_id(cinema_id))

        qs = qs.order_by('name')
        serializer = self.get_serializer(qs, many=True)
        return Response(serializer.data)

class ShowtimeViewSet(ManagedViewSet):
    queryset = Showtime.objects.select_related('movie', 'hall__cinema').order_by('start_time', 'id')
    serializer_class = ShowtimeSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['hall', 'movie', 'hall__cinema__city']

    def get_queryset(self):
        qs = super().get_queryset()
        if self.action == 'list':
            for key, field in [('province', 'hall__cinema__province'), ('city', 'hall__cinema__city')]:
                if self.request.query_params.get(key):
                    value = serializers.CharField(max_length=100).run_validation(self.request.query_params[key])
                    qs = qs.filter(**{field: value})
        if self.action == 'list' and self.request.query_params.get('upcoming') == '1':
            return qs.filter(start_time__gt=timezone.now())
        return qs

    def get_permissions(self):
        if self.action in ['list', 'retrieve', 'seats', 'seat_map', 'suggest_seats']:
            return [AllowAny()]
        return [IsAdminUser()]

    @action(detail=True, methods=['get'], permission_classes=[AllowAny])
    def seats(self, request, pk=None):
        return Response(seat_map(self.get_object())['seats'])

    @action(detail=True, methods=['get'], url_path='seat-map')
    def seat_map(self, request, pk=None):
        return Response(seat_map(self.get_object()))

    @action(detail=True, methods=['get'], url_path='suggest-seats')
    def suggest_seats(self, request, pk=None):
        count = serializers.IntegerField(min_value=1, max_value=10).run_validation(request.query_params.get('count', 2))
        seat_type = serializers.ChoiceField(choices=['any', 'standard', 'vip', 'accessible']).run_validation(request.query_params.get('type', 'any'))
        return Response(suggest(seat_map(self.get_object()), count, seat_type))


class SeatViewSet(ManagedViewSet):
    serializer_class = SeatSerializer
    permission_classes = [IsAdminUser]

    def get_queryset(self):
        qs = Seat.objects.order_by('hall_id', 'row', 'number', 'id')
        params = self.request.query_params
        if params.get('showtime'):
            show = Showtime.objects.filter(pk=positive_id(params['showtime'])).first()
            if not show:
                return qs.none()
            taken = sales.occupied(show, timezone.now()).filter(seat_id=OuterRef('pk'))
            return qs.filter(hall=show.hall).annotate(is_booked=Exists(taken))
        if params.get('hall'):
            return qs.filter(hall_id=positive_id(params['hall']))
        return qs


class BookingViewSet(mixins.CreateModelMixin, viewsets.ReadOnlyModelViewSet):
    serializer_class = BookingSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        qs = Booking.objects.select_related('user', 'showtime__movie', 'showtime__hall__cinema').prefetch_related(
            'seats', 'payments', 'bookingseat_set'
        ).order_by('-created_at', '-id')
        if self.request.user.is_staff and self.request.query_params.get('mine') != '1':
            if self.action == 'list' and self.request.query_params.get('range') == 'week':
                now = timezone.now()
                qs = qs.filter(created_at__gte=tehran_period_start(now, 7), created_at__lt=now)
            return qs
        return qs.filter(user=self.request.user)

    @action(detail=False, methods=['get'])
    def cart(self, request):
        qs = self.get_queryset().filter(user=request.user, pk__in=sales.live_holds(timezone.now()))
        return Response(self.get_serializer(qs, many=True).data)

    @action(detail=True, methods=['post'])
    def cancel(self, request, pk=None):
        from .wallet import cancel
        refund = cancel(self.get_object().pk, request.user)
        return Response({'message': 'رزرو لغو شد.', 'booking_status': 'canceled',
                         'refund_amount': str(refund.amount) if refund else '0.00',
                         'penalty': str(refund.penalty) if refund else '0.00'})

    @action(detail=True, methods=['get'], url_path='refund-quote')
    def refund_quote(self, request, pk=None):
        from .wallet import refund_quote
        _, amount, penalty = refund_quote(self.get_object())
        return Response({'refund_amount': str(amount), 'penalty': str(penalty), 'destination': 'wallet'})

    @action(detail=True, methods=['post'])
    def pay(self, request, pk=None):
        code = serializers.CharField(max_length=40, allow_blank=True).run_validation(request.data.get('discount_code', ''))
        method = serializers.ChoiceField(choices=['demo', 'wallet']).run_validation(request.data.get('method', 'demo'))
        booking = self.get_object()
        if method == 'wallet' and booking.user_id != request.user.pk:
            raise PermissionDenied('پرداخت با کیف پول فقط برای رزرو خودتان مجاز است.')
        payment = sales.finish(booking.pk, pay=True, discount_code=code, method=method)
        return Response({'message': 'پرداخت آزمایشی ثبت شد.', 'payment_id': payment.pk,
                         'booking_status': 'confirmed'})

    @action(detail=True, methods=['post'], url_path='discount-quote')
    def discount_quote(self, request, pk=None):
        from .ticketing import discount_quote
        booking = self.get_object()
        code = serializers.CharField(max_length=40).run_validation(request.data.get('code'))
        with transaction.atomic():
            _, amount = discount_quote(booking, code)
        return Response({'discount_amount': str(amount), 'payable': str(booking.total_price - amount)})

    @action(detail=True, methods=['get'])
    def ticket(self, request, pk=None):
        from .ticketing import ticket_response
        return ticket_response(self.get_object(), request.query_params.get('output'))


class UserRegistrationView(generics.CreateAPIView):
    create = transaction.atomic(generics.CreateAPIView.create)
    queryset = User.objects.all()
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [AnonRateThrottle]
    serializer_class = UserRegistrationSerializer


class UserProfileView(generics.RetrieveUpdateAPIView):
    update = transaction.atomic(generics.RetrieveUpdateAPIView.update)
    serializer_class = UserProfileSerializer
    permission_classes = [IsAuthenticated]

    def get_object(self):
        return self.request.user

class ForgotPasswordView(generics.GenericAPIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [AnonRateThrottle]
    serializer_class = ForgotPasswordSerializer

    def post(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"]

        user = User.objects.filter(email__iexact=email, is_active=True).first()

        message = {"detail": "اگر ایمیل معتبر باشد، لینک بازیابی ارسال می‌شود."}

        if user:
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            token = default_token_generator.make_token(user)

            reset_link = f"{settings.FRONTEND_URL}/reset-password/{uid}/{token}"

            send_mail(
                subject="بازیابی رمز عبور",
                message=f"برای تغییر رمز عبور روی لینک زیر کلیک کنید:\n{reset_link}",
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[user.email],
                fail_silently=True,
            )

        return Response(message, status=status.HTTP_200_OK)


class ResetPasswordConfirmView(generics.GenericAPIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [AnonRateThrottle]
    serializer_class = ResetPasswordConfirmSerializer

    def post(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user = serializer.validated_data["user"]
        new_password = serializer.validated_data["password"]

        user.set_password(new_password)
        user.save(update_fields=["password"])

        return Response({"detail": "رمز عبور با موفقیت تغییر کرد."}, status=status.HTTP_200_OK)
