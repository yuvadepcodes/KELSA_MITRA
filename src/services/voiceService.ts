// Unified ElevenLabs Core Voice Service (scribe_v2 STT + eleven_v3 TTS via /api/voice/* proxy)
// Falls back cleanly to Built-in Browser Voice when ELEVENLABS_API_KEY is not configured.

export type SupportedLang = 'kn' | 'hi' | 'en';
export type VoiceProvider = 'elevenlabs' | 'builtin';

export interface VoiceExtractionResult {
  transcript: string;
  language: SupportedLang;
  entities: {
    skill: string;
    area: string;
    radiusKm: number;
    minWage: number;
    timing: string;
    headcount?: number;
  };
  confidence: number;
  ttsReply: string;
}

export interface VoiceServiceStatus {
  configured: boolean;
  provider?: string;
  sttModel: string;
  ttsModel: string;
}

let activeAudioEl: HTMLAudioElement | null = null;
let activeAudioUrl: string | null = null;
let activePlaybackResolve: (() => void) | null = null;

export async function fetchVoiceStatus(): Promise<VoiceServiceStatus> {
  try {
    const res = await fetch('/api/voice/status');
    if (res.ok) {
      return (await res.json()) as VoiceServiceStatus;
    }
  } catch {
    // Ignore network error
  }
  return { configured: false, provider: 'elevenlabs', sttModel: 'scribe_v2', ttsModel: 'eleven_v3' };
}

export function stopBrowserSpeech(): void {
  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
      activeAudioEl.currentTime = 0;
    } catch {
      // Ignore
    }
    activeAudioEl = null;
  }
  if (activeAudioUrl) {
    try {
      URL.revokeObjectURL(activeAudioUrl);
    } catch {
      // Ignore
    }
    activeAudioUrl = null;
  }
  if (activePlaybackResolve) {
    const fn = activePlaybackResolve;
    activePlaybackResolve = null;
    fn();
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  }
}

export function speakTextWithBrowserFallback(
  text: string,
  lang: SupportedLang
): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setTimeout(resolve, 900);
      return;
    }
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang === 'kn' ? 'kn-IN' : lang === 'hi' ? 'hi-IN' : 'en-IN';
      utterance.rate = 0.96;
      utterance.onend = finish;
      utterance.onerror = finish;
      window.speechSynthesis.speak(utterance);
      const fallbackMs = Math.min(9500, Math.max(2500, text.length * 80));
      setTimeout(finish, fallbackMs);
    } catch {
      setTimeout(finish, 900);
    }
  });
}

function base64ToBlobUrl(base64: string, mimeType: string): string {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType });
  return URL.createObjectURL(blob);
}

export async function speakWithVoiceOrFallback(
  text: string,
  lang: SupportedLang,
  signal?: { cancelled?: boolean }
): Promise<{ provider: VoiceProvider; warning?: string }> {
  stopBrowserSpeech();
  if (signal?.cancelled) return { provider: 'builtin' };

  try {
    const res = await fetch('/api/voice/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, lang }),
    });

    if (res.ok) {
      const data = (await res.json()) as { audioBase64?: string; mimeType?: string };
      if (data.audioBase64 && !signal?.cancelled) {
        const url = base64ToBlobUrl(data.audioBase64, data.mimeType || 'audio/mpeg');
        activeAudioUrl = url;

        await new Promise<void>((resolve) => {
          const audio = new Audio(url);
          activeAudioEl = audio;
          let done = false;
          const finish = () => {
            if (done) return;
            done = true;
            if (activePlaybackResolve === finish) activePlaybackResolve = null;
            if (activeAudioEl === audio) activeAudioEl = null;
            if (activeAudioUrl === url) {
              URL.revokeObjectURL(url);
              activeAudioUrl = null;
            }
            resolve();
          };
          activePlaybackResolve = finish;
          audio.onended = finish;
          audio.onerror = finish;
          audio.play().catch(() => {
            finish();
          });
        });

        return { provider: 'elevenlabs' };
      }
    }

    const errJson = (await res.json().catch(() => ({}))) as { code?: string; error?: string };
    const warning =
      errJson.code === 'ELEVENLABS_NOT_CONFIGURED'
        ? 'ELEVENLABS_NOT_CONFIGURED'
        : errJson.error || `Voice TTS error (${res.status})`;

    if (!signal?.cancelled) {
      await speakTextWithBrowserFallback(text, lang);
    }
    return { provider: 'builtin', warning };
  } catch (err) {
    if (!signal?.cancelled) {
      await speakTextWithBrowserFallback(text, lang);
    }
    return {
      provider: 'builtin',
      warning: err instanceof Error ? err.message : 'Network error',
    };
  }
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read recorded audio.'));
    reader.readAsDataURL(blob);
  });
}

