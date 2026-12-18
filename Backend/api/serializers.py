from copy import copy

from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError as ModelError
from django.utils import timezone
from django.utils.encoding import force_str
from django.utils.http import urlsafe_base64_decode
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from . import sales
from .film_content import ImageSerializer
from .models import Booking, Cinema, Hall, Movie, Seat, Showtime, User


class AccountSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(required=True)
    phone_number = serializers.RegexField(r'^\+?[0-9]{7,15}$', required=False, allow_blank=True, allow_null=True)

    def validate_email(self, value):
        matches = User.objects.filter(email__iexact=value)
        if self.instance:
            matches = matches.exclude(pk=self.instance.pk)
        if matches.exists():
            raise serializers.ValidationError('این ایمیل قبلاً ثبت شده است.')
        return value.lower()

    def validate(self, attrs):
        if 'password' in attrs:
            candidate = copy(self.instance) if self.instance else User()
            candidate.username = attrs.get('username', candidate.username)
            candidate.email = attrs.get('email', candidate.email)
            try:
                validate_password(attrs['password'], candidate)
            except ModelError as error:
                raise serializers.ValidationError({'password': error.messages})
        return attrs

    def create(self, validated_data):
        if not validated_data.get('password'):
            raise serializers.ValidationError({'password': 'رمز عبور الزامی است.'})
        return User.objects.create_user(**validated_data)


class UserSerializer(AccountSerializer):
    password = serializers.CharField(write_only=True, required=False, trim_whitespace=False)

    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'phone_number', 'first_name', 'last_name',
                  'is_staff', 'is_superuser', 'password', 'province', 'city']
        read_only_fields = ['is_staff', 'is_superuser', 'province', 'city']

    def validate(self, attrs):
        if {'is_staff', 'is_superuser'}.intersection(self.initial_data):
            raise serializers.ValidationError('تغییر نقش از این مسیر مجاز نیست.')
        return super().validate(attrs)

    def update(self, instance, validated_data):
        password = validated_data.pop('password', None)
        if password:
            instance.set_password(password)
        return super().update(instance, validated_data)


class UserRegistrationSerializer(AccountSerializer):
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    class Meta:
        model = User
        fields = ('username', 'email', 'phone_number', 'password')

    def to_internal_value(self, data):
        if 'phone' in data and 'phone_number' not in data:
            data = data.copy()
            data['phone_number'] = data['phone']
        return super().to_internal_value(data)


class UserProfileSerializer(AccountSerializer):
    def validate(self, attrs):
        attrs = super().validate(attrs)
        if {'province', 'city'}.intersection(attrs):
            from .locations import canonical_location
            province = attrs.get('province', self.instance.province)
            city = attrs.get('city', self.instance.city)
            if province or city:
                attrs['province'], attrs['city'] = canonical_location(province, city)
        return attrs

    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'phone_number', 'first_name', 'last_name', 'province', 'city']
        read_only_fields = ['username']


class CatalogSerializer(serializers.ModelSerializer):
    def validate(self, attrs):
        candidate = copy(self.instance) if self.instance else self.Meta.model()
        for key, value in attrs.items():
            setattr(candidate, key, value)
        try:
            candidate.clean()
        except ModelError as error:
            raise serializers.ValidationError(getattr(error, 'message_dict', error.messages))
        return attrs


class MovieSerializer(CatalogSerializer):
    average_rating = serializers.FloatField(read_only=True, default=None)
    rating_count = serializers.IntegerField(read_only=True, default=0)
    images = ImageSerializer(many=True, read_only=True)

    def validate_trailer_url(self, value):
        if value and not value.startswith('https://'):
            raise serializers.ValidationError('لینک تریلر باید HTTPS باشد.')
        return value

    class Meta:
        model = Movie
        fields = '__all__'


class CinemaSerializer(CatalogSerializer):
    def validate(self, attrs):
        from .locations import locations, canonical_location, normalize_place
        city = attrs.get('city', self.instance.city if self.instance else '')
        province = attrs.get('province', self.instance.province if self.instance else '')
        if not province and city:
            matches = [p for p, cities in locations().items() if any(normalize_place(c) == normalize_place(city) for c in cities)]
            if len(matches) == 1:
                province = matches[0]
        if province:
            attrs['province'], attrs['city'] = canonical_location(province, city)
        elif not self.instance or 'city' in attrs:
            raise serializers.ValidationError({'province': 'استان و شهر معتبر را انتخاب کنید.'})
        return super().validate(attrs)

    class Meta:
        model = Cinema
        fields = '__all__'


class HallSerializer(CatalogSerializer):
    class Meta:
        model = Hall
        fields = '__all__'


class ShowtimeSerializer(CatalogSerializer):
    remaining_seats = serializers.SerializerMethodField()

    def get_remaining_seats(self, obj):
        now = timezone.now()
        if obj.start_time <= now:
            return 0
        return obj.hall.seats.filter(is_active=True).exclude(pk__in=sales.occupied(obj, now).values('seat_id')).count()

    movie_title = serializers.CharField(source='movie.title', read_only=True)
    city = serializers.CharField(source='hall.cinema.city', read_only=True)
    cinema_id = serializers.IntegerField(source='hall.cinema_id', read_only=True)
    cinema_name = serializers.CharField(source='hall.cinema.name', read_only=True)
    province = serializers.CharField(source='hall.cinema.province', read_only=True)
    hall_name = serializers.CharField(source='hall.name', read_only=True)

    class Meta:
        model = Showtime
        fields = '__all__'


