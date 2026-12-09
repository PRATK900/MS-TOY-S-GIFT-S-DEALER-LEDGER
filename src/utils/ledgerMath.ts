import type {
  BackupPayload,
  BackupSettings,
  BillEntry,
  ComputedLedgerRow,
  CreditTermDays,
  DashboardTotals,
  Dealer,
  DealerSummary,
  LedgerEntry,
  PaymentEntry,
  PaymentMode,
} from '../types/ledger';
import { isAppThemeId } from '../types/theme';

export const BACKUP_APP_ID = 'ms-toys-dealer-ledger';
export const BACKUP_APP_NAME = 'M.S. Toys & Gifts — Dealer Ledger';
export const BACKUP_FORMAT_VERSION = 2;

export const PAYMENT_MODES: PaymentMode[] = [
  'UPI',
  'Cash',
  'Bank Transfer/NEFT',
  'Cheque',
];

export function formatPaymentModeLabel(mode: PaymentMode): string {
  if (mode === 'Bank Transfer/NEFT') return 'Bank/NEFT';
  return mode;
}

const inrWholeFormatter = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 0,
});

const inrDecimalFormatter = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const isNeg = safe < 0;
  const abs = Math.abs(safe);
  const hasDecimals = Math.abs(abs - Math.round(abs)) > 0.004;
  const formatted = hasDecimals
    ? inrDecimalFormatter.format(abs)
    : inrWholeFormatter.format(Math.round(abs));
  return `${isNeg ? '-' : ''}₹${formatted}`;
}

export function formatCompactINR(amount: number): string {
  const abs = Math.abs(Number.isFinite(amount) ? amount : 0);
  if (abs >= 10000000) {
    const val = (abs / 10000000).toFixed(1).replace(/\.0$/, '');
    return `₹${val}Cr`;
  }
  if (abs >= 100000) {
    const val = (abs / 100000).toFixed(1).replace(/\.0$/, '');
    return `₹${val}L`;
  }
  if (abs >= 1000) {
    const val = (abs / 1000).toFixed(1).replace(/\.0$/, '');
    return `₹${val}k`;
  }
  return `₹${Math.round(abs)}`;
}

export function formatMaskedINR(
  amount: number,
  privacyMasked: boolean,
  variant: 'hero' | 'regular' | 'compact' = 'regular',
  signedPrefix: '' | '+' | '-' | '−' = ''
): string {
  if (privacyMasked) {
    if (variant === 'hero') return '₹••••••';
    if (variant === 'compact') return '₹•••';
    return `${signedPrefix}₹••••`;
  }
  if (variant === 'compact') return formatCompactINR(amount);
  return `${signedPrefix}${formatINR(amount)}`;
}

