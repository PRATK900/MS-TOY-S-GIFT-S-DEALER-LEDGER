import { type FormEvent, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  History,
  KeyRound,
  Lock,
  MessageCircle,
  Palette,
  Printer,
  RotateCcw,
  Search,
  Share,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Upload,
} from 'lucide-react';
import { PWAInstallGuidePanel } from './PWAInstallSheet';
import type {
  BackupPayload,
  DashboardTotals,
  Dealer,
  DealerSummary,
  LedgerEntry,
} from '../types/ledger';
import { APP_THEMES, type AppThemeId } from '../types/theme';
import type { AutoBackupReason, AutoBackupSummary } from '../utils/autoBackupStore';
import type { AutoLockOption } from '../utils/passcodeStore';
import {
  buildShopPayablesSummaryText,
  buildWhatsAppSummaryText,
  buildWhatsAppUrl,
  formatBackupDateTime,
  formatDisplayDate,
  formatINR,
  formatMaskedINR,
  formatPaymentModeLabel,
  getAvatarTone,
  getDealerInitials,
  getTodayISO,
  roundCurrency,
} from '../utils/ledgerMath';
import {
  BRAND_LOGO_PATH,
  isIOSStandaloneMode,
  type PdfPageSize,
  shareOrDownloadStatementHtml,
} from '../utils/statementExport';
import { BottomSheetFrame } from './KeypadSheets';
import { LiquidGlassSwitch } from './LiquidGlassSwitch';

const fieldClass =
  'h-11 w-full rounded-[14px] bg-[#F8FAFC] px-3.5 text-[14px] text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-[#F1F5F9] focus:outline-none';

/* ===================== ADD / EDIT DEALER SHEET ===================== */

export interface DealerFormValues {
  name: string;
  contactPerson: string;
  phone: string;
  cityNotes: string;
  openingBalance: number;
}

interface DealerFormSheetProps {
  initialDealer?: Dealer | null;
  onClose: () => void;
  onSave: (values: DealerFormValues) => void;
}

export function DealerFormSheet({ initialDealer, onClose, onSave }: DealerFormSheetProps) {
  const [name, setName] = useState(initialDealer?.name ?? '');
  const [contactPerson, setContactPerson] = useState(initialDealer?.contactPerson ?? '');
  const [phone, setPhone] = useState(initialDealer?.phone ?? '');
  const [cityNotes, setCityNotes] = useState(initialDealer?.cityNotes ?? '');
  const [openingBalance, setOpeningBalance] = useState(
    initialDealer && initialDealer.openingBalance > 0 ? String(initialDealer.openingBalance) : ''
  );
  const [error, setError] = useState('');

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Enter the dealer or company name.');
      return;
    }
    const parsed = openingBalance.trim() === '' ? 0 : Number(openingBalance);
    if (!Number.isFinite(parsed) || parsed < 0) {
      setError('Opening balance must be ₹0 or more.');
      return;
    }

    onSave({
      name: trimmed,
      contactPerson: contactPerson.trim(),
      phone: phone.trim(),
      cityNotes: cityNotes.trim(),
      openingBalance: roundCurrency(parsed),
    });
  }

  return (
    <BottomSheetFrame
      title={initialDealer ? 'Edit Dealer' : 'New Dealer'}
      subtitle="Wholesale supplier contact & opening balance"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        {error && (
          <div className="flex items-center gap-2 rounded-2xl bg-[#FEF2F2] px-3.5 py-2.5 text-[12px] font-semibold text-[#DC2626]">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div>
          <label
            htmlFor="dlr-name"
            className="mb-1.5 block text-[12px] font-semibold text-[#5A6B82]"
          >
            Supplier / Company Name *
          </label>
          <input
            id="dlr-name"
            type="text"
            required
            autoFocus
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError('');
            }}
            placeholder="e.g., Sadar Bazar Toys"
            className={fieldClass}
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label
              htmlFor="dlr-contact"
              className="mb-1.5 block text-[12px] font-semibold text-[#5A6B82]"
            >
              Contact Person
            </label>
            <input
              id="dlr-contact"
              type="text"
              value={contactPerson}
              onChange={(e) => setContactPerson(e.target.value)}
              placeholder="e.g., Rajesh"
              className={fieldClass}
            />
          </div>
          <div>
            <label
              htmlFor="dlr-phone"
              className="mb-1.5 block text-[12px] font-semibold text-[#5A6B82]"
            >
              Phone / WhatsApp
            </label>
            <input
              id="dlr-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="9811245670"
              className={fieldClass}
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="dlr-city"
            className="mb-1.5 block text-[12px] font-semibold text-[#5A6B82]"
          >
            City / Notes
          </label>
          <input
            id="dlr-city"
            type="text"
            value={cityNotes}
            onChange={(e) => setCityNotes(e.target.value)}
            placeholder="e.g., Delhi · Board games & cycles"
            className={fieldClass}
          />
        </div>

        <div>
          <label
            htmlFor="dlr-opening"
            className="mb-1.5 block text-[12px] font-semibold text-[#5A6B82]"
          >
            Opening Balance (₹) — Optional
          </label>
          <input
            id="dlr-opening"
            type="number"
            min="0"
            step="1"
            inputMode="numeric"
            value={openingBalance}
            onChange={(e) => {
              setOpeningBalance(e.target.value);
              setError('');
            }}
            placeholder="0"
            className={`${fieldClass} tabular-nums font-semibold`}
          />
        </div>

        <button
          type="submit"
          className="ms-btn-primary mt-2 inline-flex min-h-[52px] w-full cursor-pointer items-center justify-center rounded-full px-6 text-[15px] font-bold"
        >
          {initialDealer ? 'Save Changes' : 'Add Dealer'}
        </button>
      </form>
    </BottomSheetFrame>
  );
}

