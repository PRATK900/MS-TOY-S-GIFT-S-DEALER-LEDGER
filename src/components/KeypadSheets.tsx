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
  maxWidthClass?: string;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
}

export function BottomSheetFrame({
  title,
  subtitle,
  maxWidthClass = 'max-w-[460px]',
  onClose,
  footer,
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
      className="ios-backdrop fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
    >
      <div
        className={`animate-ios-sheet gpu-layer flex max-h-[90dvh] w-full ${maxWidthClass} flex-col overflow-hidden rounded-t-[28px] bg-[#FFFFFF] shadow-[0_24px_60px_-18px_rgba(15,23,42,0.24)] sm:max-h-[88dvh] sm:rounded-[28px]`}
      >
        {/* Drag Handle (mobile) */}
        <div className="flex shrink-0 justify-center pt-2.5 pb-1 sm:hidden">
          <span className="h-1.5 w-10 rounded-full bg-[#CBD5E1]" aria-hidden="true" />
        </div>

        {/* Sheet Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 px-5 pt-2 pb-3 sm:px-6 sm:pt-5">
          <div className="min-w-0">
            <h2 className="font-display truncate text-[18px] font-extrabold tracking-[-0.02em] text-[#0F172A]">
              {title}
            </h2>
            {subtitle && <p className="mt-0.5 text-[12px] text-[#64748B]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sheet"
            className="ios-icon-btn flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#475569] hover:text-[#0F172A]"
          >
            <X className="h-[17px] w-[17px]" aria-hidden="true" />
          </button>
        </div>

        <div
          className={`ios-scroll-y min-h-0 flex-1 overflow-y-auto px-5 sm:px-6 ${
            footer ? 'pb-3' : 'pb-[max(22px,env(safe-area-inset-bottom))]'
          }`}
        >
          {children}
        </div>

        {footer && (
          <div className="shrink-0 bg-white px-5 pt-3 pb-[max(14px,env(safe-area-inset-bottom))] sm:px-6">
            {footer}
          </div>
        )}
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
      className={`font-display tabular-nums mt-0.5 inline-flex min-h-[40px] items-baseline justify-center text-[36px] font-bold leading-none tracking-[-0.03em] transition-colors duration-150 sm:text-[40px] ${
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
  variant?: 'coral' | 'mint' | 'primary';
  onClick: () => void;
}

function MorphingSubmitButton({
  label,
  saved,
  variant = 'primary',
  onClick,
}: MorphingSubmitButtonProps) {
  const solidClass = saved
    ? 'ms-btn-mint'
    : variant === 'coral'
      ? 'ms-btn-coral'
      : variant === 'mint'
        ? 'ms-btn-mint'
        : 'ms-btn-primary';

  return (
    <div className="flex justify-center">
      <motion.button
        type="button"
        onClick={onClick}
        disabled={saved}
        animate={{
          width: saved ? 50 : '100%',
          borderRadius: saved ? 9999 : 14,
        }}
        transition={{ type: 'spring', stiffness: 420, damping: 28 }}
        className={`${solidClass} inline-flex h-[50px] cursor-pointer items-center justify-center text-[15px] font-bold tracking-[-0.01em] disabled:cursor-default`}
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

/* ===================== CUSTOM 3x4 FLAT NUMERIC KEYPAD ===================== */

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
        const isDoubleZero = key === '00';
        return (
          <button
            key={key}
            type="button"
            disabled={disabled}
            onClick={() => onChange(appendKeypadInput(value, key))}
            aria-label={isBackspace ? 'Delete digit' : isDoubleZero ? 'Double zero' : key}
            className={`font-display tabular-nums flex h-[46px] cursor-pointer items-center justify-center rounded-xl transition-transform duration-100 active:scale-95 disabled:opacity-50 sm:h-[50px] ${
              isBackspace
                ? 'ms-keypad-delete'
                : isDoubleZero
                  ? 'ms-keypad-key text-[18px] font-bold text-[#334155]'
                  : 'ms-keypad-key text-[21px] font-bold text-[#1E293B]'
            }`}
          >
            {isBackspace ? (
              <Delete className="h-[20px] w-[20px]" strokeWidth={2.1} aria-hidden="true" />
            ) : (
              key
            )}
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
      footer={
        <MorphingSubmitButton
          label={editingBill ? 'Update Bill' : 'Add New Bill'}
          saved={savedMorph}
          variant="primary"
          onClick={handleConfirm}
        />
      }
    >
      <div className="space-y-2.5">
        {error && (
          <div className="flex items-center gap-2 rounded-2xl bg-[#FEF2F2] px-3.5 py-2.5 text-[12px] font-semibold text-[#DC2626]">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {/* Dealer Picker or Quick Create */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="ios-bill-dealer"
              className="text-[12px] font-semibold text-[#475569]"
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
                className="ios-ivory-panel inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-[11.5px] font-semibold text-[#1D4ED8] transition-colors hover:bg-[#EFF6FF]"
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
            <div className="ios-ivory-panel grid grid-cols-1 gap-2 rounded-[18px] p-2.5 sm:grid-cols-2">
              <input
                type="text"
                value={quickName}
                onChange={(e) => {
                  setQuickName(e.target.value);
                  setError('');
                }}
                placeholder="Dealer / Company Name *"
                className="h-10 w-full rounded-xl bg-[#F8FAFC] px-3 text-[13px] text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-[#F1F5F9] focus:outline-none"
              />
              <input
                type="tel"
                value={quickPhone}
                onChange={(e) => setQuickPhone(e.target.value)}
                placeholder="Phone / WhatsApp"
                className="h-10 w-full rounded-xl bg-[#F8FAFC] px-3 text-[13px] text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-[#F1F5F9] focus:outline-none"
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
              className="h-11 w-full rounded-[14px] bg-[#F8FAFC] px-3.5 text-[14px] font-semibold text-[#0F172A] focus:bg-[#F1F5F9] focus:outline-none disabled:opacity-65"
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
        <div className="py-1 text-center">
          <p className="text-[11.5px] font-medium text-[#64748B]">Bill Amount (+ Due)</p>
          <AnimatedKeypadAmount digits={digits} activeColorClass="text-[#DC2626]" />
        </div>

        {/* Compact Bill Details Inputs */}
        <div className="grid grid-cols-2 gap-2">
          <input
            type="text"
            value={invoiceNumber}
            onChange={(e) => setInvoiceNumber(e.target.value)}
            placeholder="Bill / Invoice No."
            aria-label="Bill or invoice number"
            className="h-10 rounded-full bg-[#F8FAFC] px-3.5 text-[13px] text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-[#F1F5F9] focus:outline-none"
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
          <div
            className="inline-flex items-center gap-1 rounded-[12px] bg-[#F8FAFC] p-1"
            role="group"
            aria-label="Credit period"
          >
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
                  className={`min-h-[32px] cursor-pointer rounded-[9px] px-3 text-[11.5px] font-semibold transition-all duration-150 active:scale-[0.96] whitespace-nowrap focus:outline-none ${
                    active
                      ? 'bg-[#1D4ED8] text-white shadow-xs'
                      : 'text-[#475569] hover:bg-white hover:text-[#0F172A]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          {computedDueDate ? (
            <span className="truncate text-[11.5px] font-semibold text-[#475569]">
              Due {formatDisplayDate(computedDueDate)}
            </span>
          ) : (
            <span className="text-[11.5px] font-medium text-[#94A3B8]">Credit term</span>
          )}
        </div>

        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Items / Notes (e.g., 10 cartons toys & gifts)"
          aria-label="Items or notes"
          className="h-10 w-full rounded-[14px] bg-[#F8FAFC] px-3.5 text-[13px] text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-[#F1F5F9] focus:outline-none"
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
  date: string;
  paymentMode: PaymentMode;
  notes: string;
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

  function handleQuickIncrement(delta: number) {
    if (savedMorph) return;
    const next = Math.min(99_999_999, Math.round(numericAmount + delta));
    setDigits(next > 0 ? String(next) : '');
    if (error) setError('');
  }

  function handleFillFullBalance() {
    if (savedMorph || effectivePending <= 0) return;
    setDigits(String(Math.min(99_999_999, Math.round(effectivePending))));
    if (error) setError('');
  }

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

    setSavedMorph(true);
    saveTimerRef.current = window.setTimeout(() => {
      onSave(payload);
      if (!editingPayment && selectedSummary) {
        const nextRemaining = roundCurrency(
          selectedSummary.remainingBalance - payload.amount
        );
        const receiptText = buildPaymentReceiptText({
          amount: payload.amount,
          paymentMode: payload.paymentMode,
          date: payload.date,
          remainingBalance: nextRemaining,
        });
        const waUrl = buildWhatsAppReceiptUrl(selectedSummary.dealer.phone, receiptText);
        setReceiptState({
          dealerName: selectedSummary.dealer.name,
          amount: payload.amount,
          remainingBalance: nextRemaining,
          date: payload.date,
          paymentMode: payload.paymentMode,
          notes: payload.notes,
          receiptText,
          waUrl,
        });
      }
    }, 220);
  }

  function handleCopyReceiptClick() {
    if (!receiptState) return;
    onCopyReceipt?.(receiptState.receiptText);
    setJustCopied(true);
    window.setTimeout(() => setJustCopied(false), 1800);
  }

  const showSubmitFooter = !receiptState && summaries.length > 0;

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
      footer={
        showSubmitFooter ? (
          <MorphingSubmitButton
            label={editingPayment ? 'Update Payment' : 'Confirm Payment'}
            saved={savedMorph}
            variant="mint"
            onClick={handleConfirm}
          />
        ) : undefined
      }
    >
      {receiptState ? (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-4 py-1"
        >
          {/* Notched Invoice-Ticket Style Payment Receipt Card */}
          <div className="drop-shadow-[0_10px_24px_rgba(15,23,42,0.08)]">
            {/* Upper Ticket Body */}
            <div className="rounded-t-[20px] bg-[var(--app-ivory)] px-4.5 pt-4 pb-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-gradient-to-br from-[#059669] to-[#0D9488] font-display text-[13px] font-extrabold tracking-[-0.02em] text-white shadow-xs">
                    MS
                  </span>
                  <div className="min-w-0">
                    <p className="font-display truncate text-[14.5px] font-extrabold leading-tight text-[#0F172A]">
                      MS Toys
                    </p>
                    <p className="mt-0.5 truncate font-mono text-[11px] font-medium text-[#64748B]">
                      Payment Receipt
                    </p>
                  </div>
                </div>

                <span className="inline-flex shrink-0 items-center rounded-full bg-[#D1FAE5] px-2.5 py-1 text-[11px] font-bold leading-none whitespace-nowrap text-[#047857]">
                  Paid
                </span>
              </div>

              <div className="mt-3.5 flex items-center justify-between gap-2 border-b border-black/[0.06] pb-2.5 text-[12px]">
                <span className="truncate font-semibold text-[#334155]">
                  {receiptState.dealerName}
                </span>
                <span className="shrink-0 font-medium text-[#64748B]">
                  {formatDisplayDate(receiptState.date)}
                </span>
              </div>

              <div className="mt-3 flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] font-semibold text-[#0F172A]">
                    Payment · {formatPaymentModeLabel(receiptState.paymentMode)}
                  </p>
                  {receiptState.notes ? (
                    <p className="mt-0.5 break-words text-[12px] text-[#64748B]">
                      {receiptState.notes}
                    </p>
                  ) : (
                    <p className="mt-0.5 text-[11.5px] text-[#64748B]">
                      Credited to dealer ledger
                    </p>
                  )}
                </div>
                <p className="tabular-nums font-display shrink-0 text-[14px] font-bold text-[#059669]">
                  -{formatINR(receiptState.amount)}
                </p>
              </div>
            </div>

            {/* Perforated Tear Divider with Half-Circle Notches */}
            <div className="ticket-notch-band-ivory relative flex h-[22px] w-full items-center px-[16px]">
              <div className="w-full border-t-[1.5px] border-dashed border-[#CBD5E1]" />
            </div>

            {/* Lower Ticket Body */}
            <div className="rounded-b-[20px] bg-[var(--app-ivory)] px-4.5 pt-2 pb-4">
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-display text-[14.5px] font-bold text-[#0F172A]">
                  Total Paid
                </span>
                <span className="font-display tabular-nums text-[22px] font-extrabold leading-none tracking-[-0.02em] text-[#059669]">
                  {formatINR(receiptState.amount)}
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between gap-2 text-[11.5px] font-semibold">
                <span className="text-[#64748B]">Remaining Balance</span>
                <span
                  className={`tabular-nums ${
                    receiptState.remainingBalance > 0.005
                      ? 'text-[#DC2626]'
                      : 'text-[#059669]'
                  }`}
                >
                  {formatINR(receiptState.remainingBalance)}
                </span>
              </div>
            </div>
          </div>

          <a
            href={receiptState.waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="ms-btn-mint flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[14px] px-5 text-[14.5px] font-bold"
          >
            <MessageCircle className="h-4.5 w-4.5 text-white" strokeWidth={2.25} aria-hidden="true" />
            <span>Share Receipt on WhatsApp</span>
          </a>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleCopyReceiptClick}
              className="ms-btn-secondary inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 text-[13px] font-semibold"
            >
              {justCopied ? (
                <Check className="h-4 w-4 text-[#059669]" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{justCopied ? 'Copied' : 'Copy Text'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="ms-btn-primary inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-full px-4 text-[13px] font-semibold"
            >
              Done
            </button>
          </div>
        </motion.div>
      ) : summaries.length === 0 ? (
        <div className="py-8 text-center">
          <p className="font-display text-[15px] font-bold text-[#0F172A]">No dealers yet</p>
          <p className="mt-1 text-[12.5px] text-[#64748B]">
            Add a dealer first before recording a payment.
          </p>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenAddDealer();
            }}
            className="ms-btn-primary mt-4 inline-flex min-h-[46px] cursor-pointer items-center rounded-full px-6 text-[14px] font-semibold"
          >
            Add First Dealer
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {error && (
            <div className="flex items-center gap-2 rounded-2xl bg-[#FEF2F2] px-3.5 py-2 text-[12px] font-semibold text-[#DC2626]">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {/* Dealer Selector + Pending Balance */}
          <div>
            <select
              aria-label="Select dealer"
              value={dealerId}
              disabled={Boolean(editingPayment)}
              onChange={(e) => {
                setDealerId(e.target.value);
                setError('');
              }}
              className="h-11 w-full rounded-[14px] bg-[#F8FAFC] px-3.5 text-[14px] font-semibold text-[#0F172A] focus:bg-[#F1F5F9] focus:outline-none disabled:opacity-65"
            >
              {summaries.map((item) => (
                <option key={item.dealer.id} value={item.dealer.id}>
                  {item.dealer.name}
                </option>
              ))}
            </select>

            {selectedSummary && (
              <div className="mt-1.5 flex items-center justify-between px-1">
                <p className="text-[12px] font-medium text-[#64748B]">
                  Pending Balance:{' '}
                  <span
                    className={`tabular-nums font-bold ${
                      effectivePending > 0 ? 'text-[#DC2626]' : 'text-[#059669]'
                    }`}
                  >
                    {formatINR(Math.max(0, effectivePending))}
                  </span>
                </p>
                {effectivePending <= 0 && (
                  <span className="text-[11.5px] font-semibold text-[#059669]">Settled</span>
                )}
              </div>
            )}
          </div>

          {/* Large Centered Rupee Readout with Live Digit Bounce */}
          <div className="py-0.5 text-center">
            <p className="text-[11.5px] font-medium text-[#64748B]">Amount Paid (- Paid)</p>
            <AnimatedKeypadAmount digits={digits} activeColorClass="text-[#059669]" />
          </div>

          {/* Spacious Segmented Payment Method Selector */}
          <div
            role="radiogroup"
            aria-label="Payment method"
            className="flex items-center gap-1 rounded-[14px] bg-[#F8FAFC] p-1"
          >
            {PAYMENT_MODES.map((mode) => {
              const active = paymentMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setPaymentMode(mode)}
                  className={`min-h-[38px] flex-auto cursor-pointer rounded-[10px] px-3 text-[12px] font-semibold transition-all duration-150 active:scale-[0.97] whitespace-nowrap focus:outline-none ${
                    active
                      ? 'bg-[#1D4ED8] text-white shadow-[0_3px_8px_-2px_rgba(29,78,216,0.34)]'
                      : 'text-[#475569] hover:bg-white hover:text-[#0F172A]'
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
              className="h-10 rounded-full bg-[#F8FAFC] px-3.5 text-[13px] text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-[#F1F5F9] focus:outline-none"
            />
          </div>

          {/* Quick-Amount Chips directly above Numpad */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={savedMorph || effectivePending <= 0}
              onClick={handleFillFullBalance}
              className="min-h-[34px] cursor-pointer rounded-xl bg-[#ECFDF5] px-2.5 text-[12px] font-semibold text-[#059669] transition-all duration-150 hover:bg-[#D1FAE5] active:scale-95 disabled:cursor-not-allowed disabled:bg-[#F8FAFC] disabled:text-[#94A3B8]"
            >
              Full Balance
            </button>
            <button
              type="button"
              disabled={savedMorph}
              onClick={() => handleQuickIncrement(1000)}
              className="tabular-nums min-h-[34px] cursor-pointer rounded-xl bg-[#F8FAFC] px-2.5 text-[12px] font-semibold text-[#1E293B] transition-all duration-150 hover:bg-[#F1F5F9] active:scale-95 disabled:opacity-50"
            >
              +₹1,000
            </button>
            <button
              type="button"
              disabled={savedMorph}
              onClick={() => handleQuickIncrement(5000)}
              className="tabular-nums min-h-[34px] cursor-pointer rounded-xl bg-[#F8FAFC] px-2.5 text-[12px] font-semibold text-[#1E293B] transition-all duration-150 hover:bg-[#F1F5F9] active:scale-95 disabled:opacity-50"
            >
              +₹5,000
            </button>
          </div>

          {/* Custom Tactile 3x4 Flat Numeric Keypad */}
          <NumericKeypad
            value={digits}
            disabled={savedMorph}
            onChange={(next) => {
              setDigits(next);
              if (error) setError('');
            }}
          />
        </div>
      )}
    </BottomSheetFrame>
  );
}
