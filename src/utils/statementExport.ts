import type { DashboardTotals, DealerSummary } from '../types/ledger';
import {
  formatDisplayDate,
  formatINR,
  formatPaymentModeLabel,
  getTodayISO,
} from './ledgerMath';

export type PdfPageSize = 'A4' | 'A5';

export const BRAND_LOGO_PATH = '/assets/aistudio/logo-horizontal_ba455130_ba455130.png';

let cachedLogoDataUrl: string | null = null;

async function loadBrandLogoDataUrl(): Promise<string> {
  if (cachedLogoDataUrl) return cachedLogoDataUrl;

  if (typeof window === 'undefined' || typeof fetch !== 'function') {
    return BRAND_LOGO_PATH;
  }

  try {
    const response = await fetch(BRAND_LOGO_PATH);
    if (!response.ok) throw new Error('Logo fetch failed');
    const blob = await response.blob();
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string' && reader.result.startsWith('data:')) {
          resolve(reader.result);
        } else {
          reject(new Error('Could not convert logo'));
        }
      };
      reader.onerror = () => reject(new Error('Logo read error'));
      reader.readAsDataURL(blob);
    });
    cachedLogoDataUrl = dataUrl;
    return dataUrl;
  } catch {
    return `${window.location.origin}${BRAND_LOGO_PATH}`;
  }
}

