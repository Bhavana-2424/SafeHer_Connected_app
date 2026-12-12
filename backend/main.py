import asyncio
import logging
import os
from contextlib import asynccontextmanager, suppress

from fastapi.concurrency import run_in_threadpool
from database.connection import SessionLocal
from routes import live_app, trips

from routes import risk, routing

from fastapi.middleware.cors import CORSMiddleware
from models.review import Review
from routes.reviews import router as reviews_router

from models.booking import Booking
from routes.bookings import router as bookings_router

from models.provider import Provider
from routes.providers import router as providers_router

from routes.auth import router as auth_router
from fastapi import FastAPI
from routes.services import router as services_router

from database.connection import Base, engine
from models.user import User
from email_validator import EmailNotValidError, validate_email
from sqlalchemy import select
from utils.security import hash_password, verify_password

def check_trip_signals():
    with SessionLocal() as db:
        trips.watch(db)


def provision_pilot_admin():
    """Optional server-only setup for test hosts without an interactive shell."""
    raw_email = os.environ.get('SAFEHER_PILOT_ADMIN_EMAIL')
    password = os.environ.get('SAFEHER_PILOT_ADMIN_PASSWORD')
    if raw_email is None and password is None:
        return
    if not raw_email or not password or not 20 <= len(password) <= 128:
        raise RuntimeError('Pilot Admin requires a valid email and a generated password of 20–128 characters.')
    try:
        email = validate_email(raw_email.strip(), check_deliverability=False).normalized.lower()
    except EmailNotValidError:
        raise RuntimeError('Pilot Admin email is invalid.') from None
    with SessionLocal() as db:
        existing = db.scalar(select(User).where(User.email == email))
        if existing is not None:
            # Never take over, promote, or reset an account that registered this email.
            if existing.role != 'admin' or not verify_password(password, existing.hashed_password):
                raise RuntimeError('Pilot Admin email already exists with different credentials or role. Use a new reserved email.')
            return
        db.add(User(full_name='SafeHer Pilot Admin', email=email, hashed_password=hash_password(password), role='admin'))
        db.commit()
    logging.getLogger(__name__).info('Optional pilot administrator created.')


@asynccontextmanager
async def lifespan(app):
    await run_in_threadpool(provision_pilot_admin)
    async def monitor():
        while True:
            try:
                await run_in_threadpool(check_trip_signals)
            except Exception:
                logging.getLogger(__name__).exception('SafeHer GPS watchdog failed')
            await asyncio.sleep(5)

    task = asyncio.create_task(monitor())
    try:
        yield
    finally:
        task.cancel()
        with suppress(asyncio.CancelledError):
            await task


app = FastAPI(
    lifespan=lifespan,
    title="Women Safety Platform",
    description="Women-for-Women Services and Safety Route Recommendations",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:5500",
        "http://localhost:5500"
    ],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"]
)

# Create database tables
Base.metadata.create_all(bind=engine)

app.include_router(live_app.router)
app.include_router(trips.router)
app.include_router(services_router)
app.include_router(auth_router)
app.include_router(providers_router)
app.include_router(bookings_router)
app.include_router(reviews_router)
app.include_router(risk.router)
app.include_router(routing.router)

@app.get("/")
def home():
    return {
        "message": "Welcome to Women Safety Platform",
        "status": "Backend is running successfully"
    }

@app.get("/health")
def health_check():
    return {"status": "healthy"}
