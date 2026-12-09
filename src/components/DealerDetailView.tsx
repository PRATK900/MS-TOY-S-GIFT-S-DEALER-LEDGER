import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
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
import type {
  BillEntry,
  ComputedLedgerRow,
  DealerSummary,
  LedgerEntry,
  PaymentEntry,
} from '../types/ledger';
import {
  buildWhatsAppSummaryText,
  buildWhatsAppUrl,
  formatDisplayDate,
  formatMaskedINR,
  formatPaymentModeLabel,
  getAvatarTone,
  getDealerInitials,
} from '../utils/ledgerMath';
import { shareBillTicketImage } from './BillTicketSheet';
import { OdometerAmount } from './OdometerAmount';
import { sharePaymentTicketImage } from './PaymentTicketSheet';
import {
  TicketActionMenu,
  TransactionTicketCard,
  type TicketMenuState,
} from './TransactionTicketCard';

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
  onOpenBillTicket?: (bill: BillEntry, row: ComputedLedgerRow) => void;
  onOpenPaymentTicket?: (payment: PaymentEntry, row: ComputedLedgerRow) => void;
  onShareFeedback?: (message: string, ok?: boolean) => void;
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
  onOpenBillTicket,
  onOpenPaymentTicket,
  onShareFeedback,
  onCopySummary,
  onPrintLedger,
}: DealerDetailViewProps) {
  const [justCopied, setJustCopied] = useState(false);
  const [ticketMenu, setTicketMenu] = useState<TicketMenuState | null>(null);
  const [sharingTicketId, setSharingTicketId] = useState<string | null>(null);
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
  const paidPercent = totalBilled > 0 ? Math.max(0, Math.min(100, (totalPaid / totalBilled) * 100)) : 0;

  function handleShareWhatsApp() {
    onCopySummary(summaryText);
    setJustCopied(true);
    window.setTimeout(() => setJustCopied(false), 2000);
  }

  async function handleShareTicketFromMenu(menu: TicketMenuState) {
    if (sharingTicketId) return;
    const { entry, row } = menu;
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
    <div className="mx-auto w-full max-w-[480px] overflow-x-clip px-4 pb-[calc(140px_+_env(safe-area-inset-bottom,0px))] pt-[max(16px,env(safe-area-inset-top))] sm:max-w-[680px] sm:px-6 lg:max-w-[1040px] lg:pt-8">
      {/* Clean Light Mode Navigation Top Bar on #FAFAFC */}
      <header className="flex items-center justify-between gap-2">
        <motion.button
          type="button"
          onClick={onBack}
          aria-label="Go back"
          whileHover={{ scale: 1.07 }}
          whileTap={{ scale: 0.9 }}
          transition={{ type: 'spring', stiffness: 460, damping: 24 }}
          className="ios-icon-btn flex h-11 w-11 min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full"
        >
          <ChevronLeft className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />
        </motion.button>

        <span className="font-display text-[16px] font-bold tracking-[-0.02em] text-[#0F172A]">
          Dealer Ledger
        </span>

        <div className="flex items-center gap-2">
          <motion.button
            type="button"
            onClick={onPrintLedger}
            aria-label="Preview and print dealer statement"
            whileHover={{ scale: 1.07 }}
            whileTap={{ scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 460, damping: 24 }}
            className="ios-icon-btn flex h-11 w-11 min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full"
          >
            <Printer className="h-[17px] w-[17px]" strokeWidth={2} aria-hidden="true" />
          </motion.button>
          <motion.button
            type="button"
            onClick={onEditDealer}
            aria-label="Edit dealer"
            whileHover={{ scale: 1.07 }}
            whileTap={{ scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 460, damping: 24 }}
            className="ios-icon-btn flex h-11 w-11 min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full"
          >
            <Pencil className="h-[17px] w-[17px]" strokeWidth={2} aria-hidden="true" />
          </motion.button>
          <motion.button
            type="button"
            onClick={onDeleteDealer}
            aria-label="Delete dealer"
            whileHover={{ scale: 1.07 }}
            whileTap={{ scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 460, damping: 24 }}
            className="ios-icon-btn flex h-11 w-11 min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full !text-[#DC2626]"
          >
            <Trash2 className="h-[17px] w-[17px]" strokeWidth={2} aria-hidden="true" />
          </motion.button>
        </div>
      </header>

      {/* Responsive 2-Column Workspace on Desktop, Single Stack on Mobile */}
      <div className="mt-5 lg:grid lg:grid-cols-12 lg:items-start lg:gap-7">
        {/* Left Column: Hero Mesh Card + Primary Actions */}
        <div className="space-y-4 lg:col-span-5">
          <motion.section
            initial={{ opacity: 0, y: 14, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            className="ios-hero-card rounded-[22px] p-5 sm:p-6"
          >
            <div className="flex items-start gap-3.5">
              <motion.span
                initial={{ scale: 0.85, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                whileHover={{ scale: 1.08, rotate: -2 }}
                transition={{ type: 'spring', stiffness: 420, damping: 22 }}
                className={`ios-circle-shadow flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-white text-[14px] font-bold ${getAvatarTone(
                  dealer.id
                )}`}
              >
                {getDealerInitials(dealer.name)}
              </motion.span>
              <div className="min-w-0 flex-1">
                <h1 className="font-display line-clamp-2 break-words text-[18.5px] font-extrabold leading-snug tracking-[-0.02em] text-[#0F172A]">
                  {dealer.name}
                </h1>
                <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[12px] text-[#475569]">
                  {dealer.contactPerson && <span className="font-medium">{dealer.contactPerson}</span>}
                  {dealer.phone && (
                    <a
                      href={`tel:${dealer.phone.replace(/[^\d+]/g, '')}`}
                      className="inline-flex items-center gap-1 font-semibold text-[#0F172A] hover:underline"
                    >
                      <Phone className="h-3 w-3 text-[#475569]" aria-hidden="true" />
                      <span>{dealer.phone}</span>
                    </a>
                  )}
                </div>
              </div>
              <motion.button
                type="button"
                onClick={onTogglePrivacy}
                aria-label={privacyMasked ? 'Show rupee amounts' : 'Hide rupee amounts'}
                aria-pressed={privacyMasked}
                whileHover={{ scale: 1.08 }}
                whileTap={{ scale: 0.9 }}
                transition={{ type: 'spring', stiffness: 460, damping: 24 }}
                className="hero-mesh-icon-btn flex h-10 w-10 min-h-[40px] min-w-[40px] shrink-0 cursor-pointer items-center justify-center rounded-full"
              >
                {privacyMasked ? (
                  <EyeOff className="h-[17px] w-[17px]" aria-hidden="true" />
                ) : (
                  <Eye className="h-[17px] w-[17px]" aria-hidden="true" />
                )}
              </motion.button>
            </div>

            {dealer.cityNotes && (
              <p className="mt-3 text-[12.5px] leading-snug text-[#475569]">{dealer.cityNotes}</p>
            )}

            <div className="mt-5">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[12.5px] font-semibold text-[#475569]">
                  {isAdvance ? 'Advance Credit Balance' : 'Remaining Pending Balance'}
                </p>
                {isSettled && (
                  <motion.span
                    initial={{ scale: 0.7, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 460, damping: 22 }}
                    className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-[#047857]"
                  >
                    <Check className="h-3 w-3" strokeWidth={2.8} aria-hidden="true" />
                    Settled
                  </motion.span>
                )}
                {!isSettled && summary.overdueCount > 0 && (
                  <span className="inline-flex items-center rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#B91C1C]">
                    {summary.overdueCount === 1 ? '1 Overdue' : `${summary.overdueCount} Overdue`}
                  </span>
                )}
                {!isSettled && summary.overdueCount === 0 && summary.dueSoonCount > 0 && (
                  <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#B45309]">
                    Due Soon
                  </span>
                )}
              </div>

              <div className="mt-1.5">
                <OdometerAmount
                  value={Math.abs(remainingBalance)}
                  privacyMasked={privacyMasked}
                  className={`font-display tabular-nums text-[34px] font-extrabold leading-[1.06] tracking-[-0.03em] sm:text-[38px] ${
                    isPending ? 'text-[#0F172A]' : 'text-[#059669]'
                  }`}
                />
              </div>
            </div>

            {/* Nested Warm Ivory Summary Card */}
            <div className="hero-frosted-panel mt-5">
              <div className="grid grid-cols-2 gap-4">
                <div className="min-w-0">
                  <p className="text-[11.5px] font-medium text-[#60728B]">Total Billed</p>
                  <p className="tabular-nums font-display mt-0.5 text-[16px] font-bold text-[#0F172A]">
                    {formatMaskedINR(totalBilled, privacyMasked)}
                  </p>
                </div>
                <div className="min-w-0">
                  <p className="text-[11.5px] font-medium text-[#60728B]">Total Paid</p>
                  <p className="tabular-nums font-display mt-0.5 text-[16px] font-bold text-[#059669]">
                    {formatMaskedINR(totalPaid, privacyMasked)}
                  </p>
                </div>
              </div>

              {totalBilled > 0 && (
                <div className="mt-3.5 border-t border-black/[0.06] pt-3">
                  <div className="flex items-center justify-between gap-2 text-[12px]">
                    <span className="font-medium text-[#5A6B82]">Settled</span>
                    <span className="tabular-nums font-bold text-[#059669]">
                      {privacyMasked ? '••%' : `${Math.round(paidPercent)}%`}
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-900/10">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${privacyMasked ? 0 : paidPercent}%` }}
                      transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                      className="h-full rounded-full bg-[#059669]"
                    />
                  </div>
                </div>
              )}
            </div>
          </motion.section>

          {/* Visible Pastel Action Cards: Add Bill, Pay Bill, Share on WhatsApp & Open */}
          <section className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <motion.button
                type="button"
                onClick={onAddBill}
                whileHover={{ y: -2, scale: 1.015 }}
                whileTap={{ scale: 0.95 }}
                transition={{ type: 'spring', stiffness: 440, damping: 24 }}
                className="ms-btn-pastel-rose inline-flex h-[56px] min-h-[56px] cursor-pointer items-center justify-center gap-2 rounded-[20px] px-4 text-[15px] font-bold"
              >
                <Plus className="h-[18px] w-[18px]" strokeWidth={2.6} aria-hidden="true" />
                <span>Add Bill</span>
              </motion.button>

              <motion.button
                type="button"
                onClick={onPayBill}
                whileHover={{ y: -2, scale: 1.015 }}
                whileTap={{ scale: 0.95 }}
                transition={{ type: 'spring', stiffness: 440, damping: 24 }}
                className="ms-btn-pastel-mint inline-flex h-[56px] min-h-[56px] cursor-pointer items-center justify-center gap-2 rounded-[20px] px-4 text-[15px] font-bold"
              >
                <IndianRupee className="h-[17px] w-[17px]" strokeWidth={2.5} aria-hidden="true" />
                <span>Pay Bill</span>
              </motion.button>
            </div>

            <div className="flex items-center gap-3">
              <motion.button
                type="button"
                onClick={handleShareWhatsApp}
                whileHover={{ y: -2, scale: 1.01 }}
                whileTap={{ scale: 0.97 }}
                transition={{ type: 'spring', stiffness: 440, damping: 24 }}
                className="ios-card inline-flex h-[52px] min-h-[52px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-[20px] px-4 text-[13.5px] font-semibold text-[#0F172A]"
              >
                {justCopied ? (
                  <Check className="h-4 w-4 text-[#059669]" aria-hidden="true" />
                ) : (
                  <MessageCircle className="h-4 w-4 text-[#059669]" aria-hidden="true" />
                )}
                <span>{justCopied ? 'Summary Copied' : 'Share on WhatsApp'}</span>
              </motion.button>

              {whatsAppUrl && (
                <motion.a
                  href={whatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Open directly in WhatsApp"
                  whileHover={{ y: -2, scale: 1.02 }}
                  whileTap={{ scale: 0.96 }}
                  transition={{ type: 'spring', stiffness: 440, damping: 24 }}
                  className="ms-btn-pastel-mint inline-flex h-[52px] min-h-[52px] items-center justify-center rounded-[20px] px-5 text-[13.5px] font-bold"
                >
                  Open
                </motion.a>
              )}
            </div>
          </section>
        </div>

        {/* Right Column: Clean Solid #FFFFFF Ledger History (1px #E2E8F0) */}
        <motion.section
          initial={{ opacity: 0, y: 16, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 320, damping: 28, delay: 0.08 }}
          className="ios-card mt-5 rounded-[22px] p-4 sm:p-5 lg:col-span-7 lg:mt-0"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-[17px] font-bold tracking-[-0.02em] text-[#0F172A]">
              Bill &amp; Payment History
            </h2>
            <span className="tabular-nums text-[12px] font-semibold text-[#64748B]">
              {rows.length} entr{rows.length === 1 ? 'y' : 'ies'}
            </span>
          </div>

          {orderedRows.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-[13.5px] text-[#475569]">
                No bills or payments recorded for {dealer.name} yet.
              </p>
            </div>
          ) : (
            <div className="mt-4 flex flex-col gap-[10px]">
              {orderedRows.map((row, idx) => {
                const isOpening = row.kind === 'opening';
                const isBill = row.kind === 'bill' && row.entry?.type === 'bill';
                const isPayment = row.kind === 'payment' && row.entry?.type === 'payment';

                if (isOpening || !row.entry) {
                  const openingAmountText = formatMaskedINR(
                    row.amount,
                    privacyMasked,
                    'regular',
                    row.amount < 0 ? '−' : '+'
                  );
                  return (
                    <div
                      key={row.id}
                      style={{ animationDelay: `${Math.min(idx, 8) * 26}ms` }}
                      className="animate-ios-row ios-row-cv"
                    >
                      <TransactionTicketCard
                        variant="opening"
                        title="Opening Balance"
                        subtitleBadge={formatDisplayDate(row.date)}
                        subtitleBadgeTone="neutral"
                        amountText={openingAmountText}
                        amountStatusLabel={`Bal ${formatMaskedINR(row.runningBalance, privacyMasked)}`}
                        footerNote="Opening ledger balance"
                        interactive={false}
                      />
                    </div>
                  );
                }

                const entry = row.entry;
                const entryTitle =
                  isBill && entry.type === 'bill'
                    ? entry.invoiceNumber
                      ? `Bill #${entry.invoiceNumber}`
                      : 'Purchase Bill'
                    : entry.type === 'payment'
                      ? `Payment · ${formatPaymentModeLabel(entry.paymentMode)}`
                      : 'Entry';

                const dueMeta =
                  isBill && entry.type === 'bill'
                    ? row.isOverdue
                      ? `Overdue${row.daysOverdue ? ` (${row.daysOverdue}d)` : ''}`
                      : row.isDueSoon
                        ? row.daysUntilDue === 0
                          ? 'Due Today'
                          : 'Due Soon'
                        : entry.dueDate
                          ? `Due ${formatDisplayDate(entry.dueDate)}`
                          : undefined
                    : undefined;

                const footerNote =
                  isBill && entry.type === 'bill'
                    ? entry.notes || 'Purchase bill added'
                    : entry.type === 'payment'
                      ? [entry.reference, entry.notes].filter(Boolean).join(' · ') || 'Payment recorded'
                      : undefined;

                const amountText = formatMaskedINR(
                  row.amount,
                  privacyMasked,
                  'regular',
                  isPayment ? '−' : '+'
                );

                return (
                  <div
                    key={row.id}
                    style={{ animationDelay: `${Math.min(idx, 8) * 26}ms` }}
                    className="animate-ios-row ios-row-cv"
                  >
                    <TransactionTicketCard
                      variant={isPayment ? 'payment' : 'bill'}
                      title={entryTitle}
                      subtitleBadge={formatDisplayDate(row.date)}
                      subtitleBadgeTone="neutral"
                      subtitleMeta={dueMeta}
                      subtitleMetaTone={row.isOverdue ? 'danger' : 'neutral'}
                      amountText={amountText}
                      amountStatusLabel={`Bal ${formatMaskedINR(row.runningBalance, privacyMasked)}`}
                      footerNote={footerNote}
                      ariaLabel={`${entryTitle}, ${amountText}. Tap to open full ticket, long-press or right-click for actions.`}
                      isMenuActive={ticketMenu?.entry.id === entry.id}
                      onTap={
                        isBill && entry.type === 'bill' && onOpenBillTicket
                          ? () => onOpenBillTicket(entry, row)
                          : isPayment && entry.type === 'payment' && onOpenPaymentTicket
                            ? () => onOpenPaymentTicket(entry, row)
                            : undefined
                      }
                      onOpenContextMenu={({ x, y, mode }) =>
                        setTicketMenu({
                          entry,
                          dealer,
                          row,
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
          )}
        </motion.section>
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
