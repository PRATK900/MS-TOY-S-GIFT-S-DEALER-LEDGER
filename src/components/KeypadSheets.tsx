import { type ReactNode, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, Check, Copy, Delete, MessageCircle, Plus, X } from 'lucide-react';
import type {
  BillEntry,
  CreditTermDays,
  DealerSummary,
  PaymentEntry,
  PaymentMode,
} from '../types/ledger';
import {
  addDaysToISO,
  buildPaymentReceiptText,
  buildWhatsAppReceiptUrl,
  formatDisplayDate,
  formatINR,
  formatKeypadDigits,
  formatPaymentModeLabel,
  getTodayISO,
  inferCreditTerm,
  PAYMENT_MODES,
  roundCurrency,
} from '../utils/ledgerMath';
import { MiniCalendarPicker } from './MiniCalendarPicker';

/* ===================== SHARED iOS BOTTOM SHEET FRAME ===================== */

export interface BottomSheetFrameProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}

export function BottomSheetFrame({
  title,
  subtitle,
  onClose,
  children,
}: BottomSheetFrameProps) {
  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="ios-backdrop fixed inset-0 z-50 flex items-end justify-center"
    >
      <div className="animate-ios-sheet gpu-layer flex max-h-[93dvh] w-full max-w-[390px] flex-col rounded-t-[28px] bg-[#FFFFFF] shadow-2xl">
        {/* Drag Handle */}
        <div className="flex justify-center pt-2.5 pb-1">
          <span className="h-1.5 w-10 rounded-full bg-black/15" aria-hidden="true" />
        </div>

        {/* Sheet Header */}
        <div className="flex items-center justify-between gap-3 px-5 pt-1 pb-3">
          <div className="min-w-0">
            <h2 className="font-display truncate text-[18px] font-bold tracking-tight text-[#1A2433]">
              {title}
            </h2>
            {subtitle && <p className="text-[12px] text-[#64748B]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sheet"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--app-border)] bg-[var(--app-subtle-surface)] text-[#475569] transition-transform active:scale-[0.96]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="ios-scroll-y overflow-y-auto px-5 pb-[max(20px,env(safe-area-inset-bottom))]">
          {children}
        </div>
      </div>
    </div>
  );
}

/* ===================== LIVE BOUNCING KEYPAD RUPEE DISPLAY ===================== */

interface AnimatedKeypadAmountProps {
  digits: string;
  activeColorClass: string;
}

function AnimatedKeypadAmount({ digits, activeColorClass }: AnimatedKeypadAmountProps) {
  const numeric = Number(digits || '0');
  const formatted = formatKeypadDigits(digits);
  const chars = Array.from(formatted);

  // Assign stable keys so existing digits gently reflow while each new/deleted digit bounces in/out
  let digitOrdinal = 0;
  const tokens = chars.map((ch, idx) => {
    const isDigit = ch >= '0' && ch <= '9';
    if (isDigit) {
      const key = `d-${digitOrdinal}`;
      digitOrdinal += 1;
      return { ch, key };
    }
    return { ch, key: `c-${chars.length - idx}` };
  });

  return (
    <div
      className={`font-display tabular-nums mt-1 inline-flex min-h-[44px] items-baseline justify-center text-[40px] font-bold leading-none tracking-[-0.03em] transition-colors duration-150 ${
        numeric > 0 ? activeColorClass : 'text-[#CBD5E1]'
      }`}
    >
      <span className="mr-0.5">₹</span>
      <AnimatePresence mode="popLayout" initial={false}>
        {tokens.map((t) => (
          <motion.span
            key={t.key}
            layout
            initial={{ scale: 0.52, y: 10, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.45, y: -8, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 540, damping: 24, mass: 0.55 }}
            className="inline-block"
          >
            {t.ch}
          </motion.span>
        ))}
      </AnimatePresence>
    </div>
  );
}

/* ===================== MORPHING SUBMIT PILL BUTTON ===================== */

interface MorphingSubmitButtonProps {
  label: string;
  saved: boolean;
  onClick: () => void;
}

