---
name: voice-elevenlabs
description: Migrate and operate the voice pipeline (speech-to-text, text-to-speech, voice commands, onboarding Q&A) using ElevenLabs instead of Sarvam AI in KELSA_MITRA. Use when touching api/sarvam, api/elevenlabs, server.ts voice routes, voiceService.ts, ElevenLabsVoiceSheet.tsx, OnboardingModal.tsx, audio playback, or language handling for Kannada, Hindi and English.
---

# Voice pipeline: ElevenLabs

Goal: replace Sarvam (`saaras:v4` STT, `bulbul:v3` TTS) with ElevenLabs while keeping the existing architecture: browser captures audio, **server-side proxy** calls the vendor, API key never reaches the client, browser speech remains as fallback.

## Verify before coding (APIs change)
ElevenLabs model names, language lists and limits change often. Before writing code, open the current docs (https://elevenlabs.io/docs) and confirm:
- The newest **Speech-to-Text (Scribe)** model id and that it lists **Kannada, Hindi, English**. (Scribe is documented as supporting Kannada and Hindi; a realtime streaming variant exists.)
- A **TTS model that supports Kannada**. At time of writing Eleven v3 lists Kannada and Hindi; Multilingual v2 and Flash v2.5 lists did not clearly include Kannada. **Test each language with a real sentence** before choosing, and pick per-language models if needed. Newer models (e.g. Eleven v4) may exist; check them.
- Output formats, rate limits and character pricing for the account's plan (free tier is small: budget characters).
Record the decisions in `docs/VOICE-DECISIONS.md`.

## Migration plan
1. Create `api/elevenlabs/{status,stt,tts}.ts` by **copying the structure of `api/sarvam/*`** (same request parsing, same response shape to the client), changing only the upstream call. Mirror them in `server.ts`.
2. Update `src/services/voiceService.ts` to call `/api/elevenlabs/*`. Keep the public function signatures so components do not change.
3. Env: add `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_KN`, `ELEVENLABS_VOICE_HI`, `ELEVENLABS_VOICE_EN`; remove `SARVAM_API_KEY` once nothing references it. Update `.env.example`, `vercel` env vars, README tech-stack table, and the status endpoint.
4. Delete `api/sarvam/` only after a full demo run passes on ElevenLabs.
5. Search the repo for "sarvam", "saaras", "bulbul" and update docs, comments and UI copy.

## Upstream calls (confirm field names in the docs)
STT (server-side):
```ts
const form = new FormData();
form.append("file", new Blob([wavBuffer], { type: "audio/wav" }), "speech.wav");
form.append("model_id", process.env.ELEVENLABS_STT_MODEL ?? "scribe_v1"); // use the newest Scribe id from the docs
if (languageCode) form.append("language_code", languageCode);             // kn / hi / en codes per docs; omit to auto-detect
const r = await fetch("https://api.elevenlabs.io/v1/speech-to-text", {
  method: "POST",
  headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY! },
  body: form,
});
const { text } = await r.json();
```
TTS (server-side):
```ts
const r = await fetch(
  `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`,
  {
    method: "POST",
    headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY!, "Content-Type": "application/json" },
    body: JSON.stringify({ text, model_id: modelForLang[lang] }),
  }
);
// stream/return the audio bytes with Content-Type audio/mpeg
```
Handle non-2xx by returning a structured error so the client can fall back to browser speech.

## Rules
- **Key stays server-side.** Never `VITE_`-prefix it. `status.ts` reports only `{ok, hasKey, sttModel, ttsModels}` and never the key.
- Keep audio capture at 16 kHz mono PCM WAV with silence detection (already built). Keep clips short (Vercel serverless request body limit is about 4.5 MB); stop recording after ~15 s.
- Timeouts: 10 s upstream timeout with one retry for STT; surface a friendly error and fall back to browser speech.
- **Voices:** pick one natural voice per language from the voice library by actually listening to a Kannada, Hindi and English sample. Store IDs in env vars, not code.
- **Language handling:** the user's chosen language drives both STT `language_code` and TTS voice/model. Code-mixed speech (Kannada + English words) is normal; do not reject it.

## Make it fast and cheap (matters for the demo)
- **Pre-generate fixed prompts** (onboarding questions, confirmations, errors) per language with a script `scripts/pregen-prompts.ts` into `public/audio/<lang>/<id>.mp3`. Play these instantly, zero API calls, works offline.
- **Cache dynamic TTS** (job-card "Listen") by `hash(lang + text)` in memory/IndexedDB; never regenerate the same text twice.
- Start playback as soon as the first bytes arrive when possible; show the `speaking` state immediately.
- Fall back: ElevenLabs -> pre-generated audio -> browser `speechSynthesis`.
- Write spoken scripts for natural audio, not UI text: convert "Rs 700/day" into words in the target language (e.g. "seven hundred rupees per day" in Kannada/Hindi), spell phone numbers digit by digit with pauses, and keep sentences short. Reuse `src/utils/transliterate.ts` where it helps.

## Voice commands (assistant sheet)
- Flow: speech -> STT text -> `parseIntent(text, lang)` -> filter state update -> spoken confirmation.
- Parse into a typed object: `{ trade?, localityHint?, minWage?, radiusKm?, sort?, action? }`. Start with keyword/number maps for Kannada, Hindi, English trades and numerals; add an LLM-based parser only if time allows, always validating output against the typed schema.
- Always read back the interpreted filters ("Showing electrician jobs near B.H. Road above 700 rupees") and let the user correct them.
- Test phrases (maintain in `docs/voice-test-phrases.md`): at least 5 per language, including noisy-environment recordings.

## Optional stretch (only after the core demo is solid)
- ElevenLabs Agents / phone-call confirmation flow to back the "missed-call / shift confirmation" story. Label it clearly as roadmap in docs unless it is really working end to end.
- Realtime streaming STT for live captions while the user speaks.

## Verification checklist
- [ ] Onboarding completes by voice in Kannada, Hindi and English
- [ ] Phone number capture is correct for spoken digits in all three
- [ ] "Listen" works on every job card; repeated clicks hit the cache
- [ ] Voice command updates filters + map + spoken readback
- [ ] Network off -> pre-generated prompts + browser fallback still work
- [ ] No API key in the client bundle (`grep -r ELEVEN dist/` finds nothing)
- [ ] README, `.env.example`, Vercel env updated; no "sarvam" strings left