export async function transcribeAudioWithVoice(
  audioBlob: Blob,
  lang: SupportedLang | 'auto'
): Promise<{ transcript: string; provider: VoiceProvider; errorCode?: string; errorMessage?: string }> {
  try {
    const audioBase64 = await blobToBase64(audioBlob);
    const res = await fetch('/api/voice/stt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        audioBase64,
        mimeType: audioBlob.type || 'audio/wav',
        lang,
      }),
    });

    if (res.ok) {
      const data = (await res.json()) as { transcript?: string };
      return {
        transcript: (data.transcript || '').trim(),
        provider: 'elevenlabs',
      };
    }

    const errJson = (await res.json().catch(() => ({}))) as { code?: string; error?: string };
    return {
      transcript: '',
      provider: 'builtin',
      errorCode: errJson.code,
      errorMessage: errJson.error || `Voice recognition failed (${res.status})`,
    };
  } catch (err) {
    return {
      transcript: '',
      provider: 'builtin',
      errorMessage: err instanceof Error ? err.message : 'Failed to send audio for voice recognition',
    };
  }
}

export interface MicRecordingSession {
  stop: () => void;
}

function downsampleTo16kHz(samples: Float32Array, sourceRate: number): Float32Array {
  if (sourceRate === 16000) return samples;
  const ratio = sourceRate / 16000;
  const newLength = Math.max(1, Math.round(samples.length / ratio));
  const result = new Float32Array(newLength);
  for (let i = 0; i < newLength; i += 1) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const s0 = samples[idx] ?? 0;
    const s1 = samples[Math.min(idx + 1, samples.length - 1)] ?? s0;
    result[i] = s0 + (s1 - s0) * frac;
  }
  return result;
}

