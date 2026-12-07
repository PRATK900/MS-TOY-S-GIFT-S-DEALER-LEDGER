import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Eye,
  EyeOff,
  IndianRupee,
  Plus,
  Search,
  Settings2,
  Share2,
  Sparkles,
  Users,
} from 'lucide-react';
import type { DashboardTotals, DealerSummary, LedgerEntry } from '../types/ledger';
import {
  buildGroupedActivity,
  formatMaskedINR,
  formatPaymentModeLabel,
  getAvatarTone,
  getDealerInitials,
} from '../utils/ledgerMath';
import { InteractiveBrandLogo } from './InteractiveBrandLogo';
import { OdometerAmount } from './OdometerAmount';
import { SwipeableRow } from './SwipeableRow';

interface HomeViewProps {
  summaries: DealerSummary[];
  entries: LedgerEntry[];
  totals: DashboardTotals;
  sheenKey: number;
  privacyMasked: boolean;
  showBackupReminder?: boolean;
  onTogglePrivacy: () => void;
  onOpenSearch: () => void;
  onOpenBackup: () => void;
  onOpenAddBill: () => void;
  onOpenPayBill: () => void;
  onGoDealers: () => void;
  onOpenShare: () => void;
  onOpenAddDealer: () => void;
  onSelectDealer: (dealerId: string) => void;
  onEditEntry: (entry: LedgerEntry) => void;
  onDeleteEntry: (entry: LedgerEntry) => void;
  onViewAllHistory: () => void;
  onLoadDemoData: () => void;
}

function toTitleCaseWord(name: string): string {
  const first = name.trim().split(/\s+/)[0] || name.trim();
  if (!first) return '';
  return first.charAt(0).toUpperCase() + first.slice(1).toLowerCase();
}

