import json
from functools import lru_cache
from pathlib import Path

from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView


def normalize_place(value):
    return ' '.join(value.replace('ي', 'ی').replace('ك', 'ک').replace('\u200c', ' ').split())


@lru_cache(maxsize=1)
def locations():
    root = Path(__file__).parent / 'data'
    provinces = json.loads((root / 'iran-provinces-source.json').read_text(encoding='utf-8-sig'))
    cities = json.loads((root / 'iran-cities-source.json').read_text(encoding='utf-8-sig'))
    return {p['name']: sorted(set(c['name'] for c in cities if c['province_id'] == p['id'])) for p in provinces}


def canonical_location(province, city):
    for name, cities in locations().items():
        if normalize_place(name) == normalize_place(province):
            for candidate in cities:
                if normalize_place(candidate) == normalize_place(city):
                    return name, candidate
    raise ValidationError({'city': 'شهر باید از شهرهای استان انتخاب‌شده باشد.'})


class LocationsView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request):
        return Response(locations())
