interface ApiRequest {
  method?: string;
  body?: unknown;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (data: unknown) => void;
}

function normalizeLang(lang: unknown): 'kn' | 'hi' | 'en' {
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
  const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
  const mimeType = typeof body.mimeType === 'string' ? body.mimeType.trim() : 'audio/wav';
  const rawLang = typeof body.lang === 'string' ? body.lang : 'kn';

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

    res.status(200).json({
      transcript: (data.text || '').trim(),
      languageCode: data.language_code || (rawLang === 'auto' ? 'kn' : normalizeLang(rawLang)),
      model: usedModel,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'ElevenLabs STT proxy error';
    res.status(502).json({ error: message });
  }
}
