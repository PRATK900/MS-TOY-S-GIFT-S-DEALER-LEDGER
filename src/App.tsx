import { type ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, Info, WifiOff, XCircle } from 'lucide-react';
import { DealerDetailView } from './components/DealerDetailView';
import { DealersView } from './components/DealersView';
import { FloatingDock, type MainTab } from './components/FloatingDock';
import { HistoryView } from './components/HistoryView';
import { HomeView } from './components/HomeView';
import {
  AddBillSheet,
  PayBillSheet,
  type BillSubmitPayload,
  type PaymentSubmitPayload,
} from './components/KeypadSheets';
import { PrintStatement } from './components/PrintStatement';
import { SettlementCelebration } from './components/SettlementCelebration';
import {
  BackupSettingsSheet,
  ConfirmSheet,
  DealerFormSheet,
  QuickShareSheet,
  SearchSheet,
  type DealerFormValues,
} from './components/UtilitySheets';
import { createSampleLedgerData } from './data/sampleData';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import type {
  BackupPayload,
  BillEntry,
  Dealer,
  LedgerEntry,
  PaymentEntry,
  ToastMessage,
} from './types/ledger';
import { APP_THEMES, type AppThemeId, isAppThemeId } from './types/theme';
import {
  computeDashboardTotals,
  computeDealerSummary,
  formatINR,
  generateId,
  getTodayISO,
  roundCurrency,
  validateBackupPayload,
} from './utils/ledgerMath';

const STORAGE_KEY = 'ms_toys_dealer_ledger_v1';
const PRIVACY_KEY = 'ms_toys_privacy_masked_v1';
const THEME_KEY = 'ms_toys_app_theme_v1';
const LAST_BACKUP_KEY = 'ms_toys_last_backup_at_v1';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

interface StoredLedgerState {
  dealers: Dealer[];
  entries: LedgerEntry[];
}

function loadInitialPrivacy(): boolean {
  try {
    return localStorage.getItem(PRIVACY_KEY) === 'true';
  } catch {
    return false;
  }
}

function loadInitialLedger(): StoredLedgerState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { dealers: [], entries: [] };
    const parsed: unknown = JSON.parse(raw);
    const validated = validateBackupPayload(parsed);
    if (validated.valid) {
      return {
        dealers: validated.data.dealers,
        entries: validated.data.entries,
      };
    }
  } catch {
    // Ignore malformed localStorage and initialize empty
  }
  return { dealers: [], entries: [] };
}

function loadInitialTheme(): AppThemeId {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (isAppThemeId(saved)) return saved;
  } catch {
    // Ignore storage errors
  }
  return 'warm-ivory';
}

function loadInitialLastBackup(): string | null {
  try {
    const saved = localStorage.getItem(LAST_BACKUP_KEY);
    return saved && !Number.isNaN(Date.parse(saved)) ? saved : null;
  } catch {
    return null;
  }
}

