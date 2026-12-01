import { RealtimeChannel } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from './supabaseClient';
import { Job, INITIAL_BENGALURU_JOBS } from './jobService';

export interface UserAccount {
  id: string;
  name: string;
  phone: string;
  role: 'worker' | 'employer';
  area?: string;
  tradeOrBusiness?: string;
  jobsCompleted?: number;
  weeklyEarned?: number;
  experience?: string;
  expectedWage?: number;
  paymentPreference?: string;
  verified?: boolean;
  rating?: number | null;
  created_at?: string;
}

export { supabase };
export const isSupabaseReady = (): boolean => isSupabaseConfigured();

const STORAGE_USERS_KEY = 'kelsa_mitra_users_v1';
const STORAGE_CURRENT_USER_KEY = 'kelsa_mitra_current_user_v1';
const STORAGE_JOBS_KEY = 'kelsa_mitra_custom_jobs_v1';

const AREA_COORDINATES: Record<string, { latLng: [number, number]; distanceKm: number; commute: string; pincode: string; tag: string }> = {
  majestic: { latLng: [12.9767, 77.5713], distanceKm: 0.9, commute: '8 min walk', pincode: '560009', tag: 'Majestic' },
  chickpet: { latLng: [12.9698, 77.5778], distanceKm: 1.0, commute: '10 min walk', pincode: '560053', tag: 'Chickpet' },
  chikpet: { latLng: [12.9698, 77.5778], distanceKm: 1.0, commute: '10 min walk', pincode: '560053', tag: 'Chickpet' },
  'kr market': { latLng: [12.9634, 77.5767], distanceKm: 1.6, commute: '10 min auto/bus', pincode: '560002', tag: 'KR Market' },
  yeshwanthpur: { latLng: [13.025, 77.5517], distanceKm: 4.8, commute: 'BMTC / Green Line Metro', pincode: '560022', tag: 'Yeshwanthpur' },
  yashwantpur: { latLng: [13.025, 77.5517], distanceKm: 4.8, commute: 'BMTC / Green Line Metro', pincode: '560022', tag: 'Yeshwanthpur' },
  apmc: { latLng: [13.025, 77.5517], distanceKm: 4.8, commute: 'BMTC / Green Line Metro', pincode: '560022', tag: 'Yeshwanthpur' },
  peenya: { latLng: [13.0285, 77.5197], distanceKm: 7.4, commute: 'Green Line Metro', pincode: '560058', tag: 'Peenya' },
  industrial: { latLng: [13.0285, 77.5197], distanceKm: 7.4, commute: 'Green Line Metro', pincode: '560058', tag: 'Peenya' },
  jayanagar: { latLng: [12.9308, 77.5838], distanceKm: 4.5, commute: 'BMTC / Green Line Metro', pincode: '560011', tag: 'Jayanagar' },
  indiranagar: { latLng: [12.9784, 77.6408], distanceKm: 4.9, commute: 'Purple Line Metro', pincode: '560038', tag: 'Indiranagar' },
  koramangala: { latLng: [12.9352, 77.6245], distanceKm: 6.2, commute: '20 min BMTC bus', pincode: '560034', tag: 'Koramangala' },
  malleshwaram: { latLng: [13.0031, 77.5643], distanceKm: 3.1, commute: '12 min BMTC bus', pincode: '560003', tag: 'Malleshwaram' },
  whitefield: { latLng: [12.9698, 77.7499], distanceKm: 9.5, commute: 'Purple Line Metro', pincode: '560066', tag: 'Whitefield' },
  btm: { latLng: [12.9166, 77.6101], distanceKm: 7.1, commute: '25 min BMTC bus', pincode: '560076', tag: 'BTM Layout' },
  marathahalli: { latLng: [12.9591, 77.6974], distanceKm: 9.2, commute: '30 min BMTC bus', pincode: '560037', tag: 'Marathahalli' },
  hebbal: { latLng: [13.0358, 77.597], distanceKm: 7.5, commute: '25 min BMTC bus', pincode: '560024', tag: 'Hebbal' },
  rajajinagar: { latLng: [12.9982, 77.553], distanceKm: 3.5, commute: 'Green Line Metro', pincode: '560010', tag: 'Rajajinagar' },
  vijayanagar: { latLng: [12.9719, 77.5326], distanceKm: 4.4, commute: 'Purple Line Metro', pincode: '560040', tag: 'Vijayanagar' },
  banashankari: { latLng: [12.9255, 77.5468], distanceKm: 6.5, commute: 'Green Line Metro', pincode: '560070', tag: 'Banashankari' },
  'electronic city': { latLng: [12.8399, 77.677], distanceKm: 15.0, commute: 'Yellow Line / Expressway', pincode: '560100', tag: 'Electronic City' },
};

