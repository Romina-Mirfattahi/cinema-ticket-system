from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.db.models.functions import Lower
from django.contrib.auth.models import AbstractUser
from django.utils import timezone
from datetime import timedelta
import uuid


def protect_fields(instance, fields, in_use):
    if instance.pk and in_use.exists():
        original = type(instance).objects.get(pk=instance.pk)
        if any(getattr(original, field) != getattr(instance, field) for field in fields):
            raise ValidationError("تغییر مشخصات ثبت‌شده در سوابق رزرو مجاز نیست.")


class User(AbstractUser):
    class Meta(AbstractUser.Meta):
        constraints = [
            models.UniqueConstraint(Lower('email'), condition=~models.Q(email=''), name='unique_account_email')
        ]

    phone_number = models.CharField(max_length=15, blank=True, null=True)
    province = models.CharField(max_length=100, blank=True)
    city = models.CharField(max_length=100, blank=True)

    def __str__(self):
        return self.username


class Movie(models.Model):
    title = models.CharField(max_length=255)
    description = models.TextField()
    duration = models.IntegerField(help_text="Duration in minutes")
    poster = models.ImageField(upload_to='movie_posters/', null=True, blank=True)
    release_date = models.DateField()
    genre = models.CharField(max_length=100)
    director = models.CharField(max_length=255, blank=True)
    cast = models.TextField(blank=True, max_length=2000)
    country = models.CharField(max_length=100, blank=True)
    language = models.CharField(max_length=100, blank=True)
    age_rating = models.CharField(max_length=3, blank=True, choices=[('all', 'همه سنین'), ('6', '۶+'), ('12', '۱۲+'), ('16', '۱۶+'), ('18', '۱۸+')])
    screening_status = models.CharField(max_length=20, default='unspecified', choices=[('unspecified', 'مشخص نشده'), ('coming_soon', 'به‌زودی'), ('now_showing', 'در حال اکران'), ('ended', 'پایان اکران')])
    trailer_url = models.URLField(blank=True)

    def clean(self):
        if self.trailer_url and not self.trailer_url.startswith('https://'):
            raise ValidationError({'trailer_url': 'لینک تریلر باید HTTPS باشد.'})
        if self.duration is not None and self.duration <= 0:
            raise ValidationError({'duration': 'مدت فیلم باید مثبت باشد.'})
        if self.pk:
            protect_fields(self, ['title', 'duration'], self.showtimes.filter(bookings__isnull=False))

    def __str__(self):
        return self.title


class MovieImage(models.Model):
    movie = models.ForeignKey(Movie, on_delete=models.CASCADE, related_name='images')
    image = models.ImageField(upload_to='movie_gallery/')
    caption = models.CharField(max_length=255, blank=True)
    position = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ['position', 'id']


class Review(models.Model):
    movie = models.ForeignKey(Movie, on_delete=models.CASCADE, related_name='reviews')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    rating = models.PositiveSmallIntegerField()
    text = models.TextField(max_length=2000)
    status = models.CharField(max_length=10, default='pending', choices=[('pending', 'در انتظار'), ('published', 'منتشرشده'), ('rejected', 'ردشده')])
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=['user', 'movie'], name='one_review_per_movie'), models.CheckConstraint(condition=models.Q(rating__gte=1, rating__lte=5), name='review_rating_range')]


class Favorite(models.Model):
    movie = models.ForeignKey(Movie, on_delete=models.CASCADE, related_name='favorites')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)

    class Meta:
        constraints = [models.UniqueConstraint(fields=['user', 'movie'], name='one_favorite_per_movie')]


class Cinema(models.Model):
    name = models.CharField(max_length=255)
    location = models.TextField()
    city = models.CharField(max_length=100)
    province = models.CharField(max_length=100, blank=True)

    def clean(self):
        if self.pk:
            protect_fields(self, ['name', 'city', 'location'], self.halls.filter(showtimes__bookings__isnull=False))

    def __str__(self):
        return self.name