export default function App() {
  const [ledger, setLedger] = useState<StoredLedgerState>(() => loadInitialLedger());
  const [privacyMasked, setPrivacyMasked] = useState<boolean>(() => loadInitialPrivacy());
  const [appTheme, setAppTheme] = useState<AppThemeId>(() => loadInitialTheme());
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(() => loadInitialLastBackup());
  const [activeTab, setActiveTab] = useState<MainTab>('home');
  const [activeDealerId, setActiveDealerId] = useState<string | null>(null);

  // Hero diagonal sheen counter (triggers sweep whenever totals update)
  const [sheenKey, setSheenKey] = useState(0);
  // Brand-color confetti + SETTLED badge when a dealer's balance hits ₹0
  const [settledDealerName, setSettledDealerName] = useState<string | null>(null);

  // Bottom sheets
  const [dealerSheetOpen, setDealerSheetOpen] = useState(false);
  const [editingDealer, setEditingDealer] = useState<Dealer | null>(null);

  const [billSheetOpen, setBillSheetOpen] = useState(false);
  const [editingBill, setEditingBill] = useState<BillEntry | null>(null);

  const [paySheetOpen, setPaySheetOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState<PaymentEntry | null>(null);

  const [shareSheetOpen, setShareSheetOpen] = useState(false);
  const [backupSheetOpen, setBackupSheetOpen] = useState(false);
  const [searchSheetOpen, setSearchSheetOpen] = useState(false);

  const [deletingDealer, setDeletingDealer] = useState<Dealer | null>(null);
  const [deletingEntry, setDeletingEntry] = useState<LedgerEntry | null>(null);
  const [pendingRestore, setPendingRestore] = useState<BackupPayload | null>(null);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const detailScrollRef = useRef<HTMLDivElement>(null);

  const isOnline = useOnlineStatus();

  // Persist to localStorage seamlessly
  useEffect(() => {
    try {
      const payload: BackupPayload = {
        version: 1,
        app: 'M.S. Toys & Gifts — Dealer Ledger',
        exportedAt: new Date().toISOString(),
        dealers: ledger.dealers,
        entries: ledger.entries,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage errors
    }
  }, [ledger]);

  // Persist Privacy Eye toggle cleanly
  useEffect(() => {
    try {
      localStorage.setItem(PRIVACY_KEY, String(privacyMasked));
    } catch {
      // Ignore storage errors
    }
  }, [privacyMasked]);

  // Apply and persist active background theme preset + iOS status bar meta color
  useEffect(() => {
    const root = document.documentElement;
    if (appTheme === 'warm-ivory') {
      root.removeAttribute('data-theme');
    } else {
      root.setAttribute('data-theme', appTheme);
    }

    const preset = APP_THEMES.find((t) => t.id === appTheme);
    if (preset) {
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) {
        meta.setAttribute('content', preset.metaColor);
      }
    }

    try {
      localStorage.setItem(THEME_KEY, appTheme);
    } catch {
      // Ignore storage errors
    }
  }, [appTheme]);

  function triggerHeroSheen() {
    setSheenKey((prev) => prev + 1);
  }

  function pushToast(text: string, tone: ToastMessage['tone'] = 'neutral') {
    const id = generateId('toast');
    setToasts((prev) => [...prev.slice(-1), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2800);
  }

  function scrollTop() {
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'instant' });
  }

  // Computed summaries
  const summaries = useMemo(() => {
    return ledger.dealers.map((dealer) => computeDealerSummary(dealer, ledger.entries));
  }, [ledger.dealers, ledger.entries]);

  const totals = useMemo(() => computeDashboardTotals(summaries), [summaries]);

  const activeDealerSummary = useMemo(() => {
    if (!activeDealerId) return null;
    return summaries.find((s) => s.dealer.id === activeDealerId) ?? null;
  }, [summaries, activeDealerId]);

  const summariesForSelectors = useMemo(() => {
    return [...summaries].sort((a, b) => {
      if (b.remainingBalance !== a.remainingBalance) {
        return b.remainingBalance - a.remainingBalance;
      }
      return a.dealer.name.localeCompare(b.dealer.name);
    });
  }, [summaries]);

  const showBackupReminder = useMemo(() => {
    if (ledger.dealers.length === 0 && ledger.entries.length === 0) return false;
    const nowMs = Date.now();
    if (lastBackupAt) {
      const backupMs = Date.parse(lastBackupAt);
      if (Number.isFinite(backupMs)) {
        return nowMs - backupMs > SEVEN_DAYS_MS;
      }
    }
    let earliestMs = Infinity;
    for (const d of ledger.dealers) {
      const ms = Date.parse(d.createdAt);
      if (Number.isFinite(ms) && ms < earliestMs) earliestMs = ms;
    }
    for (const e of ledger.entries) {
      const createdMs = Date.parse(e.createdAt);
      if (Number.isFinite(createdMs) && createdMs < earliestMs) earliestMs = createdMs;
      const dateMs = Date.parse(`${e.date.slice(0, 10)}T00:00:00`);
      if (Number.isFinite(dateMs) && dateMs < earliestMs) earliestMs = dateMs;
    }
    return Number.isFinite(earliestMs) && nowMs - earliestMs > SEVEN_DAYS_MS;
  }, [ledger.dealers, ledger.entries, lastBackupAt]);

  /* ===================== MUTATIONS ===================== */

  function handleEditEntry(entry: LedgerEntry) {
    if (entry.type === 'bill') {
      setEditingBill(entry);
      setBillSheetOpen(true);
    } else {
      setEditingPayment(entry);
      setPaySheetOpen(true);
    }
  }

  function handleSaveDealer(values: DealerFormValues) {
    if (editingDealer) {
      setLedger((prev) => ({
        ...prev,
        dealers: prev.dealers.map((d) =>
          d.id === editingDealer.id ? { ...d, ...values } : d
        ),
      }));
      pushToast(`✓ Updated ${values.name}`, 'success');
    } else {
      const newDealer: Dealer = {
        id: generateId('dlr'),
        ...values,
        createdAt: new Date().toISOString(),
      };
      setLedger((prev) => ({
        ...prev,
        dealers: [...prev.dealers, newDealer],
      }));
      pushToast(`✓ Added ${values.name}`, 'success');
    }
    triggerHeroSheen();
    setDealerSheetOpen(false);
    setEditingDealer(null);
  }

  function handleSaveBill(payload: BillSubmitPayload) {
    const now = new Date().toISOString();

    if (editingBill) {
      setLedger((prev) => ({
        ...prev,
        entries: prev.entries.map((entry) =>
          entry.id === editingBill.id && entry.type === 'bill'
            ? {
                ...entry,
                invoiceNumber: payload.invoiceNumber,
                date: payload.date,
                dueDate: payload.dueDate,
                amount: payload.amount,
                notes: payload.notes,
              }
            : entry
        ),
      }));
      triggerHeroSheen();
      pushToast(`✓ Bill Updated · ${formatINR(payload.amount)}`, 'success');
      setBillSheetOpen(false);
      setEditingBill(null);
      return;
    }

    let targetDealerId = payload.dealerId;
    let newDealer: Dealer | null = null;

    if (!targetDealerId && payload.quickDealer) {
      newDealer = {
        id: generateId('dlr'),
        name: payload.quickDealer.name,
        contactPerson: '',
        phone: payload.quickDealer.phone,
        cityNotes: payload.quickDealer.cityNotes,
        openingBalance: 0,
        createdAt: now,
      };
      targetDealerId = newDealer.id;
    }

    if (!targetDealerId) return;

    const newBill: BillEntry = {
      id: generateId('bill'),
      dealerId: targetDealerId,
      type: 'bill',
      invoiceNumber: payload.invoiceNumber,
      date: payload.date,
      dueDate: payload.dueDate,
      amount: payload.amount,
      notes: payload.notes,
      createdAt: now,
    };

    setLedger((prev) => ({
      dealers: newDealer ? [...prev.dealers, newDealer] : prev.dealers,
      entries: [...prev.entries, newBill],
    }));

    triggerHeroSheen();
    pushToast(`✓ Bill Added · ${formatINR(payload.amount)}`, 'success');
    setBillSheetOpen(false);
    setEditingBill(null);
  }

  function handleSavePayment(payload: PaymentSubmitPayload) {
    const targetSummary = summaries.find((s) => s.dealer.id === payload.dealerId) ?? null;

    if (editingPayment) {
      const prevRemaining = targetSummary?.remainingBalance ?? 0;
      const nextRemaining = roundCurrency(
        prevRemaining + editingPayment.amount - payload.amount
      );

      setLedger((prev) => ({
        ...prev,
        entries: prev.entries.map((entry) =>
          entry.id === editingPayment.id && entry.type === 'payment'
            ? {
                ...entry,
                date: payload.date,
                amount: payload.amount,
                paymentMode: payload.paymentMode,
                reference: payload.reference,
                notes: payload.notes,
              }
            : entry
        ),
      }));

      triggerHeroSheen();
      if (targetSummary && prevRemaining > 0.005 && nextRemaining <= 0.005) {
        setSettledDealerName(targetSummary.dealer.name);
      }
      pushToast(`✓ Payment Updated · ${formatINR(payload.amount)}`, 'success');
      setPaySheetOpen(false);
      setEditingPayment(null);
      return;
    }

    const prevRemaining = targetSummary?.remainingBalance ?? 0;
    const nextRemaining = roundCurrency(prevRemaining - payload.amount);

    const newPayment: PaymentEntry = {
      id: generateId('pay'),
      dealerId: payload.dealerId,
      type: 'payment',
      date: payload.date,
      amount: payload.amount,
      paymentMode: payload.paymentMode,
      reference: payload.reference,
      notes: payload.notes,
      createdAt: new Date().toISOString(),
    };

    setLedger((prev) => ({
      ...prev,
      entries: [...prev.entries, newPayment],
    }));

    triggerHeroSheen();
    if (targetSummary && prevRemaining > 0.005 && nextRemaining <= 0.005) {
      setSettledDealerName(targetSummary.dealer.name);
    }
    pushToast(`✓ Payment Saved · ${formatINR(payload.amount)}`, 'success');
    setEditingPayment(null);
  }

  function handleConfirmDeleteDealer() {
    if (!deletingDealer) return;
    const removedId = deletingDealer.id;
    const removedName = deletingDealer.name;
    setLedger((prev) => ({
      dealers: prev.dealers.filter((d) => d.id !== removedId),
      entries: prev.entries.filter((e) => e.dealerId !== removedId),
    }));
    if (activeDealerId === removedId) setActiveDealerId(null);
    setDeletingDealer(null);
    triggerHeroSheen();
    pushToast(`Deleted ${removedName}`, 'neutral');
  }

  function handleConfirmDeleteEntry() {
    if (!deletingEntry) return;
    const entryId = deletingEntry.id;
    setLedger((prev) => ({
      ...prev,
      entries: prev.entries.filter((e) => e.id !== entryId),
    }));
    setDeletingEntry(null);
    triggerHeroSheen();
    pushToast('Entry deleted', 'neutral');
  }

  function handleLoadDemoData() {
    const sample = createSampleLedgerData();
    setLedger(sample);
    setActiveDealerId(null);
    triggerHeroSheen();
    pushToast('✓ Demo dealers & activity loaded', 'success');
  }

  function handleExportJson() {
    const exportedAt = new Date().toISOString();
    const payload: BackupPayload = {
      version: 1,
      app: 'M.S. Toys & Gifts — Dealer Ledger',
      exportedAt,
      dealers: ledger.dealers,
      entries: ledger.entries,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ms-toys-dealer-ledger-${getTodayISO()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setLastBackupAt(exportedAt);
    try {
      localStorage.setItem(LAST_BACKUP_KEY, exportedAt);
    } catch {
      // Ignore storage errors
    }
    pushToast('✓ Backup exported (.json)', 'success');
  }

  function handleFileSelected(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed: unknown = JSON.parse(String(reader.result ?? ''));
        const validation = validateBackupPayload(parsed);
        if (!validation.valid) {
          pushToast(validation.error, 'error');
          return;
        }
        setPendingRestore(validation.data);
      } catch {
        pushToast('Invalid JSON backup file.', 'error');
      }
    };
    reader.onerror = () => pushToast('Could not read backup file.', 'error');
    reader.readAsText(file);
  }

  function handleConfirmRestore() {
    if (!pendingRestore) return;
    setLedger({
      dealers: pendingRestore.dealers,
      entries: pendingRestore.entries,
    });
    setActiveDealerId(null);
    triggerHeroSheen();
    pushToast(
      `✓ Restored ${pendingRestore.dealers.length} dealers & ${pendingRestore.entries.length} entries`,
      'success'
    );
    setPendingRestore(null);
  }

  async function handleCopyText(text: string, successLabel = '✓ Copied for WhatsApp') {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        pushToast(successLabel, 'success');
        return;
      }
    } catch {
      // Fallback below
    }

    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      pushToast(successLabel, 'success');
    } catch {
      pushToast('Could not copy automatically.', 'error');
    }
  }

  function openDealer(dealerId: string) {
    setActiveDealerId(dealerId);
    window.requestAnimationFrame(() => {
      detailScrollRef.current?.scrollTo({ top: 0, behavior: 'instant' });
    });
  }

  function handlePrintStatement() {
    window.print();
  }

  const isEmpty = ledger.dealers.length === 0 && ledger.entries.length === 0;

  return (
    <>
      <div className="no-print ios-outer-stage flex min-h-[100dvh] w-full items-center justify-center sm:p-5">
        {/* Sleek 390px x 844px iPhone Viewport Frame (edge-to-edge on iPhone, centered frame on desktop) */}
        <div className="ios-pastel-canvas relative flex h-[100dvh] w-full flex-col overflow-hidden sm:h-[min(844px,94dvh)] sm:w-[390px] sm:max-w-[390px] sm:rounded-[44px] sm:border-[7px] sm:border-[#1A2433] sm:shadow-[0_30px_80px_-24px_rgba(32,52,81,0.35)]">
          {/* Brand-Color Confetti Burst + SETTLED Badge when dealer hits ₹0 */}
          <AnimatePresence>
            {settledDealerName && (
              <SettlementCelebration
                dealerName={settledDealerName}
                onComplete={() => setSettledDealerName(null)}
              />
            )}
          </AnimatePresence>

          {/* Offline Connectivity Pill (shown only when offline) */}
          {!isOnline && (
            <div className="z-40 flex items-center justify-center gap-1.5 bg-[#203451] px-3 py-1.5 text-[11px] font-semibold text-white">
              <WifiOff className="h-3.5 w-3.5 text-[#FDE047]" aria-hidden="true" />
              <span>Offline Mode — Changes saved locally</span>
            </div>
          )}

          {/* Hidden Restore Backup Input */}
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileSelected}
            className="hidden"
            aria-hidden="true"
          />

          {/* Main Navigation Stack Container */}
          <div className="relative flex-1 overflow-hidden">
            {/* Root Tab Screen Layer (gently recesses when pushing Dealer Ledger) */}
            <motion.div
              ref={scrollContainerRef}
              animate={{
                scale: activeDealerSummary ? 0.96 : 1,
                x: activeDealerSummary ? -24 : 0,
                opacity: activeDealerSummary ? 0.72 : 1,
              }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="ios-scroll-y gpu-layer no-scrollbar h-full w-full overflow-y-auto"
            >
              {activeTab === 'home' ? (
                <HomeView
                  summaries={summaries}
                  entries={ledger.entries}
                  totals={totals}
                  sheenKey={sheenKey}
                  privacyMasked={privacyMasked}
                  showBackupReminder={showBackupReminder}
                  onTogglePrivacy={() => setPrivacyMasked((prev) => !prev)}
                  onOpenSearch={() => setSearchSheetOpen(true)}
                  onOpenBackup={() => setBackupSheetOpen(true)}
                  onOpenAddBill={() => {
                    setEditingBill(null);
                    setBillSheetOpen(true);
                  }}
                  onOpenPayBill={() => {
                    setEditingPayment(null);
                    setPaySheetOpen(true);
                  }}
                  onGoDealers={() => {
                    setActiveTab('dealers');
                    scrollTop();
                  }}
                  onOpenShare={() => setShareSheetOpen(true)}
                  onOpenAddDealer={() => {
                    setEditingDealer(null);
                    setDealerSheetOpen(true);
                  }}
                  onSelectDealer={openDealer}
                  onEditEntry={handleEditEntry}
                  onDeleteEntry={(entry) => setDeletingEntry(entry)}
                  onViewAllHistory={() => {
                    setActiveTab('history');
                    scrollTop();
                  }}
                  onLoadDemoData={handleLoadDemoData}
                />
              ) : activeTab === 'dealers' ? (
                <DealersView
                  summaries={summaries}
                  privacyMasked={privacyMasked}
                  onSelectDealer={openDealer}
                  onOpenAddDealer={() => {
                    setEditingDealer(null);
                    setDealerSheetOpen(true);
                  }}
                  onLoadDemoData={handleLoadDemoData}
                />
              ) : (
                <HistoryView
                  dealers={ledger.dealers}
                  entries={ledger.entries}
                  privacyMasked={privacyMasked}
                  onSelectDealer={openDealer}
                  onEditEntry={handleEditEntry}
                  onDeleteEntry={(entry) => setDeletingEntry(entry)}
                />
              )}
            </motion.div>

            {/* iOS Push Slide-In / Slide-Out Dealer Ledger Layer */}
            <AnimatePresence>
              {activeDealerSummary && (
                <motion.div
                  key={activeDealerSummary.dealer.id}
                  ref={detailScrollRef}
                  initial={{ x: '100%' }}
                  animate={{ x: 0 }}
                  exit={{ x: '100%' }}
                  transition={{ type: 'spring', stiffness: 360, damping: 34 }}
                  className="ios-pastel-canvas ios-scroll-y gpu-layer no-scrollbar absolute inset-0 z-20 overflow-y-auto shadow-[-12px_0_32px_rgba(15,23,42,0.12)]"
                >
                  <DealerDetailView
                    summary={activeDealerSummary}
                    privacyMasked={privacyMasked}
                    onTogglePrivacy={() => setPrivacyMasked((prev) => !prev)}
                    onBack={() => setActiveDealerId(null)}
                    onEditDealer={() => {
                      setEditingDealer(activeDealerSummary.dealer);
                      setDealerSheetOpen(true);
                    }}
                    onDeleteDealer={() => setDeletingDealer(activeDealerSummary.dealer)}
                    onAddBill={() => {
                      setEditingBill(null);
                      setBillSheetOpen(true);
                    }}
                    onPayBill={() => {
                      setEditingPayment(null);
                      setPaySheetOpen(true);
                    }}
                    onEditEntry={handleEditEntry}
                    onDeleteEntry={(entry) => setDeletingEntry(entry)}
                    onCopySummary={(text) => handleCopyText(text, '✓ Copied for WhatsApp')}
                    onPrintLedger={handlePrintStatement}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Floating Bottom Pill Dock with Spring-Gliding Active Pill */}
          {!activeDealerSummary && (
            <FloatingDock
              activeTab={activeTab}
              onChangeTab={(tab) => {
                setActiveTab(tab);
                scrollTop();
              }}
            />
          )}

          {/* Toast Feedback inside iPhone Frame */}
          {toasts.length > 0 && (
            <div
              aria-live="polite"
              className="pointer-events-none absolute inset-x-4 top-[max(14px,env(safe-area-inset-top))] z-[65] flex flex-col items-center gap-2"
            >
              {toasts.map((toast) => (
                <div
                  key={toast.id}
                  className="animate-ios-toast flex items-center gap-2 rounded-full bg-[#203451] px-4 py-2.5 text-[12px] font-semibold text-white shadow-lg"
                >
                  {toast.tone === 'success' ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#10B981]" aria-hidden="true" />
                  ) : toast.tone === 'error' ? (
                    <XCircle className="h-4 w-4 shrink-0 text-[#FB7185]" aria-hidden="true" />
                  ) : (
                    <Info className="h-4 w-4 shrink-0 text-[#94A3B8]" aria-hidden="true" />
                  )}
                  <span>{toast.text}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* iOS Bottom Sheets */}
        {billSheetOpen && (
          <AddBillSheet
            summaries={summariesForSelectors}
            defaultDealerId={activeDealerId}
            editingBill={editingBill}
            onClose={() => {
              setBillSheetOpen(false);
              setEditingBill(null);
            }}
            onSave={handleSaveBill}
          />
        )}

        {paySheetOpen && (
          <PayBillSheet
            summaries={summariesForSelectors}
            defaultDealerId={activeDealerId}
            editingPayment={editingPayment}
            onClose={() => {
              setPaySheetOpen(false);
              setEditingPayment(null);
            }}
            onSave={handleSavePayment}
            onOpenAddDealer={() => {
              setEditingDealer(null);
              setDealerSheetOpen(true);
            }}
            onCopyReceipt={(text) => handleCopyText(text, '✓ Receipt copied')}
          />
        )}

        {dealerSheetOpen && (
          <DealerFormSheet
            initialDealer={editingDealer}
            onClose={() => {
              setDealerSheetOpen(false);
              setEditingDealer(null);
            }}
            onSave={handleSaveDealer}
          />
        )}

        {shareSheetOpen && (
          <QuickShareSheet
            summaries={summaries}
            totals={totals}
            privacyMasked={privacyMasked}
            onCopyText={handleCopyText}
            onClose={() => setShareSheetOpen(false)}
          />
        )}

        {backupSheetOpen && (
          <BackupSettingsSheet
            isEmpty={isEmpty}
            dealerCount={ledger.dealers.length}
            entryCount={ledger.entries.length}
            activeDealerName={activeDealerSummary?.dealer.name ?? null}
            activeTheme={appTheme}
            lastBackupAt={lastBackupAt}
            showBackupReminder={showBackupReminder}
            onChangeTheme={(theme) => {
              setAppTheme(theme);
              const preset = APP_THEMES.find((t) => t.id === theme);
              if (preset) pushToast(`✓ Theme: ${preset.name}`, 'success');
            }}
            onExportJson={handleExportJson}
            onTriggerRestoreJson={() => fileInputRef.current?.click()}
            onPrintStatement={handlePrintStatement}
            onLoadDemoData={handleLoadDemoData}
            onClose={() => setBackupSheetOpen(false)}
          />
        )}

        {searchSheetOpen && (
          <SearchSheet
            summaries={summaries}
            entries={ledger.entries}
            privacyMasked={privacyMasked}
            onSelectDealer={openDealer}
            onClose={() => setSearchSheetOpen(false)}
          />
        )}

        {deletingDealer && (
          <ConfirmSheet
            title="Delete Dealer?"
            message={`Remove "${deletingDealer.name}" and all bills and payments recorded under this dealer?`}
            confirmLabel="Delete Dealer"
            destructive
            onConfirm={handleConfirmDeleteDealer}
            onClose={() => setDeletingDealer(null)}
          />
        )}

        {deletingEntry && (
          <ConfirmSheet
            title={deletingEntry.type === 'bill' ? 'Delete Bill?' : 'Delete Payment?'}
            message={`Remove this ${
              deletingEntry.type === 'bill' ? 'bill' : 'payment'
            } of ${formatINR(deletingEntry.amount)}? Dealer balance will update immediately.`}
            confirmLabel="Delete Entry"
            destructive
            onConfirm={handleConfirmDeleteEntry}
            onClose={() => setDeletingEntry(null)}
          />
        )}

        {pendingRestore && (
          <ConfirmSheet
            title="Restore Backup?"
            message={`Replace current records with ${pendingRestore.dealers.length} dealers and ${pendingRestore.entries.length} entries from this backup file?`}
            confirmLabel="Restore Backup"
            onConfirm={handleConfirmRestore}
            onClose={() => setPendingRestore(null)}
          />
        )}
      </div>

      {/* Smart A4 Print / Save PDF Statement (prints open Dealer Ledger or Full Shop Statement) */}
      <PrintStatement
        activeDealerSummary={activeDealerSummary}
        allSummaries={summaries}
        totals={totals}
      />
    </>
  );
}
