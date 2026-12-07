import { useMemo, useState } from 'react';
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
    <div className="px-4 pb-[calc(104px+env(safe-area-inset-bottom))] pt-[max(18px,env(safe-area-inset-top))]">
      {/* Header */}
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-[22px] font-bold tracking-tight text-[#1A2433]">
            Dealers
          </h1>
          <p className="text-[12px] font-medium text-[#64748B]">
            {counts.pending} pending · {counts.settled} settled
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenAddDealer}
          aria-label="Add new dealer"
          className="ios-btn-navy inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold transition-transform duration-150 active:scale-[0.96]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add</span>
        </button>
      </header>

      {/* Search Bar */}
      <div className="relative mt-4">
        <Search
          className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]"
          aria-hidden="true"
        />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search dealer name, phone, city..."
          aria-label="Search dealers"
          className="h-11 w-full rounded-full border border-[var(--app-border)] bg-white pl-10 pr-10 text-[14px] text-[#1A2433] placeholder:text-[#94A3B8] shadow-2xs focus:border-[#203451] focus:outline-none"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Clear search"
            className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-[var(--app-subtle-surface)] text-[#64748B]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Filter Pills */}
      <div role="tablist" aria-label="Filter dealers" className="mt-3 flex items-center gap-2">
        {(
          [
            { id: 'all', label: 'All', count: counts.all },
            { id: 'pending', label: 'Pending Dues', count: counts.pending },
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
              className={`min-h-[36px] rounded-full px-3.5 text-[12px] font-semibold transition-all duration-150 active:scale-[0.96] whitespace-nowrap ${
                active
                  ? 'bg-[#203451] text-white shadow-xs'
                  : 'border border-[var(--app-border)] bg-white text-[#475569]'
              }`}
            >
              {tab.label}
              <span className="tabular-nums ml-1.5 opacity-75">{tab.count}</span>
            </button>
          );
        })}
      </div>

      {/* Directory List */}
      {summaries.length === 0 ? (
        <div className="ios-card mt-5 rounded-[28px] p-7 text-center">
          <p className="text-[15px] font-bold text-[#1A2433]">No dealers added yet</p>
          <p className="mt-1 text-[12px] text-[#64748B]">
            Add your wholesale suppliers to track bills and pending balances.
          </p>
          <div className="mt-4 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onOpenAddDealer}
              className="ios-btn-navy inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full px-5 text-[14px] font-semibold active:scale-[0.96]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Dealer</span>
            </button>
            <button
              type="button"
              onClick={onLoadDemoData}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-[var(--app-border)] bg-[var(--app-subtle-surface)] px-5 text-[13px] font-semibold text-[#203451] active:scale-[0.96]"
            >
              <Sparkles className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
              <span>Load Demo Data</span>
            </button>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="ios-card mt-5 rounded-[28px] p-7 text-center">
          <p className="text-[14px] font-semibold text-[#1A2433]">No matching dealers</p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setFilter('all');
            }}
            className="mt-3 rounded-full border border-[var(--app-border)] bg-[var(--app-subtle-surface)] px-4 py-2 text-[12px] font-semibold text-[#203451] active:scale-[0.96]"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="mt-4 space-y-2.5">
          {filtered.map((item, idx) => {
            const isPending = item.remainingBalance > 0.005;
            const isAdvance = item.remainingBalance < -0.005;
            return (
              <button
                key={item.dealer.id}
                type="button"
                onClick={() => onSelectDealer(item.dealer.id)}
                style={{ animationDelay: `${Math.min(idx, 7) * 30}ms` }}
                className="animate-ios-row ios-card ios-row-cv flex w-full items-center gap-3 rounded-[24px] p-4 text-left transition-transform duration-150 active:scale-[0.96]"
              >
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[13px] font-bold ${getAvatarTone(
                    item.dealer.id
                  )}`}
                >
                  {getDealerInitials(item.dealer.name)}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <p className="truncate text-[15px] font-bold text-[#1A2433]">
                      {item.dealer.name}
                    </p>
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 min-w-0">
                    {item.overdueCount > 0 ? (
                      <span className="shrink-0 rounded-md bg-[#FFF1F2] px-1.5 py-[1px] text-[9.5px] font-bold text-[#E11D48]">
                        Overdue
                      </span>
                    ) : item.dueSoonCount > 0 ? (
                      <span className="shrink-0 rounded-md bg-[#FEF3C7] px-1.5 py-[1px] text-[9.5px] font-bold text-[#B45309]">
                        Due Soon
                      </span>
                    ) : null}
                    <p className="truncate text-[12px] text-[#64748B]">
                      {item.dealer.phone || 'No phone'} · {formatDisplayDate(item.lastActivityDate)}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5 text-right">
                  <div>
                    <p
                      className={`tabular-nums text-[15px] font-bold ${
                        isPending ? 'text-[#E11D48]' : 'text-[#10B981]'
                      }`}
                    >
                      {formatMaskedINR(
                        isAdvance ? Math.abs(item.remainingBalance) : item.remainingBalance,
                        privacyMasked
                      )}
                    </p>
                    <p className="text-[10px] font-semibold text-[#94A3B8]">
                      {isPending ? 'Pending' : isAdvance ? 'Advance' : 'Settled'}
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-[#CBD5E1]" aria-hidden="true" />
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
