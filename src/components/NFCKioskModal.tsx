import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CheckCircle2,
  Clock,
  CreditCard,
  Lock,
  MapPin,
  PhoneCall,
  Radio,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Unlock,
  Volume2,
  X,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { Job } from '../services/jobService';
import { SupportedLang, speakWithVoiceOrFallback } from '../services/voiceService';
import { reportTelemetryAction } from '../services/telemetryService';

export const NFC_KIOSK_RELAY_TOPIC = 'kelsa-mitra-nfc-ca2d519f';

interface KioskWorker {
  id: string;
  name: string;
  nameKannada: string;
  skill: string;
  skillKannada: string;
  phone: string;
  rating: number;
  gigsCompleted: number;
}

interface KioskTapData {
  tapId: string;
  uid: string;
  kioskId: string;
  timestamp: string;
  worker: KioskWorker;
}

const LOCAL_UID_MAP: Record<string, KioskWorker> = {
  '74:EF:FE:06': {
    id: 'w-sudeep',
    name: 'SUDEEP',
    nameKannada: 'ಸುದೀಪ್',
    skill: 'Multi-Trade Shift Worker',
    skillKannada: 'ಬಹು-ಕೌಶಲ್ಯ ದಿನಗೂಲಿ ಕೆಲಸಗಾರ',
    phone: '+91 98456 12390',
    rating: 4.9,
    gigsCompleted: 18,
  },
  '04:A2:3B:C2': {
    id: 'w-sudeep',
    name: 'SUDEEP',
    nameKannada: 'ಸುದೀಪ್',
    skill: 'Multi-Trade Shift Worker',
    skillKannada: 'ಬಹು-ಕೌಶಲ್ಯ ದಿನಗೂಲಿ ಕೆಲಸಗಾರ',
    phone: '+91 98456 12390',
    rating: 4.9,
    gigsCompleted: 18,
  },
  'DE:4F:88:12': {
    id: 'w2',
    name: 'Lakshmiamma',
    nameKannada: 'ಲಕ್ಷ್ಮಮ್ಮ',
    skill: 'Cook & Catering Helper',
    skillKannada: 'ಅಡುಗೆ ಮತ್ತು ಕಲ್ಯಾಣ ಮಂಟಪ ಸಹಾಯಕಿ',
    phone: '+91 98860 33445',
    rating: 4.8,
    gigsCompleted: 215,
  },
  '1A:92:BC:44': {
    id: 'w3',
    name: 'Manjunath Swamy',
    nameKannada: 'ಮಂಜುನಾಥ ಸ್ವಾಮಿ',
    skill: 'Electrician & Motor Tech',
    skillKannada: 'ಎಲೆಕ್ಟ್ರಿಷಿಯನ್ ಮತ್ತು ಮೋಟಾರ್ ವೈಂಡಿಂಗ್',
    phone: '+91 97420 55667',
    rating: 4.9,
    gigsCompleted: 98,
  },
  '88:3B:11:9E': {
    id: 'w4',
    name: 'Rafiq Ahmed',
    nameKannada: 'ರಫೀಕ್ ಅಹ್ಮದ್',
    skill: 'Arc Welder & Fabricator',
    skillKannada: 'ಆರ್ಕ್ ವೆಲ್ಡರ್ ಮತ್ತು ಲೋಡಿಂಗ್',
    phone: '+91 98451 77889',
    rating: 4.7,
    gigsCompleted: 164,
  },
};

function resolveLocalWorker(uid: string): KioskWorker {
  const cleanUid = uid.trim().toUpperCase();
  return (
    LOCAL_UID_MAP[cleanUid] || {
      id: `w-nfc-${cleanUid.replace(/[^A-Z0-9]/g, '').slice(0, 8)}`,
      name: `Worker (${cleanUid.slice(0, 8)})`,
      nameKannada: `ಕೆಲಸಗಾರ (${cleanUid.slice(0, 8)})`,
      skill: 'General Helper & Loader',
      skillKannada: 'ಸಾಮಾನ್ಯ ಸಹಾಯಕ ಮತ್ತು ಲೋಡರ್',
      phone: '+91 98450 55443',
      rating: 4.8,
      gigsCompleted: 24,
    }
  );
}

