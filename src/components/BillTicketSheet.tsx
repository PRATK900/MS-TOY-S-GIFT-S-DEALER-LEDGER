import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Check, Share2, X } from 'lucide-react';
import type { BillEntry, ComputedLedgerRow, Dealer } from '../types/ledger';
import {
  formatDisplayDate,
  formatINR,
  roundCurrency,
} from '../utils/ledgerMath';

export interface BillTicketData {
  dealer: Dealer;
  bill: BillEntry;
  row: ComputedLedgerRow;
}

interface BillTicketSheetProps {
  data: BillTicketData;
  onClose: () => void;
  onShareFeedback?: (message: string) => void;
}

interface TicketLineItem {
  name: string;
  qty: number;
  rate: number;
  amount: number;
}

type BillStatusKind = 'unpaid' | 'part-paid' | 'paid';

function getBillStatus(bill: BillEntry, row: ComputedLedgerRow): {
  kind: BillStatusKind;
  label: string;
  paidAmount: number;
  unpaidAmount: number;
} {
  const unpaid = Math.max(0, Math.min(bill.amount, row.unpaidAmount ?? bill.amount));
  const paid = roundCurrency(Math.max(0, bill.amount - unpaid));
  if (row.isFullyPaid || unpaid <= 0.005) {
    return { kind: 'paid', label: 'Paid', paidAmount: bill.amount, unpaidAmount: 0 };
  }
  if (paid > 0.005) {
    return { kind: 'part-paid', label: 'Part paid', paidAmount: paid, unpaidAmount: unpaid };
  }
  return { kind: 'unpaid', label: 'Unpaid', paidAmount: 0, unpaidAmount: bill.amount };
}

function capitalizeFirst(str: string): string {
  const trimmed = str.trim();
  if (!trimmed) return trimmed;
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

function parseBillLineItems(bill: BillEntry): TicketLineItem[] {
  const raw = (bill.notes || '').trim();
  if (!raw) {
    return [
      {
        name: 'Wholesale Toys & Gifts Supply',
        qty: 1,
        rate: bill.amount,
        amount: bill.amount,
      },
    ];
  }

  // Check if notes contains explicit "qty x rate" or "qty × rate" segments
  const segments = raw
    .split(/\n|;/)
    .map((s) => s.trim())
    .filter(Boolean);

  const parsedExplicit: TicketLineItem[] = [];
  for (const seg of segments) {
    const match = seg.match(
      /^(.*?)\b(\d+(?:\.\d+)?)\s*[x×*]\s*₹?\s*(\d[\d,]*(?:\.\d+)?)\b(.*)$/i
    );
    if (match) {
      const prefix = match[1].replace(/[-–:·]+$/, '').trim();
      const qty = Number(match[2]);
      const rate = Number(match[3].replace(/,/g, ''));
      const suffix = match[4].replace(/^[-–:·]+/, '').trim();
      const name = capitalizeFirst([prefix, suffix].filter(Boolean).join(' ') || 'Toy Stock Item');
      if (Number.isFinite(qty) && qty > 0 && Number.isFinite(rate) && rate > 0) {
        parsedExplicit.push({
          name,
          qty,
          rate,
          amount: roundCurrency(qty * rate),
        });
      }
    }
  }

  if (parsedExplicit.length > 0) {
    const sum = roundCurrency(parsedExplicit.reduce((acc, it) => acc + it.amount, 0));
    const diff = roundCurrency(bill.amount - sum);
    if (Math.abs(diff) > 0.01) {
      if (diff > 0) {
        parsedExplicit.push({
          name: 'Other Items & Packing',
          qty: 1,
          rate: diff,
          amount: diff,
        });
      } else {
        // Reconcile last item to match exact bill total
        const last = parsedExplicit[parsedExplicit.length - 1];
        const adjustedAmount = Math.max(0, roundCurrency(last.amount + diff));
        parsedExplicit[parsedExplicit.length - 1] = {
          ...last,
          amount: adjustedAmount,
          rate: last.qty > 0 ? roundCurrency(adjustedAmount / last.qty) : adjustedAmount,
        };
      }
    }
    return parsedExplicit;
  }

  // Check for leading quantity like "12 cartons kids cycles & learning kits"
  const leadingQtyMatch = raw.match(/^(\d+)\s+(.+)$/);
  if (leadingQtyMatch) {
    const qty = Number(leadingQtyMatch[1]);
    const rest = leadingQtyMatch[2].trim();
    if (Number.isFinite(qty) && qty >= 2 && qty <= 5000 && rest.length >= 3) {
      return [
        {
          name: capitalizeFirst(rest),
          qty,
          rate: roundCurrency(bill.amount / qty),
          amount: bill.amount,
        },
      ];
    }
  }

  return [
    {
      name: capitalizeFirst(raw),
      qty: 1,
      rate: bill.amount,
      amount: bill.amount,
    },
  ];
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawNotchedTicketPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  notchY: number,
  notchR: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, notchY - notchR);
  ctx.arc(x + w, notchY, notchR, -Math.PI / 2, Math.PI / 2, true);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, notchY + notchR);
  ctx.arc(x, notchY, notchR, Math.PI / 2, -Math.PI / 2, true);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 2);
}

