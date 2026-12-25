import re
from datetime import date, datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from database import get_db
from models import ActivityDay, Progress, User
from pro import FREE_PREVIEW, PRO_MODULES, is_pro
from routers.auth import current_user

router = APIRouter(prefix="/api/progress")

ITEM_RE = re.compile(r"^(course|interview|project|internship|practice):[a-z0-9-]{1,60}$")
MAX_STEP = 200


ACTIVITY_DAYS = 371  # a bit over a year of history for the dashboard chart


class StepsIn(BaseModel):
    steps: list[int]
    # The learner's local date, so streaks follow their own midnight. Ignored if far from the server's date.
    today: date | None = None


def local_day(today: date | None) -> date:
    utc = datetime.now(timezone.utc).date()
    return today if today and abs((today - utc).days) <= 1 else utc


def check_item(item: str):
    if not ITEM_RE.match(item):
        raise HTTPException(status_code=422, detail="Unknown item")


@router.get("")
def all_progress(u: User = Depends(current_user), db: Session = Depends(get_db)):
    out: dict[str, list[int]] = {}
    for item, step in db.query(Progress.item, Progress.step).filter(Progress.user_id == u.id).order_by(Progress.step):
        out.setdefault(item, []).append(step)
    return out


@router.put("/{item}")
def save_progress(item: str, d: StepsIn, u: User = Depends(current_user), db: Session = Depends(get_db)):
    check_item(item)
    steps = sorted(set(d.steps))
    if any(s < 0 or s >= MAX_STEP for s in steps):
        raise HTTPException(status_code=422, detail="Step out of range")

    old = {s for (s,) in db.query(Progress.step).filter(Progress.user_id == u.id, Progress.item == item)}
    if item.removeprefix("course:") in PRO_MODULES and any(s >= FREE_PREVIEW for s in set(steps) - old) and not is_pro(db, u.id):
        raise HTTPException(status_code=402, detail="This module is part of Pro")
    db.query(Progress).filter(Progress.user_id == u.id, Progress.item == item).delete()
    db.add_all(Progress(user_id=u.id, item=item, step=s) for s in steps)

    added = len(set(steps) - old)
    if added:
        day = local_day(d.today)
        row = db.query(ActivityDay).filter(ActivityDay.user_id == u.id, ActivityDay.day == day).first()
        if row:
            row.count += added
            row.last_item = item
        else:
            db.add(ActivityDay(user_id=u.id, day=day, count=added, last_item=item))
    db.commit()
    return {"item": item, "steps": steps}


@router.get("/activity")
def activity(u: User = Depends(current_user), db: Session = Depends(get_db)):
    """Steps finished per day for about the last year, and the item worked on most recently."""
    since = datetime.now(timezone.utc).date() - timedelta(days=ACTIVITY_DAYS)
    rows = (db.query(ActivityDay)
            .filter(ActivityDay.user_id == u.id, ActivityDay.day >= since)
            .order_by(ActivityDay.day).all())
    last = (db.query(ActivityDay.last_item).filter(ActivityDay.user_id == u.id)
            .order_by(ActivityDay.day.desc(), ActivityDay.updated_at.desc()).first())
    return {"days": {r.day.isoformat(): r.count for r in rows}, "last_item": last[0] if last else None}


@router.delete("/{item}")
def reset_progress(item: str, u: User = Depends(current_user), db: Session = Depends(get_db)):
    check_item(item)
    db.query(Progress).filter(Progress.user_id == u.id, Progress.item == item).delete()
    db.commit()
    return {"item": item, "steps": []}
