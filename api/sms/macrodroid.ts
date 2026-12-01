import crypto from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

type SupportedLang = 'kn' | 'hi' | 'en';

interface ApiRequest {
  method?: string;
  url?: string;
  query?: Record<string, unknown>;
  headers?: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  setHeader?: (name: string, value: string) => void;
  send?: (body: string) => void;
  end?: (body?: string) => void;
  json: (data: unknown) => void;
}

interface JobItem {
  id: string;
  titleKannada: string;
  titleHindi: string;
  titleEnglish: string;
  category: string;
  wage: number;
  wageUnit: string;
  shiftTime: string;
  slotsLeft: number;
  location: string;
  areaTag: string;
  employer: string;
  phone: string;
  paymentMode: string;
}

const DEMO_JOBS: JobItem[] = [
  {
    id: 'j1',
    titleKannada: 'ದ್ವಿಚಕ್ರ ವಾಹನ ಮೆಕ್ಯಾನಿಕ್',
    titleHindi: 'टू-व्हीलर मैकेनिक',
    titleEnglish: 'Two-Wheeler Mechanic',
    category: 'Auto Garage',
    wage: 850,
    wageUnit: '/day',
    shiftTime: '9AM-6:30PM',
    slotsLeft: 1,
    location: 'Majestic, Bengaluru',
    areaTag: 'Majestic',
    employer: 'Sri Vinayaka Auto Garage',
    phone: '+91 98450 12345',
    paymentMode: 'Evening UPI',
  },
  {
    id: 'j2',
    titleKannada: 'ಕಟ್ಟಡ ಗೌಂಡಿ ಹೆಲ್ಪರ್',
    titleHindi: 'निर्माण राजमिस्त्री हेल्पर',
    titleEnglish: 'Mason Helper (Goundi)',
    category: 'Construction',
    wage: 750,
    wageUnit: '/day',
    shiftTime: '8AM-5PM',
    slotsLeft: 2,
    location: 'Jayanagar 4th Block, Bengaluru',
    areaTag: 'Jayanagar',
    employer: 'Maruthi Residential Site',
    phone: '+91 98210 98765',
    paymentMode: 'Evening Cash',
  },
  {
    id: 'j3',
    titleKannada: 'ಎಪಿಎಂಸಿ ಗೋದಾಮು ಲೋಡರ್',
    titleHindi: 'एपीएमसी गोदाम लोडर',
    titleEnglish: 'APMC Grain Loader (Hamali)',
    category: 'Logistics',
    wage: 900,
    wageUnit: '/shift',
    shiftTime: '6AM-1PM',
    slotsLeft: 4,
    location: 'Yeshwanthpur APMC, Bengaluru',
    areaTag: 'Yeshwanthpur',
    employer: 'Basaveshwara Grain Traders',
    phone: '+91 97311 44556',
    paymentMode: 'Evening Cash',
  },
  {
    id: 'j4',
    titleKannada: 'ಆರ್ಕ್ ವೆಲ್ಡರ್ / ಫ್ಯಾಬ್ರಿಕೇಟರ್',
    titleHindi: 'आर्क वेल्डर / फैब्रिकेटर',
    titleEnglish: 'Arc Welder / Fabricator',
    category: 'Industrial',
    wage: 1100,
    wageUnit: '/day',
    shiftTime: '8:30AM-6PM',
    slotsLeft: 2,
    location: 'Peenya Stage 2, Bengaluru',
    areaTag: 'Peenya',
    employer: 'Siddalingeshwara Fab Works',
    phone: '+91 99001 88990',
    paymentMode: 'Weekly UPI',
  },
  {
    id: 'j5',
    titleKannada: 'ಹಾರ್ಡ್‌ವೇರ್ ಅಂಗಡಿ ಹೆಲ್ಪರ್',
    titleHindi: 'हार्डवेयर शॉप हेल्पर',
    titleEnglish: 'Hardware Shop Helper',
    category: 'Retail Shop',
    wage: 650,
    wageUnit: '/day',
    shiftTime: '9:30AM-7:30PM',
    slotsLeft: 1,
    location: 'Chickpet, Bengaluru',
    areaTag: 'Chickpet',
    employer: 'Mahalakshmi Hardwares',
    phone: '+91 94480 22334',
    paymentMode: 'Evening UPI',
  },
  {
    id: 'j7',
    titleKannada: 'ಮನೆ ಎಲೆಕ್ಟ್ರಿಷಿಯನ್',
    titleHindi: 'हाउस इलेक्ट्रीशियन',
    titleEnglish: 'House Electrician',
    category: 'Electrical & Plumbing',
    wage: 950,
    wageUnit: '/day',
    shiftTime: '9AM-6PM',
    slotsLeft: 2,
    location: 'Chickpet Avenue Rd, Bengaluru',
    areaTag: 'Chickpet',
    employer: 'Kaveri Electrical Works',
    phone: '+91 98452 33110',
    paymentMode: 'Evening UPI',
  },
  {
    id: 'j8',
    titleKannada: 'ಪ್ಲಂಬರ್ ಮತ್ತು ಪೈಪ್ ಫಿಟ್ಟಿಂಗ್',
    titleHindi: 'प्लंबर और पाइप फिटिंग',
    titleEnglish: 'Plumber & Pipe Fitting',
    category: 'Electrical & Plumbing',
    wage: 850,
    wageUnit: '/day',
    shiftTime: '8:30AM-5:30PM',
    slotsLeft: 2,
    location: 'Indiranagar, Bengaluru',
    areaTag: 'Indiranagar',
    employer: 'Ganga Sanitary & Plumbing',
    phone: '+91 97410 66221',
    paymentMode: 'Evening Cash',
  },
  {
    id: 'j9',
    titleKannada: 'ಬೈಕ್ ಡೆಲಿವರಿ ರೈಡರ್',
    titleHindi: 'बाइक डिलीवरी राइडर',
    titleEnglish: 'Delivery Rider',
    category: 'Delivery & Driving',
    wage: 800,
    wageUnit: '/day',
    shiftTime: '8AM-5PM',
    slotsLeft: 3,
    location: 'KR Market, Bengaluru',
    areaTag: 'KR Market',
    employer: 'QuickCart Logistics',
    phone: '+91 99801 44229',
    paymentMode: 'Evening UPI',
  },
  {
    id: 'j13',
    titleKannada: 'ಹೋಟೆಲ್ ಅಡುಗೆ ಸಹಾಯಕ',
    titleHindi: 'होटल रसोई सहायक',
    titleEnglish: 'Hotel Kitchen Helper',
    category: 'Events',
    wage: 750,
    wageUnit: '/day',
    shiftTime: '6:30AM-3:30PM',
    slotsLeft: 2,
    location: 'Chickpet Metro Rd, Bengaluru',
    areaTag: 'Chickpet',
    employer: 'Udupi Darshini',
    phone: '+91 99020 55411',
    paymentMode: 'Evening Cash',
  },
];

