"""Additive tables: existing users, providers, and bookings need no column migration."""
from sqlalchemy import Boolean, Column, Float, ForeignKey, Integer, JSON, LargeBinary, String
from database.connection import Base


class Trip(Base):
    __tablename__ = 'trip_lifecycle'
    id = Column(ForeignKey('bookings.id'), primary_key=True)
    booked_for = Column(String(8), default='self', nullable=False)
    language = Column(String(30), default='', nullable=False)
    vehicle = Column(String(20), nullable=True)
    nonce = Column(String(40), nullable=True)
    attempts = Column(Integer, default=0, nullable=False)
    accepted_at = Column(Float)
    started_at = Column(Float)
    ended_at = Column(Float)
    plan = Column(JSON, default=list, nullable=False)
    path = Column(JSON, default=list, nullable=False)
    last_at = Column(Float)
    off_count = Column(Integer, default=0, nullable=False)
    off = Column(Boolean, default=False, nullable=False)
    share_hash = Column(String(64), unique=True)
    share_until = Column(Float)


class TripRouteChoice(Base):
    """Explicit route card choice; separate table keeps existing SQLite files compatible."""
    __tablename__ = 'trip_route_choices'
    id = Column(ForeignKey('trip_lifecycle.id'), primary_key=True)
    mode = Column(String(20), nullable=False)


class TripIncident(Base):
    __tablename__ = 'trip_incidents'
    id = Column(Integer, primary_key=True)
    trip_id = Column(ForeignKey('trip_lifecycle.id'), index=True, nullable=False)
    kind = Column(String(25), nullable=False)
    actor = Column(String(20), nullable=False)
    number = Column(String(4))
    at = Column(Float, nullable=False)
    position = Column(JSON)
    status = Column(String(18), default='open', nullable=False)
    resolution = Column(String(100))


class DriverLicence(Base):
    __tablename__ = 'driver_licences'
    id = Column(ForeignKey('providers.id'), primary_key=True)
    image = Column(LargeBinary, nullable=False)


class RiderDeclaration(Base):
    __tablename__ = 'rider_declarations'
    id = Column(ForeignKey('users.id'), primary_key=True)


class ProfilePhoto(Base):
    __tablename__ = 'profile_photos'
    id = Column(ForeignKey('users.id'), primary_key=True)
    image = Column(LargeBinary, nullable=False)