export function HomeView({
  summaries,
  entries,
  totals,
  sheenKey,
  privacyMasked,
  showBackupReminder = false,
  onTogglePrivacy,
  onOpenSearch,
  onOpenBackup,
  onOpenAddBill,
  onOpenPayBill,
  onGoDealers,
  onOpenShare,
  onOpenAddDealer,
  onSelectDealer,
  onEditEntry,
  onDeleteEntry,
  onViewAllHistory,
  onLoadDemoData,
}: HomeViewProps) {
  const [openSwipeId, setOpenSwipeId] = useState<string | null>(null);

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

  return (
    <div className="overflow-x-clip px-4 pb-[calc(104px+env(safe-area-inset-bottom))] pt-[max(16px,env(safe-area-inset-top))]">
      {/* Top Brand Header: 26px Interactive Logo + Circular Search & Settings */}
      <header className="flex items-start justify-between gap-3">
        <InteractiveBrandLogo />

        <div className="flex shrink-0 items-center gap-2 pt-0.5">
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Search dealers and bills"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--app-border)] bg-white text-[#203451] shadow-xs transition-transform duration-150 active:scale-[0.96]"
          >
            <Search className="h-[17px] w-[17px]" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onOpenBackup}
            aria-label={
              showBackupReminder
                ? 'Data, backup, themes and app settings — backup recommended'
                : 'Data, backup, themes and app settings'
            }
            className="relative flex h-9 w-9 items-center justify-center rounded-full border border-[var(--app-border)] bg-white text-[#203451] shadow-xs transition-transform duration-150 active:scale-[0.96]"
          >
            <Settings2 className="h-[17px] w-[17px]" aria-hidden="true" />
            {showBackupReminder && (
              <span
                aria-hidden="true"
                className="absolute right-0.5 top-0.5 h-2.5 w-2.5 rounded-full bg-[#F59E0B] ring-2 ring-white"
              />
            )}
          </button>
        </div>
      </header>

      {/* Apple-Style Frosted Glass Hero Balance Card with Ambient Colour Orbs Behind */}
      <div className="relative mt-2.5">
        {/* Top-Left Coral-Peach (#FECDD3 @ 35%) Diffused Ambient Orb */}
        <span
          aria-hidden="true"
          className="ios-orb-peach pointer-events-none absolute -left-8 -top-8 z-0 h-44 w-44 rounded-full opacity-95"
        />
        {/* Bottom-Right Soft Sky-Blue (#BFDBFE @ 35%) Diffused Ambient Orb */}
        <span
          aria-hidden="true"
          className="ios-orb-sky pointer-events-none absolute -bottom-8 -right-8 z-0 h-48 w-48 rounded-full opacity-95"
        />

        <section className="ios-hero-card relative z-[1] overflow-hidden rounded-[24px] p-[18px]">
          {/* Diagonal Light-Sheen Sweep triggered whenever totals update */}
          {sheenKey > 0 && (
            <span
              key={`hero-sheen-${sheenKey}`}
              aria-hidden="true"
              className="animate-hero-sheen pointer-events-none absolute inset-y-0 left-0 z-10 w-1/2 bg-gradient-to-r from-transparent via-white/85 to-transparent"
            />
          )}

          <div className="relative z-[1]">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11.5px] font-semibold text-[#475569]">
                Total Remaining Payable
              </p>
              <button
                type="button"
                onClick={onTogglePrivacy}
                aria-label={privacyMasked ? 'Show rupee amounts' : 'Hide rupee amounts'}
                aria-pressed={privacyMasked}
                className="flex h-7 w-7 items-center justify-center rounded-full border border-white/80 bg-white/55 text-[#475569] transition-all duration-150 hover:bg-white/80 hover:text-[#0F172A] active:scale-[0.96]"
              >
                {privacyMasked ? (
                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            </div>

            <div className="mt-0.5">
              <OdometerAmount
                value={totals.totalRemainingPayable}
                privacyMasked={privacyMasked}
                className="font-display text-[32px] font-bold leading-[1.08] tracking-[-0.03em] text-[#0F172A]"
              />
            </div>

            {/* High-Contrast Solid Emerald Settlement Progress Bar on Translucent Track */}
            <div className="mt-[6px]">
              <div className="mb-1 flex items-center justify-between text-[10.5px]">
                <span className="font-medium text-[#475569]">Settlement Progress</span>
                <span className="tabular-nums font-bold text-[#059669]">{paidPercentLabel}</span>
              </div>
              <div
                role="progressbar"
                aria-label="Settlement progress"
                aria-valuenow={Math.round(paidPercent)}
                aria-valuemin={0}
                aria-valuemax={100}
                className="h-[8px] w-full overflow-hidden rounded-full bg-[#0F172A]/[0.08]"
              >
                <motion.div
                  initial={{ width: '0%' }}
                  animate={{ width: `${privacyMasked ? 0 : paidPercent}%` }}
                  transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
                  className="h-full rounded-full bg-[#10B981]"
                />
              </div>
            </div>

            {/* Frosted Inner Glass Pills (Total Billed & Total Paid) */}
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <div className="ios-glass-inner-pill rounded-[16px] px-3 py-1.5">
                <p className="text-[10.5px] font-medium text-[#475569]">Total Billed</p>
                <p className="tabular-nums mt-0.5 text-[14px] font-bold leading-tight text-[#0F172A]">
                  {formatMaskedINR(totals.totalBillsAmount, privacyMasked)}
                </p>
              </div>
              <div className="ios-glass-inner-pill rounded-[16px] px-3 py-1.5">
                <p className="text-[10.5px] font-medium text-[#475569]">Total Paid</p>
                <p className="tabular-nums mt-0.5 text-[14px] font-bold leading-tight text-[#10B981]">
                  {formatMaskedINR(totals.totalPaidAmount, privacyMasked)}
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Equal Full-Width 4-Column Action Row Flush with Hero Card */}
      <section aria-label="Quick actions" className="mt-2.5 grid w-full grid-cols-4 gap-[10px]">
        {[
          {
            label: 'ADD BILL',
            icon: Plus,
            badgeClass: 'bg-[#FFE4E6] text-[#E11D48]',
            onClick: onOpenAddBill,
          },
          {
            label: 'PAY BILL',
            icon: IndianRupee,
            badgeClass: 'bg-[#D1FAE5] text-[#059669]',
            onClick: onOpenPayBill,
          },
          {
            label: 'DEALERS',
            icon: Users,
            badgeClass: 'bg-[#DBEAFE] text-[#2563EB]',
            onClick: onGoDealers,
          },
          {
            label: 'SHARE',
            icon: Share2,
            badgeClass: 'bg-[#FEF3C7] text-[#203451]',
            onClick: onOpenShare,
          },
        ].map((tile) => {
          const Icon = tile.icon;
          return (
            <button
              key={tile.label}
              type="button"
              onClick={tile.onClick}
              className="ios-card flex min-h-[70px] w-full min-w-0 flex-col items-center justify-center gap-1.5 rounded-[20px] px-1 py-2 text-center transition-transform duration-150 active:scale-[0.96]"
            >
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-[11px] ${tile.badgeClass}`}
              >
                <Icon className="h-[15px] w-[15px]" strokeWidth={2.4} aria-hidden="true" />
              </span>
              <span className="text-[9.5px] font-bold tracking-[0.04em] text-[#203451] whitespace-nowrap">
                {tile.label}
              </span>
            </button>
          );
        })}
      </section>

      {/* Quick Dealer Strip with Dashed Ivory "+ New" Circle & Soft Right-Edge Fade */}
      <section aria-label="Quick dealer access" className="mt-2.5">
        <div className="ios-scroll-x ios-strip-fade-right no-scrollbar -mx-4 flex items-start gap-2.5 overflow-x-auto pl-4 pr-4 pb-0.5">
          <button
            type="button"
            onClick={onOpenAddDealer}
            className="flex w-[60px] shrink-0 flex-col items-center transition-transform duration-150 active:scale-[0.96]"
          >
            <span className="flex h-[46px] w-[46px] items-center justify-center rounded-full border-[1.5px] border-dashed border-[#CBD5E1] bg-white/95 text-[#203451] shadow-2xs">
              <Plus className="h-[19px] w-[19px]" strokeWidth={2.4} aria-hidden="true" />
            </span>
            <span className="mt-1.5 h-[14px] w-full truncate text-center text-[11px] font-semibold leading-[14px] text-[#203451]">
              + New
            </span>
            <span className="mt-0.5 h-[13px] w-full truncate text-center text-[10px] font-medium leading-[13px] text-[#94A3B8]">
              Dealer
            </span>
          </button>

          {quickDealers.map((item) => {
            const firstWord = toTitleCaseWord(item.dealer.name);
            const hasDue = item.remainingBalance > 0.005;
            const hasOverdue = item.overdueCount > 0;
            const hasDueSoon = !hasOverdue && item.dueSoonCount > 0;
            return (
              <button
                key={item.dealer.id}
                type="button"
                onClick={() => onSelectDealer(item.dealer.id)}
                className="flex w-[60px] shrink-0 flex-col items-center transition-transform duration-150 active:scale-[0.96]"
              >
                <span
                  className={`relative flex h-[46px] w-[46px] items-center justify-center rounded-full border border-white text-[12.5px] font-bold shadow-xs ${getAvatarTone(
                    item.dealer.id
                  )}`}
                >
                  {getDealerInitials(item.dealer.name)}
                  {(hasOverdue || hasDueSoon) && (
                    <span
                      aria-label={hasOverdue ? 'Overdue bill' : 'Bill due soon'}
                      className={`absolute -right-0.5 top-0 h-3 w-3 rounded-full ring-2 ring-white ${
                        hasOverdue ? 'bg-[#E11D48]' : 'bg-[#F59E0B]'
                      }`}
                    />
                  )}
                </span>
                <span className="mt-1.5 h-[14px] w-full truncate text-center text-[11px] font-semibold leading-[14px] text-[#1E293B]">
                  {firstWord}
                </span>
                <span
                  className={`tabular-nums mt-0.5 h-[13px] w-full truncate text-center text-[10px] font-bold leading-[13px] ${
                    hasDue ? 'text-[#E11D48]' : 'text-[#10B981]'
                  }`}
                >
                  {hasDue
                    ? formatMaskedINR(item.remainingBalance, privacyMasked, 'compact')
                    : 'Settled'}
                </span>
              </button>
            );
          })}
          <span aria-hidden="true" className="w-3 shrink-0" />
        </div>
      </section>

      {/* Compact Recent Activity Sheet with Swipe-Left / Click Reveal Actions */}
      <section className="ios-card mt-2.5 rounded-[24px] p-[16px]">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-[15px] font-bold tracking-tight text-[#1A2433]">
            Recent Activity
          </h2>
          {entries.length > 0 && (
            <button
              type="button"
              onClick={onViewAllHistory}
              className="min-h-[28px] rounded-full px-2.5 text-[11.5px] font-semibold text-[#64748B] transition-colors hover:bg-[var(--app-subtle-surface)] hover:text-[#203451] active:scale-[0.96]"
            >
              View all
            </button>
          )}
        </div>

        {isEmpty ? (
          <div className="py-5 text-center">
            <p className="text-[14px] font-semibold text-[#1A2433]">Your ledger is ready</p>
            <p className="mx-auto mt-1 max-w-[260px] text-[12px] leading-relaxed text-[#64748B]">
              Add your first wholesale dealer or load sample bills &amp; payments to try everything
              out.
            </p>
            <div className="mt-3.5 flex flex-col gap-2">
              <button
                type="button"
                onClick={onOpenAddDealer}
                className="ios-btn-navy inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full px-5 text-[13.5px] font-semibold transition-transform active:scale-[0.96]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add First Dealer</span>
              </button>
              <button
                type="button"
                onClick={onLoadDemoData}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full border border-[var(--app-border)] bg-[var(--app-subtle-surface)] px-5 text-[13px] font-semibold text-[#203451] transition-transform active:scale-[0.96]"
              >
                <Sparkles className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
                <span>Load Demo Data</span>
              </button>
            </div>
          </div>
        ) : recentGroups.length === 0 ? (
          <div className="py-5 text-center">
            <p className="text-[13px] text-[#64748B]">No bills or payments logged yet.</p>
            <button
              type="button"
              onClick={onOpenAddBill}
              className="ios-btn-navy mt-3 inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-4 text-[12.5px] font-semibold active:scale-[0.96]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add First Bill</span>
            </button>
          </div>
        ) : (
          <div className="mt-3 space-y-3.5">
            {recentGroups.map((group) => (
              <div key={group.dateISO}>
                <p className="mb-2 text-[10.5px] font-semibold tracking-wide text-[#94A3B8] uppercase">
                  {group.label}
                </p>
                <div className="space-y-2">
                  {group.items.map(({ entry, dealer }) => {
                    const isBill = entry.type === 'bill';
                    const rowIndex = runningRowIndex;
                    runningRowIndex += 1;

                    const tagLabel = isBill
                      ? entry.invoiceNumber
                        ? `#${entry.invoiceNumber}`
                        : 'Bill'
                      : formatPaymentModeLabel(entry.paymentMode);

                    const noteLine = isBill
                      ? entry.notes || 'Purchase bill added'
                      : entry.notes || entry.reference || 'Payment recorded';

                    return (
                      <div
                        key={entry.id}
                        style={{ animationDelay: `${Math.min(rowIndex, 7) * 32}ms` }}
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
                            {/* Left-Accent Direction Icon Badge */}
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
      </section>
    </div>
  );
}
