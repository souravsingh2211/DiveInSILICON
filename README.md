# DiveInSILICON

A learning site for VLSI and chip design. It has courses that follow the chip design flow, interview prep, guided projects, internship tracks, a browser Verilog Playground and Sili, an AI study assistant.

- **Frontend:** React 19 + Vite, in `frontend/`
- **Backend:** FastAPI + SQLAlchemy, in `backend/`

## Run it locally

You need Python 3.11+ and Node 20+.

**Quick start:** after the one-time setup below, run `.\start.ps1` from the project folder. It opens the backend and the frontend in two windows. Sign-in only works while the backend window is open.

### 1. Backend (http://localhost:8000)

```powershell
cd backend
copy .env.example .env      # first time only, then fill in the values (see below)
.\run.ps1                   # creates the venv, installs requirements, starts the server
```

The minimum `backend/.env` for local work:

```
DATABASE_URL=sqlite:///./dev.db
JWT_SECRET=<any long random string>
CORS_ORIGINS=http://localhost:5173
```

The tables are created automatically on first start.

### 2. Frontend (http://localhost:5173)

```powershell
cd frontend
copy .env.example .env      # first time only
npm install
npm run dev
```

In development, Vite forwards `/api` to the backend, so open the site at **http://localhost:5173**. Use `localhost`, not `127.0.0.1`, because Google sign-in only allows `localhost`.

## Optional features and their keys

Every key is optional. Without one, that feature is turned off and the rest of the site still works. Secrets go only in `backend/.env`. Never put a secret in `frontend/.env`, because everything in it is shipped to the browser.

| Feature | Where | Setting | Notes |
|---|---|---|---|
| Google sign-in | both | `VITE_GOOGLE_CLIENT_ID` (frontend), `GOOGLE_CLIENT_ID` (backend) | Same Web client ID in both. Add `http://localhost:5173` as an authorized JavaScript origin. While the app is in Testing mode, only listed test users can sign in. |
| Microsoft sign-in | both | `VITE_MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_ID` | Azure app registration (SPA). The redirect URI is `http://localhost:5173/auth-callback.html`. |
| Pro payments | backend | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `PRO_PRICE_INR` | Razorpay. Start with Test mode keys. Without keys the Pro courses stay locked and the pay button is off. |
| Sili AI (free) | backend | `GEMINI_API_KEY`, optional `GEMINI_MODEL` | Get a key from Google AI Studio and keep it on the free tier. Without a model set, the newest stable flash model is chosen automatically. |
| Sili AI (paid) | backend | `OPENAI_API_KEY`, `OPENAI_CHAT_MODEL`, `CHAT_PROVIDER=openai` | Alternative to Gemini. |

Without an AI key, or when the free quota runs out, Sili answers from the site's own lessons and questions (`frontend/src/components/siliLocal.js`).

## Where things are

```
backend/
  main.py              app, CORS, routers
  models.py            User, Progress, SocialAccount, ActivityDay, Note, ContactMessage, Purchase
  pro.py               which courses are Pro, price, who has access
  content/pro_modules.json  short lesson text of the Pro courses (never put this in frontend/)
  content/lessons/*.md      full lessons of the Pro courses, one `## module title` section per module
  grant_pro.py         give or remove Pro by hand
  ratelimit.py         limits on failed logins, password changes and signups
  routers/auth.py      email signup/login, /me, change password
  routers/social.py    Google / Microsoft / Apple sign-in
  routers/progress.py  per-user progress (steps done per course or item)
  routers/chat.py      Sili assistant (Gemini or OpenAI, streamed)
  routers/billing.py   Razorpay order, verify and webhook
  routers/notes.py     a learner's own notes per step
  routers/contact.py   Contact page messages, saved in the contact_messages table
frontend/src/
  App.jsx              routes (pages are loaded on demand)
  courses.data.js      courses and stages
  catalog.data.js      interview, projects and internships lists, plus the navbar
  details.data.js      short lesson text, questions with answers, milestones, checklists
  lessons/*.md         full lessons of the free courses, one `## module title` section per module
  practice.data.js     coding questions with a checking testbench and a solution
  practice/            RTL problems, mock test questions, glossary, calculator formulas
  lab/                 K-map, state machine and CMOS logic behind the design lab
  planner/             role paths and the weekly plan
  resume/, sheets/     resume checks and texts, cheat sheets
  toolkit.js           the tool links on the home page and dashboard
  courseVideos.data.js YouTube links per course
  pages/               one file per page
  components/          Sili chatbot, Ctrl+K search
  API_CONTRACT.md      every backend endpoint the frontend calls
```

To show something new in the strip at the top of the site, add an entry to `frontend/src/announcements.data.js`.

Project packages (RTL, testbench, FPGA files, parts list) live in `frontend/project-packages/<project id>/`. `project.json` describes the files and the hardware. The project page, its README, BOM.csv, build scripts and ZIP are all made from it.

Code in lessons gets a **Try it** button that opens the playground panel next to the page. Put the design first and a testbench module whose name starts with `tb` last, in the same code block.

To add a practice problem, add a line to `frontend/src/practice/list.js` with the next free `n` (never reuse one, progress is saved under it) and its text, testbench and solution to `problems.js`. The testbench must print `PASS` for the solution and `FAILED` for the starter.

To add or edit course content, change the `*.data.js` files. Pages, search and Sili's offline answers all read from them.

## Checks before a pull request

```powershell
cd frontend
npm run lint
npm run build
```