function MorphingSubmitButton({ label, saved, onClick }: MorphingSubmitButtonProps) {
  return (
    <div className="mt-1 flex justify-center">
      <motion.button
        type="button"
        onClick={onClick}
        disabled={saved}
        animate={{
          width: saved ? 52 : '100%',
          backgroundColor: saved ? '#10B981' : '#203451',
        }}
        transition={{ type: 'spring', stiffness: 420, damping: 28 }}
        className="inline-flex h-[52px] items-center justify-center overflow-hidden rounded-full text-[15px] font-bold text-white shadow-[0_10px_22px_-10px_rgba(32,52,81,0.5)] transition-transform duration-150 active:scale-[0.96] disabled:cursor-default"
      >
        <AnimatePresence mode="wait" initial={false}>
          {saved ? (
            <motion.span
              key="check"
              initial={{ scale: 0.25, rotate: -25, opacity: 0 }}
              animate={{ scale: 1, rotate: 0, opacity: 1 }}
              exit={{ scale: 0.6, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 520, damping: 22 }}
              className="flex items-center justify-center"
            >
              <Check className="h-6 w-6 text-white" strokeWidth={3} aria-hidden="true" />
            </motion.span>
          ) : (
            <motion.span
              key="label"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.12 }}
              className="whitespace-nowrap px-6"
            >
              {label}
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>
    </div>
  );
}

/* ===================== CUSTOM 3x4 iOS NUMERIC KEYPAD ===================== */

interface NumericKeypadProps {
  value: string;
  disabled?: boolean;
  onChange: (next: string) => void;
}

const MAX_DIGITS = 8; // Up to ₹9,99,99,999

function appendKeypadInput(current: string, key: string): string {
  if (key === 'BACKSPACE') {
    return current.slice(0, -1);
  }
  if (key === '00') {
    if (!current || current === '0') return '';
    if (current.length >= MAX_DIGITS) return current;
    const space = MAX_DIGITS - current.length;
    return current + '00'.slice(0, space);
  }
  if (current === '' && key === '0') return '';
  if (current.length >= MAX_DIGITS) return current;
  return current + key;
}

