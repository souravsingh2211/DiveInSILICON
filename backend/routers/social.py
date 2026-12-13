"""Sign in / sign up with Google, Microsoft and Apple.

Every provider ends in social_login(), which finds or creates the user.
A provider account is remembered by its stable user id (provider + subject) in social_accounts,
so changing the email on a Microsoft or Apple account cannot take over someone else's account.
"""
import os

import jwt
import requests
from dotenv import load_dotenv
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from database import get_db
from models import SocialAccount, User
from routers.auth import auth_response

load_dotenv()
GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "").strip()
MICROSOFT_CLIENT_ID = os.getenv("MICROSOFT_CLIENT_ID", "").strip()
APPLE_CLIENT_ID = os.getenv("APPLE_CLIENT_ID", "").strip()

PROVIDER_NAME = {"google": "Google", "microsoft": "Microsoft", "apple": "Apple"}

router = APIRouter(prefix="/api/auth")


class GoogleIn(BaseModel):
    access_token: str


class IdTokenIn(BaseModel):
    id_token: str
    nonce: str = ""
    name: str = ""  # Apple sends the name to the browser only on the first sign-in


def fail(msg, code=401):
    raise HTTPException(status_code=code, detail=msg)


def social_login(db: Session, provider: str, subject: str, email: str, name: str):
    email = (email or "").strip().lower()
    name = (name or "").strip() or email.split("@")[0]
    label = PROVIDER_NAME[provider]

    link = db.query(SocialAccount).filter_by(provider=provider, subject=subject).first()
    if link:
        return auth_response(db.get(User, link.user_id))

    if not email:
        fail(f"{label} did not share an email address. Please allow email access and try again.")

    user = db.query(User).filter(User.email == email).first()
    if user:
        # Never attach a new provider to an existing account automatically.
        if user.password_hash:
            fail("This email already has a password account. Please log in with your password.", 409)
        other = db.query(SocialAccount).filter_by(user_id=user.id).first()
        if other:
            fail(f"This email is already registered with {PROVIDER_NAME.get(other.provider, other.provider)}. Please continue with {PROVIDER_NAME.get(other.provider, other.provider)}.", 409)
        # Accounts made by Google sign-in before social_accounts existed have no link yet
        if provider != "google":
            fail("This email is already registered. Please continue with Google.", 409)
    else:
        user = User(name=name[:80], email=email, password_hash=None)
        db.add(user)
        db.flush()

    db.add(SocialAccount(user_id=user.id, provider=provider, subject=subject))
    db.commit()
    db.refresh(user)
    return auth_response(user)


# ---------- Google: the browser sends an OAuth access token ----------
@router.post("/google")
def google_login(d: GoogleIn, db: Session = Depends(get_db)):
    try:
        if GOOGLE_CLIENT_ID:
            # make sure the token was issued to OUR app, not some other site
            info = requests.get("https://oauth2.googleapis.com/tokeninfo", params={"access_token": d.access_token}, timeout=10)
            if info.status_code != 200 or info.json().get("aud") != GOOGLE_CLIENT_ID:
                fail("Google sign-in failed. Please try again.")
        r = requests.get("https://www.googleapis.com/oauth2/v3/userinfo", headers={"Authorization": f"Bearer {d.access_token}"}, timeout=10)
    except requests.RequestException:
        fail("Could not contact Google. Please try again.", 503)
    if r.status_code != 200:
        fail("Google sign-in failed. Please try again.")

    g = r.json()
    if not g.get("sub") or g.get("email_verified") is not True:
        fail("Google account email could not be verified.")
    return social_login(db, "google", g["sub"], g.get("email"), g.get("name"))


# ---------- Microsoft and Apple: the browser sends a signed ID token ----------
_jwks = {}


def verify_id_token(token: str, jwks_url: str, audience: str, label: str):
    if not audience:
        fail(f"{label} sign-in is not set up on the server yet.", 503)
    try:
        client = _jwks.setdefault(jwks_url, jwt.PyJWKClient(jwks_url, cache_keys=True))
        key = client.get_signing_key_from_jwt(token).key
        return jwt.decode(token, key, algorithms=["RS256"], audience=audience, options={"require": ["exp", "iss", "sub", "aud"]})
    except jwt.PyJWKClientConnectionError:
        fail(f"Could not contact {label}. Please try again.", 503)
    except jwt.PyJWTError:
        fail(f"{label} sign-in failed. Please try again.")


def check_nonce(claims, nonce, label):
    if nonce and claims.get("nonce") != nonce:
        fail(f"{label} sign-in failed. Please try again.")


@router.post("/microsoft")
def microsoft_login(d: IdTokenIn, db: Session = Depends(get_db)):
    c = verify_id_token(d.id_token, "https://login.microsoftonline.com/common/discovery/v2.0/keys", MICROSOFT_CLIENT_ID, "Microsoft")
    # common endpoint: issuer must belong to the tenant named in the token
    if not c.get("tid") or c["iss"] != f"https://login.microsoftonline.com/{c['tid']}/v2.0":
        fail("Microsoft sign-in failed. Please try again.")
    check_nonce(c, d.nonce, "Microsoft")
    email = c.get("email") or c.get("preferred_username") or ""
    if "@" not in email:
        email = ""
    return social_login(db, "microsoft", f"{c['tid']}:{c.get('oid') or c['sub']}", email, c.get("name") or d.name)


@router.post("/apple")
def apple_login(d: IdTokenIn, db: Session = Depends(get_db)):
    c = verify_id_token(d.id_token, "https://appleid.apple.com/auth/keys", APPLE_CLIENT_ID, "Apple")
    if c["iss"] != "https://appleid.apple.com":
        fail("Apple sign-in failed. Please try again.")
    check_nonce(c, d.nonce, "Apple")
    if c.get("email") and str(c.get("email_verified")).lower() != "true":
        fail("Apple account email could not be verified.")
    return social_login(db, "apple", c["sub"], c.get("email", ""), d.name)
