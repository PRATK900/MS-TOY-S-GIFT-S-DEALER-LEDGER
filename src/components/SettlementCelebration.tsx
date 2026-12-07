import { useEffect, useMemo } from 'react';
import { Check } from 'lucide-react';
import { motion } from 'motion/react';

interface SettlementCelebrationProps {
  dealerName: string;
  onComplete: () => void;
}

const BRAND_COLORS = ['#EF4444', '#2563EB', '#FACC15', '#10B981', '#FB7185', '#60A5FA'];

export function SettlementCelebration({
  dealerName,
  onComplete,
}: SettlementCelebrationProps) {
  useEffect(() => {
    const timer = window.setTimeout(onComplete, 2500);
    return () => window.clearTimeout(timer);
  }, [onComplete]);

  const pieces = useMemo(() => {
    return Array.from({ length: 30 }, (_, idx) => {
      const spread = (idx / 29 - 0.5) * 320;
      const jitter = ((idx * 37) % 44) - 22;
      const x = spread + jitter;
      const peakY = -40 - ((idx * 29) % 70);
      const endY = 280 + ((idx * 53) % 200);
      const rotate = ((idx % 2 === 0 ? 1 : -1) * (180 + ((idx * 47) % 360)));
      const size = 6 + (idx % 4) * 2;
      const isPill = idx % 3 === 0;
      const color = BRAND_COLORS[idx % BRAND_COLORS.length];
      const delay = (idx % 6) * 0.028;

      return { id: idx, x, peakY, endY, rotate, size, isPill, color, delay };
    });
  }, []);

  return (
    <div
      aria-live="polite"
      className="no-print pointer-events-none absolute inset-0 z-[75] overflow-hidden"
    >
      {/* Brand-Color Confetti Burst */}
      <div className="absolute left-1/2 top-[22%]">
        {pieces.map((p) => (
          <motion.span
            key={p.id}
            initial={{ x: 0, y: 0, opacity: 1, scale: 0.4, rotate: 0 }}
            animate={{
              x: [0, p.x * 0.65, p.x],
              y: [0, p.peakY, p.endY],
              opacity: [1, 1, 0],
              scale: [0.4, 1.1, 0.85],
              rotate: p.rotate,
            }}
            transition={{
              duration: 1.75,
              delay: p.delay,
              ease: [0.22, 1, 0.36, 1],
            }}
            style={{
              width: p.isPill ? p.size * 1.6 : p.size,
              height: p.isPill ? p.size * 0.65 : p.size,
              backgroundColor: p.color,
            }}
            className="absolute rounded-full shadow-xs"
          />
        ))}
      </div>

      {/* Popping SETTLED Badge Banner */}
      <div className="flex justify-center pt-[max(68px,calc(env(safe-area-inset-top)+52px))]">
        <motion.div
          initial={{ scale: 0.5, opacity: 0, y: -16 }}
          animate={{ scale: [0.5, 1.08, 1], opacity: 1, y: 0 }}
          exit={{ scale: 0.9, opacity: 0, y: -10 }}
          transition={{ type: 'spring', stiffness: 460, damping: 22 }}
          className="inline-flex items-center gap-2 rounded-full border border-[#10B981]/30 bg-white/95 px-4 py-2 shadow-[0_14px_34px_-10px_rgba(16,185,129,0.35)] backdrop-blur-md"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#10B981] text-white">
            <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
          </span>
          <div className="pr-1">
            <span className="inline-block rounded-full bg-[#ECFDF5] px-2 py-[1px] text-[10px] font-extrabold tracking-[0.08em] text-[#059669] uppercase">
              SETTLED
            </span>
            <span className="ml-2 text-[12px] font-bold text-[#111111]">{dealerName}</span>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
