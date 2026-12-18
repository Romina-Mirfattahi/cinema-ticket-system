from rest_framework_simplejwt.views import TokenBlacklistView, TokenRefreshView
from .views import BookingViewSet, ShowtimeViewSet
from . import views
from .views import AdminLoginView
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import UserProfileView
from .views import ForgotPasswordView, ResetPasswordConfirmView
from .dashboard import DashboardView
from .wallet import WalletView
from .locations import LocationsView

router = DefaultRouter()
from .ticketing import AdmissionView, DiscountViewSet
router.register(r'discounts', DiscountViewSet)
from .film_content import ImageViewSet, ReviewViewSet, FavoritesViewSet
router.register(r'movie-images', ImageViewSet)
router.register(r'reviews', ReviewViewSet, basename='review')
router.register(r'favorites', FavoritesViewSet, basename='favorite')
router.register(r'users', views.UserViewSet)
router.register(r'movies', views.MovieViewSet)
router.register(r'cinemas', views.CinemaViewSet)
router.register(r'halls', views.HallViewSet)
router.register(r'seats', views.SeatViewSet, basename='seat')
router.register(r'bookings', BookingViewSet, basename='booking')
router.register(r'showtimes', ShowtimeViewSet, basename='showtime')

urlpatterns = [
    path('locations/', LocationsView.as_view(), name='locations'),
    path('wallet/', WalletView.as_view(), name='wallet'),
    path('admission/', AdmissionView.as_view(), name='admission'),
    path('admin/dashboard/', DashboardView.as_view(), name='admin-dashboard'),
    path('', include(router.urls)),
    path('register/', views.UserRegistrationView.as_view(), name='user-register'),
    path('login/', views.LoginView.as_view(), name='token_obtain_pair'),
    path('token/', views.LoginView.as_view(), name='token_obtain_pair'),
    path('token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('logout/', TokenBlacklistView.as_view(), name='logout'),
    path('profile/', views.UserProfileView.as_view(), name='user-profile'),
    path('auth/admin/login/', AdminLoginView.as_view(), name='admin-login'),
    path("password/forgot/", ForgotPasswordView.as_view(), name="password-forgot"),
    path("password/reset/confirm/", ResetPasswordConfirmView.as_view(), name="password-reset-confirm"),
]