function remapLegacyTumakuruArea(rawArea: string): string {
  const lower = rawArea.toLowerCase();
  if (lower.includes('kyath')) return 'Jayanagar, Bengaluru';
  if (lower.includes('vasanth')) return 'Peenya Industrial, Bengaluru';
  if (lower.includes('apmc')) return 'Yeshwanthpur APMC, Bengaluru';
  if (lower.includes('b.h') || lower.includes('bh road')) return 'Majestic, Bengaluru';
  if (lower.includes('siddaganga')) return 'Malleshwaram, Bengaluru';
  if (lower.includes('chickpet')) return 'Chickpet, Bengaluru';
  return rawArea.replace(/tumakuru|tumkur/gi, 'Bengaluru').replace(/ತುಮಕೂರು/g, 'ಬೆಂಗಳೂರು').replace(/तुमकुर/g, 'बेंगलुरु');
}

function resolveAreaMeta(area: string): { latLng: [number, number]; distanceKm: number; commute: string; areaTag: string; pincode: string } {
  const lower = area.toLowerCase();
  for (const [key, meta] of Object.entries(AREA_COORDINATES)) {
    if (lower.includes(key)) {
      return {
        latLng: meta.latLng,
        distanceKm: meta.distanceKm,
        commute: meta.commute,
        areaTag: meta.tag,
        pincode: meta.pincode,
      };
    }
  }
  return {
    latLng: [12.9766, 77.5713],
    distanceKm: 2.2,
    commute: '12 min BMTC / Auto',
    areaTag: area || 'Majestic',
    pincode: '560009',
  };
}

function formatRelativeTime(isoDate?: string): string {
  if (!isoDate) return 'Just now';
  const diffMins = Math.max(0, Math.floor((Date.now() - new Date(isoDate).getTime()) / 60000));
  if (diffMins < 2) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  return `${Math.floor(diffHours / 24)}d ago`;
}

