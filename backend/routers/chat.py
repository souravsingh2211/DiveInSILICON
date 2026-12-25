import json
import os
import re
import threading
import time
from collections import defaultdict, deque
from typing import Literal

import requests
from dotenv import load_dotenv
from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

load_dotenv()

router = APIRouter(prefix="/api/chat", tags=["chat"])
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "").strip()
OPENAI_CHAT_MODEL = os.getenv("OPENAI_CHAT_MODEL", "gpt-6.2-astra").strip()
# Free option: a Gemini API key from Google AI Studio. GEMINI_MODEL is optional; when empty the
# newest stable "flash" model available to the key is picked automatically.
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "").strip()
GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta"
# gemini or openai. Empty: Gemini when its key is set, otherwise OpenAI.
CHAT_PROVIDER = (os.getenv("CHAT_PROVIDER", "").strip().lower()
                 or ("gemini" if GEMINI_API_KEY else "openai"))
_requests_by_ip = defaultdict(deque)

SITE_INSTRUCTIONS = """You are Sili, the friendly VLSI learning assistant on the DiveInSILICON website.
Answer like a helpful tutor: conversational, concise, and beginner-friendly. The learner may use English, Hindi, or Hinglish; reply in the language they used.

DiveInSILICON site information:
- Courses include CMOS/device basics, digital electronics, Verilog from zero, advanced RTL, SystemVerilog verification, UVM, synthesis, STA, physical design, DFT, analog IC design, and interview preparation.
- Projects include an 8-bit ALU, traffic light controller, UART, FIFO, I2C master, arbiter, FIR filter, RISC-V core, and AXI-lite/UVM.
- Interview prep has topic question banks, RTL coding practice, and mock rounds.
- RTL practice (/practice) has 45 Verilog problems with hints that are checked in the browser, from multiplexers to skid buffers, including find-the-bug and read-the-waveform problems.
- There is a timed mock test (/quiz), flashcards (/flashcards), calculators for slack, FIFO depth, power, baud rate and MTBF (/tools), and a glossary (/glossary).
- The design lab (/lab) has a K-map solver, a state machine builder and a CMOS gate viewer that write Verilog. There is a study planner (/planner), printable cheat sheets (/cheatsheets), a resume builder (/resume) and personal notes (/notes).
- Internship tracks and a browser Verilog Playground are available.

When useful, direct people to site paths: /courses, /practice, /quiz, /interview, /projects, /internships, /playground, /tools, /glossary, /lab, /planner, /cheatsheets, /resume, /notes, /signup. Mention the path as a short link suggestion in Markdown, for example [Browse courses](/courses). Do not claim to enroll a user, access their account, or know private progress unless they provide that information in this chat. For unrelated requests, answer normally when you can."""


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=4000)


class ChatRequest(BaseModel):
    messages: list[ChatMessage] = Field(min_length=1, max_length=24)


def check_rate_limit(request: Request):
    now = time.monotonic()
    client = request.client.host if request.client else "unknown"
    window = _requests_by_ip[client]
    while window and now - window[0] > 60:
        window.popleft()
    if len(window) >= 12:
        raise HTTPException(status_code=429, detail="Too many messages. Please wait a minute and try again.")
    window.append(now)


_gemini_model_cache = {"name": None}
_gemini_lock = threading.Lock()
_SKIP_MODEL = re.compile(r"lite|image|tts|audio|live|embed|vision|thinking|exp|preview|learnlm|robotics|computer|native|nano", re.I)


def _version_key(name: str):
    nums = [int(n) for n in re.findall(r"\d+", name.split("/")[-1])]
    return nums or [0]


def gemini_model() -> str:
    """The model to call: GEMINI_MODEL if set, else the newest stable flash model the key can use."""
    if GEMINI_MODEL:
        return GEMINI_MODEL
    with _gemini_lock:
        if _gemini_model_cache["name"]:
            return _gemini_model_cache["name"]
        try:
            r = requests.get(f"{GEMINI_BASE}/models", params={"pageSize": 1000},
                             headers={"x-goog-api-key": GEMINI_API_KEY}, timeout=10)
        except requests.RequestException:
            raise HTTPException(status_code=503, detail="I couldn't reach the chat service. Please try again shortly.")
        if r.status_code != 200:
            try:
                error = r.json().get("error", {}).get("message", "")
            except (ValueError, AttributeError):
                error = ""
            raise HTTPException(status_code=502, detail=(error[:300] or "The Gemini key was rejected."))
        models = [m for m in r.json().get("models", [])
                  if "generateContent" in m.get("supportedGenerationMethods", [])]
        names = [m["name"].split("/")[-1] for m in models]
        flash = [n for n in names if "flash" in n and not _SKIP_MODEL.search(n)]
        # Prefer aliases without a dated/numbered suffix (e.g. gemini-x.y-flash over gemini-x.y-flash-001).
        pick = sorted(flash, key=lambda n: (_version_key(n)[:2], not re.search(r"-\d{3}$", n)), reverse=True)
        if not pick:
            pick = sorted([n for n in names if "flash" in n], key=_version_key, reverse=True)
        if not pick:
            raise HTTPException(status_code=502, detail="No Gemini flash model is available for this key. Set GEMINI_MODEL in backend/.env.")
        _gemini_model_cache["name"] = pick[0]
        return pick[0]


