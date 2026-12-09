import { useEffect, useRef } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Landmark,
  Pencil,
  Share2,
  Trash2,
} from 'lucide-react';
import type { ComputedLedgerRow, Dealer, LedgerEntry } from '../types/ledger';
import { formatMaskedINR, formatPaymentModeLabel } from '../utils/ledgerMath';

export interface TicketMenuState {
  entry: LedgerEntry;
  dealer: Dealer;
  row: ComputedLedgerRow;
  x: number;
  y: number;
  mode: 'touch' | 'mouse';
}

interface TransactionTicketCardProps {
  variant: 'bill' | 'payment' | 'opening';
  title: string;
  subtitleBadge: string;
  subtitleBadgeTone?: 'bill' | 'payment' | 'neutral';
  subtitleMeta?: string;
  subtitleMetaTone?: 'neutral' | 'danger';
  amountText: string;
  amountStatusLabel: string;
  footerNote?: string;
  ariaLabel?: string;
  interactive?: boolean;
  isMenuActive?: boolean;
  onTap?: () => void;
  onOpenContextMenu?: (payload: {
    x: number;
    y: number;
    mode: 'touch' | 'mouse';
  }) => void;
}

export function TransactionTicketCard({
  variant,
  title,
  subtitleBadge,
  subtitleBadgeTone,
  subtitleMeta,
  subtitleMetaTone = 'neutral',
  amountText,
  amountStatusLabel,
  footerNote,
  ariaLabel,
  interactive = true,
  isMenuActive = false,
  onTap,
  onOpenContextMenu,
}: TransactionTicketCardProps) {
  const longPressTimerRef = useRef<number | null>(null);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const suppressClickRef = useRef(false);

  useEffect(() => {
    return () => {
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current);
      }
    };
  }, []);

  function clearLongPressTimer() {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pointerStartRef.current = null;
  }

  const isPayment = variant === 'payment';
  const isOpening = variant === 'opening';
  const resolvedBadgeTone =
    subtitleBadgeTone ?? (variant === 'payment' ? 'payment' : variant === 'opening' ? 'neutral' : 'bill');

  const cardContent = (
    <div className="flex w-full flex-col">
      {/* 1. Upper Section: Direction Icon + Full-Width Title/Meta + Amount/Status */}
      <div className="flex items-center gap-3 rounded-t-[16px] bg-[var(--ticket-bg)] px-3.5 pt-3 pb-2">
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] ${
            isPayment
              ? 'bg-[#DDF5E8] text-[#059669]'
              : isOpening
                ? 'bg-slate-200/80 text-[#475569]'
                : 'bg-[#FDE2E6] text-[#DC264B]'
          }`}
        >
          {isPayment ? (
            <ArrowDownLeft className="h-[18px] w-[18px]" strokeWidth={2.2} aria-hidden="true" />
          ) : isOpening ? (
            <Landmark className="h-[17px] w-[17px]" strokeWidth={2.1} aria-hidden="true" />
          ) : (
            <ArrowUpRight className="h-[18px] w-[18px]" strokeWidth={2.2} aria-hidden="true" />
          )}
        </span>

        <div className="min-w-0 flex-1 text-left">
          <p className="truncate font-display text-[14px] font-bold leading-snug text-[#132238]">
            {title}
          </p>
          <p className="mt-0.5 flex items-center gap-1.5 truncate text-[12px] leading-snug text-[#60728B]">
            <span
              className={`shrink-0 font-semibold ${
                resolvedBadgeTone === 'payment'
                  ? 'text-[#059669]'
                  : resolvedBadgeTone === 'bill'
                    ? 'text-[#DC264B]'
                    : 'text-[#4E5F75]'
              }`}
            >
              {subtitleBadge}
            </span>
            {subtitleMeta && (
              <>
                <span aria-hidden="true" className="shrink-0 text-[#9CA3AF]">
                  ·
                </span>
                <span
                  className={`truncate ${
                    subtitleMetaTone === 'danger'
                      ? 'font-semibold text-[#DC264B]'
                      : 'text-[#60728B]'
                  }`}
                >
                  {subtitleMeta}
                </span>
              </>
            )}
          </p>
        </div>

        <div className="shrink-0 pl-2 text-right">
          <p
            className={`tabular-nums font-display text-[14.5px] font-bold leading-tight ${
              isPayment ? 'text-[#059669]' : isOpening ? 'text-[#132238]' : 'text-[#DC264B]'
            }`}
          >
            {amountText}
          </p>
          <p className="tabular-nums mt-0.5 text-[11px] font-medium leading-tight text-[#60728B]">
            {amountStatusLabel}
          </p>
        </div>
      </div>

      {/* 2. Horizontal Dashed Separation Line with Transparent Left & Right Side Notches */}
      <div
        aria-hidden="true"
        className="ticket-perf-row-theme relative z-[1] -my-[0.5px] flex h-[16px] w-full items-center px-[14px]"
      >
        <div className="w-full border-t-[1.5px] border-dashed border-[var(--ticket-perf)]" />
      </div>

      {/* 3. Lower Stub: Quiet Note / Reference */}
      <div className="flex items-center rounded-b-[16px] bg-[var(--ticket-bg)] px-3.5 pt-1.5 pb-2.5">
        <p className="min-w-0 flex-1 truncate text-left text-[11.5px] font-medium leading-snug text-[#60728B]">
          {footerNote || (isOpening ? 'Opening balance' : isPayment ? 'Payment recorded' : 'Purchase bill added')}
        </p>
      </div>
    </div>
  );

  if (!interactive) {
    return (
      <div className="ticket-card-shadow flex w-full items-stretch rounded-[16px]">
        {cardContent}
      </div>
    );
  }

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={ariaLabel}
      onPointerDown={(e) => {
        if (!onOpenContextMenu || e.pointerType === 'mouse' || e.button !== 0) return;
        clearLongPressTimer();
        suppressClickRef.current = false;
        pointerStartRef.current = { x: e.clientX, y: e.clientY };
        const clientX = e.clientX;
        const clientY = e.clientY;
        longPressTimerRef.current = window.setTimeout(() => {
          longPressTimerRef.current = null;
          suppressClickRef.current = true;
          if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
            try {
              navigator.vibrate(12);
            } catch {
              // Ignore vibrate errors
            }
          }
          onOpenContextMenu({ x: clientX, y: clientY, mode: 'touch' });
        }, 440);
      }}
      onPointerMove={(e) => {
        const start = pointerStartRef.current;
        if (!start || longPressTimerRef.current === null) return;
        if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8) {
          clearLongPressTimer();
        }
      }}
      onPointerUp={clearLongPressTimer}
      onPointerCancel={clearLongPressTimer}
      onContextMenu={(e) => {
        if (!onOpenContextMenu) return;
        e.preventDefault();
        e.stopPropagation();
        clearLongPressTimer();
        onOpenContextMenu({ x: e.clientX, y: e.clientY, mode: 'mouse' });
      }}
      onClick={() => {
        if (suppressClickRef.current) {
          suppressClickRef.current = false;
          return;
        }
        onTap?.();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onTap?.();
        } else if (
          onOpenContextMenu &&
          (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10'))
        ) {
          e.preventDefault();
          const rect = e.currentTarget.getBoundingClientRect();
          onOpenContextMenu({
            x: rect.left + rect.width / 2,
            y: rect.bottom,
            mode: 'mouse',
          });
        }
      }}
      className={`ticket-touch-card flex w-full cursor-pointer items-stretch rounded-[16px] select-none transition-transform duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)] focus-visible:ring-offset-2 active:scale-[0.985] ${
        isMenuActive
          ? 'ticket-card-shadow-active scale-[0.99]'
          : 'ticket-card-shadow'
      }`}
    >
      {cardContent}
    </div>
  );
}

interface TicketActionMenuProps {
  menu: TicketMenuState;
  privacyMasked: boolean;
  sharing: boolean;
  onClose: () => void;
  onEdit: (entry: LedgerEntry) => void;
  onShare: (menu: TicketMenuState) => void;
  onDelete: (entry: LedgerEntry) => void;
}

export function TicketActionMenu({
  menu,
  privacyMasked,
  sharing,
  onClose,
  onEdit,
  onShare,
  onDelete,
}: TicketActionMenuProps) {
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Ticket actions"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[75] bg-[#0F172A]/25 backdrop-blur-[1.5px]"
    >
      <div
        style={
          menu.mode === 'mouse' && typeof window !== 'undefined'
            ? {
                position: 'fixed',
                left: `${Math.min(Math.max(12, menu.x), window.innerWidth - 232)}px`,
                top: `${Math.min(Math.max(12, menu.y), window.innerHeight - 236)}px`,
              }
            : undefined
        }
        className={
          menu.mode === 'mouse'
            ? 'animate-ios-popover w-[220px] rounded-[18px] bg-white p-1.5 shadow-[0_18px_42px_-8px_rgba(15,23,42,0.28)] ring-1 ring-slate-200/80'
            : 'animate-ios-sheet fixed inset-x-4 bottom-[max(18px,env(safe-area-inset-bottom))] mx-auto max-w-[360px] rounded-[22px] bg-white p-2 shadow-[0_24px_48px_-10px_rgba(15,23,42,0.34)] ring-1 ring-slate-200/80'
        }
      >
        <div className="mb-1 border-b border-slate-100 px-3 py-2">
          <p className="truncate font-display text-[13px] font-bold text-[#132238]">
            {menu.dealer.name}
          </p>
          <p className="mt-0.5 truncate text-[11.5px] font-medium text-[#64748B]">
            {menu.entry.type === 'bill'
              ? menu.entry.invoiceNumber
                ? `Bill #${menu.entry.invoiceNumber}`
                : 'Bill'
              : formatPaymentModeLabel(menu.entry.paymentMode)}{' '}
            ·{' '}
            {formatMaskedINR(
              menu.entry.amount,
              privacyMasked,
              'regular',
              menu.entry.type === 'bill' ? '+' : '−'
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            const target = menu.entry;
            onClose();
            onEdit(target);
          }}
          className="flex min-h-[44px] w-full cursor-pointer items-center gap-3 rounded-[12px] px-3 text-left text-[14px] font-semibold text-[#132238] transition-colors hover:bg-slate-100 active:bg-slate-200/70 focus:outline-none"
        >
          <Pencil className="h-[16px] w-[16px] text-[#475569]" strokeWidth={2.1} aria-hidden="true" />
          <span>Edit</span>
        </button>

        <button
          type="button"
          disabled={sharing}
          onClick={() => onShare(menu)}
          className="flex min-h-[44px] w-full cursor-pointer items-center gap-3 rounded-[12px] px-3 text-left text-[14px] font-semibold text-[#059669] transition-colors hover:bg-[#ECFDF5] active:bg-[#D1FAE5]/70 disabled:opacity-60 focus:outline-none"
        >
          <Share2 className="h-[16px] w-[16px]" strokeWidth={2.1} aria-hidden="true" />
          <span>{sharing ? 'Preparing image...' : 'Share'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            const target = menu.entry;
            onClose();
            onDelete(target);
          }}
          className="flex min-h-[44px] w-full cursor-pointer items-center gap-3 rounded-[12px] px-3 text-left text-[14px] font-semibold text-[#DC264B] transition-colors hover:bg-[#FFF1F2] active:bg-[#FFE4E6]/80 focus:outline-none"
        >
          <Trash2 className="h-[16px] w-[16px]" strokeWidth={2.1} aria-hidden="true" />
          <span>Delete</span>
        </button>
      </div>
    </div>
  );
}