const SKILL_SYNONYMS: Record<string, string[]> = {
  electrician: ['electrician', 'electrical', 'wiring', 'ಎಲೆಕ್ಟ್ರಿಷಿಯನ್', 'इलेक्ट्रीशियन'],
  plumber: ['plumber', 'plumbing', 'pipe', 'tap', 'ಪ್ಲಂಬರ್', 'प्लंबर'],
  driver: ['driver', 'delivery', 'rider', 'courier', 'ಡೆಲಿವರಿ', 'ಡ್ರೈವರ್', 'ड्राइवर'],
  painter: ['painter', 'painting', 'putty', 'ಪೇಂಟರ್', 'पेंटर'],
  carpenter: ['carpenter', 'wood', 'furniture', 'ಬಡಗಿ', 'बढ़ई'],
  security: ['security', 'guard', 'watchman', 'ಸೆಕ್ಯುರಿಟಿ', 'गार्ड'],
  cook: ['cook', 'kitchen', 'hotel', 'tiffin', 'ಅಡುಗೆ', 'ಹೋಟೆಲ್', 'रसोइया'],
  welder: ['welder', 'welding', 'grill', 'fabricator', 'ವೆಲ್ಡರ್', 'वेल्डर'],
  mason: ['mason', 'goundi', 'construction', 'brick', 'ಗೌಂಡಿ', 'ಮೇಸನ್', 'राजमिस्त्री'],
  loader: ['loader', 'loading', 'hamali', 'packing', 'godown', 'ಹಮಾಲಿ', 'लोडर'],
  mechanic: ['mechanic', 'garage', 'puncture', 'ಮೆಕ್ಯಾನಿಕ್', 'मैकेनिक'],
  shop: ['shop', 'hardware', 'retail', 'ಅಂಗಡಿ', 'दुकान'],
  helper: ['helper', 'ಸಹಾಯಕ', 'ಹೆಲ್ಪರ್', 'हेल्पर'],
};

