# KELSAಮಿತ್ರ (`KELSA_MITRA`)

> Zero-typing, voice-first hyper-local job matching platform for daily-wage workers, skilled tradespeople, and local businesses.

**Detected Category:** `Web Application`

---

## Overview

Zero-typing, voice-first hyper-local job matching platform for daily-wage workers, skilled tradespeople, and local businesses.

## Key Features & Modules

- **Interactive UI Modules:** `AccountProfileView`, `BengaluruRadar`, `ElevenLabsVoiceSheet`, `IVRCallSimulatorModal`, `JobConnectModal`, `NFCKioskModal`, `ObservabilityDashboard`, `OfflineIndicator`, `OnboardingModal`, `PWAInstallButton`
- **Backend & Webhook Endpoints:** `/api/nfc/tap`, `/api/sms/macrodroid`, `/api/telegram/setup`, `/api/telegram/webhook`, `/api/telemetry/event`, `/api/telemetry/metrics`, `/api/telemetry/stream`, `/api/voice/status`, `/api/voice/stt`, `/api/voice/tts`
- **Database Schema:** PostgreSQL / Supabase schema defined in `supabase/schema.sql`.
- **Developer Workflow Automation:** Intelligent `wHACKiest` commit hooks & GitHub Action README sync.

## Architecture & Tech Stack

- React
- Vite
- Tailwind CSS
- TypeScript
- Express
- Supabase (PostgreSQL / Realtime)
- Leaflet Maps
- Framer Motion
- PWA (Workbox)
- Telegram Bot Webhook
- MacroDroid SMS/Missed-Call Gateway
- Server-Side Voice AI Proxy
- wHACKiest Git Pre-Commit Classifier

## Installation & Usage

```bash
npm install
cp .env.example .env
npm run dev
```

### Available Scripts
- `npm run dev` — `tsx server.ts`
- `npm run start` — `node server.ts`
- `npm run build` — `vite build`
- `npm run preview` — `vite preview --port 3000 --host 0.0.0.0`
- `npm run lint` — `tsc`
- `npm run hooks:install` — `bash scripts/install-hooks.sh`
- `npm run commit:analyze` — `node scripts/whack-commit.mjs --analyze`
- `npm run readme:preview` — `node scripts/generate-readme.mjs --dry-run`
- `npm run readme:generate` — `node scripts/generate-readme.mjs --write`

## Repository Structure

```text
.env.example
.githooks/commit-msg
.githooks/prepare-commit-msg
.github/workflows/whack-readme.yml
.gitignore
LICENSE
README.md
api/nfc/tap.ts
api/sms/macrodroid.ts
api/telegram/setup.ts
api/telegram/webhook.ts
api/telemetry/event.ts
api/telemetry/metrics.ts
api/telemetry/stream.ts
api/voice/status.ts
api/voice/stt.ts
api/voice/tts.ts
bun.lock
index.html
metadata.json
package.json
public/apple-touch-icon.png
public/assets/aistudio/WhatsApp_Image_2026-12-01_at_7.07.32_PM_753a6b47.jpeg
public/assets/aistudio/WhatsApp_Image_2026-12-01_at_7.19.44_PM_ca2ced24.jpeg
public/assets/aistudio/WhatsApp_Image_2026-12-02_at_4.07.08_AM_8dade1cd.jpeg
public/assets/aistudio/image_171ded4a.png
public/assets/aistudio/image_189889bb.png
public/assets/aistudio/image_37e91a42.png
public/assets/aistudio/image_496331fb.png
public/assets/aistudio/image_5bbdcb29.png
public/assets/aistudio/image_78854664.png
public/assets/aistudio/image_7d9bd561.png
public/assets/aistudio/image_84f74b81.png
public/assets/aistudio/image_892ff2ef.png
public/assets/aistudio/image_986387e2.png
... (+45 more files)
```

## License

Licensed under [`LICENSE`](./LICENSE).
