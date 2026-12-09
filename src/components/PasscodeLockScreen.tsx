import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, Delete, KeyRound, Lock, ShieldCheck, X } from 'lucide-react';
import {
  clearPasscode,
  loadPasscodeRecord,
  verifyPasscode,
  verifyRecoveryWord,
} from '../utils/passcodeStore';
import { BRAND_LOGO_PATH } from '../utils/statementExport';

interface PasscodeLockScreenProps {
  onUnlock: () => void;
  onRecoveredUnlock: () => void;
  onEmergencyEraseAndReset: () => void;
}

const KEYPAD_DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

function formatRemainingCountdown(ms: number): string {
  const totalSec = Math.max(1, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (mins > 0) {
    return `${mins}m ${String(secs).padStart(2, '0')}s`;
  }
  return `${secs}s`;
}

export function PasscodeLockScreen({
  onUnlock,
  onRecoveredUnlock,
  onEmergencyEraseAndReset,
}: PasscodeLockScreenProps) {
  const [pin, setPin] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [shakeKey, setShakeKey] = useState(0);
  const [lockoutUntil, setLockoutUntil] = useState<number>(() => {
    const rec = loadPasscodeRecord();
    return rec?.lockoutUntil && rec.lockoutUntil > Date.now() ? rec.lockoutUntil : 0;
  });
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [forgotOpen, setForgotOpen] = useState(false);
  const [recoveryInput, setRecoveryInput] = useState('');
  const [recoveryError, setRecoveryError] = useState('');
  const [recoveryBusy, setRecoveryBusy] = useState(false);
  const [showEraseConfirm, setShowEraseConfirm] = useState(false);
  const [eraseConfirmText, setEraseConfirmText] = useState('');

  const hasRecoveryWord = Boolean(loadPasscodeRecord()?.recoveryHash);
  const remainingLockoutMs = Math.max(0, lockoutUntil - nowMs);
  const isLockedOut = remainingLockoutMs > 0;

  useEffect(() => {
    if (!isLockedOut) return;
    const timer = window.setInterval(() => {
      const nextNow = Date.now();
      setNowMs(nextNow);
      if (nextNow >= lockoutUntil) {
        setLockoutUntil(0);
        setErrorMessage('');
      }
    }, 500);
    return () => window.clearInterval(timer);
  }, [isLockedOut, lockoutUntil]);

  const submitPin = useCallback(
    async (candidate: string) => {
      setVerifying(true);
      try {
        const result = await verifyPasscode(candidate);
        if (result.ok) {
          setPin('');
          setErrorMessage('');
          onUnlock();
          return;
        }

        setShakeKey((prev) => prev + 1);
        setPin('');
        if (result.lockedOut && result.lockoutUntil > Date.now()) {
          setLockoutUntil(result.lockoutUntil);
          setNowMs(Date.now());
          setErrorMessage('Too many incorrect tries. Please wait before trying again.');
        } else {
          const leftBeforeCooldown = Math.max(0, 5 - result.failedAttempts);
          setErrorMessage(
            leftBeforeCooldown > 0 && result.failedAttempts >= 3
              ? `Wrong PIN · ${leftBeforeCooldown} ${leftBeforeCooldown === 1 ? 'try' : 'tries'} before pause`
              : 'Incorrect 4-digit PIN'
          );
        }
      } catch {
        setPin('');
        setErrorMessage('Unable to verify PIN on this browser.');
      } finally {
        setVerifying(false);
      }
    },
    [onUnlock]
  );

  const handleDigit = useCallback(
    (digit: string) => {
      if (verifying || isLockedOut || forgotOpen) return;
      setErrorMessage('');
      setPin((prev) => {
        if (prev.length >= 4) return prev;
        const next = prev + digit;
        if (next.length === 4) {
          void submitPin(next);
        }
        return next;
      });
    },
    [verifying, isLockedOut, forgotOpen, submitPin]
  );

  const handleBackspace = useCallback(() => {
    if (verifying || isLockedOut || forgotOpen) return;
    setErrorMessage('');
    setPin((prev) => prev.slice(0, -1));
  }, [verifying, isLockedOut, forgotOpen]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (forgotOpen) {
        if (event.key === 'Escape') {
          setForgotOpen(false);
        }
        return;
      }
      if (/^[0-9]$/.test(event.key)) {
        event.preventDefault();
        handleDigit(event.key);
      } else if (event.key === 'Backspace') {
        event.preventDefault();
        handleBackspace();
      } else if (event.key === 'Escape') {
        setPin('');
        setErrorMessage('');
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [forgotOpen, handleDigit, handleBackspace]);

  async function handleRecoverySubmit(event: FormEvent) {
    event.preventDefault();
    if (recoveryBusy) return;
    if (!recoveryInput.trim()) {
      setRecoveryError('Enter your recovery word.');
      return;
    }
    setRecoveryBusy(true);
    setRecoveryError('');
    try {
      const ok = await verifyRecoveryWord(recoveryInput);
      if (ok) {
        clearPasscode();
        setForgotOpen(false);
        onRecoveredUnlock();
      } else {
        setRecoveryError('Recovery word does not match.');
      }
    } catch {
      setRecoveryError('Could not verify recovery word.');
    } finally {
      setRecoveryBusy(false);
    }
  }

  return (
    <div className="ios-pastel-canvas relative flex min-h-[100dvh] w-full flex-col items-center justify-center overflow-y-auto px-5 py-[max(24px,env(safe-area-inset-top))]">
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-[360px]"
      >
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center">
          <img
            src={BRAND_LOGO_PATH}
            alt="M.S. Toys & Gifts"
            referrerPolicy="no-referrer"
            className="h-[38px] w-auto max-w-[210px] object-contain select-none"
          />

          <div className="mt-5 flex h-12 w-12 items-center justify-center rounded-[16px] bg-white text-[var(--theme-accent)] shadow-[0_8px_22px_-8px_rgba(15,23,42,0.16)] ring-1 ring-slate-200/70">
            <Lock className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />
          </div>

          <h1 className="font-display mt-3.5 text-[20px] font-extrabold tracking-[-0.02em] text-[#132238]">
            Enter 4-Digit PIN
          </h1>
          <p className="mt-1 text-[13px] font-medium text-[#60728B]">
            Unlock M.S. Toys &amp; Gifts Dealer Ledger
          </p>

          {/* 4 Animated PIN Dots */}
          <motion.div
            key={shakeKey}
            animate={
              shakeKey > 0
                ? { x: [0, -11, 11, -8, 8, -4, 4, 0] }
                : { x: 0 }
            }
            transition={{ duration: 0.4 }}
            className="mt-6 flex items-center justify-center gap-4"
            aria-label={`${pin.length} of 4 digits entered`}
          >
            {[0, 1, 2, 3].map((index) => {
              const filled = index < pin.length;
              return (
                <motion.span
                  key={index}
                  animate={{
                    scale: filled ? 1.15 : 1,
                    backgroundColor: errorMessage
                      ? '#EF4444'
                      : filled
                        ? 'var(--theme-accent)'
                        : 'rgba(148, 163, 184, 0.25)',
                  }}
                  transition={{ type: 'spring', stiffness: 520, damping: 28 }}
                  className="h-4 w-4 rounded-full ring-1 ring-[#0F172A]/10"
                />
              );
            })}
          </motion.div>

          {/* Status / Cooldown Feedback */}
          <div className="mt-3.5 min-h-[22px] text-center">
            {isLockedOut ? (
              <p className="tabular-nums text-[12.5px] font-semibold text-[#DC2626]">
                Locked for {formatRemainingCountdown(remainingLockoutMs)}
              </p>
            ) : errorMessage ? (
              <p className="text-[12.5px] font-semibold text-[#DC2626]">{errorMessage}</p>
            ) : verifying ? (
              <p className="text-[12px] font-medium text-[#60728B]">Checking PIN…</p>
            ) : null}
          </div>
        </div>

        {/* iOS Tactile 4-Digit Numeric Keypad */}
        <div
          className={`mx-auto mt-5 grid max-w-[288px] grid-cols-3 gap-3.5 ${
            isLockedOut ? 'pointer-events-none opacity-45' : ''
          }`}
        >
          {KEYPAD_DIGITS.map((digit) => (
            <button
              key={digit}
              type="button"
              disabled={verifying || isLockedOut}
              onClick={() => handleDigit(digit)}
              className="font-display flex h-[64px] w-full cursor-pointer items-center justify-center rounded-full bg-white/95 text-[24px] font-bold text-[#132238] shadow-[0_6px_18px_-8px_rgba(15,23,42,0.18)] ring-1 ring-[#0F172A]/6 transition-transform duration-100 hover:bg-white active:scale-[0.93] active:bg-[var(--theme-accent-soft)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]"
            >
              {digit}
            </button>
          ))}

          {/* Bottom Left: Forgot PIN */}
          <button
            type="button"
            onClick={() => {
              setRecoveryInput('');
              setRecoveryError('');
              setShowEraseConfirm(!hasRecoveryWord);
              setEraseConfirmText('');
              setForgotOpen(true);
            }}
            className="flex h-[64px] w-full cursor-pointer items-center justify-center rounded-full text-[13px] font-semibold text-[#5A6B82] transition-colors hover:bg-white/60 hover:text-[#132238] active:scale-[0.95] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]"
          >
            Forgot?
          </button>

          {/* Bottom Center: 0 */}
          <button
            type="button"
            disabled={verifying || isLockedOut}
            onClick={() => handleDigit('0')}
            className="font-display flex h-[64px] w-full cursor-pointer items-center justify-center rounded-full bg-white/95 text-[24px] font-bold text-[#132238] shadow-[0_6px_18px_-8px_rgba(15,23,42,0.18)] ring-1 ring-[#0F172A]/6 transition-transform duration-100 hover:bg-white active:scale-[0.93] active:bg-[var(--theme-accent-soft)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]"
          >
            0
          </button>

          {/* Bottom Right: Backspace */}
          <button
            type="button"
            disabled={verifying || isLockedOut || pin.length === 0}
            onClick={handleBackspace}
            aria-label="Delete last digit"
            className="flex h-[64px] w-full cursor-pointer items-center justify-center rounded-full text-[#475569] transition-all hover:bg-white/60 hover:text-[#132238] active:scale-[0.93] disabled:opacity-35 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]"
          >
            <Delete className="h-6 w-6" strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <p className="mt-7 flex items-center justify-center gap-1.5 text-center text-[11.5px] font-medium text-[#7C8CA3]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#059669]" aria-hidden="true" />
          <span>Protected locally on this device</span>
        </p>
      </motion.div>

      {/* Forgot PIN Recovery Modal */}
      <AnimatePresence>
        {forgotOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setForgotOpen(false);
            }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4 backdrop-blur-[2px]"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Recover or reset PIN"
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              className="w-full max-w-[360px] rounded-[26px] bg-white p-5 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-[var(--theme-accent-soft)] text-[var(--theme-accent-ink)]">
                    <KeyRound className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="font-display text-[16px] font-bold text-[#132238]">
                      Forgot 4-Digit PIN?
                    </h2>
                    <p className="text-[11.5px] text-[#60728B]">
                      {hasRecoveryWord && !showEraseConfirm
                        ? 'Use your recovery word to unlock safely'
                        : 'Protect ledger privacy before resetting'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setForgotOpen(false)}
                  aria-label="Close"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-slate-100 text-[#64748B] hover:bg-slate-200"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {hasRecoveryWord && !showEraseConfirm ? (
                <form onSubmit={handleRecoverySubmit} className="mt-4 space-y-3">
                  <div>
                    <label className="mb-1.5 block text-[12px] font-semibold text-[#475569]">
                      Recovery Word
                    </label>
                    <input
                      type="text"
                      value={recoveryInput}
                      onChange={(e) => {
                        setRecoveryInput(e.target.value);
                        setRecoveryError('');
                      }}
                      placeholder="Enter your recovery word"
                      autoFocus
                      className="h-11 w-full rounded-[14px] bg-[#F8FAFC] px-3.5 text-[14px] text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-[#F1F5F9] focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]/30"
                    />
                    {recoveryError && (
                      <p className="mt-1.5 text-[12px] font-semibold text-[#DC2626]">
                        {recoveryError}
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={recoveryBusy}
                    className="ms-btn-primary flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-full text-[13.5px] font-bold disabled:opacity-60"
                  >
                    {recoveryBusy ? 'Checking…' : 'Unlock & Remove PIN'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowEraseConfirm(true)}
                    className="w-full cursor-pointer py-1.5 text-center text-[12px] font-semibold text-[#64748B] hover:text-[#DC2626]"
                  >
                    Forgot recovery word too?
                  </button>
                </form>
              ) : (
                <div className="mt-4 space-y-3">
                  <div className="flex items-start gap-2.5 rounded-[16px] bg-[#FEF2F2] p-3 text-[12px] leading-relaxed text-[#991B1B]">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" aria-hidden="true" />
                    <span>
                      To prevent unauthorized access to your dealer balances, resetting a forgotten
                      PIN without a recovery word will clear local ledger data on this device. You
                      can restore from a JSON backup file afterward.
                    </span>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-[12px] font-semibold text-[#475569]">
                      Type <strong>RESET</strong> to confirm
                    </label>
                    <input
                      type="text"
                      value={eraseConfirmText}
                      onChange={(e) => setEraseConfirmText(e.target.value)}
                      placeholder="RESET"
                      className="h-11 w-full rounded-[14px] bg-[#F8FAFC] px-3.5 text-[14px] font-semibold uppercase text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-[#F1F5F9] focus:outline-none"
                    />
                  </div>

                  <div className="flex gap-2">
                    {hasRecoveryWord && (
                      <button
                        type="button"
                        onClick={() => setShowEraseConfirm(false)}
                        className="ms-btn-secondary flex min-h-[44px] flex-1 cursor-pointer items-center justify-center rounded-full text-[13px] font-semibold"
                      >
                        Back
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={eraseConfirmText.trim().toUpperCase() !== 'RESET'}
                      onClick={() => {
                        setForgotOpen(false);
                        onEmergencyEraseAndReset();
                      }}
                      className="flex min-h-[44px] flex-1 cursor-pointer items-center justify-center rounded-full bg-[#DC2626] px-4 text-[13px] font-bold text-white transition-opacity hover:bg-[#B91C1C] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Erase &amp; Reset PIN
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
