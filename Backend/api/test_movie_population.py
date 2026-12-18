import json
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import override_settings
from rest_framework.test import APITransactionTestCase

from .models import Movie, MovieImage
from .tests import Fixtures


class MoviePopulationTests(Fixtures, APITransactionTestCase):
    def setUp(self):
        super().setUp()
        Movie.objects.filter(pk=self.show.movie_id).update(description='Existing synopsis', genre='Drama')

    def test_preview_preserves_sales_and_apply_is_repeatable(self):
        self.hold()
        movie = self.show.movie
        with TemporaryDirectory() as directory, override_settings(MEDIA_ROOT=directory):
            root = Path(directory)
            (root / 'frame.jpg').write_bytes(b'existing trusted media')
            data_file = root / 'catalog.json'
            data_file.write_text(json.dumps({'movies': [{'id': movie.id, 'expected_title': movie.title, 'runtime': 81, 'fields': {'director': 'Verified director'}, 'images': [{'path': 'frame.jpg', 'caption': 'Source image'}]}]}), encoding='utf-8')
            with patch('api.management.commands.populate_movie_details.DATA_FILE', data_file), patch('api.management.commands.populate_movie_details.BACKUP_DIR', root / 'backups'):
                call_command('populate_movie_details', stdout=StringIO())
                movie.refresh_from_db()
                self.assertEqual(movie.director, '')
                self.assertFalse(MovieImage.objects.exists())
                for _ in range(2):
                    call_command('populate_movie_details', apply=True, stdout=StringIO())
                movie.refresh_from_db()
                self.assertEqual(movie.director, 'Verified director')
                self.assertEqual(movie.duration, 80)
                self.assertEqual(MovieImage.objects.count(), 1)
                self.assertEqual(movie.showtimes.first().bookings.count(), 1)
                self.assertEqual(len(list((root / 'backups').glob('*.sqlite3'))), 2)

    def test_wrong_identity_rolls_back_entire_import(self):
        film = self.show.movie
        with TemporaryDirectory() as directory:
            data_file = Path(directory) / 'catalog.json'
            other = Movie.objects.create(title='Another film', duration=80, release_date=film.release_date)
            data_file.write_text(json.dumps({'movies': [
                {'id': film.id, 'expected_title': film.title, 'runtime': 80, 'fields': {'director': 'Changed'}},
                {'id': other.id, 'expected_title': 'Wrong edition', 'runtime': 80, 'fields': {'director': 'Wrong'}}
            ]}), encoding='utf-8')
            with patch('api.management.commands.populate_movie_details.DATA_FILE', data_file), patch('api.management.commands.populate_movie_details.BACKUP_DIR', Path(directory) / 'backups'):
                with self.assertRaises(CommandError):
                    call_command('populate_movie_details', apply=True, stdout=StringIO())
            film.refresh_from_db()
            self.assertEqual(film.director, '')
