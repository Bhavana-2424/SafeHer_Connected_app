"""Run locally, never expose this script as an HTTP route."""
import argparse
from sqlalchemy import select
from database.connection import SessionLocal
from models.user import User
from utils.security import SECRET_KEY  # Load the same .env as the server.

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='Promote an existing local SafeHer account')
    parser.add_argument('email')
    args = parser.parse_args()
    with SessionLocal() as db:
        account = db.scalar(select(User).where(User.email == args.email.strip().lower()))
        if not account:
            parser.exit(1, 'Account not found. Sign up in SafeHer first.\n')
        account.role = 'admin'
        db.commit()
        print('Administrator updated. Sign out and sign back in on that account.')
