import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  PhoneCall,
  PhoneOff,
  X,
  Volume2,
  CheckCircle2,
  ShieldCheck,
  Radio,
  RotateCcw,
  User,
} from 'lucide-react';
import { Job, submitShiftApplication } from '../services/jobService';
import {
  SupportedLang,
  VoiceProvider,
  speakWithVoiceOrFallback,
  stopBrowserSpeech,
} from '../services/voiceService';

interface IVRCallSimulatorModalProps {
  isOpen: boolean;
  lang: SupportedLang;
  jobs: Job[];
  callerPhoneDefault?: string;
  voiceConfigured: boolean;
  onClose: () => void;
  onShiftBookedFromIVR: (job: Job, callerPhone: string) => void;
}

type CallStatus = 'idle' | 'ringing' | 'connected' | 'confirmed' | 'ended';

const DTMF_FREQS: Record<string, [number, number]> = {
  '1': [697, 1209],
  '2': [697, 1336],
  '3': [697, 1477],
  '4': [770, 1209],
  '5': [770, 1336],
  '6': [770, 1477],
  '7': [852, 1209],
  '8': [852, 1336],
  '9': [852, 1477],
  '*': [941, 1209],
  '0': [941, 1336],
  '#': [941, 1477],
};

const KEYPAD_KEYS = [
  { digit: '1', sub: 'Job 1' },
  { digit: '2', sub: 'Job 2' },
  { digit: '3', sub: 'Job 3' },
  { digit: '4', sub: 'ಕನ್ನಡ' },
  { digit: '5', sub: 'हिंदी' },
  { digit: '6', sub: 'ENG' },
  { digit: '7', sub: '' },
  { digit: '8', sub: '' },
  { digit: '9', sub: 'Next 3' },
  { digit: '*', sub: 'Repeat' },
  { digit: '0', sub: 'Lang' },
  { digit: '#', sub: 'Menu' },
];

function playDtmfTone(digit: string) {
  const pair = DTMF_FREQS[digit];
  if (!pair || typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();
    osc1.frequency.value = pair[0];
    osc2.frequency.value = pair[1];
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);
    osc1.start();
    osc2.start();
    osc1.stop(ctx.currentTime + 0.15);
    osc2.stop(ctx.currentTime + 0.15);
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 250);
  } catch {
    // Ignore audio context restriction errors
  }
}

function playRingbackTone() {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();
    osc1.frequency.value = 440;
    osc2.frequency.value = 480;
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.75);
    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);
    osc1.start();
    osc2.start();
    osc1.stop(ctx.currentTime + 0.78);
    osc2.stop(ctx.currentTime + 0.78);
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 900);
  } catch {
    // Ignore
  }
}

