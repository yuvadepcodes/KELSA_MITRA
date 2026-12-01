import React from 'react';
import {
  ShieldCheck,
  MapPin,
  Clock,
  Footprints,
  Bus,
  PhoneCall,
  Check,
  Wrench,
  Hammer,
  Zap,
  Paintbrush,
  Truck,
  HardHat,
  Briefcase,
  Star,
} from 'lucide-react';
import { Job, Worker } from '../../services/jobService';
import { SupportedLang } from '../../services/voiceService';
import { t } from '../../i18n';
import { localizeDisplayName } from '../../utils/transliterate';
import { Card } from './Primitives';
import { ListenButton } from './VoiceAndStats';

function getTradeIcon(categoryOrSkill: string) {
  const s = categoryOrSkill.toLowerCase();
  if (s.includes('electr')) return <Zap className="w-5 h-5" />;
  if (s.includes('plumb')) return <Wrench className="w-5 h-5" />;
  if (s.includes('mason') || s.includes('construct') || s.includes('carpent')) return <Hammer className="w-5 h-5" />;
  if (s.includes('paint')) return <Paintbrush className="w-5 h-5" />;
  if (s.includes('driv') || s.includes('deliv')) return <Truck className="w-5 h-5" />;
  if (s.includes('load') || s.includes('helper')) return <HardHat className="w-5 h-5" />;
  return <Briefcase className="w-5 h-5" />;
}

export interface JobCardProps {
  job: Job;
  lang: SupportedLang;
  selected?: boolean;
  isPlaying?: boolean;
  isApplied?: boolean;
  onSelect?: () => void;
  onHover?: () => void;
  onListen: () => void;
  onAction: () => void;
}

export function JobCard({
  job,
  lang,
  selected = false,
  isPlaying = false,
  isApplied = false,
  onSelect,
  onHover,
  onListen,
  onAction,
}: JobCardProps) {
  const localizedTitle =
    lang === 'kn' ? job.titleKannada : lang === 'hi' ? job.titleHindi : job.titleEnglish;
  const localizedDesc = lang === 'kn' ? job.descriptionKannada : job.description;

  return (
    <Card
      selected={selected}
      interactive={Boolean(onSelect)}
      onClick={onSelect}
      onMouseEnter={onHover}
      className="p-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="flex items-start gap-3.5 flex-1 min-w-0">
          <div className="w-11 h-11 rounded-full bg-[var(--color-accent)]/15 text-[var(--color-warning)] flex items-center justify-center shrink-0">
            {getTradeIcon(job.category || job.titleEnglish)}
          </div>

          <div className="space-y-1 flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--color-ink-muted)]">
              <span className="font-bold text-[var(--color-info)] inline-flex items-center gap-1">
                {job.verifiedEmployer && <ShieldCheck className="w-3.5 h-3.5 shrink-0" />}
                <span>{job.employer}</span>
              </span>
              <span aria-hidden="true">·</span>
              <span>{job.timeAgo}</span>
              <span aria-hidden="true">·</span>
              <span className="font-bold text-[var(--color-warning)]">
                {job.slotsLeft === 1
                  ? t(lang, 'discover.spotLeft')
                  : t(lang, 'discover.spotsLeft', { count: job.slotsLeft })}
              </span>
            </div>

            <h3 className="text-base sm:text-lg font-extrabold text-[var(--color-ink)] leading-snug">
              {localizedTitle}
            </h3>
            {lang !== 'en' && (
              <p className="text-xs font-medium text-[var(--color-ink-muted)]">{job.titleEnglish}</p>
            )}
          </div>
        </div>

        {/* Wage Visual Anchor */}
        <div className="sm:text-right shrink-0 flex sm:block items-baseline justify-between border-t sm:border-t-0 pt-2.5 sm:pt-0 border-[var(--color-border)]">
          <div className="text-2xl font-extrabold text-[var(--color-success)] tabular tracking-tight">
            ₹{job.wage}
            <span className="text-xs font-bold text-[var(--color-ink-muted)] ml-0.5">{job.wageUnit}</span>
          </div>
          <span className="inline-block text-[11px] font-bold text-[var(--color-ink-muted)] bg-[var(--color-surface-2)] px-2.5 py-0.5 rounded-full mt-1">
            {job.paymentMode}
          </span>
        </div>
      </div>

      <p className="text-sm text-[var(--color-ink-muted)] mt-3 leading-relaxed">{localizedDesc}</p>

      {/* Metadata & Actions */}
      <div className="mt-4 pt-3.5 border-t border-[var(--color-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[var(--color-ink-muted)]">
          <span className="inline-flex items-center gap-1 font-bold text-[var(--color-ink)]">
            <MapPin className="w-3.5 h-3.5 text-[var(--color-warning)] shrink-0" />
            {job.distanceKm} km · {job.areaTag}
          </span>
          <span className="inline-flex items-center gap-1">
            {job.distanceKm <= 1.5 ? (
              <Footprints className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Bus className="w-3.5 h-3.5 shrink-0" />
            )}
            {job.commuteNote}
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 shrink-0" />
            {job.shiftTime}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
          <ListenButton
            isPlaying={isPlaying}
            label={t(lang, 'discover.listen')}
            stopLabel={t(lang, 'discover.stop')}
            onClick={onListen}
          />

          <button
            type="button"
            onClick={onAction}
            className={`min-h-[48px] md:min-h-[40px] px-5 rounded-full text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
              isApplied
                ? 'bg-[var(--color-success)]/15 text-[var(--color-success)] border border-[var(--color-success)]/30'
                : 'bg-[var(--color-accent)] hover:bg-[var(--color-accent-strong)] text-[var(--color-on-accent)]'
            }`}
          >
            {isApplied ? <Check className="w-4 h-4" /> : <PhoneCall className="w-4 h-4" />}
            <span>{isApplied ? t(lang, 'discover.accepted') : t(lang, 'discover.acceptShift')}</span>
          </button>
        </div>
      </div>
    </Card>
  );
}

