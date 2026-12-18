from io import BytesIO
from tempfile import TemporaryDirectory

from PIL import Image
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from rest_framework.test import APITestCase

from .models import Favorite, Movie, Review, User
from .tests import Fixtures


class FilmContentTests(Fixtures, APITestCase):
    def test_moderation_visibility_ownership_and_average(self):
        film = self.show.movie_id
        result = self.client.post('/api/reviews/', {'movie': film, 'rating': 4, 'text': 'A review', 'status': 'published'}, format='json')
        self.assertEqual(result.status_code, 201, result.data)
        review = result.data['id']
        self.assertEqual(result.data['status'], 'pending')
        self.assertEqual(self.client.get('/api/reviews/?mine=1').data['count'], 1)
        self.assertEqual(self.client.post('/api/reviews/', {'movie': film, 'rating': 3, 'text': 'Duplicate'}).status_code, 400)
        self.assertEqual(self.client.post(f'/api/reviews/{review}/moderate/', {'status': 'published'}).status_code, 403)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get('/api/reviews/').data['count'], 0)
        self.assertEqual(self.client.get(f'/api/reviews/{review}/').status_code, 404)
        self.assertEqual(self.client.get(f'/api/movies/{film}/').data['rating_count'], 0)
        self.assertEqual(self.client.post('/api/reviews/', {}).status_code, 401)
        self.client.force_authenticate(self.staff)
        self.assertEqual(self.client.patch(f'/api/reviews/{review}/', {'text': 'changed'}).status_code, 403)
        self.assertEqual(self.client.post(f'/api/reviews/{review}/moderate/', {'status': 'published'}).status_code, 200)
        self.client.force_authenticate(User.objects.create_user('outsider'))
        self.assertEqual(self.client.patch(f'/api/reviews/{review}/', {'text': 'changed'}).status_code, 404)
        self.assertEqual(self.client.delete(f'/api/reviews/{review}/').status_code, 404)
        self.client.force_authenticate(None)
        movie = self.client.get(f'/api/movies/{film}/').data
        self.assertEqual(movie['average_rating'], 4)
        self.assertEqual(movie['rating_count'], 1)
        self.assertEqual(self.client.get('/api/reviews/?status=rejected').data['count'], 0)
        self.client.force_authenticate(self.user)
        self.assertEqual(self.client.patch(f'/api/reviews/{review}/', {'rating': 5}).status_code, 200)
        self.assertEqual(Review.objects.get(pk=review).status, 'pending')
        self.assertEqual(self.client.get(f'/api/movies/{film}/').data['rating_count'], 0)

    def test_review_validation_and_movie_identity(self):
        film = self.show.movie_id
        for rating in [0, 6]:
            self.assertEqual(self.client.post('/api/reviews/', {'movie': film, 'rating': rating, 'text': 'Review'}).status_code, 400)
        self.assertEqual(self.client.post('/api/reviews/', {'movie': film, 'rating': 3, 'text': 'x' * 2001}).status_code, 400)
        result = self.client.post('/api/reviews/', {'movie': film, 'rating': 3, 'text': 'Review'})
        other = Movie.objects.create(title='Other', duration=80, release_date=self.show.movie.release_date)
        self.assertEqual(self.client.patch(f"/api/reviews/{result.data['id']}/", {'movie': other.id}).status_code, 400)

    def test_favorites_are_private_idempotent_and_persistent(self):
        url = f'/api/movies/{self.show.movie_id}/favorite/'
        for _ in range(2):
            self.assertEqual(self.client.post(url).data, {'is_favorite': True})
        self.assertEqual(Favorite.objects.count(), 1)
        self.assertEqual(self.client.get('/api/favorites/').data['results'][0]['id'], self.show.movie_id)
        self.client.force_authenticate(self.staff)
        self.assertEqual(self.client.get('/api/favorites/').data['count'], 0)
        self.assertFalse(self.client.get(url).data['is_favorite'])
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get('/api/favorites/').status_code, 401)
        self.assertEqual(self.client.post(url).status_code, 401)
        self.client.force_authenticate(self.user)
        self.assertTrue(self.client.get(url).data['is_favorite'])
        for _ in range(2):
            self.assertFalse(self.client.delete(url).data['is_favorite'])

    def test_metadata_permissions_legacy_and_gallery(self):
        url = f'/api/movies/{self.show.movie_id}/'
        original = self.client.get(url).data
        self.assertEqual(original['screening_status'], 'unspecified')
        self.assertEqual(original['images'], [])
        self.assertEqual(self.client.patch(url, {'director': 'Director'}).status_code, 403)
        self.client.force_authenticate(self.staff)
        self.assertEqual(self.client.patch(url, {'trailer_url': 'http://example.com/video.mp4'}).status_code, 400)
        self.assertEqual(self.client.patch(url, {'screening_status': 'invalid'}).status_code, 400)
        self.assertEqual(self.client.patch(url, {'director': 'Director', 'trailer_url': 'https://example.com/trailer.mp4', 'screening_status': 'coming_soon'}).status_code, 200)
        with TemporaryDirectory() as media, override_settings(MEDIA_ROOT=media):
            image = BytesIO()
            Image.new('RGB', (8, 8)).save(image, 'PNG')
            result = self.client.post('/api/movie-images/', {'movie': self.show.movie_id, 'image': SimpleUploadedFile('frame.png', image.getvalue(), content_type='image/png'), 'caption': 'Frame'})
            self.assertEqual(result.status_code, 201, result.data)
            self.client.force_authenticate(None)
            movie = self.client.get(url).data
            self.assertEqual(movie['director'], 'Director')
            self.assertEqual(movie['title'], original['title'])
            self.assertEqual(movie['images'][0]['caption'], 'Frame')
            other = Movie.objects.create(title='No gallery', duration=80, release_date=self.show.movie.release_date)
            self.assertEqual(self.client.get(f'/api/movie-images/?movie={other.id}').data['count'], 0)
            self.assertEqual(self.client.delete(f"/api/movie-images/{result.data['id']}/").status_code, 401)
