---
name: hackathon-stack
description: Conventions for building and shipping hackathon projects fast on an EXISTING React + Vite + TypeScript + Tailwind v4 + Supabase + Vercel codebase (KELSA_MITRA). Use when adding features, restructuring code, wiring Supabase, setting env vars, deploying to Vercel, or deciding what to build or cut before a demo.
---

# Hackathon Stack (existing-app mode)

## Golden rules
1. **Keep the current framework.** The app is Vite + React 18 + TypeScript + Tailwind CSS v4 + Framer Motion + Leaflet + Supabase, with Vercel serverless functions in `/api`. Do NOT migrate to Next.js or rewrite the backend.
2. **Demo path first.** Before adding anything, write the 3-minute demo path in `docs/DEMO-SCRIPT.md`. Build and polish only what the demo shows. Cut or hide everything else behind a feature flag.
3. **One working vertical slice beats five half features.** Every screen on the demo path must work end to end with real data before any new screen is started.
4. **Never break `main`.** Work on a branch (`ui-revamp`, `feat/<name>`). Merge only when `npm run build` passes. Vercel auto-deploys `main`.
5. **Secrets stay server-side.** API keys (ElevenLabs etc.) are read only inside `/api/*` and `server.ts`. Only `VITE_`-prefixed vars reach the browser, and only Supabase URL + anon key belong there.

## Project layout to preserve
```
api/<provider>/{status,stt,tts}.ts   # serverless proxies (Vercel)
server.ts                            # Express + Vite middleware for local dev, mirrors /api
src/components/                      # UI components (one per file, PascalCase)
src/services/                        # data + voice services (no JSX)
src/utils/                           # pure helpers
supabase/schema.sql                  # single source of truth for DB
docs/                                # README assets, demo script, architecture
```
Whenever an `/api` route is added or changed, mirror it in `server.ts` so local dev and production behave the same.

## Code conventions
- TypeScript strict. No `any` unless commented why. Shared types live in `src/types.ts`.
- Components: small, typed props, no data fetching inside presentational components. Data comes from `src/services/*`.
- Styling: Tailwind utilities + design tokens from `src/styles/tokens.css` (see the `ui-polish-premium` skill). No inline hex colors in components.
- Animations: Framer Motion only; respect `prefers-reduced-motion`.
- Icons: Lucide only. Text: always go through the i18n helper so every string exists in `kn`, `hi`, `en`.
- Keep files under ~300 lines. Split when larger.

## Supabase rules
- All schema changes go into `supabase/schema.sql` as idempotent SQL (`create table if not exists`, `drop policy if exists` then `create policy`).
- **RLS stays ON** for every table. Write explicit policies. For the hackathon demo, anon read of public job listings is acceptable; writes must be scoped (a user may only modify their own rows).
- Keep the **localStorage fallback** working. If Supabase env vars are missing, the app must still run in demo mode, never white-screen.
- Provide `supabase/seed.sql` with realistic data (see below). Re-runnable.
- Use Realtime only where the demo shows it (live slot counts, new job appearing). Do not subscribe everywhere.

## Seed data (this is what makes demos feel real)
- 20-30 jobs, 15-20 workers, across trades: electrician, plumber, mason, helper, driver, delivery, painter, carpenter.
- Real Tumakuru localities and plausible daily wages (INR, Rs 500-1200 range), shift hours, payment modes (Evening UPI, Daily Cash, Weekly Bank), 1-6 open slots.
- Realistic Kannada/Indian names and business names. No "Test User", no "Lorem ipsum", no duplicate rows.
- Coordinates must sit on land in the right city so map pins look credible.
- Include 2-3 jobs that exactly match the scripted demo voice command.

## Environment variables
| Var | Where | Purpose |
|---|---|---|
| `ELEVENLABS_API_KEY` | server only | STT + TTS proxy |
| `ELEVENLABS_VOICE_KN` / `_HI` / `_EN` | server only | voice IDs per language |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | client | Supabase public client |
Keep `.env.example` current. Never commit `.env`.

## Deploy checklist (Vercel)
1. `npm run build` passes locally with zero TS errors.
2. Env vars set in Vercel project (Production + Preview).
3. `vercel.json` keeps SPA rewrite, and `/api/*` is excluded from the rewrite.
4. Open the Vercel preview URL on a real phone before merging.
5. After merging to `main`, verify `/api/elevenlabs/status` returns healthy and run the full demo path once on production.

## Hackathon time management
- Hour 0: lock the demo path and DESIGN.md. Hour 1-N: build in demo-path order.
- Reserve the last 20% of the time for polish, seed data, recording, and a dry run. Feature freeze at that point.
- Keep a `docs/CUT-LIST.md` of things deliberately not built; judges respect a clear roadmap.

## Demo safety nets
- A `?demo=1` flag that seeds local data and skips network-dependent steps.
- Pre-generated audio for the fixed onboarding prompts so the demo works on bad Wi-Fi.
- A screen recording of the full flow as a backup.
- Never demo a feature that was last tested more than a few hours ago.
