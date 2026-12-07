import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';

const SPARKLE_BURST = [
  { id: 0, x: -16, y: -18, scale: 0.85, rotate: -20 },
  { id: 1, x: 4, y: -24, scale: 1.05, rotate: 12 },
  { id: 2, x: 24, y: -20, scale: 0.9, rotate: 28 },
  { id: 3, x: 34, y: -6, scale: 0.75, rotate: 40 },
  { id: 4, x: 26, y: 14, scale: 0.85, rotate: -15 },
  { id: 5, x: -4, y: 18, scale: 0.7, rotate: 18 },
  { id: 6, x: -22, y: 4, scale: 0.8, rotate: -32 },
];

export function InteractiveBrandLogo() {
  const [burstKey, setBurstKey] = useState(0);
  const [showBurst, setShowBurst] = useState(false);

  function handleTap() {
    setBurstKey((prev) => prev + 1);
    setShowBurst(true);
    window.setTimeout(() => {
      setShowBurst(false);
    }, 650);
  }

  return (
    <div className="min-w-0">
      <button
        type="button"
        onClick={handleTap}
        aria-label="M.S. Toys & Gifts"
        className="relative inline-flex items-center text-left focus:outline-none"
      >
        <motion.div
          key={`jiggle-${burstKey}`}
          animate={
            burstKey > 0
              ? {
                  scale: [1, 0.94, 1.06, 0.98, 1],
                  rotate: [0, -3, 3, -1.5, 0],
                }
              : undefined
          }
          transition={{ duration: 0.45, ease: [0.32, 0.72, 0, 1] }}
          className="inline-flex items-center"
        >
          <img
            src="/assets/aistudio/logo-horizontal_ba455130_ba455130.png"
            alt="M.S. Toys & Gifts"
            referrerPolicy="no-referrer"
            className="gpu-layer h-[26px] w-auto max-w-[154px] object-contain select-none [image-rendering:-webkit-optimize-contrast]"
          />
        </motion.div>

        {/* Burst of tiny yellow sparkles ONLY on tap */}
        <AnimatePresence>
          {showBurst && (
            <span
              key={`burst-${burstKey}`}
              aria-hidden="true"
              className="pointer-events-none absolute left-[24%] top-1/2 z-20"
            >
              {SPARKLE_BURST.map((sp) => (
                <motion.svg
                  key={sp.id}
                  viewBox="0 0 16 16"
                  initial={{ x: 0, y: 0, scale: 0, opacity: 1, rotate: 0 }}
                  animate={{
                    x: sp.x,
                    y: sp.y,
                    scale: [0, sp.scale, 0],
                    opacity: [1, 1, 0],
                    rotate: sp.rotate,
                  }}
                  transition={{ duration: 0.58, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute -left-1.5 -top-1.5 h-3.5 w-3.5 drop-shadow-[0_0_4px_rgba(250,204,21,0.9)]"
                >
                  <path
                    d="M8 0.5 C8.8 5 11 7.2 15.5 8 C11 8.8 8.8 11 8 15.5 C7.2 11 5 8.8 0.5 8 C5 7.2 7.2 5 8 0.5 Z"
                    fill="#FACC15"
                    stroke="#111827"
                    strokeWidth="0.9"
                  />
                </motion.svg>
              ))}
            </span>
          )}
        </AnimatePresence>
      </button>

      <div className="mt-1">
        <span className="inline-flex items-center rounded-full border border-[var(--app-border)] bg-white/90 px-2 py-[1.5px] text-[9px] font-bold tracking-[0.09em] text-[#475569] uppercase shadow-[0_1px_2px_rgba(32,52,81,0.04)]">
          DEALER LEDGER
        </span>
      </div>
    </div>
  );
}
