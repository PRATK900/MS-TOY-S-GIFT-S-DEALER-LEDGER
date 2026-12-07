import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  ChevronLeft,
  Eye,
  EyeOff,
  IndianRupee,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react';
import type { DealerSummary, LedgerEntry } from '../types/ledger';
import {
  buildWhatsAppSummaryText,
  buildWhatsAppUrl,
  formatDisplayDate,
  formatMaskedINR,
  formatPaymentModeLabel,
  getAvatarTone,
  getDealerInitials,
} from '../utils/ledgerMath';
import { OdometerAmount } from './OdometerAmount';
import { SwipeableRow } from './SwipeableRow';

interface DealerDetailViewProps {
  summary: DealerSummary;
  privacyMasked: boolean;
  onTogglePrivacy: () => void;
  onBack: () => void;
  onEditDealer: () => void;
  onDeleteDealer: () => void;
  onAddBill: () => void;
  onPayBill: () => void;
  onEditEntry: (entry: LedgerEntry) => void;
  onDeleteEntry: (entry: LedgerEntry) => void;
  onCopySummary: (text: string) => void;
  onPrintLedger: () => void;
}

export function DealerDetailView({
  summary,
  privacyMasked,
  onTogglePrivacy,
  onBack,
  onEditDealer,
  onDeleteDealer,
  onAddBill,
  onPayBill,
  onEditEntry,
  onDeleteEntry,
  onCopySummary,
  onPrintLedger,
}: DealerDetailViewProps) {
  const [justCopied, setJustCopied] = useState(false);
  const [openSwipeId, setOpenSwipeId] = useState<string | null>(null);
  const { dealer, totalBilled, totalPaid, remainingBalance, rows } = summary;

  const summaryText = useMemo(() => buildWhatsAppSummaryText(summary), [summary]);
  const whatsAppUrl = useMemo(
    () => buildWhatsAppUrl(dealer.phone, summaryText),
    [dealer.phone, summaryText]
  );

  const orderedRows = useMemo(() => [...rows].reverse(), [rows]);

  const isPending = remainingBalance > 0.005;
  const isAdvance = remainingBalance < -0.005;
  const isSettled = !isPending && !isAdvance && totalBilled > 0;

  function handleShareWhatsApp() {
    onCopySummary(summaryText);
    setJustCopied(true);
    window.setTimeout(() => setJustCopied(false), 2000);
  }

  return (
    <div className="overflow-x-clip px-4 pb-12 pt-[max(16px,env(safe-area-inset-top))]">
      {/* iOS Push Navigation Top Bar */}
      <header className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          aria-label="Go back"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--app-border)] bg-white text-[#203451] shadow-2xs transition-transform duration-150 active:scale-[0.96]"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>

        <span className="font-display text-[15px] font-bold text-[#1A2433]">Dealer Ledger</span>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onPrintLedger}
            aria-label="Print dealer statement"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--app-border)] bg-white text-[#203451] shadow-2xs transition-transform duration-150 active:scale-[0.96]"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onEditDealer}
            aria-label="Edit dealer"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--app-border)] bg-white text-[#203451] shadow-2xs transition-transform duration-150 active:scale-[0.96]"
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onDeleteDealer}
            aria-label="Delete dealer"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--app-border)] bg-white text-[#E11D48] shadow-2xs transition-transform duration-150 active:scale-[0.96]"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Frosted Glass Dealer Balance Hero Card with Ambient Colour Orbs */}
      <div className="relative mt-3.5">
        <span
          aria-hidden="true"
          className="ios-orb-peach pointer-events-none absolute -left-8 -top-8 z-0 h-44 w-44 rounded-full opacity-90"
        />
        <span
          aria-hidden="true"
          className="ios-orb-sky pointer-events-none absolute -bottom-8 -right-8 z-0 h-48 w-48 rounded-full opacity-90"
        />

        <section className="ios-hero-card relative z-[1] rounded-[24px] p-[18px]">
          <div className="flex items-center gap-3">
            <span
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[14px] font-bold ${getAvatarTone(
                dealer.id
              )}`}
            >
              {getDealerInitials(dealer.name)}
            </span>
            <div className="min-w-0 flex-1">
              <h1 className="font-display truncate text-[18px] font-bold tracking-tight text-[#0F172A]">
                {dealer.name}
              </h1>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11.5px] text-[#475569]">
                {dealer.contactPerson && <span>{dealer.contactPerson}</span>}
                {dealer.phone && (
                  <a
                    href={`tel:${dealer.phone.replace(/[^\d+]/g, '')}`}
                    className="inline-flex items-center gap-1 font-medium text-[#203451]"
                  >
                    <Phone className="h-3 w-3" aria-hidden="true" />
                    <span>{dealer.phone}</span>
                  </a>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={onTogglePrivacy}
              aria-label={privacyMasked ? 'Show rupee amounts' : 'Hide rupee amounts'}
              aria-pressed={privacyMasked}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/80 bg-white/55 text-[#475569] transition-transform hover:bg-white/80 active:scale-[0.96]"
            >
              {privacyMasked ? (
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          </div>

          {dealer.cityNotes && (
            <p className="mt-2 text-[11.5px] text-[#475569]">{dealer.cityNotes}</p>
          )}

          <div className="mt-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[11.5px] font-medium text-[#475569]">
                {isAdvance ? 'Advance Credit Balance' : 'Remaining Pending Balance'}
              </p>
              {isSettled && (
                <motion.span
                  initial={{ scale: 0.6, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 460, damping: 20 }}
                  className="inline-flex items-center gap-1 rounded-full bg-[#10B981] px-2 py-[1.5px] text-[9.5px] font-extrabold tracking-[0.08em] text-white uppercase shadow-xs"
                >
                  <Check className="h-2.5 w-2.5" strokeWidth={3.2} aria-hidden="true" />
                  SETTLED
                </motion.span>
              )}
              {!isSettled && summary.overdueCount > 0 && (
                <span className="inline-flex items-center rounded-full bg-[#FFF1F2] px-2 py-[1.5px] text-[9.5px] font-bold text-[#E11D48]">
                  {summary.overdueCount === 1
                    ? 'Overdue'
                    : `${summary.overdueCount} Overdue`}
                </span>
              )}
              {!isSettled && summary.overdueCount === 0 && summary.dueSoonCount > 0 && (
                <span className="inline-flex items-center rounded-full bg-[#FEF3C7] px-2 py-[1.5px] text-[9.5px] font-bold text-[#B45309]">
                  Due Soon
                </span>
              )}
            </div>

            <div className="mt-1">
              <OdometerAmount
                value={Math.abs(remainingBalance)}
                privacyMasked={privacyMasked}
                className={`font-display text-[32px] font-bold leading-[1.08] tracking-[-0.03em] ${
                  isPending ? 'text-[#E11D48]' : 'text-[#10B981]'
                }`}
              />
            </div>
          </div>

          {/* Frosted Inner Glass Pills (Total Billed & Total Paid) */}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="ios-glass-inner-pill rounded-[16px] px-3 py-2">
              <p className="text-[10.5px] font-medium text-[#475569]">Total Billed</p>
              <p className="tabular-nums mt-0.5 text-[14px] font-bold text-[#0F172A]">
                {formatMaskedINR(totalBilled, privacyMasked)}
              </p>
            </div>
            <div className="ios-glass-inner-pill rounded-[16px] px-3 py-2">
              <p className="text-[10.5px] font-medium text-[#475569]">Total Paid</p>
              <p className="tabular-nums mt-0.5 text-[14px] font-bold text-[#10B981]">
                {formatMaskedINR(totalPaid, privacyMasked)}
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Primary Action Buttons (+ Bill, ₹ Pay, Share on WhatsApp) */}
      <section className="mt-3 space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onAddBill}
            className="ios-btn-navy inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-full px-4 text-[13.5px] font-semibold transition-transform duration-150 active:scale-[0.96]"
          >
            <Plus className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />
            <span>+ Bill</span>
          </button>

          <button
            type="button"
            onClick={onPayBill}
            className="ios-card inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-full px-4 text-[13.5px] font-semibold text-[#203451] transition-transform duration-150 active:scale-[0.96]"
          >
            <IndianRupee className="h-4 w-4 text-[#10B981]" strokeWidth={2.4} aria-hidden="true" />
            <span>₹ Pay</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleShareWhatsApp}
            className="ios-card inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full px-4 text-[12.5px] font-semibold text-[#203451] transition-transform duration-150 active:scale-[0.96]"
          >
            {justCopied ? (
              <Check className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
            ) : (
              <MessageCircle className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
            )}
            <span>{justCopied ? 'Summary Copied for WhatsApp' : 'Share on WhatsApp'}</span>
          </button>

          {whatsAppUrl && (
            <a
              href={whatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open directly in WhatsApp"
              className="inline-flex h-[44px] items-center justify-center rounded-full bg-[#10B981] px-4 text-[12.5px] font-semibold text-white shadow-xs transition-transform duration-150 active:scale-[0.96]"
            >
              Open
            </a>
          )}
        </div>
      </section>

      {/* Chronological Ledger History with Swipe-Left / Click Reveal Actions */}
      <section className="ios-card mt-4 rounded-[24px] p-[18px]">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-[15px] font-bold tracking-tight text-[#1A2433]">
            Bill &amp; Payment History
          </h2>
          <span className="tabular-nums text-[11.5px] font-medium text-[#94A3B8]">
            {rows.length} entr{rows.length === 1 ? 'y' : 'ies'}
          </span>
        </div>

        {orderedRows.length === 0 ? (
          <div className="py-7 text-center">
            <p className="text-[13px] text-[#64748B]">
              No bills or payments recorded for {dealer.name} yet.
            </p>
          </div>
        ) : (
          <div className="mt-3 divide-y divide-[#F1F5F9]">
            {orderedRows.map((row, idx) => {
              const isOpening = row.kind === 'opening';
              const isBill = row.kind === 'bill' && row.entry?.type === 'bill';
              const isPayment = row.kind === 'payment' && row.entry?.type === 'payment';

              const rowContent = (
                <div className="flex items-start gap-2.5 py-2.5">
                  <span
                    className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[13px] ${
                      isPayment
                        ? 'bg-[#ECFDF5] text-[#10B981]'
                        : 'bg-[#FFF1F2] text-[#E11D48]'
                    }`}
                  >
                    {isPayment ? (
                      <ArrowDownLeft className="h-4 w-4" strokeWidth={2.3} aria-hidden="true" />
                    ) : (
                      <ArrowUpRight className="h-4 w-4" strokeWidth={2.3} aria-hidden="true" />
                    )}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[13.5px] font-semibold text-[#1A2433]">
                        {isOpening
                          ? 'Opening Balance'
                          : isBill && row.entry?.type === 'bill'
                            ? row.entry.invoiceNumber
                              ? `Bill #${row.entry.invoiceNumber}`
                              : 'Purchase Bill'
                            : isPayment && row.entry?.type === 'payment'
                              ? 'Payment Made'
                              : 'Entry'}
                      </span>
                      {isPayment && row.entry?.type === 'payment' && (
                        <span className="rounded-md bg-[#ECFDF5] px-1.5 py-[1px] text-[9.5px] font-bold text-[#059669]">
                          {formatPaymentModeLabel(row.entry.paymentMode)}
                        </span>
                      )}
                      {isBill && row.isOverdue && (
                        <span className="rounded-md bg-[#FFF1F2] px-1.5 py-[1px] text-[9.5px] font-bold text-[#E11D48]">
                          Overdue{row.daysOverdue ? ` · ${row.daysOverdue}d` : ''}
                        </span>
                      )}
                      {isBill && !row.isOverdue && row.isDueSoon && (
                        <span className="rounded-md bg-[#FEF3C7] px-1.5 py-[1px] text-[9.5px] font-bold text-[#B45309]">
                          {row.daysUntilDue === 0 ? 'Due Today' : 'Due Soon'}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] font-medium text-[#94A3B8]">
                      {formatDisplayDate(row.date)}
                      {isBill && row.entry?.type === 'bill' && row.entry.dueDate
                        ? ` · Due ${formatDisplayDate(row.entry.dueDate)}`
                        : ''}
                    </p>
                    {isBill && row.entry?.type === 'bill' && row.entry.notes && (
                      <p className="mt-0.5 text-[11.5px] leading-snug text-[#64748B]">
                        {row.entry.notes}
                      </p>
                    )}
                    {isPayment &&
                      row.entry?.type === 'payment' &&
                      (row.entry.reference || row.entry.notes) && (
                        <p className="mt-0.5 text-[11.5px] leading-snug text-[#64748B]">
                          {[row.entry.reference, row.entry.notes].filter(Boolean).join(' · ')}
                        </p>
                      )}
                  </div>

                  <div className="shrink-0 text-right">
                    <p
                      className={`tabular-nums text-[14px] font-bold ${
                        isPayment ? 'text-[#10B981]' : 'text-[#E11D48]'
                      }`}
                    >
                      {formatMaskedINR(
                        row.amount,
                        privacyMasked,
                        'regular',
                        isPayment ? '-' : '+'
                      )}
                    </p>
                    <p className="tabular-nums mt-0.5 text-[10.5px] font-medium text-[#64748B]">
                      Bal {formatMaskedINR(row.runningBalance, privacyMasked)}
                    </p>
                  </div>
                </div>
              );

              return (
                <div
                  key={row.id}
                  style={{ animationDelay: `${Math.min(idx, 8) * 28}ms` }}
                  className="animate-ios-row ios-row-cv first:pt-0 last:pb-0"
                >
                  {isOpening || !row.entry ? (
                    rowContent
                  ) : (
                    <SwipeableRow
                      id={row.id}
                      isOpen={openSwipeId === row.id}
                      onOpenChange={setOpenSwipeId}
                      onEdit={() => onEditEntry(row.entry!)}
                      onDelete={() => onDeleteEntry(row.entry!)}
                    >
                      {rowContent}
                    </SwipeableRow>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