function encodeMonoWav16kHz(chunks: Float32Array[], sourceRate: number): Blob {
  let totalLen = 0;
  for (const c of chunks) totalLen += c.length;
  const merged = new Float32Array(totalLen);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.length;
  }

  const resampled = downsampleTo16kHz(merged, sourceRate);
  const sampleRate = 16000;
  const dataBytes = resampled.length * 2;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  const writeStr = (pos: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(pos + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeStr(36, 'data');
  view.setUint32(40, dataBytes, true);

  let writePos = 44;
  for (let i = 0; i < resampled.length; i += 1) {
    const s = Math.max(-1, Math.min(1, resampled[i]));
    view.setInt16(writePos, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    writePos += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

export function startVoiceMicCapture(options: {
  maxDurationMs?: number;
  silenceDurationMs?: number;
  onStatusChange?: (phase: 'listening' | 'transcribing') => void;
  onAudioCaptured: (blob: Blob) => void;
  onError: (code: 'MIC_PERMISSION_DENIED' | 'NO_SPEECH' | 'UNSUPPORTED' | 'RECORDER_ERROR', message: string) => void;
}): MicRecordingSession {
  const maxDurationMs = options.maxDurationMs ?? 8000;
  const silenceDurationMs = options.silenceDurationMs ?? 1500;

  let stopped = false;
  let stream: MediaStream | null = null;
  let audioCtx: AudioContext | null = null;
  let processorNode: ScriptProcessorNode | null = null;
  let sourceNode: MediaStreamAudioSourceNode | null = null;
  let gainNode: GainNode | null = null;
  let maxTimer: number | null = null;
  const pcmChunks: Float32Array[] = [];
  let sourceSampleRate = 16000;

  const cleanup = () => {
    if (maxTimer !== null) {
      window.clearTimeout(maxTimer);
      maxTimer = null;
    }
    try {
      processorNode?.disconnect();
      sourceNode?.disconnect();
      gainNode?.disconnect();
    } catch {
      // Ignore
    }
    processorNode = null;
    sourceNode = null;
    gainNode = null;
    if (audioCtx) {
      audioCtx.close().catch(() => {});
      audioCtx = null;
    }
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      stream = null;
    }
  };

  const stopRecording = () => {
    if (stopped) return;
    stopped = true;
    const chunksSnapshot = pcmChunks.slice();
    const rateSnapshot = sourceSampleRate;
    cleanup();

    let totalSamples = 0;
    for (const c of chunksSnapshot) totalSamples += c.length;

    if (totalSamples < rateSnapshot * 0.25) {
      options.onError('NO_SPEECH', 'No voice audio detected. Tap the mic and speak clearly.');
      return;
    }

    options.onStatusChange?.('transcribing');
    const wavBlob = encodeMonoWav16kHz(chunksSnapshot, rateSnapshot);
    options.onAudioCaptured(wavBlob);
  };

  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    options.onError('UNSUPPORTED', 'Microphone access is not supported in this browser.');
    return { stop: () => {} };
  }

  navigator.mediaDevices
    .getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    })
    .then(async (mediaStream) => {
      if (stopped) {
        mediaStream.getTracks().forEach((t) => t.stop());
        return;
      }
      stream = mediaStream;

      const AudioContextCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

      if (!AudioContextCtor) {
        cleanup();
        options.onError('UNSUPPORTED', 'Audio recording is not supported in this browser.');
        return;
      }

      audioCtx = new AudioContextCtor();
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume().catch(() => {});
      }
      sourceSampleRate = audioCtx.sampleRate || 48000;

      sourceNode = audioCtx.createMediaStreamSource(mediaStream);
      processorNode = audioCtx.createScriptProcessor(4096, 1, 1);
      gainNode = audioCtx.createGain();
      gainNode.gain.value = 0;

      const startedAt = Date.now();
      let heardVoice = false;
      let lastVoiceAt = Date.now();

      processorNode.onaudioprocess = (ev) => {
        if (stopped) return;
        const input = ev.inputBuffer.getChannelData(0);
        pcmChunks.push(new Float32Array(input));

        let sum = 0;
        for (let i = 0; i < input.length; i += 1) {
          sum += input[i] * input[i];
        }
        const rms = Math.sqrt(sum / input.length);
        const now = Date.now();

        if (rms > 0.018) {
          heardVoice = true;
          lastVoiceAt = now;
        } else if (heardVoice && now - lastVoiceAt > silenceDurationMs && now - startedAt > 1400) {
          stopRecording();
        }
      };

      sourceNode.connect(processorNode);
      processorNode.connect(gainNode);
      gainNode.connect(audioCtx.destination);

      options.onStatusChange?.('listening');

      maxTimer = window.setTimeout(() => {
        stopRecording();
      }, maxDurationMs);
    })
    .catch((err) => {
      cleanup();
      const name = err instanceof Error ? err.name : '';
      const msg = err instanceof Error ? err.message : '';
      if (
        name === 'NotAllowedError' ||
        name === 'PermissionDeniedError' ||
        msg.toLowerCase().includes('permission') ||
        msg.toLowerCase().includes('denied')
      ) {
        options.onError(
          'MIC_PERMISSION_DENIED',
          'Microphone permission is blocked in this preview frame or browser site settings. Allow Mic in the URL bar lock icon or open this app in a standalone tab.'
        );
      } else {
        options.onError('RECORDER_ERROR', msg || 'Could not access microphone.');
      }
    });

  return {
    stop: stopRecording,
  };
}

export function extractSpokenPhoneDigits(text: string): string {
  const digitWordMap: Record<string, string> = {
    zero: '0', oh: '0', o: '0', ಸೊನ್ನೆ: '0', शून्य: '0',
    one: '1', ಒಂದು: '1', एक: '1',
    two: '2', to: '2', too: '2', ಎರಡು: '2', दो: '2',
    three: '3', ಮೂರು: '3', तीन: '3',
    four: '4', for: '4', ನಾಲ್ಕು: '4', चार: '4',
    five: '5', ಐದು: '5', पांच: '5', पाँच: '5',
    six: '6', ಆರು: '6', छह: '6',
    seven: '7', ಏಳು: '7', सात: '7',
    eight: '8', ate: '8', ಎಂಟು: '8', आठ: '8',
    nine: '9', ಒಂಬತ್ತು: '9', नौ: '9',
  };
  // Convert Kannada / Devanagari numerals to ASCII 0-9 first
  const unicodeNormalized = text
    .replace(/[೦-೯]/g, (d) => String(d.charCodeAt(0) - 0x0ce6))
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966));

  const tokens = unicodeNormalized
    .toLowerCase()
    .split(/[\s,.-]+/)
    .map((tok) => digitWordMap[tok] ?? tok)
    .join('');

  return tokens.replace(/\D/g, '').slice(-10);
}

