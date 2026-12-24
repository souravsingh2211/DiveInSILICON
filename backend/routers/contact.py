from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy.orm import Session

from database import get_db
from models import ContactMessage
from ratelimit import client_ip, contact_by_ip
from routers.auth import EMAIL_RE

router = APIRouter(prefix="/api/contact")


class ContactIn(BaseModel):
    topic: Literal["question", "feedback", "bug", "account"] = "question"
    email: str
    message: str


@router.post("")
def send_message(d: ContactIn, request: Request, db: Session = Depends(get_db)):
    """Saves a message from the Contact page in the contact_messages table."""
    ip = client_ip(request)
    contact_by_ip.check(ip)
    email, message = d.email.strip().lower(), d.message.strip()
    if len(email) > 254 or not EMAIL_RE.match(email):
        raise HTTPException(status_code=422, detail="Please enter a valid email address")
    if not 10 <= len(message) <= 4000:
        raise HTTPException(status_code=422, detail="Please write a message of 10 to 4000 characters")
    db.add(ContactMessage(topic=d.topic, email=email, message=message))
    db.commit()
    contact_by_ip.hit(ip)
    return {"ok": True}
