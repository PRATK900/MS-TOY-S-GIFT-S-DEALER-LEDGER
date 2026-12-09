import { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  MoreVertical,
  Share,
  Smartphone,
} from 'lucide-react';
import { type InstallPlatform, usePWAInstall } from '../hooks/usePWAInstall';
import { BottomSheetFrame } from './KeypadSheets';

interface PWAInstallGuidePanelProps {
  compact?: boolean;
  onFeedback?: (message: string, tone?: 'success' | 'neutral') => void;
  onInstalled?: () => void;
}

export function PWAInstallGuidePanel({
  compact = false,
  onFeedback,
  onInstalled,
}: PWAInstallGuidePanelProps) {
  const {
    isInstallable,
    isInstalled,
    isIOS,
    isSafari,
    defaultPlatform,
    install,
  } = usePWAInstall();

  const [selectedPlatform, setSelectedPlatform] = useState<InstallPlatform>(defaultPlatform);
  const [installing, setInstalling] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    setSelectedPlatform(defaultPlatform);
  }, [defaultPlatform]);

  async function handleAndroidInstall() {
    if (installing) return;
    setInstalling(true);
    try {
      const result = await install();
      if (result === 'accepted') {
        onFeedback?.('✓ App installed on your Home Screen', 'success');
        onInstalled?.();
      } else if (result === 'dismissed') {
        onFeedback?.('Install cancelled — you can install anytime', 'neutral');
      }
    } finally {
      setInstalling(false);
    }
  }

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      onFeedback?.('✓ App link copied', 'success');
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      onFeedback?.('Copy link from your browser address bar', 'neutral');
    }
  }

  return (
    <div className={compact ? 'space-y-3' : 'space-y-4'}>
      {/* App Identity Preview */}
      <div className="flex items-center gap-3 rounded-[18px] bg-white px-3.5 py-3 shadow-[0_2px_10px_rgba(15,23,42,0.04)]">
        <img
          src={selectedPlatform === 'ios' ? '/apple-touch-icon.png' : '/pwa-192x192.png'}
          alt="M.S. Ledger app icon"
          referrerPolicy="no-referrer"
          className="h-12 w-12 shrink-0 rounded-[13px] border border-slate-200/70 object-cover"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-[14px] font-bold text-[#132238]">
            M.S. Ledger
          </p>
          <p className="mt-0.5 truncate text-[11.5px] font-medium text-[#60728B]">
            Full-screen · Offline ready · Instant launch
          </p>
        </div>
      </div>

      {/* Platform Switcher: Android | iOS */}
      <div
        role="tablist"
        aria-label="Select install platform"
        className="grid grid-cols-2 gap-1 rounded-[16px] bg-white p-1 shadow-[inset_0_0_0_1px_rgba(15,23,42,0.06)]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={selectedPlatform === 'android'}
          onClick={() => setSelectedPlatform('android')}
          className={`flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-[12px] px-3 text-[12.5px] font-bold transition-all ${
            selectedPlatform === 'android'
              ? 'bg-[var(--theme-accent)] text-white shadow-xs'
              : 'text-[#5A6B82] hover:bg-slate-50 hover:text-[#132238]'
          }`}
        >
          <Smartphone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="whitespace-nowrap">Android</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={selectedPlatform === 'ios'}
          onClick={() => setSelectedPlatform('ios')}
          className={`flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-[12px] px-3 text-[12.5px] font-bold transition-all ${
            selectedPlatform === 'ios'
              ? 'bg-[var(--theme-accent)] text-white shadow-xs'
              : 'text-[#5A6B82] hover:bg-slate-50 hover:text-[#132238]'
          }`}
        >
          <Share className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="whitespace-nowrap">iOS (iPhone)</span>
        </button>
      </div>

      {isInstalled ? (
        <div className="flex items-center gap-2.5 rounded-[18px] bg-[#ECFDF5] px-3.5 py-3 text-[12.5px] font-semibold text-[#047857]">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Installed on this device — running in full-screen Home Screen mode.</span>
        </div>
      ) : selectedPlatform === 'android' ? (
        <div className="space-y-3">
          {isInstallable ? (
            <button
              type="button"
              disabled={installing}
              onClick={() => void handleAndroidInstall()}
              className="ms-btn-primary flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-full px-4 text-[13.5px] font-bold disabled:opacity-60"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>{installing ? 'Opening Install Prompt…' : 'Install Android App'}</span>
            </button>
          ) : (
            <div className="rounded-[18px] bg-white px-3.5 py-3">
              <p className="text-[12.5px] font-bold text-[#132238]">
                Add to Android Home Screen
              </p>
              <ol className="mt-2 space-y-2 text-[12px] leading-relaxed text-[#5A6B82]">
                <li className="flex items-start gap-2">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--theme-accent-soft)] text-[11px] font-bold text-[var(--theme-accent-ink)]">
                    1
                  </span>
                  <span>
                    Open this app in <strong>Google Chrome</strong> or <strong>Edge</strong> on
                    Android.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--theme-accent-soft)] text-[11px] font-bold text-[var(--theme-accent-ink)]">
                    2
                  </span>
                  <span className="inline-flex flex-wrap items-center gap-1">
                    Tap the
                    <MoreVertical className="inline h-3.5 w-3.5 text-[#132238]" aria-hidden="true" />
                    <strong>Menu</strong> button at the top right.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--theme-accent-soft)] text-[11px] font-bold text-[var(--theme-accent-ink)]">
                    3
                  </span>
                  <span>
                    Tap <strong>Add to Home screen</strong> → <strong>Install</strong>.
                  </span>
                </li>
              </ol>

              <button
                type="button"
                onClick={() => void handleCopyLink()}
                className="ms-btn-secondary mt-3 flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-full px-4 text-[12.5px] font-semibold"
              >
                {copiedLink ? (
                  <Check className="h-3.5 w-3.5 text-[#059669]" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{copiedLink ? 'Link Copied' : 'Copy Link for Chrome'}</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="rounded-[18px] bg-white px-3.5 py-3">
            <p className="text-[12.5px] font-bold text-[#132238]">
              Add to iPhone / iPad Home Screen
            </p>
            {isIOS && !isSafari && (
              <p className="mt-1 text-[11.5px] font-semibold text-[#B45309]">
                Open this page in Safari first — iOS only installs Home Screen apps from Safari.
              </p>
            )}
            <ol className="mt-2 space-y-2 text-[12px] leading-relaxed text-[#5A6B82]">
              <li className="flex items-start gap-2">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--theme-accent-soft)] text-[11px] font-bold text-[var(--theme-accent-ink)]">
                  1
                </span>
                <span>
                  Open this link in <strong>Safari</strong> on your iPhone or iPad.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--theme-accent-soft)] text-[11px] font-bold text-[var(--theme-accent-ink)]">
                  2
                </span>
                <span className="inline-flex flex-wrap items-center gap-1">
                  Tap the
                  <Share className="inline h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
                  <strong>Share</strong> button in Safari&apos;s toolbar.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--theme-accent-soft)] text-[11px] font-bold text-[var(--theme-accent-ink)]">
                  3
                </span>
                <span>
                  Scroll down, tap <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.
                </span>
              </li>
            </ol>

            <button
              type="button"
              onClick={() => void handleCopyLink()}
              className="ms-btn-secondary mt-3 flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-full px-4 text-[12.5px] font-semibold"
            >
              {copiedLink ? (
                <Check className="h-3.5 w-3.5 text-[#059669]" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{copiedLink ? 'Link Copied' : 'Copy Link for Safari'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

interface PWAInstallSheetProps {
  onClose: () => void;
  onFeedback?: (message: string, tone?: 'success' | 'neutral') => void;
}

export function PWAInstallSheet({ onClose, onFeedback }: PWAInstallSheetProps) {
  return (
    <BottomSheetFrame
      title="Install App"
      subtitle="Add M.S. Ledger to iOS or Android Home Screen"
      onClose={onClose}
    >
      <div className="ios-ivory-panel rounded-[22px] p-4">
        <PWAInstallGuidePanel onFeedback={onFeedback} onInstalled={onClose} />
      </div>
    </BottomSheetFrame>
  );
}