const VOICE_BENGALURU_AREAS: Array<{ name: string; aliases: string[] }> = [
  { name: 'Chickpet', aliases: ['chickpet', 'chickpete', 'chikpet', 'chikpete', 'cikpet', 'chikkapete', 'ಚಿಕ್ಕಪೇಟ', 'ಚಿಕ್‌ಪೇಟ', 'ಚಿಕ್ಕಪೇಟೆ', 'चिकपेट', 'चिकपेटे'] },
  { name: 'Majestic', aliases: ['majestic', 'mejestic', 'mejastik', 'kempegowda', 'ಮೆಜೆಸ್ಟಿಕ್', 'मेजेस्टिक'] },
  { name: 'KR Market', aliases: ['kr market', 'k r market', 'k.r. market', 'k.r market', 'k.r', 'city market', 'ಕೆ.ಆರ್', 'ಮಾರುಕಟ್ಟೆ', 'के.आर'] },
  { name: 'Yeshwanthpur', aliases: ['yeshwanthpur', 'yashwanthpur', 'yeshwantpur', 'yashwantpur', 'yeswantpur', 'yaswantpur', 'apmc', 'ಯಶವಂತಪುರ', 'यशवंतपुर', 'ಎಪಿಎಂಸಿ'] },
  { name: 'Peenya', aliases: ['peenya', 'pinya', 'penya', 'ಪೀಣ್ಯ', 'पीण्या', 'industrial', 'ಕೈಗಾರಿಕಾ'] },
  { name: 'Jayanagar', aliases: ['jayanagar', 'jayanagara', 'jaynagar', 'ಜಯನಗರ', 'जयनगर'] },
  { name: 'Indiranagar', aliases: ['indiranagar', 'indranagar', 'indira nagar', 'ಇಂದಿರಾನಗರ', 'इंदिरानगर'] },
  { name: 'Koramangala', aliases: ['koramangala', 'kormangala', 'koramangla', 'ಕೋರಮಂಗಲ', 'कोरमंगला'] },
  { name: 'Malleshwaram', aliases: ['malleshwaram', 'malleswaram', 'malleshwara', 'ಮಲ್ಲೇಶ್ವರಂ', 'मल्लेश्वरम'] },
  { name: 'Whitefield', aliases: ['whitefield', 'white field', 'ವೈಟ್‌ಫೀಲ್ಡ್', 'व्हाइटफील्ड'] },
  { name: 'BTM Layout', aliases: ['btm layout', 'btm', 'ಬಿಟಿಎಂ'] },
  { name: 'Marathahalli', aliases: ['marathahalli', 'marathalli', 'ಮಾರತಹಳ್ಳಿ', 'मराठाहल्ली'] },
  { name: 'Hebbal', aliases: ['hebbal', 'hebbala', 'ಹೆಬ್ಬಾಳ', 'हेब्बल'] },
  { name: 'Rajajinagar', aliases: ['rajajinagar', 'rajaji nagar', 'ರಾಜಾಜಿನಗರ', 'राजाजीनगर'] },
  { name: 'Vijayanagar', aliases: ['vijayanagar', 'vijaynagar', 'ವಿಜಯನಗರ', 'विजयनगर'] },
  { name: 'Banashankari', aliases: ['banashankari', 'bsk', 'ಬನಶಂಕರಿ', 'बनशंकरी'] },
  { name: 'Electronic City', aliases: ['electronic city', 'ecity', 'e-city', 'ಎಲೆಕ್ಟ್ರಾನಿಕ್ ಸಿಟಿ', 'इलेक्ट्रॉनिक सिटी'] },
];

function detectVoiceArea(lowerText: string): string | undefined {
  for (const item of VOICE_BENGALURU_AREAS) {
    if (
      item.aliases.some((alias) => {
        if (/^[a-z0-9.]{1,4}$/.test(alias)) {
          const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i').test(lowerText);
        }
        return lowerText.includes(alias);
      })
    ) {
      return item.name;
    }
  }
  if (/\bmarket\b/i.test(lowerText)) return 'KR Market';
  return undefined;
}

