import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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
const POPOVER_ESTIMATED_HEIGHT = 336;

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

      const spaceBelow = window.innerHeight - rect.bottom - margin;
      const spaceAbove = rect.top - margin;
      const maxTop = Math.max(margin, window.innerHeight - POPOVER_ESTIMATED_HEIGHT - margin);

      let preferredTop: number;
      if (spaceBelow >= POPOVER_ESTIMATED_HEIGHT + 8) {
        preferredTop = rect.bottom + 8;
      } else if (spaceAbove >= POPOVER_ESTIMATED_HEIGHT + 8) {
        preferredTop = rect.top - POPOVER_ESTIMATED_HEIGHT - 8;
      } else {
        preferredTop = (window.innerHeight - POPOVER_ESTIMATED_HEIGHT) / 2;
      }

      const top = Math.max(margin, Math.min(preferredTop, maxTop));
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
        className={`flex h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-full px-3.5 text-[13px] font-semibold text-[#0F172A] transition-colors focus:outline-none ${
          open ? 'bg-[#F1F5F9]' : 'bg-[#F8FAFC] hover:bg-[#F1F5F9]'
        }`}
      >
        <span className="tabular-nums truncate">{formatDisplayDate(value || todayISO)}</span>
        <Calendar className="h-3.5 w-3.5 shrink-0 text-[#64748B]" aria-hidden="true" />
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="ios-backdrop fixed inset-0 z-[90]"
            onClick={(e) => {
              if (e.target === e.currentTarget) setOpen(false);
            }}
          >
            <div
              role="dialog"
              aria-label="Choose date"
              style={{ top: coords.top, left: coords.left, width: POPOVER_WIDTH }}
              className="animate-ios-popover fixed max-h-[calc(100dvh-24px)] overflow-y-auto rounded-[22px] bg-[#FFFFFF] p-4 shadow-[0_22px_54px_-16px_rgba(15,23,42,0.22),0_4px_12px_rgba(15,23,42,0.06)]"
            >
            {/* Header: Month & Year + Prev/Next Circular Buttons */}
            <div className="flex items-center justify-between gap-2 pb-2.5">
              <button
                type="button"
                onClick={handlePrevMonth}
                aria-label="Previous month"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#F8FAFC] text-[#0F172A] transition-transform hover:bg-[#F1F5F9] active:scale-95"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>

              <span className="font-display text-[13.5px] font-bold tracking-tight text-[#0F172A]">
                {monthTitle}
              </span>

              <button
                type="button"
                onClick={handleNextMonth}
                aria-label="Next month"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#F8FAFC] text-[#0F172A] transition-transform hover:bg-[#F1F5F9] active:scale-95"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* 7-Column Weekday Headers */}
            <div className="grid grid-cols-7 gap-y-1 text-center">
              {WEEKDAYS.map((day, idx) => (
                <span
                  key={`${day}-${idx}`}
                  className="py-1 text-[10.5px] font-semibold text-[#64748B]"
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
                    className={`tabular-nums mx-auto flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[12px] transition-all active:scale-90 ${
                      isSelected
                        ? 'bg-[#1D4ED8] font-bold text-white shadow-xs'
                        : isToday
                          ? 'bg-[#EFF6FF] font-bold text-[#1D4ED8]'
                          : 'font-medium text-[#0F172A] hover:bg-[#F1F5F9]'
                    }`}
                  >
                    {cell.day}
                  </button>
                );
              })}
            </div>

            {/* Quick Shortcut Footer: Today & Yesterday Pills */}
            <div className="mt-3 flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => handlePickDate(todayISO)}
                className={`min-h-[34px] flex-1 cursor-pointer rounded-full px-3 text-[11.5px] font-semibold transition-transform active:scale-95 ${
                  value === todayISO
                    ? 'bg-[#1D4ED8] text-white'
                    : 'bg-[#F1F5F9] text-[#1E293B] hover:bg-[#E2E8F0]'
                }`}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => handlePickDate(yesterdayISO)}
                className={`min-h-[34px] flex-1 cursor-pointer rounded-full px-3 text-[11.5px] font-semibold transition-transform active:scale-95 ${
                  value === yesterdayISO
                    ? 'bg-[#1D4ED8] text-white'
                    : 'bg-[#F1F5F9] text-[#1E293B] hover:bg-[#E2E8F0]'
                }`}
              >
                Yesterday
              </button>
            </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
