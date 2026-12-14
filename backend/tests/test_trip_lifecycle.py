"""Isolated integration test. Uses a temporary SQLite database and a controlled GPS clock."""
import base64
from datetime import datetime
from io import BytesIO

from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker

from database.connection import Base, get_db
from main import app
from models.trip import Trip
from models.user import User
from routes import trips


def test_roles_trip_incidents_and_shares(tmp_path, monkeypatch):
    engine = create_engine(f'sqlite:///{(tmp_path / "ride.db").as_posix()}')
    Base.metadata.create_all(engine)
    Session = sessionmaker(engine)

    def override():
        with Session() as db:
            yield db

    monkeypatch.setitem(app.dependency_overrides, get_db, override)
    clock = [trips.time()]
    monkeypatch.setattr(trips, 'time', lambda: clock[0])
    c = TestClient(app)

    def account(name):
        email = f'{name}@example.com'
        password = 'TestingOnly123'
        assert c.post('/auth/register', json={'email':email,'password':password,'full_name':f'Test {name}',
                      'phone':'9000000000','self_declared_woman':True}).status_code == 201
        token = c.post('/auth/login', json={'email':email,'password':password}).json()['access_token']
        return {'Authorization':f'Bearer {token}'}

    rider, driver, admin, outsider = map(account, ('rider','driver','admin','outsider'))
    with Session.begin() as db:
        db.scalar(select(User).where(User.email=='admin@example.com')).role = 'admin'
    pic = BytesIO(); Image.new('RGB',(12,12),'white').save(pic,'PNG')
    data = {'vehicle_type':'Auto','vehicle_number':'TEST01','location':'Bengaluru','experience':2,
            'licence_image':base64.b64encode(pic.getvalue()).decode()}
    p = c.post('/providers/register', headers=driver, json=data)
    assert p.status_code == 201, p.text
    pid = p.json()['id']
    assert c.get(f'/providers/{pid}/licence',headers=rider).status_code == 403
    assert c.get(f'/providers/{pid}/licence',headers=admin).headers['content-type'] == 'image/jpeg'
    assert c.patch('/providers/availability',headers=driver,json={'available':True}).status_code == 403
    assert c.patch(f'/providers/{pid}/verify',headers=admin).status_code == 200
    assert c.patch(f'/providers/{pid}/fare',headers=driver,json={'fare_per_km':20}).status_code == 403
    assert c.patch(f'/providers/{pid}/fare',headers=admin,json={'fare_per_km':20}).status_code == 200
    assert c.patch('/providers/availability',headers=driver,json={'available':True}).status_code == 200
    at = datetime.now(trips.IST)
    req = {'vehicle_type':'Auto','pickup':'MG Road Metro Station','destination':'Cubbon Park','ride_date':at.date().isoformat(),
           'ride_time':at.strftime('%H:%M'), 'ride_type':'Economy','seats':1,'payment_method':'Cash'}

    def book():
        r = c.post('/trips/match',headers=rider,json=req)
        assert r.status_code == 201, r.text
        assert r.json()['route_mode'] is None
        assert r.json()['total_fare'] == round(20*r.json()['distance_km'],2)
        return r.json()['id']

    rid = book()
    def action(path, auth, data=None):
        return c.post(f'/trips/{rid}/{path}',headers=auth,json=data)

    assert c.post('/trips/match',headers=rider,json=req).status_code == 409
    assert action('decision',outsider,{'status':'accepted'}).status_code == 404
    assert action('decision',driver,{'status':'accepted'}).status_code == 200
    pin = c.get('/trips/list/rider',headers=rider).json()[0]['pickup_pin']
    assert len(pin)==4 and pin.isdigit()
    assert 'pickup_pin' not in c.get('/trips/list/driver',headers=driver).json()[0]
    assert 'pickup_pin' not in c.get('/trips/list/admin',headers=admin).json()[0]
    assert c.get('/trips/list/admin',headers=outsider).status_code == 403
    assert c.patch(f'/bookings/{rid}/complete',headers=rider).status_code == 409
    assert action('start',rider,{'pin':pin}).status_code == 404
    for participant in (rider, driver):
        assert action('share',participant).status_code == 409
    bad = '0000' if pin!='0000' else '0001'
    for i in range(5):
        assert action('start',driver,{'pin':bad}).status_code == (422 if i<4 else 423)
    assert action('start',driver,{'pin':pin}).status_code == 423
    assert 'pickup_pin' not in c.get('/trips/list/rider',headers=rider).json()[0]
    assert c.post(f'/bookings/{rid}/cancel',headers=rider).status_code == 200

    # All three explicit choices use the saved server route, not the default route at PIN start.
    card_req = {**req, 'pickup':'Garuda Mall', 'destination':'Commercial Street', 'booked_for':'other'}
    assert c.post('/trips/match', headers=rider, json={**card_req, 'route_mode':'unknown'}).status_code == 422
    assert c.patch('/providers/availability', headers=driver, json={'available':False}).status_code == 200
    assert c.get('/trips/rates', headers=rider).json() == {}
    assert c.post('/trips/match', headers=rider, json={**card_req, 'route_mode':'shortest'}).status_code == 409
    assert c.patch('/providers/availability', headers=driver, json={'available':True}).status_code == 200
    calculate = trips.calculate_routes
    with monkeypatch.context() as patch:
        def only_shortest(request):
            result = calculate(request)
            return result.model_copy(update={'routes':[r for r in result.routes if r.route_type == 'shortest']})
        patch.setattr(trips, 'calculate_routes', only_shortest)
        unavailable = c.post('/trips/match', headers=rider, json={**card_req, 'route_mode':'lower_risk'})
        assert unavailable.status_code == 422 and 'unavailable' in unavailable.text
    plans = []
    for mode in trips.ROUTE_NAMES:
        expected = trips.route_for(trips.NewRide(**card_req), mode, strict=True)
        plan_at_booking = [[p.lat,p.lon] for p in expected.geometry]
        plans.append(plan_at_booking)
        created = c.post('/trips/match', headers=rider, json={**card_req, 'route_mode':mode})
        assert created.status_code == 201, created.text
        result = created.json()
        rid = result['id']
        assert result['route_mode'] == mode and result['route_name'] == trips.ROUTE_NAMES[mode]
        assert result['booked_for'] == 'other' and result['ride_type'] == 'Economy'
        assert result['distance_km'] == expected.distance_km
        assert result['total_fare'] == round(20*expected.distance_km,2)
        with Session() as db:
            assert db.get(Trip,rid).plan == plan_at_booking
        assert action('decision',driver,{'status':'accepted'}).status_code == 200
        assert next(x for x in c.get('/trips/list/driver',headers=driver).json() if x['id']==rid)['route_mode'] == mode
        pin = next(x for x in c.get('/trips/list/rider',headers=rider).json() if x['id']==rid)['pickup_pin']
        assert action('start',driver,{'pin':pin}).status_code == 200
        tracked = c.get(f'/trips/{rid}/track',headers=rider).json()
        assert tracked['plan'] == plan_at_booking and tracked['trip']['route_name'] == trips.ROUTE_NAMES[mode]
        assert action('end',driver).status_code == 200
    assert len({tuple(map(tuple,p)) for p in plans}) == 3

    rid = book()
    assert action('decision',driver,{'status':'accepted'}).status_code == 200
    pin = next(x for x in c.get('/trips/list/rider',headers=rider).json() if x['id']==rid)['pickup_pin']
    assert action('start',driver,{'pin':pin}).status_code == 200
    assert c.get(f'/trips/{rid}/track',headers=outsider).status_code == 404
    assert c.get(f'/trips/{rid}/track',headers=admin).json()['state'] == 'waiting'
    for blocked in (admin, outsider):
        assert action('share',blocked).status_code == 404
        assert c.delete(f'/trips/{rid}/share',headers=blocked).status_code == 404
    assert action('share',{}).status_code == 401
    first = action('share',rider).json()['token']
    created = action('share',driver)
    assert created.status_code == 200 and created.json()['expires_at'] == clock[0] + 3600
    token = created.json()['token']
    assert c.post('/trips/shared',json={'token':first}).status_code == 404
    public = c.post('/trips/shared',json={'token':token})
    assert public.headers['cache-control'] == 'no-store'
    assert set(public.json()) == {'state','last','last_at'}
    assert c.delete(f'/trips/{rid}/share',headers=rider).status_code == 204
    assert c.post('/trips/shared',json={'token':token}).status_code == 404
    revived = action('share',rider).json()['token']
    assert c.delete(f'/trips/{rid}/share',headers=driver).status_code == 204
    assert c.post('/trips/shared',json={'token':revived}).status_code == 404
    expiring = action('share',driver).json()['token']
    clock[0] += 3601
    assert c.post('/trips/shared',json={'token':expiring}).status_code == 404
    clock[0] -= 3601
    token = action('share',rider).json()['token']
    assert c.post('/trips/shared',json={'token':expiring}).status_code == 404
    plan = c.get(f'/trips/{rid}/track',headers=admin).json()['plan']
    assert len(plan)>2
    def reading(at):
        clock[0] += 5
        return {'lat':at[0],'lon':at[1],'accuracy':10,'recorded_at':clock[0]}
    assert action('gps',rider,reading(plan[0])).status_code == 404
    for i in range(3):
        assert action('gps',driver,reading([12.991,77.592])).status_code == 204
    assert c.get(f'/trips/{rid}/track',headers=rider).json()['state'] == 'off_route'
    clock[0] += 30
    assert c.get(f'/trips/{rid}/track',headers=admin).json()['state'] == 'delayed'
    clock[0] += 60
    with Session() as db:
        trips.watch(db)
    assert c.post('/trips/shared',json={'token':token}).json()['state'] == 'disconnected'
    assert action('helpline',rider,{'number':'181'}).status_code == 204
    assert action('helpline',driver,{'number':'112'}).status_code == 204
    assert c.get('/trips/incidents',headers=outsider).status_code == 403
    incidents = c.get('/trips/incidents',headers=admin).json()
    assert {i['kind'] for i in incidents} == {'off_route','gps_lost','helpline_tap'}
    assert {i['actor'] for i in incidents if i['kind']=='helpline_tap'} == {'rider','driver'}
    assert action('gps',driver,reading(plan[0])).status_code == 204
    assert all(i['status']=='resolved' for i in c.get('/trips/incidents',headers=admin).json() if i['actor']=='system')
    eid = incidents[0]['id']
    assert c.patch(f'/trips/incidents/{eid}',headers=admin,json={'status':'acknowledged'}).status_code == 200
    assert c.patch(f'/trips/incidents/{eid}',headers=admin,json={'status':'resolved'}).status_code == 200
    assert action('end',rider).status_code == 404
    default_token = action('share',driver).json()['token']
    # An existing/default link cannot be upgraded by a viewer's request.
    private = c.post('/trips/shared',json={'token':default_token,'include_route':True})
    assert set(private.json()) == {'state','last','last_at'}
    expanded = action('share',driver,{'include_route':True})
    assert expanded.status_code == 200 and expanded.json()['include_route'] is True
    expanded_key = expanded.json()['token']
    assert c.post('/trips/shared',json={'token':default_token}).status_code == 404
    shared_route = c.post('/trips/shared',json={'token':expanded_key})
    assert set(shared_route.json()) == {'state','last','last_at','plan','path'}
    assert shared_route.json()['plan'] == plan
    assert all(len(p)==2 for p in shared_route.json()['path'])
    assert c.delete(f'/trips/{rid}/share',headers=rider).status_code == 204
    assert c.post('/trips/shared',json={'token':expanded_key}).status_code == 404
    token = action('share',driver,{'include_route':True}).json()['token']
    assert action('end',driver).json()['status'] == 'completed'
    assert action('share',driver).status_code == 409
    assert action('gps',driver,reading(plan[0])).status_code == 409
    assert c.post('/trips/shared',json={'token':token}).status_code == 404
    assert c.get(f'/trips/{rid}/track',headers=admin).status_code == 409
    assert c.get('/trips/list/rider',headers=rider).json()[0]['total_fare'] > 0
    with Session() as db:
        assert db.get(Trip,rid).path == []
    page = c.get('/app/')
    assert page.status_code == 200
    assert 'cloudflareinsights' not in page.text
    assert 'id="shFacilityToggle"' in page.text and 'id="csData"' in page.text
    assert c.get('/app/facilities.js').status_code == 200
    assert trips.coordinates('Shantinagar').lat == 12.954469
    assert trips.coordinates('Shivajinagar').lon == 77.603104
    assert c.get('/app/trip.js').status_code == 200
    assert c.get('/app/map-context.js').status_code == 200
    context = c.get('/app/map-context.json')
    assert context.status_code == 200
    assert context.headers['content-encoding'] == 'gzip'
    assert context.json()['tiles']