export function parseVoiceMarketplaceCommand(
  transcript: string,
  currentRole: 'worker' | 'employer',
  lang: SupportedLang
): {
  intent: 'filterJobs' | 'createJob' | 'searchOnly';
  skill?: string;
  area?: string;
  minWage?: number;
  headcount?: number;
  reply: string;
} {
  const t = transcript.toLowerCase();
  const area = detectVoiceArea(t);

  let skill: string | undefined;
  if (t.includes('electric') || t.includes('wiring') || t.includes('wireman') || t.includes('ಎಲೆಕ್ಟ್ರಿ') || t.includes('ವೈರಿಂಗ್') || t.includes('इलेक्ट्रीशियन') || t.includes('बिजली')) {
    skill = 'Electrician';
  } else if (t.includes('plumb') || t.includes('pipe') || t.includes('tap') || t.includes('ಪ್ಲಂಬರ್') || t.includes('ಪೈಪ್') || t.includes('ನಲ್ಲಿ') || t.includes('प्लंबर') || t.includes('नल')) {
    skill = 'Plumber';
  } else if (t.includes('driver') || t.includes('delivery') || t.includes('rider') || t.includes('courier') || t.includes('ಡೆಲಿವರಿ') || t.includes('ಡ್ರೈವರ್') || t.includes('ಚಾಲಕ') || t.includes('ಬೈಕ್') || t.includes('ड्राइवर') || t.includes('डिलीवरी')) {
    skill = 'Driver';
  } else if (t.includes('paint') || t.includes('putty') || t.includes('ಪೇಂಟ್') || t.includes('ಬಣ್ಣ') || t.includes('पेंटर') || t.includes('पुट्टी')) {
    skill = 'Painter';
  } else if (t.includes('carpent') || t.includes('wood') || t.includes('furniture') || t.includes('ಬಡಗಿ') || t.includes('ಕಾರ್ಪೆಂಟರ್') || t.includes('ಮರ') || t.includes('बढ़ई') || t.includes('फर्नीचर')) {
    skill = 'Carpenter';
  } else if (t.includes('security') || t.includes('guard') || t.includes('watchman') || t.includes('ಸೆಕ್ಯುರಿಟಿ') || t.includes('ಗಾರ್ಡ್') || t.includes('ಕಾವಲು') || t.includes('सिक्योरिटी') || t.includes('गार्ड')) {
    skill = 'Security';
  } else if (t.includes('cook') || t.includes('catering') || t.includes('kitchen') || t.includes('hotel') || t.includes('ಅಡುಗೆ') || t.includes('ಕ್ಯಾಟರಿಂಗ್') || t.includes('ಹೋಟೆಲ್') || t.includes('रसोइया') || t.includes('कुक') || t.includes('कैटरिंग')) {
    skill = 'Cook';
  } else if (t.includes('weld') || t.includes('grill') || t.includes('fabri') || t.includes('ವೆಲ್ಡರ್') || t.includes('ಗ್ರಿಲ್') || t.includes('वेल्डर')) {
    skill = 'Welder';
  } else if (t.includes('mason') || t.includes('goundi') || t.includes('ಗೌಂಡಿ') || t.includes('ಮೇಸನ್') || t.includes('राजमिस्त्री') || t.includes('brick')) {
    skill = 'Mason';
  } else if (t.includes('load') || t.includes('unload') || t.includes('hamali') || t.includes('packing') || t.includes('warehouse') || t.includes('godown') || t.includes('ಹಮಾಲಿ') || t.includes('ಲೋಡ್') || t.includes('ಪ್ಯಾಕಿಂಗ್') || t.includes('ಗೋದಾಮು') || t.includes('लोडर') || t.includes('हमाली') || t.includes('पैकिंग')) {
    skill = 'Loader';
  } else if (t.includes('mechanic') || t.includes('garage') || t.includes('puncture') || t.includes('ಮೆಕ್ಯಾನಿಕ್') || t.includes('ಗ್ಯಾರೇಜ್') || t.includes('मैकेनिक')) {
    skill = 'Mechanic';
  } else if (t.includes('shop') || t.includes('hardware') || t.includes('ಅಂಗಡಿ') || t.includes('दुकान')) {
    skill = 'Shop';
  } else if (t.includes('helper') || t.includes('ಹೆಲ್ಪರ್') || t.includes('ಸಹಾಯಕ') || t.includes('हेल्पर')) {
    skill = 'Helper';
  }

  const normalizedNums = transcript
    .replace(/[೦-೯]/g, (d) => String(d.charCodeAt(0) - 0x0ce6))
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966))
    .replace(/(\d),(?=\d)/g, '$1')
    .replace(/\b(\d+(?:\.\d+)?)\s*k\b/gi, (_, num) => String(Math.round(Number(num) * 1000)));
  const withoutPhones = normalizedNums.replace(/(?:\+?91[\s-]?)?[6-9]\d{9}\b/g, ' ');
  const wageMatch = withoutPhones.match(/\b([3-9]\d{2}|[1-4]\d{3})\b/);
  const minWage = wageMatch ? Number(wageMatch[1]) : undefined;

  const countMatch = normalizedNums.match(/\b([1-9]|1\d)\s*(workers?|helpers?|people|men|boys|ಹುಡುಗರು|ಜನ|लोग|लड़के)\b/i);
  const headcount = countMatch ? Number(countMatch[1]) : 1;

  const isPostingJob =
    currentRole === 'employer' ||
    t.includes('hire') ||
    t.includes('post') ||
    t.includes('ಕೆಲಸಗಾರರು ಬೇಕು') ||
    t.includes('ಹುಡುಗರು ಬೇಕು') ||
    t.includes('ಕೊಡುತ್ತೇನೆ') ||
    t.includes('लड़के चाहिए') ||
    t.includes('कामगार चाहिए');

  if (isPostingJob && (skill || minWage || t.length > 8)) {
    const jobTitle = skill ? `${skill} Helper` : transcript.slice(0, 48);
    const jobArea = area || 'Majestic, Bengaluru';
    const wage = minWage || 700;
    const reply =
      lang === 'kn'
        ? `${jobArea} ನಲ್ಲಿ ದಿನಕ್ಕೆ ₹${wage} ಸಂಬಳದ "${jobTitle}" ಕೆಲಸವನ್ನು ಪ್ರಕಟಿಸಲಾಗಿದೆ.`
        : lang === 'hi'
        ? `${jobArea} में ₹${wage}/दिन के लिए "${jobTitle}" काम पोस्ट कर दिया गया है।`
        : `Posted "${jobTitle}" in ${jobArea} at ₹${wage}/day.`;

    return {
      intent: 'createJob',
      skill: jobTitle,
      area: jobArea,
      minWage: wage,
      headcount,
      reply,
    };
  }

  const areaPhraseKn = area ? `${area} ಹತ್ತಿರ` : 'ನಿಮ್ಮ ಹತ್ತಿರ';
  const areaPhraseHi = area ? `${area} के पास` : 'आपके पास';
  const areaPhraseEn = area ? `near ${area}` : 'nearby';

  const reply =
    lang === 'kn'
      ? `${areaPhraseKn}${skill ? ` ${skill}` : ''} ಕೆಲಸಗಳನ್ನು ತೋರಿಸಲಾಗುತ್ತಿದೆ.`
      : lang === 'hi'
      ? `${areaPhraseHi}${skill ? ` ${skill}` : ''} काम दिखाए जा रहे हैं।`
      : `Showing matching${skill ? ` ${skill}` : ''} jobs ${areaPhraseEn}.`;

  return {
    intent: 'filterJobs',
    skill,
    area,
    minWage,
    reply,
  };
}

