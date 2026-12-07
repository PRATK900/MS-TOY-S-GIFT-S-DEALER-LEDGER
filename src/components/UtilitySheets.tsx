import { type FormEvent, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  MessageCircle,
  Palette,
  Printer,
  Search,
  Share,
  Smartphone,
  Sparkles,
  Upload,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { DashboardTotals, Dealer, DealerSummary, LedgerEntry } from '../types/ledger';
import { APP_THEMES, type AppThemeId } from '../types/theme';
import {
  buildShopPayablesSummaryText,
  buildWhatsAppSummaryText,
  buildWhatsAppUrl,
  formatDisplayDate,
  formatMaskedINR,
  formatPaymentModeLabel,
  getAvatarTone,
  getDealerInitials,
  roundCurrency,
} from '../utils/ledgerMath';
import { BottomSheetFrame } from './KeypadSheets';

const fieldClass =
  'h-11 w-full rounded-2xl border border-[var(--app-border)] bg-[var(--app-subtle-surface)] px-3.5 text-[14px] text-[#1A2433] placeholder:text-[#94A3B8] focus:border-[#203451] focus:bg-white focus:outline-none';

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
      <form onSubmit={handleSubmit} className="space-y-3">
        {error && (
          <div className="flex items-center gap-2 rounded-2xl bg-[#FFF1F2] px-3.5 py-2.5 text-[12px] font-semibold text-[#E11D48]">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div>
          <label
            htmlFor="dlr-name"
            className="mb-1 block text-[11px] font-semibold text-[#64748B] uppercase"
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
              className="mb-1 block text-[11px] font-semibold text-[#64748B] uppercase"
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
              className="mb-1 block text-[11px] font-semibold text-[#64748B] uppercase"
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
            className="mb-1 block text-[11px] font-semibold text-[#64748B] uppercase"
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
            className="mb-1 block text-[11px] font-semibold text-[#64748B] uppercase"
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
          className="ios-btn-navy mt-2 inline-flex min-h-[52px] w-full items-center justify-center rounded-full px-6 text-[15px] font-bold transition-transform active:scale-[0.98]"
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
        <div className="rounded-[22px] border border-[var(--app-border)] bg-[var(--app-subtle-surface)] p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold text-[#64748B] uppercase">
                Full Shop Payables
              </p>
              <p className="font-display tabular-nums mt-0.5 text-[22px] font-bold text-[#1A2433]">
                {formatMaskedINR(totals.totalRemainingPayable, privacyMasked, 'hero')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleCopy('shop', shopText, '✓ Shop payables summary copied')}
              className="ios-btn-navy inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 text-[12px] font-bold transition-transform active:scale-95"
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
          <p className="mb-2 text-[11px] font-semibold text-[#94A3B8] uppercase">
            Share by Dealer
          </p>
          {sortedDealers.length === 0 ? (
            <p className="py-4 text-center text-[13px] text-[#64748B]">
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
                    className="flex items-center justify-between gap-2.5 rounded-2xl border border-[var(--app-border)] bg-white p-3"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${getAvatarTone(
                          item.dealer.id
                        )}`}
                      >
                        {getDealerInitials(item.dealer.name)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-bold text-[#1A2433]">
                          {item.dealer.name}
                        </p>
                        <p
                          className={`tabular-nums text-[12px] font-semibold ${
                            isPending ? 'text-[#E11D48]' : 'text-[#10B981]'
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
                        className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--app-border)] bg-[var(--app-subtle-surface)] text-[#203451] active:scale-95"
                      >
                        {isCopied ? (
                          <Check className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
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
                          className="flex h-9 w-9 items-center justify-center rounded-full bg-[#ECFDF5] text-[#059669] active:scale-95"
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

/* ===================== DATA, BACKUP, THEMES & PWA INSTALL SHEET ===================== */

interface BackupSettingsSheetProps {
  isEmpty: boolean;
  dealerCount: number;
  entryCount: number;
  activeDealerName?: string | null;
  activeTheme: AppThemeId;
  lastBackupAt?: string | null;
  showBackupReminder?: boolean;
  onChangeTheme: (theme: AppThemeId) => void;
  onExportJson: () => void;
  onTriggerRestoreJson: () => void;
  onPrintStatement: () => void;
  onLoadDemoData: () => void;
  onClose: () => void;
}

export function BackupSettingsSheet({
  isEmpty,
  dealerCount,
  entryCount,
  activeDealerName,
  activeTheme,
  lastBackupAt = null,
  showBackupReminder = false,
  onChangeTheme,
  onExportJson,
  onTriggerRestoreJson,
  onPrintStatement,
  onLoadDemoData,
  onClose,
}: BackupSettingsSheetProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  return (
    <BottomSheetFrame
      title="Settings & Backup"
      subtitle={`${dealerCount} dealers · ${entryCount} entries stored on device`}
      onClose={onClose}
    >
      <div className="space-y-3">
        {/* Background Theme Presets */}
        <div className="rounded-[22px] border border-[var(--app-border)] bg-[var(--app-subtle-surface)] p-3.5">
          <div className="mb-2.5 flex items-center gap-2">
            <Palette className="h-4 w-4 text-[#203451]" aria-hidden="true" />
            <p className="text-[12px] font-bold tracking-wide text-[#1A2433] uppercase">
              Background Theme
            </p>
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
                  className={`flex items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-left transition-all duration-150 active:scale-[0.97] ${
                    selected
                      ? 'border-[#203451] bg-white shadow-xs ring-1 ring-[#203451]/15'
                      : 'border-[var(--app-border)] bg-white/80 hover:bg-white'
                  }`}
                >
                  <span
                    style={{
                      backgroundColor: preset.swatch,
                      borderColor: preset.borderSwatch,
                    }}
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border shadow-2xs"
                  >
                    {selected && (
                      <Check className="h-3.5 w-3.5 text-[#203451]" strokeWidth={3} aria-hidden="true" />
                    )}
                  </span>
                  <span className="truncate text-[12px] font-bold text-[#1A2433]">
                    {preset.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* In-App PWA Install / iPhone Home Screen Section */}
        {!isInstalled && (
          <div className="rounded-[22px] border border-[var(--app-border)] bg-[var(--app-subtle-surface)] p-4">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#203451] text-white">
                <Smartphone className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-bold text-[#1A2433]">
                  Install on Home Screen
                </p>
                <p className="mt-0.5 text-[12px] text-[#64748B]">
                  Runs full-screen like a native iPhone app with offline access.
                </p>

                {isInstallable ? (
                  <button
                    type="button"
                    onClick={() => void install()}
                    className="ios-btn-navy mt-3 inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-4 text-[12px] font-bold"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Install App</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowIOSGuide((prev) => !prev)}
                      className="mt-2.5 inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[var(--app-border)] bg-white px-3.5 text-[12px] font-bold text-[#203451] shadow-2xs"
                    >
                      <Share className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {showIOSGuide
                          ? 'Hide iPhone Steps'
                          : isIOS
                            ? 'How to Add on iPhone'
                            : 'iPhone Install Steps'}
                      </span>
                    </button>

                    {showIOSGuide && (
                      <ol className="mt-2.5 space-y-1 text-[12px] leading-relaxed text-[#475569]">
                        <li>
                          1. Tap the <strong>Share</strong> icon in Safari&apos;s bottom bar.
                        </li>
                        <li>
                          2. Scroll and tap <strong>Add to Home Screen</strong>.
                        </li>
                        <li>
                          3. Tap <strong>Add</strong> to launch full-screen anytime.
                        </li>
                      </ol>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Export Backup */}
        <button
          type="button"
          onClick={() => {
            onExportJson();
            onClose();
          }}
          className="flex min-h-[56px] w-full items-center gap-3.5 rounded-[22px] border border-[var(--app-border)] bg-white px-4 py-3 text-left transition-transform active:scale-[0.98]"
        >
          <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--app-subtle-surface)] text-[#203451]">
            <Download className="h-4 w-4" aria-hidden="true" />
            {showBackupReminder && (
              <span
                aria-hidden="true"
                className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-[#F59E0B] ring-2 ring-white"
              />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="text-[14px] font-bold text-[#1A2433]">Export Backup (.json)</p>
              {showBackupReminder && (
                <span className="rounded-full bg-[#FEF3C7] px-2 py-[1px] text-[10px] font-bold text-[#B45309]">
                  7+ days
                </span>
              )}
            </div>
            <p className="text-[12px] text-[#64748B]">
              {lastBackupAt
                ? `Last saved ${formatDisplayDate(lastBackupAt.slice(0, 10))}`
                : 'Save a copy of all dealers & bills'}
            </p>
          </div>
        </button>

        {/* Restore Backup */}
        <button
          type="button"
          onClick={() => {
            onClose();
            onTriggerRestoreJson();
          }}
          className="flex min-h-[56px] w-full items-center gap-3.5 rounded-[22px] border border-[var(--app-border)] bg-white px-4 py-3 text-left transition-transform active:scale-[0.98]"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--app-subtle-surface)] text-[#203451]">
            <Upload className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-bold text-[#1A2433]">Restore Backup (.json)</p>
            <p className="text-[12px] text-[#64748B]">Import saved shop records from a file</p>
          </div>
        </button>

        {/* Smart Print / Save PDF Statement */}
        <button
          type="button"
          onClick={() => {
            onClose();
            window.setTimeout(() => onPrintStatement(), 120);
          }}
          className="flex min-h-[56px] w-full items-center gap-3.5 rounded-[22px] border border-[var(--app-border)] bg-white px-4 py-3 text-left transition-transform active:scale-[0.98]"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--app-subtle-surface)] text-[#203451]">
            <Printer className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-bold text-[#1A2433]">Print / Save PDF Statement</p>
            <p className="text-[12px] text-[#64748B]">
              {activeDealerName
                ? `Clean A4 ledger for ${activeDealerName}`
                : 'Clean A4 shop payables statement'}
            </p>
          </div>
        </button>

        {/* Load Demo Data (only when empty) */}
        {isEmpty && (
          <button
            type="button"
            onClick={() => {
              onLoadDemoData();
              onClose();
            }}
            className="ios-btn-navy flex min-h-[56px] w-full items-center gap-3.5 rounded-[22px] px-4 py-3 text-left transition-transform active:scale-[0.98]"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-white">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-bold">Load Demo Data</p>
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
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]"
            aria-hidden="true"
          />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Dealer, bill #, UPI, note..."
            className="h-11 w-full rounded-full border border-[var(--app-border)] bg-[var(--app-subtle-surface)] pl-10 pr-4 text-[14px] text-[#1A2433] placeholder:text-[#94A3B8] focus:border-[#203451] focus:bg-white focus:outline-none"
          />
        </div>

        {matchingDealers.length > 0 && (
          <div>
            <p className="mb-2 text-[11px] font-semibold text-[#94A3B8] uppercase">Dealers</p>
            <div className="space-y-1.5">
              {matchingDealers.map((item) => (
                <button
                  key={item.dealer.id}
                  type="button"
                  onClick={() => {
                    onSelectDealer(item.dealer.id);
                    onClose();
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-2xl border border-[var(--app-border)] bg-[var(--app-subtle-surface)] px-3.5 py-2.5 text-left active:scale-[0.98]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-bold text-[#1A2433]">
                      {item.dealer.name}
                    </p>
                    <p className="truncate text-[11px] text-[#64748B]">
                      {item.dealer.phone || 'No phone'}
                    </p>
                  </div>
                  <span
                    className={`tabular-nums text-[13px] font-bold ${
                      item.remainingBalance > 0.005 ? 'text-[#E11D48]' : 'text-[#10B981]'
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
            <p className="mb-2 text-[11px] font-semibold text-[#94A3B8] uppercase">
              Matching Transactions
            </p>
            <div className="space-y-1.5">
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
                    className="flex w-full items-center justify-between gap-2 rounded-2xl border border-[var(--app-border)] bg-[var(--app-subtle-surface)] px-3.5 py-2.5 text-left active:scale-[0.98]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-bold text-[#1A2433]">
                        {dealer.name}
                      </p>
                      <p className="truncate text-[11px] text-[#64748B]">
                        {formatDisplayDate(entry.date)} ·{' '}
                        {isBill
                          ? entry.invoiceNumber || entry.notes || 'Bill'
                          : formatPaymentModeLabel(entry.paymentMode)}
                      </p>
                    </div>
                    <span
                      className={`tabular-nums text-[13px] font-bold ${
                        isBill ? 'text-[#E11D48]' : 'text-[#10B981]'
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
          <p className="py-6 text-center text-[13px] text-[#64748B]">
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
      <p className="text-[14px] leading-relaxed text-[#475569]">{message}</p>
      <div className="mt-5 flex flex-col gap-2">
        <button
          type="button"
          onClick={onConfirm}
          className={`min-h-[48px] w-full rounded-full px-5 text-[14px] font-bold text-white transition-transform active:scale-[0.98] ${
            destructive ? 'bg-[#E11D48]' : 'ios-btn-navy'
          }`}
        >
          {confirmLabel}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="min-h-[46px] w-full rounded-full border border-[var(--app-border)] bg-[var(--app-subtle-surface)] px-5 text-[14px] font-semibold text-[#1A2433]"
        >
          Cancel
        </button>
      </div>
    </BottomSheetFrame>
  );
}