class Hall(models.Model):
    cinema = models.ForeignKey(Cinema, on_delete=models.CASCADE, related_name='halls')
    name = models.CharField(max_length=100)
    capacity = models.IntegerField()
    layout_image = models.ImageField(upload_to='hall_layouts/', null=True, blank=True)
    map_rows = models.PositiveSmallIntegerField(default=10)
    map_columns = models.PositiveSmallIntegerField(default=16)
    aisle_after = models.JSONField(default=list, blank=True)
    screen_position = models.CharField(max_length=5, default='front', choices=[('front', 'بالای نقشه'), ('back', 'پایین نقشه')])
    layout_confirmed = models.BooleanField(default=False)

    def clean(self):
        if not (1 <= self.map_rows <= 40 and 1 <= self.map_columns <= 60):
            raise ValidationError('ابعاد نقشه باید بین ۱ تا ۴۰ ردیف و ۱ تا ۶۰ ستون باشد.')
        if not isinstance(self.aisle_after, list) or any(type(c) is not int or c < 1 or c >= self.map_columns for c in self.aisle_after):
            raise ValidationError({'aisle_after': 'راهرو باید بعد از ستون معتبر و قبل از آخرین ستون باشد.'})
        if len(set(self.aisle_after)) != len(self.aisle_after):
            raise ValidationError({'aisle_after': 'راهروی تکراری مجاز نیست.'})
        if self.pk and self.seats.filter(models.Q(map_row__gt=self.map_rows) | models.Q(map_column__gt=self.map_columns)).exists():
            raise ValidationError('ابعاد جدید، صندلی ثبت‌شده را خارج از نقشه قرار می‌دهد.')
        if self.capacity is not None and self.capacity < (max(1, self.seats.count()) if self.pk else 1):
            raise ValidationError({'capacity': 'ظرفیت باید مثبت و حداقل برابر تعداد صندلی‌ها باشد.'})
        if self.pk:
            protect_fields(self, ['name', 'cinema_id'], self.showtimes.filter(bookings__isnull=False))

    def __str__(self):
        return f"{self.cinema.name} - {self.name}"


class Showtime(models.Model):
    movie = models.ForeignKey(Movie, on_delete=models.CASCADE, related_name='showtimes')
    hall = models.ForeignKey(Hall, on_delete=models.CASCADE, related_name='showtimes')
    start_time = models.DateTimeField()
    end_time = models.DateTimeField()
    price = models.DecimalField(max_digits=10, decimal_places=2)

    def clean(self):
        if self.price is not None and self.price < 0:
            raise ValidationError({'price': 'قیمت نمی‌تواند منفی باشد.'})
        if not (self.start_time and self.end_time and self.movie_id and self.hall_id):
            return
        if not Movie.objects.filter(pk=self.movie_id).exists():
            return
        if self.end_time <= self.start_time or self.end_time - self.start_time < timedelta(minutes=self.movie.duration):
            raise ValidationError({'end_time': 'زمان پایان باید کل مدت فیلم را پوشش دهد.'})
        overlaps = Showtime.objects.filter(
            hall_id=self.hall_id, start_time__lt=self.end_time, end_time__gt=self.start_time
        ).exclude(pk=self.pk)
        if overlaps.exists():
            raise ValidationError({'start_time': 'این سالن در بازه انتخابی سانس دیگری دارد.'})
        if self.pk:
            protect_fields(self, ['movie_id', 'hall_id', 'start_time', 'end_time'], self.bookings)

    def __str__(self):
        return f"{self.movie.title} | {self.hall.name} | {self.start_time.strftime('%Y-%m-%d %H:%M')}"