export function formatKeypadDigits(digits: string): string {
  if (!digits) return '0';
  const num = Number(digits);
  if (!Number.isFinite(num)) return '0';
  return inrWholeFormatter.format(num);
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayISO(): string {
  const now = new Date();
  now.setDate(now.getDate() - 1);
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToISO(isoDate: string, days: number): string {
  const clean = (isoDate || getTodayISO()).slice(0, 10);
  const parts = clean.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return clean;
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + days));
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function diffDaysISO(fromISO: string, toISO: string): number {
  const f = fromISO.slice(0, 10).split('-').map(Number);
  const t = toISO.slice(0, 10).split('-').map(Number);
  if (f.length !== 3 || t.length !== 3 || f.some(Number.isNaN) || t.some(Number.isNaN)) {
    return 0;
  }
  const fromUtc = Date.UTC(f[0], f[1] - 1, f[2]);
  const toUtc = Date.UTC(t[0], t[1] - 1, t[2]);
  return Math.round((toUtc - fromUtc) / 86400000);
}

export function inferCreditTerm(billDate: string, dueDate?: string): CreditTermDays {
  if (!dueDate) return 0;
  const diff = diffDaysISO(billDate, dueDate);
  if (diff === 15) return 15;
  if (diff === 30) return 30;
  return 0;
}

export function formatDisplayDate(isoDate: string): string {
  if (!isoDate) return '—';
  const clean = isoDate.slice(0, 10);
  const parts = clean.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return isoDate;
  const [year, month, day] = parts;
  const dt = new Date(year, month - 1, day);
  return dt.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatRelativeDayLabel(isoDate: string, todayISO = getTodayISO()): string {
  const clean = isoDate.slice(0, 10);
  if (clean === todayISO) return 'Today';
  if (clean === getYesterdayISO()) return 'Yesterday';
  return formatDisplayDate(clean);
}

export function getDealerInitials(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter((w) => /[a-zA-Z0-9]/.test(w));
  if (words.length === 0) return 'DL';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

const AVATAR_TONES = [
  'bg-[#E6EFFC] text-[#1D3B72]',
  'bg-[#E3F4EB] text-[#0E593F]',
  'bg-[#F2ECFC] text-[#4C2A85]',
  'bg-[#FCECF0] text-[#8A1C3E]',
  'bg-[#FEF3E2] text-[#854D0E]',
  'bg-[#E8F1F5] text-[#1E4A5C]',
];

export function getAvatarTone(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_TONES[hash % AVATAR_TONES.length];
}

export function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function computeDealerSummary(
  dealer: Dealer,
  allEntries: LedgerEntry[]
): DealerSummary {
  const dealerEntries = allEntries
    .filter((entry) => entry.dealerId === dealer.id)
    .sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      if (a.type !== b.type) return a.type === 'bill' ? -1 : 1;
      return a.createdAt.localeCompare(b.createdAt);
    });

  let billSum = 0;
  let paymentSum = 0;
  let billCount = 0;
  let paymentCount = 0;

  for (const entry of dealerEntries) {
    if (entry.type === 'bill') {
      billSum += entry.amount;
      billCount += 1;
    } else {
      paymentSum += entry.amount;
      paymentCount += 1;
    }
  }

  const opening = Math.max(0, Number(dealer.openingBalance) || 0);
  const totalBilled = roundCurrency(opening + billSum);
  const totalPaid = roundCurrency(paymentSum);
  const remainingBalance = roundCurrency(totalBilled - totalPaid);

  const todayISO = getTodayISO();
  let remainingPaymentCredit = totalPaid;
  if (opening > 0) {
    const appliedToOpening = Math.min(opening, remainingPaymentCredit);
    remainingPaymentCredit = roundCurrency(remainingPaymentCredit - appliedToOpening);
  }

  let overdueCount = 0;
  let overdueAmount = 0;
  let dueSoonCount = 0;

  const rows: ComputedLedgerRow[] = [];
  let running = 0;

  if (opening > 0) {
    running = roundCurrency(running + opening);
    rows.push({
      id: `opening_${dealer.id}`,
      kind: 'opening',
      date: dealer.createdAt.slice(0, 10),
      createdAt: dealer.createdAt,
      amount: opening,
      runningBalance: running,
    });
  }

  for (const entry of dealerEntries) {
    if (entry.type === 'bill') {
      running = roundCurrency(running + entry.amount);
      const applied = Math.min(entry.amount, remainingPaymentCredit);
      remainingPaymentCredit = roundCurrency(remainingPaymentCredit - applied);
      const unpaidAmount = roundCurrency(Math.max(0, entry.amount - applied));
      const isFullyPaid = unpaidAmount <= 0.005;

      let isOverdue = false;
      let daysOverdue = 0;
      let isDueSoon = false;
      let daysUntilDue: number | undefined;

      if (!isFullyPaid && entry.dueDate) {
        const diff = diffDaysISO(todayISO, entry.dueDate);
        if (diff < 0) {
          isOverdue = true;
          daysOverdue = Math.abs(diff);
          overdueCount += 1;
          overdueAmount = roundCurrency(overdueAmount + unpaidAmount);
        } else if (diff <= 3) {
          isDueSoon = true;
          daysUntilDue = diff;
          dueSoonCount += 1;
        }
      }

      rows.push({
        id: entry.id,
        kind: 'bill',
        date: entry.date,
        createdAt: entry.createdAt,
        amount: entry.amount,
        runningBalance: running,
        entry,
        unpaidAmount,
        isFullyPaid,
        isOverdue,
        daysOverdue: isOverdue ? daysOverdue : undefined,
        isDueSoon,
        daysUntilDue,
      });
    } else {
      running = roundCurrency(running - entry.amount);
      rows.push({
        id: entry.id,
        kind: 'payment',
        date: entry.date,
        createdAt: entry.createdAt,
        amount: entry.amount,
        runningBalance: running,
        entry,
      });
    }
  }

  const lastActivityDate =
    dealerEntries.length > 0
      ? dealerEntries[dealerEntries.length - 1].date
      : dealer.createdAt.slice(0, 10);

  return {
    dealer,
    totalBilled,
    totalPaid,
    remainingBalance,
    lastActivityDate,
    billCount,
    paymentCount,
    overdueCount,
    overdueAmount,
    dueSoonCount,
    rows,
  };
}

export function computeDashboardTotals(summaries: DealerSummary[]): DashboardTotals {
  let totalRemainingPayable = 0;
  let totalBillsAmount = 0;
  let totalPaidAmount = 0;
  let dealersWithPendingCount = 0;
  let totalOverdueBillsCount = 0;
  let totalDueSoonBillsCount = 0;

  for (const s of summaries) {
    totalBillsAmount += s.totalBilled;
    totalPaidAmount += s.totalPaid;
    totalOverdueBillsCount += s.overdueCount;
    totalDueSoonBillsCount += s.dueSoonCount;
    if (s.remainingBalance > 0.005) {
      totalRemainingPayable += s.remainingBalance;
      dealersWithPendingCount += 1;
    }
  }

  return {
    totalRemainingPayable: roundCurrency(totalRemainingPayable),
    totalBillsAmount: roundCurrency(totalBillsAmount),
    totalPaidAmount: roundCurrency(totalPaidAmount),
    dealersWithPendingCount,
    totalDealersCount: summaries.length,
    totalOverdueBillsCount,
    totalDueSoonBillsCount,
  };
}

export interface ActivityFeedItem {
  entry: LedgerEntry;
  dealer: Dealer;
}

export interface GroupedActivitySection {
  dateISO: string;
  label: string;
  items: ActivityFeedItem[];
}

export function buildGroupedActivity(
  entries: LedgerEntry[],
  dealers: Dealer[],
  todayISO = getTodayISO()
): GroupedActivitySection[] {
  const dealerMap = new Map<string, Dealer>();
  for (const d of dealers) dealerMap.set(d.id, d);

  const sorted = [...entries]
    .filter((e) => dealerMap.has(e.dealerId))
    .sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return b.createdAt.localeCompare(a.createdAt);
    });

  const sections: GroupedActivitySection[] = [];
  const sectionMap = new Map<string, GroupedActivitySection>();

  for (const entry of sorted) {
    const dealer = dealerMap.get(entry.dealerId);
    if (!dealer) continue;
    const key = entry.date.slice(0, 10);
    let section = sectionMap.get(key);
    if (!section) {
      section = {
        dateISO: key,
        label: formatRelativeDayLabel(key, todayISO),
        items: [],
      };
      sectionMap.set(key, section);
      sections.push(section);
    }
    section.items.push({ entry, dealer });
  }

  return sections;
}

