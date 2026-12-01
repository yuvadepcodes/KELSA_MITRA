import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { SupportedLang } from '../services/voiceService';

interface OfflineIndicatorProps {
  lang?: SupportedLang;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({ lang = 'kn' }) => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  const message =
    lang === 'kn'
      ? 'ಆಫ್‌ಲೈನ್ ಮೋಡ್ — ಉಳಿಸಿದ ಕೆಲಸಗಳು ಲಭ್ಯವಿವೆ'
      : lang === 'hi'
      ? 'ऑफलाइन मोड — सेव किए गए काम दिख रहे हैं'
      : 'Offline Mode — Cached shifts available';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 md:bottom-6 left-4 z-40 flex items-center gap-2 rounded-2xl bg-[#14171A] border border-amber-500/50 px-3.5 py-2 text-xs font-bold text-white shadow-xl"
    >
      <WifiOff className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
      <span>{message}</span>
    </div>
  );
};
