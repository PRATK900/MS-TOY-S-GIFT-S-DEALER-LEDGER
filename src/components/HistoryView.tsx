import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Search, X } from 'lucide-react';
import type {
  ComputedLedgerRow,
  Dealer,
  DealerSummary,
  LedgerEntry,
} from '../types/ledger';
import {
  buildGroupedActivity,
  formatMaskedINR,
  formatPaymentModeLabel,
} from '../utils/ledgerMath';
import {
  shareBillTicketImage,
  type BillTicketData,
} from './BillTicketSheet';
import {
  sharePaymentTicketImage,
  type PaymentTicketData,
} from './PaymentTicketSheet';
import {
  TicketActionMenu,
  TransactionTicketCard,
  type TicketMenuState,
} from './TransactionTicketCard';

interface HistoryViewProps {
  dealers: Dealer[];
  summaries: DealerSummary[];
  entries: LedgerEntry[];
  privacyMasked: boolean;
  onSelectDealer: (dealerId: string) => void;
  onEditEntry: (entry: LedgerEntry) => void;
  onDeleteEntry: (entry: LedgerEntry) => void;
  onOpenBillTicket?: (data: BillTicketData) => void;
  onOpenPaymentTicket?: (data: PaymentTicketData) => void;
  onShareFeedback?: (message: string, ok?: boolean) => void;
}

