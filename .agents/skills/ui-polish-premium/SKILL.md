---
name: ui-polish-premium
description: Premium, judge-impressing UI/UX rules for a voice-first, mobile-and-desktop job marketplace (KELSA_MITRA). Use whenever building, restyling, auditing or reviewing any screen, component, layout, animation, map view, onboarding flow, or empty/loading/error state.
---

# Premium UI/UX for KELSA_MITRA

Audience reality: daily-wage workers, often low literacy, on mid-range Android phones, in bright sunlight, using Kannada first. The employer and judges see it on desktop. The UI must feel **calm, warm, trustworthy and effortless**, never "template", never "admin dashboard".

Read `references/tokens.css` and `DESIGN.md` (repo root) before styling. If tokens exist, use them. Never invent ad-hoc colors, radii or font sizes.

## Process (always follow)
1. **Audit first.** List problems screen by screen (spacing, hierarchy, contrast, touch targets, missing states, mobile/desktop breakage). Show the list before changing code.
2. **Fix in this order:** tokens and typography -> layout shell -> shared components (Button, Card, Chip, Sheet, Input) -> screens in demo-path order.
3. **Verify** at widths 375, 390, 768, 1280, 1536. Run the checklist at the bottom. Do not say "done" until it passes.

## Design direction
- Feel: warm, dignified, modern Indian product. Think "trusted local utility with premium craft", not neon, not purple-gradient AI look.
- Palette: warm off-white and deep ink, ONE accent (marigold) plus semantic colors (success, warning, danger). Dark mode supported through tokens.
- Typography: Plus Jakarta Sans (Latin), Noto Sans Kannada, Noto Sans Devanagari. Load with `display=swap`. Use `lang` attributes so the right glyph font applies. Kannada and Devanagari need more line-height (1.6+) than Latin. Wages and numbers use `font-variant-numeric: tabular-nums`.
- Shape and depth: radii 16-24px on cards, full pill for chips/buttons. Soft layered shadows, hairline borders. Glass/blur only on floating layers (voice sheet, map overlays). Generous whitespace.
- Imagery: trade icons (Lucide) on tinted circles, not stock photos. Illustrations only if original SVG.

## Voice-first interaction rules (the signature of this product)
- The **mic is the hero**. Mobile: a 64-72px center-docked mic button in the bottom bar. Desktop: persistent mic in the top bar plus "hold Space to talk".
- Every voice state has a distinct, obvious visual: `idle` (soft pulse), `listening` (live waveform driven by mic level, color = accent), `thinking` (shimmer dots), `speaking` (animated speaker rings), `error` (shake + plain-language retry).
- Always **echo what was heard** in large text with a one-tap Confirm and Redo before acting (names, phone numbers, wages).
- Phone numbers: show digits in big grouped tabular text as they are recognized.
- Every piece of text that matters has a **Listen** button (speaker icon). Playing audio shows progress and a stop control.
- Language switcher is native-script and always one tap away: ಕನ್ನಡ | हिन्दी | English. First screen asks language by big buttons, no text input.
- Never rely on text alone: pair every action with an icon, and key actions with audio.
- Provide `aria-live="polite"` for transcripts and status; never autoplay audio without a user gesture (browser policy) and always show a visible unmute/play control.

## Layouts
**Mobile (< 768px) - one-thumb app**
- Sticky compact header (logo, language switch, profile). Bottom tab bar: Discover, My Shifts, Profile, with the mic docked in the center.
- Discover: filter chips row (radius, trade, sort) that scrolls horizontally; map as a collapsible top card or a bottom sheet with snap points (peek / half / full); job cards stacked below.
- Cards and sheets use bottom-sheet patterns, not centered modals. Safe-area insets respected (`env(safe-area-inset-bottom)`).
- Touch targets >= 48x48px, spacing >= 8px between targets. Body text >= 16px.

