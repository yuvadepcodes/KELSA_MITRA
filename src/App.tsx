import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  PhoneCall, Mic, Volume2, VolumeX, Building2, MapPin,
  CheckCircle2, Cpu, Layers, X, Navigation, Briefcase,
  ShieldCheck, Footprints, Bus, Play, Square, ArrowRight,
  Clock, Wallet, SlidersHorizontal, Star, Search, Check, User, Send, CreditCard, Activity
} from 'lucide-react';
import confetti from 'canvas-confetti';
import BengaluruRadar from './components/BengaluruRadar';
import JobConnectModal from './components/JobConnectModal';
import OnboardingModal from './components/OnboardingModal';
import ElevenLabsVoiceSheet, { TranscriptEntry } from './components/ElevenLabsVoiceSheet';
import AccountProfileView from './components/AccountProfileView';
import NFCKioskModal from './components/NFCKioskModal';
import ObservabilityDashboard from './components/ObservabilityDashboard';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import {
  Job,
  Worker,
  ShiftApplication,
  PayoutRecord,
  BENGALURU_LOCALITIES,
  INITIAL_BENGALURU_JOBS,
  INITIAL_BENGALURU_WORKERS,
  INITIAL_PAYOUT_HISTORY,
  fetchWorkersFromSupabase,
  submitShiftApplication,
  fetchUserShiftApplications,
  calculateJobMatchScore,
} from './services/jobService';
import {
  UserAccount,
  isSupabaseReady,
  getStoredCurrentUser,
  setStoredCurrentUser,
  upsertUserAccount,
  fetchAllJobs,
  createJobRecord,
  subscribeToJobsRealtime,
} from './services/supabaseService';
import {
  SupportedLang,
  MicRecordingSession,
  fetchVoiceStatus,
  speakWithVoiceOrFallback,
  startVoiceMicCapture,
  transcribeAudioWithVoice,
  parseVoiceMarketplaceCommand,
  stopBrowserSpeech,
} from './services/voiceService';
import {
  startDeviceHeartbeat,
  reportTelemetryAction,
  measureTelemetryAction,
} from './services/telemetryService';
import {
  getBrandParts,
  localizeDisplayName,
  localizeRoleLabel,
} from './utils/transliterate';

type WorkerSection = 'discover' | 'shifts';

interface VoiceFilter {
  skill?: string;
  area?: string;
  minWage?: number;
}

const SKILL_SYNONYMS: Record<string, string[]> = {
  electrician: ['electrician', 'electrical', 'wiring', 'wireman', 'ಎಲೆಕ್ಟ್ರಿಷಿಯನ್', 'ಎಲೆಕ್ಟ್ರಿಕಲ್', 'इलेक्ट्रीशियन'],
  plumber: ['plumber', 'plumbing', 'pipe', 'tap', 'sanitary', 'ಪ್ಲಂಬರ್', 'ಪೈಪ್', 'प्लंबर'],
  driver: ['driver', 'delivery', 'rider', 'courier', 'tempo', 'ಡೆಲಿವರಿ', 'ಡ್ರೈವರ್', 'ड्राइवर', 'डिलीवरी'],
  painter: ['painter', 'painting', 'putty', 'primer', 'ಪೇಂಟರ್', 'ಪೇಂಟಿಂಗ್', 'पेंटर'],
  carpenter: ['carpenter', 'wood', 'furniture', 'plywood', 'ಬಡಗಿ', 'ಕಾರ್ಪೆಂಟರ್', 'बढ़ई'],
  security: ['security', 'guard', 'watchman', 'night shift', 'ಸೆಕ್ಯುರಿಟಿ', 'ಗಾರ್ಡ್', 'सिक्योरिटी', 'गार्ड'],
  cook: ['cook', 'kitchen', 'catering', 'hotel', 'tiffin', 'ಅಡುಗೆ', 'ಕ್ಯಾಟರಿಂಗ್', 'रसोइया', 'कैटरिंग'],
  welder: ['welder', 'welding', 'grill', 'fabricator', 'ವೆಲ್ಡರ್', 'वेल्डर'],
  mason: ['mason', 'goundi', 'construction', 'brick', 'ಗೌಂಡಿ', 'ಮೇಸನ್', 'राजमिस्त्री'],
  loader: ['loader', 'loading', 'hamali', 'packing', 'warehouse', 'godown', 'dispatch', 'ಹಮಾಲಿ', 'ಪ್ಯಾಕಿಂಗ್', 'लोडर', 'हमाली', 'पैकिंग'],
  mechanic: ['mechanic', 'garage', 'puncture', 'servicing', 'ಮೆಕ್ಯಾನಿಕ್', 'ಗ್ಯಾರೇಜ್', 'मैकेनिक'],
  shop: ['shop', 'hardware', 'retail', 'ಅಂಗಡಿ', 'दुकान'],
  helper: ['helper', 'ಸಹಾಯಕ', 'ಹೆಲ್ಪರ್', 'हेल्पर'],
};

function matchesVoiceFilter(job: Job, filter: VoiceFilter | null): boolean {
  if (!filter) return true;
  if (filter.skill && filter.skill.trim()) {
    const s = filter.skill.trim().toLowerCase();
    const skillHaystack = `${job.titleEnglish} ${job.titleKannada} ${job.titleHindi} ${job.category} ${job.description} ${job.descriptionKannada} ${job.employer}`.toLowerCase();
    const keywords = SKILL_SYNONYMS[s] || [s];
    if (!keywords.some((kw) => skillHaystack.includes(kw))) return false;
  }
  if (filter.area && filter.area.trim()) {
    const a = filter.area.trim().toLowerCase();
    const areaHaystack = `${job.location} ${job.areaTag}`.toLowerCase();
    if (!areaHaystack.includes(a)) return false;
  }
  if (typeof filter.minWage === 'number' && !Number.isNaN(filter.minWage) && filter.minWage > 0) {
    if (job.wage < filter.minWage) return false;
  }
  return true;
}

