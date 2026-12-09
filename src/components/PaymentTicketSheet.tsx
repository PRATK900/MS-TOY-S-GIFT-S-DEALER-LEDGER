import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Check, Share2, X } from 'lucide-react';
import type { ComputedLedgerRow, Dealer, PaymentEntry } from '../types/ledger';
import {
  buildPaymentReceiptText,
  buildWhatsAppReceiptUrl,
  formatDisplayDate,
  formatINR,
  formatPaymentModeLabel,
} from '../utils/ledgerMath';

export interface PaymentTicketData {
  dealer: Dealer;
  payment: PaymentEntry;
  row: ComputedLedgerRow;
}

interface PaymentTicketSheetProps {
  data: PaymentTicketData;
  onClose: () => void;
  onShareFeedback?: (message: string) => void;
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

async function renderPaymentTicketPngBlob(params: {
  dealer: Dealer;
  payment: PaymentEntry;
  row: ComputedLedgerRow;
  receiptCode: string;
}): Promise<Blob> {
  const { dealer, payment, row, receiptCode } = params;
  const scale = 2;
  const padX = 28;
  const padY = 28;
  const cardW = 360;
  const innerPad = 22;

  const hasDetail = Boolean(payment.reference || payment.notes);
  const headerH = 92;
  const detailBlockH = hasDetail ? 112 : 76;
  const notchBandH = 26;
  const footerH = 82;
  const cardH = headerH + detailBlockH + notchBandH + footerH;

  const canvasW = cardW + padX * 2;
  const canvasH = cardH + padY * 2;

  const canvas = document.createElement('canvas');
  canvas.width = canvasW * scale;
  canvas.height = canvasH * scale;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  ctx.scale(scale, scale);

  const bgGrad = ctx.createLinearGradient(0, 0, canvasW, canvasH);
  bgGrad.addColorStop(0, '#ECFDF5');
  bgGrad.addColorStop(0.5, '#F5F7FA');
  bgGrad.addColorStop(1, '#EEF4FF');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, canvasW, canvasH);