export function sanitizePhoneForWhatsApp(phone: string): string | null {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return null;
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  if (digits.length >= 11 && digits.length <= 15) return digits;
  return null;
}

export function buildWhatsAppSummaryText(summary: DealerSummary): string {
  const { dealer, totalBilled, totalPaid, remainingBalance, rows } = summary;
  const todayFormatted = formatDisplayDate(getTodayISO());

  const lines: string[] = [
    '*M.S. Toys & Gifts — Dealer Statement*',
    `Dealer: ${dealer.name}${dealer.contactPerson ? ` (${dealer.contactPerson})` : ''}`,
    `Date: ${todayFormatted}`,
    '',
    `Total Billed: ${formatINR(totalBilled)}`,
    `Total Paid: ${formatINR(totalPaid)}`,
    remainingBalance > 0
      ? `*Pending Balance: ${formatINR(remainingBalance)}*`
      : remainingBalance < 0
        ? `*Advance Credit: ${formatINR(Math.abs(remainingBalance))}*`
        : '*Status: Settled (₹0)*',
  ];

  const recentEntries = rows
    .filter((r) => r.kind === 'bill' || r.kind === 'payment')
    .slice(-5)
    .reverse();

  if (recentEntries.length > 0) {
    lines.push('', '*Recent Activity:*');
    for (const row of recentEntries) {
      if (row.kind === 'bill' && row.entry?.type === 'bill') {
        const inv = row.entry.invoiceNumber ? ` #${row.entry.invoiceNumber}` : '';
        lines.push(`• ${formatDisplayDate(row.date)} | Bill${inv}: +${formatINR(row.amount)}`);
      } else if (row.kind === 'payment' && row.entry?.type === 'payment') {
        lines.push(
          `• ${formatDisplayDate(row.date)} | Paid (${formatPaymentModeLabel(row.entry.paymentMode)}): -${formatINR(row.amount)}`
        );
      }
    }
  }

  lines.push('', '— M.S. Toys & Gifts');
  return lines.join('\n');
}

