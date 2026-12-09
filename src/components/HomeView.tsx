import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Download,
  Eye,
  EyeOff,
  IndianRupee,
  Lock,
  Plus,
  Search,
  Settings2,
  Share2,
  Sparkles,
  Users,
} from 'lucide-react';
import type {
  ComputedLedgerRow,
  DashboardTotals,
  Dealer,
  DealerSummary,
  LedgerEntry,
} from '../types/ledger';
import {
  buildGroupedActivity,
  formatMaskedINR,
  formatPaymentModeLabel,
  getAvatarTone,
  getDealerInitials,
} from '../utils/ledgerMath';
import {
  shareBillTicketImage,
  type BillTicketData,
} from './BillTicketSheet';
import {
  sharePaymentTicketImage,
  type PaymentTicketData,
} from './PaymentTicketSheet';
import { InteractiveBrandLogo } from './InteractiveBrandLogo';
import { MonthlyComparisonChart } from './MonthlyComparisonChart';
import { OdometerAmount } from './OdometerAmount';
import {
  TicketActionMenu,
  TransactionTicketCard,
  type TicketMenuState,
} from './TransactionTicketCard';

interface HomeViewProps {
  summaries: DealerSummary[];
  entries: LedgerEntry[];
  totals: DashboardTotals;
  sheenKey: number;
  privacyMasked: boolean;
  showBackupReminder?: boolean;
  showInstallButton?: boolean;
  showLockButton?: boolean;
  onTogglePrivacy: () => void;
  onOpenSearch: () => void;
  onOpenInstall?: () => void;
  onLockApp?: () => void;
  onOpenBackup: () => void;
  onOpenAddBill: () => void;
  onOpenPayBill: () => void;
  onGoDealers: () => void;
  onOpenShare: () => void;
  onOpenAddDealer: () => void;
  onSelectDealer: (dealerId: string) => void;
  onEditEntry: (entry: LedgerEntry) => void;
  onDeleteEntry: (entry: LedgerEntry) => void;
  onOpenBillTicket?: (data: BillTicketData) => void;
  onOpenPaymentTicket?: (data: PaymentTicketData) => void;
  onShareFeedback?: (message: string, ok?: boolean) => void;
  onViewAllHistory: () => void;
  onLoadDemoData: () => void;
}

function formatShortcutName(name: string): string {
  const first = name.trim().split(/\s+/)[0] || name.trim();
  if (!first) return '';
  // Preserve dotted initials / acronyms like "V.S", "K.K.R", "M.S."
  if (first.includes('.') || (first.length <= 4 && first === first.toUpperCase())) {
    return first;
  }
  return first.charAt(0).toUpperCase() + first.slice(1).toLowerCase();
}