  const notchY = padY + headerH + detailBlockH + notchBandH / 2;

  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.14)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 10;
  drawNotchedTicketPath(ctx, padX, padY, cardW, cardH, 22, notchY, 11);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  drawNotchedTicketPath(ctx, padX, padY, cardW, cardH, 22, notchY, 11);
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.06)';
  ctx.lineWidth = 1;
  ctx.stroke();

  const topY = padY + 20;
  const leftX = padX + innerPad;
  const rightX = padX + cardW - innerPad;

  // Brand monogram
  drawRoundedRect(ctx, leftX, topY, 38, 38, 11);
  const logoGrad = ctx.createLinearGradient(leftX, topY, leftX + 38, topY + 38);
  logoGrad.addColorStop(0, '#059669');
  logoGrad.addColorStop(1, '#0D9488');
  ctx.fillStyle = logoGrad;
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 14px "Plus Jakarta Sans", -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MS', leftX + 19, topY + 20);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#0F172A';
  ctx.font = '800 15px "Plus Jakarta Sans", -apple-system, sans-serif';
  ctx.fillText('MS Toys', leftX + 48, topY + 2);

  ctx.fillStyle = '#64748B';
  ctx.font = '600 11.5px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(receiptCode, leftX + 48, topY + 22);

  // Paid Pill
  ctx.font = '700 11px "DM Sans", -apple-system, sans-serif';
  const pillLabel = 'Paid';
  const pillW = ctx.measureText(pillLabel).width + 22;
  const pillH = 24;
  drawRoundedRect(ctx, rightX - pillW, topY + 6, pillW, pillH, 999);
  ctx.fillStyle = '#D1FAE5';
  ctx.fill();
  ctx.fillStyle = '#047857';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(pillLabel, rightX - pillW / 2, topY + 6 + pillH / 2 + 0.5);

  const metaY = topY + 50;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#475569';
  ctx.font = '600 12px "DM Sans", -apple-system, sans-serif';
  ctx.fillText(dealer.name, leftX, metaY);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#64748B';
  ctx.font = '500 11.5px "DM Sans", -apple-system, sans-serif';
  ctx.fillText(formatDisplayDate(payment.date), rightX, metaY);

  ctx.beginPath();
  ctx.moveTo(leftX, padY + headerH - 4);
  ctx.lineTo(rightX, padY + headerH - 4);
  ctx.strokeStyle = '#F1F5F9';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Payment details
  let currY = padY + headerH + 12;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#0F172A';
  ctx.font = '600 13.5px "DM Sans", -apple-system, sans-serif';
  ctx.fillText(`Payment · ${formatPaymentModeLabel(payment.paymentMode)}`, leftX, currY);

  ctx.fillStyle = '#64748B';
  ctx.font = '500 11.5px "DM Sans", -apple-system, sans-serif';
  ctx.fillText('Credited to dealer ledger', leftX, currY + 20);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#059669';
  ctx.font = '700 14px "Plus Jakarta Sans", -apple-system, sans-serif';
  ctx.fillText(`-${formatINR(payment.amount)}`, rightX, currY + 4);

  if (hasDetail) {
    currY += 46;
    const noteStr = [payment.reference, payment.notes].filter(Boolean).join(' · ');
    ctx.textAlign = 'left';
    ctx.fillStyle = '#64748B';
    ctx.font = '500 12px "DM Sans", -apple-system, sans-serif';
    ctx.fillText(noteStr.slice(0, 44), leftX, currY);
  }

  // Dashed perforation line
  ctx.save();
  ctx.beginPath();
  ctx.setLineDash([5, 5]);
  ctx.moveTo(padX + 18, notchY);
  ctx.lineTo(padX + cardW - 18, notchY);
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();

  // Total Paid footer
  const totalY = notchY + 20;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 15px "Plus Jakarta Sans", -apple-system, sans-serif';
  ctx.fillText('Total Paid', leftX, totalY + 10);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#059669';
  ctx.font = '800 22px "Plus Jakarta Sans", -apple-system, sans-serif';
  ctx.fillText(formatINR(payment.amount), rightX, totalY + 10);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#64748B';
  ctx.font = '500 11.5px "DM Sans", -apple-system, sans-serif';
  ctx.fillText('Balance after payment', leftX, totalY + 38);

  ctx.textAlign = 'right';
  ctx.fillStyle = row.runningBalance > 0.005 ? '#DC2626' : '#059669';
  ctx.font = '700 12px "Plus Jakarta Sans", -apple-system, sans-serif';
  ctx.fillText(formatINR(row.runningBalance), rightX, totalY + 38);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Could not generate payment ticket image'));
    }, 'image/png');
  });
}

export async function sharePaymentTicketImage({
  dealer,
  payment,
  row,
}: PaymentTicketData): Promise<{ ok: boolean; message: string }> {
  const receiptCode = `#PAY-${payment.id.slice(-4).toUpperCase()}`;
  const receiptText = buildPaymentReceiptText({
    amount: payment.amount,
    paymentMode: payment.paymentMode,
    date: payment.date,
    remainingBalance: row.runningBalance,
  });
  const waUrl = buildWhatsAppReceiptUrl(dealer.phone, receiptText);

  try {
    const blob = await renderPaymentTicketPngBlob({
      dealer,
      payment,
      row,
      receiptCode,
    });
    const safeId = payment.id.slice(-6).replace(/[^a-zA-Z0-9_-]/g, '');
    const filename = `MS_Toys_Payment_${safeId}.png`;

    const objectUrl = URL.createObjectURL(blob);
    const downloadLink = document.createElement('a');
    downloadLink.href = objectUrl;
    downloadLink.download = filename;
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);

    let nativeShared = false;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        const imageFile = new File([blob], filename, { type: 'image/png' });
        const sharePayload: ShareData = {
          title: `MS Toys Payment ${receiptCode}`,
          text: `Payment Receipt ${receiptCode} — ${dealer.name} (${formatINR(payment.amount)})`,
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

    if (!nativeShared) {
      const waLink = document.createElement('a');
      waLink.href = waUrl;
      waLink.target = '_blank';
      waLink.rel = 'noopener noreferrer';
      document.body.appendChild(waLink);
      waLink.click();
      document.body.removeChild(waLink);
    }

    return { ok: true, message: 'Payment ticket saved as image' };
  } catch {
    return { ok: false, message: 'Could not generate payment ticket image' };
  }
}

