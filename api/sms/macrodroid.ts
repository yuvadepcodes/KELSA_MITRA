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
    titleEnglish: 'Two-Wheeler Mechanic / Puncture Tech',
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
    titleEnglish: 'Construction Mason Helper (Goundi)',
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
    titleEnglish: 'APMC Grain Godown Loader (Hamali)',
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
    titleEnglish: 'Arc Welder / Grill Fabricator',
    category: 'Industrial',
    wage: 1100,
    wageUnit: '/day',
    shiftTime: '8:30AM-6PM',
    slotsLeft: 2,
    location: 'Peenya Industrial Area, Bengaluru',
    areaTag: 'Peenya',
    employer: 'Siddalingeshwara Fab Works',
    phone: '+91 99001 88990',
    paymentMode: 'Weekly UPI',
  },
  {
    id: 'j7',
    titleKannada: 'ಮನೆ ಎಲೆಕ್ಟ್ರಿಷಿಯನ್',
    titleHindi: 'हाउस इलेक्ट्रीशियन',
    titleEnglish: 'House Electrician & Wiring Technician',
    category: 'Electrical & Plumbing',
    wage: 950,
    wageUnit: '/day',
    shiftTime: '9AM-6PM',
    slotsLeft: 2,
    location: 'Chickpet BVK Iyengar Road, Bengaluru',
    areaTag: 'Chickpet',
    employer: 'Kaveri Electrical Works',
    phone: '+91 98452 33110',
    paymentMode: 'Evening UPI',
  },
  {
    id: 'j8',
    titleKannada: 'ಪ್ಲಂಬರ್ ಮತ್ತು ಪೈಪ್ ಫಿಟ್ಟಿಂಗ್',
    titleHindi: 'प्लंबर और पाइप फिटिंग',
    titleEnglish: 'Plumber & Pipe Fitting Helper',
    category: 'Electrical & Plumbing',
    wage: 850,
    wageUnit: '/day',
    shiftTime: '8:30AM-5:30PM',
    slotsLeft: 2,
    location: 'Indiranagar 100ft Road, Bengaluru',
    areaTag: 'Indiranagar',
    employer: 'Ganga Sanitary & Plumbing',
    phone: '+91 97410 66221',
    paymentMode: 'Evening Cash',
  },
  {
    id: 'j9',
    titleKannada: 'ಬೈಕ್ ಡೆಲಿವರಿ ರೈಡರ್',
    titleHindi: 'बाइक डिलीवरी राइडर',
    titleEnglish: 'Local Delivery Rider & Bike Courier',
    category: 'Delivery & Driving',
    wage: 800,
    wageUnit: '/day',
    shiftTime: '8AM-5PM',
    slotsLeft: 3,
    location: 'KR Market Circle, Bengaluru',
    areaTag: 'KR Market',
    employer: 'QuickCart Local Logistics',
    phone: '+91 99801 44229',
    paymentMode: 'Evening UPI',
  },
];

const SKILL_SYNONYMS: Record<string, string[]> = {
  electrician: ['electrician', 'electric', 'electrical', 'wiring', 'wireman', 'ಎಲೆಕ್ಟ್ರಿಷಿಯನ್', 'ಎಲೆಕ್ಟ್ರಿ', 'इलेक्ट्रीशियन', 'बिजली'],
  plumber: ['plumber', 'plumb', 'plumbing', 'pipe', 'tap', 'ಪ್ಲಂಬರ್', 'ಪ್ಲಂಬಿಂಗ್', 'प्लंबर', 'नल'],
  driver: ['driver', 'delivery', 'rider', 'courier', 'ಡೆಲಿವರಿ', 'ಡ್ರೈವರ್', 'ड्राइवर', 'डिलीवरी'],
  painter: ['painter', 'paint', 'painting', 'putty', 'ಪೇಂಟರ್', 'पेंटर'],
  carpenter: ['carpenter', 'carpent', 'wood', 'furniture', 'ಬಡಗಿ', 'बढ़ई'],
  security: ['security', 'guard', 'watchman', 'ಸೆಕ್ಯುರಿಟಿ', 'ಗಾರ್ಡ್', 'गार्ड'],
  cook: ['cook', 'catering', 'kitchen', 'hotel', 'tiffin', 'ಅಡುಗೆ', 'ಹೋಟೆಲ್', 'रसोइया'],
  welder: ['welder', 'weld', 'welding', 'grill', 'fabricator', 'ವೆಲ್ಡರ್', 'वेल्डर'],
  mason: ['mason', 'goundi', 'construction', 'brick', 'ಗೌಂಡಿ', 'ಮೇಸನ್', 'राजमिस्त्री'],
  loader: ['loader', 'load', 'loading', 'hamali', 'packing', 'godown', 'warehouse', 'ಹಮಾಲಿ', 'लोडर'],
  mechanic: ['mechanic', 'garage', 'puncture', 'ಮೆಕ್ಯಾನಿಕ್', 'मैकेनिक'],
  shop: ['shop', 'hardware', 'retail', 'ಅಂಗಡಿ', 'दुकान'],
  helper: ['helper', 'ಸಹಾಯಕ', 'ಹೆಲ್ಪರ್', 'हेल्पर'],
};

