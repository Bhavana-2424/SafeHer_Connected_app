
from sqlalchemy import func
from models.review import Review
from models.booking import Booking

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field
from models.trip import DriverLicence, RiderDeclaration
from routes.trips import decoded_image, lock
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from database.connection import get_db
from models.provider import Provider
from models.user import User
from schemas.provider import (
    DriverApplication,
    ProviderResponse,
    ProviderUpdate,
    AvailabilityUpdate
)
from utils.dependencies import get_current_user, get_admin_user

router = APIRouter(
    prefix="/providers",
    tags=["Women Drivers"]
)


# Register a driver
@router.post("/register", response_model=ProviderResponse, status_code=201)
def register_provider(
    provider: DriverApplication,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    existing = db.query(Provider).filter(
        Provider.user_id == current_user.id
    ).first()

    if existing:
        raise HTTPException(
            status_code=409,
            detail="Driver profile already exists"
        )

    image = decoded_image(provider.licence_image) if provider.licence_image else None
    if image is not None and not db.get(RiderDeclaration, current_user.id):
        raise HTTPException(403, 'Confirm the woman self-declaration first.')
    new_provider = Provider(user_id=current_user.id,
        **provider.model_dump(exclude={'licence_image', 'available', 'fare_per_km'}),
        available=False, verified=False, fare_per_km=18)

    db.add(new_provider)

    try:
        db.flush()
        if image is not None:
            db.add(DriverLicence(id=new_provider.id, image=image))
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Driver profile or vehicle number already exists"
        )

    db.refresh(new_provider)

    return new_provider


# Search verified drivers
@router.get("/search", response_model=list[ProviderResponse])
def search_providers(
    vehicle_type: str | None = None,
    location: str | None = None,
    available: bool | None = True,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(Provider).filter(
        Provider.verified == True,
        Provider.user_id != current_user.id
    )

    if available is not None:
        query = query.filter(
            Provider.available == available
        )

    if vehicle_type:
        query = query.filter(
            Provider.vehicle_type.ilike(f"%{vehicle_type}%")
        )

    if location:
        query = query.filter(
            Provider.location.ilike(f"%{location}%")
        )

    results = []

    for provider in query.all():
        user = db.get(User, provider.user_id)

        rating, review_count = db.query(
            func.avg(Review.rating),
            func.count(Review.id)
        ).filter(
            Review.provider_id == provider.id
        ).one()

        completed_rides = db.query(Booking).filter(
            Booking.provider_id == provider.id,
            Booking.status == "completed"
        ).count()

        data = ProviderResponse.model_validate(
            provider
        ).model_dump()

        data.update({
            "full_name": user.full_name,
            "rating": round(float(rating), 1) if rating is not None else None,
            "review_count": review_count,
            "completed_rides": completed_rides
        })

        results.append(data)

    return results


# Get driver profile
@router.get("/me", response_model=ProviderResponse)
def get_my_provider_profile(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    provider = db.query(Provider).filter(
        Provider.user_id == current_user.id
    ).first()

    if not provider:
        raise HTTPException(
            status_code=404,
            detail="Driver profile not found"
        )

    return provider


# Update driver profile
@router.put("/me", response_model=ProviderResponse)
def update_provider_profile(
    update: ProviderUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    provider = db.query(Provider).filter(
        Provider.user_id == current_user.id
    ).first()

    if not provider:
        raise HTTPException(
            status_code=404,
            detail="Driver profile not found"
        )

    if (
        provider.vehicle_type != update.vehicle_type
        or provider.vehicle_number != update.vehicle_number
        or provider.location != update.location
        or provider.city != update.city
        or provider.experience != update.experience
        or provider.description != update.description
    ):
        provider.verified = False

    for key, value in update.model_dump(exclude={"fare_per_km", "available"}).items():
        setattr(provider, key, value)

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Vehicle number already registered"
        )

    db.refresh(provider)

    return provider


# Update driver availability
@router.patch("/availability", response_model=ProviderResponse)
def update_availability(
    update: AvailabilityUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    provider = db.query(Provider).filter(
        Provider.user_id == current_user.id
    ).first()

    if not provider:
        raise HTTPException(
            status_code=404,
            detail="Driver profile not found"
        )

    if update.available and (not provider.verified or not db.get(DriverLicence, provider.id)):
        raise HTTPException(403, "Approval and a driving licence are required to go online")
    provider.available = update.available

    db.commit()
    db.refresh(provider)

    return provider


# Admin: View unverified drivers
@router.get("/unverified", response_model=list[ProviderResponse])
def get_unverified_providers(
    db: Session = Depends(get_db),
    admin: User = Depends(get_admin_user)
):
    return db.query(Provider).filter(
        Provider.verified == False
    ).all()


# Admin: Verify driver
@router.patch("/{provider_id}/verify", response_model=ProviderResponse)
def verify_provider(
    provider_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(get_admin_user)
):
    provider = db.query(Provider).filter(
        Provider.id == provider_id
    ).first()

    if not provider:
        raise HTTPException(
            status_code=404,
            detail="Driver not found"
        )

    if not db.get(DriverLicence, provider_id) or not db.get(RiderDeclaration, provider.user_id):
        raise HTTPException(409, "A licence and self-declaration are required")
    provider.verified = True

    db.commit()
    db.refresh(provider)

    return provider


class LicenceUpload(BaseModel):
    image: str = Field(max_length=2_666_668)


class Fare(BaseModel):
    fare_per_km: float = Field(gt=0, le=500, allow_inf_nan=False)


@router.get('/admin')
def admin_list(db: Session = Depends(get_db), admin: User = Depends(get_admin_user)):
    return [dict(ProviderResponse.model_validate(p).model_dump(),
            full_name=db.get(User, p.user_id).full_name,
            licence_on_file=bool(db.get(DriverLicence, p.id)),
            self_declared_woman=bool(db.get(RiderDeclaration, p.user_id))) for p in db.query(Provider).all()]


@router.get('/me/licence/status')
def licence_status(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    p = get_my_provider_profile(db, user)
    return {'on_file': bool(db.get(DriverLicence, p.id))}


@router.put('/me/licence')
def licence_upload(body: LicenceUpload, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    image = decoded_image(body.image)
    lock(db)
    p = get_my_provider_profile(db, user)
    if not db.get(RiderDeclaration, user.id):
        raise HTTPException(403, 'Confirm the woman self-declaration first.')
    db.merge(DriverLicence(id=p.id, image=image))
    p.verified = p.available = False
    db.commit()
    return {'on_file': True}


@router.get('/{provider_id}/licence')
def licence_view(provider_id: int, db: Session = Depends(get_db), admin: User = Depends(get_admin_user)):
    doc = db.get(DriverLicence, provider_id)
    if not doc:
        raise HTTPException(404, 'No document on file')
    return Response(doc.image, media_type='image/jpeg', headers={'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'})


@router.patch('/{provider_id}/fare')
def set_fare(provider_id: int, body: Fare, db: Session = Depends(get_db), admin: User = Depends(get_admin_user)):
    lock(db)
    p = db.get(Provider, provider_id)
    if not p:
        raise HTTPException(404, 'Driver not found')
    p.fare_per_km = body.fare_per_km
    db.commit()
    return {'fare_per_km': p.fare_per_km}
