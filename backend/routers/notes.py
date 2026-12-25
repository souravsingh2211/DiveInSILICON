from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from database import get_db
from models import Note, User
from routers.auth import current_user
from routers.progress import MAX_STEP, check_item

router = APIRouter(prefix="/api/notes")

MAX_TEXT = 4000
MAX_NOTES = 1000


class NoteIn(BaseModel):
    text: str


@router.get("")
def all_notes(u: User = Depends(current_user), db: Session = Depends(get_db)):
    """Every note of the user, as { "course:uvm/2": "text" }."""
    return {f"{n.item}/{n.step}": n.text for n in db.query(Note).filter(Note.user_id == u.id).order_by(Note.item, Note.step)}


@router.put("/{item}/{step}")
def save_note(item: str, step: int, d: NoteIn, u: User = Depends(current_user), db: Session = Depends(get_db)):
    """Saves the note on one step. An empty text removes it."""
    check_item(item)
    if not 0 <= step < MAX_STEP:
        raise HTTPException(status_code=422, detail="Step out of range")
    text = d.text.strip()
    if len(text) > MAX_TEXT:
        raise HTTPException(status_code=422, detail=f"A note can have up to {MAX_TEXT} characters")

    row = db.query(Note).filter(Note.user_id == u.id, Note.item == item, Note.step == step).first()
    if not text:
        if row:
            db.delete(row)
    elif row:
        row.text = text
    else:
        if db.query(Note).filter(Note.user_id == u.id).count() >= MAX_NOTES:
            raise HTTPException(status_code=409, detail=f"You have {MAX_NOTES} notes, which is the limit. Remove some first.")
        db.add(Note(user_id=u.id, item=item, step=step, text=text))
    try:
        db.commit()
    except IntegrityError:  # the same new note was saved from two tabs at once
        db.rollback()
        db.query(Note).filter(Note.user_id == u.id, Note.item == item, Note.step == step).update({"text": text})
        db.commit()
    return {"item": item, "step": step, "text": text}