export function PaymentTicketSheet({
  data,
  onClose,
  onShareFeedback,
}: PaymentTicketSheetProps) {
  const { dealer, payment, row } = data;
  const [sharing, setSharing] = useState(false);
  const [sharedDone, setSharedDone] = useState(false);

  const receiptCode = `#PAY-${payment.id.slice(-4).toUpperCase()}`;
  const detailText = [payment.reference, payment.notes].filter(Boolean).join(' · ');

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
      const result = await sharePaymentTicketImage({ dealer, payment, row });
      if (result.ok) {
        setSharedDone(true);
        window.setTimeout(() => setSharedDone(false), 2000);
      }
      onShareFeedback?.(result.message);
    } finally {
      setSharing(false);
    }
  }

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={`Payment Receipt ${receiptCode}`}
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
            Payment Receipt
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close payment receipt"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-white/18 text-white backdrop-blur-md transition-colors hover:bg-white/28 active:scale-95 focus:outline-none"
          >
            <X className="h-[18px] w-[18px]" strokeWidth={2.2} aria-hidden="true" />
          </button>
        </div>

        {/* White Notched Invoice-Style Payment Ticket */}
        <div className="drop-shadow-[0_24px_48px_rgba(15,23,42,0.28)]">
          {/* Upper Ticket Body */}
          <div className="rounded-t-[22px] bg-[#FFFFFF] px-5 pt-5 pb-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-gradient-to-br from-[#059669] to-[#0D9488] font-display text-[14px] font-extrabold tracking-[-0.02em] text-white shadow-xs">
                  MS
                </span>
                <div className="min-w-0">
                  <p className="font-display truncate text-[15.5px] font-extrabold leading-tight tracking-[-0.015em] text-[#0F172A]">
                    MS Toys
                  </p>
                  <p className="mt-0.5 truncate font-mono text-[11.5px] font-medium text-[#64748B]">
                    {receiptCode}
                  </p>
                </div>
              </div>

              <span className="inline-flex shrink-0 items-center rounded-full bg-[#D1FAE5] px-2.5 py-1 text-[11px] font-bold leading-none whitespace-nowrap text-[#047857]">
                Paid
              </span>
            </div>

            {/* Dealer & Date Row */}
            <div className="mt-4 flex items-center justify-between gap-2 border-b border-[#F1F5F9] pb-3 text-[12px]">
              <span className="truncate font-semibold text-[#334155]">{dealer.name}</span>
              <span className="shrink-0 font-medium text-[#64748B]">
                {formatDisplayDate(payment.date)}
              </span>
            </div>

            {/* Payment Line Breakdown */}
            <div className="mt-3.5 space-y-2.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] font-semibold leading-snug text-[#0F172A]">
                    Payment · {formatPaymentModeLabel(payment.paymentMode)}
                  </p>
                  <p className="mt-0.5 text-[11.5px] font-medium text-[#64748B]">
                    Credited to dealer account
                  </p>
                </div>
                <p className="tabular-nums font-display shrink-0 text-[14px] font-bold text-[#059669]">
                  -{formatINR(payment.amount)}
                </p>
              </div>

              {detailText && (
                <div className="rounded-[12px] bg-[#F8FAFC] px-3 py-2 text-[12px] leading-snug text-[#475569]">
                  {detailText}
                </div>
              )}
            </div>
          </div>

          {/* Perforated Divider with True Transparent Half-Circle Notches */}
          <div className="ticket-notch-band relative flex h-[24px] w-full items-center px-[18px]">
            <div className="w-full border-t-[1.5px] border-dashed border-[#CBD5E1]" />
          </div>

          {/* Lower Ticket Body (Total Paid + Balance) */}
          <div className="rounded-b-[22px] bg-[#FFFFFF] px-5 pt-2.5 pb-5">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-display text-[15px] font-bold text-[#0F172A]">Total Paid</span>
              <span className="font-display tabular-nums text-[23px] font-extrabold leading-none tracking-[-0.02em] text-[#059669]">
                {formatINR(payment.amount)}
              </span>
            </div>

            <div className="mt-2.5 flex items-center justify-between gap-2 text-[11.5px] font-semibold">
              <span className="text-[#64748B]">Balance after payment</span>
              <span
                className={`tabular-nums ${
                  row.runningBalance > 0.005 ? 'text-[#DC2626]' : 'text-[#059669]'
                }`}
              >
                {formatINR(row.runningBalance)}
              </span>
            </div>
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
