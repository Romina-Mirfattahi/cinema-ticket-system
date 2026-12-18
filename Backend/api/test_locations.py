from rest_framework.test import APITestCase
from .tests import Fixtures
from .models import Cinema, Hall, Showtime, User


class LocationTests(Fixtures, APITestCase):
    def test_locations_cover_provinces_and_dependent_cities(self):
        self.client.force_authenticate(None)
        data = self.client.get('/api/locations/').data
        self.assertEqual(len(data), 31)
        self.assertIn('تبریز', data['آذربایجان شرقی'])
        self.assertNotIn('تبریز', data['تهران'])
        self.assertTrue(all(cities for cities in data.values()))

    def test_profile_saves_and_rejects_mismatched_city(self):
        response = self.client.patch('/api/profile/', {'province': 'فارس', 'city': 'شیراز'})
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(self.client.get('/api/profile/').data['city'], 'شیراز')
        self.assertEqual(self.client.patch('/api/profile/', {'city': 'تبریز'}).status_code, 400)
        self.assertEqual(self.client.patch('/api/profile/', {'province': 'تهران'}).status_code, 400)
        self.client.force_authenticate(User.objects.create_user('other-location'))
        self.assertEqual(self.client.get('/api/profile/').data['city'], '')

    def test_showtime_filter_never_leaks_other_city_or_homonymous_province(self):
        cinema = Cinema.objects.create(name='Local', city='تهران', province='تهران')
        hall = Hall.objects.create(cinema=cinema, name='Local hall', capacity=10)
        local = Showtime.objects.create(movie=self.show.movie, hall=hall, start_time=self.show.start_time, end_time=self.show.end_time, price=100)
        wrong = Cinema.objects.create(name='Other province', city='تهران', province='فارس')
        wrong_hall = Hall.objects.create(cinema=wrong, name='Other hall', capacity=10)
        Showtime.objects.create(movie=self.show.movie, hall=wrong_hall, start_time=self.show.start_time, end_time=self.show.end_time, price=100)
        self.client.force_authenticate(None)
        response = self.client.get('/api/showtimes/', {'upcoming':'1', 'city':'تهران', 'province':'تهران'})
        self.assertEqual([row['id'] for row in response.data['results']], [local.pk])
        self.assertEqual(response.data['results'][0]['province'], 'تهران')

    def test_admin_cinema_rejects_invalid_pair(self):
        self.client.force_authenticate(self.staff)
        response = self.client.post('/api/cinemas/', {'name':'City cinema','location':'Address','city':'تبریز','province':'تهران'})
        self.assertEqual(response.status_code, 400)
        response = self.client.post('/api/cinemas/', {'name':'City cinema','location':'Address','city':'تبریز','province':'آذربایجان شرقی'})
        self.assertEqual(response.status_code, 201, response.data)