function buildIvrMenuScript(
  batch: Job[],
  lang: SupportedLang,
  offset = 0,
  totalJobs = batch.length
): string {
  const j1 = batch[0];
  const j2 = batch[1];
  const j3 = batch[2];
  const hasMore = offset + 3 < totalJobs;

  if (lang === 'kn') {
    const intro =
      offset === 0
        ? 'ನಮಸ್ಕಾರ! ಕೆಲಸ ಮಿತ್ರ ಧ್ವನಿ ಸಹಾಯವಾಣಿಗೆ ಸ್ವಾಗತ. ಬೆಂಗಳೂರಿನ ಇಂದಿನ ಕೆಲಸಗಳು:'
        : `ಮುಂದಿನ ಕೆಲಸಗಳು, ${offset + 1} ರಿಂದ ${offset + batch.length}:`;
    const parts = [intro];
    if (j1) parts.push(`${j1.areaTag} ನಲ್ಲಿ ${j1.titleKannada || j1.titleEnglish}, ದಿನಕ್ಕೆ ${j1.wage} ರೂಪಾಯಿ, 1 ಒತ್ತಿ.`);
    if (j2) parts.push(`${j2.areaTag} ನಲ್ಲಿ ${j2.titleKannada || j2.titleEnglish}, ದಿನಕ್ಕೆ ${j2.wage} ರೂಪಾಯಿ, 2 ಒತ್ತಿ.`);
    if (j3) parts.push(`${j3.areaTag} ನಲ್ಲಿ ${j3.titleKannada || j3.titleEnglish}, ದಿನಕ್ಕೆ ${j3.wage} ರೂಪಾಯಿ, 3 ಒತ್ತಿ.`);
    parts.push(
      hasMore
        ? 'ಮುಂದಿನ 3 ಕೆಲಸಗಳಿಗೆ 9 ಒತ್ತಿ, ಮತ್ತೆ ಕೇಳಲು ಸ್ಟಾರ್ ಒತ್ತಿ, ಇಂಗ್ಲಿಷ್‌ಗೆ 6 ಒತ್ತಿ.'
        : 'ಮೊದಲ ಪುಟಕ್ಕೆ ಹೋಗಲು 9 ಒತ್ತಿ, ಮತ್ತೆ ಕೇಳಲು ಸ್ಟಾರ್ ಒತ್ತಿ, ಇಂಗ್ಲಿಷ್‌ಗೆ 6 ಒತ್ತಿ.'
    );
    return parts.join(' ');
  }

  if (lang === 'hi') {
    const intro =
      offset === 0
        ? 'नमस्ते! केलसा मित्र वॉयस हेल्पलाइन में आपका स्वागत है। बेंगलुरु के आज के काम:'
        : `अगले काम, ${offset + 1} से ${offset + batch.length}:`;
    const parts = [intro];
    if (j1) parts.push(`${j1.areaTag} में ${j1.titleHindi || j1.titleEnglish}, ${j1.wage} रुपये प्रति दिन, 1 दबाएं।`);
    if (j2) parts.push(`${j2.areaTag} में ${j2.titleHindi || j2.titleEnglish}, ${j2.wage} रुपये प्रति दिन, 2 दबाएं।`);
    if (j3) parts.push(`${j3.areaTag} में ${j3.titleHindi || j3.titleEnglish}, ${j3.wage} रुपये प्रति दिन, 3 दबाएं।`);
    parts.push(
      hasMore
        ? 'अगले 3 काम सुनने के लिए 9 दबाएं, या दोबारा सुनने के लिए स्टार दबाएं।'
        : 'पहले पेज के लिए 9 दबाएं, या दोबारा सुनने के लिए स्टार दबाएं।'
    );
    return parts.join(' ');
  }

  const intro =
    offset === 0
      ? 'Namaskara! Welcome to KELSA Mitra Voice Job Helpline. Today in Bengaluru:'
      : `Showing jobs ${offset + 1} to ${offset + batch.length} of ${totalJobs}:`;
  const parts = [intro];
  if (j1) parts.push(`For ${j1.titleEnglish} in ${j1.areaTag} at ${j1.wage} rupees, press 1.`);
  if (j2) parts.push(`For ${j2.titleEnglish} in ${j2.areaTag} at ${j2.wage} rupees, press 2.`);
  if (j3) parts.push(`For ${j3.titleEnglish} in ${j3.areaTag} at ${j3.wage} rupees, press 3.`);
  parts.push(
    hasMore
      ? 'Press 9 for next 3 jobs, 4 for Kannada, or star to repeat.'
      : 'Press 9 for first page, 4 for Kannada, or star to repeat.'
  );
  return parts.join(' ');
}

function buildBookingConfirmScript(job: Job, lang: SupportedLang): string {
  const spacedPhone = job.phone.replace(/\D/g, '').slice(-10).split('').join(' ');
  if (lang === 'kn') {
    return `ಶಿಫ್ಟ್ ದೃಢೀಕರಿಸಲಾಗಿದೆ! ${job.location} ನಲ್ಲಿ ${job.titleKannada || job.titleEnglish}. ಸಮಯ ${job.shiftTime}. ಮಾಲೀಕರು ${job.employer}, ಫೋನ್ ಸಂಖ್ಯೆ ${spacedPhone}. ಎಸ್‌ಎಂಎಸ್ ಕಳುಹಿಸಲಾಗಿದೆ. ಮುಖ್ಯ ಮೆನುಗೆ ಸ್ಟಾರ್ ಒತ್ತಿ.`;
  }
  if (lang === 'hi') {
    return `शिफ्ट कन्फर्म हो गई है! ${job.location} में ${job.titleHindi || job.titleEnglish}। समय ${job.shiftTime}। नियोक्ता ${job.employer}, फोन नंबर ${spacedPhone}। एसएमएस भेज दिया गया है।`;
  }
  return `Shift confirmed! ${job.titleEnglish} at ${job.employer}, ${job.location}. Timing ${job.shiftTime}. Owner phone number ${spacedPhone}. Details sent via SMS. Press star for main menu.`;
}

