"""Pro access: which courses need it, their lesson text, and who has paid."""
import json
import os
import re
from pathlib import Path

from sqlalchemy.orm import Session

from models import Purchase

CONTENT = Path(__file__).parent / "content"


def _with_notes(course_id: str, modules: list[dict]) -> list[dict]:
    """Adds the full lesson (n) from content/lessons/<course id>.md, one '## module title' section per module."""
    path = CONTENT / "lessons" / f"{course_id}.md"
    if not path.exists():
        return modules
    notes = {}
    for part in re.split(r"^## ", path.read_text(encoding="utf-8"), flags=re.M)[1:]:
        title, _, text = part.partition("\n")
        notes[title.strip()] = text.strip()
    return [{**m, "n": notes[m["t"]]} if m["t"] in notes else m for m in modules]


# { course id: [{ t, d, a?, n? }, ...] }. The first module of each course is a free preview.
PRO_MODULES: dict[str, list[dict]] = {
    cid: _with_notes(cid, mods)
    for cid, mods in json.loads((CONTENT / "pro_modules.json").read_text(encoding="utf-8")).items()
}
FREE_PREVIEW = 1


def is_pro(db: Session, user_id: int) -> bool:
    return db.query(Purchase.id).filter(Purchase.user_id == user_id, Purchase.status == "paid").first() is not None


def price_inr() -> int:
    """One-time price in whole rupees."""
    return int(os.getenv("PRO_PRICE_INR") or 499)