export interface WorkerCardProps {
  worker: Worker;
  lang: SupportedLang;
  isPlaying?: boolean;
  isInvited?: boolean;
  onListen: () => void;
  onInvite: () => void;
}

export function WorkerCard({
  worker,
  lang,
  isPlaying = false,
  isInvited = false,
  onListen,
  onInvite,
}: WorkerCardProps) {
  const introText = lang === 'kn' ? worker.audioNoteKannada : worker.audioNote;

  return (
    <Card className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-start gap-3.5 min-w-0">
        <div className="w-11 h-11 rounded-full bg-[var(--color-accent)]/15 text-[var(--color-warning)] flex items-center justify-center shrink-0">
          {getTradeIcon(worker.skillEnglish)}
        </div>
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-base font-extrabold text-[var(--color-ink)]">
              {lang === 'kn'
                ? worker.nameKannada
                : lang === 'hi'
                ? localizeDisplayName(worker.nameKannada || worker.name, 'hi')
                : worker.name}
            </span>
            <span className="inline-flex items-center gap-0.5 font-bold text-[var(--color-ink)] tabular">
              <Star className="w-3.5 h-3.5 fill-[var(--color-accent)] text-[var(--color-accent)]" />
              {worker.rating}
            </span>
            <span className="text-[var(--color-ink-muted)]">· {worker.gigsCompleted} local gigs</span>
          </div>

          <p className="text-xs font-bold text-[var(--color-warning)]">
            {lang === 'kn' ? worker.skillKannada : lang === 'hi' ? worker.skillHindi : worker.skillEnglish} ·{' '}
            {worker.location} ({worker.distanceKm} km)
          </p>
          <p className="text-xs text-[var(--color-ink-muted)] italic">“{introText}”</p>
        </div>
      </div>

      <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
        <div className="text-left sm:text-right mr-1">
          <span className="text-lg font-extrabold text-[var(--color-success)] tabular">
            ₹{worker.wageExpected}
          </span>
          <span className="block text-[11px] text-[var(--color-ink-muted)]">/day</span>
        </div>

        <ListenButton
          isPlaying={isPlaying}
          label={t(lang, 'employer.intro')}
          stopLabel={t(lang, 'employer.playing')}
          onClick={onListen}
        />

        <button
          type="button"
          onClick={onInvite}
          className={`min-h-[48px] md:min-h-[40px] px-4 rounded-full text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer ${
            isInvited
              ? 'bg-[var(--color-success)]/15 text-[var(--color-success)] border border-[var(--color-success)]/30'
              : 'bg-[var(--color-ink)] hover:opacity-90 text-[var(--color-bg)]'
          }`}
        >
          {isInvited ? (
            <Check className="w-4 h-4" />
          ) : (
            <PhoneCall className="w-4 h-4 text-[var(--color-accent)]" />
          )}
          <span>{isInvited ? t(lang, 'employer.invited') : t(lang, 'employer.callHire')}</span>
        </button>
      </div>
    </Card>
  );
}