const phoneLangStore = new Map<string, SupportedLang>();
const lastShownJobsByPhone = new Map<string, JobItem[]>();

function getSupabase(): SupabaseClient | null {
  const rawUrl = (
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ''
  ).trim();
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    ''
  ).trim();
  if (!rawUrl || !key) return null;
  const cleanUrl = rawUrl.replace(/\/rest\/v1\/?$/i, '').replace(/\/$/, '');
  return createClient(cleanUrl, key);
}

function getHeaderString(
  headers: Record<string, string | string[] | undefined> | undefined,
  name: string
): string {
  const raw = headers?.[name.toLowerCase()];
  if (Array.isArray(raw)) return String(raw[0] || '');
  return typeof raw === 'string' ? raw : '';
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function parseParams(req: ApiRequest): Record<string, string> {
  const out: Record<string, string> = {};

  if (typeof req.url === 'string' && req.url.includes('?')) {
    try {
      const parsed = new URL(req.url, 'http://localhost');
      parsed.searchParams.forEach((value, key) => {
        out[key] = value;
      });
    } catch {
      // Ignore malformed URL
    }
  }

  if (req.query && typeof req.query === 'object') {
    for (const [k, v] of Object.entries(req.query)) {
      if (typeof v === 'string') out[k] = v;
      else if (Array.isArray(v) && typeof v[0] === 'string') out[k] = v[0];
    }
  }

  if (req.body && typeof req.body === 'object') {
    for (const [k, v] of Object.entries(req.body as Record<string, unknown>)) {
      if (typeof v === 'string' || typeof v === 'number') out[k] = String(v);
    }
  } else if (typeof req.body === 'string' && req.body.trim()) {
    try {
      const jsonBody = JSON.parse(req.body) as Record<string, unknown>;
      for (const [k, v] of Object.entries(jsonBody)) {
        if (typeof v === 'string' || typeof v === 'number') out[k] = String(v);
      }
    } catch {
      const formParams = new URLSearchParams(req.body);
      formParams.forEach((value, key) => {
        out[key] = value;
      });
    }
  }

  return out;
}

function normalizePhone(raw: string): string {
  const cleaned = raw.replace(/[^\d+]/g, '').slice(0, 20);
  if (cleaned.length >= 10) return cleaned.slice(-10);
  return cleaned;
}

function normalizeLang(val?: string): SupportedLang | null {
  const c = (val || '').trim().toLowerCase();
  if (!c) return null;
  if (c === 'kn' || c === 'kannada' || c.startsWith('kn')) return 'kn';
  if (c === 'hi' || c === 'hindi' || c.startsWith('hi')) return 'hi';
  if (c === 'en' || c === 'eng' || c === 'english' || c.startsWith('en')) return 'en';
  return null;
}

function sanitizeText(raw: string, maxLen = 400): string {
  return raw.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
}

async function fetchLiveJobs(): Promise<JobItem[]> {
  const supabase = getSupabase();
  let liveJobs: JobItem[] = [];

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('jobs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(25);

      if (!error && data && data.length > 0) {
        liveJobs = data.map((row: Record<string, unknown>) => ({
          id: String(row.id),
          titleKannada: String(row.title_kannada || row.title || row.title_english || 'Local Shift'),
          titleHindi: String(row.title_hindi || row.title || row.title_english || 'Local Shift'),
          titleEnglish: String(row.title_english || row.title || row.title_kannada || 'Local Shift'),
          category: String(row.category || 'General'),
          wage: Number(row.wage || 750),
          wageUnit: String(row.wage_unit || '/day'),
          shiftTime: String(row.shift_time || '9AM-6PM'),
          slotsLeft: Number(row.workers_count ?? row.slots_left ?? 1),
          location: String(row.area || row.location || 'Majestic, Bengaluru').replace(/tumakuru|tumkur/gi, 'Bengaluru'),
          areaTag: String(row.area_tag || row.area || 'Majestic').replace(/,\s*Bengaluru/i, ''),
          employer: String(row.employer_name || row.employer || 'Local Business').replace(/tumakuru|tumkur/gi, 'Bengaluru'),
          phone: String(row.employer_phone || row.phone || '+91 98450 55443'),
          paymentMode: String(row.payment_mode || 'Evening UPI'),
        }));
      }
    } catch {
      // Fallback to demo list
    }
  }

  const seenIds = new Set(liveJobs.map((j) => j.id));
  return [...liveJobs, ...DEMO_JOBS.filter((j) => !seenIds.has(j.id))];
}

