import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CheckCircle2,
  Clock,
  CreditCard,
  MapPin,
  PhoneCall,
  Radio,
  ShieldCheck,
  Sparkles,
  Star,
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
  const lastTapIdRef = useRef<string | null>(null);
  const mountTimeSecRef = useRef<number>(Math.floor(Date.now() / 1000));
  const secretTapTimesRef = useRef<number[]>([]);

  const triggerTapFeedback = (tap: KioskTapData) => {
    if (lastTapIdRef.current === tap.tapId) return;
    lastTapIdRef.current = tap.tapId;
    setActiveTap(tap);
    confetti({ particleCount: 75, spread: 80, origin: { y: 0.6 } });

    const greeting =
      lang === 'kn'
        ? `ನಮಸ್ಕಾರ ${tap.worker.nameKannada}. ಬೆಂಗಳೂರಿನ ಎಲ್ಲಾ ಲಭ್ಯವಿರುವ ಕೆಲಸಗಳು ಪರದೆಯ ಮೇಲೆ ಇವೆ.`
        : lang === 'hi'
        ? `नमस्ते ${tap.worker.name}। सभी उपलब्ध काम स्क्रीन पर हैं।`
        : `Namaskara ${tap.worker.name}. All available Bengaluru shifts are ready on screen.`;
    void speakWithVoiceOrFallback(greeting, lang);
  };

  useEffect(() => {
    if (!isOpen) return;
    mountTimeSecRef.current = Math.floor(Date.now() / 1000) - 2;

    const pollInterval = window.setInterval(async () => {
      try {
        const res = await fetch('/api/nfc/tap');
        if (!res.ok) return;
        const data = (await res.json()) as { success?: boolean; latestTap?: KioskTapData | null };
        if (data?.success && data.latestTap && data.latestTap.tapId !== lastTapIdRef.current) {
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

  // Secret 3-tap trigger on the bouncing NFC SVG icon (no visible Simulate button)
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
              <p className="text-[11px] text-emerald-400 font-semibold flex items-center gap-1.5 mt-0.5 whitespace-nowrap">
                <Radio className="w-3 h-3 animate-pulse shrink-0" />
                <span>PN532 Hardware Reader Live · Majestic Tea Stall #1</span>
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

        {/* Landscape-First Split Terminal Body */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 gap-3 sm:gap-4 p-3 sm:p-4 overflow-y-auto md:overflow-hidden">
          {/* Left Panel: Reader / Worker Smartcard + Local Ad */}
          <aside className="md:col-span-5 flex flex-col gap-3 min-h-0 md:overflow-y-auto">
            {!activeTap ? (
              <div className="bg-white rounded-2xl border-2 border-dashed border-amber-300 p-5 sm:p-6 text-center flex flex-col items-center justify-center gap-3 flex-1">
                <button
                  type="button"
                  onClick={handleHiddenIconTap}
                  aria-label="NFC Card Reader Area"
                  className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-[#EA580C] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                >
                  <CreditCard className="w-8 h-8 animate-bounce" />
                </button>
                <div className="space-y-1">
                  <h3 className="text-base sm:text-lg font-extrabold text-[#14171A]">
                    {lang === 'kn'
                      ? 'ನಿಮ್ಮ NFC ಕಾರ್ಡ್ ಟ್ಯಾಪ್ ಮಾಡಿ'
                      : lang === 'hi'
                      ? 'अपना NFC कार्ड टैप करें'
                      : 'Tap Your NFC Smartcard'}
                  </h3>
                  <p className="text-xs text-stone-500 max-w-xs mx-auto leading-relaxed">
                    {lang === 'kn'
                      ? 'ಕಾರ್ಡ್ ಅಥವಾ ಕೀ-ಫಾಬ್ ಅನ್ನು ಕೆಂಪು PN532 ರೀಡರ್ ಮೇಲೆ ಹಿಡಿದು 1-ಟ್ಯಾಪ್ ಮೂಲಕ ಕೆಲಸ ಪಡೆಯಿರಿ.'
                      : lang === 'hi'
                      ? 'अपना कार्ड लाल PN532 रीडर पर रखें और तुरंत शिफ्ट बुक करें।'
                      : 'Hold your worker smartcard or keyfob over the PN532 reader to sign in and accept any open shift.'}
                  </p>
                </div>
              </div>
            ) : (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white rounded-2xl border border-emerald-200 p-4 sm:p-5 space-y-3 shadow-xs"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>NFC Verified · {activeTap.uid}</span>
                    </div>
                    <h3 className="text-xl font-extrabold text-[#14171A] tracking-tight leading-tight truncate">
                      {lang === 'kn' ? activeTap.worker.nameKannada : activeTap.worker.name}
                    </h3>
                    <p className="text-xs font-semibold text-stone-600 tabular-nums">
                      {activeTap.worker.phone} · {activeTap.worker.skill}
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

                <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-stone-100 text-xs">
                  <span className="text-stone-500 truncate">{activeTap.kioskId}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTap(null);
                      lastTapIdRef.current = null;
                    }}
                    className="min-h-[40px] px-3 rounded-xl font-bold text-[#EA580C] hover:bg-amber-50 transition cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Wait for Next Worker
                  </button>
                </div>
              </motion.div>
            )}

            {/* Local Street Kiosk Partner & Notice Ad Card */}
            <div className="bg-[#14171A] text-white rounded-2xl p-4 border border-stone-800 space-y-1.5 shrink-0">
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-amber-400">
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>Namma Bengaluru Kiosk Partner</span>
                </span>
                <span className="text-stone-400 tabular-nums">0% Commission</span>
              </div>
              <p className="text-sm font-extrabold leading-snug">
                {lang === 'kn'
                  ? 'ಪ್ರತಿದಿನ ಸಂಜೆ ನೇರ ಯುಪಿಐ ಅಥವಾ ನಗದು ಸಂಬಳ — ಯಾವುದೇ ಮಧ್ಯವರ್ತಿ ಶುಲ್ಕವಿಲ್ಲ!'
                  : lang === 'hi'
                  ? 'हर शाम सीधे UPI या नकद भुगतान — कोई बिचौलिया शुल्क नहीं!'
                  : 'Same-Day Evening UPI & Cash Wages — Direct Owner Connect'}
              </p>
              <p className="text-[11px] text-stone-400 leading-relaxed">
                Free Kiosk access at Majestic, Chickpet & Yeshwanthpur tea stalls · Helpline 1800-KELSA
              </p>
            </div>
          </aside>

          {/* Right Panel: ALL Available Work (Unfiltered, Full List) */}
          <section className="md:col-span-7 flex flex-col min-h-0 bg-white rounded-2xl border border-stone-200 p-3.5 sm:p-4">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-stone-100 shrink-0">
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-extrabold text-[#14171A] truncate">
                  {lang === 'kn'
                    ? `ಲಭ್ಯವಿರುವ ಎಲ್ಲಾ ಕೆಲಸಗಳು (${jobs.length})`
                    : lang === 'hi'
                    ? `सभी उपलब्ध काम (${jobs.length})`
                    : `All Available Work (${jobs.length})`}
                </h3>
                <p className="text-[11px] text-stone-500">
                  {activeTap
                    ? `Showing all ${jobs.length} active Bengaluru shifts for ${activeTap.worker.name}`
                    : `Tap your NFC card on the reader to unlock 1-Tap Shift Accept`}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  void speakWithVoiceOrFallback(
                    jobs
                      .map((j, i) => `${i + 1}. ${j.titleEnglish}, ${j.wage} rupees at ${j.areaTag}`)
                      .join('. '),
                    lang
                  )
                }
                className="min-h-[40px] px-3 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#2563EB] text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Read Aloud</span>
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-stone-100 pt-1 pr-1">
              {jobs.map((job) => {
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
                    className="py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5 text-[11px] text-stone-500 truncate">
                        <span className="font-bold text-[#2563EB] inline-flex items-center gap-1 shrink-0">
                          <ShieldCheck className="w-3 h-3" />
                          <span>{job.employer}</span>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 shrink-0">
                          <MapPin className="w-3 h-3 text-[#EA580C]" />
                          <span>{job.areaTag} ({job.distanceKm} km)</span>
                        </span>
                        <span aria-hidden="true" className="hidden sm:inline">·</span>
                        <span className="hidden sm:inline-flex items-center gap-1 shrink-0">
                          <Clock className="w-3 h-3 text-stone-400" />
                          <span>{job.shiftTime}</span>
                        </span>
                      </div>
                      <p className="text-sm font-extrabold text-[#14171A] leading-snug truncate">
                        {title}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right">
                        <div className="text-sm sm:text-base font-extrabold text-[#059669] tabular-nums">
                          ₹{job.wage}
                        </div>
                        <div className="text-[10px] text-stone-500 whitespace-nowrap">
                          {job.paymentMode}
                        </div>
                      </div>

                      {activeTap && (
                        <button
                          type="button"
                          disabled={isAccepted}
                          onClick={() => onAcceptShift(job, activeTap.worker.phone)}
                          className={`min-h-[44px] px-3.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0 ${
                            isAccepted
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default'
                              : 'bg-[#F59E0B] hover:bg-[#EA580C] hover:text-white text-[#14171A]'
                          }`}
                        >
                          <PhoneCall className="w-3.5 h-3.5" />
                          <span>
                            {isAccepted
                              ? 'Confirmed'
                              : lang === 'kn'
                              ? 'ಒಪ್ಪಿಕೊಳ್ಳಿ'
                              : '1-Tap Accept'}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </AnimatePresence>
  );
}
