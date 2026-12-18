"""Physical coordinates, availability and adjacency share one seat-map contract."""
from collections import defaultdict
from decimal import Decimal

from django.utils import timezone

from . import sales


def unit_price(showtime, seat):
    return (showtime.price + seat.price_extra).quantize(Decimal('0.01'))


def seat_map(showtime):
    now = timezone.now()
    hall = showtime.hall
    taken = dict(sales.occupied(showtime, now).values_list('seat_id', 'booking__status'))
    places = list(hall.seats.order_by('row', 'number', 'id'))
    labels = list(dict.fromkeys(s.row for s in places))
    columns = defaultdict(int)
    result = []
    for seat in places:
        columns[seat.row] += 1
        state = 'free'
        if not seat.is_active:
            state = 'blocked'
        elif showtime.start_time <= now:
            state = 'closed'
        elif seat.pk in taken:
            state = 'sold' if taken[seat.pk] == 'confirmed' else 'held'
        result.append({'id': seat.pk, 'row': seat.row, 'number': seat.number,
                       'map_row': seat.map_row or labels.index(seat.row) + 1,
                       'map_column': seat.map_column or columns[seat.row],
                       'seat_type': seat.seat_type, 'unit_price': str(unit_price(showtime, seat)),
                       'is_available': state == 'free', 'state': state})
    return {'hall': {'id': hall.id, 'name': hall.name, 'map_rows': hall.map_rows,
                     'map_columns': hall.map_columns, 'aisle_after': hall.aisle_after,
                     'screen_position': hall.screen_position, 'layout_confirmed': hall.layout_confirmed},
            'seats': result, 'available_count': sum(s['is_available'] for s in result),
            'registered_count': len(result), 'sellable_capacity': sum(s.is_active for s in places),
            'server_time': now.isoformat()}


def suggest(layout, count, seat_type):
    hall = layout['hall']
    groups = defaultdict(list)
    for seat in layout['seats']:
        if seat['is_available'] and (seat_type == 'any' or seat['seat_type'] == seat_type):
            groups[seat['map_row']].append(seat)
    candidates = []
    for row, seats in groups.items():
        seats.sort(key=lambda seat: seat['map_column'])
        for start in range(len(seats) - count + 1):
            group = seats[start:start + count]
            columns = [seat['map_column'] for seat in group]
            if any(b != a + 1 or a in hall['aisle_after'] for a, b in zip(columns, columns[1:])):
                continue
            depth = row if hall['screen_position'] == 'front' else hall['map_rows'] + 1 - row
            score = abs(depth - (hall['map_rows'] + 1) * 2 / 3) * 2 + abs(sum(columns) / count - (hall['map_columns'] + 1) / 2)
            candidates.append((score, row, columns[0], group))
    if not candidates:
        raise sales.Conflict('صندلی آزاد کنار هم با این شرایط پیدا نشد؛ تعداد یا نوع را تغییر بده.')
    group = min(candidates, key=lambda item: item[:3])[3]
    return {'seat_ids': [seat['id'] for seat in group],
            'total_price': str(sum((Decimal(seat['unit_price']) for seat in group), Decimal('0.00'))),
            'server_time': layout['server_time']}