async function renderTicketPngBlob(params: {
  dealer: Dealer;
  bill: BillEntry;
  items: TicketLineItem[];
  status: ReturnType<typeof getBillStatus>;
}): Promise<Blob> {
  const { dealer, bill, items, status } = params;
  const scale = 2;
  const padX = 28;
  const padY = 28;
  const cardW = 360;
  const innerPad = 22;

  // Measure dynamic height
  const headerH = 92;
  const itemRowH = 54;
  const itemsBlockH = items.length * itemRowH + 16;
  const notchBandH = 26;
  const footerH = status.kind === 'part-paid' ? 92 : 68;
  const cardH = headerH + itemsBlockH + notchBandH + footerH;

  const canvasW = cardW + padX * 2;
  const canvasH = cardH + padY * 2;

  const canvas = document.createElement('canvas');
  canvas.width = canvasW * scale;
  canvas.height = canvasH * scale;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  ctx.scale(scale, scale);

  // Soft pastel backdrop matching Cloud Blue theme
  const bgGrad = ctx.createLinearGradient(0, 0, canvasW, canvasH);
  bgGrad.addColorStop(0, '#EEF4FF');
  bgGrad.addColorStop(0.5, '#F5F7FA');
  bgGrad.addColorStop(1, '#ECFDF5');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, canvasW, canvasH);

  const notchY = padY + headerH + itemsBlockH + notchBandH / 2;

  // Ticket drop shadow + white notched card
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.14)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 10;
  drawNotchedTicketPath(ctx, padX, padY, cardW, cardH, 22, notchY, 11);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  // Subtle card outline
  drawNotchedTicketPath(ctx, padX, padY, cardW, cardH, 22, notchY, 11);
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.06)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Top Header: MS logo box + "MS Toys" + monospace invoice number + status pill
  const topY = padY + 20;
  const leftX = padX + innerPad;
  const rightX = padX + cardW - innerPad;

  // Small MS logo box (deep navy-to-indigo mini square with crisp MS)
  drawRoundedRect(ctx, leftX, topY, 38, 38, 11);
  const logoGrad = ctx.createLinearGradient(leftX, topY, leftX + 38, topY + 38);
  logoGrad.addColorStop(0, '#14214F');
  logoGrad.addColorStop(1, '#2A3A9A');
  ctx.fillStyle = logoGrad;
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 14px "Plus Jakarta Sans", -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MS', leftX + 19, topY + 20);

  // "MS Toys" title + monospace invoice number
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#0F172A';
  ctx.font = '800 15px "Plus Jakarta Sans", -apple-system, sans-serif';
  ctx.fillText('MS Toys', leftX + 48, topY + 2);

  const invoiceCode = bill.invoiceNumber ? `#${bill.invoiceNumber}` : `#INV-${bill.id.slice(-4).toUpperCase()}`;
  ctx.fillStyle = '#64748B';
  ctx.font = '600 11.5px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(invoiceCode, leftX + 48, topY + 22);

  // Status pill on top-right
  const pillColors =
    status.kind === 'paid'
      ? { bg: '#D1FAE5', text: '#047857' }
      : status.kind === 'part-paid'
        ? { bg: '#FEF3C7', text: '#B45309' }
        : { bg: '#FEE2E2', text: '#DC2626' };

  ctx.font = '700 11px "DM Sans", -apple-system, sans-serif';
  const pillTextW = ctx.measureText(status.label).width;
  const pillW = pillTextW + 20;
  const pillH = 24;
  drawRoundedRect(ctx, rightX - pillW, topY + 6, pillW, pillH, 999);
  ctx.fillStyle = pillColors.bg;
  ctx.fill();
  ctx.fillStyle = pillColors.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(status.label, rightX - pillW / 2, topY + 6 + pillH / 2 + 0.5);

  // Dealer & Date sub-header
  const metaY = topY + 50;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#475569';
  ctx.font = '600 12px "DM Sans", -apple-system, sans-serif';
  ctx.fillText(dealer.name, leftX, metaY);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#64748B';
  ctx.font = '500 11.5px "DM Sans", -apple-system, sans-serif';
  ctx.fillText(formatDisplayDate(bill.date), rightX, metaY);

  // Thin divider under header
  ctx.beginPath();
  ctx.moveTo(leftX, padY + headerH - 4);
  ctx.lineTo(rightX, padY + headerH - 4);
  ctx.strokeStyle = '#F1F5F9';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Item rows
  let currY = padY + headerH + 10;
  for (const item of items) {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#0F172A';
    ctx.font = '600 13px "DM Sans", -apple-system, sans-serif';
    const wrapped = wrapCanvasText(ctx, item.name, cardW - innerPad * 2 - 96);
    ctx.fillText(wrapped[0] || item.name, leftX, currY);

    ctx.fillStyle = '#64748B';
    ctx.font = '500 11.5px "DM Sans", -apple-system, sans-serif';
    ctx.fillText(`${item.qty} × ${formatINR(item.rate)}`, leftX, currY + 20);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 14px "Plus Jakarta Sans", -apple-system, sans-serif';
    ctx.fillText(formatINR(item.amount), rightX, currY + 4);

    currY += itemRowH;
  }

  // Dashed perforation line between notches
  ctx.save();
  ctx.beginPath();
  ctx.setLineDash([5, 5]);
  ctx.moveTo(padX + 18, notchY);
  ctx.lineTo(padX + cardW - 18, notchY);
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();

  // Total section at bottom
  const totalY = notchY + 20;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 15px "Plus Jakarta Sans", -apple-system, sans-serif';
  ctx.fillText('Total', leftX, totalY + 12);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#0F172A';
  ctx.font = '800 22px "Plus Jakarta Sans", -apple-system, sans-serif';
  ctx.fillText(formatINR(bill.amount), rightX, totalY + 12);

  if (status.kind === 'part-paid') {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#059669';
    ctx.font = '600 11.5px "DM Sans", -apple-system, sans-serif';
    ctx.fillText(`Paid ${formatINR(status.paidAmount)}`, leftX, totalY + 38);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#DC2626';
    ctx.font = '600 11.5px "DM Sans", -apple-system, sans-serif';
    ctx.fillText(`Pending ${formatINR(status.unpaidAmount)}`, rightX, totalY + 38);
  }

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Could not generate invoice image'));
    }, 'image/png');
  });
}

