"""Apply the researched catalog without changing sale history."""
import json
import sqlite3
from contextlib import closing
from pathlib import Path
from uuid import uuid4

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import connection, transaction
from django.utils import timezone

from api.models import Movie, MovieImage

DATA_FILE = Path(__file__).resolve().parents[2] / 'data' / 'movie_details.json'
BACKUP_DIR = settings.BASE_DIR / 'backups'


class Command(BaseCommand):
    help = 'Preview researched movie metadata; use --apply to back up and save it.'

    def add_arguments(self, parser):
        parser.add_argument('--apply', action='store_true')

    def handle(self, *args, **options):
        records = json.loads(DATA_FILE.read_text(encoding='utf-8'))['movies']
        if len({record['id'] for record in records}) != len(records):
            raise CommandError('Duplicate movie identifiers in research file.')
        if options['apply']:
            if connection.in_atomic_block:
                raise CommandError('Run outside an existing transaction so a safe backup can be made.')
            if connection.vendor != 'sqlite':
                raise CommandError('This local catalog import requires a SQLite backup.')
            BACKUP_DIR.mkdir(parents=True, exist_ok=True)
            backup = BACKUP_DIR / f'before-movie-details-{timezone.now():%Y%m%d-%H%M%S}-{uuid4().hex[:8]}.sqlite3'
            with closing(sqlite3.connect(connection.settings_dict['NAME'])) as source, closing(sqlite3.connect(backup)) as target:
                source.backup(target)
            self.stdout.write(f'Backup: {backup}')

        updated = 0
        added_images = 0
        with transaction.atomic():
            for record in records:
                movie = Movie.objects.filter(pk=record['id']).first()
                if movie is None or movie.title != record['expected_title']:
                    raise CommandError(f"Identity mismatch for movie {record['id']}; no catalog updates committed.")
                fields = dict(record['fields'])
                allowed = {'director', 'cast', 'country', 'language', 'release_date', 'genre', 'description', 'trailer_url', 'age_rating'}
                if not set(fields) <= allowed:
                    raise CommandError('Unexpected metadata field in research file.')
                runtime = record['runtime']
                if movie.duration != runtime:
                    booked = movie.showtimes.filter(bookings__isnull=False).exists()
                    too_short = any((show.end_time - show.start_time).total_seconds() < runtime * 60 for show in movie.showtimes.all())
                    if booked or too_short:
                        self.stdout.write(f'Runtime preserved: {movie.id} {movie.title}: stored={movie.duration}, source={runtime}; sale history or schedule conflict.')
                    else:
                        fields['duration'] = runtime
                changed = [name for name, value in fields.items() if str(getattr(movie, name)) != str(value)]
                for name, value in fields.items():
                    setattr(movie, name, value)
                movie.full_clean()
                for position, image in enumerate(record.get('images', [])):
                    path = Path(image['path'])
                    media_root = Path(settings.MEDIA_ROOT).resolve()
                    resolved = (media_root / path).resolve()
                    if not resolved.is_relative_to(media_root) or not resolved.is_file():
                        raise CommandError(f'Missing local gallery image: {path}')
                    if options['apply']:
                        _, created = MovieImage.objects.get_or_create(movie=movie, image=path.as_posix(), defaults={'caption': image['caption'], 'position': position})
                        added_images += int(created)
                if changed:
                    updated += 1
                    self.stdout.write(f'{movie.id} {movie.title}: {", ".join(changed)}')
                    if options['apply']:
                        movie.save(update_fields=changed)
        self.stdout.write(f'{"Applied" if options["apply"] else "Preview"}: {updated} movies; {added_images} gallery images created.')