export function normalizeJobRow(row: Record<string, unknown>): Job {
  const titleText = String(row.title || row.title_english || row.title_kannada || 'Local Work Opportunity');
  const rawAreaText = String(row.area || row.location || 'Majestic, Bengaluru');
  const areaText = remapLegacyTumakuruArea(rawAreaText);
  const areaMeta = resolveAreaMeta(areaText);
  const workersCount = row.title
    ? Number(row.workers_count ?? row.slots_left ?? 1)
    : Number(row.slots_left ?? row.workers_count ?? 1);

  const rawEmpName = row.employer_name ? String(row.employer_name) : '';
  const legacyEmp = row.employer ? String(row.employer) : '';
  const pickedEmp =
    rawEmpName && rawEmpName !== 'Local Tumakuru Business' && rawEmpName !== 'Local Bengaluru Business' && rawEmpName !== 'Local Business'
      ? rawEmpName
      : legacyEmp || rawEmpName || 'Local Business';
  const employerName = pickedEmp
    .replace(/Local Tumakuru Business/gi, 'Local Bengaluru Business')
    .replace(/tumakuru|tumkur/gi, 'Bengaluru');

  const employerPhone = String(row.employer_phone || row.phone || '+91 98450 55443');

  const rawDist = row.distance_km !== undefined && row.distance_km !== null ? Number(row.distance_km) : undefined;
  const distanceKm =
    row.title && rawDist !== undefined
      ? rawDist
      : rawDist !== undefined && rawDist !== 2.5
      ? rawDist
      : areaMeta.distanceKm;

  const rawLat = row.lat !== undefined && row.lat !== null ? Number(row.lat) : undefined;
  const rawLng = row.lng !== undefined && row.lng !== null ? Number(row.lng) : undefined;
  const isLegacyCoords = rawLat === undefined || rawLng === undefined || rawLat >= 13.18 || rawLng < 77.3;

  const rawAreaTag = String(row.area_tag || areaMeta.areaTag);
  const cleanAreaTag = /kyath|vasanth|b\.h|bh road|siddaganga|tumakuru|tumkur/i.test(rawAreaTag)
    ? areaMeta.areaTag
    : rawAreaTag;

  const rawPincode = String(row.pincode || areaMeta.pincode);
  const cleanPincode = rawPincode.startsWith('572') ? areaMeta.pincode : rawPincode;

  return {
    id: String(row.id),
    titleKannada: String(row.title_kannada || titleText),
    titleHindi: String(row.title_hindi || titleText),
    titleEnglish: String(row.title_english || titleText),
    category: String(row.category || 'General'),
    wage: Number(row.wage ?? 750),
    wageUnit: String(row.wage_unit || '/day'),
    shiftTime: String(row.shift_time || '9:00 AM – 6:00 PM'),
    slotsLeft: workersCount,
    location: areaText,
    areaTag: cleanAreaTag,
    distanceKm,
    commuteNote: String(row.commute_note || areaMeta.commute),
    pincode: cleanPincode,
    employer: employerName,
    ownerName: String(row.owner_name || employerName),
    verifiedEmployer: Boolean(row.verified_employer ?? true),
    phone: employerPhone,
    timeAgo: formatRelativeTime(row.created_at ? String(row.created_at) : undefined),
    urgency: (row.urgency as Job['urgency']) || 'Immediate',
    paymentMode: (row.payment_mode as Job['paymentMode']) || 'Evening UPI',
    description: remapLegacyTumakuruArea(
      String(row.description || `${workersCount} worker(s) needed in ${areaText}. Direct owner connection.`)
    ),
    descriptionKannada: remapLegacyTumakuruArea(
      String(row.description_kannada || `${areaText} ಬಳಿ ${workersCount} ಕೆಲಸಗಾರರು ಬೇಕಾಗಿದ್ದಾರೆ. ದಿನಕ್ಕೆ ₹${row.wage ?? 750}.`)
    ),
    latLng: isLegacyCoords ? areaMeta.latLng : [rawLat, rawLng],
  };
}

// ================= USER ACCOUNTS (Supabase + localStorage fallback) =================

export function getStoredCurrentUser(): UserAccount | null {
  try {
    const raw = localStorage.getItem(STORAGE_CURRENT_USER_KEY);
    return raw ? (JSON.parse(raw) as UserAccount) : null;
  } catch {
    return null;
  }
}

