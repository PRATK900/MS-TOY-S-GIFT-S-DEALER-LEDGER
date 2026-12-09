import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { LedgerEntry } from '../types/ledger';
import {
  buildMonthlyComparison,
  formatCompactINR,
  formatMaskedINR,
  roundCurrency,
} from '../utils/ledgerMath';

interface MonthlyComparisonChartProps {
  entries: LedgerEntry[];
  privacyMasked: boolean;
}

interface CustomTooltipPayloadItem {
  dataKey?: string;
  value?: number;
  payload?: {
    fullLabel: string;
    purchases: number;
    payments: number;
  };
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  privacyMasked: boolean;
}

function ChartTooltip({ active, payload, privacyMasked }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0 || !payload[0].payload) {
    return null;
  }

  const point = payload[0].payload;
  const netDiff = roundCurrency(point.purchases - point.payments);

  return (
    <div className="rounded-[16px] border border-[#0F172A]/8 bg-white/96 px-3.5 py-2.5 shadow-[0_14px_30px_-8px_rgba(15,23,42,0.16)] backdrop-blur-md">
      <p className="font-display text-[12px] font-bold text-[#132238]">{point.fullLabel}</p>
      <div className="mt-1.5 space-y-1 text-[11.5px]">
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 font-medium text-[#5A6B82]">
            <span className="h-2 w-2 rounded-full bg-[#F43F5E]" aria-hidden="true" />
            Purchases
          </span>
          <span className="tabular-nums font-bold text-[#DC264B]">
            {formatMaskedINR(point.purchases, privacyMasked)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 font-medium text-[#5A6B82]">
            <span className="h-2 w-2 rounded-full bg-[#10B981]" aria-hidden="true" />
            Payments
          </span>
          <span className="tabular-nums font-bold text-[#059669]">
            {formatMaskedINR(point.payments, privacyMasked)}
          </span>
        </div>
        <div className="mt-1 flex items-center justify-between gap-4 border-t border-[#E2E8F0] pt-1">
          <span className="font-medium text-[#60728B]">Net Change</span>
          <span
            className={`tabular-nums font-bold ${
              netDiff > 0 ? 'text-[#DC264B]' : netDiff < 0 ? 'text-[#059669]' : 'text-[#132238]'
            }`}
          >
            {formatMaskedINR(
              Math.abs(netDiff),
              privacyMasked,
              'regular',
              netDiff > 0 ? '+' : netDiff < 0 ? '-' : ''
            )}
          </span>
        </div>
      </div>
    </div>
  );
}

export function MonthlyComparisonChart({
  entries,
  privacyMasked,
}: MonthlyComparisonChartProps) {
  const [rangeMonths, setRangeMonths] = useState<6 | 12>(6);

  const chartData = useMemo(
    () => buildMonthlyComparison(entries, rangeMonths),
    [entries, rangeMonths]
  );

  const periodTotals = useMemo(() => {
    let purchases = 0;
    let payments = 0;
    for (const point of chartData) {
      purchases += point.purchases;
      payments += point.payments;
    }
    return {
      purchases: roundCurrency(purchases),
      payments: roundCurrency(payments),
    };
  }, [chartData]);

  const hasData = periodTotals.purchases > 0 || periodTotals.payments > 0;

  return (
    <motion.section
      initial={{ opacity: 0, y: 14, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 320, damping: 28, delay: 0.06 }}
      aria-label="Monthly purchase versus payment comparison"
      className="ios-card rounded-[22px] p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-[17.5px] font-bold tracking-[-0.02em] text-[#132238]">
            Purchases vs. Payments
          </h2>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] font-medium text-[#60728B]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#F43F5E]" aria-hidden="true" />
              <span>Purchases:</span>
              <span className="tabular-nums font-bold text-[#132238]">
                {formatMaskedINR(periodTotals.purchases, privacyMasked, 'compact')}
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#10B981]" aria-hidden="true" />
              <span>Payments:</span>
              <span className="tabular-nums font-bold text-[#059669]">
                {formatMaskedINR(periodTotals.payments, privacyMasked, 'compact')}
              </span>
            </span>
          </div>
        </div>

        <div
          role="group"
          aria-label="Chart time range"
          className="inline-flex items-center gap-0.5 rounded-full bg-[#F1F5F9] p-0.5"
        >
          {([6, 12] as const).map((months) => {
            const active = rangeMonths === months;
            return (
              <button
                key={months}
                type="button"
                onClick={() => setRangeMonths(months)}
                aria-pressed={active}
                className={`relative min-h-[28px] cursor-pointer rounded-full px-2.5 text-[11px] font-semibold transition-colors duration-150 ${
                  active ? 'text-[var(--theme-accent-ink)]' : 'text-[#64748B] hover:text-[#132238]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="chart-range-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-[var(--theme-accent-soft)] shadow-[inset_0_1px_1px_rgba(255,255,255,0.8)]"
                  />
                )}
                <span className="relative z-10">{months === 6 ? '6M' : '12M'}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="relative mt-4 h-[205px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            margin={{ top: 8, right: 4, left: -10, bottom: 0 }}
            barGap={4}
            barCategoryGap={rangeMonths === 12 ? '18%' : '26%'}
          >
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(15, 23, 42, 0.06)" />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              interval={rangeMonths === 12 ? 1 : 0}
              tick={{ fill: '#60728B', fontSize: 11, fontWeight: 600 }}
              dy={6}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              width={52}
              tick={{ fill: '#8797AC', fontSize: 10.5, fontWeight: 500 }}
              tickFormatter={(value) => {
                if (privacyMasked) return '₹••';
                const num = Number(value);
                if (!Number.isFinite(num) || num === 0) return '₹0';
                return formatCompactINR(num);
              }}
            />
            <Tooltip
              cursor={{ fill: 'rgba(15, 23, 42, 0.035)', radius: 8 }}
              content={<ChartTooltip privacyMasked={privacyMasked} />}
            />
            <Bar
              dataKey="purchases"
              name="Purchases"
              fill="#F43F5E"
              radius={[6, 6, 0, 0]}
              maxBarSize={rangeMonths === 12 ? 12 : 18}
              isAnimationActive
              animationDuration={640}
              animationBegin={60}
              animationEasing="ease-out"
            />
            <Bar
              dataKey="payments"
              name="Payments"
              fill="#10B981"
              radius={[6, 6, 0, 0]}
              maxBarSize={rangeMonths === 12 ? 12 : 18}
              isAnimationActive
              animationDuration={640}
              animationBegin={140}
              animationEasing="ease-out"
            />
          </BarChart>
        </ResponsiveContainer>

        {!hasData && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center pb-4">
            <p className="rounded-full bg-[#F8FAFC]/95 px-3.5 py-1.5 text-[11.5px] font-medium text-[#60728B] shadow-xs">
              Add bills or payments to see monthly totals
            </p>
          </div>
        )}
      </div>
    </motion.section>
  );
}
