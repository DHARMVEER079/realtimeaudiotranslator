# EchoSync — Real-Time Translation & Audiodub Companion

**EchoSync** is a full-stack real-time speech and text translator built with React, Vite, Web Audio API, and Node.js/Express. It translates live spoken conversations and typed text across **20 Indian languages** and **12 global languages**, displays phonetic **"Sounds Like"** pronunciation guides, and speaks translations aloud with zero start-of-word clipping.

---

## Key Features

- **Dual-Engine Architecture:**
  - **Chrome Keyless (Main — Default):** Runs 100% free without any API key using Chrome Web Speech Recognition, fast translation proxying, and cached MP3 speech synthesis.
  - **Gemini AI (Backup — Optional):** Supports multimodal audio & browser tab audio capture (`Device Audio`), with automatic fallback to Chrome Keyless if quota (`429`) or key errors occur.
- **20 Indian + 12 Global Languages:**
  - Hindi, English (India), Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam, Punjabi, Urdu, Odia, Assamese, Nepali, Sanskrit, Maithili, Konkani, Dogri, Sindhi, Manipuri, plus English (US), Spanish, French, German, Japanese, Mandarin, Arabic, Italian, Portuguese, Russian, Korean, and Turkish.
- **Sounds Like (Phonetic Pronunciation Script):**
  - Displays how foreign translations sound in **English (Romanized)** or Indian scripts (e.g., Hindi Devanagari, Tamil, Bengali, Gujarati, Kannada, etc.).
- **Low-Latency Audio Pipeline:**
  - **Earbuds (Fast)** full-duplex mode eliminates mic-pause delays when wearing headphones.
  - **Live Interim Captions** show words in real time as you speak.
  - **Chunked MP3 TTS + Web Audio Keep-Alive** prevents first-syllable audio clipping and handles long sentences (`>200` chars) seamlessly.
- **Productivity & Mobile PWA:**
  - Live language switching & one-click `⇄` Swap (`Alt+S`), Start/Stop (`Alt+L`), Mute (`Alt+M`).
  - **Quick Language Pairs** (`EN → HI`, `HI → EN`, `EN → TA`, `EN → BN`, `EN → JA`), **Type-to-Translate**, **Saved Phrases (`★`)**, **History Search**, **Copy**, **Export `.txt`**, and **Floating Mini Window** (Document Picture-in-Picture).
  - Installable **Mobile & Desktop PWA** with a sticky one-thumb bottom dock on mobile screens.
- **Account Auth & Keep-Alive Endpoints:**
  - Clean Sign In / Create Account UI + `/api/health`, `/api/auth/login`, `/api/auth/register`, `/api/auth/me` endpoints for keep-alive monitors.

---

## Local Development

```bash
npm run install:all
npm run dev
```

- **Frontend (Vite):** `http://localhost:3000/`
- **Backend (Express):** `http://localhost:5000/`

---

## Production Build & Deploy

```bash
npm run build
npm start
```

Includes [`render.yaml`](render.yaml) (Render 1-click deploy) and [`Dockerfile`](Dockerfile) (Railway / Fly.io / Cloud Run). See [`DEPLOYMENT.md`](DEPLOYMENT.md) for environment variables (`PORT`, `AUTH_SECRET`, `KEEPALIVE_EMAIL`, `KEEPALIVE_PASSWORD`, optional `GEMINI_API_KEY`).