const SKILL_META: Record<string, { en: string; kn: string; hi: string; category: string }> = {
  electrician: { en: 'Electrician Needed', kn: 'ಎಲೆಕ್ಟ್ರಿಷಿಯನ್ ಬೇಕಾಗಿದ್ದಾರೆ', hi: 'इलेक्ट्रीशियन चाहिए', category: 'Electrical & Plumbing' },
  plumber: { en: 'Plumber Needed', kn: 'ಪ್ಲಂಬರ್ ಬೇಕಾಗಿದ್ದಾರೆ', hi: 'प्लंबर चाहिए', category: 'Electrical & Plumbing' },
  driver: { en: 'Delivery Driver Needed', kn: 'ಡೆಲಿವರಿ ಡ್ರೈವರ್ ಬೇಕಾಗಿದ್ದಾರೆ', hi: 'डिलीवरी ड्राइवर चाहिए', category: 'Delivery & Driving' },
  painter: { en: 'Painter Needed', kn: 'ಪೇಂಟರ್ ಬೇಕಾಗಿದ್ದಾರೆ', hi: 'पेंटर चाहिए', category: 'Construction' },
  carpenter: { en: 'Carpenter Needed', kn: 'ಬಡಗಿ (ಕಾರ್ಪೆಂಟರ್) ಬೇಕಾಗಿದ್ದಾರೆ', hi: 'बढ़ई (कारपेंटर) चाहिए', category: 'Construction' },
  security: { en: 'Security Guard Needed', kn: 'ಸೆಕ್ಯುರಿಟಿ ಗಾರ್ಡ್ ಬೇಕಾಗಿದ್ದಾರೆ', hi: 'सिक्योरिटी गार्ड चाहिए', category: 'Security' },
  cook: { en: 'Cook / Kitchen Helper Needed', kn: 'ಅಡುಗೆ ಸಹಾಯಕರು ಬೇಕಾಗಿದ್ದಾರೆ', hi: 'रसोइया / किचन हेल्पर चाहिए', category: 'Events' },
  welder: { en: 'Welder Needed', kn: 'ವೆಲ್ಡರ್ ಬೇಕಾಗಿದ್ದಾರೆ', hi: 'वेल्डर चाहिए', category: 'Industrial' },
  mason: { en: 'Mason / Goundi Needed', kn: 'ಕಟ್ಟಡ ಗೌಂಡಿ ಬೇಕಾಗಿದ್ದಾರೆ', hi: 'राजमिस्त्री (मेसन) चाहिए', category: 'Construction' },
  loader: { en: 'Loader / Hamali Needed', kn: 'ಲೋಡರ್ / ಹಮಾಲಿ ಬೇಕಾಗಿದ್ದಾರೆ', hi: 'लोडर / हमाली चाहिए', category: 'Logistics' },
  mechanic: { en: 'Mechanic Needed', kn: 'ಮೆಕ್ಯಾನಿಕ್ ಬೇಕಾಗಿದ್ದಾರೆ', hi: 'मैकेनिक चाहिए', category: 'Auto Garage' },
  shop: { en: 'Shop Helper Needed', kn: 'ಅಂಗಡಿ ಸಹಾಯಕರು ಬೇಕಾಗಿದ್ದಾರೆ', hi: 'दुकान हेल्पर चाहिए', category: 'Retail Shop' },
  helper: { en: 'Shift Helper Needed', kn: 'ಶಿಫ್ಟ್ ಹೆಲ್ಪರ್ ಬೇಕಾಗಿದ್ದಾರೆ', hi: 'शिफ्ट हेल्पर चाहिए', category: 'General' },
};

