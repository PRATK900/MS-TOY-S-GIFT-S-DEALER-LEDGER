import { type PointerEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { MoreHorizontal, Pencil, Trash2 } from 'lucide-react';

interface SwipeableRowProps {
  id: string;
  isOpen: boolean;
  onOpenChange: (openId: string | null) => void;
  onEdit: () => void;
  onDelete: () => void;
  onRowClick?: () => void;
  disabled?: boolean;
  className?: string;
  children: ReactNode;
}

const ACTION_WIDTH = 124;

export function SwipeableRow({
  id,
  isOpen,
  onOpenChange,
  onEdit,
  onDelete,
  onRowClick,
  disabled = false,
  className = '',
  children,
}: SwipeableRowProps) {
  const [dragOffset, setDragOffset] = useState<number | null>(null);
  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const initialBaseRef = useRef(0);
  const isHorizontalRef = useRef<boolean | null>(null);
  const draggedEnoughRef = useRef(false);
  const pointerDownRef = useRef(false);

  // Sync smoothly when closed externally
  useEffect(() => {
    if (!isOpen && !pointerDownRef.current) {
      setDragOffset(null);
    }
  }, [isOpen]);

  const currentX = dragOffset !== null ? dragOffset : isOpen ? -ACTION_WIDTH : 0;

  function handlePointerDown(e: PointerEvent<HTMLDivElement>) {
    if (disabled) return;
    // Ignore drags starting directly on the reveal toggle button
    if ((e.target as HTMLElement).closest('[data-swipe-ignore="true"]')) return;

    pointerDownRef.current = true;
    startXRef.current = e.clientX;
    startYRef.current = e.clientY;
    initialBaseRef.current = isOpen ? -ACTION_WIDTH : 0;
    isHorizontalRef.current = null;
    draggedEnoughRef.current = false;
  }

  function handlePointerMove(e: PointerEvent<HTMLDivElement>) {
    if (!pointerDownRef.current || disabled) return;
    const dx = e.clientX - startXRef.current;
    const dy = e.clientY - startYRef.current;

    if (isHorizontalRef.current === null) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dx) > Math.abs(dy) * 1.15) {
        isHorizontalRef.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
      } else {
        isHorizontalRef.current = false;
        pointerDownRef.current = false;
        return;
      }
    }

    if (isHorizontalRef.current) {
      draggedEnoughRef.current = true;
      const raw = initialBaseRef.current + dx;
      const clamped = Math.max(-ACTION_WIDTH - 14, Math.min(8, raw));
      setDragOffset(clamped);
    }
  }

  function handlePointerEnd() {
    if (!pointerDownRef.current) return;
    pointerDownRef.current = false;

    if (isHorizontalRef.current && dragOffset !== null) {
      if (dragOffset < -ACTION_WIDTH * 0.38) {
        onOpenChange(id);
      } else {
        onOpenChange(null);
      }
    }
    isHorizontalRef.current = null;
    setDragOffset(null);
  }

  function handleForegroundClick() {
    if (draggedEnoughRef.current) {
      draggedEnoughRef.current = false;
      return;
    }
    if (isOpen) {
      onOpenChange(null);
      return;
    }
    onRowClick?.();
  }

  if (disabled) {
    return <div className={className}>{children}</div>;
  }

  return (
    <div className={`relative overflow-hidden rounded-2xl ${className}`}>
      {/* Revealed Rounded Edit & Delete Action Pills Underneath */}
      <div
        aria-hidden={!isOpen}
        className="absolute inset-y-0 right-0 flex items-center gap-1.5 pr-1"
      >
        <button
          type="button"
          tabIndex={isOpen ? 0 : -1}
          onClick={() => {
            onOpenChange(null);
            onEdit();
          }}
          className="flex h-[38px] min-w-[54px] items-center justify-center gap-1 rounded-full bg-[#203451] px-2.5 text-[11px] font-bold text-white shadow-xs transition-transform active:scale-[0.96]"
        >
          <Pencil className="h-3 w-3" aria-hidden="true" />
          <span>Edit</span>
        </button>

        <button
          type="button"
          tabIndex={isOpen ? 0 : -1}
          onClick={() => {
            onOpenChange(null);
            onDelete();
          }}
          className="flex h-[38px] min-w-[58px] items-center justify-center gap-1 rounded-full bg-[#E11D48] px-2.5 text-[11px] font-bold text-white shadow-xs transition-transform active:scale-[0.96]"
        >
          <Trash2 className="h-3 w-3" aria-hidden="true" />
          <span>Del</span>
        </button>
      </div>

      {/* Swipeable Foreground Row Surface */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onClick={handleForegroundClick}
        style={{
          transform: `translate3d(${currentX}px, 0, 0)`,
          transition:
            dragOffset !== null
              ? 'none'
              : 'transform 260ms cubic-bezier(0.32, 0.72, 0, 1)',
        }}
        className="group relative flex w-full cursor-pointer items-center bg-[#FFFFFF] touch-pan-y select-none will-change-transform"
      >
        <div className="min-w-0 flex-1">{children}</div>

        {/* Subtle mouse-friendly click toggle to reveal Edit/Delete */}
        <button
          type="button"
          data-swipe-ignore="true"
          onClick={(e) => {
            e.stopPropagation();
            onOpenChange(isOpen ? null : id);
          }}
          aria-label={isOpen ? 'Close actions' : 'Show edit and delete actions'}
          className="ml-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#CBD5E1] transition-colors hover:bg-[#F1F5F9] hover:text-[#475569] active:scale-[0.96]"
        >
          <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