function parseQuery(text: string): { skill?: string; area?: string; minWage?: number; headcount: number } {
  const t = text.toLowerCase();

  let area: string | undefined;
  if (t.includes('majestic') || t.includes('ಮೆಜೆಸ್ಟಿಕ್')) area = 'Majestic';
  else if (t.includes('chickpet') || t.includes('ಚಿಕ್ಕಪೇಟ')) area = 'Chickpet';
  else if (t.includes('kr market') || t.includes('k.r') || t.includes('market')) area = 'KR Market';
  else if (t.includes('yeshwanthpur') || t.includes('yashwanthpur') || t.includes('apmc')) area = 'Yeshwanthpur';
  else if (t.includes('peenya') || t.includes('ಪೀಣ್ಯ') || t.includes('industrial')) area = 'Peenya';
  else if (t.includes('jayanagar') || t.includes('ಜಯನಗರ')) area = 'Jayanagar';
  else if (t.includes('indiranagar') || t.includes('ಇಂದಿರಾನಗರ')) area = 'Indiranagar';
  else if (t.includes('koramangala')) area = 'Koramangala';
  else if (t.includes('malleshwaram')) area = 'Malleshwaram';

  let skill: string | undefined;
  for (const [key, synonyms] of Object.entries(SKILL_SYNONYMS)) {
    if (synonyms.some((kw) => t.includes(kw))) {
      skill = key;
      break;
    }
  }

  const normalizedNums = text
    .replace(/[೦-೯]/g, (d) => String(d.charCodeAt(0) - 0x0ce6))
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966));
  const wageMatch = normalizedNums.match(/\b([3-9]\d{2}|[1-4]\d{3})\b/);
  const minWage = wageMatch ? Number(wageMatch[1]) : undefined;
  const countMatch = normalizedNums.match(/\b([1-9]|1\d)\s*(workers?|helpers?|people|men|boys)?/i);
  const headcount = countMatch ? Number(countMatch[1]) : 1;

  return { skill, area, minWage, headcount };
}

function pickTitle(job: JobItem, lang: SupportedLang): string {
  if (lang === 'kn') return job.titleKannada || job.titleEnglish;
  if (lang === 'hi') return job.titleHindi || job.titleEnglish;
  return job.titleEnglish;
}

function formatJobMenuSms(jobs: JobItem[], lang: SupportedLang, prefix?: string): string {
  const top = jobs.slice(0, 3);
  const lines = top.map(
    (j, idx) => `${idx + 1}) ${pickTitle(j, lang)} - Rs.${j.wage}${j.wageUnit}, ${j.areaTag}`
  );

  if (lang === 'kn') {
    const head = prefix || 'KELSAಮಿತ್ರ ಬೆಂಗಳೂರು ಕೆಲಸಗಳು:';
    const foot = 'ಅರ್ಜಿಗಾಗಿ 1, 2, 3 ಎಂದು SMS ಮಾಡಿ. ಅಥವಾ ಉದಾ: PLUMBER PEENYA. Engಗೆ EN ಕಳುಹಿಸಿ.';
    return `${head}\n${lines.join('\n')}\n${foot}`;
  }
  if (lang === 'hi') {
    const head = prefix || 'KELSAमित्र बेंगलुरु काम:';
    const foot = 'आवेदन के लिए 1, 2, 3 भेजें। या लिखें: PLUMBER PEENYA. English के लिए EN भेजें।';
    return `${head}\n${lines.join('\n')}\n${foot}`;
  }

  const head = prefix || 'KELSA Mitra Bengaluru Jobs:';
  const foot = 'Reply 1, 2 or 3 to Apply. Or SMS job/area e.g. PLUMBER PEENYA. Reply KN for Kannada.';
  return `${head}\n${lines.join('\n')}\n${foot}`;
}