interface AreaDef {
  name: string;
  aliases: string[];
  lat: number;
  lng: number;
  pincode: string;
}

const BENGALURU_AREAS: AreaDef[] = [
  { name: 'Chickpet', aliases: ['chickpet', 'chickpete', 'chikpet', 'chikpete', 'cikpet', 'chikkapete', 'ಚಿಕ್ಕಪೇಟ', 'ಚಿಕ್‌ಪೇಟ', 'ಚಿಕ್ಕಪೇಟೆ', 'चिकपेट', 'चिकपेटे'], lat: 12.9698, lng: 77.5778, pincode: '560053' },
  { name: 'Majestic', aliases: ['majestic', 'mejestic', 'mejastik', 'kempegowda', 'ಮೆಜೆಸ್ಟಿಕ್', 'मेजेस्टिक'], lat: 12.9767, lng: 77.5713, pincode: '560009' },
  { name: 'KR Market', aliases: ['kr market', 'k r market', 'k.r. market', 'k.r market', 'k.r', 'city market', 'ಕೆ.ಆರ್', 'ಮಾರುಕಟ್ಟೆ', 'के.आर'], lat: 12.9634, lng: 77.5767, pincode: '560002' },
  { name: 'Yeshwanthpur', aliases: ['yeshwanthpur', 'yashwanthpur', 'yeshwantpur', 'yashwantpur', 'yeswantpur', 'yaswantpur', 'apmc', 'ಯಶವಂತಪುರ', 'यशवंतपुर', 'ಎಪಿಎಂಸಿ'], lat: 13.025, lng: 77.5517, pincode: '560022' },
  { name: 'Peenya', aliases: ['peenya', 'pinya', 'penya', 'ಪೀಣ್ಯ', 'पीण्या', 'industrial', 'ಕೈಗಾರಿಕಾ'], lat: 13.0285, lng: 77.5197, pincode: '560058' },
  { name: 'Jayanagar', aliases: ['jayanagar', 'jayanagara', 'jaynagar', 'ಜಯನಗರ', 'जयनगर'], lat: 12.9308, lng: 77.5838, pincode: '560011' },
  { name: 'Indiranagar', aliases: ['indiranagar', 'indranagar', 'indira nagar', 'ಇಂದಿರಾನಗರ', 'इंदिरानगर'], lat: 12.9784, lng: 77.6408, pincode: '560038' },
  { name: 'Koramangala', aliases: ['koramangala', 'kormangala', 'koramangla', 'ಕೋರಮಂಗಲ', 'कोरमंगला'], lat: 12.9352, lng: 77.6245, pincode: '560034' },
  { name: 'Malleshwaram', aliases: ['malleshwaram', 'malleswaram', 'malleshwara', 'ಮಲ್ಲೇಶ್ವರಂ', 'मल्लेश्वरम'], lat: 13.0031, lng: 77.5643, pincode: '560003' },
  { name: 'Whitefield', aliases: ['whitefield', 'white field', 'ವೈಟ್‌ಫೀಲ್ಡ್', 'व्हाइटफील्ड'], lat: 12.9698, lng: 77.7499, pincode: '560066' },
  { name: 'BTM Layout', aliases: ['btm layout', 'btm', 'ಬಿಟಿಎಂ'], lat: 12.9166, lng: 77.6101, pincode: '560076' },
  { name: 'Marathahalli', aliases: ['marathahalli', 'marathalli', 'ಮಾರತಹಳ್ಳಿ', 'मराठाहल्ली'], lat: 12.9591, lng: 77.6974, pincode: '560037' },
  { name: 'Hebbal', aliases: ['hebbal', 'hebbala', 'ಹೆಬ್ಬಾಳ', 'हेब्बल'], lat: 13.0358, lng: 77.597, pincode: '560024' },
  { name: 'Rajajinagar', aliases: ['rajajinagar', 'rajaji nagar', 'ರಾಜಾಜಿನಗರ', 'राजाजीनगर'], lat: 12.9982, lng: 77.553, pincode: '560010' },
  { name: 'Vijayanagar', aliases: ['vijayanagar', 'vijaynagar', 'ವಿಜಯನಗರ', 'विजयनगर'], lat: 12.9719, lng: 77.5326, pincode: '560040' },
  { name: 'Banashankari', aliases: ['banashankari', 'bsk', 'ಬನಶಂಕರಿ', 'बनशंकरी'], lat: 12.9255, lng: 77.5468, pincode: '560070' },
  { name: 'Electronic City', aliases: ['electronic city', 'ecity', 'e-city', 'ಎಲೆಕ್ಟ್ರಾನಿಕ್ ಸಿಟಿ', 'इलेक्ट्रॉनिक सिटी'], lat: 12.8399, lng: 77.677, pincode: '560100' },
];

