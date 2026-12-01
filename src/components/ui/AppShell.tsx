import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Briefcase,
  Wallet,
  Building2,
  User,
  MapPin,
  Mic,
  Cpu,
} from 'lucide-react';
import { SupportedLang } from '../../services/voiceService';
import { UserAccount } from '../../services/supabaseService';
import { TUMAKURU_LOCALITIES } from '../../services/jobService';
import { getBrandParts, localizeDisplayName, localizeRoleLabel } from '../../utils/transliterate';
import { t } from '../../i18n';
import { VoiceOrb, VoiceOrbState } from './VoiceAndStats';

export type NavTab = 'discover' | 'shifts' | 'employer' | 'account';

export interface AppShellProps {
  lang: SupportedLang;
  onLangChange: (lang: SupportedLang) => void;
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  role: 'worker' | 'employer';
  currentUser: UserAccount | null;
  myShiftsCount: number;
  selectedLocality: string;
  onLocalityChange: (loc: string) => void;
  voiceState: VoiceOrbState;
  onOpenVoice: () => void;
  onOpenOnboarding: () => void;
  onOpenArch: () => void;
  children: React.ReactNode;
}

export function AppShell({
  lang,
  onLangChange,
  activeTab,
  onSelectTab,
  role,
  currentUser,
  myShiftsCount,
  selectedLocality,
  onLocalityChange,
  voiceState,
  onOpenVoice,
  onOpenOnboarding,
  onOpenArch,
  children,
}: AppShellProps) {
  const prefersReduced = useReducedMotion();
  const brand = getBrandParts(lang);

  const navItems: { id: NavTab; label: string; icon: React.ReactNode }[] = [
    { id: 'discover', label: t(lang, 'nav.discover'), icon: <Briefcase className="w-5 h-5" /> },
    {
      id: 'shifts',
      label: `${t(lang, 'nav.shifts')}${myShiftsCount > 0 ? ` (${myShiftsCount})` : ''}`,
      icon: <Wallet className="w-5 h-5" />,
    },
    { id: 'employer', label: t(lang, 'nav.employer'), icon: <Building2 className="w-5 h-5" /> },
    { id: 'account', label: t(lang, 'nav.profile'), icon: <User className="w-5 h-5" /> },
  ];

  return (
    <div className="min-h-screen bg-[var(--color-bg)] text-[var(--color-ink)] flex flex-col">
      {/* TopBar */}
      <header className="sticky top-0 z-30 bg-[var(--color-surface)]/95 backdrop-blur-md border-b border-[var(--color-border)]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Brand Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              onSelectTab('discover');
            }}
            className="text-xl font-extrabold tracking-tight text-[var(--color-ink)] whitespace-nowrap shrink-0 inline-flex items-baseline"
          >
            <span>{brand.prefix}</span>
            <span className={`text-[var(--color-accent-strong)] ml-0.5 ${brand.suffixFontClass}`}>
              {brand.suffix}
            </span>
          </a>

          {/* Tablet (md to lg) horizontal nav */}
          <nav className="hidden md:flex lg:hidden items-center gap-5 text-sm font-semibold text-[var(--color-ink-muted)]">
            {navItems.slice(0, 3).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`py-1.5 border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === item.id
                    ? 'border-[var(--color-accent)] text-[var(--color-ink)] font-bold'
                    : 'border-transparent hover:text-[var(--color-ink)]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Right Controls: Desktop Voice Mic, Locality, Language Switcher, Profile */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {/* Persistent Desktop/Tablet Mic Trigger */}
            <button
              type="button"
              onClick={onOpenVoice}
              title={t(lang, 'nav.voiceHint')}
              className="hidden md:inline-flex items-center gap-2 min-h-[42px] pl-2.5 pr-4 rounded-full bg-[var(--color-accent)] hover:bg-[var(--color-accent-strong)] text-[var(--color-on-accent)] text-xs font-extrabold shadow-[var(--shadow-1)] cursor-pointer transition"
            >
              <span className="w-7 h-7 rounded-full bg-[var(--color-ink)] text-[var(--color-bg)] flex items-center justify-center">
                <Mic className="w-3.5 h-3.5" />
              </span>
              <span className="whitespace-nowrap">
                {role === 'employer' ? t(lang, 'nav.voicePost') : t(lang, 'nav.voiceSearch')}
              </span>
              <kbd className="hidden xl:inline-block text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/10">
                Space
              </kbd>
            </button>

            {/* Locality Selector (lg+) */}
            <div className="hidden xl:flex items-center gap-1.5 text-xs font-semibold bg-[var(--color-surface-2)] px-3 py-2 rounded-full border border-[var(--color-border)]">
              <MapPin className="w-3.5 h-3.5 text-[var(--color-accent-strong)] shrink-0" />
              <select
                value={selectedLocality}
                onChange={(e) => onLocalityChange(e.target.value)}
                aria-label="Select Tumakuru Locality"
                className="bg-transparent text-xs font-bold text-[var(--color-ink)] focus:outline-none cursor-pointer"
              >
                {TUMAKURU_LOCALITIES.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {lang === 'kn' ? loc.kn : loc.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Native-Script Language Switcher */}
            <div
              className="relative flex items-center bg-[var(--color-surface-2)] p-1 rounded-full text-xs font-bold border border-[var(--color-border)]"
              role="group"
              aria-label="Language switcher"
            >
              {(['kn', 'hi', 'en'] as SupportedLang[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => onLangChange(code)}
                  className={`relative z-10 min-h-[36px] md:min-h-[32px] px-2.5 sm:px-3 rounded-full transition-colors whitespace-nowrap cursor-pointer ${
                    lang === code
                      ? 'text-[var(--color-ink)]'
                      : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                  }`}
                >
                  {lang === code && (
                    <motion.span
                      layoutId="langPill"
                      transition={prefersReduced ? { duration: 0 } : { type: 'spring', stiffness: 450, damping: 35 }}
                      className="absolute inset-0 bg-[var(--color-surface)] rounded-full shadow-[var(--shadow-1)] -z-10"
                    />
                  )}
                  {code === 'kn' ? 'ಕನ್ನಡ' : code === 'hi' ? 'हिन्दी' : 'English'}
                </button>
              ))}
            </div>

            {/* Profile Pill (Desktop/Tablet) */}
            <button
              type="button"
              onClick={() => {
                if (currentUser) onSelectTab('account');
                else onOpenOnboarding();
              }}
              className="hidden sm:inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-full border border-[var(--color-border)] bg-[var(--color-surface-2)] hover:bg-[var(--color-border)]/60 text-xs font-bold text-[var(--color-ink)] transition cursor-pointer max-w-[170px]"
            >
              <User className="w-3.5 h-3.5 shrink-0 text-[var(--color-accent-strong)]" />
              <span className="truncate">
                {currentUser
                  ? `${localizeDisplayName(currentUser.name, lang)} · ${localizeRoleLabel(currentUser.role, lang)}`
                  : t(lang, 'nav.signIn')}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Body: Left Desktop Rail + Main Workspace */}
      <div className="flex-1 max-w-[1440px] w-full mx-auto flex">
        {/* Desktop Left Navigation Rail (1024px+) */}
        <aside className="hidden lg:flex flex-col w-56 shrink-0 border-r border-[var(--color-border)] bg-[var(--color-surface)]/50 p-4 gap-1.5 sticky top-16 h-[calc(100vh-4rem)]">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`w-full min-h-[48px] px-4 rounded-full flex items-center gap-3 text-sm font-bold transition cursor-pointer ${
                  isActive
                    ? 'bg-[var(--color-accent)]/18 text-[var(--color-ink)] border border-[var(--color-accent)]/40'
                    : 'text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-2)] hover:text-[var(--color-ink)]'
                }`}
              >
                <span className={isActive ? 'text-[var(--color-accent-strong)]' : ''}>{item.icon}</span>
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}

          <div className="mt-auto pt-4 border-t border-[var(--color-border)]">
            <button
              type="button"
              onClick={onOpenArch}
              className="w-full min-h-[44px] px-3 rounded-full flex items-center gap-2 text-xs font-semibold text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-2)] hover:text-[var(--color-ink)] cursor-pointer transition"
            >
              <Cpu className="w-4 h-4 text-[var(--color-info)] shrink-0" />
              <span className="truncate">{t(lang, 'nav.architecture')}</span>
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <div className="flex-1 min-w-0 flex flex-col">
          <main
            id="top"
            className="flex-1 w-full px-4 sm:px-6 py-5 sm:py-6 pb-32 md:pb-10 space-y-6"
          >
            {children}
          </main>

          {/* Quiet Footer */}
          <footer className="border-t border-[var(--color-border)] bg-[var(--color-surface)] py-4 px-4 sm:px-6 mb-20 md:mb-0">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[var(--color-ink-muted)]">
              <p>
                <strong className="text-[var(--color-ink)]">{brand.full}</strong> · {t(lang, 'nav.footerTagline')}
              </p>
              <button
                type="button"
                onClick={onOpenArch}
                className="lg:hidden text-xs font-semibold text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] inline-flex items-center gap-1.5 underline underline-offset-4 cursor-pointer"
              >
                <Cpu className="w-3.5 h-3.5 text-[var(--color-info)]" />
                <span>{t(lang, 'nav.architecture')}</span>
              </button>
            </div>
          </footer>
        </div>
      </div>

      {/* Mobile Bottom Tab Bar with Center-Docked 68px Mic */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-[var(--color-surface)]/95 backdrop-blur-md border-t border-[var(--color-border)] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 items-center h-[68px] px-1">
          <MobileTabButton
            active={activeTab === 'discover'}
            onClick={() => onSelectTab('discover')}
            icon={<Briefcase className="w-5 h-5" />}
            label={t(lang, 'nav.discover')}
          />
          <MobileTabButton
            active={activeTab === 'shifts'}
            onClick={() => onSelectTab('shifts')}
            icon={<Wallet className="w-5 h-5" />}
            label={myShiftsCount > 0 ? `${t(lang, 'nav.shifts')} (${myShiftsCount})` : t(lang, 'nav.shifts')}
          />

          {/* Center-docked Hero Mic */}
          <div className="flex items-center justify-center -mt-6">
            <VoiceOrb
              state={voiceState}
              size="lg"
              onClick={onOpenVoice}
              ariaLabel={t(lang, 'nav.voiceSearch')}
            />
          </div>

          <MobileTabButton
            active={activeTab === 'employer'}
            onClick={() => onSelectTab('employer')}
            icon={<Building2 className="w-5 h-5" />}
            label={t(lang, 'nav.employer')}
          />
          <MobileTabButton
            active={activeTab === 'account'}
            onClick={() => onSelectTab('account')}
            icon={<User className="w-5 h-5" />}
            label={t(lang, 'nav.profile')}
          />
        </div>
      </nav>
    </div>
  );
}

function MobileTabButton({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold px-1 cursor-pointer transition-colors ${
        active ? 'text-[var(--color-accent-strong)]' : 'text-[var(--color-ink-muted)]'
      }`}
    >
      {icon}
      <span className="truncate max-w-full">{label}</span>
    </button>
  );
}