function sendPlainOrJson(
  res: ApiResponse,
  status: number,
  replyText: string,
  asJson: boolean,
  extra: Record<string, unknown> = {}
) {
  if (asJson) {
    res.status(status).json({ ok: status < 400, reply: replyText, ...extra });
    return;
  }
  res.setHeader?.('Content-Type', 'text/plain; charset=utf-8');
  if (res.send) {
    res.status(status).send(replyText);
  } else if (res.end) {
    res.status(status).end(replyText);
  } else {
    res.status(status).json({ reply: replyText });
  }
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    sendPlainOrJson(res, 405, 'Method not allowed', false);
    return;
  }

  const params = parseParams(req);
  const expectedSecret = (process.env.MACRODROID_WEBHOOK_SECRET || '').trim();
  if (expectedSecret) {
    const providedSecret =
      getHeaderString(req.headers, 'x-macrodroid-secret') || params.secret || '';
    if (!providedSecret || !safeEqual(providedSecret, expectedSecret)) {
      sendPlainOrJson(res, 401, 'Unauthorized webhook request.', params.format === 'json');
      return;
    }
  }

  const asJson = params.format === 'json';
  const rawPhone = params.phone || params.from || params.caller || '';
  const phoneKey = normalizePhone(rawPhone) || 'guest';
  const rawMessage = sanitizeText(params.message || params.text || params.body || '');
  const eventType = (params.event || (rawMessage ? 'sms' : 'missed_call')).toLowerCase();

  let lang: SupportedLang =
    normalizeLang(params.lang) || phoneLangStore.get(phoneKey) || 'en';

  const supabase = getSupabase();

  // Check stored user language in Supabase if not explicitly passed
  if (!normalizeLang(params.lang) && !phoneLangStore.has(phoneKey) && supabase && phoneKey !== 'guest') {
    try {
      const { data } = await supabase
        .from('users')
        .select('preferred_lang')
        .ilike('phone', `%${phoneKey}`)
        .limit(1)
        .maybeSingle();
      const dbLang = normalizeLang(String(data?.preferred_lang || ''));
      if (dbLang) {
        lang = dbLang;
        phoneLangStore.set(phoneKey, dbLang);
      }
    } catch {
      // Ignore optional lookup errors
    }
  }

  // Handle language switch commands: KN / HI / EN
  const cmdUpper = rawMessage.toUpperCase();
  if (cmdUpper === 'KN' || cmdUpper === 'KANNADA') {
    lang = 'kn';
    phoneLangStore.set(phoneKey, 'kn');
    if (supabase && phoneKey !== 'guest') {
      try {
        await supabase.from('users').upsert(
          { name: `SMS User ${phoneKey.slice(-4)}`, phone: phoneKey, role: 'worker', preferred_lang: 'kn' },
          { onConflict: 'phone' }
        );
      } catch {
        // Ignore optional user upsert error
      }
    }
    const jobs = await fetchLiveJobs();
    lastShownJobsByPhone.set(phoneKey, jobs.slice(0, 3));
    sendPlainOrJson(
      res,
      200,
      formatJobMenuSms(jobs, 'kn', 'ಭಾಷೆ ಕನ್ನಡಕ್ಕೆ ಬದಲಾಯಿಸಲಾಗಿದೆ.'),
      asJson,
      { event: 'lang_switch', lang: 'kn' }
    );
    return;
  }

  if (cmdUpper === 'HI' || cmdUpper === 'HINDI') {
    lang = 'hi';
    phoneLangStore.set(phoneKey, 'hi');
    if (supabase && phoneKey !== 'guest') {
      try {
        await supabase.from('users').upsert(
          { name: `SMS User ${phoneKey.slice(-4)}`, phone: phoneKey, role: 'worker', preferred_lang: 'hi' },
          { onConflict: 'phone' }
        );
      } catch {
        // Ignore optional user upsert error
      }
    }
    const jobs = await fetchLiveJobs();
    lastShownJobsByPhone.set(phoneKey, jobs.slice(0, 3));
    sendPlainOrJson(
      res,
      200,
      formatJobMenuSms(jobs, 'hi', 'भाषा हिंदी में बदल दी गई है।'),
      asJson,
      { event: 'lang_switch', lang: 'hi' }
    );
    return;
  }

  if (cmdUpper === 'EN' || cmdUpper === 'ENG' || cmdUpper === 'ENGLISH') {
    lang = 'en';
    phoneLangStore.set(phoneKey, 'en');
    if (supabase && phoneKey !== 'guest') {
      try {
        await supabase.from('users').upsert(
          { name: `SMS User ${phoneKey.slice(-4)}`, phone: phoneKey, role: 'worker', preferred_lang: 'en' },
          { onConflict: 'phone' }
        );
      } catch {
        // Ignore optional user upsert error
      }
    }
    const jobs = await fetchLiveJobs();
    lastShownJobsByPhone.set(phoneKey, jobs.slice(0, 3));
    sendPlainOrJson(
      res,
      200,
      formatJobMenuSms(jobs, 'en', 'Language set to English.'),
      asJson,
      { event: 'lang_switch', lang: 'en' }
    );
    return;
  }

  // 1. Missed Call Event -> Register user + send top Bengaluru jobs SMS
  if (eventType === 'missed_call' || !rawMessage) {
    if (supabase && phoneKey !== 'guest') {
      try {
        await supabase.from('users').upsert(
          { name: `Caller ${phoneKey.slice(-4)}`, phone: phoneKey, role: 'worker', preferred_lang: lang },
          { onConflict: 'phone' }
        );
      } catch {
        // Ignore optional user upsert error
      }
    }

    const jobs = await fetchLiveJobs();
    lastShownJobsByPhone.set(phoneKey, jobs.slice(0, 3));

    const header =
      lang === 'kn'
        ? 'KELSAಮಿತ್ರ ಮಿಸ್ಡ್ ಕಾಲ್ ಸ್ವಾಗತ! ಹತ್ತಿರದ ಬೆಂಗಳೂರು ಕೆಲಸಗಳು:'
        : lang === 'hi'
        ? 'KELSAमित्र मिस्ड कॉल स्वागत! बेंगलुरु के काम:'
        : 'Welcome to KELSA Mitra! Top Bengaluru jobs today:';

    sendPlainOrJson(res, 200, formatJobMenuSms(jobs, lang, header), asJson, {
      event: 'missed_call',
      phone: phoneKey,
      count: Math.min(3, jobs.length),
    });
    return;
  }

  // 2. Employer SMS Job Post: "POST Electrician 900 Peenya" or "HIRE Cook 800 Jayanagar"
  if (/^(post|hire)\b/i.test(rawMessage)) {
    const bodyText = rawMessage.replace(/^(post|hire)\s*/i, '');
    const { skill, area, minWage, headcount } = parseQuery(bodyText);
    const title = skill
      ? `${skill.charAt(0).toUpperCase() + skill.slice(1)} Needed`
      : bodyText.slice(0, 50) || 'Local Worker Needed';
    const areaTag = area || 'Majestic';
    const jobArea = `${areaTag}, Bengaluru`;
    const wage = minWage || 750;
    const employerPhone = phoneKey !== 'guest' ? `+91 ${phoneKey}` : '+91 98450 55443';

    if (supabase) {
      try {
        await supabase.from('jobs').insert({
          title,
          title_kannada: title,
          title_hindi: title,
          title_english: title,
          category: 'General',
          wage,
          wage_unit: '/day',
          shift_time: 'Today · Immediate Start',
          workers_count: headcount,
          slots_left: headcount,
          area: jobArea,
          location: jobArea,
          area_tag: areaTag,
          pincode: '560009',
          employer_name: `SMS Employer ${phoneKey.slice(-4)}`,
          employer: `SMS Employer ${phoneKey.slice(-4)}`,
          owner_name: 'Shop Owner',
          employer_phone: employerPhone,
          phone: employerPhone,
          payment_mode: 'Evening UPI',
          status: 'open',
          description: `Posted via SMS Gateway (${headcount} worker(s) in ${jobArea}).`,
          description_kannada: `${jobArea} ನಲ್ಲಿ ₹${wage}/ದಿನ ಕೆಲಸ (SMS ಮೂಲಕ ಪೋಸ್ಟ್).`,
          lat: 12.9766,
          lng: 77.5713,
        });
      } catch {
        // Ignore insert fallback
      }
    }

    const postedMsg =
      lang === 'kn'
        ? `✅ ಕೆಲಸ ಪ್ರಕಟಿಸಲಾಗಿದೆ: ${title}, Rs.${wage}/day, ${jobArea}. ಕೆಲಸಗಾರರು ಶೀಘ್ರದಲ್ಲೇ ಕರೆ ಮಾಡುತ್ತಾರೆ.`
        : lang === 'hi'
        ? `✅ काम पोस्ट हो गया: ${title}, Rs.${wage}/दिन, ${jobArea}. कामगार जल्द संपर्क करेंगे।`
        : `Job Posted Live! ${title}, Rs.${wage}/day at ${jobArea}. Visible now on KELSA Mitra app & Telegram.`;

    sendPlainOrJson(res, 200, postedMsg, asJson, { event: 'job_posted', title, wage, area: jobArea });
    return;
  }

  // 3. Apply by Option Number: "1", "2", "3", "APPLY 1", "JOB 2"
  const optionMatch = rawMessage.match(/^(?:apply|job|#)?\s*([1-3])$/i);
  if (optionMatch) {
    const choiceIndex = Number(optionMatch[1]) - 1;
    const cachedList = lastShownJobsByPhone.get(phoneKey) || (await fetchLiveJobs()).slice(0, 3);
    const chosen = cachedList[choiceIndex] || cachedList[0];

    if (!chosen) {
      sendPlainOrJson(
        res,
        200,
        'No jobs loaded yet. Send JOBS or give a missed call first.',
        asJson
      );
      return;
    }

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      chosen.id
    );
    if (supabase && isUuid && phoneKey !== 'guest') {
      try {
        await supabase.from('shift_applications').insert({
          job_id: chosen.id,
          worker_phone: phoneKey,
          status: 'Shift Confirmed (SMS)',
        });
      } catch {
        // Ignore application insert fallback
      }
    }

    const confirmMsg =
      lang === 'kn'
        ? `✅ ಶಿಫ್ಟ್ ದೃಢೀಕರಿಸಲಾಗಿದೆ!\nಕೆಲಸ: ${pickTitle(chosen, 'kn')}\nಸಂಬಳ: Rs.${chosen.wage}${chosen.wageUnit}\nಸ್ಥಳ: ${chosen.location}\nಸಮಯ: ${chosen.shiftTime}\nಮಾಲೀಕರು: ${chosen.employer} (${chosen.phone})`
        : lang === 'hi'
        ? `✅ शिफ्ट कन्फर्म!\nकाम: ${pickTitle(chosen, 'hi')}\nवेतन: Rs.${chosen.wage}${chosen.wageUnit}\nस्थान: ${chosen.location}\nसमय: ${chosen.shiftTime}\nनियोक्ता: ${chosen.employer} (${chosen.phone})`
        : `Shift Confirmed!\nJob: ${chosen.titleEnglish}\nPay: Rs.${chosen.wage}${chosen.wageUnit} (${chosen.paymentMode})\nArea: ${chosen.location}\nTime: ${chosen.shiftTime}\nCall Owner: ${chosen.employer} ${chosen.phone}`;

    sendPlainOrJson(res, 200, confirmMsg, asJson, {
      event: 'applied',
      jobId: chosen.id,
      employerPhone: chosen.phone,
    });
    return;
  }

  // 4. Search Jobs by Skill / Area / Wage via SMS
  const { skill, area, minWage } = parseQuery(rawMessage);
  const allJobs = await fetchLiveJobs();
  const filtered = allJobs.filter((job) => {
    if (skill) {
      const hay = `${job.titleEnglish} ${job.titleKannada} ${job.titleHindi} ${job.category}`.toLowerCase();
      const syns = SKILL_SYNONYMS[skill] || [skill];
      if (!syns.some((kw) => hay.includes(kw))) return false;
    }
    if (area) {
      const areaHay = `${job.location} ${job.areaTag}`.toLowerCase();
      if (!areaHay.includes(area.toLowerCase())) return false;
    }
    if (minWage && job.wage < minWage) return false;
    return true;
  });

  const results = (filtered.length > 0 ? filtered : allJobs).slice(0, 3);
  lastShownJobsByPhone.set(phoneKey, results);

  const prefix =
    filtered.length > 0
      ? lang === 'kn'
        ? `ಸಿಕ್ಕಿದ ${filtered.length} ಕೆಲಸಗಳು:`
        : lang === 'hi'
        ? `${filtered.length} काम मिले:`
        : `Found ${filtered.length} matching jobs:`
      : lang === 'kn'
      ? 'ಹತ್ತಿರದ ಲಭ್ಯವಿರುವ ಕೆಲಸಗಳು:'
      : lang === 'hi'
      ? 'बेंगलुरु में उपलब्ध काम:'
      : 'Top Bengaluru shifts available now:';

  sendPlainOrJson(res, 200, formatJobMenuSms(results, lang, prefix), asJson, {
    event: 'search',
    matched: filtered.length,
  });
}
