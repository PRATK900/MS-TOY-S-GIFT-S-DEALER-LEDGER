import { motion } from 'motion/react';
import { formatINR } from '../utils/ledgerMath';

interface OdometerAmountProps {
  value: number;
  privacyMasked?: boolean;
  className?: string;
}

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

export function OdometerAmount({
  value,
  privacyMasked = false,
  className = '',
}: OdometerAmountProps) {
  if (privacyMasked) {
    return (
      <span className={`inline-flex items-baseline tabular-nums ${className}`}>
        ₹ • • • • •
      </span>
    );
  }

  const formatted = formatINR(value);
  const chars = Array.from(formatted);

  return (
    <span
      className={`inline-flex items-baseline tabular-nums ${className}`}
      aria-label={formatted}
    >
      {chars.map((char, index) => {
        const isDigit = char >= '0' && char <= '9';
        // Key numeric positions from right so comma shifts don't reset existing columns unnecessarily
        const rightPos = chars.length - index;

        if (!isDigit) {
          return (
            <span key={`sym-${rightPos}-${char}`} aria-hidden="true">
              {char}
            </span>
          );
        }

        const digitNum = Number(char);

        return (
          <span
            key={`col-${rightPos}`}
            aria-hidden="true"
            className="relative inline-block h-[1.06em] overflow-hidden align-bottom"
          >
            <motion.span
              initial={{ y: '0%' }}
              animate={{ y: `-${digitNum * 10}%` }}
              transition={{
                type: 'spring',
                stiffness: 240,
                damping: 26,
                mass: 0.7,
              }}
              className="flex flex-col leading-[1.06em]"
            >
              {DIGITS.map((d) => (
                <span key={d} className="block h-[1.06em] leading-[1.06em]">
                  {d}
                </span>
              ))}
            </motion.span>
          </span>
        );
      })}
    </span>
  );
}