export function setStoredCurrentUser(user: UserAccount | null): void {
  try {
    if (user) {
      localStorage.setItem(STORAGE_CURRENT_USER_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(STORAGE_CURRENT_USER_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export async function findUserByPhone(phone: string): Promise<UserAccount | null> {
  const cleanPhone = phone.replace(/\D/g, '').slice(-10);
  if (cleanPhone.length !== 10) return null;

  let localMatch: UserAccount | undefined;
  try {
    const existingRaw = localStorage.getItem(STORAGE_USERS_KEY);
    const existingList: UserAccount[] = existingRaw ? JSON.parse(existingRaw) : [];
    localMatch = existingList.find((u) => u.phone === cleanPhone);
  } catch {
    localMatch = undefined;
  }

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('phone', cleanPhone)
        .maybeSingle();

      if (!error && data) {
        const found: UserAccount = {
          id: String(data.id),
          name: String(data.name),
          phone: String(data.phone),
          role: data.role as 'worker' | 'employer',
          area: String(data.area || localMatch?.area || 'Majestic'),
          tradeOrBusiness: String(data.trade_or_business ?? localMatch?.tradeOrBusiness ?? ''),
          jobsCompleted:
            data.jobs_completed !== undefined && data.jobs_completed !== null
              ? Number(data.jobs_completed)
              : localMatch?.jobsCompleted ?? 0,
          weeklyEarned:
            data.weekly_earned !== undefined && data.weekly_earned !== null
              ? Number(data.weekly_earned)
              : localMatch?.weeklyEarned ?? 0,
          experience: String(data.experience || localMatch?.experience || 'New'),
          expectedWage:
            data.expected_wage !== undefined && data.expected_wage !== null
              ? Number(data.expected_wage)
              : localMatch?.expectedWage ?? 700,
          paymentPreference: String(
            data.payment_preference || localMatch?.paymentPreference || 'Evening UPI'
          ),
          verified:
            data.verified !== undefined && data.verified !== null
              ? Boolean(data.verified)
              : localMatch?.verified ?? true,
          rating:
            data.rating !== undefined && data.rating !== null
              ? Number(data.rating)
              : localMatch?.rating ?? null,
          created_at: String(data.created_at),
        };
        setStoredCurrentUser(found);
        return found;
      }
    } catch {
      // Fall back to local match
    }
  }

  if (localMatch) {
    setStoredCurrentUser(localMatch);
    return localMatch;
  }
  return null;
}

export async function upsertUserAccount(params: {
  name: string;
  phone: string;
  role: 'worker' | 'employer';
  area?: string;
  tradeOrBusiness?: string;
  jobsCompleted?: number;
  weeklyEarned?: number;
  experience?: string;
  expectedWage?: number;
  paymentPreference?: string;
  verified?: boolean;
  rating?: number | null;
}): Promise<UserAccount> {
  const cleanPhone = params.phone.replace(/\D/g, '').slice(-10) || params.phone.trim();
  const cleanName = params.name.trim().replace(/[.。,]+$/, '') || 'New User';

  let existingLocal: UserAccount | undefined;
  try {
    const existingRaw = localStorage.getItem(STORAGE_USERS_KEY);
    const existingList: UserAccount[] = existingRaw ? JSON.parse(existingRaw) : [];
    existingLocal = existingList.find((u) => u.phone === cleanPhone);
  } catch {
    existingLocal = undefined;
  }

  const resolvedJobsCompleted =
    params.jobsCompleted !== undefined
      ? params.jobsCompleted
      : existingLocal?.jobsCompleted ?? 0;

  const mergedMeta = {
    area:
      (params.area ?? existingLocal?.area ?? 'Majestic')
        .replace(/,\s*(Tumakuru|Bengaluru)/gi, '')
        .trim() || 'Majestic',
    tradeOrBusiness: (params.tradeOrBusiness ?? existingLocal?.tradeOrBusiness ?? '').replace(/[.。,]+$/, ''),
    jobsCompleted: resolvedJobsCompleted,
    weeklyEarned:
      params.weeklyEarned !== undefined
        ? params.weeklyEarned
        : existingLocal?.weeklyEarned ?? 0,
    experience: params.experience ?? existingLocal?.experience ?? (resolvedJobsCompleted > 0 ? '2+ years' : 'New'),
    expectedWage:
      params.expectedWage !== undefined
        ? params.expectedWage
        : existingLocal?.expectedWage ?? 700,
    paymentPreference: params.paymentPreference ?? existingLocal?.paymentPreference ?? 'Evening UPI',
    verified: params.verified ?? existingLocal?.verified ?? true,
    rating:
      params.rating !== undefined
        ? params.rating
        : existingLocal?.rating !== undefined
        ? existingLocal.rating
        : resolvedJobsCompleted > 0
        ? 4.8
        : null,
  };

  let savedUser: UserAccount = {
    id: existingLocal?.id || `local-${cleanPhone}`,
    name: cleanName,
    phone: cleanPhone,
    role: params.role,
    ...mergedMeta,
    created_at: existingLocal?.created_at || new Date().toISOString(),
  };

  if (supabase) {
    try {
      const fullUserPayload = {
        name: cleanName,
        phone: cleanPhone,
        role: params.role,
        area: mergedMeta.area,
        trade_or_business: mergedMeta.tradeOrBusiness,
        jobs_completed: mergedMeta.jobsCompleted,
        weekly_earned: mergedMeta.weeklyEarned,
        experience: mergedMeta.experience,
        expected_wage: mergedMeta.expectedWage,
        payment_preference: mergedMeta.paymentPreference,
        verified: mergedMeta.verified,
        rating: mergedMeta.rating,
      };

      let result = await supabase
        .from('users')
        .upsert(fullUserPayload, { onConflict: 'phone' })
        .select()
        .single();

      // Graceful fallback if remote Supabase users table has not yet run latest ALTER TABLE migration
      if (result.error) {
        result = await supabase
          .from('users')
          .upsert(
            {
              name: cleanName,
              phone: cleanPhone,
              role: params.role,
            },
            { onConflict: 'phone' }
          )
          .select()
          .single();
      }

      if (!result.error && result.data) {
        const row = result.data;
        savedUser = {
          id: String(row.id),
          name: String(row.name),
          phone: String(row.phone),
          role: row.role as 'worker' | 'employer',
          area: String(row.area || mergedMeta.area),
          tradeOrBusiness: String(row.trade_or_business ?? mergedMeta.tradeOrBusiness),
          jobsCompleted:
            row.jobs_completed !== undefined && row.jobs_completed !== null
              ? Number(row.jobs_completed)
              : mergedMeta.jobsCompleted,
          weeklyEarned:
            row.weekly_earned !== undefined && row.weekly_earned !== null
              ? Number(row.weekly_earned)
              : mergedMeta.weeklyEarned,
          experience: String(row.experience || mergedMeta.experience),
          expectedWage:
            row.expected_wage !== undefined && row.expected_wage !== null
              ? Number(row.expected_wage)
              : mergedMeta.expectedWage,
          paymentPreference: String(row.payment_preference || mergedMeta.paymentPreference),
          verified:
            row.verified !== undefined && row.verified !== null
              ? Boolean(row.verified)
              : mergedMeta.verified,
          rating:
            row.rating !== undefined && row.rating !== null
              ? Number(row.rating)
              : mergedMeta.rating,
          created_at: String(row.created_at),
        };
      }
    } catch {
      // Fallback gracefully to localStorage if users table is not yet created
    }
  }

  try {
    const existingRaw = localStorage.getItem(STORAGE_USERS_KEY);
    const existing: UserAccount[] = existingRaw ? JSON.parse(existingRaw) : [];
    const filtered = existing.filter((u) => u.phone !== cleanPhone);
    localStorage.setItem(STORAGE_USERS_KEY, JSON.stringify([savedUser, ...filtered]));
  } catch {
    // Ignore storage errors
  }

  setStoredCurrentUser(savedUser);
  return savedUser;
}

// ================= JOBS (Supabase + Realtime + localStorage fallback) =================

export async function fetchAllJobs(): Promise<Job[]> {
  let localCustomJobs: Job[] = [];
  try {
    const raw = localStorage.getItem(STORAGE_JOBS_KEY);
    if (raw) localCustomJobs = JSON.parse(raw) as Job[];
  } catch {
    localCustomJobs = [];
  }

  let liveJobs: Job[] = [];

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('jobs')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && data && data.length > 0) {
        liveJobs = data.map((row) => normalizeJobRow(row as Record<string, unknown>));
      }
    } catch {
      // Fall back to seed + localStorage
    }
  }

  const seenIds = new Set(liveJobs.map((j) => j.id));
  const seenTitles = new Set(liveJobs.map((j) => j.titleEnglish.trim().toLowerCase()));
  const mergedLocal = localCustomJobs.filter(
    (j) => !seenIds.has(j.id) && !seenTitles.has(j.titleEnglish.trim().toLowerCase())
  );
  mergedLocal.forEach((j) => {
    seenIds.add(j.id);
    seenTitles.add(j.titleEnglish.trim().toLowerCase());
  });

  const mergedSeeds = INITIAL_BENGALURU_JOBS.filter(
    (j) => !seenIds.has(j.id) && !seenTitles.has(j.titleEnglish.trim().toLowerCase())
  );

  return [...liveJobs, ...mergedLocal, ...mergedSeeds];
}