export function buildShopPayablesSummaryText(
  summaries: DealerSummary[],
  totals: DashboardTotals
): string {
  const todayFormatted = formatDisplayDate(getTodayISO());
  const pendingDealers = [...summaries]
    .filter((s) => s.remainingBalance > 0.005)
    .sort((a, b) => b.remainingBalance - a.remainingBalance);

  const lines: string[] = [
    '*M.S. Toys & Gifts — Pending Payables*',
    `Date: ${todayFormatted}`,
    '',
    `*Total Remaining Payable: ${formatINR(totals.totalRemainingPayable)}*`,
    `Total Billed: ${formatINR(totals.totalBillsAmount)}`,
    `Total Paid: ${formatINR(totals.totalPaidAmount)}`,
  ];

  if (pendingDealers.length > 0) {
    lines.push('', `*Pending Dealers (${pendingDealers.length}):*`);
    for (const item of pendingDealers) {
      lines.push(`• ${item.dealer.name}: ${formatINR(item.remainingBalance)}`);
    }
  } else {
    lines.push('', 'All dealer accounts are settled (₹0).');
  }

  lines.push('', '— M.S. Toys & Gifts');
  return lines.join('\n');
}

export function buildWhatsAppUrl(phone: string, text: string): string | null {
  const normalized = sanitizePhoneForWhatsApp(phone);
  if (!normalized) return null;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

export function buildPaymentReceiptText(params: {
  amount: number;
  paymentMode: PaymentMode;
  date: string;
  remainingBalance: number;
}): string {
  const paidStr = formatINR(params.amount);
  const modeStr = formatPaymentModeLabel(params.paymentMode);
  const dateStr = formatDisplayDate(params.date);
  const balStr = formatINR(Math.max(0, params.remainingBalance));
  return `M.S. Toys & Gifts — Payment Receipt: Paid ${paidStr} via ${modeStr} on ${dateStr}. Remaining Balance: ${balStr}.`;
}

export function buildWhatsAppReceiptUrl(phone: string, text: string): string {
  const normalized = sanitizePhoneForWhatsApp(phone);
  if (normalized) {
    return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
  }
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function buildBackupFilename(
  prefix: 'MS_Toys_Backup' | 'MS_Toys_Safety_Backup' = 'MS_Toys_Backup',
  dateISO = getTodayISO()
): string {
  return `${prefix}_${dateISO}.json`;
}

export function formatBackupDateTime(isoString: string): string {
  if (!isoString) return 'Unknown date';
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) {
    return formatDisplayDate(isoString);
  }
  return parsed.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function createBackupPayload(params: {
  dealers: Dealer[];
  entries: LedgerEntry[];
  settings?: BackupSettings;
  exportedAt?: string;
}): BackupPayload {
  const exportedAt = params.exportedAt ?? new Date().toISOString();
  let bills = 0;
  let payments = 0;
  for (const entry of params.entries) {
    if (entry.type === 'bill') bills += 1;
    else if (entry.type === 'payment') payments += 1;
  }

  return {
    version: BACKUP_FORMAT_VERSION,
    appId: BACKUP_APP_ID,
    app: BACKUP_APP_NAME,
    exportedAt,
    counts: {
      dealers: params.dealers.length,
      bills,
      payments,
      totalRecords: params.entries.length,
    },
    settings: params.settings ? { ...params.settings } : undefined,
    dealers: params.dealers.map((d) => ({ ...d })),
    entries: params.entries.map((e) => ({ ...e })),
  };
}

export interface ValidateBackupOptions {
  requireAppSignature?: boolean;
}

export function validateBackupPayload(
  raw: unknown,
  options: ValidateBackupOptions = {}
): { valid: true; data: BackupPayload } | { valid: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, error: 'Backup file is empty or not a valid JSON object.' };
  }

  const candidate = raw as Record<string, unknown>;

  if (options.requireAppSignature) {
    const hasAppId = candidate.appId === BACKUP_APP_ID;
    const hasLegacyAppName =
      typeof candidate.app === 'string' &&
      candidate.app.toLowerCase().includes('m.s. toys');

    if (!hasAppId && !hasLegacyAppName) {
      return {
        valid: false,
        error: 'This JSON file is not a valid M.S. Toys & Gifts Dealer Ledger backup.',
      };
    }

    if (
      typeof candidate.version !== 'number' ||
      !Number.isInteger(candidate.version) ||
      candidate.version < 1 ||
      candidate.version > BACKUP_FORMAT_VERSION
    ) {
      return {
        valid: false,
        error: 'Unsupported backup format version. Please select a valid backup file.',
      };
    }
  }

  if (!Array.isArray(candidate.dealers) || !Array.isArray(candidate.entries)) {
    return {
      valid: false,
      error: 'Backup file is missing required "dealers" or "entries" records.',
    };
  }

  const dealers: Dealer[] = [];
  const dealerIds = new Set<string>();

  for (const item of candidate.dealers) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return { valid: false, error: 'Found an invalid dealer record inside the backup.' };
    }
    const d = item as Record<string, unknown>;
    if (typeof d.id !== 'string' || !d.id.trim() || typeof d.name !== 'string' || !d.name.trim()) {
      return { valid: false, error: 'Each dealer in the backup must have a valid ID and name.' };
    }
    if (dealerIds.has(d.id)) {
      return { valid: false, error: `Duplicate dealer ID found in backup ("${d.name}").` };
    }
    const openingBalance = Number(d.openingBalance ?? 0);
    if (!Number.isFinite(openingBalance) || openingBalance < 0) {
      return { valid: false, error: `Invalid opening balance for dealer "${d.name}".` };
    }
    dealerIds.add(d.id);
    dealers.push({
      id: d.id,
      name: d.name.trim(),
      contactPerson: typeof d.contactPerson === 'string' ? d.contactPerson.trim() : '',
      phone: typeof d.phone === 'string' ? d.phone.trim() : '',
      cityNotes: typeof d.cityNotes === 'string' ? d.cityNotes.trim() : '',
      openingBalance: roundCurrency(openingBalance),
      createdAt:
        typeof d.createdAt === 'string' && d.createdAt ? d.createdAt : new Date().toISOString(),
    });
  }

  const entries: LedgerEntry[] = [];
  const entryIds = new Set<string>();
  let billCount = 0;
  let paymentCount = 0;

  for (const item of candidate.entries) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return { valid: false, error: 'Found an invalid ledger entry inside the backup.' };
    }
    const e = item as Record<string, unknown>;
    if (
      typeof e.id !== 'string' ||
      !e.id.trim() ||
      typeof e.dealerId !== 'string' ||
      !dealerIds.has(e.dealerId)
    ) {
      return {
        valid: false,
        error: 'A ledger entry references a missing or invalid dealer ID.',
      };
    }
    if (entryIds.has(e.id)) {
      return { valid: false, error: 'Duplicate transaction ID found inside the backup file.' };
    }
    const amount = Number(e.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return { valid: false, error: 'Every bill and payment must have a positive amount.' };
    }
    const date =
      typeof e.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.date)
        ? e.date
        : getTodayISO();
    const createdAt =
      typeof e.createdAt === 'string' && e.createdAt ? e.createdAt : new Date().toISOString();

    if (e.type === 'bill') {
      const bill: BillEntry = {
        id: e.id,
        dealerId: e.dealerId,
        type: 'bill',
        invoiceNumber: typeof e.invoiceNumber === 'string' ? e.invoiceNumber.trim() : '',
        date,
        dueDate:
          typeof e.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.dueDate)
            ? e.dueDate
            : undefined,
        amount: roundCurrency(amount),
        notes: typeof e.notes === 'string' ? e.notes.trim() : '',
        createdAt,
      };
      entryIds.add(e.id);
      entries.push(bill);
      billCount += 1;
    } else if (e.type === 'payment') {
      const rawMode = typeof e.paymentMode === 'string' ? e.paymentMode : 'Cash';
      const paymentMode: PaymentMode = PAYMENT_MODES.includes(rawMode as PaymentMode)
        ? (rawMode as PaymentMode)
        : 'Cash';
      const payment: PaymentEntry = {
        id: e.id,
        dealerId: e.dealerId,
        type: 'payment',
        date,
        amount: roundCurrency(amount),
        paymentMode,
        reference: typeof e.reference === 'string' ? e.reference.trim() : '',
        notes: typeof e.notes === 'string' ? e.notes.trim() : '',
        createdAt,
      };
      entryIds.add(e.id);
      entries.push(payment);
      paymentCount += 1;
    } else {
      return { valid: false, error: 'Unknown transaction type found in backup file.' };
    }
  }

  let validatedSettings: BackupSettings | undefined;
  if (candidate.settings && typeof candidate.settings === 'object' && !Array.isArray(candidate.settings)) {
    const s = candidate.settings as Record<string, unknown>;
    const parsed: BackupSettings = {};
    if (typeof s.appTheme === 'string' && isAppThemeId(s.appTheme)) {
      parsed.appTheme = s.appTheme;
    }
    if (typeof s.privacyMasked === 'boolean') {
      parsed.privacyMasked = s.privacyMasked;
    }
    if (parsed.appTheme !== undefined || parsed.privacyMasked !== undefined) {
      validatedSettings = parsed;
    }
  }

  const exportedAt =
    typeof candidate.exportedAt === 'string' && !Number.isNaN(Date.parse(candidate.exportedAt))
      ? candidate.exportedAt
      : new Date().toISOString();

  return {
    valid: true,
    data: {
      version: typeof candidate.version === 'number' ? candidate.version : 1,
      appId: BACKUP_APP_ID,
      app: BACKUP_APP_NAME,
      exportedAt,
      counts: {
        dealers: dealers.length,
        bills: billCount,
        payments: paymentCount,
        totalRecords: entries.length,
      },
      settings: validatedSettings,
      dealers,
      entries,
    },
  };
}