class SeatSerializer(CatalogSerializer):

    is_booked = serializers.BooleanField(read_only=True)

    class Meta:
        model = Seat
        fields = ('id', 'row', 'number', 'hall', 'is_booked', 'map_row', 'map_column', 'seat_type', 'price_extra', 'is_active')
        validators = []  # Model clean validates both identities after legacy coordinate defaults.
        extra_kwargs = {'map_row': {'allow_null': False}, 'map_column': {'allow_null': False}}

    def validate(self, attrs):
        if not self.instance and 'map_row' not in attrs and 'map_column' not in attrs:
            hall = attrs['hall']
            same_row = hall.seats.filter(row=attrs.get('row')).order_by('number')
            labels = list(hall.seats.order_by('row').values_list('row', flat=True).distinct())
            used_rows = list(hall.seats.values_list('map_row', flat=True))
            fallback = labels.index(attrs['row']) + 1 if attrs.get('row') in labels else max([len(labels), *[r or 0 for r in used_rows]], default=0) + 1
            attrs['map_row'] = next((seat.map_row for seat in same_row if seat.map_row), fallback)
            attrs['map_column'] = max([seat.map_column or index + 1 for index, seat in enumerate(same_row)], default=0) + 1
        return super().validate(attrs)






class BookingSerializer(serializers.ModelSerializer):
    refund_info = serializers.SerializerMethodField()

    def get_refund_info(self, obj):
        from .models import Refund
        from .wallet import refund_quote
        refund = Refund.objects.filter(booking=obj).first()
        if refund:
            return {'refunded': True, 'amount': str(refund.amount), 'penalty': str(refund.penalty), 'created_at': refund.created_at.isoformat()}
        if obj.status != 'confirmed':
            return None
        try:
            _, amount, penalty = refund_quote(obj, self.context.setdefault('now', timezone.now()))
            return {'refunded': False, 'eligible': True, 'amount': str(amount), 'penalty': str(penalty)}
        except sales.Conflict as error:
            return {'refunded': False, 'eligible': False, 'reason': str(error.detail)}
    payable = serializers.SerializerMethodField()

    def get_payable(self, obj):
        return str(obj.total_price - obj.discount_amount)
    line_items = serializers.SerializerMethodField()

    def get_line_items(self, obj):
        return [{'seat_id': item.seat_id, 'unit_price': str(item.unit_price) if item.unit_price is not None else None,
                 'seat_type': item.seat_type} for item in obj.bookingseat_set.all()]
    user = serializers.StringRelatedField(read_only=True)
    seats = serializers.PrimaryKeyRelatedField(many=True, write_only=True, queryset=Seat.objects.all())
    seat_ids = serializers.SerializerMethodField()
    seats_detail = SeatSerializer(source='seats', many=True, read_only=True)
    showtime_detail = ShowtimeSerializer(source='showtime', read_only=True)
    status = serializers.SerializerMethodField()
    payment_id = serializers.SerializerMethodField()
    server_time = serializers.SerializerMethodField()

    class Meta:
        model = Booking
        fields = ('id', 'user', 'showtime', 'showtime_detail', 'seats', 'seat_ids', 'seats_detail',
                  'total_price', 'status', 'created_at', 'expires_at', 'payment_id', 'server_time', 'line_items', 'discount_amount', 'discount_code', 'payable', 'refund_info')
        read_only_fields = ('total_price', 'created_at', 'expires_at', 'discount_amount', 'discount_code')

    def get_server_time(self, obj):
        return self.context.setdefault('now', timezone.now()).isoformat()

    def get_status(self, obj):
        return sales.current_status(obj, self.context.setdefault('now', timezone.now()))

    def get_payment_id(self, obj):
        return next((p.pk for p in obj.payments.all() if p.status == 'Success'), None)

    def get_seat_ids(self, obj):
        return [seat.pk for seat in obj.seats.all()]

    def create(self, validated_data):
        return sales.reserve(self.context['request'].user, **validated_data)


class AdminTokenObtainSerializer(TokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token['is_staff'] = user.is_staff
        token['username'] = user.username
        return token

    def validate(self, attrs):
        data = super().validate(attrs)
        if not self.user.is_staff:
            raise serializers.ValidationError("شما دسترسی ادمین ندارید")
        data['user'] = {
            'id': self.user.id,
            'username': self.user.username,
            'email': self.user.email,
            'role': 'admin' if self.user.is_staff else 'user',
        }
        return data



class ForgotPasswordSerializer(serializers.Serializer):
    email = serializers.EmailField()

class ResetPasswordConfirmSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate(self, attrs):
        try:
            uid = force_str(urlsafe_base64_decode(attrs["uid"]))
            user = User.objects.get(pk=uid)
        except (ValueError, TypeError, OverflowError, User.DoesNotExist):
            raise serializers.ValidationError({"detail": "لینک نامعتبر است."})

        if not default_token_generator.check_token(user, attrs["token"]):
            raise serializers.ValidationError({"detail": "لینک منقضی یا نامعتبر است."})

        try:
            validate_password(attrs['password'], user)
        except ModelError as error:
            raise serializers.ValidationError({'password': error.messages})
        attrs["user"] = user
        return attrs