interface NFCKioskModalProps {
  isOpen: boolean;
  lang: SupportedLang;
  jobs: Job[];
  appliedJobIds: string[];
  onClose: () => void;
  onChangeLang?: (lang: SupportedLang) => void;
  onAcceptShift: (job: Job, workerPhone: string) => void;
}

export default function NFCKioskModal({
  isOpen,
  lang,
  jobs,
  appliedJobIds,
  onClose,
  onChangeLang,
  onAcceptShift,
}: NFCKioskModalProps) {
  const [activeTap, setActiveTap] = useState<KioskTapData | null>(null);
  const [simulating, setSimulating] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const lastTapIdRef = useRef<string | null>(null);
  const mountTimeSecRef = useRef<number>(Math.floor(Date.now() / 1000));
  const mountTimeMsRef = useRef<number>(Date.now());
  const secretTapTimesRef = useRef<number[]>([]);

  const triggerTapFeedback = (tap: KioskTapData) => {
    if (lastTapIdRef.current === tap.tapId) return;
    lastTapIdRef.current = tap.tapId;
    setActiveTap(tap);
    setSearchQuery('');
    setSelectedCategory('All');
    confetti({ particleCount: 75, spread: 80, origin: { y: 0.6 } });

    const greeting =
      lang === 'kn'
        ? `ನಮಸ್ಕಾರ ${tap.worker.nameKannada}. ಕಿಯೋಸ್ಕ್ ಅನ್‌ಲಾಕ್ ಆಗಿದೆ, ಎಲ್ಲಾ ಕೆಲಸಗಳು ಪರದೆಯ ಮೇಲೆ ಇವೆ.`
        : lang === 'hi'
        ? `नमस्ते ${tap.worker.name}। कियोस्क अनलॉक हो गया है, सभी काम स्क्रीन पर हैं।`
        : `Namaskara ${tap.worker.name}. Kiosk unlocked — all available shifts are ready on screen.`;
    void speakWithVoiceOrFallback(greeting, lang);
  };

  useEffect(() => {
    if (!isOpen) return;
    const nowMs = Date.now();
    mountTimeMsRef.current = nowMs;
    mountTimeSecRef.current = Math.floor(nowMs / 1000) - 2;
    setActiveTap(null);

    const pollInterval = window.setInterval(async () => {
      try {
        const res = await fetch('/api/nfc/tap');
        if (!res.ok) return;
        const data = (await res.json()) as { success?: boolean; latestTap?: KioskTapData | null };
        if (data?.success && data.latestTap && data.latestTap.tapId !== lastTapIdRef.current) {
          const tapTimeMs = new Date(data.latestTap.timestamp).getTime();
          if (Number.isFinite(tapTimeMs) && tapTimeMs < mountTimeMsRef.current - 1500) {
            lastTapIdRef.current = data.latestTap.tapId;
            return;
          }
          triggerTapFeedback(data.latestTap);
        }
      } catch {
        // Ignore transient poll errors
      }
    }, 1500);

    let eventSource: EventSource | null = null;
    try {
      eventSource = new EventSource(`https://ntfy.sh/${NFC_KIOSK_RELAY_TOPIC}/sse`);
      eventSource.onmessage = (ev) => {
        try {
          const parsed = JSON.parse(ev.data) as {
            id?: string;
            time?: number;
            event?: string;
            message?: string;
          };
          if (parsed.event !== 'message' || !parsed.message) return;
          if (parsed.time && parsed.time < mountTimeSecRef.current) return;

          let uid = parsed.message.trim();
          let kioskId = 'Kelsa-TeaStall-Kiosk-1';
          if (uid.startsWith('{')) {
            const payload = JSON.parse(uid) as { uid?: string; kioskId?: string };
            uid = (payload.uid || '').trim();
            if (payload.kioskId) kioskId = payload.kioskId;
          }
          if (!uid) return;

          const cleanUid = uid.toUpperCase();
          const tap: KioskTapData = {
            tapId: parsed.id || `sse-${Date.now()}`,
            uid: cleanUid,
            kioskId,
            timestamp: new Date().toISOString(),
            worker: resolveLocalWorker(cleanUid),
          };
          reportTelemetryAction({
            action: 'Hardware: NFC Card Tap',
            method: 'NFC',
            durationMs: 14,
            statusCode: 200,
            ok: true,
            detail: `${tap.worker.name} · ${cleanUid}`,
          });
          triggerTapFeedback(tap);
        } catch {
          // Ignore malformed relay messages
        }
      };
    } catch {
      // Ignore EventSource construction errors
    }

    return () => {
      window.clearInterval(pollInterval);
      if (eventSource) eventSource.close();
    };
  }, [isOpen, lang]);

  const handleSimulateTap = async (uid: string = '74:EF:FE:06') => {
    if (simulating) return;
    setSimulating(true);
    try {
      const res = await fetch('/api/nfc/tap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid, kioskId: 'Kelsa-TeaStall-Kiosk-1' }),
      });
      const data = (await res.json()) as KioskTapData & { success?: boolean };
      if (data?.success && data.worker) {
        triggerTapFeedback(data);
        return;
      }
    } catch {
      // Fall back to local resolution below
    } finally {
      setSimulating(false);
    }

    triggerTapFeedback({
      tapId: `sim-${Date.now()}`,
      uid,
      kioskId: 'Kelsa-TeaStall-Kiosk-1',
      timestamp: new Date().toISOString(),
      worker: resolveLocalWorker(uid),
    });
  };

  // Secret 3-tap trigger on the bouncing NFC SVG icon
  const handleHiddenIconTap = () => {
    const now = Date.now();
    const recent = secretTapTimesRef.current.filter((t) => now - t <= 2200);
    recent.push(now);
    secretTapTimesRef.current = recent;
    if (recent.length >= 3) {
      secretTapTimesRef.current = [];
      void handleSimulateTap('74:EF:FE:06');
    }
  };

  if (!isOpen) return null;

  const kioskCategories = ['All', ...Array.from(new Set(jobs.map((j) => j.category)))];
  const visibleJobs = jobs.filter((job) => {
    if (selectedCategory !== 'All' && job.category !== selectedCategory) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const hay = `${job.titleEnglish} ${job.titleKannada} ${job.titleHindi} ${job.areaTag} ${job.employer} ${job.category}`.toLowerCase();
      return hay.includes(q);
    }
    return true;
  });

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 w-screen h-screen bg-[#FAF8F5] flex flex-col overflow-hidden select-none">
        {/* Standalone Hardware Kiosk Terminal Header */}
        <header className="bg-[#14171A] text-white px-4 sm:px-6 py-2.5 flex items-center justify-between gap-4 border-b border-stone-800 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500 text-[#14171A] flex items-center justify-center shrink-0">
              <CreditCard className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold leading-tight truncate">
                {lang === 'kn'
                  ? 'ಕೆಲಸ ಮಿತ್ರ NFC ಕಿಯೋಸ್ಕ್ ಟರ್ಮಿನಲ್'
                  : lang === 'hi'
                  ? 'केल्सा मित्र NFC कियोस्क टर्मिनल'
                  : 'KELSA Mitra NFC Kiosk Terminal'}
              </h2>
              <p className="text-[11px] font-semibold flex items-center gap-1.5 mt-0.5 whitespace-nowrap">
                {activeTap ? (
                  <>
                    <Unlock className="w-3 h-3 text-emerald-400 shrink-0" />
                    <span className="text-emerald-400">
                      Unlocked · {activeTap.worker.name} ({activeTap.uid})
                    </span>
                  </>
                ) : (
                  <>
                    <Radio className="w-3 h-3 text-amber-400 animate-pulse shrink-0" />
                    <span className="text-amber-300">
                      Locked · PN532 Sensor Ready · Majestic Tea Stall #1
                    </span>
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onChangeLang && (
              <div className="flex items-center bg-stone-800 rounded-xl p-0.5 border border-stone-700">
                {(['kn', 'hi', 'en'] as SupportedLang[]).map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => onChangeLang(l)}
                    className={`min-h-[36px] px-2.5 rounded-lg text-[11px] font-bold transition cursor-pointer whitespace-nowrap ${
                      lang === l
                        ? 'bg-amber-500 text-[#14171A]'
                        : 'text-stone-300 hover:text-white'
                    }`}
                  >
                    {l === 'kn' ? 'ಕನ್ನಡ' : l === 'hi' ? 'हिंदी' : 'EN'}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Exit Kiosk"
              className="min-h-[40px] min-w-[40px] p-2 rounded-xl bg-white/10 hover:bg-white/20 text-stone-300 hover:text-white flex items-center justify-center transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* LOCKED STATE vs UNLOCKED FULL WORKSPACE */}
        {!activeTap ? (
          /* LOCKED KIOSK SCREEN: No jobs shown until NFC sensor detects card */
          <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 gap-4 p-4 sm:p-6 overflow-y-auto md:overflow-hidden">
            {/* Left/Main Panel: Locked NFC Sensor Waiting Screen */}
            <div className="md:col-span-7 bg-white rounded-3xl border-2 border-dashed border-amber-300 p-5 sm:p-8 flex flex-col items-center justify-center text-center gap-4">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-stone-500 uppercase tracking-widest">
                <Lock className="w-3.5 h-3.5 text-[#EA580C]" />
                <span>Kiosk Locked</span>
              </div>

              <div className="space-y-1">
                <h3 className="text-2xl sm:text-4xl font-black tracking-tight text-[#14171A] leading-none">
                  Welcome to <span className="text-[#EA580C]">NAMA MITRA</span>
                </h3>
                <p className="text-lg sm:text-2xl font-extrabold text-stone-700 leading-snug">
                  ನಮ್ಮ ಮಿತ್ರಗೆ ಸ್ವಾಗತ
                </p>
              </div>

              <button
                type="button"
                onClick={handleHiddenIconTap}
                aria-label="NFC Card Sensor"
                className="w-20 h-20 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-[#EA580C] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 my-1"
              >
                <CreditCard className="w-10 h-10 animate-bounce" />
              </button>

              <div className="space-y-1 max-w-md">
                <p className="text-xl sm:text-3xl font-black tracking-wide uppercase text-[#14171A] leading-tight">
                  TAP YOUR CARD
                </p>
                <p className="text-sm sm:text-base font-bold text-[#EA580C]">
                  ನಿಮ್ಮ ಕಾರ್ಡ್ ಟ್ಯಾಪ್ ಮಾಡಿ
                </p>
                <p className="text-xs text-stone-500 pt-1">
                  Hold your NFC card over the PN532 sensor to view &amp; apply for jobs.
                </p>
              </div>
            </div>

            {/* Right Panel: Local Street Kiosk Partner / Ad Board */}
            <aside className="md:col-span-5 bg-[#14171A] text-white rounded-3xl p-6 flex flex-col justify-between gap-4 border border-stone-800">
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs font-bold text-amber-400">
                  <span className="inline-flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 shrink-0" />
                    <span>Namma Bengaluru Partner Ad</span>
                  </span>
                  <span className="text-stone-400">0% Commission</span>
                </div>

                <h4 className="text-xl font-extrabold leading-snug text-white">
                  {lang === 'kn'
                    ? 'ಒಂದು ಟ್ಯಾಪ್ — ಇಂದಿನ ಕೆಲಸ, ಸಂಜೆಯೇ ಸಂಬಳ!'
                    : lang === 'hi'
                    ? 'एक टैप — आज का काम, शाम को भुगतान!'
                    : 'One Card Tap — Daily Work & Same-Evening UPI Pay'}
                </h4>

                <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
                  {lang === 'kn'
                    ? 'ಮೆಜೆಸ್ಟಿಕ್, ಚಿಕ್ಕಪೇಟೆ, ಜಯನಗರ, ಪೀಣ್ಯ ಮತ್ತು ಯಶವಂತಪುರದ ಸ್ಥಳೀಯ ಮಾಲೀಕರೊಂದಿಗೆ ನೇರ ಸಂಪರ್ಕ. ಸ್ಮಾರ್ಟ್‌ಫೋನ್ ಅಗತ್ಯವಿಲ್ಲ.'
                    : lang === 'hi'
                    ? 'मैजेस्टिक, चिकपेट, जयनगर, पीन्या और यशवंतपुर के स्थानीय नियोक्ताओं से सीधा संपर्क। किसी स्मार्टफोन की जरूरत नहीं।'
                    : 'Direct verified jobs across Majestic, Chickpet, Jayanagar, Yeshwanthpur, Peenya, Indiranagar & KR Market. Zero middleman fees.'}
                </p>
              </div>

              <div className="pt-4 border-t border-stone-800 space-y-1.5 text-xs text-stone-400">
                <div className="flex items-center justify-between">
                  <span>Tea Stall Terminal ID</span>
                  <span className="font-mono text-stone-200">Kelsa-TeaStall-Kiosk-1</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Payment Guarantee</span>
                  <span className="text-emerald-400 font-bold">Evening UPI / Cash</span>
                </div>
              </div>
            </aside>
          </div>
        ) : (
          /* UNLOCKED REAL KIOSK VIEW: Worker Profile + Full Search/Filter + All Jobs + Apply/Call */
          <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 gap-3 sm:gap-4 p-3 sm:p-4 overflow-y-auto md:overflow-hidden">
            {/* Left Column: Unlocked Worker Card + Lock Button + Partner Strip */}
            <aside className="md:col-span-4 flex flex-col gap-3 min-h-0 md:overflow-y-auto">
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white rounded-2xl border border-emerald-200 p-4 space-y-3 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>NFC Verified · {activeTap.uid}</span>
                    </div>
                    <h3 className="text-xl font-extrabold text-[#14171A] leading-tight truncate">
                      {lang === 'kn' ? activeTap.worker.nameKannada : activeTap.worker.name}
                    </h3>
                    <p className="text-xs font-semibold text-stone-600 tabular-nums">
                      {activeTap.worker.phone}
                    </p>
                    <p className="text-[11px] text-stone-500">
                      {lang === 'kn' ? activeTap.worker.skillKannada : activeTap.worker.skill}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="inline-flex items-center gap-1 text-sm font-extrabold text-[#14171A] tabular-nums">
                      <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                      <span>{activeTap.worker.rating}</span>
                    </div>
                    <p className="text-[11px] text-stone-500 tabular-nums mt-0.5">
                      {activeTap.worker.gigsCompleted} shifts
                    </p>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-stone-100 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-stone-500 tabular-nums">
                    Applied: <strong className="text-[#059669]">{appliedJobIds.length}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const nowMs = Date.now();
                      mountTimeMsRef.current = nowMs;
                      mountTimeSecRef.current = Math.floor(nowMs / 1000);
                      lastTapIdRef.current = activeTap?.tapId ?? lastTapIdRef.current;
                      setActiveTap(null);
                    }}
                    className="min-h-[40px] px-3 rounded-xl bg-stone-100 hover:bg-stone-200 text-[#14171A] text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
                  >
                    <Lock className="w-3.5 h-3.5 text-[#EA580C]" />
                    <span>Lock / Next Worker</span>
                  </button>
                </div>
              </motion.div>

              <div className="bg-[#14171A] text-white rounded-2xl p-4 border border-stone-800 space-y-1 shrink-0">
                <div className="flex items-center justify-between text-[11px] font-bold text-amber-400">
                  <span>Kelsa Tea Stall Partner</span>
                  <span className="text-stone-400">Direct Connect</span>
                </div>
                <p className="text-xs font-bold text-stone-200 leading-snug">
                  Tap 1-Tap Accept on any shift or Call the owner directly.
                </p>
              </div>
            </aside>

            {/* Right Column: Full Interactive All-Jobs Marketplace View */}
            <section className="md:col-span-8 flex flex-col min-h-0 bg-white rounded-2xl border border-stone-200 p-3.5 sm:p-4">
              {/* Top Controls: Search + Read Aloud + Category Tabs */}
              <div className="space-y-2.5 pb-3 border-b border-stone-100 shrink-0">
                <div className="flex items-center justify-between gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={
                        lang === 'kn'
                          ? 'ಕೆಲಸ ಅಥವಾ ಏರಿಯಾ ಹುಡುಕಿ...'
                          : lang === 'hi'
                          ? 'काम या एरिया खोजें...'
                          : 'Search all jobs, skills, or area...'
                      }
                      className="w-full min-h-[40px] pl-9 pr-3 rounded-xl bg-stone-50 border border-stone-200 text-xs font-medium text-[#14171A] focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void speakWithVoiceOrFallback(
                        visibleJobs
                          .map((j, i) => `${i + 1}. ${j.titleEnglish}, ${j.wage} rupees at ${j.areaTag}`)
                          .join('. '),
                        lang
                      )
                    }
                    className="min-h-[40px] px-3 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#2563EB] text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Read All ({visibleJobs.length})</span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {kioskCategories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`min-h-[34px] px-3 rounded-lg text-[11px] font-bold transition cursor-pointer whitespace-nowrap shrink-0 ${
                        selectedCategory === cat
                          ? 'bg-[#14171A] text-white'
                          : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* All Jobs Scrollable List */}
              <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-stone-100 pt-1 pr-1">
                {visibleJobs.map((job) => {
                  const isAccepted = appliedJobIds.includes(job.id);
                  const title =
                    lang === 'kn'
                      ? job.titleKannada
                      : lang === 'hi'
                      ? job.titleHindi
                      : job.titleEnglish;

                  return (
                    <div
                      key={job.id}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-stone-500">
                          <span className="font-bold text-[#2563EB] inline-flex items-center gap-1">
                            <ShieldCheck className="w-3 h-3 shrink-0" />
                            <span>{job.employer}</span>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-[#EA580C] shrink-0" />
                            <span>{job.areaTag} ({job.distanceKm} km)</span>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3 text-stone-400 shrink-0" />
                            <span>{job.shiftTime}</span>
                          </span>
                        </div>
                        <p className="text-sm font-extrabold text-[#14171A] leading-snug">
                          {title}
                        </p>
                        <p className="text-[11px] text-stone-500 line-clamp-1">
                          {lang === 'kn' ? job.descriptionKannada : job.description}
                        </p>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                        <div className="sm:text-right">
                          <div className="text-base font-extrabold text-[#059669] tabular-nums">
                            ₹{job.wage}
                          </div>
                          <div className="text-[10px] text-stone-500 whitespace-nowrap">
                            {job.paymentMode}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              void speakWithVoiceOrFallback(
                                `${job.titleEnglish}. Wage ${job.wage} rupees. Location ${job.location}.`,
                                lang
                              )
                            }
                            aria-label={`Listen ${job.titleEnglish}`}
                            className="min-h-[44px] min-w-[44px] rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 flex items-center justify-center transition cursor-pointer"
                          >
                            <Volume2 className="w-4 h-4" />
                          </button>

                          <a
                            href={`tel:${job.phone.replace(/\s+/g, '')}`}
                            aria-label={`Call ${job.employer}`}
                            className="min-h-[44px] min-w-[44px] rounded-xl bg-stone-100 hover:bg-stone-200 text-[#14171A] flex items-center justify-center transition"
                          >
                            <PhoneCall className="w-4 h-4" />
                          </a>

                          <button
                            type="button"
                            disabled={isAccepted}
                            onClick={() => onAcceptShift(job, activeTap.worker.phone)}
                            className={`min-h-[44px] px-4 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                              isAccepted
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default'
                                : 'bg-[#F59E0B] hover:bg-[#EA580C] hover:text-white text-[#14171A]'
                            }`}
                          >
                            <span>
                              {isAccepted
                                ? 'Confirmed'
                                : lang === 'kn'
                                ? 'ಅರ್ಜಿ ಸಲ್ಲಿಸಿ'
                                : 'Apply Shift'}
                            </span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}
      </div>
    </AnimatePresence>
  );
}
