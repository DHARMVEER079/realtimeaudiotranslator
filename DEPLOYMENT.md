# Deploying EchoSync (Desktop & Mobile PWA)

EchoSync runs as a unified Node.js + Express backend serving the built React + PWA (`frontend/dist`) bundle in production.

## 1. 1-Click Cloud Deploy Files Included
- **Render:** [`render.yaml`](render.yaml) is preconfigured (`npm run build` → `npm start`).
- **Docker (Railway / Fly.io / Google Cloud Run):** [`Dockerfile`](Dockerfile) builds and exposes port `5000`.

## 2. Manual Build & Start Commands
From `echosync-translator/`:
- **Build Command:** `npm run build`
- **Start Command:** `npm start`

## 3. Environment Variables

| Variable | Required? | Purpose |
| :--- | :--- | :--- |
| `PORT` | Optional (default `5000`) | Provided automatically by Render / Railway / Cloud Run |
| `GEMINI_API_KEY` | Optional | Only needed for **Gemini AI (Backup)**; **Chrome Keyless (Main)** needs zero keys |

## 4. Mobile App (PWA) & Microphone Permissions
- Once deployed over **HTTPS**, open the URL in **Android Chrome** (or Safari on iOS) and tap **Install App** (or *Add to Home Screen*) to install EchoSync as a standalone mobile app.
- Browsers require **HTTPS** (or `localhost`) for microphone capture and live speech recognition.