export interface MonthlyComparisonPoint {
  monthKey: string;
  label: string;
  fullLabel: string;
  purchases: number;
  payments: number;
}

export function buildMonthlyComparison(
  entries: LedgerEntry[],
  monthsCount = 6
): MonthlyComparisonPoint[] {
  const safeCount = Math.max(1, Math.min(24, Math.floor(monthsCount)));
  const byMonth = new Map<string, { purchases: number; payments: number }>();

  let latestMonthKey = '';
  for (const entry of entries) {
    const key = entry.date.slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(key)) continue;
    if (key > latestMonthKey) latestMonthKey = key;

    const existing = byMonth.get(key) ?? { purchases: 0, payments: 0 };
    if (entry.type === 'bill') {
      existing.purchases += entry.amount;
    } else {
      existing.payments += entry.amount;
    }
    byMonth.set(key, existing);
  }

  const now = new Date();
  const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const anchorKey = latestMonthKey > currentMonthKey ? latestMonthKey : currentMonthKey;
  const [anchorYear, anchorMonth] = anchorKey.split('-').map(Number);

  const months: Array<{ year: number; monthIndex: number; key: string }> = [];
  for (let offset = safeCount - 1; offset >= 0; offset -= 1) {
    const dt = new Date(anchorYear, anchorMonth - 1 - offset, 1);
    const y = dt.getFullYear();
    const m = dt.getMonth();
    months.push({
      year: y,
      monthIndex: m,
      key: `${y}-${String(m + 1).padStart(2, '0')}`,
    });
  }

  const spansMultipleYears =
    months.length > 1 && months[0].year !== months[months.length - 1].year;

  return months.map(({ year, monthIndex, key }) => {
    const dt = new Date(year, monthIndex, 1);
    const shortMonth = dt.toLocaleDateString('en-IN', { month: 'short' });
    const fullLabel = dt.toLocaleDateString('en-IN', {
      month: 'long',
      year: 'numeric',
    });
    const label = spansMultipleYears
      ? `${shortMonth} '${String(year).slice(-2)}`
      : shortMonth;
    const totals = byMonth.get(key);
    return {
      monthKey: key,
      label,
      fullLabel,
      purchases: roundCurrency(totals?.purchases ?? 0),
      payments: roundCurrency(totals?.payments ?? 0),
    };
  });
}

