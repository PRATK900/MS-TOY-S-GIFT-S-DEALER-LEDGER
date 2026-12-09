import type { AppThemeId } from './theme';

export type PaymentMode = 'UPI' | 'Cash' | 'Bank Transfer/NEFT' | 'Cheque';

export type ThemeMode = 'light' | 'dark';

export type DealerFilter = 'all' | 'pending' | 'settled';

export type DealerSort = 'highest-due' | 'recent-activity' | 'name-asc';

export interface Dealer {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  cityNotes: string;
  openingBalance: number;
  createdAt: string;
}

export interface BillEntry {
  id: string;
  dealerId: string;
  type: 'bill';
  invoiceNumber: string;
  date: string; // YYYY-MM-DD
  dueDate?: string; // YYYY-MM-DD
  amount: number;
  notes: string;
  createdAt: string;
}

export interface PaymentEntry {
  id: string;
  dealerId: string;
  type: 'payment';
  date: string; // YYYY-MM-DD
  amount: number;
  paymentMode: PaymentMode;
  reference: string;
  notes: string;
  createdAt: string;
}

export type LedgerEntry = BillEntry | PaymentEntry;

export type CreditTermDays = 0 | 15 | 30;

export interface ComputedLedgerRow {
  id: string;
  kind: 'opening' | 'bill' | 'payment';
  date: string;
  createdAt: string;
  amount: number;
  runningBalance: number;
  entry?: LedgerEntry;
  unpaidAmount?: number;
  isOverdue?: boolean;
  daysOverdue?: number;
  isDueSoon?: boolean;
  daysUntilDue?: number;
  isFullyPaid?: boolean;
}

export interface DealerSummary {
  dealer: Dealer;
  totalBilled: number;
  totalPaid: number;
  remainingBalance: number;
  lastActivityDate: string;
  billCount: number;
  paymentCount: number;
  overdueCount: number;
  overdueAmount: number;
  dueSoonCount: number;
  rows: ComputedLedgerRow[];
}

export interface DashboardTotals {
  totalRemainingPayable: number;
  totalBillsAmount: number;
  totalPaidAmount: number;
  dealersWithPendingCount: number;
  totalDealersCount: number;
  totalOverdueBillsCount: number;
  totalDueSoonBillsCount: number;
}

export interface BackupSettings {
  appTheme?: AppThemeId;
  privacyMasked?: boolean;
}

export interface BackupCounts {
  dealers: number;
  bills: number;
  payments: number;
  totalRecords: number;
}

export interface BackupPayload {
  version: number;
  appId?: string;
  app: string;
  exportedAt: string;
  counts?: BackupCounts;
  settings?: BackupSettings;
  dealers: Dealer[];
  entries: LedgerEntry[];
}

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'neutral' | 'success' | 'error';
}
