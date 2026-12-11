from datetime import datetime, timezone
from itertools import permutations

import pytest
from fastapi import HTTPException

from routes.trips import LANDMARKS, coordinates
from schemas.routing import RouteRequest
from services.routing_service import calculate_routes


PUBLISHED = {
    'central bengaluru': (12.971600, 77.594600),
    'cubbon park': (12.976300, 77.592900),
    'mg road metro station': (12.975600, 77.606800),
    'vidhana soudha': (12.979100, 77.591300),
    'kanteerava stadium': (12.970200, 77.593300),
    'garuda mall': (12.970500, 77.609900),
    'ub city': (12.971600, 77.595100),
    'commercial street': (12.983600, 77.608200),
    'visvesvaraya museum': (12.975100, 77.596000),
    'shivajinagar bus station': (12.983409, 77.603104),
    'shantinagara ttmc': (12.954469, 77.592434),
}


def test_published_booking_landmarks_and_route_coverage():
    assert PUBLISHED.items() <= LANDMARKS.items()
    for alias, name in {'Shivajinagar': 'shivajinagar bus station',
                        'Shivajainagr': 'shivajinagar bus station',
                        'Shantinagar': 'shantinagara ttmc',
                        'Shantinagara': 'shantinagara ttmc'}.items():
        assert coordinates(alias) == coordinates(name)
    for start, end in permutations(PUBLISHED, 2):
        request = RouteRequest(origin=coordinates(start), destination=coordinates(end),
                               time=datetime(2026, 12, 5, 12, tzinfo=timezone.utc))
        # Two points very close together snap to one road node in the existing graph.
        if {start, end} == {'central bengaluru', 'ub city'}:
            with pytest.raises(HTTPException) as error:
                calculate_routes(request)
            assert error.value.detail == 'Origin and destination are too close'
        else:
            result = calculate_routes(request)
            assert {x.route_type for x in result.routes} == {'shortest', 'balanced', 'lower_risk'}, (start, end)
            assert all(x.distance_km > 0 and len(x.geometry) >= 2 for x in result.routes), (start, end)
