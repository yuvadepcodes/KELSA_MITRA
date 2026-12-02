import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  telemetryMiddleware,
  handleTelemetryEvent,
  handleTelemetryMetrics,
  handleTelemetryStream,
} from './serverTelemetry.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DIST_INDEX = path.join(__dirname, 'dist', 'index.html');
const IS_PROD =
  process.env.NODE_ENV === 'production' ||
  (process.env.npm_lifecycle_event !== 'dev' && fs.existsSync(DIST_INDEX));

type SupportedLang = 'kn' | 'hi' | 'en';

const DEFAULT_FALLBACK_VOICE_ID = 'JBFqnCBsd6RMkjVDRZzb';
let cachedAutoVoiceId: string | null = null;

function getElevenLabsApiKey(): string {
  return (process.env.ELEVENLABS_API_KEY || '').trim();
}

function normalizeLang(lang: unknown): SupportedLang {
  if (lang === 'hi') return 'hi';
  if (lang === 'en') return 'en';
  return 'kn';
}

async function resolveVoiceId(apiKey: string): Promise<string> {
  const envVoiceId = (process.env.ELEVENLABS_VOICE_ID || '').trim();
  if (envVoiceId) return envVoiceId;
  if (cachedAutoVoiceId) return cachedAutoVoiceId;

  try {
    const res = await fetch('https://api.elevenlabs.io/v1/voices', {
      headers: { 'xi-api-key': apiKey },
    });
    if (res.ok) {
      const data = (await res.json()) as {
        voices?: Array<{ voice_id?: string; name?: string; labels?: Record<string, string> }>;
      };
      const voices = Array.isArray(data?.voices) ? data.voices : [];
      const indianOrMulti = voices.find((v) => {
        const meta = `${v.name || ''} ${JSON.stringify(v.labels || {})}`.toLowerCase();
        return meta.includes('indian') || meta.includes('hindi') || meta.includes('kannada');
      });
      const chosen = indianOrMulti?.voice_id || voices[0]?.voice_id;
      if (chosen) {
        cachedAutoVoiceId = chosen;
        return chosen;
      }
    }
  } catch {
    // Fall back to standard premade voice ID if Voices endpoint is restricted
  }

  return DEFAULT_FALLBACK_VOICE_ID;
}

