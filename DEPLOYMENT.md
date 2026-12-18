# Deploying EchoSync (Desktop & Mobile PWA)

EchoSync runs as a unified Node.js + Express backend serving the built React + PWA (`frontend/dist`) bundle in production.

## 1. 1-Click Cloud Deploy Files Included
- **Render:** [`render.yaml`](render.yaml) is preconfigured (`npm run build` → `npm start`).
- **Docker (Railway / Fly.io / Google Cloud Run):** [`Dockerfile`](Dockerfile) builds and exposes port `5000`.

## 2. Manual Build & Start Commands
From `echosync-translator/`:
- **Build Command:** `npm run build`
- **Start Command:** `npm start`

## 3. Environment Variables & Keep-Alive Auth

| Variable | Required? | Purpose |
| :--- | :--- | :--- |
| `PORT` | Optional (default `5000`) | Provided automatically by Render / Railway / Cloud Run |
| `AUTH_SECRET` | Optional (`generateValue: true` in `render.yaml`) | Signs auth session tokens cleanly across restarts |
| `KEEPALIVE_EMAIL` | Optional | Pre-seeded email/username so your keep-alive auth job can always log in even after a free-tier restart |
| `KEEPALIVE_PASSWORD` | Optional | Password for `KEEPALIVE_EMAIL` |
| `GEMINI_API_KEY` | Optional | Only needed for **Gemini AI (Backup)**; **Chrome Keyless (Main)** needs zero keys |

### Keep-Alive Endpoints (for Render Free Tier)
- `GET /api/health` → `200 OK` lightweight health check
- `POST /api/auth/login` (alias `POST /api/login`) with `{ "email": "...", "password": "..." }` → returns `{ token, user }`
- `POST /api/auth/register` (alias `POST /api/register`) with `{ "name": "...", "email": "...", "password": "..." }`
- `GET /api/auth/me` with `Authorization: Bearer <token>`
- UI Sign In / Register routes live at `/login` and `/register` (redirecting to `/app` after authentication).

## 4. Mobile App (PWA) & Microphone Permissions
- Once deployed over **HTTPS**, open the URL in **Android Chrome** (or Safari on iOS) and tap **Install App** (or *Add to Home Screen*) to install EchoSync as a standalone mobile app.
- Browsers require **HTTPS** (or `localhost`) for microphone capture and live speech recognition.
