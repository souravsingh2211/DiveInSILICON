"""One-time Pro purchase through Razorpay.

Order (server) -> Razorpay Checkout (browser) -> verify (server). The webhook covers buyers whose
browser closes before verify runs. Access is given only after Razorpay confirms the payment.
"""
import hashlib
import hmac
import json
import os
import uuid

import requests
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy.orm import Session

from database import get_db
from models import Purchase, User
from pro import FREE_PREVIEW, PRO_MODULES, is_pro, price_inr
from ratelimit import order_by_user
from routers.auth import current_user

router = APIRouter(prefix="/api")
RAZORPAY = "https://api.razorpay.com/v1"


def keys():
    return os.getenv("RAZORPAY_KEY_ID", "").strip(), os.getenv("RAZORPAY_KEY_SECRET", "").strip()


def razorpay(method: str, path: str, body: dict | None = None) -> dict:
    try:
        r = requests.request(method, RAZORPAY + path, json=body, auth=keys(), timeout=15)
    except requests.RequestException:
        raise HTTPException(status_code=503, detail="Could not reach the payment service. Please try again shortly.")
    if r.status_code >= 400:
        raise HTTPException(status_code=502, detail="The payment service refused the request. Please try again later.")
    return r.json()


def signed(secret: str, message: bytes, signature: str) -> bool:
    expected = hmac.new(secret.encode(), message, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected.encode(), signature.encode())


def mark_paid(db: Session, purchase: Purchase, payment: dict) -> bool:
    ok = (payment.get("status") == "captured" and payment.get("order_id") == purchase.order_id
          and payment.get("amount") == purchase.amount and payment.get("currency") == "INR")
    if ok and purchase.status == "created":
        purchase.status = "paid"
        purchase.payment_id = payment.get("id")
        db.commit()
    return ok


class VerifyIn(BaseModel):
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str


@router.get("/billing/config")
def config():
    return {"enabled": all(keys()), "price": price_inr(), "currency": "INR"}


@router.post("/billing/order")
def create_order(u: User = Depends(current_user), db: Session = Depends(get_db)):
    if not all(keys()):
        raise HTTPException(status_code=503, detail="Payments are not switched on yet. Please check back soon.")
    if is_pro(db, u.id):
        raise HTTPException(status_code=409, detail="You already have Pro")
    order_by_user.check(str(u.id))
    order_by_user.hit(str(u.id))
    amount = price_inr() * 100  # Razorpay counts in paise
    order = razorpay("POST", "/orders", {"amount": amount, "currency": "INR", "receipt": f"pro-{uuid.uuid4().hex[:24]}"})
    db.add(Purchase(user_id=u.id, order_id=order["id"], amount=amount, status="created"))
    db.commit()
    return {"key": keys()[0], "order_id": order["id"], "amount": amount, "currency": "INR"}


@router.post("/billing/verify")
def verify(d: VerifyIn, u: User = Depends(current_user), db: Session = Depends(get_db)):
    secret = keys()[1]
    purchase = db.query(Purchase).filter(Purchase.order_id == d.razorpay_order_id, Purchase.user_id == u.id).first()
    message = f"{d.razorpay_order_id}|{d.razorpay_payment_id}".encode()
    if not purchase or not secret or not signed(secret, message, d.razorpay_signature):
        raise HTTPException(status_code=400, detail="This payment could not be verified")
    if purchase.status == "created":
        payment = razorpay("GET", f"/payments/{d.razorpay_payment_id}")
        if payment.get("status") == "authorized":
            payment = razorpay("POST", f"/payments/{d.razorpay_payment_id}/capture", {"amount": purchase.amount, "currency": "INR"})
        if not mark_paid(db, purchase, payment):
            raise HTTPException(status_code=409, detail="Your payment is still being confirmed. Please check again in a few minutes.")
    return {"pro": is_pro(db, u.id)}


@router.post("/billing/webhook")
async def webhook(request: Request, db: Session = Depends(get_db)):
    secret = os.getenv("RAZORPAY_WEBHOOK_SECRET", "").strip()
    if not secret:
        raise HTTPException(status_code=503, detail="Webhook is not configured")
    body = await request.body()
    if not signed(secret, body, request.headers.get("x-razorpay-signature", "")):
        raise HTTPException(status_code=400, detail="Bad signature")
    event = json.loads(body)
    if event.get("event") in ("payment.captured", "order.paid"):
        payment = event["payload"]["payment"]["entity"]
        purchase = db.query(Purchase).filter(Purchase.order_id == payment.get("order_id")).first()
        if purchase:
            mark_paid(db, purchase, payment)
    return {"ok": True}


@router.get("/pro/courses/{course_id}/preview")
def pro_preview(course_id: str):
    """The free first module of a Pro course, open to everybody."""
    if course_id not in PRO_MODULES:
        raise HTTPException(status_code=404, detail="Course not found")
    return PRO_MODULES[course_id][:FREE_PREVIEW]


@router.get("/pro/courses/{course_id}")
def pro_modules(course_id: str, u: User = Depends(current_user), db: Session = Depends(get_db)):
    if course_id not in PRO_MODULES:
        raise HTTPException(status_code=404, detail="Course not found")
    if not is_pro(db, u.id):
        raise HTTPException(status_code=402, detail="This course is part of Pro")
    return PRO_MODULES[course_id]