function buildWhatsAppInvoiceUrl(
  dealer: Dealer,
  bill: BillEntry,
  status: ReturnType<typeof getBillStatus>
): string {
  const inv = bill.invoiceNumber ? `#${bill.invoiceNumber}` : 'Purchase Bill';
  const lines = [
    `*MS Toys — Invoice ${inv}*`,
    `Dealer: ${dealer.name}`,
    `Date: ${formatDisplayDate(bill.date)}`,
    `Amount: ${formatINR(bill.amount)} (${status.label})`,
  ];
  if (bill.notes) lines.push(`Items: ${bill.notes}`);
  const text = lines.join('\n');

  const digits = dealer.phone.replace(/\D/g, '');
  const normalizedPhone =
    digits.length === 10 ? `91${digits}` : digits.length >= 11 ? digits : '';
  return normalizedPhone
    ? `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(text)}`
    : `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export async function shareBillTicketImage({
  dealer,
  bill,
  row,
}: BillTicketData): Promise<{ ok: boolean; message: string }> {
  const items = parseBillLineItems(bill);
  const status = getBillStatus(bill, row);
  const invoiceCode = bill.invoiceNumber
    ? `#${bill.invoiceNumber}`
    : `#INV-${bill.id.slice(-4).toUpperCase()}`;

  try {
    const blob = await renderTicketPngBlob({ dealer, bill, items, status });
    const safeInv = (bill.invoiceNumber || bill.id.slice(-6)).replace(/[^a-zA-Z0-9_-]/g, '');
    const filename = `MS_Toys_Invoice_${safeInv}.png`;

    // Save the ticket as a PNG picture on the device
    const objectUrl = URL.createObjectURL(blob);
    const downloadLink = document.createElement('a');
    downloadLink.href = objectUrl;
    downloadLink.download = filename;
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);

    // Try native share sheet with the PNG image file
    let nativeShared = false;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        const imageFile = new File([blob], filename, { type: 'image/png' });
        const sharePayload: ShareData = {
          title: `MS Toys Invoice ${invoiceCode}`,
          text: `MS Toys Invoice ${invoiceCode} — ${dealer.name} (${formatINR(bill.amount)})`,
          files: [imageFile],
        };
        if (!navigator.canShare || navigator.canShare({ files: [imageFile] })) {
          await navigator.share(sharePayload);
          nativeShared = true;
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          nativeShared = true;
        }
      }
    }

    // Open WhatsApp share link via anchor element when native file share is unavailable
    if (!nativeShared) {
      const waUrl = buildWhatsAppInvoiceUrl(dealer, bill, status);
      const waLink = document.createElement('a');
      waLink.href = waUrl;
      waLink.target = '_blank';
      waLink.rel = 'noopener noreferrer';
      document.body.appendChild(waLink);
      waLink.click();
      document.body.removeChild(waLink);
    }

    return { ok: true, message: 'Invoice ticket saved as image' };
  } catch {
    return { ok: false, message: 'Could not generate invoice image' };
  }
}