export interface OneShotOnboardingParsed {
  role: 'worker' | 'employer';
  name: string;
  phone: string;
  area: string;
  tradeOrBusiness: string;
}

const ONBOARDING_TRADE_KEYWORDS: Array<{ label: string; employerLabel?: string; patterns: string[] }> = [
  { label: 'Electrician', employerLabel: 'Electrical Works', patterns: ['electrician', 'electrical', 'wiring', 'wireman', 'ಎಲೆಕ್ಟ್ರಿಷಿಯನ್', 'ಎಲೆಕ್ಟ್ರಿಕಲ್', 'ವೈರಿಂಗ್', 'इलेक्ट्रीशियन', 'बिजली'] },
  { label: 'Plumber', employerLabel: 'Plumbing Services', patterns: ['plumber', 'plumbing', 'pipe', 'sanitary', 'ಪ್ಲಂಬರ್', 'ಪೈಪ್', 'ನಲ್ಲಿ', 'प्लंबर', 'नल'] },
  { label: 'Delivery Rider / Driver', employerLabel: 'Logistics & Delivery', patterns: ['driver', 'delivery', 'rider', 'courier', 'tempo', 'ಡೆಲಿವರಿ', 'ಡ್ರೈವರ್', 'ಚಾಲಕ', 'ड्राइवर', 'डिलीवरी'] },
  { label: 'House Painter', employerLabel: 'Painting & Interiors', patterns: ['painter', 'painting', 'putty', 'ಪೇಂಟರ್', 'ಪೇಂಟಿಂಗ್', 'ಬಣ್ಣ', 'पेंटर', 'पुट्टी'] },
  { label: 'Carpenter', employerLabel: 'Wood Works', patterns: ['carpenter', 'carpentry', 'wood', 'furniture', 'ಬಡಗಿ', 'ಕಾರ್ಪೆಂಟರ್', 'ಮರ', 'बढ़ई', 'फर्नीचर'] },
  { label: 'Security Guard', employerLabel: 'Security Agency', patterns: ['security', 'guard', 'watchman', 'ಸೆಕ್ಯುರಿಟಿ', 'ಗಾರ್ಡ್', 'ಕಾವಲು', 'सिक्योरिटी', 'गार्ड'] },
  { label: 'Kitchen Cook / Catering', employerLabel: 'Hotel & Catering', patterns: ['cook', 'catering', 'kitchen', 'hotel', 'tiffin', 'ಅಡುಗೆ', 'ಕ್ಯಾಟರಿಂಗ್', 'ಹೋಟೆಲ್', 'रसोइया', 'कुक', 'कैटरिंग'] },
  { label: 'Arc Welder', employerLabel: 'Fabrication Works', patterns: ['welder', 'welding', 'grill', 'fabricat', 'ವೆಲ್ಡರ್', 'ಗ್ರಿಲ್', 'वेल्डर'] },
  { label: 'Mason / Construction Helper', employerLabel: 'Construction Site', patterns: ['mason', 'goundi', 'construction', 'brick', 'cement', 'ಗೌಂಡಿ', 'ಮೇಸನ್', 'ಕಟ್ಟಡ', 'मेसन', 'राजमिस्त्री'] },
  { label: 'Two-Wheeler Mechanic', employerLabel: 'Auto Garage', patterns: ['mechanic', 'garage', 'puncture', 'bike repair', 'ಮೆಕ್ಯಾನಿಕ್', 'ಗ್ಯಾರೇಜ್', 'ಪಂಕ್ಚರ್', 'मैकेनिक', 'गैरेज'] },
  { label: 'Warehouse Loader / Packing', employerLabel: 'Warehouse & Trading', patterns: ['loader', 'loading', 'hamali', 'packing', 'warehouse', 'godown', 'ಹಮಾಲಿ', 'ಲೋಡ್', 'ಪ್ಯಾಕಿಂಗ್', 'ಗೋದಾಮು', 'लोडर', 'हमाली', 'पैकिंग'] },
  { label: 'Hardware / Shop Helper', employerLabel: 'Hardware & Retail Shop', patterns: ['hardware', 'retail', 'shop', 'store', 'ಹಾರ್ಡ್‌ವೇರ್', 'ಅಂಗಡಿ', 'दुकान', 'हार्डवेयर'] },
  { label: 'Daily Shift Helper', employerLabel: 'Local Business', patterns: ['helper', 'ಹೆಲ್ಪರ್', 'ಸಹಾಯಕ', 'हेल्पर'] },
];

