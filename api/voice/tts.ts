type SupportedLang = 'kn' | 'hi' | 'en';

interface ApiRequest {
  method?: string;
  body?: unknown;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (data: unknown) => void;
}

const DEFAULT_FALLBACK_VOICE_ID = 'JBFqnCBsd6RMkjVDRZzb';
let cachedAutoVoiceId: string | null = null;

function normalizeLang(lang: unknown): SupportedLang {
  if (lang === 'hi') return 'hi';
  if (lang === 'en') return 'en';
  return 'kn';
}

function parseBody(body: unknown): Record<string, unknown> {
  if (!body) return {};
  if (typeof body === 'string') {
    try {
      return JSON.parse(body) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  if (typeof body === 'object') return body as Record<string, unknown>;
  return {};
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
    // Fall back to default premade voice ID
  }

  return DEFAULT_FALLBACK_VOICE_ID;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const apiKey = (process.env.ELEVENLABS_API_KEY || '').trim();
  if (!apiKey) {
    res.status(503).json({
      error: 'ELEVENLABS_API_KEY is not configured on the server.',
      code: 'ELEVENLABS_NOT_CONFIGURED',
    });
    return;
  }

  const body = parseBody(req.body);
  const rawText = typeof body.text === 'string' ? body.text.trim() : '';
  const lang = normalizeLang(body.lang);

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

    res.status(200).json({
      audioBase64: audioBuffer.toString('base64'),
      mimeType: 'audio/mpeg',
      model: usedModel,
      languageCode: lang,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'ElevenLabs TTS proxy error';
    res.status(502).json({ error: message });
  }
}