/* ===================== QUICK SHARE SHEET ===================== */

interface QuickShareSheetProps {
  summaries: DealerSummary[];
  totals: DashboardTotals;
  privacyMasked: boolean;
  onCopyText: (text: string, label?: string) => void;
  onClose: () => void;
}

export function QuickShareSheet({
  summaries,
  totals,
  privacyMasked,
  onCopyText,
  onClose,
}: QuickShareSheetProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const sortedDealers = useMemo(() => {
    return [...summaries].sort((a, b) => b.remainingBalance - a.remainingBalance);
  }, [summaries]);

  const shopText = useMemo(
    () => buildShopPayablesSummaryText(summaries, totals),
    [summaries, totals]
  );

  function handleCopy(key: string, text: string, label: string) {
    onCopyText(text, label);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  }

  return (
    <BottomSheetFrame
      title="Share Summary"
      subtitle="Copy formatted WhatsApp balance statements"
      onClose={onClose}
    >
      <div className="space-y-4">
        {/* Overall Shop Summary Card */}
        <div className="ios-ivory-panel rounded-[24px] p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[12px] font-medium text-[#60728B]">Full Shop Payables</p>
              <p className="font-display tabular-nums mt-0.5 text-[24px] font-extrabold tracking-[-0.03em] text-[#132238]">
                {formatMaskedINR(totals.totalRemainingPayable, privacyMasked, 'hero')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleCopy('shop', shopText, '✓ Shop payables summary copied')}
              className="ms-btn-primary inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-full px-4 text-[12.5px] font-semibold"
            >
              {copiedKey === 'shop' ? (
                <Check className="h-3.5 w-3.5 text-[#34D399]" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{copiedKey === 'shop' ? 'Copied' : 'Copy All'}</span>
            </button>
          </div>
        </div>

        {/* Individual Dealer Share List */}
        <div>
          <p className="mb-2 pl-1 text-[12px] font-semibold text-[#8797AC]">Share by Dealer</p>
          {sortedDealers.length === 0 ? (
            <p className="py-4 text-center text-[13px] text-[#60728B]">
              Add dealers to share individual summaries.
            </p>
          ) : (
            <div className="space-y-2">
              {sortedDealers.map((item) => {
                const text = buildWhatsAppSummaryText(item);
                const waUrl = buildWhatsAppUrl(item.dealer.phone, text);
                const isCopied = copiedKey === item.dealer.id;
                const isPending = item.remainingBalance > 0.005;

                return (
                  <div
                    key={item.dealer.id}
                    className="ios-row-surface flex items-center justify-between gap-2.5 rounded-[20px] p-3"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[11.5px] font-bold ${getAvatarTone(
                          item.dealer.id
                        )}`}
                      >
                        {getDealerInitials(item.dealer.name)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[13.5px] font-semibold text-[#132238]">
                          {item.dealer.name}
                        </p>
                        <p
                          className={`tabular-nums text-[12px] font-semibold ${
                            isPending ? 'text-[#DC2626]' : 'text-[#059669]'
                          }`}
                        >
                          {isPending
                            ? `Due ${formatMaskedINR(item.remainingBalance, privacyMasked)}`
                            : 'Settled ₹0'}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(item.dealer.id, text, `✓ ${item.dealer.name} summary copied`)
                        }
                        aria-label={`Copy summary for ${item.dealer.name}`}
                        className="ios-icon-btn flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-[#0F172A]"
                      >
                        {isCopied ? (
                          <Check className="h-4 w-4 text-[#059669]" aria-hidden="true" />
                        ) : (
                          <Copy className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>

                      {waUrl && (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Send to ${item.dealer.name} on WhatsApp`}
                          className="ms-btn-mint flex h-10 w-10 items-center justify-center rounded-full text-white"
                        >
                          <MessageCircle className="h-4 w-4" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </BottomSheetFrame>
  );
}

/* ===================== DATA, AUTO BACKUP, THEMES & PWA INSTALL SHEET ===================== */

export type BackupHealthStatus = 'protected' | 'needs-attention';

function formatBackupReasonLabel(reason: AutoBackupReason): string {
  if (reason === 'daily') return 'Daily Backup';
  if (reason === 'pre-restore') return 'Pre-Restore Copy';
  return 'Auto-Saved';
}

interface BackupSettingsSheetProps {
  isEmpty: boolean;
  dealerCount: number;
  entryCount: number;
  activeDealerName?: string | null;
  activeTheme: AppThemeId;
  autoBackupEnabled: boolean;
  autoBackupSupported: boolean;
  backupStatus: BackupHealthStatus;
  backupStatusNote: string;
  lastBackupAt: string | null;
  backupHistory: AutoBackupSummary[];
  passcodeEnabled: boolean;
  passcodeHasRecovery: boolean;
  autoLockMinutes: AutoLockOption;
  onTogglePasscode: (enabled: boolean) => void;
  onChangePasscode: () => void;
  onChangeAutoLock: (minutes: AutoLockOption) => void;
  onLockNow: () => void;
  onToggleAutoBackup: (enabled: boolean) => void;
  onRestoreLatestBackup: () => void;
  onRestoreBackupVersion: (backupId: string) => void;
  onChangeTheme: (theme: AppThemeId) => void;
  onExportJson: () => void;
  onTriggerRestoreJson: () => void;
  onPrintStatement: () => void;
  onLoadDemoData: () => void;
  onInstallFeedback?: (message: string, tone?: 'success' | 'neutral') => void;
  onClose: () => void;
}

export function BackupSettingsSheet({
  isEmpty,
  dealerCount,
  entryCount,
  activeDealerName,
  activeTheme,
  autoBackupEnabled,
  autoBackupSupported,
  backupStatus,
  backupStatusNote,
  lastBackupAt,
  backupHistory,
  passcodeEnabled,
  passcodeHasRecovery,
  autoLockMinutes,
  onTogglePasscode,
  onChangePasscode,
  onChangeAutoLock,
  onLockNow,
  onToggleAutoBackup,
  onRestoreLatestBackup,
  onRestoreBackupVersion,
  onChangeTheme,
  onExportJson,
  onTriggerRestoreJson,
  onPrintStatement,
  onLoadDemoData,
  onInstallFeedback,
  onClose,
}: BackupSettingsSheetProps) {
  const [showHistory, setShowHistory] = useState(false);
  const [showEmergencyTools, setShowEmergencyTools] = useState(false);

  const isProtected = backupStatus === 'protected';
  const latestVersion = backupHistory[0] ?? null;

  return (
    <BottomSheetFrame
      title="Settings & Backup"
      subtitle={`${dealerCount} dealers · ${entryCount} entries stored on device`}
      onClose={onClose}
    >
      <div className="space-y-3">
        {/* Primary Automatic Local Backup Panel */}
        <div className="ios-ivory-panel rounded-[24px] p-4">
          {/* Header Row: Automatic Backup Toggle */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] ${
                  isProtected
                    ? 'bg-[#ECFDF5] text-[#059669]'
                    : 'bg-[#FEF3C7] text-[#B45309]'
                }`}
              >
                {isProtected ? (
                  <ShieldCheck className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />
                ) : (
                  <AlertTriangle className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />
                )}
              </span>
              <div className="min-w-0">
                <p className="text-[14px] font-bold text-[#132238]">Automatic Backup</p>
                <p className="text-[11.5px] font-medium text-[#60728B]">
                  {autoBackupEnabled ? 'Enabled' : 'Disabled'} · Local device storage
                </p>
              </div>
            </div>

            <LiquidGlassSwitch
              checked={autoBackupEnabled}
              onChange={onToggleAutoBackup}
              ariaLabel="Toggle Automatic Backup"
              disabled={!autoBackupSupported}
            />
          </div>

          {/* Status & Last Backup Summary Grid */}
          <div className="mt-3.5 grid grid-cols-2 gap-2">
            <div className="rounded-[18px] bg-white px-3 py-2.5">
              <p className="text-[11px] font-medium text-[#60728B]">Backup Status</p>
              <p
                className={`mt-0.5 flex items-center gap-1.5 text-[13px] font-bold ${
                  isProtected ? 'text-[#059669]' : 'text-[#B45309]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full ${
                    isProtected ? 'bg-[#10B981]' : 'bg-[#F59E0B]'
                  }`}
                />
                <span>{isProtected ? 'Protected' : 'Needs Attention'}</span>
              </p>
            </div>

            <div className="rounded-[18px] bg-white px-3 py-2.5">
              <p className="text-[11px] font-medium text-[#60728B]">Last Backup</p>
              <p className="mt-0.5 truncate text-[12.5px] font-bold text-[#132238]">
                {lastBackupAt ? formatBackupDateTime(lastBackupAt) : 'Not saved yet'}
              </p>
            </div>
          </div>

          <p className="mt-2.5 text-[11.5px] leading-snug text-[#60728B]">{backupStatusNote}</p>

          {/* Primary Restore Backup Action + History Toggle */}
          <div className="mt-3.5 flex items-center gap-2">
            <button
              type="button"
              disabled={!latestVersion}
              onClick={() => {
                onClose();
                onRestoreLatestBackup();
              }}
              className="ms-btn-primary inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-4 text-[13px] font-bold"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Restore Backup</span>
            </button>

            <button
              type="button"
              onClick={() => setShowHistory((prev) => !prev)}
              aria-expanded={showHistory}
              className="ms-btn-secondary inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-semibold"
            >
              <History className="h-4 w-4 text-[#5A6B82]" aria-hidden="true" />
              <span>History ({backupHistory.length})</span>
              {showHistory ? (
                <ChevronUp className="h-3.5 w-3.5 text-[#8797AC]" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 text-[#8797AC]" aria-hidden="true" />
              )}
            </button>
          </div>

          {/* Backup History List (up to 10 versions) */}
          {showHistory && (
            <div className="mt-3 pt-1">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-[12px] font-bold text-[#132238]">Backup History</p>
                <p className="text-[11px] font-medium text-[#60728B]">
                  Keeps latest 10 versions
                </p>
              </div>

              {backupHistory.length === 0 ? (
                <p className="rounded-[16px] bg-white px-3 py-3 text-center text-[12px] text-[#60728B]">
                  No local backups saved yet. Backups are created automatically whenever you save
                  dealers, bills, or payments.
                </p>
              ) : (
                <div className="max-h-[220px] space-y-1.5 overflow-y-auto pr-0.5">
                  {backupHistory.map((item, idx) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2.5 rounded-[16px] bg-white px-3 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="tabular-nums text-[12.5px] font-bold text-[#132238]">
                            v{item.versionNumber}
                          </span>
                          <span className="text-[11px] font-medium text-[#60728B]">
                            · {formatBackupReasonLabel(item.reason)}
                          </span>
                          {idx === 0 && (
                            <span className="text-[10.5px] font-bold text-[#059669]">
                              · Latest
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-[11px] text-[#60728B]">
                          {formatBackupDateTime(item.createdAt)} · {item.dealerCount} dealer
                          {item.dealerCount === 1 ? '' : 's'}, {item.totalRecords} record
                          {item.totalRecords === 1 ? '' : 's'}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onRestoreBackupVersion(item.id);
                        }}
                        className="ms-btn-secondary shrink-0 cursor-pointer rounded-full px-3 py-1.5 text-[11.5px] font-semibold"
                      >
                        Restore
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Honest Browser Storage Scope Notice */}
          <p className="mt-3 text-[11px] leading-snug text-[#7C8CA3]">
            Stored locally in this browser&apos;s IndexedDB. Clearing all browser site data will
            remove both ledger records and local automatic backups.
          </p>
        </div>

        {/* 4-Digit PIN Passcode Lock Panel */}
        <div className="ios-ivory-panel rounded-[24px] p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] ${
                  passcodeEnabled
                    ? 'bg-[var(--theme-accent-soft)] text-[var(--theme-accent-ink)]'
                    : 'bg-slate-200/70 text-[#475569]'
                }`}
              >
                <Lock className="h-[18px] w-[18px]" strokeWidth={2.2} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-[14px] font-bold text-[#132238]">4-Digit PIN Lock</p>
                <p className="text-[11.5px] font-medium text-[#60728B]">
                  {passcodeEnabled
                    ? passcodeHasRecovery
                      ? 'Active · Recovery word saved'
                      : 'Active · Required when opening app'
                    : 'Off · Protect dealer balances with a 4-digit PIN'}
                </p>
              </div>
            </div>

            <LiquidGlassSwitch
              checked={passcodeEnabled}
              onChange={(next) => {
                onClose();
                onTogglePasscode(next);
              }}
              ariaLabel="Toggle 4-Digit PIN Lock"
            />
          </div>

          {passcodeEnabled && (
            <div className="mt-3.5 space-y-3">
              <div>
                <p className="mb-1.5 text-[11.5px] font-semibold text-[#60728B]">
                  Auto-Lock When Away
                </p>
                <div
                  role="radiogroup"
                  aria-label="Auto-lock timing"
                  className="grid grid-cols-4 gap-1 rounded-[14px] bg-white p-1 shadow-[inset_0_0_0_1px_rgba(15,23,42,0.06)]"
                >
                  {(
                    [
                      { value: 0, label: 'Instant' },
                      { value: 1, label: '1 min' },
                      { value: 5, label: '5 min' },
                      { value: -1, label: 'Manual' },
                    ] as const
                  ).map((option) => {
                    const selected = autoLockMinutes === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => onChangeAutoLock(option.value)}
                        className={`min-h-[34px] cursor-pointer rounded-[10px] px-2 text-[11.5px] font-bold whitespace-nowrap transition-colors ${
                          selected
                            ? 'bg-[var(--theme-accent)] text-white shadow-xs'
                            : 'text-[#5A6B82] hover:bg-slate-50 hover:text-[#132238]'
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onChangePasscode();
                  }}
                  className="ms-btn-secondary flex min-h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 text-[12.5px] font-semibold"
                >
                  <KeyRound className="h-3.5 w-3.5 text-[#475569]" aria-hidden="true" />
                  <span>Change PIN</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onLockNow();
                  }}
                  className="ms-btn-primary flex min-h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 text-[12.5px] font-bold"
                >
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Lock Now</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Background Theme Presets */}
        <div className="ios-ivory-panel rounded-[24px] p-4">
          <div className="mb-3 flex items-center gap-2">
            <Palette className="h-4 w-4 text-[#132238]" aria-hidden="true" />
            <p className="text-[12.5px] font-bold text-[#132238]">Background Theme</p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {APP_THEMES.map((preset) => {
              const selected = activeTheme === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onChangeTheme(preset.id)}
                  aria-pressed={selected}
                  className={`flex cursor-pointer items-center gap-2 rounded-[16px] px-2.5 py-2.5 text-left transition-all duration-150 active:scale-[0.97] ${
                    selected
                      ? 'bg-white shadow-[0_6px_16px_-6px_rgba(15,23,42,0.16)] ring-1 ring-[#0F172A]/12'
                      : 'bg-[#F8FAFC] hover:bg-white'
                  }`}
                >
                  <span
                    style={{
                      backgroundColor: preset.swatch,
                      backgroundImage: preset.swatchGradient,
                      borderColor: preset.borderSwatch,
                    }}
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border shadow-2xs"
                  >
                    {selected && (
                      <Check
                        style={{ color: preset.checkColor }}
                        className="h-3.5 w-3.5"
                        strokeWidth={3}
                        aria-hidden="true"
                      />
                    )}
                  </span>
                  <span className="text-[11.5px] leading-[1.15] font-semibold tracking-[-0.015em] text-[#0F172A] sm:text-[12px]">
                    {preset.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* In-App PWA Install (iOS & Android) Section */}
        <div className="ios-ivory-panel rounded-[22px] p-4">
          <div className="mb-3 flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-[#EFF6FF] text-[#1D4ED8]">
              <Smartphone className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[14px] font-bold text-[#132238]">Install App (iOS &amp; Android)</p>
              <p className="text-[11.5px] text-[#60728B]">
                Add to Home Screen for full-screen offline use
              </p>
            </div>
          </div>
          <PWAInstallGuidePanel compact onFeedback={onInstallFeedback} />
        </div>

        {/* Smart Print / Save PDF Statement */}
        <button
          type="button"
          onClick={() => {
            onClose();
            onPrintStatement();
          }}
          className="ios-row-surface flex min-h-[60px] w-full cursor-pointer items-center gap-3.5 rounded-[22px] px-4 py-3 text-left transition-transform active:scale-[0.98]"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-[#FDF1D6] text-[#B45309]">
            <Printer className="h-[18px] w-[18px]" strokeWidth={2.2} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-semibold text-[#132238]">Print / Save PDF Statement</p>
            <p className="mt-0.5 text-[11.5px] leading-snug text-[#60728B]">
              {activeDealerName
                ? `Preview clean A4 ledger for ${activeDealerName}`
                : 'Preview clean A4 shop payables statement'}
            </p>
          </div>
        </button>

        {/* Optional Emergency Manual File Backup (Collapsed by Default) */}
        <div className="ios-row-surface rounded-[22px] px-4 py-3">
          <button
            type="button"
            onClick={() => setShowEmergencyTools((prev) => !prev)}
            aria-expanded={showEmergencyTools}
            className="flex w-full cursor-pointer items-center justify-between gap-3 text-left"
          >
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-[#5A6B82]">
                Emergency File Backup (Optional)
              </p>
              <p className="text-[11px] text-[#7C8CA3]">
                For transferring data to another phone or keeping an offline copy
              </p>
            </div>
            {showEmergencyTools ? (
              <ChevronUp className="h-4 w-4 shrink-0 text-[#8797AC]" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0 text-[#8797AC]" aria-hidden="true" />
            )}
          </button>

          {showEmergencyTools && (
            <div className="mt-3 grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  onExportJson();
                  onClose();
                }}
                className="ms-btn-secondary flex min-h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 text-[12px] font-semibold"
              >
                <Download className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
                <span>Export JSON</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onTriggerRestoreJson();
                }}
                className="ms-btn-secondary flex min-h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 text-[12px] font-semibold"
              >
                <Upload className="h-3.5 w-3.5 text-[#059669]" aria-hidden="true" />
                <span>Import JSON</span>
              </button>
            </div>
          )}
        </div>

        {/* Load Demo Data (only when empty) */}
        {isEmpty && (
          <button
            type="button"
            onClick={() => {
              onLoadDemoData();
              onClose();
            }}
            className="ms-btn-primary flex min-h-[58px] w-full cursor-pointer items-center gap-3.5 rounded-[22px] px-4 py-3 text-left"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-white/15 text-[#93C5FD]">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-bold text-white">Load Demo Data</p>
              <p className="text-[12px] text-white/75">Populate sample toy &amp; gift suppliers</p>
            </div>
          </button>
        )}
      </div>
    </BottomSheetFrame>
  );
}

/* ===================== GLOBAL SEARCH SHEET ===================== */

interface SearchSheetProps {
  summaries: DealerSummary[];
  entries: LedgerEntry[];
  privacyMasked: boolean;
  onSelectDealer: (dealerId: string) => void;
  onClose: () => void;
}

export function SearchSheet({
  summaries,
  entries,
  privacyMasked,
  onSelectDealer,
  onClose,
}: SearchSheetProps) {
  const [query, setQuery] = useState('');

  const dealerMap = useMemo(() => {
    const map = new Map<string, Dealer>();
    for (const s of summaries) map.set(s.dealer.id, s.dealer);
    return map;
  }, [summaries]);

  const q = query.trim().toLowerCase();

  const matchingDealers = useMemo(() => {
    if (!q) return summaries.slice(0, 5);
    return summaries
      .filter((s) =>
        [s.dealer.name, s.dealer.contactPerson, s.dealer.phone, s.dealer.cityNotes]
          .join(' ')
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 6);
  }, [summaries, q]);

  const matchingEntries = useMemo(() => {
    if (!q) return [];
    return entries
      .filter((entry) => {
        const dealer = dealerMap.get(entry.dealerId);
        return [
          dealer?.name ?? '',
          entry.notes,
          entry.type === 'bill' ? entry.invoiceNumber : `${entry.paymentMode} ${entry.reference}`,
        ]
          .join(' ')
          .toLowerCase()
          .includes(q);
      })
      .slice(0, 6);
  }, [entries, dealerMap, q]);

  return (
    <BottomSheetFrame title="Search Ledger" onClose={onClose}>
      <div className="space-y-4">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8797AC]"
            aria-hidden="true"
          />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Dealer, bill #, UPI, note..."
            className="h-11 w-full rounded-full bg-[#F8FAFC] pl-11 pr-4 text-[14px] text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-[#F1F5F9] focus:outline-none"
          />
        </div>

        {matchingDealers.length > 0 && (
          <div>
            <p className="mb-2 pl-1 text-[12px] font-semibold text-[#64748B]">Dealers</p>
            <div className="space-y-2">
              {matchingDealers.map((item) => (
                <button
                  key={item.dealer.id}
                  type="button"
                  onClick={() => {
                    onSelectDealer(item.dealer.id);
                    onClose();
                  }}
                  className="ios-row-surface flex w-full cursor-pointer items-center justify-between gap-2 rounded-[20px] px-4 py-3 text-left active:scale-[0.98]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-semibold text-[#0F172A]">
                      {item.dealer.name}
                    </p>
                    <p className="truncate text-[12px] text-[#64748B]">
                      {item.dealer.phone || 'No phone'}
                    </p>
                  </div>
                  <span
                    className={`tabular-nums font-display text-[13.5px] font-bold ${
                      item.remainingBalance > 0.005 ? 'text-[#DC2626]' : 'text-[#059669]'
                    }`}
                  >
                    {formatMaskedINR(item.remainingBalance, privacyMasked)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {matchingEntries.length > 0 && (
          <div>
            <p className="mb-2 pl-1 text-[12px] font-semibold text-[#64748B]">
              Matching Transactions
            </p>
            <div className="space-y-2">
              {matchingEntries.map((entry) => {
                const dealer = dealerMap.get(entry.dealerId);
                if (!dealer) return null;
                const isBill = entry.type === 'bill';
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => {
                      onSelectDealer(dealer.id);
                      onClose();
                    }}
                    className="ios-row-surface flex w-full cursor-pointer items-center justify-between gap-2 rounded-[20px] px-4 py-3 text-left active:scale-[0.98]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-semibold text-[#0F172A]">
                        {dealer.name}
                      </p>
                      <p className="truncate text-[12px] text-[#64748B]">
                        {formatDisplayDate(entry.date)} ·{' '}
                        {isBill
                          ? entry.invoiceNumber || entry.notes || 'Bill'
                          : formatPaymentModeLabel(entry.paymentMode)}
                      </p>
                    </div>
                    <span
                      className={`tabular-nums font-display text-[13.5px] font-bold ${
                        isBill ? 'text-[#DC2626]' : 'text-[#059669]'
                      }`}
                    >
                      {formatMaskedINR(
                        entry.amount,
                        privacyMasked,
                        'regular',
                        isBill ? '+' : '-'
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {q && matchingDealers.length === 0 && matchingEntries.length === 0 && (
          <p className="py-6 text-center text-[13px] text-[#60728B]">
            No matching dealers or entries found.
          </p>
        )}
      </div>
    </BottomSheetFrame>
  );
}

/* ===================== CONFIRMATION SHEET ===================== */

interface ConfirmSheetProps {
  title: string;
  message: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmSheet({
  title,
  message,
  confirmLabel,
  destructive = false,
  onConfirm,
  onClose,
}: ConfirmSheetProps) {
  return (
    <BottomSheetFrame title={title} onClose={onClose}>
      <p className="text-[14px] leading-relaxed text-[#5A6B82]">{message}</p>
      <div className="mt-5 flex flex-col gap-2.5">
        <button
          type="button"
          onClick={onConfirm}
          className={`min-h-[48px] w-full cursor-pointer rounded-full px-5 text-[14px] font-bold ${
            destructive ? 'ms-btn-coral' : 'ms-btn-primary'
          }`}
        >
          {confirmLabel}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="ms-btn-secondary min-h-[46px] w-full cursor-pointer rounded-full px-5 text-[14px] font-semibold"
        >
          Cancel
        </button>
      </div>
    </BottomSheetFrame>
  );
}

/* ===================== RESTORE BACKUP CONFIRMATION SHEET ===================== */

interface RestoreConfirmSheetProps {
  sourceLabel: string;
  subtitle?: string;
  versionNumber?: number;
  backup: BackupPayload;
  currentDealerCount: number;
  currentEntryCount: number;
  isAutomaticRecovery?: boolean;
  recoveryNotice?: string;
  onConfirmRestore: () => void;
  onClose: () => void;
}

export function RestoreConfirmSheet({
  sourceLabel,
  subtitle = 'Validated M.S. Toys & Gifts backup',
  versionNumber,
  backup,
  currentDealerCount,
  currentEntryCount,
  isAutomaticRecovery = false,
  recoveryNotice,
  onConfirmRestore,
  onClose,
}: RestoreConfirmSheetProps) {
  const hasCurrentData = currentDealerCount > 0 || currentEntryCount > 0;
  const billCount =
    backup.counts?.bills ?? backup.entries.filter((e) => e.type === 'bill').length;
  const paymentCount =
    backup.counts?.payments ?? backup.entries.filter((e) => e.type === 'payment').length;

  return (
    <BottomSheetFrame
      title={isAutomaticRecovery ? 'Recover Ledger Data?' : 'Restore Backup?'}
      subtitle={subtitle}
      onClose={onClose}
    >
      <div className="space-y-3.5">
        {recoveryNotice && (
          <div className="rounded-[20px] bg-[#FFFBEB] p-3.5">
            <p className="text-[12.5px] font-bold text-[#92400E]">Automatic Recovery Available</p>
            <p className="mt-1 text-[12px] leading-snug text-[#78350F]">{recoveryNotice}</p>
          </div>
        )}

        {/* Validated Backup Details */}
        <div className="ios-ivory-panel rounded-[24px] p-4">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-[#ECFDF5] text-[#059669]">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13.5px] font-bold text-[#0F172A]">{sourceLabel}</p>
              <p className="mt-0.5 text-[11.5px] font-medium text-[#64748B]">
                Saved: {formatBackupDateTime(backup.exportedAt)}
                {versionNumber !== undefined ? ` · Version v${versionNumber}` : ` · Format v${backup.version}`}
              </p>
            </div>
          </div>

          <div className="mt-3.5 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-[16px] bg-white px-2 py-2.5">
              <p className="tabular-nums font-display text-[17px] font-bold text-[#0F172A]">
                {backup.dealers.length}
              </p>
              <p className="text-[11px] font-medium text-[#64748B]">Dealers</p>
            </div>
            <div className="rounded-[16px] bg-white px-2 py-2.5">
              <p className="tabular-nums font-display text-[17px] font-bold text-[#DC2626]">
                {billCount}
              </p>
              <p className="text-[11px] font-medium text-[#64748B]">Bills</p>
            </div>
            <div className="rounded-[16px] bg-white px-2 py-2.5">
              <p className="tabular-nums font-display text-[17px] font-bold text-[#059669]">
                {paymentCount}
              </p>
              <p className="text-[11px] font-medium text-[#60728B]">Payments</p>
            </div>
          </div>
          <p className="mt-2.5 text-center text-[11.5px] font-medium text-[#60728B]">
            Total {backup.entries.length} transaction record
            {backup.entries.length === 1 ? '' : 's'} verified &amp; ready to restore
          </p>
        </div>

        {/* Automatic Local Pre-Restore Snapshot Protection Notice */}
        {hasCurrentData && !isAutomaticRecovery && (
          <div className="rounded-[20px] bg-[#F8FAFC] p-3.5">
            <p className="text-[12.5px] font-bold text-[#132238]">
              Current data is protected ({currentDealerCount} dealer
              {currentDealerCount === 1 ? '' : 's'}, {currentEntryCount} record
              {currentEntryCount === 1 ? '' : 's'})
            </p>
            <p className="mt-1 text-[12px] leading-snug text-[#60728B]">
              A local safety snapshot of your current ledger will be saved automatically in Backup
              History before restoring.
            </p>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-col gap-2.5 pt-1">
          <button
            type="button"
            onClick={onConfirmRestore}
            className="ms-btn-primary min-h-[48px] w-full cursor-pointer rounded-full px-5 text-[14px] font-bold"
          >
            {isAutomaticRecovery ? 'Restore Latest Backup' : 'Confirm & Restore Backup'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="ms-btn-secondary min-h-[46px] w-full cursor-pointer rounded-full px-5 text-[14px] font-semibold"
          >
            {isAutomaticRecovery ? 'Dismiss' : 'Cancel'}
          </button>
        </div>
      </div>
    </BottomSheetFrame>
  );
}

/* ===================== PDF STATEMENT PREVIEW SHEET ===================== */

interface StatementPreviewSheetProps {
  activeDealerSummary: DealerSummary | null;
  allSummaries: DealerSummary[];
  totals: DashboardTotals;
  pageSize: PdfPageSize;
  onChangePageSize: (size: PdfPageSize) => void;
  onPrintNow: () => void;
  onFeedback?: (text: string, tone?: 'success' | 'error' | 'neutral') => void;
  onClose: () => void;
}

export function StatementPreviewSheet({
  activeDealerSummary,
  allSummaries,
  totals,
  pageSize,
  onChangePageSize,
  onPrintNow,
  onFeedback,
  onClose,
}: StatementPreviewSheetProps) {
  const [sharingFile, setSharingFile] = useState(false);
  const statementDate = formatDisplayDate(getTodayISO());
  const standaloneIOS = isIOSStandaloneMode();
  const isA5 = pageSize === 'A5';
  const sortedAll = useMemo(
    () => [...allSummaries].sort((a, b) => b.remainingBalance - a.remainingBalance),
    [allSummaries]
  );

  async function handleShareOrDownload() {
    if (sharingFile) return;
    setSharingFile(true);
    try {
      const result = await shareOrDownloadStatementHtml({
        activeDealerSummary,
        allSummaries,
        totals,
        pageSize,
      });
      if (result === 'shared') {
        onFeedback?.(`✓ ${pageSize} statement ready to Print or Save`, 'success');
      } else if (result === 'downloaded') {
        onFeedback?.(`✓ ${pageSize} statement file saved`, 'success');
      }
    } catch {
      onFeedback?.('Could not export statement file.', 'error');
    } finally {
      setSharingFile(false);
    }
  }

  return (
    <BottomSheetFrame
      title="PDF Statement Preview"
      subtitle={
        activeDealerSummary
          ? `${activeDealerSummary.dealer.name} · ${statementDate}`
          : `All Dealers Payables · ${statementDate}`
      }
      maxWidthClass="max-w-[660px]"
      onClose={onClose}
    >
      <div className="space-y-4">
        {/* Paper Size Selector: A4 or A5 */}
        <div className="flex items-center justify-between gap-2 rounded-[16px] bg-[#F8FAFC] p-1.5">
          <span className="pl-2 text-[12px] font-semibold text-[#5A6B82]">
            PDF Size
          </span>
          <div
            role="radiogroup"
            aria-label="PDF paper size"
            className="inline-flex items-center gap-1 rounded-full bg-white p-0.5 shadow-xs ring-1 ring-slate-200/70"
          >
            {(
              [
                { id: 'A4' as const, label: 'A4', hint: '210×297 mm' },
                { id: 'A5' as const, label: 'A5', hint: '148×210 mm' },
              ] as const
            ).map((opt) => {
              const active = pageSize === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onChangePageSize(opt.id)}
                  className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full px-3 text-[12px] font-bold transition-colors whitespace-nowrap focus:outline-none ${
                    active
                      ? 'bg-[#132238] text-white shadow-xs'
                      : 'text-[#4B5E78] hover:text-[#132238]'
                  }`}
                >
                  <span>{opt.label}</span>
                  <span
                    className={`hidden text-[10.5px] font-medium sm:inline ${
                      active ? 'text-white/75' : 'text-[#8797AC]'
                    }`}
                  >
                    {opt.hint}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Clean Paper Preview Card */}
        <div
          className={`rounded-[24px] bg-white shadow-[0_8px_24px_-10px_rgba(15,23,42,0.08)] transition-all duration-200 ${
            isA5 ? 'mx-auto max-w-[440px] p-3.5 sm:p-4' : 'p-4 sm:p-5'
          }`}
        >
          {/* Statement Brand Header with Original Logo */}
          <div className="flex items-start justify-between gap-3 border-b border-[#E2ECF7] pb-3.5">
            <div className="min-w-0">
              <img
                src={BRAND_LOGO_PATH}
                alt="M.S. Toys & Gifts"
                referrerPolicy="no-referrer"
                className={`w-auto object-contain object-left ${
                  isA5 ? 'h-[26px] max-w-[165px]' : 'h-[32px] max-w-[205px]'
                }`}
              />
              <p className="mt-1 text-[11.5px] font-medium text-[#60728B]">
                {activeDealerSummary
                  ? 'Dealer Account Statement'
                  : 'Wholesale Dealer Payables Statement'}
              </p>
            </div>
            <div className="shrink-0 text-right text-[11.5px] text-[#60728B]">
              <p className="font-semibold text-[#132238]">{statementDate}</p>
              <p>INR (₹) · {pageSize}</p>
            </div>
          </div>

          {activeDealerSummary ? (
            <>
              <div className="ios-ivory-panel mt-3.5 grid grid-cols-3 gap-2.5 rounded-[18px] p-3">
                <div>
                  <p className="text-[10.5px] font-medium text-[#60728B]">Total Billed</p>
                  <p className="tabular-nums font-display mt-0.5 text-[14px] font-bold text-[#132238]">
                    {formatINR(activeDealerSummary.totalBilled)}
                  </p>
                </div>
                <div>
                  <p className="text-[10.5px] font-medium text-[#60728B]">Total Paid</p>
                  <p className="tabular-nums font-display mt-0.5 text-[14px] font-bold text-[#059669]">
                    {formatINR(activeDealerSummary.totalPaid)}
                  </p>
                </div>
                <div>
                  <p className="text-[10.5px] font-medium text-[#60728B]">Remaining</p>
                  <p
                    className={`tabular-nums font-display mt-0.5 text-[14px] font-bold ${
                      activeDealerSummary.remainingBalance > 0.005
                        ? 'text-[#DC2626]'
                        : 'text-[#059669]'
                    }`}
                  >
                    {formatINR(activeDealerSummary.remainingBalance)}
                  </p>
                </div>
              </div>

              <div className="mt-3.5 overflow-x-auto">
                <table className="w-full min-w-[440px] border-collapse text-left text-[12px]">
                  <thead>
                    <tr className="text-[11px] font-semibold text-[#64748B]">
                      <th className="py-2 pr-2">Date</th>
                      <th className="py-2 px-2">Particulars</th>
                      <th className="py-2 px-2 text-right">Bill (+₹)</th>
                      <th className="py-2 px-2 text-right">Paid (-₹)</th>
                      <th className="py-2 pl-2 text-right">Balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {activeDealerSummary.rows.map((row) => {
                      let label = 'Opening Balance';
                      if (row.kind === 'bill' && row.entry?.type === 'bill') {
                        label = row.entry.invoiceNumber
                          ? `Bill #${row.entry.invoiceNumber}`
                          : 'Purchase Bill';
                      } else if (row.kind === 'payment' && row.entry?.type === 'payment') {
                        label = `Payment (${formatPaymentModeLabel(row.entry.paymentMode)})`;
                      }
                      return (
                        <tr key={row.id}>
                          <td className="tabular-nums whitespace-nowrap py-2 pr-2 text-[#64748B]">
                            {formatDisplayDate(row.date)}
                          </td>
                          <td className="py-2 px-2 font-medium text-[#0F172A]">{label}</td>
                          <td className="tabular-nums whitespace-nowrap py-2 px-2 text-right text-[#DC2626]">
                            {row.kind !== 'payment' ? formatINR(row.amount) : '—'}
                          </td>
                          <td className="tabular-nums whitespace-nowrap py-2 px-2 text-right text-[#059669]">
                            {row.kind === 'payment' ? formatINR(row.amount) : '—'}
                          </td>
                          <td className="tabular-nums whitespace-nowrap py-2 pl-2 text-right font-semibold text-[#0F172A]">
                            {formatINR(row.runningBalance)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <>
              <div className="ios-ivory-panel mt-3.5 grid grid-cols-3 gap-2.5 rounded-[18px] p-3">
                <div>
                  <p className="text-[10.5px] font-medium text-[#64748B]">Total Payable</p>
                  <p className="tabular-nums font-display mt-0.5 text-[14px] font-bold text-[#DC2626]">
                    {formatINR(totals.totalRemainingPayable)}
                  </p>
                </div>
                <div>
                  <p className="text-[10.5px] font-medium text-[#64748B]">Total Billed</p>
                  <p className="tabular-nums font-display mt-0.5 text-[14px] font-bold text-[#0F172A]">
                    {formatINR(totals.totalBillsAmount)}
                  </p>
                </div>
                <div>
                  <p className="text-[10.5px] font-medium text-[#64748B]">Total Paid</p>
                  <p className="tabular-nums font-display mt-0.5 text-[14px] font-bold text-[#059669]">
                    {formatINR(totals.totalPaidAmount)}
                  </p>
                </div>
              </div>

              <div className="mt-3.5 overflow-x-auto">
                <table className="w-full min-w-[440px] border-collapse text-left text-[12px]">
                  <thead>
                    <tr className="text-[11px] font-semibold text-[#64748B]">
                      <th className="py-2 pr-2">Dealer</th>
                      <th className="py-2 px-2 text-right">Billed</th>
                      <th className="py-2 px-2 text-right">Paid</th>
                      <th className="py-2 pl-2 text-right">Pending</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {sortedAll.map((s) => (
                      <tr key={s.dealer.id}>
                        <td className="py-2 pr-2 font-medium text-[#0F172A]">{s.dealer.name}</td>
                        <td className="tabular-nums whitespace-nowrap py-2 px-2 text-right text-[#475569]">
                          {formatINR(s.totalBilled)}
                        </td>
                        <td className="tabular-nums whitespace-nowrap py-2 px-2 text-right text-[#059669]">
                          {formatINR(s.totalPaid)}
                        </td>
                        <td
                          className={`tabular-nums whitespace-nowrap py-2 pl-2 text-right font-semibold ${
                            s.remainingBalance > 0.005 ? 'text-[#DC2626]' : 'text-[#059669]'
                          }`}
                        >
                          {formatINR(s.remainingBalance)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {standaloneIOS && (
          <p className="px-1 text-center text-[11.5px] leading-snug text-[#60728B]">
            On iPhone Home Screen mode, tap <strong>Share / Save File</strong> then choose{' '}
            <strong>Print</strong> or <strong>Save to Files</strong>.
          </p>
        )}

        {/* Print / Save PDF & Share Action Bar */}
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={onPrintNow}
            className="ms-btn-primary inline-flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-[14px] font-bold"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>Print / Save {pageSize} PDF</span>
          </button>
          <button
            type="button"
            onClick={() => void handleShareOrDownload()}
            disabled={sharingFile}
            className="ms-btn-secondary inline-flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-[14px] font-semibold disabled:opacity-60"
          >
            <Share className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
            <span>{sharingFile ? 'Preparing...' : 'Share / Save File'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="ms-btn-secondary min-h-[46px] cursor-pointer rounded-full px-5 text-[14px] font-semibold sm:w-auto"
          >
            Close
          </button>
        </div>
      </div>
    </BottomSheetFrame>
  );
}