export function parseOneShotVoiceOnboarding(
  transcript: string
): OneShotOnboardingParsed {
  const clean = transcript.trim();
  const lower = clean.toLowerCase();

  // 1. Role detection
  const isEmployer =
    lower.includes('employ') ||
    lower.includes('hire') ||
    lower.includes('hiring') ||
    lower.includes('need worker') ||
    lower.includes('need staff') ||
    lower.includes('looking for worker') ||
    lower.includes('looking for staff') ||
    lower.includes('owner') ||
    lower.includes('business') ||
    lower.includes('ಕೆಲಸಗಾರರು ಬೇಕು') ||
    lower.includes('ಹುಡುಗರು ಬೇಕು') ||
    lower.includes('ನೇಮಿಸ') ||
    lower.includes('ಮಾಲೀಕ') ||
    lower.includes('कामगार चाहिए') ||
    lower.includes('लड़के चाहिए') ||
    lower.includes('मालिक');

  const role: 'worker' | 'employer' = isEmployer ? 'employer' : 'worker';

  // 2. Phone extraction (supports spoken digit words + Kannada/Devanagari/ASCII numerals)
  const unicodeNums = clean
    .replace(/[೦-೯]/g, (d) => String(d.charCodeAt(0) - 0x0ce6))
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966));

  const digitWordMap: Record<string, string> = {
    zero: '0', oh: '0', ಸೊನ್ನೆ: '0', शून्य: '0',
    one: '1', ಒಂದು: '1', एक: '1',
    two: '2', ಎರಡು: '2', दो: '2',
    three: '3', ಮೂರು: '3', तीन: '3',
    four: '4', ನಾಲ್ಕು: '4', चार: '4',
    five: '5', ಐದು: '5', पांच: '5', पाँच: '5',
    six: '6', ಆರು: '6', छह: '6',
    seven: '7', ಏಳು: '7', सात: '7',
    eight: '8', ಎಂಟು: '8', आठ: '8',
    nine: '9', ಒಂಬತ್ತು: '9', नौ: '9',
  };

  const collapsedDigitsStream = unicodeNums
    .replace(/(\d)\s+(?=\d)/g, '$1')
    .split(/\s+/)
    .map((tok) => digitWordMap[tok.toLowerCase()] ?? tok)
    .join(' ');

  const allDigitsOnly = collapsedDigitsStream.replace(/[^\d]/g, '');
  const indianMobileMatch = allDigitsOnly.match(/([6-9]\d{9})/);
  const phone = indianMobileMatch
    ? indianMobileMatch[1]
    : allDigitsOnly.length >= 10
    ? allDigitsOnly.slice(-10)
    : allDigitsOnly;

  // 3. Area extraction
  const area = detectVoiceArea(lower) || '';

  // 4. Trade / Business extraction
  let tradeOrBusiness = '';
  for (const item of ONBOARDING_TRADE_KEYWORDS) {
    if (item.patterns.some((p) => lower.includes(p))) {
      tradeOrBusiness = role === 'employer' && item.employerLabel ? item.employerLabel : item.label;
      break;
    }
  }

  // 5. Name extraction
  const textWithoutPhone = unicodeNums
    .replace(/\+?\d[\d\s-]{6,}\d/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const stopPattern =
    /(?:,|\.|;|\band\b|\bmy\b|\bphone\b|\bmobile\b|\bnumber\b|\bi\s+am\b|\bi'm\b|\blooking\b|\bneed\b|\bwant\b|\bwork\b|\bworker\b|\bemployer\b|\bhire\b|\bhiring\b|\bfrom\b|\bin\b|\bnear\b|\bat\b|ನನ್ನ|ನಂಬರ್|ಮೊಬೈಲ್|ಸಂಖ್ಯೆ|ಕೆಲಸ|ಏರಿಯಾ|मेरा|नंबर|मोबाइल|काम|इलाका)/i;

  let name = '';
  const introPatterns = [
    /(?:my\s+name\s+is|name\s+is|i\s+am|i'm|this\s+is)\s+([^,.]+)/i,
    /(?:ನನ್ನ\s+ಹೆಸರು|ಹೆಸರು|ನಾನು)\s+([^,.]+)/i,
    /(?:मेरा\s+नाम|नाम|मैं)\s+([^,.]+)/i,
  ];

  for (const re of introPatterns) {
    const m = textWithoutPhone.match(re);
    if (m && m[1]) {
      const candidate = m[1].split(stopPattern)[0].trim();
      const cleanedCandidate = candidate
        .replace(/^(?:is|ಹೆಸರು|नाम)\s+/i, '')
        .replace(/\s+(?:ಅಂತ|ಎಂದು|है|हूँ|हूं)$/i, '')
        .trim();
      if (cleanedCandidate.length >= 2 && cleanedCandidate.length <= 42) {
        name = cleanedCandidate;
        break;
      }
    }
  }

  if (!name) {
    // Fallback: take leading clean words before phone/keywords
    const strippedGreeting = textWithoutPhone
      .replace(/^(?:hello|hi|hey|namaskara|namaste|ನಮಸ್ಕಾರ|नमस्ते)[,\s]*/i, '')
      .split(stopPattern)[0]
      .trim();
    const words = strippedGreeting.split(/\s+/).filter(Boolean);
    if (words.length >= 1 && words.length <= 4) {
      const joined = words.join(' ').replace(/[.。,]+$/g, '').trim();
      if (joined.length >= 2 && !ONBOARDING_TRADE_KEYWORDS.some((k) => k.patterns.includes(joined.toLowerCase()))) {
        name = joined;
      }
    }
  }

  return {
    role,
    name,
    phone,
    area: area || 'Majestic',
    tradeOrBusiness:
      tradeOrBusiness || (role === 'employer' ? 'Local Business' : 'Daily Shift Worker'),
  };
}
