import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import type { PaymentMode } from '../types/ledger';
import { formatINR, formatPaymentModeLabel } from '../utils/ledgerMath';

export interface PaymentSuccessData {
  id: string;
  dealerId: string;
  dealerName: string;
  amount: number;
  paymentMode: PaymentMode;
  date: string;
  createdAt: string;
}

interface PaymentSuccessPopupProps {
  data: PaymentSuccessData;
  onClose: () => void;
}

const CONFETTI_COLORS = ['#4F46E5', '#EC4899', '#F59E0B', '#10B981'] as const;

function formatPaymentMetaDateTime(isoDate: string, createdAtISO: string): string {
  const clean = isoDate.slice(0, 10);
  const parts = clean.split('-').map(Number);
  let datePart = isoDate;
  if (parts.length === 3 && !parts.some((n) => Number.isNaN(n))) {
    const [year, month, day] = parts;
    const d = new Date(year, month - 1, day);
    const shortMonth = d.toLocaleDateString('en-IN', { month: 'short' });
    datePart = `${day} ${shortMonth}`;
  }

  const created = new Date(createdAtISO);
  if (Number.isNaN(created.getTime())) {
    return datePart;
  }

  let hours = created.getHours();
  const minutes = String(created.getMinutes()).padStart(2, '0');
  const period = hours >= 12 ? 'pm' : 'am';
  hours = hours % 12;
  if (hours === 0) hours = 12;

  return `${datePart}, ${hours}:${minutes} ${period}`;
}