def upstream_error(upstream) -> str:
    try:
        data = upstream.json()
        if isinstance(data, list) and data:
            data = data[0]
        error = data.get("error", {}).get("message", "")
    except (ValueError, AttributeError):
        error = ""
    return error[:300] if error else "The chat service returned an error. Please try again."


def open_gemini(messages):
    model = gemini_model()
    upstream = requests.post(
        f"{GEMINI_BASE}/openai/chat/completions",
        headers={"Authorization": f"Bearer {GEMINI_API_KEY}", "Content-Type": "application/json"},
        json={
            "model": model,
            "messages": [{"role": "system", "content": SITE_INSTRUCTIONS}] + messages,
            "stream": True,
        },
        stream=True,
        timeout=(10, 120),
    )
    if upstream.status_code == 404 and not GEMINI_MODEL:
        _gemini_model_cache["name"] = None  # model retired: pick again next time
    return upstream


def open_openai(messages):
    return requests.post(
        "https://api.openai.com/v1/responses",
        headers={"Authorization": f"Bearer {OPENAI_API_KEY}", "Content-Type": "application/json"},
        json={
            "model": OPENAI_CHAT_MODEL,
            "instructions": SITE_INSTRUCTIONS,
            "input": messages,
            "stream": True,
            "store": False,
        },
        stream=True,
        timeout=(10, 120),
    )


def event_text(event: dict):
    """(delta, error) from one streamed event of either API."""
    if "choices" in event:  # Gemini, OpenAI-compatible chat completions
        choices = event.get("choices") or [{}]
        return (choices[0].get("delta") or {}).get("content") or "", None
    kind = event.get("type")
    if kind == "response.output_text.delta":
        return event.get("delta", ""), None
    if kind == "error" or "error" in event:
        err = event.get("error")
        message = event.get("message") or (err.get("message") if isinstance(err, dict) else None)
        return "", message or "The assistant stopped unexpectedly."
    return "", None


@router.post("")
def chat(body: ChatRequest, request: Request):
    use_gemini = CHAT_PROVIDER == "gemini"
    if (use_gemini and not GEMINI_API_KEY) or (not use_gemini and not OPENAI_API_KEY):
        raise HTTPException(status_code=503, detail="AI chat is not configured yet. Add GEMINI_API_KEY (free, from Google AI Studio) to backend/.env and restart the backend.")

    messages = [{"role": message.role, "content": message.content.strip()} for message in body.messages]
    if not messages[-1]["content"] or messages[-1]["role"] != "user":
        raise HTTPException(status_code=422, detail="The latest message must be a non-empty user message.")
    if sum(len(message["content"]) for message in messages) > 12000:
        raise HTTPException(status_code=413, detail="This conversation is too long. Start a new chat and try again.")

    check_rate_limit(request)
    try:
        upstream = open_gemini(messages) if use_gemini else open_openai(messages)
    except requests.RequestException:
        raise HTTPException(status_code=503, detail="I couldn't reach the chat service. Please try again shortly.")

    if upstream.status_code != 200:
        detail = upstream_error(upstream)
        status = upstream.status_code
        upstream.close()
        # Free-tier quota used up: 429 lets the site fall back to answers from its own content.
        if status == 429:
            raise HTTPException(status_code=503, detail="Sili's free AI quota is used up for now. Please try again later.")
        raise HTTPException(status_code=502, detail=detail)

    def stream_events():
        try:
            for raw_line in upstream.iter_lines():
                if not raw_line:
                    continue
                line = raw_line.decode("utf-8", errors="replace") if isinstance(raw_line, bytes) else raw_line
                if not line.startswith("data:"):
                    continue
                payload = line[5:].strip()
                if payload == "[DONE]":
                    break
                try:
                    event = json.loads(payload)
                except json.JSONDecodeError:
                    continue
                delta, error = event_text(event)
                if delta:
                    yield f"data: {json.dumps({'delta': delta}, ensure_ascii=False)}\n\n"
                if error:
                    yield f"data: {json.dumps({'error': error}, ensure_ascii=False)}\n\n"
                    break
        except requests.RequestException:
            yield f"data: {json.dumps({'error': 'The connection was interrupted. Please try again.'})}\n\n"
        finally:
            upstream.close()
        yield "data: [DONE]\n\n"

    return StreamingResponse(
        stream_events(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