**Desktop (>= 1024px) - command center**
- Left nav rail (icons + labels), center scrollable feed, right sticky **map panel** (40-45% width). List-to-map selection stays in sync: hover highlights pin, click flies map and opens details.
- Voice assistant opens as a right-side panel or centered command palette; "Space" hold-to-talk and `/` to focus search.
- Employer view: split layout with "Post a job" form on the left and live preview card on the right.
- Max content width 1440px, comfortable gutters, no stretched cards.

**Tablet (768-1023px):** two columns, map collapses to a toggle.

## Core components to standardize (build once, reuse)
Button (primary / secondary / ghost / icon, with loading state), Chip, Card, JobCard, WorkerCard, BottomSheet, Sidebar rail, TopBar, VoiceOrb (mic + waveform), ListenButton, Stat tile, Skeleton, EmptyState, Toast, ConfirmEcho.

**JobCard anatomy:** trade icon + title, employer name with verified badge, big wage (Rs 800/day), distance chip, shift hours, payment-mode chip (Evening UPI / Daily Cash / Weekly Bank), slots progress ("3 of 5 open"), Listen button, primary action "Confirm shift". Wage is the visual anchor.

## Motion (Framer Motion)
- Duration 150-300ms, ease-out; springs for sheets. Stagger list entrance (40ms). Shared-element transition from card to detail where cheap.
- Micro-interactions: button press scale 0.97, chip select, count-up on earnings, pin pulse on selected job, subtle confetti or checkmark draw on shift confirmation.
- Wrap in a `useReducedMotion()` guard. Nothing may loop forever except the listening waveform and the idle mic pulse.

## States (every screen, no exceptions)
- **Loading:** skeletons shaped like the real content (not spinners).
- **Empty:** friendly illustration/icon, one sentence, one clear action ("Widen search to 10 km").
- **Error:** plain language, what to do next, retry button; offer voice fallback to browser speech when the cloud call fails.
- **Offline:** banner that keeps cached jobs usable.
- **Success:** clear confirmation with next step.

## Wow moments for the demo (design these deliberately)
1. First-run: language pick -> the app greets by voice -> big pulsing mic, waveform reacts to speech.
2. Spoken command ("Find electrician work near B.H. Road above 700 rupees") -> filter chips animate into place -> map pins re-cluster -> top result card slides in and is read aloud.
3. "Confirm shift" -> animated phone/missed-call card, slot counter ticks down live (Realtime) on a second device/tab.
4. Employer posts a job by voice; it appears instantly on the worker device.
5. Profile earnings count up from Rs 0 as shifts are confirmed.

## Accessibility and performance
- Contrast >= 4.5:1 for text, >= 3:1 for large text and UI. Visible focus ring (2px accent offset). Full keyboard path on desktop.
- Labels on icon-only buttons. Respect `prefers-color-scheme` and `prefers-reduced-motion`.
- Lazy-load the map and heavy components; Leaflet CSS imported once; marker clustering when > 30 pins. Images/SVGs sized to avoid layout shift. Target Lighthouse mobile performance >= 85, accessibility >= 95.

## Never
- No Lorem ipsum, placeholder avatars named "User", or default Leaflet blue pins (restyle markers).
- No tiny gray text, no walls of text, no horizontal page scroll, no layout that only works on one viewport.
- No more than one accent color, two font families per script, or three shadow levels.
- No fake metrics presented as real. Seeded demo numbers must be labeled "demo data" in docs.

## Pre-finish checklist (run and report)
- [ ] 375 / 390 / 768 / 1280 / 1536 all look intentional, no overflow
- [ ] Every interactive element >= 48px on mobile, has hover/focus/active/disabled states
- [ ] Kannada, Hindi, English strings all present, no clipped glyphs, correct fonts
- [ ] All 5 states present on every data screen
- [ ] Voice states (idle/listening/thinking/speaking/error) visible and distinct
- [ ] Light and dark tokens both checked
- [ ] Reduced-motion respected; no console errors; `npm run build` clean
- [ ] Demo path from DESIGN.md runs start to finish without a dead end
