import os

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from database import engine, Base
import models  # noqa: F401  (registers the tables)
from routers.auth import router as auth_router
from routers.progress import router as progress_router
from routers.social import router as social_router
from routers.chat import router as chat_router
from routers.billing import router as billing_router
from routers.contact import router as contact_router
from routers.notes import router as notes_router

load_dotenv()
Base.metadata.create_all(bind=engine)

app = FastAPI(title="DiveInSILICON API")

origins = [o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(progress_router)
app.include_router(social_router)
app.include_router(chat_router)
app.include_router(contact_router)
app.include_router(billing_router)
app.include_router(notes_router)


@app.get("/")
def home():
    return {"message": "Welcome to DiveInSILICON API"}


@app.get("/api/health")
def health():
    return {"ok": True}
