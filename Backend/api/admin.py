from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as DjangoUserAdmin
from django.utils import timezone
from .sales import current_status
from .models import User, Movie, Cinema, Hall, Showtime, Seat, Booking, BookingSeat, Payment
from .models import MovieImage, Review
from .models import CinemaAccess, Discount, Ticket, AuditEvent
from .models import Refund, WalletEntry


@admin.register(CinemaAccess)
class CinemaAccessAdmin(admin.ModelAdmin):
    list_display = ('user', 'cinema', 'role')

    def has_module_permission(self, request):
        return request.user.is_superuser

    def has_view_permission(self, request, obj=None):
        return request.user.is_superuser

    def has_add_permission(self, request):
        return request.user.is_superuser

    def has_change_permission(self, request, obj=None):
        return request.user.is_superuser

    def has_delete_permission(self, request, obj=None):
        return request.user.is_superuser


class MovieImageInline(admin.TabularInline):
    model = MovieImage
    extra = 0


@admin.register(Review)
class ReviewAdmin(admin.ModelAdmin):
    list_display = ('movie', 'user', 'rating', 'status', 'created_at')
    list_filter = ('status',)
    readonly_fields = ('movie', 'user', 'rating', 'text', 'created_at')

    def has_add_permission(self, request):
        return False

@admin.register(User)
class UserAdmin(DjangoUserAdmin):
    fieldsets = DjangoUserAdmin.fieldsets + (('تماس', {'fields': ('phone_number',)}),)

    def has_change_permission(self, request, obj=None):
        return request.user.is_superuser

    def has_add_permission(self, request):
        return request.user.is_superuser

    def has_delete_permission(self, request, obj=None):
        return request.user.is_superuser and (obj is None or obj.pk != request.user.pk)

    actions = None

    list_display = ('username', 'email', 'phone_number', 'is_staff')
    search_fields = ('username', 'email', 'phone_number')

@admin.register(Movie)
class MovieAdmin(admin.ModelAdmin):
    inlines = [MovieImageInline]
    list_display = ('title', 'genre', 'duration', 'release_date')
    search_fields = ('title', 'genre')
    list_filter = ('genre', 'release_date')

@admin.register(Cinema)
class CinemaAdmin(admin.ModelAdmin):
    list_display = ('name', 'city')
    search_fields = ('name', 'city')
    list_filter = ('city',)

@admin.register(Hall)
class HallAdmin(admin.ModelAdmin):
    list_display = ('name', 'cinema', 'capacity')
    list_filter = ('cinema',)
    search_fields = ('name', 'cinema__name')

@admin.register(Showtime)
class ShowtimeAdmin(admin.ModelAdmin):
    list_display = ('movie', 'hall', 'start_time', 'price')
    list_filter = ('movie', 'hall', 'start_time')
    search_fields = ('movie__title', 'hall__name')

@admin.register(Seat)
class SeatAdmin(admin.ModelAdmin):
    list_display = ('row', 'number', 'hall')
    list_filter = ('hall',)
    search_fields = ('row', 'number', 'hall__name')

class SaleHistoryAdmin(admin.ModelAdmin):
    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


admin.site.register(Ticket, SaleHistoryAdmin)
admin.site.register(AuditEvent, SaleHistoryAdmin)
admin.site.register(Refund, SaleHistoryAdmin)
admin.site.register(WalletEntry, SaleHistoryAdmin)


@admin.register(Booking)
class BookingAdmin(SaleHistoryAdmin):
    list_display = ('user', 'showtime', 'total_price', 'effective_status', 'created_at')

    def effective_status(self, obj):
        return current_status(obj, timezone.now())

    list_filter = ('status', 'created_at')
    search_fields = ('user__username', 'showtime__movie__title')

@admin.register(BookingSeat)
class BookingSeatAdmin(SaleHistoryAdmin):
    list_display = ('booking', 'seat')
    search_fields = ('booking__user__username', 'seat__number')

@admin.register(Payment)
class PaymentAdmin(SaleHistoryAdmin):
    list_display = ('booking', 'amount', 'status', 'created_at')
    list_filter = ('status', 'created_at')
    search_fields = ('booking__user__username', '=id')
