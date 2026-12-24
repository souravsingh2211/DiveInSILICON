from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.security import HTTPBearer
from pydantic import BaseModel
from sqlalchemy.orm import Session, object_session
import re

import jwt

from database import get_db
from models import User
from pro import is_pro
from security import hash_password, verify_password, make_token, SECRET
from ratelimit import client_ip, login_by_email, login_by_ip, password_by_user, signup_by_ip

router = APIRouter(prefix="/api/auth")
bearer = HTTPBearer(auto_error=False)


class SignupIn(BaseModel):
    name: str
    email: str
    password: str


class LoginIn(BaseModel):
    email: str
    password: str


class ProfileIn(BaseModel):
    name: str


class PasswordIn(BaseModel):
    current_password: str = ""
    new_password: str


EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def public_user(u: User):
    return {
        "id": u.id,
        "name": u.name,
        "email": u.email,
        "has_password": bool(u.password_hash),
        "pro": is_pro(object_session(u), u.id),
    }


def auth_response(u: User):
    return {
        "access_token": make_token(u.id),
        "token_type": "bearer",
        "user": public_user(u),
    }


@router.post("/signup")
def signup(d: SignupIn, request: Request, db: Session = Depends(get_db)):
    ip = client_ip(request)
    signup_by_ip.check(ip)
    email = d.email.strip().lower()
    name = d.name.strip()

    if not name:
        raise HTTPException(status_code=422, detail="Please enter your name")

    if not EMAIL_RE.match(email):
        raise HTTPException(status_code=422, detail="Please enter a valid email address")

    if len(d.password) < 8:
        raise HTTPException(
            status_code=422,
            detail="Password must be at least 8 characters",
        )

    if db.query(User).filter(User.email == email).first():
        raise HTTPException(
            status_code=409,
            detail="An account with this email already exists",
        )

    u = User(
        name=name,
        email=email,
        password_hash=hash_password(d.password),
    )

    db.add(u)
    db.commit()
    db.refresh(u)
    signup_by_ip.hit(ip)

    return auth_response(u)


@router.post("/login")
def login(d: LoginIn, request: Request, db: Session = Depends(get_db)):
    email = d.email.strip().lower()
    ip = client_ip(request)
    login_by_ip.check(ip)
    login_by_email.check(email)

    u = db.query(User).filter(User.email == email).first()

    if (
        not u
        or not u.password_hash
        or not verify_password(d.password, u.password_hash)
    ):
        login_by_ip.hit(ip)
        login_by_email.hit(email)
        raise HTTPException(
            status_code=401,
            detail="Incorrect email or password",
        )

    login_by_email.reset(email)
    return auth_response(u)


def current_user(
    cred=Depends(bearer),
    db: Session = Depends(get_db),
):
    if not cred:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired token",
        )

    try:
        uid = int(
            jwt.decode(
                cred.credentials,
                SECRET,
                algorithms=["HS256"],
            )["sub"]
        )
    except Exception:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired token",
        )

    u = db.get(User, uid)

    if not u:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired token",
        )

    return u


@router.get("/me")
def me(u: User = Depends(current_user)):
    return public_user(u)


@router.patch("/me")
def update_me(
    d: ProfileIn,
    u: User = Depends(current_user),
    db: Session = Depends(get_db),
):
    name = d.name.strip()
    if not name or len(name) > 80:
        raise HTTPException(status_code=422, detail="Name must be 1 to 80 characters")
    u.name = name
    db.commit()
    db.refresh(u)
    return public_user(u)


@router.post("/password")
def change_password(
    d: PasswordIn,
    u: User = Depends(current_user),
    db: Session = Depends(get_db),
):
    # Social accounts sign in through their provider only (see routers/social.py), so they have no password to change.
    if not u.password_hash:
        raise HTTPException(status_code=400, detail="This account signs in with Google or Microsoft and has no password")
    key = str(u.id)
    password_by_user.check(key)
    if not verify_password(d.current_password, u.password_hash):
        password_by_user.hit(key)
        raise HTTPException(status_code=401, detail="Current password is incorrect")
    password_by_user.reset(key)
    if len(d.new_password) < 8:
        raise HTTPException(status_code=422, detail="Password must be at least 8 characters")
    u.password_hash = hash_password(d.new_password)
    db.commit()
    return {"ok": True}
