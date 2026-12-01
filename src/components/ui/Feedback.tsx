import React from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { X, CheckCircle2 } from 'lucide-react';

export interface BottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}

export function BottomSheet({
  isOpen,
  onClose,
  title,
  children,
  maxWidthClass = 'sm:max-w-lg',
}: BottomSheetProps) {
  const prefersReduced = useReducedMotion();

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={title || 'Dialog'}
        >
          <motion.div
            initial={prefersReduced ? { opacity: 0 } : { y: '100%', opacity: 0.7 }}
            animate={{ y: 0, opacity: 1 }}
            exit={prefersReduced ? { opacity: 0 } : { y: '100%', opacity: 0 }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            className={`bg-[var(--color-surface)] text-[var(--color-ink)] w-full ${maxWidthClass} rounded-t-[var(--radius-sheet)] sm:rounded-[var(--radius-card)] p-5 sm:p-6 shadow-[var(--shadow-3)] border border-[var(--color-border)] max-h-[90vh] overflow-y-auto pb-[calc(1.25rem+env(safe-area-inset-bottom))]`}
          >
            <div className="w-10 h-1.5 bg-[var(--color-border)] rounded-full mx-auto mb-4 sm:hidden" />
            {title && (
              <div className="flex items-center justify-between gap-3 pb-3 mb-4 border-b border-[var(--color-border)]">
                <h2 className="text-lg font-extrabold">{title}</h2>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="min-h-[48px] min-w-[48px] rounded-full flex items-center justify-center text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-2)] hover:text-[var(--color-ink)] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            )}
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-xl bg-[var(--color-surface-2)] ${className}`}
      aria-hidden="true"
    />
  );
}

export interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({ icon, title, description, actionLabel, onAction }: EmptyStateProps) {
  return (
    <div className="bg-[var(--color-surface)] rounded-[var(--radius-card)] border border-[var(--color-border)] p-8 text-center space-y-3 shadow-[var(--shadow-1)]">
      <div className="w-12 h-12 rounded-full bg-[var(--color-surface-2)] text-[var(--color-ink-muted)] mx-auto flex items-center justify-center">
        {icon}
      </div>
      <h3 className="text-base font-extrabold text-[var(--color-ink)]">{title}</h3>
      <p className="text-sm text-[var(--color-ink-muted)] max-w-sm mx-auto">{description}</p>
      {actionLabel && onAction && (
        <div className="pt-2">
          <button
            type="button"
            onClick={onAction}
            className="min-h-[48px] px-6 rounded-full bg-[var(--color-ink)] text-[var(--color-bg)] text-sm font-bold cursor-pointer hover:opacity-90 transition"
          >
            {actionLabel}
          </button>
        </div>
      )}
    </div>
  );
}

export function Toast({
  toast,
}: {
  toast: { title: string; detail: string } | null;
}) {
  const prefersReduced = useReducedMotion();
  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          role="status"
          aria-live="polite"
          initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 18 }}
          className="fixed bottom-24 md:bottom-6 right-4 left-4 sm:left-auto sm:w-96 z-50 bg-[var(--color-ink)] text-[var(--color-bg)] p-4 rounded-[var(--radius-card)] shadow-[var(--shadow-3)] border border-[var(--color-success)]/40 flex items-start gap-3"
        >
          <CheckCircle2 className="w-5 h-5 text-[var(--color-success)] shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-extrabold text-[var(--color-success)]">{toast.title}</p>
            <p className="text-xs opacity-85 mt-0.5">{toast.detail}</p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