function matchesAlias(lowerText: string, alias: string): boolean {
  if (/^[a-z0-9.]{1,4}$/.test(alias)) {
    const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i').test(lowerText);
  }
  return lowerText.includes(alias);
}

function detectBengaluruArea(text: string): AreaDef | undefined {
  const t = text.toLowerCase();
  const matched = BENGALURU_AREAS.find((item) => item.aliases.some((alias) => matchesAlias(t, alias)));
  if (matched) return matched;
  if (/\bmarket\b/i.test(t)) return BENGALURU_AREAS.find((item) => item.name === 'KR Market');
  return undefined;
}

type SmsLangMode = SupportedLang | 'bi';

const phoneLangStore = new Map<string, SupportedLang>();
const lastShownJobsByPhone = new Map<string, JobItem[]>();
const smsSessionByPhone = new Map<string, { jobs: JobItem[]; offset: number }>();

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
  const seenTitles = new Set(liveJobs.map((j) => j.titleEnglish.trim().toLowerCase()));
  return [
    ...liveJobs,
    ...DEMO_JOBS.filter(
      (j) => !seenIds.has(j.id) && !seenTitles.has(j.titleEnglish.trim().toLowerCase())
    ),
  ];
}

function parseQuery(text: string): {
  skill?: string;
  area?: string;
  areaDef?: AreaDef;
  minWage?: number;
  wageUnit: string;
  headcount: number;
} {
  const t = text.toLowerCase();
  const areaDef = detectBengaluruArea(text);
  const area = areaDef?.name;

  let skill: string | undefined;
  for (const [key, synonyms] of Object.entries(SKILL_SYNONYMS)) {
    if (synonyms.some((kw) => t.includes(kw))) {
      skill = key;
      break;
    }
  }

  const normalizedNums = text
    .replace(/[೦-೯]/g, (d) => String(d.charCodeAt(0) - 0x0ce6))
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966))
    // Strip thousands separators inside numbers: "10,000" -> "10000", "1,50,000" -> "150000"
    .replace(/(\d),(?=\d)/g, '$1')
    // Support shorthand like "10k" or "1.5k"
    .replace(/\b(\d+(?:\.\d+)?)\s*k\b/gi, (_, num) => String(Math.round(Number(num) * 1000)));

  // Remove 10-digit Indian phone numbers so they are never mistaken for wages
  const withoutPhones = normalizedNums.replace(/(?:\+?91[\s-]?)?[6-9]\d{9}\b/g, ' ');
  const wageMatch = withoutPhones.match(/\b([3-9]\d{2}|[1-4]\d{3})\b/);
  const minWage = wageMatch ? Number(wageMatch[1]) : undefined;

  let wageUnit = '/day';
  if (/\b(shift|per\s*shift)\b|ಶಿಫ್ಟ್|शिफ्ट/i.test(t)) {
    wageUnit = '/shift';
  } else if (/\b(week|weekly|per\s*week)\b|ವಾರ|हफ्ता|सप्ताह/i.test(t)) {
    wageUnit = '/week';
  }

  const countMatch = normalizedNums.match(
    /\b([1-9]|1\d)\s*(workers?|helpers?|people|men|boys|staff|persons?|ಹುಡುಗರು|ಜನ|लोग|लड़के)\b/i
  );
  const headcount = countMatch ? Number(countMatch[1]) : 1;

  return { skill, area, areaDef, minWage, wageUnit, headcount };
}

function pickTitle(job: JobItem, lang: SupportedLang): string {
  if (lang === 'kn') return job.titleKannada || job.titleEnglish;
  if (lang === 'hi') return job.titleHindi || job.titleEnglish;
  return job.titleEnglish;
}

