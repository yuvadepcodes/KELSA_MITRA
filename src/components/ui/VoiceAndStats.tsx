import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Mic, Volume2, VolumeX, Loader2, AlertCircle, Check, RotateCcw } from 'lucide-react';

export type VoiceOrbState = 'idle' | 'listening' | 'thinking' | 'speaking' | 'error';

export interface VoiceOrbProps {
  state: VoiceOrbState;
  size?: 'sm' | 'md' | 'lg';
  onClick?: () => void;
  ariaLabel?: string;
  className?: string;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'w-12 h-12',
  md: 'w-16 h-16',
  lg: 'w-[72px] h-[72px]',
};

export function VoiceOrb({
  state,
  size = 'md',
  onClick,
  ariaLabel = 'Voice Assistant',
  className = '',
}: VoiceOrbProps) {
  const prefersReduced = useReducedMotion();

  const bgClass =
    state === 'error'
      ? 'bg-[var(--color-danger)] text-white'
      : state === 'speaking'
      ? 'bg-[var(--color-success)] text-white'
      : state === 'listening'
      ? 'bg-[var(--color-accent)] text-[var(--color-on-accent)]'
      : state === 'thinking'
      ? 'bg-[var(--color-ink)] text-[var(--color-bg)]'
      : 'bg-[var(--color-accent)] text-[var(--color-on-accent)]';

  return (
    <div className={`relative inline-flex items-center justify-center ${className}`}>
      {!prefersReduced && (state === 'idle' || state === 'listening' || state === 'speaking') && (
        <motion.span
          aria-hidden="true"
          animate={
            state === 'listening'
              ? { scale: [1, 1.32, 1], opacity: [0.55, 0.15, 0.55] }
              : state === 'speaking'
              ? { scale: [1, 1.24, 1], opacity: [0.45, 0.1, 0.45] }
              : { scale: [1, 1.14, 1], opacity: [0.3, 0.08, 0.3] }
          }
          transition={{
            repeat: Infinity,
            duration: state === 'listening' ? 1.1 : state === 'speaking' ? 0.9 : 2.2,
          }}
          className={`absolute inset-0 rounded-full ${
            state === 'speaking' ? 'bg-[var(--color-success)]' : 'bg-[var(--color-accent)]'
          }`}
        />
      )}
      <motion.button
        type="button"
        whileTap={prefersReduced ? undefined : { scale: 0.94 }}
        onClick={onClick}
        aria-label={ariaLabel}
        className={`relative z-10 rounded-full flex items-center justify-center shadow-[var(--shadow-2)] cursor-pointer transition-colors ${SIZE_CLASSES[size]} ${bgClass}`}
      >
        {state === 'thinking' ? (
          <Loader2 className="w-6 h-6 animate-spin" />
        ) : state === 'speaking' ? (
          <Volume2 className="w-6 h-6" />
        ) : state === 'error' ? (
          <AlertCircle className="w-6 h-6" />
        ) : (
          <Mic className="w-6 h-6" />
        )}
      </motion.button>
    </div>
  );
}

export interface ListenButtonProps {
  isPlaying: boolean;
  label: string;
  stopLabel: string;
  onClick: () => void;
  className?: string;
}

export function ListenButton({
  isPlaying,
  label,
  stopLabel,
  onClick,
  className = '',
}: ListenButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-[48px] md:min-h-[40px] px-4 rounded-full text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
        isPlaying
          ? 'bg-[var(--color-accent)]/20 text-[var(--color-warning)] border border-[var(--color-accent)]'
          : 'bg-[var(--color-surface-2)] hover:bg-[var(--color-border)] text-[var(--color-ink)]'
      } ${className}`}
    >
      {isPlaying ? <VolumeX className="w-4 h-4 shrink-0" /> : <Volume2 className="w-4 h-4 shrink-0" />}
      <span>{isPlaying ? stopLabel : label}</span>
    </button>
  );
}

export interface ConfirmEchoProps {
  promptLabel: string;
  heardText: string;
  confirmLabel: string;
  redoLabel: string;
  onConfirm: () => void;
  onRedo: () => void;
}

export function ConfirmEcho({
  promptLabel,
  heardText,
  confirmLabel,
  redoLabel,
  onConfirm,
  onRedo,
}: ConfirmEchoProps) {
  return (
    <div className="bg-[var(--color-surface-2)] border border-[var(--color-border)] rounded-[var(--radius-card)] p-4 space-y-3">
      <p className="text-xs font-semibold text-[var(--color-ink-muted)]">{promptLabel}</p>
      <p className="text-xl font-extrabold text-[var(--color-ink)] tabular tracking-wide">{heardText}</p>
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={onConfirm}
          className="min-h-[48px] rounded-full bg-[var(--color-success)] text-white text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90 transition"
        >
          <Check className="w-4 h-4" />
          <span>{confirmLabel}</span>
        </button>
        <button
          type="button"
          onClick={onRedo}
          className="min-h-[48px] rounded-full bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-ink)] text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[var(--color-surface-2)] transition"
        >
          <RotateCcw className="w-4 h-4" />
          <span>{redoLabel}</span>
        </button>
      </div>
    </div>
  );
}

export interface StatTileProps {
  label: string;
  value: number;
  prefix?: string;
  suffix?: string;
  highlight?: boolean;
  animateCount?: boolean;
}

export function StatTile({
  label,
  value,
  prefix = '',
  suffix = '',
  highlight = false,
  animateCount = false,
}: StatTileProps) {
  const prefersReduced = useReducedMotion();
  const [displayValue, setDisplayValue] = useState(value);

  useEffect(() => {
    if (!animateCount || prefersReduced) {
      setDisplayValue(value);
      return;
    }
    const start = displayValue;
    const diff = value - start;
    if (diff === 0) return;
    const duration = 450;
    const startTime = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      setDisplayValue(Math.round(start + diff * progress));
      if (progress < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, animateCount, prefersReduced]);

  return (
    <div className="bg-[var(--color-surface-2)] border border-[var(--color-border)] rounded-[var(--radius-card)] p-4">
      <span className="text-xs font-semibold text-[var(--color-ink-muted)] block">{label}</span>
      <span
        className={`text-xl sm:text-2xl font-extrabold tabular mt-1 block ${
          highlight ? 'text-[var(--color-success)]' : 'text-[var(--color-ink)]'
        }`}
      >
        {prefix}
        {displayValue.toLocaleString('en-IN')}
        {suffix}
      </span>
    </div>
  );
}