export async function createJobRecord(params: {
  title: string;
  area: string;
  wage: number;
  workersCount: number;
  employerName?: string;
  employerPhone?: string;
  category?: string;
}): Promise<Job> {
  const areaMeta = resolveAreaMeta(params.area);
  const employerName = params.employerName?.trim() || 'Local Business';
  const employerPhone = params.employerPhone?.trim() || '+91 98450 55443';

  let createdJob: Job = {
    id: `job-${Date.now()}`,
    titleKannada: params.title,
    titleHindi: params.title,
    titleEnglish: params.title,
    category: params.category || 'General',
    wage: Number(params.wage),
    wageUnit: '/day',
    shiftTime: 'Today · Immediate Start',
    slotsLeft: Number(params.workersCount || 1),
    location: params.area,
    areaTag: areaMeta.areaTag,
    distanceKm: areaMeta.distanceKm,
    commuteNote: areaMeta.commute,
    pincode: areaMeta.pincode || '560009',
    employer: employerName,
    ownerName: employerName,
    verifiedEmployer: true,
    phone: employerPhone,
    timeAgo: 'Just now',
    urgency: 'Immediate',
    paymentMode: 'Evening UPI',
    description: `${params.workersCount} worker(s) needed in ${params.area}. Direct owner connection.`,
    descriptionKannada: `${params.area} ಬಳಿ ${params.workersCount} ಕೆಲಸಗಾರರು ಬೇಕಾಗಿದ್ದಾರೆ. ದಿನಕ್ಕೆ ₹${params.wage}.`,
    latLng: areaMeta.latLng,
  };

  if (supabase) {
    try {
      // Primary insert supporting full schema
      const fullPayload = {
        title: params.title,
        title_kannada: params.title,
        title_hindi: params.title,
        title_english: params.title,
        category: params.category || 'General',
        wage: Number(params.wage),
        wage_unit: '/day',
        shift_time: 'Today · Immediate Start',
        workers_count: Number(params.workersCount || 1),
        slots_left: Number(params.workersCount || 1),
        area: params.area,
        location: params.area,
        area_tag: areaMeta.areaTag,
        distance_km: areaMeta.distanceKm,
        commute_note: areaMeta.commute,
        employer_name: employerName,
        employer: employerName,
        owner_name: employerName,
        employer_phone: employerPhone,
        phone: employerPhone,
        payment_mode: 'Evening UPI',
        status: 'open',
        description: createdJob.description,
        description_kannada: createdJob.descriptionKannada,
        lat: areaMeta.latLng[0],
        lng: areaMeta.latLng[1],
      };

      let result = await supabase.from('jobs').insert(fullPayload).select().single();

      // Fallback insert if live Supabase table still uses earlier columns only
      if (result.error) {
        result = await supabase
          .from('jobs')
          .insert({
            title_kannada: params.title,
            title_hindi: params.title,
            title_english: params.title,
            category: params.category || 'General',
            wage: Number(params.wage),
            wage_unit: '/day',
            shift_time: 'Today · Immediate Start',
            slots_left: Number(params.workersCount || 1),
            location: params.area,
            area_tag: areaMeta.areaTag,
            commute_note: areaMeta.commute,
            employer: employerName,
            owner_name: employerName,
            phone: employerPhone,
            payment_mode: 'Evening UPI',
            description: createdJob.description,
            description_kannada: createdJob.descriptionKannada,
            lat: areaMeta.latLng[0],
            lng: areaMeta.latLng[1],
          })
          .select()
          .single();
      }

      if (!result.error && result.data) {
        createdJob = normalizeJobRow(result.data as Record<string, unknown>);
      }
    } catch {
      // Fallback to localStorage below
    }
  }

  try {
    const raw = localStorage.getItem(STORAGE_JOBS_KEY);
    const existing: Job[] = raw ? JSON.parse(raw) : [];
    const updated = [createdJob, ...existing.filter((j) => j.id !== createdJob.id)];
    localStorage.setItem(STORAGE_JOBS_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage errors
  }

  return createdJob;
}

export function subscribeToJobsRealtime(onNewJob: (job: Job) => void): () => void {
  const client = supabase;
  if (!client) return () => {};

  const channel: RealtimeChannel = client
    .channel('kelsa-jobs-realtime')
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'jobs' },
      (payload) => {
        if (payload.new) {
          onNewJob(normalizeJobRow(payload.new as Record<string, unknown>));
        }
      }
    )
    .subscribe();

  return () => {
    client.removeChannel(channel);
  };
}