export function PaymentSuccessPopup({ data, onClose }: PaymentSuccessPopupProps) {
  const prefersReducedMotion = useReducedMotion() ?? false;
  const [displayAmount, setDisplayAmount] = useState<number>(
    prefersReducedMotion ? data.amount : 0
  );
  const closedRef = useRef(false);

  const dismiss = () => {
    if (closedRef.current) return;
    closedRef.current = true;
    onClose();
  };

  // Auto-close at 2.0s + Escape key support
  useEffect(() => {
    const autoCloseTimer = window.setTimeout(() => {
      dismiss();
    }, 2000);

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        dismiss();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(autoCloseTimer);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  // Light haptic vibration at 0.4s when the tick draws itself
  useEffect(() => {
    if (prefersReducedMotion) return;
    const vibrateTimer = window.setTimeout(() => {
      try {
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          navigator.vibrate(18);
        }
      } catch {
        // Ignore unsupported vibration environments
      }
    }, 400);

    return () => window.clearTimeout(vibrateTimer);
  }, [prefersReducedMotion]);

  // Count amount up from ₹0 to real amount starting at 0.5s over 0.8s (0.5s -> 1.3s)
  useEffect(() => {
    if (prefersReducedMotion) {
      setDisplayAmount(data.amount);
      return;
    }

    setDisplayAmount(0);
    let rafId: number | null = null;
    const startDelayTimer = window.setTimeout(() => {
      const durationMs = 800;
      const startTime = performance.now();

      const step = (now: number) => {
        const elapsed = now - startTime;
        const progress = Math.min(1, Math.max(0, elapsed / durationMs));
        const eased = 1 - Math.pow(1 - progress, 3);
        const nextVal = progress >= 1 ? data.amount : Math.round(data.amount * eased);
        setDisplayAmount(nextVal);
        if (progress < 1) {
          rafId = window.requestAnimationFrame(step);
        }
      };

      rafId = window.requestAnimationFrame(step);
    }, 500);

    return () => {
      window.clearTimeout(startDelayTimer);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [data.amount, prefersReducedMotion]);

  // 14 deterministic confetti pieces in indigo, pink, amber, and green falling from top of card at 0.6s
  const confettiPieces = useMemo(() => {
    return Array.from({ length: 14 }, (_, idx) => {
      const leftPercent = 8 + ((idx * 6.5 + (idx % 3) * 2.1) % 84);
      const driftX = ((idx % 2 === 0 ? 1 : -1) * (10 + ((idx * 11) % 24)));
      const fallY = 175 + ((idx * 23) % 95);
      const rotateEnd = (idx % 2 === 0 ? 1 : -1) * (150 + ((idx * 43) % 220));
      const width = idx % 3 === 0 ? 9 : 6;
      const height = idx % 3 === 0 ? 5 : 6;
      const isCircle = idx % 4 === 1;
      const color = CONFETTI_COLORS[idx % CONFETTI_COLORS.length];
      const delay = 0.6 + (idx % 5) * 0.045;
      const duration = 1.05 + (idx % 3) * 0.14;

      return {
        id: idx,
        leftPercent,
        driftX,
        fallY,
        rotateEnd,
        width,
        height,
        isCircle,
        color,
        delay,
        duration,
      };
    });
  }, []);

  const metaLine = useMemo(() => {
    const modeLabel = formatPaymentModeLabel(data.paymentMode);
    const dateTime = formatPaymentMetaDateTime(data.date, data.createdAt);
    return `${data.dealerName} · ${modeLabel} · ${dateTime}`;
  }, [data.dealerName, data.paymentMode, data.date, data.createdAt]);

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Payment recorded"
      onClick={dismiss}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className="no-print fixed inset-0 z-[80] flex cursor-pointer items-center justify-center bg-[#0F172A]/45 p-5 backdrop-blur-[2px]"
    >
      <motion.div
        initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 20, scale: 0.97 }}
        animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
        exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        className="relative w-full max-w-[320px] overflow-hidden rounded-[26px] bg-[#FFFFFF] px-6 py-8 text-center shadow-[0_24px_60px_-14px_rgba(15,23,42,0.24),0_6px_20px_-6px_rgba(37,99,235,0.10)]"
      >
        {/* 14 Confetti Pieces falling from top of card starting at 0.6s (skipped if reduced-motion) */}
        {!prefersReducedMotion && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-full overflow-hidden"
          >
            {confettiPieces.map((piece) => (
              <motion.span
                key={piece.id}
                initial={{
                  y: -14,
                  x: 0,
                  opacity: 0,
                  rotate: 0,
                  scale: 0.7,
                }}
                animate={{
                  y: piece.fallY,
                  x: [0, piece.driftX * 0.6, piece.driftX],
                  opacity: [0, 1, 1, 0],
                  rotate: piece.rotateEnd,
                  scale: [0.7, 1, 0.9],
                }}
                transition={{
                  delay: piece.delay,
                  duration: piece.duration,
                  times: [0, 0.14, 0.78, 1],
                  ease: [0.22, 1, 0.36, 1],
                }}
                style={{
                  left: `${piece.leftPercent}%`,
                  width: piece.width,
                  height: piece.height,
                  backgroundColor: piece.color,
                }}
                className={`absolute top-0 ${piece.isCircle ? 'rounded-full' : 'rounded-[2px]'}`}
              />
            ))}
          </div>
        )}

        {/* Centered Content */}
        <div className="relative z-10 flex flex-col items-center">
          {/* 60px Soft-Green Circle with Pulse Ring + Self-Drawing Green Tick */}
          <div className="relative flex h-[60px] w-[60px] items-center justify-center">
            {!prefersReducedMotion && (
              <motion.span
                aria-hidden="true"
                initial={{ scale: 0.85, opacity: 0 }}
                animate={{ scale: [0.85, 1.75], opacity: [0.65, 0] }}
                transition={{
                  delay: 0.22,
                  duration: 0.58,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="pointer-events-none absolute inset-0 rounded-full border-2 border-[#10B981]/50 bg-[#10B981]/10"
              />
            )}

            <motion.div
              initial={prefersReducedMotion ? { opacity: 0 } : { scale: 0 }}
              animate={prefersReducedMotion ? { opacity: 1 } : { scale: [0, 1.1, 1] }}
              transition={
                prefersReducedMotion
                  ? { duration: 0.2 }
                  : {
                      delay: 0.2,
                      duration: 0.34,
                      times: [0, 0.65, 1],
                      ease: [0.22, 1, 0.36, 1],
                    }
              }
              className="flex h-[60px] w-[60px] items-center justify-center rounded-full bg-[#DCFCE7]"
            >
              <svg
                width="30"
                height="30"
                viewBox="0 0 28 28"
                fill="none"
                aria-hidden="true"
              >
                <motion.path
                  d="M6.5 14.5L11.75 19.75L21.5 9.25"
                  stroke="#059669"
                  strokeWidth="3.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={
                    prefersReducedMotion
                      ? { pathLength: 1, opacity: 1 }
                      : { pathLength: 0, opacity: 0 }
                  }
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : {
                          pathLength: {
                            delay: 0.4,
                            duration: 0.32,
                            ease: [0.22, 1, 0.36, 1],
                          },
                          opacity: { delay: 0.4, duration: 0.05 },
                        }
                  }
                />
              </svg>
            </motion.div>
          </div>

          {/* Label */}
          <p className="font-display mt-4 text-[17px] font-bold tracking-[-0.02em] text-[#0F172A]">
            Payment recorded
          </p>

          {/* Amount in Large Bold Green counting up from ₹0 */}
          <p className="font-display tabular-nums mt-2 text-[34px] font-extrabold leading-none tracking-[-0.03em] text-[#059669]">
            {formatINR(displayAmount)}
          </p>

          {/* Small Gray Meta Line: Dealer · Mode · Date, Time */}
          <p className="mt-2.5 max-w-full break-words text-[12.5px] font-medium leading-snug text-[#64748B]">
            {metaLine}
          </p>
        </div>
      </motion.div>
    </motion.div>
  );
}