export function BillTicketSheet({
  data,
  onClose,
  onShareFeedback,
}: BillTicketSheetProps) {
  const { dealer, bill, row } = data;
  const [sharing, setSharing] = useState(false);
  const [sharedDone, setSharedDone] = useState(false);

  const items = useMemo(() => parseBillLineItems(bill), [bill]);
  const status = useMemo(() => getBillStatus(bill, row), [bill, row]);
  const invoiceCode = bill.invoiceNumber
    ? `#${bill.invoiceNumber}`
    : `#INV-${bill.id.slice(-4).toUpperCase()}`;

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  async function handleShareAsImage() {
    if (sharing) return;
    setSharing(true);
    try {
      const result = await shareBillTicketImage({ dealer, bill, row });
      if (result.ok) {
        setSharedDone(true);
        window.setTimeout(() => setSharedDone(false), 2000);
      }
      onShareFeedback?.(result.message);
    } finally {
      setSharing(false);
    }
  }

  const statusPillClass =
    status.kind === 'paid'
      ? 'bg-[#D1FAE5] text-[#047857]'
      : status.kind === 'part-paid'
        ? 'bg-[#FEF3C7] text-[#B45309]'
        : 'bg-[#FEE2E2] text-[#DC2626]';

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={`Invoice ${invoiceCode}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="no-print fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-[#0F172A]/50 p-4 backdrop-blur-[3px]"
    >
      <motion.div
        initial={{ opacity: 0, y: 22, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.97 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        className="my-auto w-full max-w-[368px]"
      >
        {/* Top bar above ticket */}
        <div className="mb-3 flex items-center justify-between px-1">
          <span className="font-display text-[14px] font-bold text-white/95">
            Bill Detail
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bill detail"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-white/18 text-white backdrop-blur-md transition-colors hover:bg-white/28 active:scale-95 focus:outline-none"
          >
            <X className="h-[18px] w-[18px]" strokeWidth={2.2} aria-hidden="true" />
          </button>
        </div>

        {/* White Notched Invoice Ticket */}
        <div className="drop-shadow-[0_24px_48px_rgba(15,23,42,0.28)]">
          {/* Upper Ticket Body (Header + Items) */}
          <div className="rounded-t-[22px] bg-[#FFFFFF] px-5 pt-5 pb-3">
            {/* Brand + Invoice Number + Status Pill */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-gradient-to-br from-[#14214F] to-[#2A3A9A] font-display text-[14px] font-extrabold tracking-[-0.02em] text-white shadow-xs">
                  MS
                </span>
                <div className="min-w-0">
                  <p className="font-display truncate text-[15.5px] font-extrabold leading-tight tracking-[-0.015em] text-[#0F172A]">
                    MS Toys
                  </p>
                  <p className="mt-0.5 truncate font-mono text-[11.5px] font-medium text-[#64748B]">
                    {invoiceCode}
                  </p>
                </div>
              </div>

              <span
                className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-[11px] font-bold leading-none whitespace-nowrap ${statusPillClass}`}
              >
                {status.label}
              </span>
            </div>

            {/* Dealer & Date Row */}
            <div className="mt-4 flex items-center justify-between gap-2 border-b border-[#F1F5F9] pb-3 text-[12px]">
              <span className="truncate font-semibold text-[#334155]">{dealer.name}</span>
              <span className="shrink-0 font-medium text-[#64748B]">
                {formatDisplayDate(bill.date)}
              </span>
            </div>

            {/* Item Rows */}
            <div className="mt-3 max-h-[34dvh] space-y-3 overflow-y-auto no-scrollbar pr-0.5">
              {items.map((item, idx) => (
                <div
                  key={`${item.name}-${idx}`}
                  className="flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-[13.5px] font-semibold leading-snug text-[#0F172A]">
                      {item.name}
                    </p>
                    <p className="tabular-nums mt-0.5 text-[11.5px] font-medium text-[#64748B]">
                      {item.qty} × {formatINR(item.rate)}
                    </p>
                  </div>
                  <p className="tabular-nums font-display shrink-0 text-[14px] font-bold text-[#0F172A]">
                    {formatINR(item.amount)}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Perforated Divider with True Transparent Half-Circle Notches on Both Sides */}
          <div className="ticket-notch-band relative flex h-[24px] w-full items-center px-[18px]">
            <div className="w-full border-t-[1.5px] border-dashed border-[#CBD5E1]" />
          </div>

          {/* Lower Ticket Body (Total) */}
          <div className="rounded-b-[22px] bg-[#FFFFFF] px-5 pt-2.5 pb-5">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-display text-[15px] font-bold text-[#0F172A]">Total</span>
              <span className="font-display tabular-nums text-[23px] font-extrabold leading-none tracking-[-0.02em] text-[#0F172A]">
                {formatINR(bill.amount)}
              </span>
            </div>

            {status.kind === 'part-paid' && (
              <div className="mt-2.5 flex items-center justify-between gap-2 text-[11.5px] font-semibold">
                <span className="tabular-nums text-[#059669]">
                  Paid {formatINR(status.paidAmount)}
                </span>
                <span className="tabular-nums text-[#DC2626]">
                  Pending {formatINR(status.unpaidAmount)}
                </span>
              </div>
            )}

            {bill.dueDate && status.kind !== 'paid' && (
              <p className="mt-2 text-[11.5px] font-medium text-[#64748B]">
                Due by {formatDisplayDate(bill.dueDate)}
              </p>
            )}
          </div>
        </div>

        {/* Share as image CTA */}
        <button
          type="button"
          onClick={() => void handleShareAsImage()}
          disabled={sharing}
          className="mt-3.5 flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-white px-5 font-display text-[14px] font-bold text-[#132238] shadow-[0_14px_28px_-8px_rgba(15,23,42,0.32)] ring-1 ring-white/90 transition-all duration-150 hover:bg-[#F8FAFC] active:scale-[0.97] disabled:opacity-65 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
        >
          {sharedDone ? (
            <Check className="h-[17px] w-[17px] text-[#059669]" strokeWidth={2.5} aria-hidden="true" />
          ) : (
            <Share2 className="h-[17px] w-[17px] text-[var(--theme-accent)]" strokeWidth={2.2} aria-hidden="true" />
          )}
          <span>
            {sharing
              ? 'Preparing image...'
              : sharedDone
                ? 'Saved & Ready to Share'
                : 'Share as image'}
          </span>
        </button>
      </motion.div>
    </motion.div>
  );
}
