import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CheckCircle2,
  CreditCard,
  MapPin,
  PhoneCall,
  Radio,
  ShieldCheck,
  Star,
  Volume2,
  X,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { Job, calculateJobMatchScore } from '../services/jobService';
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
    id: 'w1',
    name: 'Ramesh Kumar',
    nameKannada: 'ರಮೇಶ್ ಕುಮಾರ್',
    skill: 'Mason & Plastering',
    skillKannada: 'ಗೌಂಡಿ ಮತ್ತು ಕಟ್ಟಡ ಕೆಲಸ',
    phone: '+91 94480 11223',
    rating: 4.9,
    gigsCompleted: 142,
  },
  '04:A2:3B:C2': {
    id: 'w1',
    name: 'Ramesh Kumar',
    nameKannada: 'ರಮೇಶ್ ಕುಮಾರ್',
    skill: 'Mason & Plastering',
    skillKannada: 'ಗೌಂಡಿ ಮತ್ತು ಕಟ್ಟಡ ಕೆಲಸ',
    phone: '+91 94480 11223',
    rating: 4.9,
    gigsCompleted: 142,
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
  onAcceptShift: (job: Job, workerPhone: string) => void;
}

export default function NFCKioskModal({
  isOpen,
  lang,
  jobs,
  appliedJobIds,
  onClose,
  onAcceptShift,
}: NFCKioskModalProps) {
  const [activeTap, setActiveTap] = useState<KioskTapData | null>(null);
  const [simulating, setSimulating] = useState(false);
  const lastTapIdRef = useRef<string | null>(null);
  const mountTimeSecRef = useRef<number>(Math.floor(Date.now() / 1000));

  const triggerTapFeedback = (tap: KioskTapData) => {
    if (lastTapIdRef.current === tap.tapId) return;
    lastTapIdRef.current = tap.tapId;
    setActiveTap(tap);
    confetti({ particleCount: 75, spread: 80, origin: { y: 0.6 } });

    const greeting =
      lang === 'kn'
        ? `ನಮಸ್ಕಾರ ${tap.worker.nameKannada}. ನಿಮ್ಮ ಹತ್ತಿರದ ಪ್ರಮುಖ ಕೆಲಸಗಳು ಪರದೆಯ ಮೇಲೆ ಇವೆ.`
        : lang === 'hi'
        ? `नमस्ते ${tap.worker.name}। आपके पास के बेहतरीन काम स्क्रीन पर हैं।`
        : `Namaskara ${tap.worker.name}. Your top matched shifts nearby are ready on screen.`;
    void speakWithVoiceOrFallback(greeting, lang);
  };

  useEffect(() => {
    if (!isOpen) return;
    mountTimeSecRef.current = Math.floor(Date.now() / 1000) - 2;

    // 1. Poll local/Vercel API /api/nfc/tap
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

    // 2. Listen to public ntfy SSE relay so ESP32 works directly with AI Studio preview too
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

  if (!isOpen) return null;

  const recommendedJobs = activeTap
    ? [...jobs]
        .sort(
          (a, b) =>
            calculateJobMatchScore(b, activeTap.worker.skill) -
            calculateJobMatchScore(a, activeTap.worker.skill)
        )
        .slice(0, 3)
    : [];

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-5">
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          className="bg-[#FAF8F5] w-full max-w-lg rounded-3xl shadow-2xl border border-stone-200 overflow-hidden max-h-[92vh] flex flex-col"
        >
          {/* Kiosk Header */}
          <div className="bg-[#14171A] text-white px-5 py-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-500 text-[#14171A] flex items-center justify-center shrink-0">
                <CreditCard className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-extrabold leading-tight">
                  {lang === 'kn'
                    ? 'ಕೆಲಸ ಮಿತ್ರ NFC ಕಿಯೋಸ್ಕ್'
                    : lang === 'hi'
                    ? 'केल्सा मित्र NFC कियोस्क'
                    : 'KELSA Mitra NFC Kiosk'}
                </h2>
                <p className="text-[11px] text-emerald-400 font-semibold flex items-center gap-1.5 mt-0.5">
                  <Radio className="w-3 h-3 animate-pulse" />
                  <span>Live Reader Ready · No Phone Needed</span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Kiosk"
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Kiosk Body */}
          <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
            {!activeTap ? (
              <div className="bg-white rounded-2xl border-2 border-dashed border-amber-300 p-6 sm:p-8 text-center space-y-4">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-[#EA580C]">
                  <CreditCard className="w-8 h-8 animate-bounce" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-lg font-extrabold text-[#14171A]">
                    {lang === 'kn'
                      ? 'ನಿಮ್ಮ NFC ಕಾರ್ಡ್ ಅಥವಾ ಕೀ-ಫಾಬ್ ಟ್ಯಾಪ್ ಮಾಡಿ'
                      : lang === 'hi'
                      ? 'अपना NFC कार्ड या की-फॉब टैप करें'
                      : 'Tap Your NFC Card or Keyfob'}
                  </h3>
                  <p className="text-xs text-stone-500 max-w-sm mx-auto leading-relaxed">
                    Hold your smartcard or blue keyfob over the red PN532 reader to view matched daily jobs and accept with one tap.
                  </p>
                </div>

                <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={simulating}
                    onClick={() => handleSimulateTap('74:EF:FE:06')}
                    className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded-xl bg-[#F59E0B] hover:bg-[#EA580C] hover:text-white text-[#14171A] text-xs font-extrabold transition cursor-pointer"
                  >
                    Simulate Tap (74:EF:FE:06)
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Identified Worker Card */}
                <div className="bg-white rounded-2xl border border-emerald-200 p-4 shadow-xs space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        NFC Verified · {activeTap.uid}
                      </span>
                      <h3 className="text-lg font-extrabold text-[#14171A] leading-tight">
                        {lang === 'kn' ? activeTap.worker.nameKannada : activeTap.worker.name}
                      </h3>
                      <p className="text-xs font-semibold text-stone-600">
                        {lang === 'kn' ? activeTap.worker.skillKannada : activeTap.worker.skill}
                      </p>
                    </div>
                    <div className="text-right text-xs">
                      <div className="inline-flex items-center gap-1 font-extrabold text-[#14171A]">
                        <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                        {activeTap.worker.rating}
                      </div>
                      <p className="text-[11px] text-stone-500 mt-0.5">
                        {activeTap.worker.gigsCompleted} shifts
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-stone-100 text-[11px] text-stone-500">
                    <span>{activeTap.kioskId}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTap(null);
                        lastTapIdRef.current = null;
                      }}
                      className="font-bold text-[#EA580C] hover:underline cursor-pointer"
                    >
                      Wait for Next Worker
                    </button>
                  </div>
                </div>

                {/* Top 3 Weighted Matched Jobs */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-stone-500">
                      Top Recommended Shifts
                    </h4>
                    <button
                      type="button"
                      onClick={() =>
                        void speakWithVoiceOrFallback(
                          recommendedJobs
                            .map((j, i) => `${i + 1}. ${j.titleEnglish}, ${j.wage} rupees at ${j.areaTag}`)
                            .join('. '),
                          lang
                        )
                      }
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#2563EB] hover:underline cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      Read Aloud
                    </button>
                  </div>

                  {recommendedJobs.map((job) => {
                    const score = calculateJobMatchScore(job, activeTap.worker.skill);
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
                        className="bg-white rounded-2xl border border-stone-200 p-3.5 space-y-2.5 shadow-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-[11px] text-stone-500">
                              <span>{score}</span>
                              <span>·</span>
                              <span className="font-bold text-[#2563EB] inline-flex items-center gap-1 truncate">
                                <ShieldCheck className="w-3 h-3 shrink-0" />
                                {job.employer}
                              </span>
                            </div>
                            <p className="text-sm font-extrabold text-[#14171A] mt-0.5 leading-snug">
                              {title}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="text-base font-extrabold text-[#059669] tabular-nums">
                              ₹{job.wage}
                            </div>
                            <span className="text-[10px] text-stone-500">{job.paymentMode}</span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-stone-100">
                          <span className="text-[11px] font-semibold text-stone-600 inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-[#EA580C]" />
                            {job.distanceKm} km · {job.areaTag}
                          </span>
                          <button
                            type="button"
                            disabled={isAccepted}
                            onClick={() => onAcceptShift(job, activeTap.worker.phone)}
                            className={`min-h-[40px] px-4 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer ${
                              isAccepted
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default'
                                : 'bg-[#F59E0B] hover:bg-[#EA580C] hover:text-white text-[#14171A]'
                            }`}
                          >
                            <PhoneCall className="w-3.5 h-3.5" />
                            <span>
                              {isAccepted
                                ? 'Shift Confirmed'
                                : lang === 'kn'
                                ? 'ಶಿಫ್ಟ್ ಒಪ್ಪಿಕೊಳ್ಳಿ'
                                : '1-Tap Accept'}
                            </span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
