from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal
from pathlib import Path

from django.core import serializers
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.forms.models import model_to_dict

from api.models import Cinema, Hall, Movie, Seat, Showtime


CINEMAS = (
    ('تهران', 'تهران', 'پردیس سینمایی آفتاب تهران', 'سعادت‌آباد'),
    ('تهران', 'تهران', 'پردیس سینمایی سپیدار تهران', 'تهرانپارس'),
    ('آذربایجان شرقی', 'تبریز', 'پردیس سینمایی سهند تبریز', 'ولیعصر'),
    ('آذربایجان شرقی', 'تبریز', 'پردیس سینمایی ارغوان تبریز', 'ائل‌گلی'),
    ('فارس', 'شیراز', 'پردیس سینمایی نارنج شیراز', 'معالی‌آباد'),
    ('فارس', 'شیراز', 'پردیس سینمایی سرو شیراز', 'قصردشت'),
    ('اصفهان', 'اصفهان', 'پردیس سینمایی زاینده‌رود', 'جلفا'),
    ('اصفهان', 'اصفهان', 'پردیس سینمایی چهارباغ', 'چهارباغ بالا'),
)
HALLS = (
    ('سالن ۱', 8, 12, Decimal('150000.00')),
    ('سالن ۲', 6, 10, Decimal('130000.00')),
)
FIRST_DAY = date(2027, 1, 5)  # 15 Dey 1405
DAY_OFFSETS = (0, 3, 7, 11, 15, 20, 25, 30)  # Through 15 Bahman 1405
SHOW_HOURS = (12, 16, 20)
TEHRAN_TIME = timezone(timedelta(hours=3, minutes=30))
MOVIE_CATALOG = Path(__file__).resolve().parents[2] / 'data' / 'winter_movies.json'


class Command(BaseCommand):
    help = 'Add sample cinemas and bookable showtimes for 15 Dey through 15 Bahman 1405.'

    def add_arguments(self, parser):
        parser.add_argument(
            '--import-movies', action='store_true',
            help='Import missing films from the winter program catalog before creating showtimes.',
        )

    @transaction.atomic
    def handle(self, *args, **options):
        movies_added = 0
        if options['import_movies']:
            movies = []
            with MOVIE_CATALOG.open(encoding='utf-8') as catalog:
                for entry in serializers.deserialize('json', catalog):
                    source = entry.object
                    fields = model_to_dict(source, exclude=('id', 'title', 'release_date'))
                    fields['poster'] = source.poster.name
                    movie, created = Movie.objects.get_or_create(
                        title=source.title, release_date=source.release_date, defaults=fields,
                    )
                    movies_added += created
                    if movie.screening_status in ('unspecified', 'now_showing'):
                        movies.append(movie)
        else:
            movies = list(
                Movie.objects.filter(screening_status__in=('unspecified', 'now_showing')).order_by('pk')
            )
        if not movies:
            raise CommandError('Add at least one movie eligible for screening before running this command.')

        cinemas_added = halls_added = seats_added = showtimes_added = 0
        city_halls = {}
        for province, city, name, neighborhood in CINEMAS:
            cinema, created = Cinema.objects.get_or_create(
                name=name, city=city, defaults={
                    'province': province,
                    'location': f'نشانی نمونه، {city}، {neighborhood}',
                },
            )
            cinemas_added += created
            for hall_name, rows, columns, price in HALLS:
                hall, created = Hall.objects.get_or_create(
                    cinema=cinema, name=hall_name, defaults={
                        'capacity': rows * columns,
                        'map_rows': rows,
                        'map_columns': columns,
                        'aisle_after': [columns // 2],
                        'layout_confirmed': True,
                    },
                )
                if created:
                    Seat.objects.bulk_create(
                        Seat(hall=hall, row=str(row), number=column, map_row=row, map_column=column)
                        for row in range(1, rows + 1)
                        for column in range(1, columns + 1)
                    )
                    halls_added += 1
                    seats_added += hall.capacity
                city_halls.setdefault(city, []).append((hall, price))

        for halls in city_halls.values():
            movie_index = 0
            for offset in DAY_OFFSETS:
                day = FIRST_DAY + timedelta(days=offset)
                for hour in SHOW_HOURS:
                    start = datetime.combine(day, time(hour), tzinfo=TEHRAN_TIME)
                    for hall, price in halls:
                        movie = movies[movie_index % len(movies)]
                        movie_index += 1
                        if hall.showtimes.filter(start_time=start).exists():
                            continue
                        showtime = Showtime(
                            hall=hall, movie=movie, start_time=start,
                            end_time=start + timedelta(minutes=movie.duration), price=price,
                        )
                        showtime.full_clean()
                        showtime.save()
                        showtimes_added += 1

        self.stdout.write(self.style.SUCCESS(
            f'Added {movies_added} movies, {cinemas_added} cinemas, {halls_added} halls, '
            f'{seats_added} seats and {showtimes_added} showtimes.'
        ))
