# DESIGN.md — KELSA_MITRA (read this before coding any UI)

> Fill the `TODO` items. Skills in `.agents/skills/` (hackathon-stack, ui-polish-premium, voice-elevenlabs, submission-pack) reference this file.

## 1. One-liner
Voice-first, zero-typing hyper-local job matching for daily-wage and semi-skilled workers, in Kannada, Hindi and English.

## 2. Users
- **Worker:** daily-wage / semi-skilled (electrician, plumber, mason, helper, driver, delivery, painter). Low literacy, Android phone, speaks Kannada first, wants a job today near home.
- **Employer:** small local business or contractor. Needs workers fast, no commission, wants to post by voice.
- **Judges:** watch on a laptop; must feel "premium product", not hackathon prototype.

## 3. Demo path (the only thing that must be perfect) — 3 minutes
1. Pick language (big native-script buttons) -> app greets by voice.
2. Voice onboarding as Worker: name, 10-digit mobile, trade, locality; echo + confirm each answer.
3. Spoken search: "Find electrician work near B.H. Road above 700 rupees" -> chips, map, top card, readback.
4. Tap Listen on a job card -> audio plays in Kannada.
5. Confirm shift -> missed-call/connect animation -> slot count updates live on a second device.
6. Switch to Employer: post a job by voice -> appears on the worker device instantly.
7. Profile: earnings count up from Rs 0 after confirmed shift.

TODO: confirm/replace steps; add second-device plan.

## 4. Screens
Language select · Voice onboarding (one question per screen) · Discover (filters, list, map) · Job detail / connect · My Shifts · Voice assistant sheet · Employer: Post job · Employer: Find workers · Profile / Account hub.

## 5. Visual identity
- Mood: warm, dignified, trustworthy, modern Indian utility with premium craft.
- Colors: off-white `#FAF8F4`, ink `#14110F`, accent marigold `#F5A524`, success `#1F9D6B`, danger `#D64545` (tokens in `.agents/skills/ui-polish-premium/references/tokens.css`).
- Type: Plus Jakarta Sans + Noto Sans Kannada + Noto Sans Devanagari.
- Shape: 20px cards, pill chips/buttons, soft shadows, hairline borders.
- Logo: wordmark "KELSA" + Kannada "ಮಿತ್ರ", simple mark. TODO: provide or approve.

## 6. Layout targets
- Mobile (375-430): bottom tabs + docked mic, bottom sheets, collapsible map.
- Desktop (1280+): nav rail + feed + sticky map, voice as side panel, hold Space to talk.

## 7. Voice principles
Mic is the hero. Five visible states (idle, listening, thinking, speaking, error). Always echo what was heard and ask to confirm. Every important text has a Listen button.

## 8. Content and data
Seed realistic Tumakuru jobs/workers (see hackathon-stack). Languages: kn, hi, en. All strings in i18n.

## 9. Out of scope for the demo
TODO: list (e.g. payments, ratings workflow, WhatsApp bot, phone-call agent) — mark as roadmap.

## 10. Success criteria
Demo runs end to end on a real phone and a laptop with no dead ends; Lighthouse mobile perf >= 85, a11y >= 95; no console errors.
