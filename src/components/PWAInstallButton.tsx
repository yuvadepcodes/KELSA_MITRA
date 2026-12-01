import React, { useState } from 'react';
import { Download, Share, PlusSquare, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { SupportedLang } from '../services/voiceService';

interface PWAInstallButtonProps {
  lang?: SupportedLang;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ lang = 'kn' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const label =
    lang === 'kn' ? 'ಆ್ಯಪ್ ಇನ್‌ಸ್ಟಾಲ್' : lang === 'hi' ? 'ऐप इंस्टॉल' : 'Install App';

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center justify-center gap-1.5 min-h-[36px] min-w-[36px] px-2 sm:px-3 py-1 rounded-xl bg-[#14171A] hover:bg-stone-800 text-white text-xs font-extrabold shadow-xs transition cursor-pointer whitespace-nowrap shrink-0"
        title={label}
        aria-label={label}
      >
        <Download className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
        <span className="hidden sm:inline">{label}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center justify-center gap-1.5 min-h-[36px] min-w-[36px] px-2 sm:px-3 py-1 rounded-xl border border-stone-300 bg-white hover:bg-stone-100 text-[#14171A] text-xs font-extrabold transition cursor-pointer whitespace-nowrap shrink-0"
          title={label}
          aria-label={label}
        >
          <Download className="w-3.5 h-3.5 text-[#EA580C] shrink-0" />
          <span className="hidden sm:inline">{label}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-0 sm:p-4">
            <div className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl bg-white p-6 shadow-2xl border border-stone-200">
              <div className="flex items-center justify-between gap-3 mb-3">
                <h3 className="text-base font-extrabold text-[#14171A]">
                  {lang === 'kn'
                    ? 'iPhone ನಲ್ಲಿ ಇನ್‌ಸ್ಟಾಲ್ ಮಾಡಿ'
                    : lang === 'hi'
                    ? 'iPhone / iPad पर इंस्टॉल करें'
                    : 'Install KELSA Mitra on iPhone'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1.5 rounded-xl text-stone-400 hover:text-[#14171A] cursor-pointer"
                  aria-label="Close install guide"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3 text-xs text-stone-700 bg-[#FAF8F5] border border-stone-200 rounded-2xl p-4">
                <p className="flex items-center gap-2.5">
                  <Share className="w-4 h-4 text-[#2563EB] shrink-0" />
                  <span>
                    1. Tap the <strong>Share</strong> button in the Safari toolbar.
                  </span>
                </p>
                <p className="flex items-center gap-2.5">
                  <PlusSquare className="w-4 h-4 text-[#EA580C] shrink-0" />
                  <span>
                    2. Scroll down and tap <strong>Add to Home Screen</strong>.
                  </span>
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full min-h-[44px] rounded-2xl bg-[#14171A] hover:bg-stone-800 text-white text-xs font-extrabold transition cursor-pointer"
              >
                Got It
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