class Seat(models.Model):
    hall = models.ForeignKey(Hall, on_delete=models.CASCADE, related_name='seats')
    row = models.CharField(max_length=10)
    number = models.IntegerField()
    map_row = models.PositiveSmallIntegerField(null=True, blank=True)
    map_column = models.PositiveSmallIntegerField(null=True, blank=True)
    seat_type = models.CharField(max_length=10, default='standard', choices=[('standard', 'معمولی'), ('vip', 'VIP'), ('accessible', 'دسترس‌پذیر')])
    price_extra = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=['hall', 'row', 'number'], name='unique_hall_seat'),
                       models.UniqueConstraint(fields=['hall', 'map_row', 'map_column'], name='unique_hall_position'),
                       models.CheckConstraint(condition=models.Q(price_extra__gte=0), name='seat_extra_nonnegative')]

    def clean(self):
        if self.price_extra < 0:
            raise ValidationError({'price_extra': 'افزایش قیمت نمی‌تواند منفی باشد.'})
        if (self.map_row is None) != (self.map_column is None):
            raise ValidationError('ردیف و ستون نقشه باید با هم مشخص شوند.')
        if self.number is not None and self.number <= 0:
            raise ValidationError({'number': 'شماره صندلی باید مثبت باشد.'})
        hall = Hall.objects.filter(pk=self.hall_id).first()
        if hall and hall.seats.filter(row=self.row, number=self.number).exclude(pk=self.pk).exists():
            raise ValidationError('این شماره صندلی در ردیف سالن تکراری است.')
        if hall and self.map_row is not None:
            peers = hall.seats.exclude(pk=self.pk).filter(map_row__isnull=False)
            if peers.filter(row=self.row).exclude(map_row=self.map_row).exists() or peers.filter(map_row=self.map_row).exclude(row=self.row).exists():
                raise ValidationError('برچسب ردیف باید با موقعیت ردیف نقشه سازگار باشد.')
            if not (1 <= self.map_row <= hall.map_rows and 1 <= self.map_column <= hall.map_columns):
                raise ValidationError('موقعیت صندلی خارج از نقشه سالن است.')
            if hall.seats.filter(map_row=self.map_row, map_column=self.map_column).exclude(pk=self.pk).exists():
                raise ValidationError('در این موقعیت صندلی دیگری قرار دارد.')
        if hall and (not self.pk or not hall.seats.filter(pk=self.pk).exists()):
            if hall.seats.count() >= hall.capacity:
                raise ValidationError({'hall': 'ظرفیت سالن تکمیل است.'})
        if self.pk:
            if not self.is_active and self.bookings.filter(showtime__start_time__gt=timezone.now()).filter(
                models.Q(status='confirmed') | models.Q(status='pending', expires_at__gt=timezone.now())
            ).exists():
                raise ValidationError('صندلی دارای رزرو فعال یا بلیط آینده را نمی‌توان غیرفعال کرد.')
            protect_fields(self, ['hall_id', 'row', 'number', 'map_row', 'map_column'], self.bookings)

    def __str__(self):
        return f"{self.hall.name} - Row {self.row} Seat {self.number}"


class Booking(models.Model):
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('confirmed', 'Confirmed'),
        ('canceled', 'Canceled'),
        ('expired', 'Expired'),
    ]

    user = models.ForeignKey(User, on_delete=models.PROTECT, related_name='bookings')
    showtime = models.ForeignKey(Showtime, on_delete=models.PROTECT, related_name='bookings')
    seats = models.ManyToManyField(Seat, through='BookingSeat', related_name='bookings')
    total_price = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField(null=True, blank=True)
    discount = models.ForeignKey('Discount', null=True, blank=True, on_delete=models.PROTECT)
    discount_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    discount_code = models.CharField(max_length=40, blank=True)

    def save(self, *args, **kwargs):
        if self.status == 'pending' and not self.expires_at:
            self.expires_at = timezone.now() + timedelta(minutes=settings.BOOKING_HOLD_MINUTES)
        super().save(*args, **kwargs)

    def __str__(self):
        return f"Booking {self.id} - {self.user.username} ({self.status})"



class BookingSeat(models.Model):
    booking = models.ForeignKey(Booking, on_delete=models.CASCADE)
    seat = models.ForeignKey(Seat, on_delete=models.PROTECT)
    unit_price = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    seat_type = models.CharField(max_length=10, blank=True)

    class Meta:
        unique_together = ('booking', 'seat')

    def __str__(self):
        return f"Booking {self.booking.id} - Seat {self.seat.id}"

