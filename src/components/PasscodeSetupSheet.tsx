import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Delete, KeyRound, ShieldCheck } from 'lucide-react';
import {
  clearPasscode,
  saveNewPasscode,
  verifyPasscode,
} from '../utils/passcodeStore';
import { BottomSheetFrame } from './KeypadSheets';

export type PasscodeSheetMode = 'setup' | 'change' | 'disable';

interface PasscodeSetupSheetProps {
  mode: PasscodeSheetMode;
  onComplete: (result: { mode: PasscodeSheetMode; hasRecoveryWord?: boolean }) => void;
  onClose: () => void;
}

type Step = 'verify-current' | 'enter-new' | 'confirm-new' | 'recovery-word';

const KEYPAD_DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

export function PasscodeSetupSheet({
  mode,
  onComplete,
  onClose,
}: PasscodeSetupSheetProps) {
  const [step, setStep] = useState<Step>(mode === 'setup' ? 'enter-new' : 'verify-current');
  const [digits, setDigits] = useState('');
  const [firstPin, setFirstPin] = useState('');
  const [recoveryWord, setRecoveryWord] = useState('');
  const [error, setError] = useState('');
  const [shakeKey, setShakeKey] = useState(0);
  const [busy, setBusy] = useState(false);

  const triggerError = useCallback((message: string) => {
    setError(message);
    setDigits('');
    setShakeKey((prev) => prev + 1);
  }, []);

  const handleFourDigitsComplete = useCallback(
    async (entered: string) => {
      if (step === 'verify-current') {
        setBusy(true);
        try {
          const check = await verifyPasscode(entered);
          if (!check.ok) {
            triggerError(
              check.lockedOut
                ? 'Too many incorrect tries. Wait a moment and try again.'
                : 'Current PIN is incorrect'
            );
            return;
          }
          if (mode === 'disable') {
            clearPasscode();
            onComplete({ mode: 'disable' });
            return;
          }
          setDigits('');
          setError('');
          setStep('enter-new');
        } catch {
          triggerError('Could not verify current PIN.');
        } finally {
          setBusy(false);
        }
        return;
      }

      if (step === 'enter-new') {
        setFirstPin(entered);
        setDigits('');
        setError('');
        setStep('confirm-new');
        return;
      }

      if (step === 'confirm-new') {
        if (entered !== firstPin) {
          triggerError('PINs did not match — re-enter to confirm');
          return;
        }
        if (mode === 'change') {
          setBusy(true);
          try {
            await saveNewPasscode({ pin: entered });
            onComplete({ mode: 'change' });
          } catch {
            triggerError('Could not save new PIN.');
          } finally {
            setBusy(false);
          }
          return;
        }

        // For initial setup, offer optional recovery word step
        setDigits('');
        setError('');
        setStep('recovery-word');
      }
    },
    [step, mode, firstPin, onComplete, triggerError]
  );

  const handleDigit = useCallback(
    (d: string) => {
      if (busy || step === 'recovery-word') return;
      setError('');
      setDigits((prev) => {
        if (prev.length >= 4) return prev;
        const next = prev + d;
        if (next.length === 4) {
          void handleFourDigitsComplete(next);
        }
        return next;
      });
    },
    [busy, step, handleFourDigitsComplete]
  );

  const handleBackspace = useCallback(() => {
    if (busy || step === 'recovery-word') return;
    setError('');
    setDigits((prev) => prev.slice(0, -1));
  }, [busy, step]);

  useEffect(() => {
    if (step === 'recovery-word') return;
    function onKeyDown(event: KeyboardEvent) {
      if (/^[0-9]$/.test(event.key)) {
        event.preventDefault();
        handleDigit(event.key);
      } else if (event.key === 'Backspace') {
        event.preventDefault();
        handleBackspace();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [step, handleDigit, handleBackspace]);

  async function finalizeSetup(includeRecovery: boolean) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const cleaned = includeRecovery ? recoveryWord.trim() : '';
      await saveNewPasscode({
        pin: firstPin,
        recoveryWord: cleaned,
      });
      onComplete({ mode: 'setup', hasRecoveryWord: cleaned.length > 0 });
    } catch {
      setError('Could not save 4-digit PIN on this browser.');
    } finally {
      setBusy(false);
    }
  }

  function handleRecoveryFormSubmit(event: FormEvent) {
    event.preventDefault();
    void finalizeSetup(true);
  }

  const sheetTitle =
    mode === 'setup'
      ? 'Set 4-Digit PIN'
      : mode === 'change'
        ? 'Change 4-Digit PIN'
        : 'Turn Off PIN Lock';

  const stepPrompt =
    step === 'verify-current'
      ? 'Enter your current 4-digit PIN'
      : step === 'enter-new'
        ? mode === 'change'
          ? 'Choose a new 4-digit PIN'
          : 'Choose a 4-digit PIN to lock your ledger'
        : step === 'confirm-new'
          ? 'Re-enter your 4-digit PIN to confirm'
          : 'Optional backup word in case you forget your PIN';

  return (
    <BottomSheetFrame title={sheetTitle} subtitle={stepPrompt} onClose={onClose}>
      {step === 'recovery-word' ? (
        <form onSubmit={handleRecoveryFormSubmit} className="space-y-4">
          <div className="ios-ivory-panel rounded-[22px] p-4">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-[var(--theme-accent-soft)] text-[var(--theme-accent-ink)]">
                <KeyRound className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-bold text-[#132238]">Recovery Word (Optional)</p>
                <p className="mt-0.5 text-[12px] leading-relaxed text-[#60728B]">
                  Save a memorable word (like your shop street or family name) so you can unlock
                  without losing data if you ever forget your PIN.
                </p>
              </div>
            </div>

            <div className="mt-3.5">
              <input
                type="text"
                value={recoveryWord}
                onChange={(e) => {
                  setRecoveryWord(e.target.value);
                  setError('');
                }}
                placeholder="e.g. Sadar Bazar or your secret word"
                maxLength={40}
                autoFocus
                className="h-11 w-full rounded-[14px] bg-white px-3.5 text-[14px] text-[#0F172A] placeholder:text-[#94A3B8] shadow-[inset_0_0_0_1px_rgba(15,23,42,0.08)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]/35"
              />
              {error && <p className="mt-1.5 text-[12px] font-semibold text-[#DC2626]">{error}</p>}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="submit"
              disabled={busy || recoveryWord.trim().length < 2}
              className="ms-btn-primary flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-full text-[14px] font-bold disabled:opacity-45"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>{busy ? 'Saving PIN…' : 'Save PIN & Recovery Word'}</span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => void finalizeSetup(false)}
              className="ms-btn-secondary flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-full text-[13px] font-semibold"
            >
              Skip &amp; Enable PIN Now
            </button>
          </div>
        </form>
      ) : (
        <div className="pb-1">
          {/* 4 PIN Dots */}
          <motion.div
            key={shakeKey}
            animate={
              shakeKey > 0 ? { x: [0, -10, 10, -7, 7, -3, 3, 0] } : { x: 0 }
            }
            transition={{ duration: 0.36 }}
            className="flex items-center justify-center gap-4 pt-2 pb-1"
            aria-label={`${digits.length} of 4 digits entered`}
          >
            {[0, 1, 2, 3].map((idx) => {
              const filled = idx < digits.length;
              return (
                <motion.span
                  key={idx}
                  animate={{
                    scale: filled ? 1.16 : 1,
                    backgroundColor: error
                      ? '#EF4444'
                      : filled
                        ? 'var(--theme-accent)'
                        : 'rgba(148, 163, 184, 0.28)',
                  }}
                  transition={{ type: 'spring', stiffness: 520, damping: 28 }}
                  className="h-4 w-4 rounded-full ring-1 ring-[#0F172A]/10"
                />
              );
            })}
          </motion.div>

          <div className="mt-2.5 min-h-[20px] text-center">
            {error ? (
              <p className="text-[12px] font-semibold text-[#DC2626]">{error}</p>
            ) : step === 'confirm-new' ? (
              <button
                type="button"
                onClick={() => {
                  setFirstPin('');
                  setDigits('');
                  setError('');
                  setStep('enter-new');
                }}
                className="cursor-pointer text-[12px] font-semibold text-[var(--theme-accent)] hover:underline"
              >
                Start over
              </button>
            ) : null}
          </div>

          {/* Numeric Keypad */}
          <div className="mx-auto mt-4 grid max-w-[276px] grid-cols-3 gap-3">
            {KEYPAD_DIGITS.map((digit) => (
              <button
                key={digit}
                type="button"
                disabled={busy}
                onClick={() => handleDigit(digit)}
                className="font-display flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[18px] bg-[#F8FAFC] text-[22px] font-bold text-[#132238] ring-1 ring-slate-200/80 transition-transform duration-100 hover:bg-slate-100 active:scale-[0.94] active:bg-[var(--theme-accent-soft)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]"
              >
                {digit}
              </button>
            ))}

            <button
              type="button"
              onClick={onClose}
              className="flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[18px] text-[13px] font-semibold text-[#64748B] hover:bg-slate-100 active:scale-[0.95]"
            >
              Cancel
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => handleDigit('0')}
              className="font-display flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[18px] bg-[#F8FAFC] text-[22px] font-bold text-[#132238] ring-1 ring-slate-200/80 transition-transform duration-100 hover:bg-slate-100 active:scale-[0.94] active:bg-[var(--theme-accent-soft)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]"
            >
              0
            </button>

            <button
              type="button"
              disabled={busy || digits.length === 0}
              onClick={handleBackspace}
              aria-label="Delete last digit"
              className="flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[18px] text-[#475569] hover:bg-slate-100 active:scale-[0.94] disabled:opacity-35"
            >
              <Delete className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </BottomSheetFrame>
  );
}