export function HistoryView({
  dealers,
  summaries,
  entries,
  privacyMasked,
  onSelectDealer,
  onEditEntry,
  onDeleteEntry,
  onOpenBillTicket,
  onOpenPaymentTicket,
  onShareFeedback,
}: HistoryViewProps) {
  const [typeFilter, setTypeFilter] = useState<'all' | 'bill' | 'payment'>('all');
  const [query, setQuery] = useState('');
  const [ticketMenu, setTicketMenu] = useState<TicketMenuState | null>(null);
  const [sharingTicketId, setSharingTicketId] = useState<string | null>(null);

  const dealerMap = useMemo(() => {
    const map = new Map<string, Dealer>();
    for (const d of dealers) map.set(d.id, d);
    return map;
  }, [dealers]);

  const rowLookupByEntryId = useMemo(() => {
    const map = new Map<string, ComputedLedgerRow>();
    for (const summary of summaries) {
      for (const row of summary.rows) {
        if (row.entry) {
          map.set(row.entry.id, row);
        }
      }
    }
    return map;
  }, [summaries]);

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

  function resolveComputedRow(entry: LedgerEntry, dealer: Dealer): ComputedLedgerRow {
    const found = rowLookupByEntryId.get(entry.id);
    if (found) return found;
    const summary = summaries.find((s) => s.dealer.id === dealer.id);
    const remaining = summary?.remainingBalance ?? (entry.type === 'bill' ? entry.amount : 0);
    return {
      id: entry.id,
      kind: entry.type,
      date: entry.date,
      createdAt: entry.createdAt,
      amount: entry.amount,
      entry,
      runningBalance: remaining,
      unpaidAmount: entry.type === 'bill' ? entry.amount : undefined,
      isFullyPaid: entry.type === 'bill' ? false : undefined,
    };
  }

  function openTicketDetail(entry: LedgerEntry, dealer: Dealer) {
    const row = resolveComputedRow(entry, dealer);
    if (entry.type === 'bill') {
      if (onOpenBillTicket) {
        onOpenBillTicket({ dealer, bill: entry, row });
        return;
      }
    } else if (onOpenPaymentTicket) {
      onOpenPaymentTicket({ dealer, payment: entry, row });
      return;
    }
    onSelectDealer(dealer.id);
  }

  async function handleShareTicketFromMenu(menu: TicketMenuState) {
    if (sharingTicketId) return;
    const { entry, dealer, row } = menu;
    setSharingTicketId(entry.id);
    try {
      const result =
        entry.type === 'bill'
          ? await shareBillTicketImage({ dealer, bill: entry, row })
          : await sharePaymentTicketImage({ dealer, payment: entry, row });
      onShareFeedback?.(result.message, result.ok);
    } finally {
      setSharingTicketId(null);
      setTicketMenu(null);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[480px] px-4 pb-0 pt-[max(18px,env(safe-area-inset-top))] sm:max-w-[680px] sm:px-6 lg:max-w-[880px] lg:pt-8">
      <motion.header
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 340, damping: 28 }}
      >
        <h1 className="font-display text-[26px] font-extrabold tracking-[-0.03em] text-[#132238]">
          History
        </h1>
        <p className="mt-0.5 text-[12.5px] font-medium text-[#60728B]">
          {filteredEntries.length} transaction{filteredEntries.length === 1 ? '' : 's'}
        </p>
      </motion.header>

      {/* Search & Segmented Type Filter Toolbar */}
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
            placeholder="Search bills, notes, UPI, dealer..."
            aria-label="Search transaction history"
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

        <div
          role="tablist"
          aria-label="Filter history"
          className="ios-card inline-flex shrink-0 items-center gap-1 rounded-full p-1"
        >
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'bill', label: 'Bills' },
              { id: 'payment', label: 'Payments' },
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
                className={`relative min-h-[38px] flex-1 cursor-pointer rounded-full px-4 text-[12.5px] font-semibold transition-colors duration-150 whitespace-nowrap sm:flex-none ${
                  active ? 'text-[var(--theme-accent-ink)]' : 'text-[#5A6B82] hover:text-[#132238]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="history-filter-pill"
                    transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-[var(--theme-accent-soft)] shadow-[inset_0_1px_1px_rgba(255,255,255,0.8)]"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </motion.div>

      {/* Grouped Feed */}
      {groups.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 14, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          className="ios-card mt-5 rounded-[22px] p-8 text-center"
        >
          <p className="font-display text-[15px] font-bold text-[#132238]">No activity found</p>
          <p className="mt-1 text-[12.5px] text-[#60728B]">
            Bills and payments you record will appear here grouped by date.
          </p>
        </motion.div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 14, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 320, damping: 28, delay: 0.06 }}
          className="ios-card mt-5 space-y-5 rounded-[22px] p-5 sm:p-6"
        >
          {groups.map((group) => (
            <div key={group.dateISO}>
              <p className="mb-2 pl-1 text-[11.5px] font-semibold text-[#8797AC]">
                {group.label}
              </p>
              <div className="flex flex-col gap-[10px]">
                {group.items.map(({ entry, dealer }) => {
                  const isBill = entry.type === 'bill';
                  const idx = rowCounter;
                  rowCounter += 1;

                  const tagLabel = isBill
                    ? entry.invoiceNumber
                      ? `Bill #${entry.invoiceNumber}`
                      : 'Bill'
                    : formatPaymentModeLabel(entry.paymentMode);

                  const noteLine = isBill
                    ? entry.notes || 'Purchase bill added'
                    : [entry.reference, entry.notes].filter(Boolean).join(' · ') || 'Payment recorded';

                  const amountText = formatMaskedINR(
                    entry.amount,
                    privacyMasked,
                    'regular',
                    isBill ? '+' : '−'
                  );

                  return (
                    <div
                      key={entry.id}
                      style={{ animationDelay: `${Math.min(idx, 10) * 26}ms` }}
                      className="animate-ios-row ios-row-cv"
                    >
                      <TransactionTicketCard
                        variant={isBill ? 'bill' : 'payment'}
                        title={dealer.name}
                        subtitleBadge={tagLabel}
                        subtitleBadgeTone={isBill ? 'bill' : 'payment'}
                        amountText={amountText}
                        amountStatusLabel={isBill ? 'Bill added' : 'Paid'}
                        footerNote={noteLine}
                        ariaLabel={`${dealer.name}, ${tagLabel}, ${
                          isBill ? 'Bill' : 'Payment'
                        } ${amountText}. Tap to open full ticket, long-press or right-click for actions.`}
                        isMenuActive={ticketMenu?.entry.id === entry.id}
                        onTap={() => openTicketDetail(entry, dealer)}
                        onOpenContextMenu={({ x, y, mode }) =>
                          setTicketMenu({
                            entry,
                            dealer,
                            row: resolveComputedRow(entry, dealer),
                            x,
                            y,
                            mode,
                          })
                        }
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </motion.div>
      )}

      {/* Long-Press (Touch) & Right-Click (Desktop) Ticket Context Menu */}
      {ticketMenu && (
        <TicketActionMenu
          menu={ticketMenu}
          privacyMasked={privacyMasked}
          sharing={sharingTicketId === ticketMenu.entry.id}
          onClose={() => setTicketMenu(null)}
          onEdit={onEditEntry}
          onShare={(menu) => void handleShareTicketFromMenu(menu)}
          onDelete={onDeleteEntry}
        />
      )}
    </div>
  );
}
