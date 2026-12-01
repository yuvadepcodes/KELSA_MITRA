---
name: submission-pack
description: Produce the hackathon submission and demo materials for KELSA_MITRA (Hyper-Local Job Matching for informal and semi-skilled workers). Use when writing or updating README, architecture diagram, idea write-up, tech-stack section, explainer-video script, 3-minute live demo script, pitch outline, or judge Q&A.
---

# Submission pack

Round 1 needs: **idea, tech stack, prototype (optional but we ship it), and a video of the builder explaining it**. Generate and keep these files in `docs/`, plus the root `README.md`.

## Honesty rules (non-negotiable)
- Separate **Built (working today)** from **Roadmap (planned)** everywhere. Never present WhatsApp bots, phone-call flows, AWS deployment or any feature as live unless it demonstrably works end to end.
- Never invent statistics, user counts, partnerships or pilots. Any market figure must have a real, cited source; otherwise write "TBD - needs source" and flag it to the user.
- Seeded data is "demo data" and must be labeled so in docs and the video.

## Files to generate

### 1. `README.md` (rewrite)
Sections: tagline, live URL, 30-second problem/solution, **screenshots/GIF placeholders** (`docs/img/...`), key features (Built), tech stack table (ElevenLabs for STT/TTS, Supabase, Vercel, Leaflet, React/Vite/Tailwind/Framer Motion), architecture diagram link, local setup, env vars, project structure, roadmap, team, license. Keep the existing structure but replace Sarvam with ElevenLabs everywhere.

### 2. `docs/IDEA.md` (1 page)
- **Problem:** who is affected (daily-wage and semi-skilled workers, small local employers), what fails today (text-heavy portals, English-first forms, middlemen commissions, no trust signal).
- **Solution:** voice-first, zero-typing, regional-language matching, direct connect with zero commission.
- **Why now:** regional speech AI is finally good enough for Kannada/Hindi.
- **Users and journey:** one worker story and one employer story, 5 steps each.
- **Differentiation:** voice as primary UI, hyper-local radius matching, two-sided marketplace, confirmation by missed-call/direct connect.
- **Impact beyond the hackathon:** pilot plan (one town, one trade cluster, local contractor associations), success metrics (time to first shift, completion rate, repeat hires), and a sustainability model. If the business model is undecided, ask the user instead of inventing one.
- **Risks and mitigations:** speech errors (echo + confirm), trust/safety (verification badges, ratings), connectivity (offline mode, low-data).

### 3. `docs/ARCHITECTURE.md`
Include a Mermaid diagram showing: Browser (React/Vite) -> Vercel serverless `/api/elevenlabs/*` -> ElevenLabs (STT/TTS); Browser <-> Supabase (Postgres + PostGIS + Realtime); Leaflet map; localStorage fallback; browser speech fallback. Mark roadmap components with dashed lines and a "Roadmap" label (WhatsApp channel, phone-call confirmation, AWS).

### 4. `docs/DEMO-SCRIPT.md` (live, 3 minutes, tight)
Time-boxed beats, each with: what is on screen, what the presenter says, what voice command is spoken, and the fallback if it fails.
- 0:00-0:20 hook: one human sentence about a daily-wage worker who can't use a job portal.
- 0:20-1:10 worker onboarding by voice in Kannada, hands never touch the keyboard.
- 1:10-1:50 spoken search -> filters, map, result read aloud.
- 1:50-2:20 confirm shift -> live slot update on a second device.
- 2:20-2:45 employer posts a job by voice, appears on worker phone.
- 2:45-3:00 impact + roadmap + ask.
Rehearse twice. Use `?demo=1`, pre-generated audio, a quiet room or a good mic, and a recorded backup.

### 5. `docs/VIDEO-SCRIPT.md` (builder explainer, ~2-3 min)
Face-to-camera intro (who you are, the problem), screen-recorded walkthrough with voiceover, tech-stack slide (why ElevenLabs, Supabase, Vercel), roadmap, closing line. Include shot list and on-screen captions. Write in simple spoken English; the user will record it themselves.

### 6. `docs/JUDGE-QA.md`
Prepare crisp answers (2-4 sentences each) to: Why voice? Why not WhatsApp only? How accurate is Kannada recognition and what happens on errors? How do you prevent fake jobs/workers? How will it make money / stay sustainable? Privacy of phone numbers? What if there is no internet? What did you build in the hackathon vs earlier? How does it scale beyond one town? Why zero commission? Mark any answer that depends on an undecided choice with "[USER TO DECIDE]".

### 7. `docs/CUT-LIST.md`
Things deliberately not built and why, plus the roadmap order.

## Style
- Plain, confident, specific. Short sentences. No buzzword stacking, no "revolutionary".
- Lead with the human problem, then the solution, then the tech.
- Every claim traceable to something the judges can see in the demo.
- After generating, list for the user: placeholders to fill (screenshots, team names, links), decisions needed, and facts needing sources.
