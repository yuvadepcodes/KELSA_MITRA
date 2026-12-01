import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'icon';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  loading?: boolean;
  fullWidth?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--color-accent)] hover:bg-[var(--color-accent-strong)] text-[var(--color-on-accent)] shadow-[var(--shadow-1)] font-bold',
  secondary:
    'bg-[var(--color-ink)] hover:opacity-90 text-[var(--color-bg)] shadow-[var(--shadow-1)] font-bold',
  ghost:
    'bg-[var(--color-surface)] hover:bg-[var(--color-surface-2)] text-[var(--color-ink)] border border-[var(--color-border)] font-semibold',
  danger:
    'bg-[var(--color-danger)] hover:opacity-90 text-white font-bold',
  icon:
    'bg-[var(--color-surface-2)] hover:bg-[var(--color-border)] text-[var(--color-ink)]',
};

export function Button({
  variant = 'primary',
  loading = false,
  fullWidth = false,
  disabled,
  className = '',
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  const prefersReduced = useReducedMotion();
  const isIcon = variant === 'icon';

  return (
    <motion.button
      type={type}
      whileTap={prefersReduced || disabled || loading ? undefined : { scale: 0.97 }}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-full transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed min-h-[48px] ${
        isIcon ? 'min-w-[48px] p-2.5' : 'px-5 py-2.5 text-sm'
      } ${VARIANT_CLASSES[variant]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...(rest as Record<string, unknown>)}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin shrink-0" />}
      {children}
    </motion.button>
  );
}

export interface ChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
}

export function Chip({ active = false, className = '', children, type = 'button', ...rest }: ChipProps) {
  const prefersReduced = useReducedMotion();
  return (
    <motion.button
      type={type}
      whileTap={prefersReduced ? undefined : { scale: 0.97 }}
      className={`inline-flex items-center justify-center gap-1.5 rounded-full min-h-[44px] md:min-h-[38px] px-4 text-xs sm:text-sm font-bold whitespace-nowrap transition-colors cursor-pointer border ${
        active
          ? 'bg-[var(--color-ink)] text-[var(--color-bg)] border-[var(--color-ink)]'
          : 'bg-[var(--color-surface)] text-[var(--color-ink)] border-[var(--color-border)] hover:bg-[var(--color-surface-2)]'
      } ${className}`}
      {...(rest as Record<string, unknown>)}
    >
      {children}
    </motion.button>
  );
}

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  selected?: boolean;
  interactive?: boolean;
}

export function Card({ selected = false, interactive = false, className = '', children, ...rest }: CardProps) {
  return (
    <div
      className={`bg-[var(--color-surface)] rounded-[var(--radius-card)] border transition-all ${
        selected
          ? 'border-[var(--color-accent)] shadow-[var(--shadow-2)] ring-2 ring-[var(--color-accent)]/25'
          : 'border-[var(--color-border)] shadow-[var(--shadow-1)]'
      } ${interactive ? 'cursor-pointer hover:border-[var(--color-ink-muted)]/40' : ''} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}
