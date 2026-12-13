# API the React frontend expects

Base path: `/api` (the Vite proxy forwards it to the backend; change with `VITE_API_URL`).
All bodies are JSON. Protected routes need the header `Authorization: Bearer <access_token>`.

## POST /api/auth/signup
Request:  `{ "name": "Asha", "email": "asha@college.ac.in", "password": "min 8 chars" }`
Success:  `{ "access_token": "<jwt>", "token_type": "bearer", "user": { "id": 1, "name": "Asha", "email": "asha@college.ac.in", "has_password": true } }`
Errors:   `409` email already used, `422` validation, `429` more than 10 signups from one IP in an hour

## POST /api/auth/login
Request:  `{ "email": "...", "password": "..." }`
Success:  same shape as signup
Errors:   `401` wrong email or password, `429` too many failed tries (8 per email or 30 per IP in 15 minutes; has a `Retry-After` header)

## POST /api/auth/google
Request:  `{ "access_token": "<Google OAuth access token>" }`
          (the backend checks the token was issued to GOOGLE_CLIENT_ID and the email is verified)
Success:  same shape as signup

## POST /api/auth/microsoft
Request:  `{ "id_token": "<Microsoft ID token>", "nonce": "<nonce sent to Microsoft>" }`
          (signature checked against Microsoft's keys, audience = MICROSOFT_CLIENT_ID)
Success:  same shape as signup

## POST /api/auth/apple
Request:  `{ "id_token": "<Apple ID token>", "nonce": "...", "name": "Asha K" }`
          (`name` only arrives on the user's first Apple sign-in; audience = APPLE_CLIENT_ID)
Success:  same shape as signup

Social sign-in errors: `401` token invalid, `409` the email already belongs to a password account
or to another provider (accounts are never linked automatically), `503` provider not configured or unreachable.

## GET /api/auth/me   (protected)
Success:  `{ "id": 1, "name": "Asha", "email": "asha@college.ac.in", "has_password": true }`
          (`has_password` is false for Google accounts)
Errors:   `401` token missing, invalid or expired

## PATCH /api/auth/me   (protected)
Request:  `{ "name": "Asha K" }`
Success:  the updated user, same shape as GET /api/auth/me
Errors:   `422` empty name or longer than 80 characters

## POST /api/auth/password   (protected)
Request:  `{ "current_password": "...", "new_password": "min 8 chars" }`
Success:  `{ "ok": true }`
Errors:   `401` wrong current password, `400` Google or Microsoft account (no password), `422` new password too short, `429` 8 wrong current passwords in 15 minutes

## GET /api/progress   (protected)
Success:  `{ "course:verilog-zero": [0, 1, 2], "project:p-uart": [0] }`
          Keys are `<course|interview|project|internship>:<id>`; values are the indexes of finished steps
          (course modules, questions, milestones, checklist items from `details.data.js`).

## PUT /api/progress/{item}   (protected)
Request:  `{ "steps": [0, 2] }`   replaces the finished steps for that item
Success:  `{ "item": "course:uvm", "steps": [0, 2] }`
Errors:   `422` unknown item format or a step outside 0-199

## DELETE /api/progress/{item}   (protected)
Success:  `{ "item": "course:uvm", "steps": [] }`

## Error format
Return FastAPI's default: `{ "detail": "Readable message" }` with the right HTTP status.
The frontend shows `detail` to the user as-is (for 422 it shows the first validation message).
