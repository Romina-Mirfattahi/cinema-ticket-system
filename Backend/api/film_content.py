"""Movie content and account-owned community features."""
from django.db.models import Avg, Count, Q
from django.db import IntegrityError, transaction
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import serializers, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import AllowAny, IsAuthenticated, IsAdminUser
from rest_framework.response import Response

from .models import Movie, MovieImage, Review, Favorite


def film_queryset():
    return Movie.objects.annotate(
        average_rating=Avg('reviews__rating', filter=Q(reviews__status='published')),
        rating_count=Count('reviews', filter=Q(reviews__status='published')),
    ).prefetch_related('images').order_by('-release_date', '-id')


class ImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = MovieImage
        fields = ['id', 'movie', 'image', 'caption', 'position']

    def validate_image(self, value):
        if value.size > 5 * 1024 * 1024:
            raise serializers.ValidationError('حداکثر حجم تصویر ۵ مگابایت است.')
        return value


class ImageViewSet(viewsets.ModelViewSet):
    filter_backends = [DjangoFilterBackend]
    queryset = MovieImage.objects.order_by('position', 'id')
    serializer_class = ImageSerializer
    filterset_fields = ['movie']

    def get_permissions(self):
        return [AllowAny()] if self.action in ['list', 'retrieve'] else [IsAdminUser()]


class ReviewSerializer(serializers.ModelSerializer):
    author = serializers.CharField(source='user.username', read_only=True)
    movie_title = serializers.CharField(source='movie.title', read_only=True)
    rating = serializers.IntegerField(min_value=1, max_value=5)

    class Meta:
        model = Review
        fields = ['id', 'movie', 'movie_title', 'author', 'rating', 'text', 'status', 'created_at']
        read_only_fields = ['status', 'created_at']

    def validate(self, attrs):
        if self.instance and attrs.get('movie', self.instance.movie) != self.instance.movie:
            raise serializers.ValidationError('فیلم نظر قابل تغییر نیست.')
        if not self.instance and Review.objects.filter(user=self.context['request'].user, movie=attrs['movie']).exists():
            raise serializers.ValidationError('برای این فیلم نظر داری؛ همان نظر را ویرایش کن.')
        return attrs


class ReviewViewSet(viewsets.ModelViewSet):
    update = transaction.atomic(viewsets.ModelViewSet.update)
    destroy = transaction.atomic(viewsets.ModelViewSet.destroy)
    filter_backends = [DjangoFilterBackend]
    serializer_class = ReviewSerializer
    filterset_fields = ['movie', 'status']

    def get_permissions(self):
        if self.action == 'moderate':
            return [IsAdminUser()]
        return [AllowAny()] if self.action in ['list', 'retrieve'] else [IsAuthenticated()]

    def get_queryset(self):
        qs = Review.objects.select_related('user', 'movie').order_by('-created_at', '-id')
        user = self.request.user
        if self.request.query_params.get('mine') == '1':
            return qs.filter(user=user) if user.is_authenticated else qs.none()
        if user.is_staff:
            return qs
        if self.action in ['update', 'partial_update', 'destroy']:
            return qs.filter(user=user)
        return qs.filter(status='published')

    def perform_create(self, serializer):
        try:
            with transaction.atomic():
                serializer.save(user=self.request.user, status='pending')
        except IntegrityError:
            raise serializers.ValidationError('برای این فیلم قبلاً نظر ثبت شده است.')

    def perform_update(self, serializer):
        if serializer.instance.user_id != self.request.user.id:
            raise PermissionDenied('فقط نویسنده می‌تواند متن نظر را ویرایش کند.')
        serializer.save(status='pending')

    @action(detail=True, methods=['post'], permission_classes=[IsAdminUser])
    @transaction.atomic
    def moderate(self, request, pk=None):
        if not request.user.is_staff:
            raise PermissionDenied()
        review = self.get_object()
        value = serializers.ChoiceField(choices=['published', 'rejected']).run_validation(request.data.get('status'))
        review.status = value
        review.save(update_fields=['status'])
        return Response(self.get_serializer(review).data)


class FavoritesViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return film_queryset().filter(favorites__user=self.request.user)

    def get_serializer_class(self):
        from .serializers import MovieSerializer
        return MovieSerializer


def favorite_response(movie, request):
    if request.method == 'POST':
        Favorite.objects.get_or_create(movie=movie, user=request.user)
    elif request.method == 'DELETE':
        Favorite.objects.filter(movie=movie, user=request.user).delete()
    return Response({'is_favorite': Favorite.objects.filter(movie=movie, user=request.user).exists()})