export default function App() {
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(() => getStoredCurrentUser());
  const [isOnboardingOpen, setIsOnboardingOpen] = useState<boolean>(() => !getStoredCurrentUser());

  const [lang, setLang] = useState<SupportedLang>('kn');
  const [role, setRole] = useState<'worker' | 'employer'>(() => getStoredCurrentUser()?.role || 'worker');
  const [workerSection, setWorkerSection] = useState<WorkerSection>('discover');
  const [mobileDisplay, setMobileDisplay] = useState<'list' | 'map'>('list');
  const [showAccountPanel, setShowAccountPanel] = useState(false);

  // Worker Daily Duty & Filters
  const [onDutyToday, setOnDutyToday] = useState(true);
  const [selectedLocality, setSelectedLocality] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [sortBy, setSortBy] = useState<'recommended' | 'nearest' | 'highest' | 'immediate'>('recommended');
  const [searchQuery, setSearchQuery] = useState('');
  const [radiusKm, setRadiusKm] = useState<5 | 10>(5);
  const [voiceFilter, setVoiceFilter] = useState<VoiceFilter | null>(null);

  // Marketplace Data
  const [jobs, setJobs] = useState<Job[]>(INITIAL_BENGALURU_JOBS);
  const [workers, setWorkers] = useState<Worker[]>(INITIAL_BENGALURU_WORKERS);
  const [selectedJobId, setSelectedJobId] = useState<string>(INITIAL_BENGALURU_JOBS[0].id);
  const [modalJob, setModalJob] = useState<Job | null>(null);
  const [pendingShiftJob, setPendingShiftJob] = useState<Job | null>(null);
  const [myShifts, setMyShifts] = useState<ShiftApplication[]>([]);
  const [payouts] = useState<PayoutRecord[]>(INITIAL_PAYOUT_HISTORY);
  const [invitedWorkerIds, setInvitedWorkerIds] = useState<string[]>([]);

  // Audio playback
  const [playingId, setPlayingId] = useState<string | null>(null);

  // Core Voice Sheet & Status State
  const [isVoiceSheetOpen, setIsVoiceSheetOpen] = useState(false);
  const [voiceConfigured, setVoiceConfigured] = useState(false);
  const [voiceSheetStatus, setVoiceSheetStatus] = useState<'idle' | 'listening' | 'transcribing' | 'speaking'>('idle');
  const [voiceMicBlocked, setVoiceMicBlocked] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [transcripts, setTranscripts] = useState<TranscriptEntry[]>([]);
  const voiceMicSessionRef = useRef<MicRecordingSession | null>(null);

  // Employer Form & View
  const [employerView, setEmployerView] = useState<'list' | 'map'>('list');
  const [employerDraft, setEmployerDraft] = useState('');
  const [employerWage, setEmployerWage] = useState(700);
  const [employerHeadcount, setEmployerHeadcount] = useState(2);
  const [employerArea, setEmployerArea] = useState('Majestic, Bengaluru');
  const [employerPhone, setEmployerPhone] = useState(() => getStoredCurrentUser()?.phone || '+91 98450 55443');
  const [employerParsedPreview, setEmployerParsedPreview] = useState(false);

  // Toast & Technical Spec Drawer
  const [toast, setToast] = useState<{ title: string; detail: string } | null>(null);
  const [isArchOpen, setIsArchOpen] = useState(false);
  const [isKioskOpen, setIsKioskOpen] = useState<boolean>(
    () => typeof window !== 'undefined' && window.location.pathname === '/kiosk'
  );
  const [showObservability, setShowObservability] = useState<boolean>(
    () => typeof window !== 'undefined' && window.location.pathname === '/observability'
  );

  // Refs for fresh state inside ElevenLabs client tool callbacks
  const jobsRef = useRef<Job[]>(jobs);
  const currentUserRef = useRef<UserAccount | null>(currentUser);

  useEffect(() => {
    jobsRef.current = jobs;
  }, [jobs]);

  useEffect(() => {
    currentUserRef.current = currentUser;
    if (currentUser?.phone) {
      setEmployerPhone(currentUser.phone);
      let active = true;
      fetchUserShiftApplications(currentUser.phone, jobsRef.current).then((loadedShifts) => {
        if (active) setMyShifts(loadedShifts);
      });
      return () => {
        active = false;
      };
    } else {
      setMyShifts([]);
    }
  }, [currentUser]);

  // Initial Supabase Load + Realtime Subscription
  useEffect(() => {
    let active = true;

    fetchAllJobs().then((loaded) => {
      if (active && loaded.length > 0) {
        setJobs(loaded);
        setSelectedJobId((curr) => (loaded.some((j) => j.id === curr) ? curr : loaded[0].id));
      }
    });

    fetchWorkersFromSupabase().then((loadedWorkers) => {
      if (active && loadedWorkers.length > 0) {
        setWorkers(loadedWorkers);
      }
    });

    const unsubscribe = subscribeToJobsRealtime((newJob) => {
      setJobs((prev) => (prev.some((j) => j.id === newJob.id) ? prev : [newJob, ...prev]));
    });

    fetchVoiceStatus().then((status) => {
      if (active) setVoiceConfigured(status.configured);
    });

    const stopHeartbeat = startDeviceHeartbeat();
    const onPopState = () => {
      setShowObservability(window.location.pathname === '/observability');
      setIsKioskOpen(window.location.pathname === '/kiosk');
    };
    window.addEventListener('popstate', onPopState);

    return () => {
      active = false;
      unsubscribe();
      stopBrowserSpeech();
      stopHeartbeat();
      window.removeEventListener('popstate', onPopState);
    };
  }, []);

  const brand = getBrandParts(lang);

  useEffect(() => {
    document.title = `${brand.full} — ${
      lang === 'kn'
        ? 'ಧ್ವನಿ ಆಧಾರಿತ ಸ್ಥಳೀಯ ಕೆಲಸ'
        : lang === 'hi'
        ? 'वॉयस-फर्स्ट स्थानीय काम'
        : 'Voice-First Local Job Matching'
    }`;
  }, [brand.full, lang]);

  const showToast = (title: string, detail: string) => {
    setToast({ title, detail });
    setTimeout(() => setToast(null), 4000);
  };

  const handleSimulateNfcTap = () => {
    reportTelemetryAction({
      action: 'UI: Open NFC Kiosk Display',
      method: 'UI',
      durationMs: 4.5,
      statusCode: 200,
      ok: true,
    });
    setIsKioskOpen(true);
    window.history.pushState({}, '', '/kiosk');
  };

  const handlePlayAudio = async (id: string, text: string) => {
    if (playingId === id) {
      stopBrowserSpeech();
      setPlayingId(null);
      return;
    }
    setPlayingId(id);
    const start = performance.now();
    await speakWithVoiceOrFallback(text, lang);
    reportTelemetryAction({
      action: 'Audio: Job Read-Aloud',
      method: 'TTS',
      durationMs: performance.now() - start,
      statusCode: 200,
      ok: true,
      detail: `lang=${lang}`,
    });
    setPlayingId((curr) => (curr === id ? null : curr));
  };

  const confirmShiftWithPhone = async (job: Job, workerPhone: string) => {
    const exists = myShifts.some((s) => s.job.id === job.id);
    if (!exists) {
      const saved = await measureTelemetryAction(
        'DB: Confirm Shift Application',
        () => submitShiftApplication(job, workerPhone),
        `${job.areaTag} · ₹${job.wage}`
      );
      const entry: ShiftApplication = saved || {
        id: `app-${Date.now()}`,
        job,
        status: 'Shift Confirmed',
        appliedAt: 'Just now',
      };
      setMyShifts((prev) => (prev.some((s) => s.job.id === job.id) ? prev : [entry, ...prev]));
      confetti({ particleCount: 55, spread: 70, origin: { y: 0.75 } });
    }
    setModalJob(null);
    showToast(
      lang === 'kn' ? 'ಶಿಫ್ಟ್ ದೃಢೀಕರಿಸಲಾಗಿದೆ' : 'Shift Confirmed',
      `${job.employer} · ${job.shiftTime} (${job.location})`
    );
  };

  const handleConfirmShift = (job: Job) => {
    const activePhone = currentUserRef.current?.phone?.trim();
    if (!activePhone) {
      reportTelemetryAction({
        action: 'UI: Shift Sign-In Prompt',
        method: 'AUTH',
        durationMs: 2.1,
        statusCode: 200,
        ok: true,
        detail: `${job.areaTag} · ₹${job.wage}`,
      });
      setPendingShiftJob(job);
      setModalJob(null);
      setIsOnboardingOpen(true);
      showToast(
        lang === 'kn' ? 'ಫೋನ್ ನಂಬರ್ ದೃಢೀಕರಿಸಿ' : 'Sign In to Confirm Shift',
        lang === 'kn'
          ? 'ನಿಮ್ಮ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ನಮೂದಿಸಿ ಶಿಫ್ಟ್ ಬುಕ್ ಮಾಡಿ'
          : 'Enter or speak your mobile number to confirm this shift'
      );
      return;
    }
    void confirmShiftWithPhone(job, activePhone);
  };

  const handleVoiceCommandText = async (spokenText: string) => {
    const clean = spokenText.trim();
    if (!clean) return;

    setTranscripts((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, source: 'user', message: clean },
    ]);

    const startParse = performance.now();
    const parsed = parseVoiceMarketplaceCommand(clean, role, lang);
    reportTelemetryAction({
      action: `Voice: ${parsed.intent}`,
      method: 'VOICE',
      durationMs: performance.now() - startParse,
      statusCode: 200,
      ok: true,
      detail: clean.slice(0, 40),
    });

    if (parsed.intent === 'createJob') {
      const created = await createJobRecord({
        title: parsed.skill || clean.slice(0, 48),
        area: parsed.area || 'Majestic, Bengaluru',
        wage: parsed.minWage || 700,
        workersCount: parsed.headcount || 1,
        employerName: currentUserRef.current?.name,
        employerPhone: currentUserRef.current?.phone,
      });
      setJobs((prev) => (prev.some((j) => j.id === created.id) ? prev : [created, ...prev]));
      setSelectedJobId(created.id);
      confetti({ particleCount: 65, spread: 80, origin: { y: 0.7 } });
      showToast('Instant Job Live', `${created.titleEnglish} · ₹${created.wage}/day`);
    } else {
      const nextFilter: VoiceFilter | null =
        parsed.skill || parsed.area || parsed.minWage
          ? { skill: parsed.skill, area: parsed.area, minWage: parsed.minWage }
          : null;

      setRole('worker');
      setWorkerSection('discover');
      setMobileDisplay('list');
      setSelectedCategory('All');
      setSelectedLocality('all');
      setSearchQuery(nextFilter ? '' : clean);
      setRadiusKm(10);
      setVoiceFilter(nextFilter);

      const filtered = jobsRef.current.filter((job) => matchesVoiceFilter(job, nextFilter));
      if (filtered.length > 0) {
        setSelectedJobId(filtered[0].id);
      }
      showToast(
        lang === 'kn' ? 'ಧ್ವನಿ ಹುಡುಕಾಟ ಅನ್ವಯಿಸಲಾಗಿದೆ' : 'Voice Filter Applied',
        `Found ${filtered.length} matching jobs nearby`
      );
    }

    setTranscripts((prev) => [
      ...prev,
      { id: `ai-${Date.now()}`, source: 'ai', message: parsed.reply },
    ]);
    setVoiceSheetStatus('speaking');
    await speakWithVoiceOrFallback(parsed.reply, lang);
    setVoiceSheetStatus('idle');
  };

  const startCoreVoiceCapture = () => {
    stopBrowserSpeech();
    setVoiceError(null);
    setVoiceMicBlocked(false);

    if (!voiceConfigured) {
      setVoiceError(
        'HD Voice is currently unavailable. Please type your command below.'
      );
      return;
    }

    voiceMicSessionRef.current = startVoiceMicCapture({
      maxDurationMs: 8500,
      silenceDurationMs: 1500,
      onStatusChange: (phase) => setVoiceSheetStatus(phase),
      onAudioCaptured: async (blob) => {
        setVoiceSheetStatus('transcribing');
        const res = await transcribeAudioWithVoice(blob, lang);
        if (res.transcript) {
          await handleVoiceCommandText(res.transcript);
        } else {
          setVoiceSheetStatus('idle');
          setVoiceError(res.errorMessage || 'Could not understand audio. Please try speaking again.');
        }
      },
      onError: (code, msg) => {
        setVoiceSheetStatus('idle');
        if (code === 'MIC_PERMISSION_DENIED') {
          setVoiceMicBlocked(true);
        }
        setVoiceError(msg);
      },
    });
  };

  const startElevenLabsVoice = () => {
    reportTelemetryAction({
      action: 'Voice: Open Voice Assistant',
      method: 'VOICE',
      durationMs: 3.2,
      statusCode: 200,
      ok: true,
      detail: `lang=${lang}`,
    });
    stopBrowserSpeech();
    setVoiceError(null);
    setVoiceMicBlocked(false);
    setIsVoiceSheetOpen(true);
    if (voiceConfigured) {
      startCoreVoiceCapture();
    }
  };

  const stopCoreVoiceCapture = () => {
    try {
      voiceMicSessionRef.current?.stop();
    } catch {
      // Ignore
    }
  };

  const handleCloseVoiceSheet = () => {
    stopCoreVoiceCapture();
    stopBrowserSpeech();
    setVoiceSheetStatus('idle');
    setIsVoiceSheetOpen(false);
  };

  const handleSaveManualUser = async (params: {
    name: string;
    phone: string;
    role: 'worker' | 'employer';
    area?: string;
    tradeOrBusiness?: string;
    jobsCompleted?: number;
    experience?: string;
    expectedWage?: number;
    paymentPreference?: string;
  }) => {
    const saved = await measureTelemetryAction(
      'DB: Save User Profile',
      () => upsertUserAccount(params),
      `${params.role} · ${params.area || 'Bengaluru'}`
    );
    setCurrentUser(saved);
    currentUserRef.current = saved;
    setRole(saved.role);
    if (saved.role === 'worker') {
      setWorkerSection('discover');
    }
    setIsOnboardingOpen(false);
    if (pendingShiftJob) {
      const queuedJob = pendingShiftJob;
      setPendingShiftJob(null);
      await confirmShiftWithPhone(queuedJob, saved.phone);
    } else {
      showToast('Account Saved', `Signed in as ${saved.name} (${saved.role})`);
    }
  };

  const handleExistingUserLogin = (existingUser: UserAccount) => {
    setCurrentUser(existingUser);
    currentUserRef.current = existingUser;
    setRole(existingUser.role);
    if (existingUser.role === 'worker') {
      setWorkerSection('discover');
    }
    setIsOnboardingOpen(false);
    if (pendingShiftJob) {
      const queuedJob = pendingShiftJob;
      setPendingShiftJob(null);
      void confirmShiftWithPhone(queuedJob, existingUser.phone);
    } else {
      showToast('Welcome Back', `Signed in as ${existingUser.name} (${existingUser.role})`);
    }
  };

  const handleSignOutUser = () => {
    setStoredCurrentUser(null);
    setCurrentUser(null);
    setPendingShiftJob(null);
    setMyShifts([]);
  };

  const handleBroadcastJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employerDraft.trim()) return;

    const savedJob = await measureTelemetryAction(
      'DB: Publish Job Posting',
      () =>
        createJobRecord({
          title: employerDraft.trim(),
          area: employerArea,
          wage: Number(employerWage),
          workersCount: employerHeadcount,
          employerName: currentUser?.name || 'Local Business',
          employerPhone: employerPhone || currentUser?.phone || '+91 98450 55443',
          category: 'Retail Shop',
        }),
      `${employerArea} · ₹${employerWage}`
    );

    setJobs((prev) => (prev.some((j) => j.id === savedJob.id) ? prev : [savedJob, ...prev]));
    setSelectedJobId(savedJob.id);
    setEmployerDraft('');
    setEmployerParsedPreview(false);
    confetti({ particleCount: 65, spread: 80, origin: { y: 0.7 } });
    showToast(
      lang === 'kn' ? 'ಕೆಲಸ ಪ್ರಕಟಿಸಲಾಗಿದೆ' : 'Instant Job Live',
      `${savedJob.titleEnglish} · ${employerArea} (₹${employerWage}/day)`
    );
  };

  const handleInviteWorker = (worker: Worker) => {
    reportTelemetryAction({
      action: 'Employer: Invite Worker',
      method: 'INVITE',
      durationMs: 4.0,
      statusCode: 200,
      ok: true,
      detail: `${worker.name} · ${worker.skillEnglish}`,
    });
    if (!invitedWorkerIds.includes(worker.id)) {
      setInvitedWorkerIds((prev) => [...prev, worker.id]);
    }
    showToast(
      lang === 'kn' ? 'ಕರೆ / ಆಮಂತ್ರಣ ಕಳುಹಿಸಲಾಗಿದೆ' : 'IVR Call Invite Sent',
      `${worker.name} (${worker.phone}) will receive your shift details immediately.`
    );
  };

  const categories = [
    'All',
    'Electrical & Plumbing',
    'Delivery & Driving',
    'Construction',
    'Logistics',
    'Auto Garage',
    'Industrial',
    'Retail Shop',
    'Events',
    'Security & Care',
  ];

  const filteredJobs = jobs
    .filter((job) => {
      const withinRadius = voiceFilter ? true : job.distanceKm <= radiusKm;
      const matchesCat = selectedCategory === 'All' || job.category === selectedCategory;
      const matchesLoc = selectedLocality === 'all' || job.areaTag === selectedLocality;
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        job.titleEnglish.toLowerCase().includes(q) ||
        job.titleKannada.toLowerCase().includes(q) ||
        job.titleHindi.toLowerCase().includes(q) ||
        job.category.toLowerCase().includes(q) ||
        job.areaTag.toLowerCase().includes(q) ||
        job.location.toLowerCase().includes(q) ||
        job.employer.toLowerCase().includes(q) ||
        job.description.toLowerCase().includes(q);
      const matchesVoice = matchesVoiceFilter(job, voiceFilter);
      return withinRadius && matchesCat && matchesLoc && matchesQuery && matchesVoice;
    })
    .sort((a, b) => {
      if (sortBy === 'recommended') return calculateJobMatchScore(b, searchQuery || selectedCategory) - calculateJobMatchScore(a, searchQuery || selectedCategory);
      if (sortBy === 'highest') return b.wage - a.wage;
      if (sortBy === 'immediate') return a.urgency === 'Immediate' ? -1 : 1;
      return a.distanceKm - b.distanceKm;
    });

  const weeklyEarningsTotal = currentUser?.weeklyEarned ?? 0;

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#FAF8F5] text-[#14171A] flex flex-col">
      {/* ================= CLEAN 3-ZONE TOP APP BAR ================= */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-stone-200/90">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 h-14 flex items-center justify-between gap-2 sm:gap-4">
          {/* Zone 1: Localized Brand Wordmark */}
          <a
            href="#top"
            className="text-lg sm:text-xl font-extrabold tracking-tight text-[#14171A] whitespace-nowrap shrink-0 inline-flex items-baseline"
          >
            <span>{brand.prefix}</span>
            <span className={`text-[#EA580C] ml-0.5 ${brand.suffixFontClass}`}>{brand.suffix}</span>
          </a>

          {/* Zone 2: Primary App Navigation (Desktop) */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-semibold text-stone-600">
            <button
              type="button"
              onClick={() => {
                setShowObservability(false);
                if (window.location.pathname === '/observability') window.history.pushState({}, '', '/');
                setShowAccountPanel(false);
                setRole('worker');
                setWorkerSection('discover');
              }}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                !showObservability && !showAccountPanel && role === 'worker' && workerSection === 'discover'
                  ? 'border-[#EA580C] text-[#14171A] font-bold'
                  : 'border-transparent hover:text-[#14171A]'
              }`}
            >
              {lang === 'kn' ? 'ಕೆಲಸ ಹುಡುಕಿ' : lang === 'hi' ? 'काम खोजें' : 'Find Work'}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowObservability(false);
                if (window.location.pathname === '/observability') window.history.pushState({}, '', '/');
                setShowAccountPanel(false);
                setRole('worker');
                setWorkerSection('shifts');
              }}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                !showObservability && !showAccountPanel && role === 'worker' && workerSection === 'shifts'
                  ? 'border-[#EA580C] text-[#14171A] font-bold'
                  : 'border-transparent hover:text-[#14171A]'
              }`}
            >
              {lang === 'kn'
                ? `ನನ್ನ ಶಿಫ್ಟ್‌ಗಳು (${myShifts.length})`
                : lang === 'hi'
                ? `मेरी शिफ्ट (${myShifts.length})`
                : `My Shifts (${myShifts.length})`}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowObservability(false);
                if (window.location.pathname === '/observability') window.history.pushState({}, '', '/');
                setShowAccountPanel(false);
                setRole('employer');
              }}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                !showObservability && !showAccountPanel && role === 'employer'
                  ? 'border-[#2563EB] text-[#14171A] font-bold'
                  : 'border-transparent hover:text-[#14171A]'
              }`}
            >
              {lang === 'kn' ? 'ಕೆಲಸಗಾರರನ್ನು ನೇಮಿಸಿ' : lang === 'hi' ? 'कामगार रखें' : 'Hire Staff'}
            </button>
          </nav>

          {/* Zone 3: Profile Pill + Install PWA + Kiosk NFC Sim + Locality Selector + Language Switcher */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                const next = !showObservability;
                setShowObservability(next);
                window.history.pushState({}, '', next ? '/observability' : '/');
              }}
              className={`inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1 rounded-xl text-[11px] sm:text-xs font-extrabold transition cursor-pointer shadow-xs border ${
                showObservability
                  ? 'bg-[#14171A] text-white border-[#14171A]'
                  : 'bg-stone-100 hover:bg-stone-200/80 text-stone-800 border-stone-200'
              }`}
              title="Open Real-Time Application Observability Dashboard"
            >
              <Activity className="w-3.5 h-3.5 shrink-0 text-[#059669]" />
              <span className="hidden sm:inline">Monitor</span>
            </button>

            <button
              type="button"
              onClick={handleSimulateNfcTap}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-[11px] sm:text-xs font-extrabold transition cursor-pointer shadow-xs"
              title="Open NFC Kiosk Display Mode"
            >
              <CreditCard className="w-3.5 h-3.5 shrink-0" />
              <span>Kiosk</span>
            </button>

            <PWAInstallButton lang={lang} />

            <button
              type="button"
              onClick={() => {
                if (currentUser) {
                  setShowAccountPanel(true);
                } else {
                  setIsOnboardingOpen(true);
                }
              }}
              className="inline-flex items-center justify-center gap-1.5 min-h-[36px] min-w-[36px] px-2 sm:px-2.5 py-1 rounded-xl border border-stone-200 bg-stone-100 hover:bg-stone-200/70 text-[11px] sm:text-xs font-bold text-[#14171A] transition cursor-pointer max-w-[92px] sm:max-w-[165px]"
              title="Account & Role"
              aria-label="Account and Role"
            >
              <User className={`w-3.5 h-3.5 shrink-0 ${currentUser?.role === 'employer' ? 'text-[#2563EB]' : 'text-[#EA580C]'}`} />
              <span className="truncate hidden sm:inline">
                {currentUser
                  ? `${localizeDisplayName(currentUser.name, lang)} · ${localizeRoleLabel(currentUser.role, lang)}`
                  : lang === 'kn'
                  ? 'ಸೈನ್ ಇನ್'
                  : lang === 'hi'
                  ? 'साइन इन'
                  : 'Sign In'}
              </span>
              <span className="truncate sm:hidden">
                {currentUser
                  ? localizeDisplayName(currentUser.name, lang).split(' ')[0]
                  : lang === 'kn'
                  ? 'ಲಾಗಿನ್'
                  : lang === 'hi'
                  ? 'लॉगिन'
                  : 'Sign In'}
              </span>
            </button>

            <div className="hidden lg:flex items-center gap-1.5 text-xs font-semibold text-stone-700 bg-stone-100 px-2.5 py-1.5 rounded-xl border border-stone-200/80">
              <MapPin className="w-3.5 h-3.5 text-[#EA580C] shrink-0" />
              <select
                value={selectedLocality}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedLocality(val);
                  reportTelemetryAction({
                    action: 'UI: Select Locality',
                    method: 'FILTER',
                    durationMs: 1.8,
                    statusCode: 200,
                    ok: true,
                    detail: val,
                  });
                }}
                aria-label="Select Bengaluru Locality"
                className="bg-transparent text-xs font-bold text-[#14171A] focus:outline-none cursor-pointer"
              >
                {BENGALURU_LOCALITIES.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {lang === 'kn' ? loc.kn : loc.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="relative flex items-center bg-stone-100 p-0.5 sm:p-1 rounded-xl text-[11px] sm:text-xs font-bold border border-stone-200/70">
              {(['kn', 'hi', 'en'] as SupportedLang[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => {
                    setLang(code);
                    reportTelemetryAction({
                      action: 'UI: Switch Language',
                      method: 'LANG',
                      durationMs: 1.5,
                      statusCode: 200,
                      ok: true,
                      detail: code,
                    });
                  }}
                  className={`relative z-10 px-2 sm:px-2.5 py-1 rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    lang === code ? 'text-[#14171A]' : 'text-stone-500 hover:text-[#14171A]'
                  }`}
                >
                  {lang === code && (
                    <motion.span
                      layoutId="langPill"
                      transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                      className="absolute inset-0 bg-white rounded-lg shadow-sm -z-10"
                    />
                  )}
                  {code === 'kn' ? 'ಕನ್ನಡ' : code === 'hi' ? 'हिंदी' : 'ENG'}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      {/* ================= MAIN WORKSPACE ================= */}
      <main id="top" className="flex-1 max-w-7xl w-full mx-auto px-3.5 sm:px-6 py-4 sm:py-6 pb-24 md:pb-10 space-y-4 sm:space-y-6">
        {/* ================= REAL-TIME OBSERVABILITY DASHBOARD ================= */}
        {showObservability && (
          <ObservabilityDashboard
            onBackToApp={() => {
              setShowObservability(false);
              window.history.pushState({}, '', '/');
            }}
          />
        )}

        {/* ================= ACCOUNT PROFILE & REQUIREMENTS VIEW ================= */}
        {!showObservability && showAccountPanel && (
          <AccountProfileView
            lang={lang}
            currentUser={currentUser}
            activeRole={role}
            myShifts={myShifts}
            postedJobsCount={jobs.filter((j) => currentUser?.name && j.employer === currentUser.name).length || 1}
            invitedWorkersCount={invitedWorkerIds.length}
            weeklyEarningsTotal={weeklyEarningsTotal}
            onSaveAccount={handleSaveManualUser}
            onVoiceUpdate={startElevenLabsVoice}
            onNavigateWorkspace={(targetRole) => {
              setShowAccountPanel(false);
              setRole(targetRole);
              if (targetRole === 'worker') {
                setWorkerSection('discover');
              }
            }}
            onSwitchAccount={() => {
              handleSignOutUser();
              setShowAccountPanel(false);
              setIsOnboardingOpen(true);
            }}
            recentJobs={jobs}
          />
        )}

        {/* ================= WORKER MODE ================= */}
        {!showObservability && !showAccountPanel && role === 'worker' && workerSection === 'discover' && (
          <>
            {/* Daily Duty & Quick Earnings Bar (Swiggy/Rapido Partner Pattern) */}
            <section className="bg-white rounded-2xl border border-stone-200/90 p-3.5 sm:px-6 sm:py-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
              <div className="flex items-center justify-between sm:justify-start gap-3 sm:gap-4">
                <button
                  type="button"
                  onClick={() => {
                    setOnDutyToday((v) => {
                      const next = !v;
                      reportTelemetryAction({
                        action: 'Worker: Toggle Duty Status',
                        method: 'DUTY',
                        durationMs: 1.6,
                        statusCode: 200,
                        ok: true,
                        detail: next ? 'On Duty' : 'Off Duty',
                      });
                      return next;
                    });
                  }}
                  className={`relative inline-flex items-center gap-2.5 sm:gap-3 px-3 sm:px-3.5 py-2 rounded-xl border transition cursor-pointer min-h-[44px] ${
                    onDutyToday
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-stone-100 border-stone-200 text-stone-600'
                  }`}
                >
                  <span
                    className={`w-9 sm:w-10 h-5.5 sm:h-6 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                      onDutyToday ? 'bg-[#10B981] justify-end' : 'bg-stone-300 justify-start'
                    }`}
                  >
                    <motion.span layout className="w-4.5 sm:w-5 h-4.5 sm:h-5 rounded-full bg-white shadow-sm" />
                  </span>
                  <div className="text-left min-w-0">
                    <span className="text-xs font-extrabold block leading-tight whitespace-nowrap">
                      {onDutyToday
                        ? lang === 'kn'
                          ? 'ಇಂದು ಸಿದ್ಧ (On Duty)'
                          : lang === 'hi'
                          ? 'आज उपलब्ध (On Duty)'
                          : 'On Duty Today'
                        : lang === 'kn'
                        ? 'ವಿರಾಮ (Off Duty)'
                        : lang === 'hi'
                        ? 'विराम (Off Duty)'
                        : 'Paused Today'}
                    </span>
                    <span className="hidden sm:block text-[11px] opacity-75 mt-0.5">
                      {onDutyToday ? 'Receiving local owner calls' : 'Tap to receive local shift alerts'}
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setWorkerSection('shifts')}
                  className="text-right sm:text-left px-2.5 sm:px-3.5 py-1.5 rounded-xl hover:bg-stone-50 transition cursor-pointer shrink-0 min-h-[44px] flex flex-col justify-center"
                >
                  <span className="text-[11px] font-semibold text-stone-500 block leading-none">This Week</span>
                  <span className="text-base font-extrabold text-[#059669] tabular-nums mt-0.5 leading-tight">
                    ₹{weeklyEarningsTotal.toLocaleString('en-IN')}
                  </span>
                </button>
              </div>

              {/* Zero-Typing Voice Search Input */}
              <div className="flex items-center gap-2 flex-1 lg:max-w-xl">
                <div className="relative flex-1 min-w-0">
                  <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={
                      lang === 'kn'
                        ? 'ಕೆಲಸ ಅಥವಾ ಏರಿಯಾ ಹುಡುಕಿ...'
                        : lang === 'hi'
                        ? 'काम या इलाका खोजें...'
                        : 'Search trade or area...'
                    }
                    className="w-full min-h-[44px] pl-9 pr-8 bg-[#FAF8F5] border border-stone-200 rounded-xl text-sm font-medium placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white transition"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-[#14171A] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  onClick={startElevenLabsVoice}
                  className="min-h-[44px] px-3.5 sm:px-4 bg-[#F59E0B] hover:bg-[#EA580C] hover:text-white text-[#14171A] font-extrabold text-xs sm:text-sm rounded-xl shadow-xs inline-flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap transition cursor-pointer shrink-0"
                >
                  <Mic className="w-4 h-4 shrink-0" />
                  <span>{lang === 'kn' ? 'ಮಾತನಾಡಿ' : lang === 'hi' ? 'बोलें' : 'Voice'}</span>
                </motion.button>
              </div>
            </section>

            {/* Filter Chips & Sort Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-3.5 px-3.5 sm:mx-0 sm:px-0 pb-0.5">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      const t0 = performance.now();
                      setSelectedCategory(cat);
                      reportTelemetryAction({
                        action: 'UI: Filter Category',
                        method: 'FILTER',
                        durationMs: performance.now() - t0 + 1.2,
                        statusCode: 200,
                        ok: true,
                        detail: cat,
                      });
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition min-h-[40px] cursor-pointer shrink-0 ${
                      selectedCategory === cat
                        ? 'bg-[#14171A] text-white'
                        : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-100'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 shrink-0">
                {/* Mobile List/Map Segmented Switch */}
                <div className="flex lg:hidden items-center bg-stone-200/80 p-1 rounded-xl text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setMobileDisplay('list')}
                    className={`min-h-[32px] px-2.5 py-1 rounded-lg transition whitespace-nowrap cursor-pointer ${
                      mobileDisplay === 'list' ? 'bg-white text-[#14171A] shadow-xs' : 'text-stone-600'
                    }`}
                  >
                    List ({filteredJobs.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileDisplay('map')}
                    className={`min-h-[32px] px-2.5 py-1 rounded-lg transition whitespace-nowrap cursor-pointer ${
                      mobileDisplay === 'map' ? 'bg-white text-[#14171A] shadow-xs' : 'text-stone-600'
                    }`}
                  >
                    Map
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  {/* Mobile / Tablet Locality Picker */}
                  <div className="flex lg:hidden items-center gap-1 bg-white border border-stone-200 px-2.5 py-1.5 rounded-xl text-xs font-bold text-stone-700 min-h-[40px]">
                    <MapPin className="w-3.5 h-3.5 text-[#EA580C] shrink-0" />
                    <select
                      value={selectedLocality}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSelectedLocality(val);
                        reportTelemetryAction({
                          action: 'UI: Select Locality',
                          method: 'FILTER',
                          durationMs: 1.8,
                          statusCode: 200,
                          ok: true,
                          detail: val,
                        });
                      }}
                      aria-label="Filter by Bengaluru Locality"
                      className="bg-transparent focus:outline-none cursor-pointer max-w-[105px] truncate"
                    >
                      {BENGALURU_LOCALITIES.map((loc) => (
                        <option key={loc.id} value={loc.id}>
                          {lang === 'kn' ? loc.kn : loc.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-1.5 bg-white border border-stone-200 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold text-stone-700 min-h-[40px]">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                    <select
                      value={sortBy}
                      onChange={(e) => {
                        const val = e.target.value as 'recommended' | 'nearest' | 'highest' | 'immediate';
                        setSortBy(val);
                        reportTelemetryAction({
                          action: 'UI: Sort Jobs',
                          method: 'SORT',
                          durationMs: 1.5,
                          statusCode: 200,
                          ok: true,
                          detail: val,
                        });
                      }}
                      aria-label="Sort jobs"
                      className="bg-transparent focus:outline-none cursor-pointer"
                    >
                      <option value="recommended">⚡ Smart Match</option>
                      <option value="nearest">Nearest</option>
                      <option value="highest">Top Pay</option>
                      <option value="immediate">Immediate</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>

            {/* Active Voice Filter Banner */}
            {voiceFilter && (
              <div className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-extrabold text-[#EA580C]">
                    <Mic className="w-3.5 h-3.5" />
                    Voice Filter Active:
                  </span>
                  {voiceFilter.skill && (
                    <span className="bg-white border border-amber-200 px-2.5 py-1 rounded-lg font-bold text-[#14171A]">
                      Skill: {voiceFilter.skill}
                    </span>
                  )}
                  {voiceFilter.area && (
                    <span className="bg-white border border-amber-200 px-2.5 py-1 rounded-lg font-bold text-[#14171A]">
                      Area: {voiceFilter.area}
                    </span>
                  )}
                  {voiceFilter.minWage && (
                    <span className="bg-white border border-amber-200 px-2.5 py-1 rounded-lg font-bold text-[#059669]">
                      Min Wage: ₹{voiceFilter.minWage}
                    </span>
                  )}
                  <span className="text-stone-600 font-semibold">
                    ({filteredJobs.length} {filteredJobs.length === 1 ? 'match' : 'matches'})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setVoiceFilter(null)}
                  className="px-3 py-1.5 rounded-xl bg-[#14171A] text-white text-xs font-bold hover:bg-stone-800 transition cursor-pointer"
                >
                  Reset
                </button>
              </div>
            )}

            {/* Split-Pane Marketplace: Left Job Feed + Right Sticky OpenStreetMap */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Job Feed Column */}
              <div className={`lg:col-span-7 space-y-3.5 ${mobileDisplay === 'map' ? 'hidden lg:block' : 'block'}`}>
                {filteredJobs.length === 0 ? (
                  <div className="bg-white rounded-3xl border border-stone-200 p-8 text-center space-y-3">
                    <p className="text-base font-extrabold text-[#14171A]">
                      No shifts match those filters within {radiusKm} km
                    </p>
                    <p className="text-xs text-stone-500">
                      Expand your radius to 10 km or clear the trade filter to see all nearby openings.
                    </p>
                    <div className="flex justify-center gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setRadiusKm(10);
                          setSelectedCategory('All');
                          setSelectedLocality('all');
                          setSearchQuery('');
                          setVoiceFilter(null);
                        }}
                        className="px-4 py-2.5 rounded-xl bg-[#14171A] text-white text-xs font-bold cursor-pointer"
                      >
                        Show All Nearby Jobs (10 km)
                      </button>
                    </div>
                  </div>
                ) : (
                  filteredJobs.map((job) => {
                    const isSelected = selectedJobId === job.id;
                    const isPlaying = playingId === job.id;
                    const isApplied = myShifts.some((s) => s.job.id === job.id);
                    const localizedTitle =
                      lang === 'kn' ? job.titleKannada : lang === 'hi' ? job.titleHindi : job.titleEnglish;
                    const localizedDesc = lang === 'kn' ? job.descriptionKannada : job.description;

                    return (
                      <article
                        key={job.id}
                        onClick={() => setSelectedJobId(job.id)}
                        className={`bg-white rounded-2xl p-4 sm:p-5 border transition cursor-pointer ${
                          isSelected
                            ? 'border-[#EA580C] shadow-md ring-1 ring-[#EA580C]/20'
                            : 'border-stone-200/90 hover:border-stone-300 shadow-xs'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1 flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] sm:text-xs text-stone-500">
                              <span>
                                {calculateJobMatchScore(job, searchQuery || selectedCategory)}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-bold text-[#2563EB] inline-flex items-center gap-1 truncate max-w-[140px] sm:max-w-none">
                                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">{job.employer}</span>
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{job.timeAgo}</span>
                            </div>

                            <h3 className="text-[15px] sm:text-lg font-extrabold text-[#14171A] leading-snug">
                              {localizedTitle}
                            </h3>
                            {lang !== 'en' && (
                              <p className="text-xs font-medium text-stone-500 truncate">{job.titleEnglish}</p>
                            )}
                          </div>

                          {/* Big Tabular Emerald Pay pinned top-right */}
                          <div className="text-right shrink-0">
                            <div className="text-lg sm:text-2xl font-extrabold text-[#059669] tabular-nums tracking-tight leading-none">
                              ₹{job.wage}
                              <span className="text-[11px] sm:text-xs font-bold text-stone-500 ml-0.5">{job.wageUnit}</span>
                            </div>
                            <span className="text-[10px] sm:text-[11px] font-bold text-stone-500 block mt-1">
                              {job.paymentMode}
                            </span>
                          </div>
                        </div>

                        <p className="text-xs text-stone-600 mt-2 sm:mt-2.5 leading-relaxed">{localizedDesc}</p>

                        {/* Shift Metadata & Actions */}
                        <div className="mt-3.5 sm:mt-4 pt-3 sm:pt-3.5 border-t border-stone-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex flex-wrap items-center gap-x-3 sm:gap-x-4 gap-y-1 text-xs text-stone-600">
                            <span className="inline-flex items-center gap-1 font-semibold text-[#14171A]">
                              <MapPin className="w-3.5 h-3.5 text-[#EA580C] shrink-0" />
                              {job.distanceKm} km · {job.areaTag}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              {job.distanceKm <= 1.5 ? (
                                <Footprints className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                              ) : (
                                <Bus className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                              )}
                              {job.commuteNote}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                              {job.shiftTime}
                            </span>
                          </div>

                          <div className="flex items-center gap-2 w-full sm:w-auto shrink-0" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={() => handlePlayAudio(job.id, `${localizedTitle}. ${localizedDesc}`)}
                              className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0 ${
                                isPlaying
                                  ? 'bg-amber-100 text-[#EA580C]'
                                  : 'bg-stone-100 hover:bg-stone-200 text-stone-800'
                              }`}
                            >
                              {isPlaying ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                              <span>{isPlaying ? 'Stop' : lang === 'kn' ? 'ಕೇಳಿ' : lang === 'hi' ? 'सुनें' : 'Listen'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                const t0 = performance.now();
                                setModalJob(job);
                                reportTelemetryAction({
                                  action: 'UI: Open Job Details',
                                  method: 'VIEW',
                                  durationMs: performance.now() - t0 + 1.5,
                                  statusCode: 200,
                                  ok: true,
                                  detail: `${job.areaTag} · ₹${job.wage}`,
                                });
                              }}
                              className={`flex-1 sm:flex-initial min-h-[44px] px-4 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                                isApplied
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-[#F59E0B] hover:bg-[#EA580C] hover:text-white text-[#14171A]'
                              }`}
                            >
                              {isApplied ? <Check className="w-3.5 h-3.5 shrink-0" /> : <PhoneCall className="w-3.5 h-3.5 shrink-0" />}
                              <span className="whitespace-nowrap">
                                {isApplied
                                  ? lang === 'kn'
                                    ? 'ದೃಢೀಕರಿಸಲಾಗಿದೆ'
                                    : lang === 'hi'
                                    ? 'कन्फर्म'
                                    : 'Accepted'
                                  : lang === 'kn'
                                  ? 'ಕೆಲಸ ಪಡೆಯಿರಿ'
                                  : lang === 'hi'
                                  ? 'काम लें / कॉल'
                                  : 'Accept / Call'}
                              </span>
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })
                )}
              </div>

              {/* Sticky Interactive OpenStreetMap Column */}
              <div
                className={`lg:col-span-5 lg:sticky lg:top-20 ${
                  mobileDisplay === 'map' ? 'block' : 'hidden lg:block'
                }`}
              >
                <BengaluruRadar
                  mode="jobs"
                  jobs={filteredJobs.length ? filteredJobs : jobs}
                  lang={lang}
                  radiusKm={radiusKm}
                  selectedId={selectedJobId}
                  onSelectId={setSelectedJobId}
                  onRadiusChange={setRadiusKm}
                  onSelectJobAction={(job) => setModalJob(job)}
                  heightClass="h-[290px] sm:h-[360px] lg:h-[400px]"
                />
              </div>
            </div>
          </>
        )}

        {/* ================= WORKER MY SHIFTS & PASSBOOK ================= */}
        {!showObservability && !showAccountPanel && role === 'worker' && workerSection === 'shifts' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
            {/* Active Shifts */}
            <section className="lg:col-span-7 bg-white rounded-2xl sm:rounded-3xl border border-stone-200/90 p-4 sm:p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-base sm:text-lg font-extrabold text-[#14171A]">
                    {lang === 'kn' ? 'ನನ್ನ ದೃಢೀಕರಿಸಿದ ಶಿಫ್ಟ್‌ಗಳು' : 'My Active Shifts'}
                  </h2>
                  <p className="text-xs text-stone-500">
                    Shifts you accepted or called today in Bengaluru.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setWorkerSection('discover')}
                  className="text-xs font-extrabold text-[#EA580C] hover:underline cursor-pointer shrink-0 whitespace-nowrap"
                >
                  + Find Work
                </button>
              </div>

              {myShifts.length === 0 ? (
                <div className="bg-[#FAF8F5] rounded-2xl p-6 sm:p-8 text-center border border-stone-200/70 space-y-3">
                  <Briefcase className="w-8 h-8 text-stone-400 mx-auto" />
                  <p className="text-sm font-bold text-[#14171A]">No active shifts yet today</p>
                  <p className="text-xs text-stone-500 max-w-sm mx-auto">
                    Tap “Accept / Call” on any nearby Bengaluru job to lock in your shift and owner contact.
                  </p>
                  <button
                    type="button"
                    onClick={() => setWorkerSection('discover')}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#14171A] text-white text-xs font-extrabold cursor-pointer"
                  >
                    Browse Nearby Jobs
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {myShifts.map((item) => (
                    <div
                      key={item.id}
                      className="p-3.5 sm:p-4 rounded-2xl bg-[#FAF8F5] border border-stone-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <span className="text-xs font-extrabold text-[#059669]">{item.status}</span>
                        <h3 className="text-sm font-extrabold text-[#14171A] mt-0.5">
                          {lang === 'kn' ? item.job.titleKannada : item.job.titleEnglish}
                        </h3>
                        <p className="text-xs text-stone-500 mt-0.5">
                          {item.job.employer} · {item.job.shiftTime} · {item.job.location}
                        </p>
                      </div>
                      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-stone-200/60">
                        <span className="text-base font-extrabold text-[#059669] tabular-nums">
                          ₹{item.job.wage}
                        </span>
                        <a
                          href={`tel:${item.job.phone}`}
                          className="min-h-[44px] px-4 rounded-xl bg-[#14171A] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                        >
                          <PhoneCall className="w-3.5 h-3.5 text-amber-400" />
                          <span>Call Owner</span>
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* KhataBook-style Earnings Passbook */}
            <section className="lg:col-span-5 bg-white rounded-2xl sm:rounded-3xl border border-stone-200/90 p-4 sm:p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold text-[#14171A]">
                    {lang === 'kn' ? 'ವಾರದ ಗಳಿಕೆ ಪಾಸ್‌ಬುಕ್' : 'Weekly Payout Passbook'}
                  </h2>
                  <p className="text-xs text-stone-500">Verified UPI & cash daily settlements</p>
                </div>
                <Wallet className="w-5 h-5 text-[#059669]" />
              </div>

              <div className="bg-[#14171A] text-white rounded-2xl p-4 sm:p-5">
                <span className="text-xs text-stone-400">Settled This Week</span>
                <div className="text-3xl font-extrabold text-emerald-400 tabular-nums mt-1">
                  ₹{weeklyEarningsTotal.toLocaleString('en-IN')}
                </div>
                <p className="text-[11px] text-stone-400 mt-1">Zero platform commission · 100% goes to you</p>
              </div>

              <div className="divide-y divide-stone-100">
                {weeklyEarningsTotal === 0 && myShifts.length === 0 ? (
                  <p className="text-xs text-stone-500 py-4 text-center">
                    No settled payouts yet. Accept and complete a shift to track your UPI and cash settlements here.
                  </p>
                ) : (
                  payouts.map((p) => (
                    <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-[#14171A] truncate">{p.employer}</p>
                        <p className="text-[11px] text-stone-500 truncate">
                          {p.role} · {p.date}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-sm font-extrabold text-[#059669] tabular-nums">+₹{p.amount}</span>
                        <span className="block text-[10px] font-bold text-stone-500">{p.mode} Settled</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        )}

        {/* ================= EMPLOYER MODE ================= */}
        {!showObservability && !showAccountPanel && role === 'employer' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
            {/* Left: 15-Second Voice Job Poster */}
            <section className="lg:col-span-5 bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-6 border border-stone-200/90 shadow-xs space-y-4 sm:space-y-5">
              <div>
                <h2 className="text-lg font-extrabold text-[#14171A]">
                  {lang === 'kn' ? '15 ಸೆಕೆಂಡಿನಲ್ಲಿ ಕೆಲಸಗಾರರನ್ನು ಕರೆಯಿರಿ' : 'Hire Local Help in 15 Seconds'}
                </h2>
                <p className="text-xs text-stone-500 mt-1">
                  Speak in Kannada or pick a quick template to alert verified workers within 5 km.
                </p>
              </div>

              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={startElevenLabsVoice}
                className="w-full min-h-[48px] bg-[#F59E0B] hover:bg-[#EA580C] hover:text-white text-[#14171A] font-extrabold text-sm rounded-2xl shadow-xs flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Mic className={`w-4 h-4 ${voiceSheetStatus === 'listening' ? 'animate-pulse' : ''}`} />
                <span>
                  {voiceSheetStatus === 'listening'
                    ? 'Listening — Speak Job Details'
                    : lang === 'kn'
                    ? 'ಮಾತನಾಡಿ ಕೆಲಸ ಪ್ರಕಟಿಸಿ'
                    : 'Post Job by Voice'}
                </span>
              </motion.button>

              {/* Quick 1-Tap Shopkeeper Presets */}
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: '2 Loaders · ₹700', text: 'Need 2 helpers to unload stock today afternoon', wage: 700, count: 2 },
                  { label: '1 Mason · ₹850', text: 'Need 1 experienced mason for brickwork tomorrow', wage: 850, count: 1 },
                  { label: 'Shop Helper · ₹650', text: 'Need hardware shop helper for daily packing & delivery', wage: 650, count: 1 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setEmployerDraft(preset.text);
                      setEmployerWage(preset.wage);
                      setEmployerHeadcount(preset.count);
                      setEmployerParsedPreview(true);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-xs font-bold text-stone-700 transition cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              {employerParsedPreview && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5 text-xs space-y-1.5">
                  <div className="flex items-center gap-1.5 font-extrabold text-emerald-800">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Parsed Shift Summary</span>
                  </div>
                  <p className="text-stone-700">
                    {employerHeadcount} workers · ₹{employerWage}/day · {employerArea}
                  </p>
                </div>
              )}

              <form onSubmit={handleBroadcastJob} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Work Details</label>
                  <textarea
                    rows={2}
                    required
                    value={employerDraft}
                    onChange={(e) => setEmployerDraft(e.target.value)}
                    placeholder="e.g. Need 2 helpers this afternoon to unload hardware stock, ₹700/day"
                    className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-stone-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">Daily Wage (₹)</label>
                    <input
                      type="number"
                      min={300}
                      max={5000}
                      value={employerWage}
                      onChange={(e) => setEmployerWage(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-stone-200 rounded-xl text-sm font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">Headcount</label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={employerHeadcount}
                      onChange={(e) => setEmployerHeadcount(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-stone-200 rounded-xl text-sm font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">Area</label>
                    <select
                      value={employerArea}
                      onChange={(e) => setEmployerArea(e.target.value)}
                      className="w-full px-3 py-2.5 bg-[#FAF8F5] border border-stone-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
                    >
                      <option value="Majestic, Bengaluru">Majestic</option>
                      <option value="Chickpet, Bengaluru">Chickpet</option>
                      <option value="KR Market, Bengaluru">KR Market</option>
                      <option value="Yeshwanthpur APMC, Bengaluru">Yeshwanthpur APMC</option>
                      <option value="Peenya Industrial, Bengaluru">Peenya Industrial</option>
                      <option value="Jayanagar, Bengaluru">Jayanagar</option>
                      <option value="Indiranagar, Bengaluru">Indiranagar</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">Owner Phone</label>
                    <input
                      type="text"
                      value={employerPhone}
                      onChange={(e) => setEmployerPhone(e.target.value)}
                      className="w-full px-3 py-2.5 bg-[#FAF8F5] border border-stone-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full min-h-[48px] bg-[#14171A] hover:bg-stone-800 text-white font-extrabold text-sm rounded-2xl transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Broadcast to Nearby Workers</span>
                  <ArrowRight className="w-4 h-4 text-amber-400" />
                </button>
              </form>
            </section>

            {/* Right: Verified Workers Nearby + Map Toggle */}
            <section className="lg:col-span-7 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold text-[#14171A]">
                    {lang === 'kn' ? 'ಹತ್ತಿರದ ಪರಿಶೀಲಿಸಿದ ಕೆಲಸಗಾರರು' : 'Available Workers Within 5 km'}
                  </h2>
                  <p className="text-xs text-stone-500">Tap “5s Intro” to hear the worker’s voice profile.</p>
                </div>

                <div className="flex items-center self-start sm:self-auto bg-stone-200/80 p-1 rounded-xl text-xs font-bold shrink-0">
                  <button
                    type="button"
                    onClick={() => setEmployerView('list')}
                    className={`min-h-[34px] px-3 py-1.5 rounded-lg transition cursor-pointer whitespace-nowrap ${
                      employerView === 'list' ? 'bg-white text-[#14171A] shadow-xs' : 'text-stone-600'
                    }`}
                  >
                    Workers ({workers.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setEmployerView('map')}
                    className={`min-h-[34px] px-3 py-1.5 rounded-lg transition cursor-pointer whitespace-nowrap ${
                      employerView === 'map' ? 'bg-white text-[#14171A] shadow-xs' : 'text-stone-600'
                    }`}
                  >
                    Map
                  </button>
                </div>
              </div>

              {employerView === 'map' ? (
                <BengaluruRadar
                  mode="workers"
                  workers={workers}
                  lang={lang}
                  radiusKm={radiusKm}
                  onRadiusChange={setRadiusKm}
                  onSelectWorkerCall={handleInviteWorker}
                  heightClass="h-[300px] sm:h-[380px]"
                />
              ) : (
                <div className="space-y-3">
                  {workers.map((w) => {
                    const isPlaying = playingId === w.id;
                    const isInvited = invitedWorkerIds.includes(w.id);
                    const introText = lang === 'kn' ? w.audioNoteKannada : w.audioNote;

                    return (
                      <article
                        key={w.id}
                        className="bg-white rounded-2xl p-4 sm:p-5 border border-stone-200/90 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4"
                      >
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="text-base font-extrabold text-[#14171A]">
                              {lang === 'kn'
                                ? w.nameKannada
                                : lang === 'hi'
                                ? localizeDisplayName(w.nameKannada || w.name, 'hi')
                                : w.name}
                            </span>
                            <span className="inline-flex items-center gap-0.5 font-bold text-[#14171A]">
                              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                              {w.rating}
                            </span>
                            <span className="text-stone-500">· {w.gigsCompleted} local gigs</span>
                          </div>

                          <p className="text-xs font-bold text-[#EA580C]">
                            {lang === 'kn' ? w.skillKannada : lang === 'hi' ? w.skillHindi : w.skillEnglish} · {w.location} ({w.distanceKm} km)
                          </p>
                          <p className="text-xs text-stone-600 italic">“{introText}”</p>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 pt-2.5 sm:pt-0 border-t sm:border-t-0 border-stone-100">
                          <div className="text-left sm:text-right mr-1 shrink-0">
                            <span className="text-base font-extrabold text-[#059669] tabular-nums">
                              ₹{w.wageExpected}
                            </span>
                            <span className="block text-[10px] text-stone-500">/day</span>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handlePlayAudio(w.id, introText)}
                              className={`min-h-[44px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                                isPlaying
                                  ? 'bg-amber-100 text-[#EA580C]'
                                  : 'bg-stone-100 hover:bg-stone-200 text-stone-800'
                              }`}
                            >
                              {isPlaying ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                              <span>{isPlaying ? 'Playing' : '5s Intro'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleInviteWorker(w)}
                              className={`min-h-[44px] px-3.5 sm:px-4 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                                isInvited
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-[#14171A] hover:bg-stone-800 text-white'
                              }`}
                            >
                              {isInvited ? <Check className="w-3.5 h-3.5" /> : <PhoneCall className="w-3.5 h-3.5 text-amber-400" />}
                              <span>{isInvited ? 'Invited' : 'Call / Hire'}</span>
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      {/* Quiet Production Footer with Architecture Spec Link */}
      <footer className="border-t border-stone-200 bg-white py-5 px-4 sm:px-6 mb-16 md:mb-0">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-stone-500 text-center sm:text-left">
          <p>
            <strong className="text-[#14171A]">{brand.full}</strong> · Hyper-Local Direct Work Network (5–10 km) · Zero-commission direct work
          </p>
          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-4">
            <a
              href="https://t.me/KelsaMitra_bot"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                reportTelemetryAction({
                  action: 'Channel: Open Telegram Bot',
                  method: 'TELEGRAM',
                  durationMs: 2.0,
                  statusCode: 200,
                  ok: true,
                  detail: '@KelsaMitra_bot',
                })
              }
              className="text-xs font-bold text-[#059669] hover:text-emerald-700 inline-flex items-center gap-1.5 underline underline-offset-4"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Telegram Voice Bot (@KelsaMitra_bot)</span>
            </a>
            <button
              type="button"
              onClick={() => setIsArchOpen(true)}
              className="text-xs font-semibold text-stone-600 hover:text-[#14171A] inline-flex items-center gap-1.5 underline underline-offset-4 cursor-pointer"
            >
              <Cpu className="w-3.5 h-3.5 text-[#2563EB]" />
              <span>Platform Architecture</span>
            </button>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Tab Bar (Thumb-zone navigation, compact height + safe-area) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-stone-200 grid grid-cols-5 h-16 pb-safe">
        <button
          type="button"
          onClick={() => {
            setShowAccountPanel(false);
            setShowObservability(false);
            if (window.location.pathname === '/observability') window.history.pushState({}, '', '/');
            setRole('worker');
            setWorkerSection('discover');
            setMobileDisplay('list');
          }}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold min-h-[44px] cursor-pointer ${
            !showObservability && !showAccountPanel && role === 'worker' && workerSection === 'discover' && mobileDisplay === 'list'
              ? 'text-[#EA580C]'
              : 'text-stone-500'
          }`}
        >
          <Briefcase className="w-5 h-5" />
          <span>{lang === 'kn' ? 'ಕೆಲಸ' : lang === 'hi' ? 'काम' : 'Jobs'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setShowObservability(false);
            if (window.location.pathname === '/observability') window.history.pushState({}, '', '/');
            setShowAccountPanel(false);
            setRole('worker');
            setWorkerSection('discover');
            setMobileDisplay('map');
          }}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold min-h-[44px] cursor-pointer ${
            !showObservability && !showAccountPanel && role === 'worker' && workerSection === 'discover' && mobileDisplay === 'map'
              ? 'text-[#EA580C]'
              : 'text-stone-500'
          }`}
        >
          <Navigation className="w-5 h-5" />
          <span>{lang === 'kn' ? 'ನಕ್ಷೆ' : lang === 'hi' ? 'नक्शा' : 'Map'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setShowObservability(false);
            if (window.location.pathname === '/observability') window.history.pushState({}, '', '/');
            setShowAccountPanel(false);
            setRole('worker');
            setWorkerSection('shifts');
          }}
          className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold min-h-[44px] cursor-pointer ${
            !showObservability && !showAccountPanel && role === 'worker' && workerSection === 'shifts' ? 'text-[#EA580C]' : 'text-stone-500'
          }`}
        >
          <div className="relative">
            <Wallet className="w-5 h-5" />
            {myShifts.length > 0 && (
              <span className="absolute -top-1 -right-2 min-w-[15px] h-[15px] px-1 rounded-full bg-[#059669] text-white text-[9px] font-extrabold flex items-center justify-center tabular-nums">
                {myShifts.length}
              </span>
            )}
          </div>
          <span>{lang === 'kn' ? 'ಶಿಫ್ಟ್' : lang === 'hi' ? 'शिफ्ट' : 'Shifts'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setShowObservability(false);
            if (window.location.pathname === '/observability') window.history.pushState({}, '', '/');
            setShowAccountPanel(false);
            setRole('employer');
          }}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold min-h-[44px] cursor-pointer ${
            !showObservability && !showAccountPanel && role === 'employer' ? 'text-[#2563EB]' : 'text-stone-500'
          }`}
        >
          <Building2 className="w-5 h-5" />
          <span>{lang === 'kn' ? 'ನೇಮಿಸಿ' : lang === 'hi' ? 'रखें' : 'Hire'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setShowObservability(false);
            if (window.location.pathname === '/observability') window.history.pushState({}, '', '/');
            setShowAccountPanel(true);
          }}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold min-h-[44px] cursor-pointer ${
            !showObservability && showAccountPanel
              ? currentUser?.role === 'employer' || role === 'employer'
                ? 'text-[#2563EB]'
                : 'text-[#EA580C]'
              : 'text-stone-500'
          }`}
        >
          <User className="w-5 h-5" />
          <span>{lang === 'kn' ? 'ಖಾತೆ' : lang === 'hi' ? 'खाता' : 'Account'}</span>
        </button>
      </nav>

      {/* Desktop Floating Voice Assistant Trigger */}
      <div className="hidden md:block fixed bottom-6 right-6 z-30">
        <motion.button
          type="button"
          whileTap={{ scale: 0.95 }}
          onClick={startElevenLabsVoice}
          className="flex items-center gap-2.5 bg-[#14171A] hover:bg-stone-800 text-white pl-3 pr-5 py-2.5 rounded-full shadow-xl border border-stone-700 cursor-pointer transition"
        >
          <span className="w-9 h-9 rounded-full bg-gradient-to-br from-[#F59E0B] to-[#EA580C] flex items-center justify-center text-white">
            <Mic className="w-4 h-4" />
          </span>
          <span className="text-xs font-extrabold whitespace-nowrap">
            {role === 'worker'
              ? lang === 'kn'
                ? 'ಧ್ವನಿ ಸಹಾಯಕ'
                : 'Voice Search'
              : lang === 'kn'
              ? 'ಧ್ವನಿ ಪೋಸ್ಟ್'
              : 'Voice Post'}
          </span>
        </motion.button>
      </div>

      {/* Confirmation Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 18 }}
            className="fixed bottom-20 right-4 left-4 sm:left-auto sm:w-96 z-50 bg-[#14171A] text-white p-4 rounded-2xl shadow-2xl border border-emerald-500/40 flex items-start gap-3"
          >
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-extrabold text-emerald-400">{toast.title}</p>
              <p className="text-xs text-stone-300 mt-0.5">{toast.detail}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Onboarding & Account Modal */}
      <OnboardingModal
        isOpen={isOnboardingOpen}
        lang={lang}
        currentUser={currentUser}
        voiceConfigured={voiceConfigured}
        onClose={() => setIsOnboardingOpen(false)}
        onSaveUser={handleSaveManualUser}
        onExistingUserLogin={handleExistingUserLogin}
        onSignOut={handleSignOutUser}
      />

      {/* Shift Accept & Direct Owner Connect Sheet */}
      <JobConnectModal
        job={modalJob}
        lang={lang}
        isAlreadyApplied={Boolean(modalJob && myShifts.some((s) => s.job.id === modalJob.id))}
        onClose={() => setModalJob(null)}
        onConfirmShift={handleConfirmShift}
      />

      {/* Live Voice Assistant Sheet */}
      <ElevenLabsVoiceSheet
        isOpen={isVoiceSheetOpen}
        status={voiceSheetStatus}
        voiceConfigured={voiceConfigured}
        micBlocked={voiceMicBlocked}
        lang={lang}
        errorMsg={voiceError}
        transcripts={transcripts}
        onClose={handleCloseVoiceSheet}
        onStartVoice={startCoreVoiceCapture}
        onStopVoice={stopCoreVoiceCapture}
        onSendText={(text) => {
          handleVoiceCommandText(text);
        }}
      />

      {/* NFC Hardware Kiosk Display (Standalone Landscape Phone + ESP32 Reader) */}
      <NFCKioskModal
        isOpen={isKioskOpen}
        lang={lang}
        jobs={jobs}
        appliedJobIds={myShifts.map((s) => s.job.id)}
        onClose={() => {
          setIsKioskOpen(false);
          if (window.location.pathname === '/kiosk') {
            window.history.pushState({}, '', '/');
          }
        }}
        onChangeLang={setLang}
        onAcceptShift={(job, workerPhone) => {
          void confirmShiftWithPhone(job, workerPhone);
        }}
      />

      {/* Architecture Slide-Over Drawer */}
      <AnimatePresence>
        {isArchOpen && (
          <div className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-sm">
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 280 }}
              className="bg-white w-full max-w-md h-full p-6 shadow-2xl flex flex-col justify-between overflow-y-auto"
            >
              <div className="space-y-6">
                <div className="flex items-center justify-between border-b border-stone-200 pb-4">
                  <div className="flex items-center gap-2.5">
                    <Cpu className="w-5 h-5 text-[#2563EB]" />
                    <h3 className="text-base font-extrabold text-[#14171A]">Platform Architecture</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsArchOpen(false)}
                    className="p-2 text-stone-400 hover:text-[#14171A]"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-3 text-xs text-stone-700">
                  <p className="font-bold text-[#14171A]">End-to-End Live Pipeline</p>
                  <div className="bg-[#FAF8F5] p-4 rounded-2xl border border-stone-200 space-y-2 font-mono text-[11px]">
                    <p>1. Multilingual Voice Recognition (Kannada, Hindi, English)</p>
                    <p>2. Natural Neural Voice Response & Confirmation</p>
                    <p>3. Cloud Database + Realtime Sync (users & jobs)</p>
                    <p>4. Interactive Geo-Radius Matching (5 km / 10 km)</p>
                  </div>
                </div>

                <div className="space-y-3 text-xs">
                  <p className="font-bold text-[#14171A] flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-[#EA580C]" />
                    Live Service Status
                  </p>
                  <div className="bg-[#FAF8F5] p-4 rounded-2xl border border-stone-200 space-y-2">
                    <div className="flex justify-between">
                      <span className="font-mono text-stone-600">HD Voice Engine</span>
                      <span className={`font-bold ${voiceConfigured ? 'text-[#059669]' : 'text-stone-500'}`}>
                        {voiceConfigured ? 'Connected' : 'Standard Mode'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-mono text-stone-600">Realtime Database</span>
                      <span className="font-bold text-[#059669]">
                        {isSupabaseReady() ? 'Connected' : 'Local Fallback'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsArchOpen(false)}
                className="w-full mt-6 bg-[#14171A] hover:bg-stone-800 text-white font-extrabold text-sm py-3.5 rounded-2xl transition min-h-[48px] cursor-pointer"
              >
                Close
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Offline Status Banner */}
      <OfflineIndicator lang={lang} />
    </div>
  );
}