class Payment(models.Model):
    booking = models.ForeignKey(Booking, on_delete=models.PROTECT, related_name='payments')
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    status = models.CharField(max_length=20, default='Pending')
    created_at = models.DateTimeField(auto_now_add=True)
    method = models.CharField(max_length=10, default='demo', choices=[('demo', 'آزمایشی'), ('wallet', 'کیف پول')])

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=['booking'], condition=models.Q(status='Success'), name='one_success_per_booking')
        ]

    def __str__(self):
        return f"Payment for Booking {self.booking.id} - {self.status}"


class Discount(models.Model):
    code = models.CharField(max_length=40, unique=True)
    kind = models.CharField(max_length=7, choices=[('percent', 'درصدی'), ('fixed', 'مبلغ ثابت')])
    value = models.DecimalField(max_digits=10, decimal_places=2)
    max_amount = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    minimum = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    starts_at = models.DateTimeField()
    ends_at = models.DateTimeField()
    usage_limit = models.PositiveIntegerField(default=100)
    per_user_limit = models.PositiveIntegerField(default=1)
    active = models.BooleanField(default=True)

    def clean(self):
        if self.value <= 0 or (self.kind == 'percent' and self.value > 100):
            raise ValidationError('مقدار تخفیف نامعتبر است.')
        if self.minimum < 0 or (self.max_amount is not None and self.max_amount <= 0):
            raise ValidationError('حداقل خرید و سقف تخفیف نامعتبر است.')
        if self.ends_at <= self.starts_at or self.usage_limit < 1 or self.per_user_limit < 1:
            raise ValidationError('بازه اعتبار و تعداد استفاده باید معتبر باشند.')


class CinemaAccess(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    cinema = models.ForeignKey(Cinema, on_delete=models.CASCADE)
    role = models.CharField(max_length=10, choices=[('manager', 'مدیر سینما'), ('admission', 'مسئول ورود')])

    class Meta:
        constraints = [models.UniqueConstraint(fields=['user', 'cinema'], name='one_cinema_access')]


class Ticket(models.Model):
    booking = models.OneToOneField(Booking, on_delete=models.PROTECT, related_name='ticket')
    code = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    used_at = models.DateTimeField(null=True, blank=True)
    used_by = models.ForeignKey(User, null=True, blank=True, on_delete=models.PROTECT)


class AuditEvent(models.Model):
    actor = models.ForeignKey(User, null=True, on_delete=models.SET_NULL)
    action = models.CharField(max_length=40)
    target = models.CharField(max_length=80)
    created_at = models.DateTimeField(auto_now_add=True)


class Refund(models.Model):
    booking = models.OneToOneField(Booking, on_delete=models.PROTECT, related_name='refund')
    payment = models.OneToOneField(Payment, on_delete=models.PROTECT)
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    penalty = models.DecimalField(max_digits=10, decimal_places=2)
    created_at = models.DateTimeField(auto_now_add=True)


class WalletEntry(models.Model):
    user = models.ForeignKey(User, on_delete=models.PROTECT, related_name='wallet_entries')
    kind = models.CharField(max_length=10, choices=[('topup', 'شارژ آزمایشی'), ('payment', 'پرداخت بلیط'), ('refund', 'استرداد')])
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    key = models.UUIDField(default=uuid.uuid4)
    payment = models.OneToOneField(Payment, null=True, blank=True, on_delete=models.PROTECT)
    refund = models.OneToOneField(Refund, null=True, blank=True, on_delete=models.PROTECT)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at', '-id']
        constraints = [models.UniqueConstraint(fields=['user', 'key'], name='wallet_request_once'),
                       models.CheckConstraint(condition=(models.Q(kind='payment', amount__lte=0) | models.Q(kind__in=['topup', 'refund'], amount__gte=0)), name='wallet_entry_direction')]
