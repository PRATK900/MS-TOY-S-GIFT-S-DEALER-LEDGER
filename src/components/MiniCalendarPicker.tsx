import { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatDisplayDate, getTodayISO, getYesterdayISO } from '../utils/ledgerMath';

interface MiniCalendarPickerProps {
  value: string; // YYYY-MM-DD
  onChange: (isoDate: string) => void;
  ariaLabel?: string;
  align?: 'left' | 'right';
}

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const POPOVER_WIDTH = 272;
const POPOVER_ESTIMATED_HEIGHT = 316;

function parseISODate(iso: string): { year: number; month: number; day: number } {
  const clean = iso.slice(0, 10);
  const parts = clean.split('-').map(Number);
  if (parts.length === 3 && !parts.some((n) => Number.isNaN(n))) {
    return { year: parts[0], month: parts[1] - 1, day: parts[2] };
  }
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth(), day: now.getDate() };
}

function toISODate(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

export function MiniCalendarPicker({
  value,
  onChange,
  ariaLabel = 'Select date',
  align = 'right',
}: MiniCalendarPickerProps) {
  const todayISO = getTodayISO();
  const yesterdayISO = getYesterdayISO();

  const [open, setOpen] = useState(false);
  const initialParsed = parseISODate(value || todayISO);
  const [viewYear, setViewYear] = useState(initialParsed.year);
  const [viewMonth, setViewMonth] = useState(initialParsed.month);
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 0, left: 0 });

  const triggerRef = useRef<HTMLButtonElement>(null);

  function openPopover() {
    const parsed = parseISODate(value || todayISO);
    setViewYear(parsed.year);
    setViewMonth(parsed.month);

    const rect = triggerRef.current?.getBoundingClientRect();
    if (rect) {
      const margin = 12;
      const preferredLeft =
        align === 'right' ? rect.right - POPOVER_WIDTH : rect.left;
      const clampedLeft = Math.max(
        margin,
        Math.min(preferredLeft, window.innerWidth - POPOVER_WIDTH - margin)
      );

      const spaceBelow = window.innerHeight - rect.bottom;
      const top =
        spaceBelow >= POPOVER_ESTIMATED_HEIGHT + 12
          ? rect.bottom + 8
          : Math.max(margin, rect.top - POPOVER_ESTIMATED_HEIGHT - 8);

      setCoords({ top, left: clampedLeft });
    }
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setOpen(false);
      }
    }
    function handleResize() {
      setOpen(false);
    }
    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('resize', handleResize);
    };
  }, [open]);

  const monthTitle = useMemo(() => {
    const dt = new Date(viewYear, viewMonth, 1);
    return dt.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  }, [viewYear, viewMonth]);

  const calendarCells = useMemo(() => {
    const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<{ key: string; day: number | null; iso: string | null }> = [];

    for (let i = 0; i < firstDayOfWeek; i += 1) {
      cells.push({ key: `blank-${i}`, day: null, iso: null });
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      const iso = toISODate(viewYear, viewMonth, day);
      cells.push({ key: iso, day, iso });
    }
    return cells;
  }, [viewYear, viewMonth]);

  function handlePrevMonth() {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function handleNextMonth() {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  function handlePickDate(iso: string) {
    onChange(iso);
    setOpen(false);
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => (open ? setOpen(false) : openPopover())}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`flex h-10 w-full items-center justify-between gap-2 rounded-full border px-3.5 text-[13px] font-semibold text-[#1A2433] transition-colors focus:outline-none ${
          open
            ? 'border-[#203451] bg-white'
            : 'border-[var(--app-border)] bg-[var(--app-subtle-surface)] hover:bg-white'
        }`}
      >
        <span className="tabular-nums truncate">{formatDisplayDate(value || todayISO)}</span>
        <Calendar className="h-3.5 w-3.5 shrink-0 text-[#64748B]" aria-hidden="true" />
      </button>

      {open && (
        <div
          className="ios-backdrop fixed inset-0 z-[70]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-label="Choose date"
            style={{ top: coords.top, left: coords.left, width: POPOVER_WIDTH }}
            className="animate-ios-popover fixed rounded-[20px] border border-[var(--app-border)] bg-[#FFFFFF] p-3.5 shadow-[0_20px_50px_-14px_rgba(32,52,81,0.28),0_2px_8px_rgba(32,52,81,0.06)]"
          >
            {/* Header: Month & Year + Prev/Next Circular Buttons */}
            <div className="flex items-center justify-between gap-2 pb-2.5">
              <button
                type="button"
                onClick={handlePrevMonth}
                aria-label="Previous month"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--app-border)] bg-[var(--app-subtle-surface)] text-[#203451] transition-transform hover:bg-white active:scale-95"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>

              <span className="font-display text-[13px] font-bold tracking-tight text-[#1A2433]">
                {monthTitle}
              </span>

              <button
                type="button"
                onClick={handleNextMonth}
                aria-label="Next month"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--app-border)] bg-[var(--app-subtle-surface)] text-[#203451] transition-transform hover:bg-white active:scale-95"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* 7-Column Weekday Headers */}
            <div className="grid grid-cols-7 gap-y-1 text-center">
              {WEEKDAYS.map((day, idx) => (
                <span
                  key={`${day}-${idx}`}
                  className="py-1 text-[10px] font-bold text-[#94A3B8]"
                >
                  {day}
                </span>
              ))}

              {/* Tappable Date Numbers */}
              {calendarCells.map((cell) => {
                if (!cell.day || !cell.iso) {
                  return <span key={cell.key} className="h-8 w-8" aria-hidden="true" />;
                }

                const isSelected = cell.iso === value;
                const isToday = cell.iso === todayISO;

                return (
                  <button
                    key={cell.key}
                    type="button"
                    onClick={() => handlePickDate(cell.iso!)}
                    aria-label={formatDisplayDate(cell.iso)}
                    aria-pressed={isSelected}
                    className={`tabular-nums mx-auto flex h-8 w-8 items-center justify-center rounded-full text-[12px] transition-all active:scale-90 ${
                      isSelected
                        ? 'bg-[#203451] font-bold text-white'
                        : isToday
                          ? 'ring-1 ring-[#203451]/40 bg-[var(--app-subtle-surface)] font-bold text-[#203451]'
                          : 'font-medium text-[#1A2433] hover:bg-[var(--app-subtle-surface)]'
                    }`}
                  >
                    {cell.day}
                  </button>
                );
              })}
            </div>

            {/* Quick Shortcut Footer: Today & Yesterday Pills */}
            <div className="mt-3 flex items-center gap-2 border-t border-[var(--app-border)] pt-2.5">
              <button
                type="button"
                onClick={() => handlePickDate(todayISO)}
                className={`min-h-[32px] flex-1 rounded-full px-3 text-[11px] font-bold transition-transform active:scale-95 ${
                  value === todayISO
                    ? 'bg-[#203451] text-white'
                    : 'border border-[var(--app-border)] bg-[var(--app-subtle-surface)] text-[#203451]'
                }`}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => handlePickDate(yesterdayISO)}
                className={`min-h-[32px] flex-1 rounded-full px-3 text-[11px] font-bold transition-transform active:scale-95 ${
                  value === yesterdayISO
                    ? 'bg-[#203451] text-white'
                    : 'border border-[var(--app-border)] bg-[var(--app-subtle-surface)] text-[#203451]'
                }`}
              >
                Yesterday
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
