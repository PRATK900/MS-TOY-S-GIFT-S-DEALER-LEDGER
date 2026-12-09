import { useEffect, useRef } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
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

  const secondaryNote = footerNote?.trim() || '';

  const rowContent = (
    <div className="flex w-full items-center gap-3.5">
      {/* Left Circular Badge matching reference card */}
      <span
        className={`ios-circle-shadow flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-white transition-transform duration-200 ease-out group-hover:scale-106 ${
          isPayment
            ? 'bg-[#DCF7EA] text-[#047857]'
            : isOpening
              ? 'bg-[var(--theme-accent-soft)] text-[var(--theme-accent-ink)]'
              : 'bg-[#FFE4E9] text-[#C81E42]'
        }`}
      >
        {isPayment ? (
          <ArrowDownLeft className="h-[19px] w-[19px]" strokeWidth={2.2} aria-hidden="true" />
        ) : isOpening ? (
          <Landmark className="h-[18px] w-[18px]" strokeWidth={2.1} aria-hidden="true" />
        ) : (
          <ArrowUpRight className="h-[19px] w-[19px]" strokeWidth={2.2} aria-hidden="true" />
        )}
      </span>

      {/* Title & Single-Line Metadata */}
      <div className="min-w-0 flex-1 text-left">
        <p className="truncate font-display text-[15px] font-bold leading-snug text-[#132238]">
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
              <span aria-hidden="true" className="shrink-0 text-[#B4C1D1]">
                ·
              </span>
              <span
                className={`shrink-0 ${
                  subtitleMetaTone === 'danger'
                    ? 'font-semibold text-[#DC264B]'
                    : 'text-[#60728B]'
                }`}
              >
                {subtitleMeta}
              </span>
            </>
          )}
          {secondaryNote && (
            <>
              <span aria-hidden="true" className="shrink-0 text-[#B4C1D1]">
                ·
              </span>
              <span className="truncate text-[#60728B]">{secondaryNote}</span>
            </>
          )}
        </p>
      </div>

      {/* Right-Aligned Amount, Status & Disclosure Chevron */}
      <div className="flex shrink-0 items-center gap-1.5 pl-1 text-right">
        <div>
          <p
            className={`tabular-nums font-display text-[15px] font-bold leading-tight ${
              isPayment ? 'text-[#059669]' : isOpening ? 'text-[#132238]' : 'text-[#DC264B]'
            }`}
          >
            {amountText}
          </p>
          <p className="tabular-nums mt-0.5 text-[11px] font-medium leading-tight text-[#8797AC]">
            {amountStatusLabel}
          </p>
        </div>
        {interactive && (
          <ChevronRight
            className="h-4 w-4 shrink-0 text-[#B4C1D1] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[#60728B]"
            aria-hidden="true"
          />
        )}
      </div>
    </div>
  );

  if (!interactive) {
    return (
      <div className="tx-ledger-card flex w-full items-center rounded-[22px] p-4">
        {rowContent}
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
      className={`group ticket-touch-card tx-ledger-card tx-ledger-card-interactive flex w-full cursor-pointer items-center rounded-[22px] p-4 select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)] focus-visible:ring-offset-2 active:scale-[0.975] ${
        isMenuActive ? 'scale-[0.985] bg-[var(--app-ivory-hover)]' : ''
      }`}
    >
      {rowContent}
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
