import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { ChevronRight, Plus, Search, Sparkles, X } from 'lucide-react';
import type { DealerFilter, DealerSummary } from '../types/ledger';
import {
  formatDisplayDate,
  formatMaskedINR,
  getAvatarTone,
  getDealerInitials,
} from '../utils/ledgerMath';

interface DealersViewProps {
  summaries: DealerSummary[];
  privacyMasked: boolean;
  onSelectDealer: (dealerId: string) => void;
  onOpenAddDealer: () => void;
  onLoadDemoData: () => void;
}

export function DealersView({
  summaries,
  privacyMasked,
  onSelectDealer,
  onOpenAddDealer,
  onLoadDemoData,
}: DealersViewProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<DealerFilter>('all');

  const counts = useMemo(() => {
    let pending = 0;
    let settled = 0;
    for (const s of summaries) {
      if (s.remainingBalance > 0.005) pending += 1;
      else settled += 1;
    }
    return { all: summaries.length, pending, settled };
  }, [summaries]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...summaries]
      .filter((s) => {
        if (filter === 'pending' && s.remainingBalance <= 0.005) return false;
        if (filter === 'settled' && s.remainingBalance > 0.005) return false;
        if (!q) return true;
        return [s.dealer.name, s.dealer.contactPerson, s.dealer.phone, s.dealer.cityNotes]
          .join(' ')
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => {
        if (b.remainingBalance !== a.remainingBalance) {
          return b.remainingBalance - a.remainingBalance;
        }
        return a.dealer.name.localeCompare(b.dealer.name);
      });
  }, [summaries, query, filter]);

  return (
    <div className="mx-auto w-full max-w-[480px] px-4 pb-0 pt-[max(18px,env(safe-area-inset-top))] sm:max-w-[680px] sm:px-6 lg:max-w-[960px] lg:pt-8">
      {/* Editorial Header */}
      <motion.header
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 340, damping: 28 }}
        className="flex items-center justify-between gap-3"
      >
        <div>
          <h1 className="font-display text-[26px] font-extrabold tracking-[-0.03em] text-[#132238]">
            Dealers
          </h1>
          <p className="mt-0.5 text-[12.5px] font-medium text-[#60728B]">
            {counts.pending} pending · {counts.settled} settled
          </p>
        </div>

        <motion.button
          type="button"
          onClick={onOpenAddDealer}
          aria-label="Add new dealer"
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.94 }}
          transition={{ type: 'spring', stiffness: 460, damping: 24 }}
          className="ios-btn-navy inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold whitespace-nowrap"
        >
          <Plus className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
          <span>Add Dealer</span>
        </motion.button>
      </motion.header>

      {/* Search & Segmented Filter Toolbar */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 340, damping: 28, delay: 0.04 }}
        className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8797AC]"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search dealer name, phone, city..."
            aria-label="Search dealers"
            className="ios-card h-12 w-full rounded-full pl-11 pr-11 text-[14px] text-[#132238] placeholder:text-[#8797AC] focus:outline-none focus:ring-2 focus:ring-[var(--nav-active-pill)]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-[var(--app-ivory)] text-[#5A6B82]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* UI-2 Segmented Filter Pills */}
        <div
          role="tablist"
          aria-label="Filter dealers"
          className="ios-card inline-flex shrink-0 items-center gap-1 rounded-full p-1"
        >
          {(
            [
              { id: 'all', label: 'All', count: counts.all },
              { id: 'pending', label: 'Pending', count: counts.pending },
              { id: 'settled', label: 'Settled', count: counts.settled },
            ] as const
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.id)}
                className={`relative min-h-[38px] flex-1 cursor-pointer rounded-full px-3.5 text-[12.5px] font-semibold transition-colors duration-150 whitespace-nowrap sm:flex-none ${
                  active ? 'text-[var(--theme-accent-ink)]' : 'text-[#5A6B82] hover:text-[#132238]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="dealers-filter-pill"
                    transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-[var(--theme-accent-soft)] shadow-[inset_0_1px_1px_rgba(255,255,255,0.8)]"
                  />
                )}
                <span className="relative z-10">
                  {tab.label}
                  <span className={`tabular-nums ml-1.5 ${active ? 'opacity-80' : 'opacity-65'}`}>
                    {tab.count}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </motion.div>

      {/* Directory List */}
      {summaries.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 14, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          className="ios-card mt-5 rounded-[22px] p-8 text-center"
        >
          <p className="font-display text-[16px] font-bold text-[#132238]">No dealers added yet</p>
          <p className="mx-auto mt-1 max-w-[280px] text-[12.5px] leading-relaxed text-[#60728B]">
            Add your wholesale suppliers to track purchase bills and pending balances.
          </p>
          <div className="mx-auto mt-5 flex max-w-[280px] flex-col gap-2.5">
            <motion.button
              type="button"
              onClick={onOpenAddDealer}
              whileHover={{ y: -1, scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 440, damping: 24 }}
              className="ios-btn-navy inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-[14px] font-semibold"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Dealer</span>
            </motion.button>
            <motion.button
              type="button"
              onClick={onLoadDemoData}
              whileHover={{ y: -1, scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 440, damping: 24 }}
              className="ios-ivory-panel inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-[13px] font-semibold text-[#132238]"
            >
              <Sparkles className="h-4 w-4 text-[#5A6B82]" aria-hidden="true" />
              <span>Load Demo Data</span>
            </motion.button>
          </div>
        </motion.div>
      ) : filtered.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 14, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          className="ios-card mt-5 rounded-[22px] p-8 text-center"
        >
          <p className="font-display text-[15px] font-bold text-[#132238]">No matching dealers</p>
          <p className="mt-1 text-[12.5px] text-[#60728B]">
            Try a different search keyword or reset your filter.
          </p>
          <motion.button
            type="button"
            onClick={() => {
              setQuery('');
              setFilter('all');
            }}
            whileHover={{ y: -1, scale: 1.03 }}
            whileTap={{ scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 440, damping: 24 }}
            className="ios-ivory-panel mt-4 min-h-[40px] cursor-pointer rounded-full px-5 text-[12.5px] font-semibold text-[#132238]"
          >
            Reset Filters
          </motion.button>
        </motion.div>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2">
          {filtered.map((item, idx) => {
            const isPending = item.remainingBalance > 0.005;
            const isAdvance = item.remainingBalance < -0.005;
            return (
              <motion.button
                key={item.dealer.id}
                type="button"
                onClick={() => onSelectDealer(item.dealer.id)}
                initial={{ opacity: 0, y: 12, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{
                  type: 'spring',
                  stiffness: 360,
                  damping: 26,
                  delay: Math.min(idx, 10) * 0.035,
                }}
                whileHover={{ y: -2, scale: 1.015 }}
                whileTap={{ scale: 0.975 }}
                className="group ios-card ios-row-cv flex w-full cursor-pointer items-center gap-3.5 rounded-[22px] p-4 text-left"
              >
                <span
                  className={`ios-circle-shadow flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-white text-[13.5px] font-bold transition-transform duration-200 ease-out group-hover:scale-108 ${getAvatarTone(
                    item.dealer.id
                  )}`}
                >
                  {getDealerInitials(item.dealer.name)}
                </span>

                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-[15px] font-bold text-[#132238]">
                    {item.dealer.name}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1.5 truncate text-[12px] text-[#60728B]">
                    {item.overdueCount > 0 ? (
                      <>
                        <span className="shrink-0 font-semibold text-[#DC264B]">Overdue</span>
                        <span aria-hidden="true" className="text-[#B4C1D1]">
                          ·
                        </span>
                      </>
                    ) : item.dueSoonCount > 0 ? (
                      <>
                        <span className="shrink-0 font-semibold text-[#B45309]">Due Soon</span>
                        <span aria-hidden="true" className="text-[#B4C1D1]">
                          ·
                        </span>
                      </>
                    ) : null}
                    <span className="truncate">
                      {item.dealer.phone || 'No phone'} · {formatDisplayDate(item.lastActivityDate)}
                    </span>
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5 pl-1 text-right">
                  <div>
                    <p
                      className={`tabular-nums font-display text-[15px] font-bold ${
                        isPending ? 'text-[#DC264B]' : 'text-[#059669]'
                      }`}
                    >
                      {formatMaskedINR(
                        isAdvance ? Math.abs(item.remainingBalance) : item.remainingBalance,
                        privacyMasked
                      )}
                    </p>
                    <p className="text-[11px] font-medium text-[#8797AC]">
                      {isPending ? 'Pending' : isAdvance ? 'Advance' : 'Settled'}
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-[#B4C1D1]" aria-hidden="true" />
                </div>
              </motion.button>
            );
          })}
        </div>
      )}
    </div>
  );
}