function NumericKeypad({ value, disabled = false, onChange }: NumericKeypadProps) {
  // Also allow desktop keyboard numeric typing when no input/select is focused
  useEffect(() => {
    if (disabled) return;
    function handleKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      if (event.key >= '0' && event.key <= '9') {
        event.preventDefault();
        onChange(appendKeypadInput(value, event.key));
      } else if (event.key === 'Backspace') {
        event.preventDefault();
        onChange(appendKeypadInput(value, 'BACKSPACE'));
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [value, disabled, onChange]);

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', 'BACKSPACE'];

  return (
    <div className="grid grid-cols-3 gap-2 select-none" aria-label="Numeric keypad">
      {keys.map((key) => {
        const isBackspace = key === 'BACKSPACE';
        return (
          <button
            key={key}
            type="button"
            disabled={disabled}
            onClick={() => onChange(appendKeypadInput(value, key))}
            aria-label={isBackspace ? 'Backspace' : key === '00' ? 'Double zero' : key}
            className="tabular-nums flex h-[48px] items-center justify-center rounded-2xl border border-[var(--app-border)]/70 bg-[var(--app-subtle-surface)] text-[20px] font-semibold text-[#1A2433] transition-all duration-100 active:scale-[0.95] active:bg-[#E2E8F0] disabled:opacity-60"
          >
            {isBackspace ? <Delete className="h-5 w-5 text-[#475569]" aria-hidden="true" /> : key}
          </button>
        );
      })}
    </div>
  );
}

/* ===================== ADD NEW BILL (+ DUE) SHEET ===================== */

export interface BillSubmitPayload {
  dealerId: string | null;
  quickDealer?: {
    name: string;
    phone: string;
    cityNotes: string;
  };
  invoiceNumber: string;
  date: string;
  dueDate?: string;
  amount: number;
  notes: string;
}

interface AddBillSheetProps {
  summaries: DealerSummary[];
  defaultDealerId?: string | null;
  editingBill?: BillEntry | null;
  onClose: () => void;
  onSave: (payload: BillSubmitPayload) => void;
}

export function AddBillSheet({
  summaries,
  defaultDealerId,
  editingBill,
  onClose,
  onSave,
}: AddBillSheetProps) {
  const hasDealers = summaries.length > 0;
  const [creatingDealer, setCreatingDealer] = useState(!hasDealers && !editingBill);
  const [dealerId, setDealerId] = useState(
    editingBill?.dealerId ?? defaultDealerId ?? summaries[0]?.dealer.id ?? ''
  );

  // Quick dealer inputs
  const [quickName, setQuickName] = useState('');
  const [quickPhone, setQuickPhone] = useState('');

  // Keypad amount digits
  const [digits, setDigits] = useState(
    editingBill ? String(Math.round(editingBill.amount)) : ''
  );

  const [invoiceNumber, setInvoiceNumber] = useState(editingBill?.invoiceNumber ?? '');
  const [date, setDate] = useState(editingBill?.date ?? getTodayISO());
  const [creditTerm, setCreditTerm] = useState<CreditTermDays>(() =>
    editingBill ? inferCreditTerm(editingBill.date, editingBill.dueDate) : 0
  );
  const [notes, setNotes] = useState(editingBill?.notes ?? '');
  const [error, setError] = useState('');
  const [savedMorph, setSavedMorph] = useState(false);
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  const numericAmount = Number(digits || '0');
  const computedDueDate =
    creditTerm > 0 ? addDaysToISO(date || getTodayISO(), creditTerm) : undefined;

  function handleConfirm() {
    if (savedMorph) return;

    if (creatingDealer) {
      if (!quickName.trim()) {
        setError('Enter the new dealer name.');
        return;
      }
    } else if (!dealerId) {
      setError('Select a dealer first.');
      return;
    }

    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Enter a bill amount greater than ₹0.');
      return;
    }

    const payload: BillSubmitPayload = {
      dealerId: creatingDealer ? null : dealerId,
      quickDealer: creatingDealer
        ? {
            name: quickName.trim(),
            phone: quickPhone.trim(),
            cityNotes: '',
          }
        : undefined,
      invoiceNumber: invoiceNumber.trim(),
      date: date || getTodayISO(),
      dueDate: computedDueDate,
      amount: roundCurrency(numericAmount),
      notes: notes.trim(),
    };

    setSavedMorph(true);
    saveTimerRef.current = window.setTimeout(() => {
      onSave(payload);
    }, 420);
  }

  return (
    <BottomSheetFrame
      title={editingBill ? 'Edit Bill' : 'Add New Bill'}
      subtitle="Adds to dealer pending balance"
      onClose={onClose}
    >
      <div className="space-y-3">
        {error && (
          <div className="flex items-center gap-2 rounded-2xl bg-[#FFF1F2] px-3.5 py-2.5 text-[12px] font-semibold text-[#E11D48]">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {/* Dealer Picker or Quick Create */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="ios-bill-dealer"
              className="text-[11px] font-semibold text-[#64748B] uppercase"
            >
              {creatingDealer ? 'New Dealer' : 'Dealer'}
            </label>
            {!editingBill && hasDealers && (
              <button
                type="button"
                onClick={() => {
                  setCreatingDealer((prev) => !prev);
                  setError('');
                }}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--app-border)] bg-[var(--app-subtle-surface)] px-2.5 py-1 text-[11px] font-semibold text-[#203451]"
              >
                {creatingDealer ? (
                  'Select Existing'
                ) : (
                  <>
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    Add New Dealer
                  </>
                )}
              </button>
            )}
          </div>

          {creatingDealer ? (
            <div className="grid grid-cols-1 gap-2 rounded-2xl border border-[var(--app-border)] bg-[var(--app-subtle-surface)] p-2.5 sm:grid-cols-2">
              <input
                type="text"
                value={quickName}
                onChange={(e) => {
                  setQuickName(e.target.value);
                  setError('');
                }}
                placeholder="Dealer / Company Name *"
                className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-white px-3 text-[13px] text-[#1A2433] placeholder:text-[#94A3B8] focus:border-[#203451] focus:outline-none"
              />
              <input
                type="tel"
                value={quickPhone}
                onChange={(e) => setQuickPhone(e.target.value)}
                placeholder="Phone / WhatsApp"
                className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-white px-3 text-[13px] text-[#1A2433] placeholder:text-[#94A3B8] focus:border-[#203451] focus:outline-none"
              />
            </div>
          ) : (
            <select
              id="ios-bill-dealer"
              value={dealerId}
              disabled={Boolean(editingBill)}
              onChange={(e) => {
                setDealerId(e.target.value);
                setError('');
              }}
              className="h-11 w-full rounded-2xl border border-[var(--app-border)] bg-[var(--app-subtle-surface)] px-3.5 text-[14px] font-semibold text-[#1A2433] focus:border-[#203451] focus:bg-white focus:outline-none disabled:opacity-65"
            >
              {summaries.map((item) => (
                <option key={item.dealer.id} value={item.dealer.id}>
                  {item.dealer.name} (
                  {item.remainingBalance > 0
                    ? `Due ${formatINR(item.remainingBalance)}`
                    : 'Settled'}
                  )
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Large Centered Rupee Readout with Live Digit Bounce */}
        <div className="py-1.5 text-center">
          <p className="text-[11px] font-semibold tracking-wide text-[#94A3B8] uppercase">
            Bill Amount (+ Due)
          </p>
          <AnimatedKeypadAmount digits={digits} activeColorClass="text-[#E11D48]" />
        </div>

        {/* Compact Bill Details Inputs */}
        <div className="grid grid-cols-2 gap-2">
          <input
            type="text"
            value={invoiceNumber}
            onChange={(e) => setInvoiceNumber(e.target.value)}
            placeholder="Bill / Invoice No."
            aria-label="Bill or invoice number"
            className="h-10 rounded-full border border-[var(--app-border)] bg-[var(--app-subtle-surface)] px-3.5 text-[13px] text-[#1A2433] placeholder:text-[#94A3B8] focus:border-[#203451] focus:bg-white focus:outline-none"
          />
          <MiniCalendarPicker
            value={date}
            onChange={setDate}
            ariaLabel="Bill date"
            align="right"
          />
        </div>

        {/* Quick Credit-Period Pills (Optional) */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5" role="group" aria-label="Credit period">
            {(
              [
                { value: 0 as CreditTermDays, label: 'None' },
                { value: 15 as CreditTermDays, label: '15 Days' },
                { value: 30 as CreditTermDays, label: '30 Days' },
              ] as const
            ).map((opt) => {
              const active = creditTerm === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setCreditTerm(opt.value)}
                  aria-pressed={active}
                  className={`min-h-[32px] rounded-full px-3 text-[11px] font-bold transition-all active:scale-[0.96] whitespace-nowrap ${
                    active
                      ? 'bg-[#203451] text-white'
                      : 'border border-[var(--app-border)] bg-[var(--app-subtle-surface)] text-[#475569] hover:text-[#203451]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          {computedDueDate ? (
            <span className="truncate text-[11px] font-semibold text-[#64748B]">
              Due {formatDisplayDate(computedDueDate)}
            </span>
          ) : (
            <span className="text-[11px] font-medium text-[#94A3B8]">Credit term</span>
          )}
        </div>

        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Items / Notes (e.g., 10 cartons toys & gifts)"
          aria-label="Items or notes"
          className="h-10 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-subtle-surface)] px-3 text-[13px] text-[#1A2433] placeholder:text-[#94A3B8] focus:border-[#203451] focus:bg-white focus:outline-none"
        />

        {/* Custom Tactile 3x4 Numeric Keypad */}
        <NumericKeypad
          value={digits}
          disabled={savedMorph}
          onChange={(next) => {
            setDigits(next);
            if (error) setError('');
          }}
        />

        {/* Morphing Pure Black Pill -> Checkmark CTA */}
        <MorphingSubmitButton
          label={editingBill ? 'Update Bill' : 'Add New Bill'}
          saved={savedMorph}
          onClick={handleConfirm}
        />
      </div>
    </BottomSheetFrame>
  );
}

/* ===================== RECORD PAYMENT (- PAID) SHEET ===================== */

export interface PaymentSubmitPayload {
  dealerId: string;
  date: string;
  amount: number;
  paymentMode: PaymentMode;
  reference: string;
  notes: string;
}

interface PayBillSheetProps {
  summaries: DealerSummary[];
  defaultDealerId?: string | null;
  editingPayment?: PaymentEntry | null;
  onClose: () => void;
  onSave: (payload: PaymentSubmitPayload) => void;
  onOpenAddDealer: () => void;
  onCopyReceipt?: (text: string) => void;
}

interface PaymentReceiptState {
  dealerName: string;
  amount: number;
  remainingBalance: number;
  receiptText: string;
  waUrl: string;
}

export function PayBillSheet({
  summaries,
  defaultDealerId,
  editingPayment,
  onClose,
  onSave,
  onOpenAddDealer,
  onCopyReceipt,
}: PayBillSheetProps) {
  const initialDealer =
    editingPayment?.dealerId ??
    defaultDealerId ??
    summaries.find((s) => s.remainingBalance > 0)?.dealer.id ??
    summaries[0]?.dealer.id ??
    '';

  const [dealerId, setDealerId] = useState(initialDealer);
  const [digits, setDigits] = useState(
    editingPayment ? String(Math.round(editingPayment.amount)) : ''
  );
  const [paymentMode, setPaymentMode] = useState<PaymentMode>(
    editingPayment?.paymentMode ?? 'UPI'
  );
  const [date, setDate] = useState(editingPayment?.date ?? getTodayISO());
  const [noteOrRef, setNoteOrRef] = useState(
    editingPayment
      ? [editingPayment.reference, editingPayment.notes].filter(Boolean).join(' · ')
      : ''
  );
  const [error, setError] = useState('');
  const [savedMorph, setSavedMorph] = useState(false);
  const [receiptState, setReceiptState] = useState<PaymentReceiptState | null>(null);
  const [justCopied, setJustCopied] = useState(false);
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  const selectedSummary = summaries.find((s) => s.dealer.id === dealerId) ?? null;
  const effectivePending = selectedSummary
    ? roundCurrency(
        selectedSummary.remainingBalance + (editingPayment ? editingPayment.amount : 0)
      )
    : 0;

  const numericAmount = Number(digits || '0');

  function handleConfirm() {
    if (savedMorph) return;

    if (!dealerId) {
      setError('Select a dealer first.');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Enter a payment amount greater than ₹0.');
      return;
    }

    const payload: PaymentSubmitPayload = {
      dealerId,
      date: date || getTodayISO(),
      amount: roundCurrency(numericAmount),
      paymentMode,
      reference: '',
      notes: noteOrRef.trim(),
    };

    const nextRemaining = roundCurrency(Math.max(0, effectivePending - payload.amount));
    const dealerName = selectedSummary?.dealer.name ?? 'Dealer';
    const dealerPhone = selectedSummary?.dealer.phone ?? '';

    setSavedMorph(true);
    saveTimerRef.current = window.setTimeout(() => {
      onSave(payload);
      if (!editingPayment) {
        const receiptText = buildPaymentReceiptText({
          amount: payload.amount,
          paymentMode: payload.paymentMode,
          date: payload.date,
          remainingBalance: nextRemaining,
        });
        setReceiptState({
          dealerName,
          amount: payload.amount,
          remainingBalance: nextRemaining,
          receiptText,
          waUrl: buildWhatsAppReceiptUrl(dealerPhone, receiptText),
        });
      }
    }, 400);
  }

  function handleCopyReceiptClick() {
    if (!receiptState) return;
    onCopyReceipt?.(receiptState.receiptText);
    setJustCopied(true);
    window.setTimeout(() => setJustCopied(false), 1800);
  }

  return (
    <BottomSheetFrame
      title={
        receiptState
          ? 'Payment Recorded'
          : editingPayment
            ? 'Edit Payment'
            : 'Record Payment'
      }
      subtitle={
        receiptState
          ? `Share receipt with ${receiptState.dealerName}`
          : 'Deducts from dealer pending balance'
      }
      onClose={onClose}
    >
      {receiptState ? (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-4 py-1"
        >
          <div className="flex flex-col items-center text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#ECFDF5] text-[#10B981]">
              <Check className="h-6 w-6" strokeWidth={2.8} aria-hidden="true" />
            </span>
            <p className="font-display tabular-nums mt-2.5 text-[28px] font-bold leading-tight text-[#10B981]">
              -{formatINR(receiptState.amount)}
            </p>
            <p className="mt-0.5 text-[12.5px] font-medium text-[#64748B]">
              Remaining Balance:{' '}
              <span className="tabular-nums font-bold text-[#1A2433]">
                {formatINR(receiptState.remainingBalance)}
              </span>
            </p>
          </div>

          <div className="rounded-[20px] border border-[var(--app-border)] bg-[var(--app-subtle-surface)] p-3.5">
            <p className="text-[10.5px] font-bold tracking-wide text-[#94A3B8] uppercase">
              WhatsApp Receipt Preview
            </p>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[#1A2433]">
              {receiptState.receiptText}
            </p>
          </div>

          <a
            href={receiptState.waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-full bg-[#10B981] px-5 text-[14.5px] font-bold text-white shadow-[0_10px_22px_-10px_rgba(16,185,129,0.55)] transition-transform duration-150 active:scale-[0.97]"
          >
            <MessageCircle className="h-4.5 w-4.5" strokeWidth={2.3} aria-hidden="true" />
            <span>Share Receipt on WhatsApp</span>
          </a>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleCopyReceiptClick}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-[var(--app-border)] bg-[var(--app-subtle-surface)] px-4 text-[13px] font-semibold text-[#203451] transition-transform active:scale-[0.97]"
            >
              {justCopied ? (
                <Check className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{justCopied ? 'Copied' : 'Copy Text'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="ios-btn-navy inline-flex min-h-[44px] items-center justify-center rounded-full px-4 text-[13px] font-bold transition-transform active:scale-[0.97]"
            >
              Done
            </button>
          </div>
        </motion.div>
      ) : summaries.length === 0 ? (
        <div className="py-8 text-center">
          <p className="text-[14px] font-semibold text-[#1A2433]">No dealers yet</p>
          <p className="mt-1 text-[12px] text-[#64748B]">
            Add a dealer first before recording a payment.
          </p>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenAddDealer();
            }}
            className="ios-btn-navy mt-4 inline-flex min-h-[46px] items-center rounded-full px-6 text-[14px] font-semibold"
          >
            Add First Dealer
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {error && (
            <div className="flex items-center gap-2 rounded-2xl bg-[#FFF1F2] px-3.5 py-2.5 text-[12px] font-semibold text-[#E11D48]">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {/* Dealer Selector + Pending Balance + Pay Full Pill */}
          <div>
            <select
              aria-label="Select dealer"
              value={dealerId}
              disabled={Boolean(editingPayment)}
              onChange={(e) => {
                setDealerId(e.target.value);
                setError('');
              }}
              className="h-11 w-full rounded-2xl border border-[var(--app-border)] bg-[var(--app-subtle-surface)] px-3.5 text-[14px] font-semibold text-[#1A2433] focus:border-[#203451] focus:bg-white focus:outline-none disabled:opacity-65"
            >
              {summaries.map((item) => (
                <option key={item.dealer.id} value={item.dealer.id}>
                  {item.dealer.name}
                </option>
              ))}
            </select>

            {selectedSummary && (
              <div className="mt-2 flex items-center justify-between px-1">
                <p className="text-[12px] font-medium text-[#64748B]">
                  Pending:{' '}
                  <span
                    className={`tabular-nums font-bold ${
                      effectivePending > 0 ? 'text-[#E11D48]' : 'text-[#10B981]'
                    }`}
                  >
                    {formatINR(Math.max(0, effectivePending))}
                  </span>
                </p>

                {effectivePending > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setDigits(String(Math.round(effectivePending)));
                      setError('');
                    }}
                    className="min-h-[30px] rounded-full bg-[#ECFDF5] px-3 text-[11px] font-bold text-[#059669] transition-transform active:scale-[0.96]"
                  >
                    Pay Full
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Large Centered Rupee Readout with Live Digit Bounce */}
          <div className="py-1 text-center">
            <p className="text-[11px] font-semibold tracking-wide text-[#94A3B8] uppercase">
              Amount Paid (- Paid)
            </p>
            <AnimatedKeypadAmount digits={digits} activeColorClass="text-[#10B981]" />
          </div>

          {/* Payment Mode Pill Selector */}
          <div className="grid grid-cols-4 gap-1.5">
            {PAYMENT_MODES.map((mode) => {
              const active = paymentMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setPaymentMode(mode)}
                  className={`min-h-[36px] rounded-full px-2 text-[11px] font-bold transition-all active:scale-[0.96] whitespace-nowrap ${
                    active
                      ? 'bg-[#203451] text-white'
                      : 'border border-[var(--app-border)] bg-[var(--app-subtle-surface)] text-[#475569] hover:text-[#203451]'
                  }`}
                >
                  {formatPaymentModeLabel(mode)}
                </button>
              );
            })}
          </div>

          {/* Compact Date & Reference/Note */}
          <div className="grid grid-cols-2 gap-2">
            <MiniCalendarPicker
              value={date}
              onChange={setDate}
              ariaLabel="Payment date"
              align="left"
            />
            <input
              type="text"
              value={noteOrRef}
              onChange={(e) => setNoteOrRef(e.target.value)}
              placeholder="Ref ID / Note"
              aria-label="Reference ID or note"
              className="h-10 rounded-full border border-[var(--app-border)] bg-[var(--app-subtle-surface)] px-3.5 text-[13px] text-[#1A2433] placeholder:text-[#94A3B8] focus:border-[#203451] focus:bg-white focus:outline-none"
            />
          </div>

          {/* Custom Tactile 3x4 Numeric Keypad */}
          <NumericKeypad
            value={digits}
            disabled={savedMorph}
            onChange={(next) => {
              setDigits(next);
              if (error) setError('');
            }}
          />

          {/* Morphing Pure Black Pill -> Checkmark CTA */}
          <MorphingSubmitButton
            label={editingPayment ? 'Update Payment' : 'Confirm Payment'}
            saved={savedMorph}
            onClick={handleConfirm}
          />
        </div>
      )}
    </BottomSheetFrame>
  );
}