export default function IVRCallSimulatorModal({
  isOpen,
  lang,
  jobs,
  callerPhoneDefault,
  voiceConfigured,
  onClose,
  onShiftBookedFromIVR,
}: IVRCallSimulatorModalProps) {
  const [ivrLang, setIvrLang] = useState<SupportedLang>(lang);
  const [callerPhone, setCallerPhone] = useState(
    (callerPhoneDefault || '9845012345').replace(/\D/g, '').slice(-10) || '9845012345'
  );
  const [callStatus, setCallStatus] = useState<CallStatus>('idle');
  const [secondsElapsed, setSecondsElapsed] = useState(0);
  const [pageOffset, setPageOffset] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [activeProvider, setActiveProvider] = useState<VoiceProvider>(
    voiceConfigured ? 'elevenlabs' : 'builtin'
  );
  const [captionText, setCaptionText] = useState('');
  const [lastPressed, setLastPressed] = useState<string | null>(null);
  const [confirmedJob, setConfirmedJob] = useState<Job | null>(null);

  const cancelSignalRef = useRef<{ cancelled: boolean }>({ cancelled: false });
  const ringTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setIvrLang(lang);
  }, [lang]);

  useEffect(() => {
    if (callerPhoneDefault) {
      const digits = callerPhoneDefault.replace(/\D/g, '').slice(-10);
      if (digits.length === 10) setCallerPhone(digits);
    }
  }, [callerPhoneDefault]);

  useEffect(() => {
    if (callStatus !== 'connected' && callStatus !== 'confirmed') return;
    const id = window.setInterval(() => {
      setSecondsElapsed((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [callStatus]);

  const stopAllIvrAudio = () => {
    cancelSignalRef.current.cancelled = true;
    if (ringTimerRef.current !== null) {
      window.clearTimeout(ringTimerRef.current);
      ringTimerRef.current = null;
    }
    stopBrowserSpeech();
    setIsSpeaking(false);
  };

  useEffect(() => {
    if (!isOpen) {
      stopAllIvrAudio();
      setCallStatus('idle');
      setSecondsElapsed(0);
      setPageOffset(0);
      setConfirmedJob(null);
      setCaptionText('');
      setLastPressed(null);
    }
    return () => {
      stopAllIvrAudio();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const safePageOffset = jobs.length > 0 && pageOffset < jobs.length ? pageOffset : 0;
  const currentBatch = jobs.slice(safePageOffset, safePageOffset + 3);

  const speakPrompt = async (text: string, spokenLang: SupportedLang) => {
    cancelSignalRef.current.cancelled = true;
    stopBrowserSpeech();
    const token = { cancelled: false };
    cancelSignalRef.current = token;
    setCaptionText(text);
    setIsSpeaking(true);

    const res = await speakWithVoiceOrFallback(text, spokenLang, token);
    if (!token.cancelled) {
      setActiveProvider(res.provider);
      setIsSpeaking(false);
    }
  };

  const handleStartCall = () => {
    const cleanPhone = callerPhone.replace(/\D/g, '').slice(-10);
    if (cleanPhone.length !== 10 && callStatus === 'idle') {
      setCallerPhone('9845012345');
    }
    setConfirmedJob(null);
    setPageOffset(0);
    setSecondsElapsed(0);
    setCallStatus('ringing');
    setCaptionText(
      ivrLang === 'kn'
        ? '1800-535-7200 (KELSAಮಿತ್ರ IVR) ಗೆ ಕರೆ ಮಾಡಲಾಗುತ್ತಿದೆ...'
        : ivrLang === 'hi'
        ? '1800-535-7200 (KELSAमित्र IVR) पर कॉल हो रही है...'
        : 'Dialing 1800-535-7200 (KELSA Mitra Toll-Free IVR)...'
    );
    playRingbackTone();

    ringTimerRef.current = window.setTimeout(() => {
      setCallStatus('connected');
      const initialBatch = jobs.slice(0, 3);
      const menuPrompt = buildIvrMenuScript(initialBatch, ivrLang, 0, jobs.length);
      void speakPrompt(menuPrompt, ivrLang);
    }, 1050);
  };

  const handleHangUp = () => {
    stopAllIvrAudio();
    setCallStatus('ended');
    setCaptionText(
      ivrLang === 'kn'
        ? 'ಕರೆ ಕೊನೆಗೊಂಡಿದೆ. ಧನ್ಯವಾದಗಳು!'
        : ivrLang === 'hi'
        ? 'कॉल समाप्त हुई। धन्यवाद!'
        : 'Call ended. Thank you for calling KELSA Mitra!'
    );
  };

  const handleKeyPress = async (digit: string) => {
    playDtmfTone(digit);
    setLastPressed(digit);

    if (callStatus === 'idle' || callStatus === 'ended') {
      if (/^\d$/.test(digit)) {
        setCallerPhone((prev) => (prev.length >= 10 ? digit : `${prev}${digit}`));
      }
      return;
    }

    if (callStatus === 'ringing') return;

    if (digit === '1' || digit === '2' || digit === '3') {
      const idx = Number(digit) - 1;
      const chosen = currentBatch[idx] || currentBatch[0];
      if (!chosen) return;

      setConfirmedJob(chosen);
      setCallStatus('confirmed');
      const phoneToUse = callerPhone.replace(/\D/g, '').slice(-10) || '9845012345';
      void submitShiftApplication(chosen, phoneToUse);
      onShiftBookedFromIVR(chosen, phoneToUse);
      await speakPrompt(buildBookingConfirmScript(chosen, ivrLang), ivrLang);
      return;
    }

    if (digit === '4') {
      setIvrLang('kn');
      setCallStatus('connected');
      setConfirmedJob(null);
      await speakPrompt(buildIvrMenuScript(currentBatch, 'kn', safePageOffset, jobs.length), 'kn');
      return;
    }

    if (digit === '5') {
      setIvrLang('hi');
      setCallStatus('connected');
      setConfirmedJob(null);
      await speakPrompt(buildIvrMenuScript(currentBatch, 'hi', safePageOffset, jobs.length), 'hi');
      return;
    }

    if (digit === '6') {
      setIvrLang('en');
      setCallStatus('connected');
      setConfirmedJob(null);
      await speakPrompt(buildIvrMenuScript(currentBatch, 'en', safePageOffset, jobs.length), 'en');
      return;
    }

    if (digit === '0') {
      const order: SupportedLang[] = ['kn', 'hi', 'en'];
      const nextLang = order[(order.indexOf(ivrLang) + 1) % order.length];
      setIvrLang(nextLang);
      setCallStatus('connected');
      setConfirmedJob(null);
      await speakPrompt(
        buildIvrMenuScript(currentBatch, nextLang, safePageOffset, jobs.length),
        nextLang
      );
      return;
    }

    if (digit === '*') {
      setCallStatus('connected');
      setConfirmedJob(null);
      await speakPrompt(
        buildIvrMenuScript(currentBatch, ivrLang, safePageOffset, jobs.length),
        ivrLang
      );
      return;
    }

    if (digit === '#') {
      setPageOffset(0);
      setCallStatus('connected');
      setConfirmedJob(null);
      const firstBatch = jobs.slice(0, 3);
      await speakPrompt(buildIvrMenuScript(firstBatch, ivrLang, 0, jobs.length), ivrLang);
      return;
    }

    if (digit === '9') {
      const nextOffset = jobs.length > 0 && safePageOffset + 3 < jobs.length ? safePageOffset + 3 : 0;
      setPageOffset(nextOffset);
      setCallStatus('connected');
      setConfirmedJob(null);
      const nextBatch = jobs.slice(nextOffset, nextOffset + 3);
      await speakPrompt(buildIvrMenuScript(nextBatch, ivrLang, nextOffset, jobs.length), ivrLang);
    }
  };

  const formatTimer = (sec: number) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4">
        <motion.div
          initial={{ y: '100%', opacity: 0.6 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: '100%', opacity: 0 }}
          transition={{ type: 'spring', damping: 28, stiffness: 320 }}
          className="w-full sm:max-w-[390px] rounded-t-3xl sm:rounded-3xl bg-[#14171A] text-white shadow-2xl border border-stone-700 overflow-hidden max-h-[94vh] flex flex-col"
        >
          {/* Phone Top Speaker Bar */}
          <div className="px-5 pt-4 pb-3 border-b border-stone-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  callStatus === 'connected' || callStatus === 'confirmed'
                    ? 'bg-emerald-400 animate-pulse'
                    : callStatus === 'ringing'
                    ? 'bg-amber-400 animate-ping'
                    : 'bg-stone-500'
                }`}
              />
              <div>
                <p className="text-xs font-extrabold tracking-wide text-white">
                  1800-535-7200 · KELSA IVR
                </p>
                <p className="text-[10px] text-stone-400">
                  {activeProvider === 'elevenlabs' && voiceConfigured
                    ? 'ElevenLabs Neural Voice · Live Supabase'
                    : 'Voice Helpline · Live Supabase'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                stopAllIvrAudio();
                onClose();
              }}
              className="p-2 rounded-xl text-stone-400 hover:text-white hover:bg-stone-800 cursor-pointer"
              aria-label="Close IVR simulator"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Feature-Phone LCD Screen */}
          <div className="p-4 space-y-3 overflow-y-auto">
            <div className="rounded-2xl bg-[#1E2329] border border-stone-700/80 p-3.5 space-y-2.5">
              {/* Call Status Header */}
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-amber-400 flex items-center gap-1.5">
                  <Radio className="w-3.5 h-3.5" />
                  {callStatus === 'idle'
                    ? 'Keypad Phone Ready'
                    : callStatus === 'ringing'
                    ? 'Ringing Toll-Free IVR...'
                    : callStatus === 'confirmed'
                    ? 'Shift Confirmed via IVR'
                    : callStatus === 'ended'
                    ? 'Call Disconnected'
                    : `Connected · ${formatTimer(secondsElapsed)}`}
                </span>
                <div className="flex items-center gap-1">
                  {(['kn', 'hi', 'en'] as SupportedLang[]).map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => {
                        setIvrLang(code);
                        if (callStatus === 'connected' || callStatus === 'confirmed') {
                          setCallStatus('connected');
                          setConfirmedJob(null);
                          void speakPrompt(
                            buildIvrMenuScript(currentBatch, code, safePageOffset, jobs.length),
                            code
                          );
                        }
                      }}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer transition ${
                        ivrLang === code
                          ? 'bg-[#EA580C] text-white'
                          : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
                      }`}
                    >
                      {code === 'kn' ? 'ಕನ್ನಡ' : code === 'hi' ? 'हिंदी' : 'ENG'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Caller Number Display */}
              <div className="flex items-center justify-between bg-[#14171A] rounded-xl px-3 py-2 border border-stone-700/70">
                <div className="flex items-center gap-2 text-xs text-stone-300">
                  <User className="w-3.5 h-3.5 text-amber-400" />
                  <span className="text-[11px] text-stone-400">Caller:</span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={callerPhone}
                    onChange={(e) => setCallerPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    disabled={callStatus === 'connected' || callStatus === 'ringing'}
                    className="bg-transparent text-xs font-bold text-white w-24 focus:outline-none tabular-nums"
                    aria-label="Caller phone number"
                  />
                </div>
                {lastPressed && (
                  <span className="text-[10px] font-mono bg-stone-800 text-amber-300 px-2 py-0.5 rounded">
                    DTMF: {lastPressed}
                  </span>
                )}
              </div>

              {/* Active Content: Confirmed Card vs Live IVR Options vs Captions */}
              {callStatus === 'confirmed' && confirmedJob ? (
                <div className="rounded-xl bg-emerald-950/60 border border-emerald-500/40 p-3 space-y-1.5 text-xs">
                  <p className="font-extrabold text-emerald-400 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Shift Booked in Supabase!</span>
                  </p>
                  <p className="font-bold text-white">
                    {ivrLang === 'kn'
                      ? confirmedJob.titleKannada
                      : ivrLang === 'hi'
                      ? confirmedJob.titleHindi
                      : confirmedJob.titleEnglish}
                  </p>
                  <p className="text-stone-300 text-[11px]">
                    ₹{confirmedJob.wage}
                    {confirmedJob.wageUnit} · {confirmedJob.location}
                  </p>
                  <p className="text-amber-300 text-[11px] font-bold flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>
                      {confirmedJob.employer} · {confirmedJob.phone}
                    </span>
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between px-1 text-[10px] font-bold text-stone-400">
                    <span>
                      Jobs {jobs.length > 0 ? safePageOffset + 1 : 0}–
                      {safePageOffset + currentBatch.length} of {jobs.length}
                    </span>
                    <button
                      type="button"
                      disabled={callStatus !== 'connected' || jobs.length <= 3}
                      onClick={() => void handleKeyPress('9')}
                      className="text-amber-400 hover:text-amber-300 disabled:opacity-40 cursor-pointer"
                    >
                      Press 9 · Next 3 →
                    </button>
                  </div>
                  {currentBatch.map((job, idx) => (
                    <button
                      key={job.id}
                      type="button"
                      disabled={callStatus !== 'connected'}
                      onClick={() => void handleKeyPress(String(idx + 1))}
                      className="w-full text-left flex items-center justify-between gap-2 rounded-xl bg-[#14171A] hover:bg-stone-800/90 disabled:opacity-80 border border-stone-700/70 px-2.5 py-2 transition cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold text-white truncate">
                          <span className="text-amber-400 mr-1.5">[{idx + 1}]</span>
                          {ivrLang === 'kn'
                            ? job.titleKannada
                            : ivrLang === 'hi'
                            ? job.titleHindi
                            : job.titleEnglish}
                        </p>
                        <p className="text-[10px] text-stone-400 truncate">
                          {job.areaTag} · {job.employer}
                        </p>
                      </div>
                      <span className="text-[11px] font-extrabold text-emerald-400 shrink-0 tabular-nums">
                        ₹{job.wage}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {/* Live Spoken IVR Captions */}
              {captionText && (
                <div className="rounded-xl bg-black/40 border border-stone-800 px-3 py-2 flex items-start gap-2">
                  <Volume2
                    className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                      isSpeaking ? 'text-emerald-400 animate-pulse' : 'text-stone-400'
                    }`}
                  />
                  <p className="text-[11px] leading-relaxed text-stone-200">{captionText}</p>
                </div>
              )}
            </div>

            {/* Tactile DTMF Keypad */}
            <div className="grid grid-cols-3 gap-2">
              {KEYPAD_KEYS.map((k) => (
                <button
                  key={k.digit}
                  type="button"
                  onClick={() => void handleKeyPress(k.digit)}
                  className="h-12 rounded-2xl bg-[#22272E] hover:bg-[#2C333D] active:scale-95 border border-stone-700/80 flex flex-col items-center justify-center transition cursor-pointer"
                >
                  <span className="text-base font-extrabold leading-none text-white">{k.digit}</span>
                  {k.sub && (
                    <span className="text-[9px] font-semibold text-stone-400 mt-0.5 leading-none">
                      {k.sub}
                    </span>
                  )}
                </button>
              ))}
            </div>

            {/* Call / Hang-Up Controls */}
            <div className="flex items-center gap-2.5 pt-1">
              {callStatus === 'idle' || callStatus === 'ended' ? (
                <button
                  type="button"
                  onClick={handleStartCall}
                  className="flex-1 min-h-[48px] rounded-2xl bg-[#059669] hover:bg-emerald-500 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer transition"
                >
                  <PhoneCall className="w-4 h-4" />
                  <span>
                    {callStatus === 'ended'
                      ? 'Call KELSA IVR Again'
                      : ivrLang === 'kn'
                      ? 'IVR ಕರೆ ಪ್ರಾರಂಭಿಸಿ'
                      : ivrLang === 'hi'
                      ? 'IVR कॉल शुरू करें'
                      : 'Call Toll-Free IVR'}
                  </span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => void handleKeyPress('*')}
                    className="min-h-[48px] px-4 rounded-2xl bg-stone-800 hover:bg-stone-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition"
                    title="Repeat voice menu"
                  >
                    <RotateCcw className="w-4 h-4 text-amber-400" />
                    <span>Repeat</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleHangUp}
                    className="flex-1 min-h-[48px] rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer transition"
                  >
                    <PhoneOff className="w-4 h-4" />
                    <span>End Call</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