export function HomeView({
  summaries,
  entries,
  totals,
  sheenKey,
  privacyMasked,
  showBackupReminder = false,
  showInstallButton = false,
  showLockButton = false,
  onTogglePrivacy,
  onOpenSearch,
  onOpenInstall,
  onLockApp,
  onOpenBackup,
  onOpenAddBill,
  onOpenPayBill,
  onGoDealers,
  onOpenShare,
  onOpenAddDealer,
  onSelectDealer,
  onEditEntry,
  onDeleteEntry,
  onOpenBillTicket,
  onOpenPaymentTicket,
  onShareFeedback,
  onViewAllHistory,
  onLoadDemoData,
}: HomeViewProps) {
  const [ticketMenu, setTicketMenu] = useState<TicketMenuState | null>(null);
  const [sharingTicketId, setSharingTicketId] = useState<string | null>(null);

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

  const paidPercent = useMemo(() => {
    if (totals.totalBillsAmount <= 0) return 0;
    const raw = (totals.totalPaidAmount / totals.totalBillsAmount) * 100;
    return Math.max(0, Math.min(100, raw));
  }, [totals.totalPaidAmount, totals.totalBillsAmount]);

  const paidPercentLabel = useMemo(() => {
    if (privacyMasked) return '••% Paid';
    if (totals.totalBillsAmount <= 0) return '0% Paid';
    const rounded = Math.round(paidPercent * 10) / 10;
    return `${rounded % 1 === 0 ? rounded.toFixed(0) : rounded.toFixed(1)}% Paid`;
  }, [paidPercent, totals.totalBillsAmount, privacyMasked]);

  const quickDealers = useMemo(() => {
    return [...summaries].sort((a, b) => {
      if (b.remainingBalance !== a.remainingBalance) {
        return b.remainingBalance - a.remainingBalance;
      }
      return b.lastActivityDate.localeCompare(a.lastActivityDate);
    });
  }, [summaries]);

  const recentGroups = useMemo(() => {
    const dealers = summaries.map((s) => s.dealer);
    const allGroups = buildGroupedActivity(entries, dealers);
    const limited: typeof allGroups = [];
    let count = 0;
    for (const group of allGroups) {
      if (count >= 8) break;
      const take = group.items.slice(0, 8 - count);
      if (take.length > 0) {
        limited.push({ ...group, items: take });
        count += take.length;
      }
    }
    return limited;
  }, [entries, summaries]);

  const isEmpty = summaries.length === 0 && entries.length === 0;
  let runningRowIndex = 0;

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
    <div className="mx-auto w-full max-w-[480px] overflow-x-clip px-4 pb-0 pt-[max(16px,env(safe-area-inset-top))] sm:px-6 lg:max-w-[1080px] lg:pt-8">
      {/* Top Brand Header: MS Toys & Gifts Logo + Dealer Ledger Subtitle + Search & Settings */}
      <motion.header
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="flex items-center justify-between gap-3"
      >
        <InteractiveBrandLogo />

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
          {showLockButton && onLockApp && (
            <motion.button
              type="button"
              onClick={onLockApp}
              aria-label="Lock app with 4-digit PIN"
              title="Lock App"
              whileHover={{ scale: 1.06 }}
              whileTap={{ scale: 0.91 }}
              transition={{ type: 'spring', stiffness: 460, damping: 24 }}
              className="ios-icon-btn flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-[#132238]"
            >
              <Lock className="h-[17px] w-[17px]" strokeWidth={2.1} aria-hidden="true" />
            </motion.button>
          )}
          {showInstallButton && onOpenInstall && (
            <motion.button
              type="button"
              onClick={onOpenInstall}
              aria-label="Install app on iOS or Android"
              title="Install App (iOS & Android)"
              whileHover={{ scale: 1.06 }}
              whileTap={{ scale: 0.91 }}
              transition={{ type: 'spring', stiffness: 460, damping: 24 }}
              className="ios-icon-btn flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-[var(--theme-accent)]"
            >
              <Download className="h-[18px] w-[18px]" strokeWidth={2.1} aria-hidden="true" />
            </motion.button>
          )}
          <motion.button
            type="button"
            onClick={onOpenSearch}
            aria-label="Search dealers and bills"
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.91 }}
            transition={{ type: 'spring', stiffness: 460, damping: 24 }}
            className="ios-icon-btn flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-[#132238]"
          >
            <Search className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />
          </motion.button>
          <motion.button
            type="button"
            onClick={onOpenBackup}
            aria-label={
              showBackupReminder
                ? 'Data, backup, themes and app settings — backup recommended'
                : 'Data, backup, themes and app settings'
            }
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.91 }}
            transition={{ type: 'spring', stiffness: 460, damping: 24 }}
            className="ios-icon-btn relative flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-[#132238]"
          >
            <Settings2 className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />
            {showBackupReminder && (
              <span
                aria-hidden="true"
                className="animate-pulse absolute right-0.5 top-0.5 h-2.5 w-2.5 rounded-full bg-[#F59E0B] ring-2 ring-white"
              />
            )}
          </motion.button>
        </div>
      </motion.header>

      {/* Responsive Dashboard Body: Editorial mobile stack, balanced 2-column desktop workspace */}
      <div className="mt-4 lg:mt-7 lg:grid lg:grid-cols-12 lg:items-start lg:gap-7">
        {/* Left Column: Financial Summary + Quick Actions + Dealer Shortcuts */}
        <div className="space-y-4 lg:col-span-5 lg:space-y-5">
          {/* Primary White Financial Summary Card with Warm Ivory Inset Tiles */}
          <motion.section
            initial={{ opacity: 0, y: 14, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            className="ios-hero-card rounded-[22px] p-5 sm:p-6"
          >
            {sheenKey > 0 && (
              <span
                key={`hero-sheen-${sheenKey}`}
                aria-hidden="true"
                className="animate-hero-sheen pointer-events-none absolute inset-y-0 left-0 z-10 w-1/2 bg-gradient-to-r from-transparent via-white/75 to-transparent"
              />
            )}

            <div className="relative z-[1]">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[13px] font-medium text-[#5A6B82]">
                    Total Remaining Payable
                  </p>
                  {totals.totalDealersCount > 0 && (
                    <p className="mt-0.5 text-[11.5px] font-medium text-[#8797AC]">
                      {totals.dealersWithPendingCount > 0
                        ? `${totals.dealersWithPendingCount} pending of ${totals.totalDealersCount} dealer${totals.totalDealersCount === 1 ? '' : 's'}`
                        : `All ${totals.totalDealersCount} dealer${totals.totalDealersCount === 1 ? '' : 's'} settled`}
                    </p>
                  )}
                </div>
                <motion.button
                  type="button"
                  onClick={onTogglePrivacy}
                  aria-label={privacyMasked ? 'Show rupee amounts' : 'Hide rupee amounts'}
                  aria-pressed={privacyMasked}
                  whileHover={{ scale: 1.07 }}
                  whileTap={{ scale: 0.9 }}
                  transition={{ type: 'spring', stiffness: 460, damping: 24 }}
                  className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[var(--app-ivory)] text-[#4B5E78] transition-colors duration-150 hover:bg-[var(--app-ivory-hover)] hover:text-[#132238]"
                >
                  {privacyMasked ? (
                    <EyeOff className="h-[17px] w-[17px]" strokeWidth={2} aria-hidden="true" />
                  ) : (
                    <Eye className="h-[17px] w-[17px]" strokeWidth={2} aria-hidden="true" />
                  )}
                </motion.button>
              </div>

              <div className="mt-2">
                <OdometerAmount
                  value={totals.totalRemainingPayable}
                  privacyMasked={privacyMasked}
                  className="font-display text-[40px] font-extrabold leading-[1.04] tracking-[-0.035em] text-[#132238] sm:text-[42px]"
                />
              </div>

              {/* Settlement Progress Row */}
              <div className="mt-4">
                <div className="mb-2 flex items-center justify-between text-[12px]">
                  <span className="font-medium text-[#5A6B82]">Settlement Progress</span>
                  <span className="tabular-nums font-semibold text-[#059669]">
                    {paidPercentLabel}
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label="Settlement progress"
                  aria-valuenow={Math.round(paidPercent)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="h-[9px] w-full overflow-hidden rounded-full bg-[var(--app-progress-track)]"
                >
                  <motion.div
                    initial={{ width: '0%' }}
                    animate={{ width: `${privacyMasked ? 0 : paidPercent}%` }}
                    transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
                    className="h-full rounded-full bg-[#10B981]"
                  />
                </div>
              </div>

              {/* Warm Ivory Total Billed & Total Paid Summary Tiles */}
              <div className="mt-4 grid grid-cols-2 gap-3">
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.28, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
                  className="ios-glass-inner-pill rounded-[20px] px-3.5 py-3"
                >
                  <p className="text-[11.5px] font-medium text-[#60728B]">Total Billed</p>
                  <p className="tabular-nums font-display mt-1 text-[16px] font-bold leading-tight text-[#132238]">
                    {formatMaskedINR(totals.totalBillsAmount, privacyMasked)}
                  </p>
                </motion.div>
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.28, delay: 0.13, ease: [0.22, 1, 0.36, 1] }}
                  className="ios-glass-inner-pill rounded-[20px] px-3.5 py-3"
                >
                  <p className="text-[11.5px] font-medium text-[#60728B]">Total Paid</p>
                  <p className="tabular-nums font-display mt-1 text-[16px] font-bold leading-tight text-[#059669]">
                    {formatMaskedINR(totals.totalPaidAmount, privacyMasked)}
                  </p>
                </motion.div>
              </div>
            </div>
          </motion.section>

          {/* Compact 2x2 Quick Action Cards with Full-Card Pastel Fills & Circular Icon Badges */}
          <section aria-label="Quick actions" className="grid w-full grid-cols-2 gap-3">
            {[
              {
                label: 'Add Bill',
                icon: Plus,
                cardClass: 'ms-btn-pastel-rose',
                iconColor: 'text-[#DC264B]',
                onClick: onOpenAddBill,
              },
              {
                label: 'Pay Bill',
                icon: IndianRupee,
                cardClass: 'ms-btn-pastel-mint',
                iconColor: 'text-[#059669]',
                onClick: onOpenPayBill,
              },
              {
                label: 'Dealers',
                icon: Users,
                cardClass: 'ms-btn-pastel-sky',
                iconColor: 'text-[#2563EB]',
                onClick: onGoDealers,
              },
              {
                label: 'Share',
                icon: Share2,
                cardClass: 'ms-btn-pastel-amber',
                iconColor: 'text-[#B45309]',
                onClick: onOpenShare,
              },
            ].map((tile, idx) => {
              const Icon = tile.icon;
              return (
                <motion.button
                  key={tile.label}
                  type="button"
                  onClick={tile.onClick}
                  initial={{ opacity: 0, y: 12, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{
                    type: 'spring',
                    stiffness: 360,
                    damping: 26,
                    delay: 0.05 + idx * 0.04,
                  }}
                  whileHover={{ y: -2, scale: 1.015 }}
                  whileTap={{ scale: 0.96 }}
                  className={`group flex min-h-[68px] w-full min-w-0 cursor-pointer items-center gap-3 rounded-[20px] px-4 py-3 text-left ${tile.cardClass}`}
                >
                  <span
                    className={`ios-circle-shadow flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white bg-white transition-transform duration-200 ease-out group-hover:scale-108 ${tile.iconColor}`}
                  >
                    <Icon className="h-[18px] w-[18px]" strokeWidth={2.3} aria-hidden="true" />
                  </span>
                  <span className="truncate font-display text-[14px] font-bold tracking-[-0.01em] whitespace-nowrap">
                    {tile.label}
                  </span>
                </motion.button>
              );
            })}
          </section>

          {/* Horizontally Scrollable Circular Dealer Shortcuts */}
          <section aria-label="Quick dealer access">
            <div className="ios-scroll-x ios-strip-fade-right no-scrollbar -mx-4 flex items-start gap-3 overflow-x-auto pl-4 pr-4 py-2 sm:-mx-6 sm:pl-6 sm:pr-6 lg:mx-0 lg:px-0">
              <motion.button
                type="button"
                onClick={onOpenAddDealer}
                initial={{ opacity: 0, scale: 0.86, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ type: 'spring', stiffness: 380, damping: 24, delay: 0.08 }}
                whileHover={{ y: -3, scale: 1.06 }}
                whileTap={{ scale: 0.92 }}
                className="flex w-[66px] shrink-0 cursor-pointer flex-col items-center"
              >
                <span className="ios-circle-shadow flex h-[52px] w-[52px] items-center justify-center rounded-full border-[1.5px] border-dashed border-[#B7C7DC] bg-[var(--app-ivory)] text-[#132238]">
                  <Plus className="h-[20px] w-[20px]" strokeWidth={2.2} aria-hidden="true" />
                </span>
                <span className="mt-1.5 h-[16px] w-full truncate text-center text-[12px] font-semibold leading-[16px] text-[#132238]">
                  New
                </span>
                <span className="mt-0.5 h-[14px] w-full truncate text-center text-[10.5px] font-medium leading-[14px] text-[#8797AC]">
                  Dealer
                </span>
              </motion.button>

              {quickDealers.map((item, idx) => {
                const shortLabel = formatShortcutName(item.dealer.name);
                const hasDue = item.remainingBalance > 0.005;
                const hasOverdue = item.overdueCount > 0;
                const hasDueSoon = !hasOverdue && item.dueSoonCount > 0;
                return (
                  <motion.button
                    key={item.dealer.id}
                    type="button"
                    onClick={() => onSelectDealer(item.dealer.id)}
                    initial={{ opacity: 0, scale: 0.86, y: 8 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={{
                      type: 'spring',
                      stiffness: 380,
                      damping: 24,
                      delay: 0.11 + Math.min(idx, 10) * 0.03,
                    }}
                    whileHover={{ y: -3, scale: 1.06 }}
                    whileTap={{ scale: 0.92 }}
                    className="flex w-[66px] shrink-0 cursor-pointer flex-col items-center"
                  >
                    <span
                      className={`ios-circle-shadow relative flex h-[52px] w-[52px] items-center justify-center rounded-full border-2 border-white text-[13.5px] font-bold ${getAvatarTone(
                        item.dealer.id
                      )}`}
                    >
                      {getDealerInitials(item.dealer.name)}
                      {(hasOverdue || hasDueSoon) && (
                        <span
                          aria-label={hasOverdue ? 'Overdue bill' : 'Bill due soon'}
                          className={`absolute -right-0.5 top-0 h-3 w-3 rounded-full ring-2 ring-white ${
                            hasOverdue ? 'animate-pulse bg-[#DC264B]' : 'bg-[#F59E0B]'
                          }`}
                        />
                      )}
                    </span>
                    <span className="mt-1.5 h-[16px] w-full truncate text-center text-[12px] font-semibold leading-[16px] text-[#132238]">
                      {shortLabel}
                    </span>
                    <span
                      className={`tabular-nums mt-0.5 h-[14px] w-full truncate text-center text-[10.5px] font-semibold leading-[14px] ${
                        hasDue ? 'text-[#DC264B]' : 'text-[#059669]'
                      }`}
                    >
                      {hasDue
                        ? formatMaskedINR(item.remainingBalance, privacyMasked, 'compact')
                        : 'Settled'}
                    </span>
                  </motion.button>
                );
              })}
              <span aria-hidden="true" className="w-3 shrink-0" />
            </div>
          </section>
        </div>

        {/* Right Column: Monthly Comparison Chart + Recent Activity Card */}
        <div className="mt-4 space-y-4 lg:col-span-7 lg:mt-0 lg:space-y-5">
          <MonthlyComparisonChart entries={entries} privacyMasked={privacyMasked} />

          <motion.section
            initial={{ opacity: 0, y: 14, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28, delay: 0.1 }}
            className="ios-card rounded-[22px] p-5 sm:p-6"
          >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-[17.5px] font-bold tracking-[-0.02em] text-[#132238]">
                Recent Activity
              </h2>
            </div>
            {entries.length > 0 && (
              <motion.button
                type="button"
                onClick={onViewAllHistory}
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.94 }}
                transition={{ type: 'spring', stiffness: 460, damping: 24 }}
                className="min-h-[36px] cursor-pointer rounded-full px-3.5 text-[12.5px] font-semibold text-[#5A6B82] transition-colors hover:bg-[var(--app-ivory)] hover:text-[#132238] whitespace-nowrap"
              >
                View All
              </motion.button>
            )}
          </div>

          {isEmpty ? (
            <div className="py-6 text-center">
              <p className="font-display text-[15px] font-bold text-[#132238]">
                Your ledger is ready
              </p>
              <p className="mx-auto mt-1 max-w-[270px] text-[12.5px] leading-relaxed text-[#5A6B82]">
                Add your first wholesale dealer or load sample bills &amp; payments to explore the
                dashboard.
              </p>
              <div className="mt-4 flex flex-col gap-2.5 sm:mx-auto sm:max-w-[280px]">
                <motion.button
                  type="button"
                  onClick={onOpenAddDealer}
                  whileHover={{ y: -1, scale: 1.02 }}
                  whileTap={{ scale: 0.96 }}
                  transition={{ type: 'spring', stiffness: 440, damping: 24 }}
                  className="ios-btn-navy inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-[13.5px] font-semibold"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Add First Dealer</span>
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
            </div>
          ) : recentGroups.length === 0 ? (
            <div className="py-6 text-center">
              <p className="text-[13px] text-[#5A6B82]">No bills or payments logged yet.</p>
              <motion.button
                type="button"
                onClick={onOpenAddBill}
                whileHover={{ y: -1, scale: 1.03 }}
                whileTap={{ scale: 0.95 }}
                transition={{ type: 'spring', stiffness: 440, damping: 24 }}
                className="ios-btn-navy mt-3.5 inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-full px-5 text-[13px] font-semibold"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add First Bill</span>
              </motion.button>
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              {recentGroups.map((group) => (
                <div key={group.dateISO}>
                  <p className="mb-2 pl-1 text-[11.5px] font-semibold text-[#8797AC]">
                    {group.label}
                  </p>
                  <div className="flex flex-col gap-3">
                    {group.items.map(({ entry, dealer }) => {
                      const isBill = entry.type === 'bill';
                      const rowIndex = runningRowIndex;
                      runningRowIndex += 1;

                      const tagLabel = isBill
                        ? entry.invoiceNumber
                          ? `Bill #${entry.invoiceNumber}`
                          : 'Bill'
                        : formatPaymentModeLabel(entry.paymentMode);

                      const noteLine = isBill
                        ? entry.notes || 'Purchase bill added'
                        : entry.notes || entry.reference || 'Payment recorded';

                      const amountText = formatMaskedINR(
                        entry.amount,
                        privacyMasked,
                        'regular',
                        isBill ? '+' : '−'
                      );

                      return (
                        <div
                          key={entry.id}
                          style={{ animationDelay: `${Math.min(rowIndex, 7) * 28}ms` }}
                          className="animate-ios-row"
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
            </div>
          )}
          </motion.section>
        </div>
      </div>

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