async function createServer() {
  const app = express();

  app.use(express.json({ limit: '12mb' }));
  app.use(telemetryMiddleware);

  // Health & ElevenLabs configuration check (never exposes secret values)
  app.get('/api/voice/status', (_req: Request, res: Response) => {
    const configured = Boolean(getElevenLabsApiKey());
    res.json({
      configured,
      provider: 'elevenlabs',
      sttModel: 'scribe_v2',
      ttsModel: 'eleven_v3',
    });
  });

  // ElevenLabs Text-to-Speech proxy (eleven_v3 with eleven_multilingual_v2 fallback)
  app.post('/api/voice/tts', async (req: Request, res: Response) => {
    const apiKey = getElevenLabsApiKey();
    if (!apiKey) {
      res.status(503).json({
        error: 'ELEVENLABS_API_KEY is not configured on the server.',
        code: 'ELEVENLABS_NOT_CONFIGURED',
      });
      return;
    }

    const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const lang = normalizeLang(req.body?.lang);

    if (!rawText) {
      res.status(400).json({ error: 'Text is required for speech synthesis.' });
      return;
    }

    const safeText = rawText.slice(0, 2400);

    try {
      const voiceId = await resolveVoiceId(apiKey);
      const ttsUrl = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(
        voiceId
      )}?output_format=mp3_44100_128`;

      let usedModel = 'eleven_v3';
      let elevenRes = await fetch(ttsUrl, {
        method: 'POST',
        headers: {
          'xi-api-key': apiKey,
          'Content-Type': 'application/json',
          Accept: 'audio/mpeg',
        },
        body: JSON.stringify({
          text: safeText,
          model_id: 'eleven_v3',
          language_code: lang,
        }),
      });

      // Fallback to eleven_multilingual_v2 if account/voice rejects eleven_v3 or language_code
      if (elevenRes.status === 400 || elevenRes.status === 422) {
        usedModel = 'eleven_multilingual_v2';
        elevenRes = await fetch(ttsUrl, {
          method: 'POST',
          headers: {
            'xi-api-key': apiKey,
            'Content-Type': 'application/json',
            Accept: 'audio/mpeg',
          },
          body: JSON.stringify({
            text: safeText.slice(0, 1200),
            model_id: 'eleven_multilingual_v2',
          }),
        });
      }

      if (!elevenRes.ok) {
        const errBody = await elevenRes.text().catch(() => '');
        res.status(elevenRes.status).json({
          error: `Voice synthesis request failed (${elevenRes.status})`,
          detail: errBody.slice(0, 200),
        });
        return;
      }

      const audioBuffer = Buffer.from(await elevenRes.arrayBuffer());
      if (audioBuffer.byteLength < 64) {
        res.status(502).json({ error: 'Voice synthesis returned empty audio.' });
        return;
      }

      res.json({
        audioBase64: audioBuffer.toString('base64'),
        mimeType: 'audio/mpeg',
        model: usedModel,
        languageCode: lang,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'ElevenLabs TTS proxy error';
      res.status(502).json({ error: message });
    }
  });

  // ElevenLabs Speech-to-Text proxy (scribe_v2 with scribe_v1 fallback)
  app.post('/api/voice/stt', async (req: Request, res: Response) => {
    const apiKey = getElevenLabsApiKey();
    if (!apiKey) {
      res.status(503).json({
        error: 'ELEVENLABS_API_KEY is not configured on the server.',
        code: 'ELEVENLABS_NOT_CONFIGURED',
      });
      return;
    }

    const audioBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64.trim() : '';
    const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim() : 'audio/wav';
    const rawLang = typeof req.body?.lang === 'string' ? req.body.lang : 'kn';

    if (!audioBase64 || audioBase64.length > 10_000_000) {
      res.status(400).json({ error: 'Valid audio recording is required.' });
      return;
    }

    if (!mimeType.startsWith('audio/')) {
      res.status(400).json({ error: 'Invalid audio MIME type.' });
      return;
    }

    try {
      const audioBuffer = Buffer.from(audioBase64, 'base64');
      if (audioBuffer.byteLength < 100) {
        res.status(400).json({ error: 'Audio recording was too short. Please try speaking again.' });
        return;
      }

      const cleanMime = (mimeType.split(';')[0] || 'audio/wav').trim().toLowerCase();
      const ext = cleanMime.includes('wav')
        ? 'wav'
        : cleanMime.includes('mp4') || cleanMime.includes('m4a')
        ? 'm4a'
        : cleanMime.includes('ogg')
        ? 'ogg'
        : cleanMime.includes('mpeg') || cleanMime.includes('mp3')
        ? 'mp3'
        : 'webm';

      const buildForm = (modelId: string) => {
        const formData = new FormData();
        const blob = new Blob([audioBuffer], { type: cleanMime });
        formData.append('file', blob, `recording.${ext}`);
        formData.append('model_id', modelId);
        if (rawLang !== 'auto') {
          formData.append('language_code', normalizeLang(rawLang));
        }
        return formData;
      };

      let usedModel = 'scribe_v2';
      let elevenRes = await fetch('https://api.elevenlabs.io/v1/speech-to-text', {
        method: 'POST',
        headers: {
          'xi-api-key': apiKey,
        },
        body: buildForm('scribe_v2'),
      });

      if (elevenRes.status === 400 || elevenRes.status === 422) {
        usedModel = 'scribe_v1';
        elevenRes = await fetch('https://api.elevenlabs.io/v1/speech-to-text', {
          method: 'POST',
          headers: {
            'xi-api-key': apiKey,
          },
          body: buildForm('scribe_v1'),
        });
      }

      if (!elevenRes.ok) {
        const errBody = await elevenRes.text().catch(() => '');
        let parsedMsg = errBody.slice(0, 200);
        try {
          const parsed = JSON.parse(errBody) as {
            detail?: { message?: string } | string;
            message?: string;
            error?: string;
          };
          parsedMsg =
            (typeof parsed.detail === 'object' ? parsed.detail?.message : parsed.detail) ||
            parsed.message ||
            parsed.error ||
            parsedMsg;
        } catch {
          // keep text slice
        }
        res.status(elevenRes.status).json({
          error: `Voice recognition failed (${elevenRes.status}): ${parsedMsg}`,
          detail: parsedMsg,
        });
        return;
      }

      const data = (await elevenRes.json()) as {
        text?: string;
        language_code?: string;
      };

      res.json({
        transcript: (data.text || '').trim(),
        languageCode: data.language_code || (rawLang === 'auto' ? 'kn' : normalizeLang(rawLang)),
        model: usedModel,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'ElevenLabs STT proxy error';
      res.status(502).json({ error: message });
    }
  });

  // Telegram Bot Webhook & Setup (also deployed as Vercel Serverless Functions in /api/telegram/*)
  app.all('/api/telegram/webhook', async (req: Request, res: Response) => {
    const mod = await import('./api/telegram/webhook.ts');
    await mod.default(req, res);
  });

  app.all('/api/telegram/setup', async (req: Request, res: Response) => {
    const mod = await import('./api/telegram/setup.ts');
    await mod.default(req, res);
  });

  // MacroDroid Free Android SMS & Missed-Call Gateway
  app.all('/api/sms/macrodroid', async (req: Request, res: Response) => {
    const mod = await import('./api/sms/macrodroid.ts');
    await mod.default(req, res);
  });

  // ESP32 PN532 NFC Smartcard Kiosk Tap Gateway
  app.all('/api/nfc/tap', async (req: Request, res: Response) => {
    const mod = await import('./api/nfc/tap.ts');
    await mod.default(req, res);
  });

  // Real-time Application Observability Telemetry Endpoints
  app.post('/api/telemetry/event', handleTelemetryEvent);
  app.get('/api/telemetry/metrics', handleTelemetryMetrics);
  app.get('/api/telemetry/stream', handleTelemetryStream);

  // Return JSON 404 for unknown API routes so error monitoring tracks real failures
  app.all('/api/{*splat}', (req: Request, res: Response) => {
    res.status(404).json({ error: `API endpoint not found: ${req.method} ${req.originalUrl}` });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KELSA Mitra server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