export function isIOSDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return (
    /iPad|iPhone|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

export function isIOSStandaloneMode(): boolean {
  if (!isIOSDevice() || typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function sanitizeFilenamePart(value: string): string {
  return value
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
}

export function buildStatementFilename(
  activeDealerSummary: DealerSummary | null,
  pageSize: PdfPageSize = 'A4'
): string {
  const datePart = getTodayISO();
  if (activeDealerSummary) {
    const safeName = sanitizeFilenamePart(activeDealerSummary.dealer.name) || 'Dealer';
    return `MS_Toys_Statement_${safeName}_${pageSize}_${datePart}.html`;
  }
  return `MS_Toys_Payables_Statement_${pageSize}_${datePart}.html`;
}

export function buildPrintableStatementHtml(params: {
  activeDealerSummary: DealerSummary | null;
  allSummaries: DealerSummary[];
  totals: DashboardTotals;
  pageSize?: PdfPageSize;
  logoSrc?: string;
}): string {
  const {
    activeDealerSummary,
    allSummaries,
    totals,
    pageSize = 'A4',
    logoSrc = BRAND_LOGO_PATH,
  } = params;

  const isA5 = pageSize === 'A5';
  const printedOn = formatDisplayDate(getTodayISO());
  const title = activeDealerSummary
    ? `${activeDealerSummary.dealer.name} — Statement (${pageSize} · ${printedOn})`
    : `M.S. Toys & Gifts — Payables Statement (${pageSize} · ${printedOn})`;

  let bodyMarkup = '';

  if (activeDealerSummary) {
    const { dealer, totalBilled, totalPaid, remainingBalance, rows } = activeDealerSummary;
    const balanceColor = remainingBalance > 0.005 ? '#DC264B' : '#059669';

    const rowsHtml = rows
      .map((row) => {
        let label = 'Opening Balance';
        let detail = '';
        if (row.kind === 'bill' && row.entry?.type === 'bill') {
          label = row.entry.invoiceNumber
            ? `Bill #${row.entry.invoiceNumber}`
            : 'Purchase Bill';
          detail = row.entry.notes;
        } else if (row.kind === 'payment' && row.entry?.type === 'payment') {
          label = `Payment (${formatPaymentModeLabel(row.entry.paymentMode)})`;
          detail = [row.entry.reference, row.entry.notes].filter(Boolean).join(' · ');
        }

        const billCell = row.kind !== 'payment' ? escapeHtml(formatINR(row.amount)) : '—';
        const paidCell = row.kind === 'payment' ? escapeHtml(formatINR(row.amount)) : '—';

        return `
          <tr>
            <td class="nowrap muted">${escapeHtml(formatDisplayDate(row.date))}</td>
            <td>
              <div class="strong">${escapeHtml(label)}</div>
              ${detail ? `<div class="sub">${escapeHtml(detail)}</div>` : ''}
            </td>
            <td class="num bill">${billCell}</td>
            <td class="num paid">${paidCell}</td>
            <td class="num strong">${escapeHtml(formatINR(row.runningBalance))}</td>
          </tr>
        `;
      })
      .join('');

    bodyMarkup = `
      <div class="header">
        <div class="brand-block">
          <img src="${escapeHtml(logoSrc)}" alt="M.S. Toys &amp; Gifts" class="brand-logo" />
          <p class="subtitle">Dealer Account Statement</p>
        </div>
        <div class="meta">
          <p class="strong">Statement Date: ${escapeHtml(printedOn)}</p>
          <p class="muted">Currency: INR (₹) · ${escapeHtml(pageSize)}</p>
        </div>
      </div>

      <div class="summary-grid two-col">
        <div>
          <p class="label">Dealer / Supplier</p>
          <p class="dealer-name">${escapeHtml(dealer.name)}</p>
          ${dealer.contactPerson ? `<p class="detail">Contact: ${escapeHtml(dealer.contactPerson)}</p>` : ''}
          ${dealer.phone ? `<p class="detail">Phone: ${escapeHtml(dealer.phone)}</p>` : ''}
          ${dealer.cityNotes ? `<p class="muted detail">${escapeHtml(dealer.cityNotes)}</p>` : ''}
        </div>
        <div class="right summary-totals">
          <p><span class="muted">Total Billed: </span><span class="num strong">${escapeHtml(formatINR(totalBilled))}</span></p>
          <p><span class="muted">Total Paid: </span><span class="num paid strong">${escapeHtml(formatINR(totalPaid))}</span></p>
          <p class="balance-line">
            <span>Remaining Balance: </span>
            <span class="num" style="color:${balanceColor};">${escapeHtml(formatINR(remainingBalance))}</span>
          </p>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>Date</th>
            <th>Particulars</th>
            <th class="right">Bill (+₹)</th>
            <th class="right">Payment (-₹)</th>
            <th class="right">Balance (₹)</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>
    `;
  } else {
    const sorted = [...allSummaries].sort((a, b) => b.remainingBalance - a.remainingBalance);
    const rowsHtml = sorted
      .map((s) => {
        const balanceColor = s.remainingBalance > 0.005 ? '#DC264B' : '#059669';
        return `
          <tr>
            <td>
              <div class="strong">${escapeHtml(s.dealer.name)}</div>
              ${s.dealer.contactPerson ? `<div class="sub">${escapeHtml(s.dealer.contactPerson)}</div>` : ''}
            </td>
            <td class="nowrap muted">${escapeHtml(s.dealer.phone || '—')}</td>
            <td class="nowrap muted">${escapeHtml(formatDisplayDate(s.lastActivityDate))}</td>
            <td class="num">${escapeHtml(formatINR(s.totalBilled))}</td>
            <td class="num paid">${escapeHtml(formatINR(s.totalPaid))}</td>
            <td class="num strong" style="color:${balanceColor};">${escapeHtml(formatINR(s.remainingBalance))}</td>
          </tr>
        `;
      })
      .join('');

    bodyMarkup = `
      <div class="header">
        <div class="brand-block">
          <img src="${escapeHtml(logoSrc)}" alt="M.S. Toys &amp; Gifts" class="brand-logo" />
          <p class="subtitle">Wholesale Dealer Payables Statement</p>
        </div>
        <div class="meta">
          <p class="strong">Statement Date: ${escapeHtml(printedOn)}</p>
          <p class="muted">Total Dealers: ${totals.totalDealersCount} · ${escapeHtml(pageSize)}</p>
        </div>
      </div>

      <div class="summary-grid ${isA5 ? 'two-col' : 'four-col'}">
        <div>
          <p class="label">Total Payable</p>
          <p class="metric bill">${escapeHtml(formatINR(totals.totalRemainingPayable))}</p>
        </div>
        <div>
          <p class="label">Total Billed</p>
          <p class="metric">${escapeHtml(formatINR(totals.totalBillsAmount))}</p>
        </div>
        <div>
          <p class="label">Total Paid</p>
          <p class="metric paid">${escapeHtml(formatINR(totals.totalPaidAmount))}</p>
        </div>
        <div>
          <p class="label">Pending Dealers</p>
          <p class="metric">${totals.dealersWithPendingCount} / ${totals.totalDealersCount}</p>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>Dealer Name</th>
            <th>Phone</th>
            <th>Last Activity</th>
            <th class="right">Total Billed</th>
            <th class="right">Total Paid</th>
            <th class="right">Pending Balance</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>
    `;
  }

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page { size: ${pageSize} portrait; margin: ${isA5 ? '9mm' : '14mm'}; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: ${isA5 ? '14px' : '20px'};
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #132238;
      background: #ffffff;
      font-size: ${isA5 ? '10.5px' : '12px'};
      line-height: 1.42;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .sheet { max-width: ${isA5 ? '520px' : '780px'}; margin: 0 auto; }
    .toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      margin-bottom: 14px;
    }
    .size-badge {
      font-size: 11px;
      font-weight: 700;
      color: #4B5E78;
      background: #F1F5F9;
      padding: 6px 12px;
      border-radius: 999px;
    }
    .print-btn {
      appearance: none;
      border: 0;
      border-radius: 999px;
      background: #132238;
      color: #ffffff;
      font-size: 12px;
      font-weight: 700;
      padding: 9px 16px;
      cursor: pointer;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #16263F;
      padding-bottom: ${isA5 ? '9px' : '12px'};
      gap: 12px;
    }
    .brand-block {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
    }
    .brand-logo {
      height: ${isA5 ? '26px' : '34px'};
      width: auto;
      max-width: ${isA5 ? '165px' : '220px'};
      object-fit: contain;
      object-position: left center;
      display: block;
    }
    p { margin: 0; }
    .subtitle { margin-top: 4px; color: #60728B; font-weight: 600; font-size: ${isA5 ? '10px' : '11.5px'}; }
    .meta { text-align: right; font-size: ${isA5 ? '10px' : '11.5px'}; }
    .summary-grid {
      margin-top: ${isA5 ? '10px' : '14px'};
      display: grid;
      gap: ${isA5 ? '8px' : '12px'};
      border: 1px solid #ECE7DA;
      background: #FAF8F2;
      border-radius: ${isA5 ? '10px' : '12px'};
      padding: ${isA5 ? '9px 11px' : '12px 14px'};
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .two-col { grid-template-columns: 1fr 1fr; }
    .four-col { grid-template-columns: repeat(4, 1fr); }
    .label { color: #60728B; font-weight: 600; font-size: ${isA5 ? '9.5px' : '11px'}; }
    .dealer-name { margin-top: 2px; font-size: ${isA5 ? '12.5px' : '14px'}; font-weight: 700; }
    .detail { color: #4B5E78; margin-top: 2px; font-size: ${isA5 ? '10px' : '11.5px'}; }
    .summary-totals p { margin-top: 2px; }
    .balance-line { margin-top: ${isA5 ? '4px' : '6px'} !important; font-size: ${isA5 ? '11.5px' : '13.5px'}; font-weight: 700; }
    .metric { margin-top: 2px; font-size: ${isA5 ? '12px' : '14px'}; font-weight: 700; font-variant-numeric: tabular-nums; }
    table { width: 100%; border-collapse: collapse; margin-top: ${isA5 ? '11px' : '16px'}; font-size: ${isA5 ? '9.5px' : '11.5px'}; }
    thead { display: table-header-group; }
    tr { break-inside: avoid; page-break-inside: avoid; }
    th {
      text-align: left;
      color: #5A6B82;
      font-weight: 700;
      padding: ${isA5 ? '6px 4px' : '8px 6px'};
      border-bottom: 1.5px solid #16263F;
    }
    td {
      padding: ${isA5 ? '5.5px 4px' : '8px 6px'};
      border-bottom: 1px solid #E2ECF7;
      vertical-align: top;
    }
    .right, th.right, td.num { text-align: right; }
    .num { font-variant-numeric: tabular-nums; white-space: nowrap; }
    .nowrap { white-space: nowrap; }
    .strong { font-weight: 700; color: #132238; }
    .muted { color: #60728B; }
    .sub { font-size: ${isA5 ? '8.5px' : '10px'}; color: #60728B; margin-top: 2px; }
    .bill { color: #DC264B; }
    .paid { color: #059669; }
    .footer {
      margin-top: ${isA5 ? '16px' : '24px'};
      padding-top: ${isA5 ? '8px' : '12px'};
      border-top: 1px solid #E2ECF7;
      display: flex;
      justify-content: space-between;
      font-size: ${isA5 ? '9px' : '10px'};
      color: #60728B;
    }
    @media print {
      body { padding: 0; font-size: ${isA5 ? '9.5px' : '11px'}; }
      .no-print { display: none !important; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="toolbar no-print">
      <span class="size-badge">Page Size: ${escapeHtml(pageSize)}</span>
      <button type="button" class="print-btn" onclick="window.print()">Print / Save PDF</button>
    </div>
    ${bodyMarkup}
    <div class="footer">
      <p>Generated from M.S. Toys &amp; Gifts — Dealer Ledger</p>
      <p>Authorized Signatory</p>
    </div>
  </div>
</body>
</html>`;
}

export async function shareOrDownloadStatementHtml(params: {
  activeDealerSummary: DealerSummary | null;
  allSummaries: DealerSummary[];
  totals: DashboardTotals;
  pageSize?: PdfPageSize;
}): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const pageSize = params.pageSize ?? 'A4';
  const logoSrc = await loadBrandLogoDataUrl();
  const html = buildPrintableStatementHtml({ ...params, pageSize, logoSrc });
  const filename = buildStatementFilename(params.activeDealerSummary, pageSize);
  const title = params.activeDealerSummary
    ? `${params.activeDealerSummary.dealer.name} Statement (${pageSize})`
    : `M.S. Toys & Gifts Statement (${pageSize})`;

  const htmlFile = new File([html], filename, { type: 'text/html' });

  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    (!navigator.canShare || navigator.canShare({ files: [htmlFile] }))
  ) {
    try {
      await navigator.share({
        title,
        files: [htmlFile],
      });
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'cancelled';
      }
      // Fall through to Blob download when native share cannot handle HTML files
    }
  }

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
  return 'downloaded';
}
