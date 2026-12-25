from sqlalchemy import Column, Date, Integer, String, DateTime, ForeignKey, UniqueConstraint, func
from database import Base


class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True)
    name = Column(String, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=True)  # Google users ke liye khali
    created_at = Column(DateTime, server_default=func.now())


class Progress(Base):
    """One row per finished step. item is e.g. 'course:uvm' or 'project:p-alu'."""
    __tablename__ = "progress"
    __table_args__ = (UniqueConstraint("user_id", "item", "step", name="uq_progress_step"),)
    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    item = Column(String(80), nullable=False)
    step = Column(Integer, nullable=False)
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())


class SocialAccount(Base):
    """Links a user to a Google / Microsoft / Apple account (provider + that provider's user id)."""
    __tablename__ = "social_accounts"
    __table_args__ = (UniqueConstraint("provider", "subject", name="uq_social_subject"),)
    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    provider = Column(String(20), nullable=False)
    subject = Column(String(255), nullable=False)
    created_at = Column(DateTime, server_default=func.now())


class ActivityDay(Base):
    """How many steps a user finished on one day (their local date), and the last item they worked on.
    Powers the dashboard streak, activity chart and "continue where you left off"."""
    __tablename__ = "activity_days"
    __table_args__ = (UniqueConstraint("user_id", "day", name="uq_activity_day"),)
    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    day = Column(Date, nullable=False)
    count = Column(Integer, nullable=False, default=0)
    last_item = Column(String(80), nullable=True)
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())


class Note(Base):
    """A learner's own note on one step, with the same item and step numbers as Progress."""
    __tablename__ = "notes"
    __table_args__ = (UniqueConstraint("user_id", "item", "step", name="uq_note_step"),)
    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    item = Column(String(80), nullable=False)
    step = Column(Integer, nullable=False)
    text = Column(String(4000), nullable=False)
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())


class ContactMessage(Base):
    """A message sent from the Contact page."""
    __tablename__ = "contact_messages"
    id = Column(Integer, primary_key=True)
    topic = Column(String(20), nullable=False)
    email = Column(String(254), nullable=False)
    message = Column(String(4000), nullable=False)
    created_at = Column(DateTime, server_default=func.now())


class Purchase(Base):
    """One Razorpay order for Pro. status: created, paid or revoked. A paid row is what gives a user Pro."""
    __tablename__ = "purchases"
    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    order_id = Column(String(64), unique=True, nullable=False)
    payment_id = Column(String(64), nullable=True)
    amount = Column(Integer, nullable=False)  # in paise
    status = Column(String(20), nullable=False, default="created")
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())