function formatJobMenuSms(
  allJobs: JobItem[],
  langMode: SmsLangMode,
  prefix?: string,
  offset = 0
): string {
  const safeOffset = allJobs.length > 0 && offset < allJobs.length ? offset : 0;
  const pageJobs = allJobs.slice(safeOffset, safeOffset + 3);
  const startNum = allJobs.length > 0 ? safeOffset + 1 : 0;
  const endNum = safeOffset + pageJobs.length;
  const pageBadge = allJobs.length > 0 ? `(${startNum}-${endNum} of ${allJobs.length})` : '';
  const hasMore = safeOffset + 3 < allJobs.length;
  const maxOpt = Math.max(1, pageJobs.length);
  const optRange = maxOpt === 1 ? '1' : maxOpt === 2 ? '1,2' : '1,2,3';

  if (langMode === 'bi') {
    const lines = pageJobs.map((j, idx) => {
      const enTitle = j.titleEnglish;
      const knTitle = j.titleKannada && j.titleKannada !== enTitle ? ` / ${j.titleKannada}` : '';
      return `${idx + 1}) ${enTitle}${knTitle} - Rs.${j.wage}${j.wageUnit}, ${j.areaTag}`;
    });
    const head = prefix || `Welcome to KELSA Mitra / ಕೆಲಸ ಮಿತ್ರಗೆ ಸ್ವಾಗತ ${pageBadge}:`.trim();
    const moreLine = hasMore
      ? 'MORE for next jobs / ಮುಂದಿನ ಕೆಲಸಗಳಿಗೆ MORE ಕಳುಹಿಸಿ'
      : 'MORE to restart list / ಮೊದಲಿನಿಂದ ನೋಡಲು MORE ಕಳುಹಿಸಿ';
    const foot = [
      `Reply ${optRange} to Apply / ಅರ್ಜಿಗೆ ${optRange} ಕಳುಹಿಸಿ`,
      moreLine,
      'Reply KN (ಕನ್ನಡ) / EN (English)',
    ].join('\n');
    return `${head}\n${lines.join('\n')}\n${foot}`;
  }

  const lines = pageJobs.map(
    (j, idx) => `${idx + 1}) ${pickTitle(j, langMode)} - Rs.${j.wage}${j.wageUnit}, ${j.areaTag}`
  );

  if (langMode === 'kn') {
    const head = prefix || `KELSAಮಿತ್ರ ಬೆಂಗಳೂರು ಕೆಲಸಗಳು ${pageBadge}:`.trim();
    const moreHint = hasMore ? 'ಮುಂದಿನ ಕೆಲಸಗಳಿಗೆ MORE ಅಥವಾ ಮುಂದೆ ಕಳುಹಿಸಿ.' : 'ಮೊದಲಿನಿಂದ ನೋಡಲು MORE ಕಳುಹಿಸಿ.';
    const foot = `ಅರ್ಜಿಗಾಗಿ ${optRange} ಕಳುಹಿಸಿ. ${moreHint} Engಗೆ EN ಕಳುಹಿಸಿ.`;
    return `${head}\n${lines.join('\n')}\n${foot}`;
  }
  if (langMode === 'hi') {
    const head = prefix || `KELSAमित्र बेंगलुरु काम ${pageBadge}:`.trim();
    const moreHint = hasMore ? 'अगले काम के लिए MORE भेजें।' : 'शुरू से देखने के लिए MORE भेजें।';
    const foot = `आवेदन के लिए ${optRange} भेजें। ${moreHint} English के लिए EN भेजें।`;
    return `${head}\n${lines.join('\n')}\n${foot}`;
  }

  const head = prefix || `KELSA Mitra Bengaluru Jobs ${pageBadge}:`.trim();
  const moreHint = hasMore ? 'Reply MORE for next jobs.' : 'Reply MORE for first page.';
  const foot = `Reply ${optRange} to Apply. ${moreHint} Reply KN for Kannada.`;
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

  const explicitParamLang = normalizeLang(params.lang);
  let storedLang: SupportedLang | undefined = explicitParamLang || phoneLangStore.get(phoneKey);

  const supabase = getSupabase();

  // Check stored user language in Supabase if not explicitly passed
  if (!storedLang && supabase && phoneKey !== 'guest') {
    try {
      const { data } = await supabase
        .from('users')
        .select('preferred_lang')
        .ilike('phone', `%${phoneKey}`)
        .limit(1)
        .maybeSingle();
      const dbLang = normalizeLang(String(data?.preferred_lang || ''));
      if (dbLang) {
        storedLang = dbLang;
        phoneLangStore.set(phoneKey, dbLang);
      }
    } catch {
      // Ignore optional lookup errors
    }
  }

  // First-time / unconfigured callers start in bilingual (English + Kannada) mode
  let langMode: SmsLangMode = storedLang || 'bi';
  let lang: SupportedLang = storedLang || 'en';

  // Handle language switch commands: KN / HI / EN
  const cmdUpper = rawMessage.toUpperCase();
  if (cmdUpper === 'KN' || cmdUpper === 'KANNADA' || rawMessage.trim() === 'ಕನ್ನಡ') {
    lang = 'kn';
    langMode = 'kn';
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
    smsSessionByPhone.set(phoneKey, { jobs, offset: 0 });
    lastShownJobsByPhone.set(phoneKey, jobs.slice(0, 3));
    sendPlainOrJson(
      res,
      200,
      formatJobMenuSms(jobs, 'kn', `ಭಾಷೆ ಕನ್ನಡಕ್ಕೆ ಬದಲಾಯಿಸಲಾಗಿದೆ (1-${Math.min(3, jobs.length)} of ${jobs.length}):`, 0),
      asJson,
      { event: 'lang_switch', lang: 'kn' }
    );
    return;
  }

  if (cmdUpper === 'HI' || cmdUpper === 'HINDI' || rawMessage.trim() === 'हिंदी') {
    lang = 'hi';
    langMode = 'hi';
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
    smsSessionByPhone.set(phoneKey, { jobs, offset: 0 });
    lastShownJobsByPhone.set(phoneKey, jobs.slice(0, 3));
    sendPlainOrJson(
      res,
      200,
      formatJobMenuSms(jobs, 'hi', `भाषा हिंदी में बदल दी गई है (1-${Math.min(3, jobs.length)} of ${jobs.length}):`, 0),
      asJson,
      { event: 'lang_switch', lang: 'hi' }
    );
    return;
  }

  if (cmdUpper === 'EN' || cmdUpper === 'ENG' || cmdUpper === 'ENGLISH') {
    lang = 'en';
    langMode = 'en';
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
    smsSessionByPhone.set(phoneKey, { jobs, offset: 0 });
    lastShownJobsByPhone.set(phoneKey, jobs.slice(0, 3));
    sendPlainOrJson(
      res,
      200,
      formatJobMenuSms(jobs, 'en', `Language set to English (1-${Math.min(3, jobs.length)} of ${jobs.length}):`, 0),
      asJson,
      { event: 'lang_switch', lang: 'en' }
    );
    return;
  }

  // Handle Pagination Commands: MORE / NEXT / ಮುಂದೆ / 9
  if (/^(?:more(?:\s+jobs)?|next(?:\s+jobs)?|9)$/i.test(rawMessage) || /^(?:ಮುಂದೆ|ಇನ್ನಷ್ಟು|और)$/i.test(rawMessage.trim())) {
    const existingSession = smsSessionByPhone.get(phoneKey);
    const jobs = existingSession?.jobs?.length ? existingSession.jobs : await fetchLiveJobs();
    const prevOffset = existingSession ? existingSession.offset : 0;
    const nextOffset = prevOffset + 3 < jobs.length ? prevOffset + 3 : 0;
    const pageJobs = jobs.slice(nextOffset, nextOffset + 3);
    smsSessionByPhone.set(phoneKey, { jobs, offset: nextOffset });
    lastShownJobsByPhone.set(phoneKey, pageJobs);

    const startNum = jobs.length > 0 ? nextOffset + 1 : 0;
    const endNum = nextOffset + pageJobs.length;
    const pagePrefix =
      langMode === 'bi'
        ? `More Jobs / ಮುಂದಿನ ಕೆಲಸಗಳು (${startNum}-${endNum} of ${jobs.length}):`
        : langMode === 'kn'
        ? `ಮುಂದಿನ ಕೆಲಸಗಳು (${startNum}-${endNum} of ${jobs.length}):`
        : langMode === 'hi'
        ? `अगले उपलब्ध काम (${startNum}-${endNum} of ${jobs.length}):`
        : `More Bengaluru Jobs (${startNum}-${endNum} of ${jobs.length}):`;

    sendPlainOrJson(res, 200, formatJobMenuSms(jobs, langMode, pagePrefix, nextOffset), asJson, {
      event: 'paginate',
      offset: nextOffset,
      total: jobs.length,
    });
    return;
  }

  // 1. Missed Call Event -> Register user (keeping bilingual first SMS if no language set) + send top jobs SMS
  if (eventType === 'missed_call' || !rawMessage) {
    if (supabase && phoneKey !== 'guest') {
      try {
        await supabase.from('users').upsert(
          {
            name: `Caller ${phoneKey.slice(-4)}`,
            phone: phoneKey,
            role: 'worker',
            preferred_lang: storedLang || 'bi',
          },
          { onConflict: 'phone' }
        );
      } catch {
        // Ignore optional user upsert error
      }
    }

    const jobs = await fetchLiveJobs();
    smsSessionByPhone.set(phoneKey, { jobs, offset: 0 });
    lastShownJobsByPhone.set(phoneKey, jobs.slice(0, 3));

    const endNum = Math.min(3, jobs.length);
    const header =
      langMode === 'bi'
        ? `Welcome to KELSA Mitra / ಕೆಲಸ ಮಿತ್ರಗೆ ಸ್ವಾಗತ (1-${endNum} of ${jobs.length}):`
        : langMode === 'kn'
        ? `KELSAಮಿತ್ರ ಮಿಸ್ಡ್ ಕಾಲ್ ಸ್ವಾಗತ (1-${endNum} of ${jobs.length}):`
        : langMode === 'hi'
        ? `KELSAमित्र मिस्ड कॉल स्वागत (1-${endNum} of ${jobs.length}):`
        : `Welcome to KELSA Mitra! Jobs (${`1-${endNum} of ${jobs.length}`}):`;

    sendPlainOrJson(res, 200, formatJobMenuSms(jobs, langMode, header, 0), asJson, {
      event: 'missed_call',
      phone: phoneKey,
      langMode,
      count: endNum,
      total: jobs.length,
    });
    return;
  }

  // 2. Employer SMS Job Post: "POST Electrician 10,000 Chickpet" or "HIRE Cook 800 Jayanagar"
  if (/^(post|hire)\b/i.test(rawMessage)) {
    const bodyText = rawMessage.replace(/^(?:post(?:\s+a)?(?:\s+job)?|hire)\s*[:,-]?\s*/i, '');
    const { skill, areaDef, minWage, wageUnit, headcount } = parseQuery(bodyText);
    const meta = skill ? SKILL_META[skill] : undefined;
    const title = meta
      ? meta.en
      : bodyText
          .replace(/(?:\b\d[\d,]*\s*k?\b)/gi, ' ')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 50) || 'Local Worker Needed';
    const titleKannada = meta ? meta.kn : title;
    const titleHindi = meta ? meta.hi : title;
    const category = meta ? meta.category : 'General';
    const resolvedArea = areaDef || BENGALURU_AREAS.find((a) => a.name === 'Majestic')!;
    const areaTag = resolvedArea.name;
    const jobArea = `${areaTag}, Bengaluru`;
    const wage = minWage || 750;
    const formattedWage = wage.toLocaleString('en-IN');
    const employerPhone = phoneKey !== 'guest' ? `+91 ${phoneKey}` : '+91 98450 55443';
    let employerName = phoneKey !== 'guest' ? `SMS Employer ${phoneKey.slice(-4)}` : 'Local Business';

    if (supabase && phoneKey !== 'guest') {
      try {
        const { data: userRow } = await supabase
          .from('users')
          .select('name')
          .ilike('phone', `%${phoneKey}`)
          .limit(1)
          .maybeSingle();
        if (userRow?.name && !String(userRow.name).startsWith('Caller ') && !String(userRow.name).startsWith('SMS User ')) {
          employerName = String(userRow.name);
        }
      } catch {
        // Ignore optional user lookup
      }
    }

    if (supabase) {
      try {
        const { error: insertError } = await supabase.from('jobs').insert({
          title,
          title_kannada: titleKannada,
          title_hindi: titleHindi,
          title_english: title,
          category,
          wage,
          wage_unit: wageUnit,
          shift_time: 'Today · Immediate Start',
          workers_count: headcount,
          slots_left: headcount,
          area: jobArea,
          location: jobArea,
          area_tag: areaTag,
          pincode: resolvedArea.pincode,
          employer_name: employerName,
          employer: employerName,
          owner_name: employerName,
          employer_phone: employerPhone,
          phone: employerPhone,
          payment_mode: 'Evening UPI',
          status: 'open',
          description: `Posted via SMS Gateway (${headcount} worker(s) in ${jobArea}).`,
          description_kannada: `${jobArea} ನಲ್ಲಿ ₹${formattedWage}${wageUnit} ಕೆಲಸ (SMS ಮೂಲಕ ಪೋಸ್ಟ್).`,
          lat: resolvedArea.lat,
          lng: resolvedArea.lng,
        });
        if (insertError) {
          console.error('[MacroDroid SMS] Supabase job insert error:', insertError.message);
        }
      } catch (err) {
        console.error('[MacroDroid SMS] Unexpected job insert failure:', err);
      }
    }

    const postedMsg =
      lang === 'kn'
        ? `✅ ಕೆಲಸ ಪ್ರಕಟಿಸಲಾಗಿದೆ: ${titleKannada}, Rs.${formattedWage}${wageUnit}, ${jobArea}. ಕೆಲಸಗಾರರು ಶೀಘ್ರದಲ್ಲೇ ಕರೆ ಮಾಡುತ್ತಾರೆ.`
        : lang === 'hi'
        ? `✅ काम पोस्ट हो गया: ${titleHindi}, Rs.${formattedWage}${wageUnit}, ${jobArea}. कामगार जल्द संपर्क करेंगे।`
        : `Job Posted Live! ${title}, Rs.${formattedWage}${wageUnit} at ${jobArea}. Visible now on KELSA Mitra app & Telegram.`;

    sendPlainOrJson(res, 200, postedMsg, asJson, {
      event: 'job_posted',
      title,
      wage,
      wageUnit,
      area: jobArea,
      headcount,
    });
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
      langMode === 'bi'
        ? `✅ Shift Confirmed! / ಶಿಫ್ಟ್ ದೃಢೀಕರಿಸಲಾಗಿದೆ!\nJob: ${chosen.titleEnglish} / ${pickTitle(chosen, 'kn')}\nPay: Rs.${chosen.wage}${chosen.wageUnit} (${chosen.paymentMode})\nArea: ${chosen.location}\nTime: ${chosen.shiftTime}\nCall Owner / ಮಾಲೀಕರು: ${chosen.employer} ${chosen.phone}`
        : lang === 'kn'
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

  // 4. Search Jobs by Skill / Area / Wage via SMS (with pagination across full matched list)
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
      const jobDetectedArea = detectBengaluruArea(areaHay)?.name;
      if (!areaHay.includes(area.toLowerCase()) && jobDetectedArea !== area) return false;
    }
    if (minWage && job.wage < minWage) return false;
    return true;
  });

  const baseList = filtered.length > 0 ? filtered : allJobs;
  smsSessionByPhone.set(phoneKey, { jobs: baseList, offset: 0 });
  lastShownJobsByPhone.set(phoneKey, baseList.slice(0, 3));
  const endNum = Math.min(3, baseList.length);

  const prefix =
    filtered.length > 0
      ? langMode === 'bi'
        ? `Found ${filtered.length} jobs / ಸಿಕ್ಕಿದ ${filtered.length} ಕೆಲಸಗಳು (1-${endNum} of ${filtered.length}):`
        : langMode === 'kn'
        ? `ಸಿಕ್ಕಿದ ${filtered.length} ಕೆಲಸಗಳು (1-${endNum} of ${filtered.length}):`
        : langMode === 'hi'
        ? `${filtered.length} काम मिले (1-${endNum} of ${filtered.length}):`
        : `Found ${filtered.length} matching jobs (1-${endNum} of ${filtered.length}):`
      : langMode === 'bi'
      ? `KELSA Mitra Jobs / ಲಭ್ಯವಿರುವ ಕೆಲಸಗಳು (1-${endNum} of ${allJobs.length}):`
      : langMode === 'kn'
      ? `ಹತ್ತಿರದ ಲಭ್ಯವಿರುವ ಕೆಲಸಗಳು (1-${endNum} of ${allJobs.length}):`
      : langMode === 'hi'
      ? `बेंगलुरु में उपलब्ध काम (1-${endNum} of ${allJobs.length}):`
      : `Top Bengaluru shifts (1-${endNum} of ${allJobs.length}):`;

  sendPlainOrJson(res, 200, formatJobMenuSms(baseList, langMode, prefix, 0), asJson, {
    event: 'search',
    matched: filtered.length,
    total: baseList.length,
  });
}
