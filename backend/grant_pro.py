"""Give or remove Pro without a payment (refunds, scholarships, testing).

Usage, from the backend folder:
    .\\venv\\Scripts\\python grant_pro.py someone@example.com
    .\\venv\\Scripts\\python grant_pro.py someone@example.com --revoke
"""
import sys
import uuid

from database import Base, SessionLocal, engine
from models import Purchase, User

if len(sys.argv) < 2:
    sys.exit(__doc__)
Base.metadata.create_all(bind=engine)
with SessionLocal() as db:
    user = db.query(User).filter(User.email == sys.argv[1].strip().lower()).first()
    if not user:
        sys.exit("No account with that email")
    if "--revoke" in sys.argv:
        n = db.query(Purchase).filter(Purchase.user_id == user.id, Purchase.status == "paid").update({"status": "revoked"})
        print("Pro removed" if n else "This account did not have Pro")
    else:
        db.add(Purchase(user_id=user.id, order_id=f"manual-{uuid.uuid4().hex}", amount=0, status="paid"))
        print("Pro added")
    db.commit()
