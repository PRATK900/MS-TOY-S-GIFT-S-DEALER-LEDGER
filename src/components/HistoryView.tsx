import { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Search, X } from 'lucide-react';
import type { Dealer, LedgerEntry } from '../types/ledger';
import {
  buildGroupedActivity,
  formatMaskedINR,
  formatPaymentModeLabel,
} from '../utils/ledgerMath';
import { SwipeableRow } from './SwipeableRow';

interface HistoryViewProps {
  dealers: Dealer[];
  entries: LedgerEntry[];
  privacyMasked: boolean;
  onSelectDealer: (dealerId: string) => void;
  onEditEntry: (entry: LedgerEntry) => void;
  onDeleteEntry: (entry: LedgerEntry) => void;
}

export function HistoryView({
  dealers,
  entries,
  privacyMasked,
  onSelectDealer,
  onEditEntry,
  onDeleteEntry,
}: HistoryViewProps) {
  const [typeFilter, setTypeFilter] = useState<'all' | 'bill' | 'payment'>('all');
  const [query, setQuery] = useState('');
  const [openSwipeId, setOpenSwipeId] = useState<string | null>(null);

  const dealerMap = useMemo(() => {
    const map = new Map<string, Dealer>();
    for (const d of dealers) map.set(d.id, d);
    return map;
  }, [dealers]);

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((entry) => {
      if (typeFilter !== 'all' && entry.type !== typeFilter) return false;
      if (!q) return true;
      const dealer = dealerMap.get(entry.dealerId);
      const hay = [
        dealer?.name ?? '',
        entry.notes,
        entry.type === 'bill' ? entry.invoiceNumber : `${entry.paymentMode} ${entry.reference}`,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [entries, typeFilter, query, dealerMap]);

  const groups = useMemo(
    () => buildGroupedActivity(filteredEntries, dealers),
    [filteredEntries, dealers]
  );

  let rowCounter = 0;

  return (
    <div className="px-4 pb-[calc(104px+env(safe-area-inset-bottom))] pt-[max(18px,env(safe-area-inset-top))]">
      <header>
        <h1 className="font-display text-[22px] font-bold tracking-tight text-[#1A2433]">
          History
        </h1>
        <p className="text-[12px] font-medium text-[#64748B]">
          {filteredEntries.length} transaction{filteredEntries.length === 1 ? '' : 's'}
        </p>
      </header>

      {/* Search */}
      <div className="relative mt-4">
        <Search
          className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]"
          aria-hidden="true"
        />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search bills, notes, UPI, dealer..."
          aria-label="Search transaction history"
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

      {/* Type Filter Pills */}
      <div role="tablist" aria-label="Filter history" className="mt-3 flex items-center gap-2">
        {(
          [
            { id: 'all', label: 'All Activity' },
            { id: 'bill', label: 'Bills (+ Due)' },
            { id: 'payment', label: 'Payments (- Paid)' },
          ] as const
        ).map((tab) => {
          const active = typeFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTypeFilter(tab.id)}
              className={`min-h-[36px] rounded-full px-3.5 text-[12px] font-semibold transition-all duration-150 active:scale-[0.96] whitespace-nowrap ${
                active
                  ? 'bg-[#203451] text-white shadow-xs'
                  : 'border border-[var(--app-border)] bg-white text-[#475569]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Grouped Feed */}
      {groups.length === 0 ? (
        <div className="ios-card mt-5 rounded-[24px] p-8 text-center">
          <p className="text-[14px] font-semibold text-[#1A2433]">No activity found</p>
          <p className="mt-1 text-[12px] text-[#64748B]">
            Bills and payments you record will appear here grouped by date.
          </p>
        </div>
      ) : (
        <div className="ios-card mt-4 space-y-4 rounded-[24px] p-[18px]">
          {groups.map((group) => (
            <div key={group.dateISO}>
              <p className="mb-2 text-[10.5px] font-semibold tracking-wide text-[#94A3B8] uppercase">
                {group.label}
              </p>
              <div className="space-y-2">
                {group.items.map(({ entry, dealer }) => {
                  const isBill = entry.type === 'bill';
                  const idx = rowCounter;
                  rowCounter += 1;

                  const tagLabel = isBill
                    ? entry.invoiceNumber
                      ? `#${entry.invoiceNumber}`
                      : 'Bill'
                    : formatPaymentModeLabel(entry.paymentMode);

                  const noteLine = isBill
                    ? entry.notes || 'Purchase bill added'
                    : entry.reference || entry.notes || 'Payment recorded';

                  return (
                    <div
                      key={entry.id}
                      style={{ animationDelay: `${Math.min(idx, 10) * 28}ms` }}
                      className="animate-ios-row ios-row-cv"
                    >
                      <SwipeableRow
                        id={entry.id}
                        isOpen={openSwipeId === entry.id}
                        onOpenChange={setOpenSwipeId}
                        onEdit={() => onEditEntry(entry)}
                        onDelete={() => onDeleteEntry(entry)}
                        onRowClick={() => onSelectDealer(dealer.id)}
                      >
                        <div className="flex items-center gap-2.5 py-1">
                          <span
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[13px] ${
                              isBill
                                ? 'bg-[#FFF1F2] text-[#E11D48]'
                                : 'bg-[#ECFDF5] text-[#10B981]'
                            }`}
                          >
                            {isBill ? (
                              <ArrowUpRight
                                className="h-[17px] w-[17px]"
                                strokeWidth={2.3}
                                aria-hidden="true"
                              />
                            ) : (
                              <ArrowDownLeft
                                className="h-[17px] w-[17px]"
                                strokeWidth={2.3}
                                aria-hidden="true"
                              />
                            )}
                          </span>

                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13.5px] font-semibold leading-snug text-[#1A2433]">
                              {dealer.name}
                            </p>
                            <div className="mt-0.5 flex items-center gap-1.5 min-w-0">
                              <span
                                className={`shrink-0 rounded-md px-1.5 py-[1px] text-[9.5px] font-bold ${
                                  isBill
                                    ? 'bg-[#FFF1F2] text-[#E11D48]'
                                    : 'bg-[#ECFDF5] text-[#059669]'
                                }`}
                              >
                                {tagLabel}
                              </span>
                              <p className="truncate text-[11.5px] text-[#64748B]">
                                {noteLine}
                              </p>
                            </div>
                          </div>

                          <div className="shrink-0 text-right">
                            <p
                              className={`tabular-nums text-[13.5px] font-bold ${
                                isBill ? 'text-[#E11D48]' : 'text-[#10B981]'
                              }`}
                            >
                              {formatMaskedINR(
                                entry.amount,
                                privacyMasked,
                                'regular',
                                isBill ? '+' : '-'
                              )}
                            </p>
                          </div>
                        </div>
                      </SwipeableRow>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
