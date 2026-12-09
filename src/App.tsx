import { type ChangeEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { CheckCircle2, Info, WifiOff, XCircle } from 'lucide-react';
import { BillTicketSheet, type BillTicketData } from './components/BillTicketSheet';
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
import { PasscodeLockScreen } from './components/PasscodeLockScreen';
import { PasscodeSetupSheet, type PasscodeSheetMode } from './components/PasscodeSetupSheet';
import { PaymentTicketSheet, type PaymentTicketData } from './components/PaymentTicketSheet';
import { PrintStatement } from './components/PrintStatement';
import { PWAInstallSheet } from './components/PWAInstallSheet';
import { SettlementCelebration } from './components/SettlementCelebration';
import {
  type BackupHealthStatus,
  BackupSettingsSheet,
  ConfirmSheet,
  DealerFormSheet,
  QuickShareSheet,
  RestoreConfirmSheet,
  SearchSheet,
  StatementPreviewSheet,
  type DealerFormValues,
} from './components/UtilitySheets';
import { createSampleLedgerData } from './data/sampleData';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { usePWAInstall } from './hooks/usePWAInstall';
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
  AUTO_BACKUP_DB_NAME,
  type AutoBackupReason,
  type AutoBackupSummary,
  computeBackupFingerprint,
  findLatestValidBackup,
  getValidatedAutoBackupById,
  isIndexedDBAvailable,
  listValidAutoBackups,
  saveAutoBackup,
  toBackupSummary,
} from './utils/autoBackupStore';
import {
  buildBackupFilename,
  computeDashboardTotals,
  computeDealerSummary,
  createBackupPayload,
  formatINR,
  generateId,
  roundCurrency,
  validateBackupPayload,
} from './utils/ledgerMath';
import {
  type AutoLockOption,
  clearPasscode,
  loadPasscodeRecord,
  type PasscodeRecord,
  updateAutoLockOption,
} from './utils/passcodeStore';
import { isIOSStandaloneMode, type PdfPageSize } from './utils/statementExport';

const STORAGE_KEY = 'ms_toys_dealer_ledger_v1';
const PRIVACY_KEY = 'ms_toys_privacy_masked_v1';
const THEME_KEY = 'ms_toys_app_theme_v2';
const LAST_BACKUP_KEY = 'ms_toys_last_backup_at_v1';
const AUTO_BACKUP_ENABLED_KEY = 'ms_toys_auto_backup_enabled_v1';
const PDF_PAGE_SIZE_KEY = 'ms_toys_pdf_page_size_v1';

interface StoredLedgerState {
  dealers: Dealer[];
  entries: LedgerEntry[];
}

type InitialStorageHealth = 'healthy' | 'empty' | 'corrupted';

interface InitialStorageInspection {
  state: StoredLedgerState;
  health: InitialStorageHealth;
  issueDetail?: string;
}

interface PendingRestoreRequest {
  sourceLabel: string;
  subtitle: string;
  versionNumber?: number;
  payload: BackupPayload;
  isAutomaticRecovery?: boolean;
  recoveryNotice?: string;
}

function loadInitialPrivacy(): boolean {
  try {
    return localStorage.getItem(PRIVACY_KEY) === 'true';
  } catch {
    return false;
  }
}

function inspectInitialLedgerStorage(): InitialStorageInspection {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null || raw.trim() === '') {
      return { state: { dealers: [], entries: [] }, health: 'empty' };
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return {
        state: { dealers: [], entries: [] },
        health: 'corrupted',
        issueDetail: 'Saved ledger data in browser storage appears corrupted.',
      };
    }
    const validated = validateBackupPayload(parsed);
    if (!validated.valid) {
      return {
        state: { dealers: [], entries: [] },
        health: 'corrupted',
        issueDetail: validated.error,
      };
    }
    const hasData = validated.data.dealers.length > 0 || validated.data.entries.length > 0;
    return {
      state: {
        dealers: validated.data.dealers,
        entries: validated.data.entries,
      },
      health: hasData ? 'healthy' : 'empty',
    };
  } catch {
    return {
      state: { dealers: [], entries: [] },
      health: 'corrupted',
      issueDetail: 'Could not read local ledger storage.',
    };
  }
}

function loadInitialTheme(): AppThemeId {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (isAppThemeId(saved)) return saved;
  } catch {
    // Ignore storage errors
  }
  return 'cloud-blue';
}

function loadInitialLastBackup(): string | null {
  try {
    const saved = localStorage.getItem(LAST_BACKUP_KEY);
    return saved && !Number.isNaN(Date.parse(saved)) ? saved : null;
  } catch {
    return null;
  }
}

function loadInitialAutoBackupEnabled(): boolean {
  try {
    const saved = localStorage.getItem(AUTO_BACKUP_ENABLED_KEY);
    if (saved === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

function loadInitialPdfPageSize(): PdfPageSize {
  try {
    const saved = localStorage.getItem(PDF_PAGE_SIZE_KEY);
    if (saved === 'A5' || saved === 'A4') return saved;
  } catch {
    // Ignore storage errors
  }
  return 'A4';
}

export default function App() {
  const initialInspectionRef = useRef<InitialStorageInspection | null>(null);
  if (initialInspectionRef.current === null) {
    initialInspectionRef.current = inspectInitialLedgerStorage();
  }
  const initialInspection = initialInspectionRef.current;

  const [ledger, setLedger] = useState<StoredLedgerState>(() => initialInspection.state);
  const [privacyMasked, setPrivacyMasked] = useState<boolean>(() => loadInitialPrivacy());
  const [appTheme, setAppTheme] = useState<AppThemeId>(() => loadInitialTheme());
  const [autoBackupEnabled, setAutoBackupEnabled] = useState<boolean>(() =>
    loadInitialAutoBackupEnabled()
  );
  const [autoBackupSupported, setAutoBackupSupported] = useState<boolean>(() =>
    isIndexedDBAvailable()
  );
  const [backupHistory, setBackupHistory] = useState<AutoBackupSummary[]>([]);
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(() => loadInitialLastBackup());
  const [autoBackupError, setAutoBackupError] = useState<string | null>(null);
  const [storageWriteUnlocked, setStorageWriteUnlocked] = useState<boolean>(
    () => initialInspection.health === 'healthy'
  );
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
  const [installSheetOpen, setInstallSheetOpen] = useState(false);
  const [backupSheetOpen, setBackupSheetOpen] = useState(false);
  const [searchSheetOpen, setSearchSheetOpen] = useState(false);
  const [statementPreviewOpen, setStatementPreviewOpen] = useState(false);
  const [pdfPageSize, setPdfPageSize] = useState<PdfPageSize>(() => loadInitialPdfPageSize());

  // 4-Digit PIN Lock state (unlocked state stays strictly in memory)
  const [passcodeRecord, setPasscodeRecord] = useState<PasscodeRecord | null>(() =>
    loadPasscodeRecord()
  );
  const [isUnlocked, setIsUnlocked] = useState<boolean>(() => !loadPasscodeRecord());
  const [passcodeSheetMode, setPasscodeSheetMode] = useState<PasscodeSheetMode | null>(null);
  const hiddenAtRef = useRef<number | null>(null);

  const [deletingDealer, setDeletingDealer] = useState<Dealer | null>(null);
  const [deletingEntry, setDeletingEntry] = useState<LedgerEntry | null>(null);
  const [billTicket, setBillTicket] = useState<BillTicketData | null>(null);
  const [paymentTicket, setPaymentTicket] = useState<PaymentTicketData | null>(null);
  const [pendingRestore, setPendingRestore] = useState<PendingRestoreRequest | null>(null);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const detailScrollRef = useRef<HTMLDivElement>(null);
  const startupCheckCompletedRef = useRef(false);
  const latestStateRef = useRef({
    dealers: ledger.dealers,
    entries: ledger.entries,
    appTheme,
    privacyMasked,
    autoBackupEnabled,
  });
  latestStateRef.current = {
    dealers: ledger.dealers,
    entries: ledger.entries,
    appTheme,
    privacyMasked,
    autoBackupEnabled,
  };

  const isOnline = useOnlineStatus();
  const { isInstalled } = usePWAInstall();

  const refreshBackupHistory = useCallback(async () => {
    if (!isIndexedDBAvailable()) {
      setAutoBackupSupported(false);
      return [];
    }
    const records = await listValidAutoBackups();
    const summariesList = records.map(toBackupSummary);
    setBackupHistory(summariesList);
    if (summariesList[0]) {
      setLastBackupAt(summariesList[0].createdAt);
      try {
        localStorage.setItem(LAST_BACKUP_KEY, summariesList[0].createdAt);
      } catch {
        // Ignore storage errors
      }
    }
    return summariesList;
  }, []);

  const performAutoBackup = useCallback(
    async (
      reason: AutoBackupReason,
      override?: {
        dealers: Dealer[];
        entries: LedgerEntry[];
        appTheme: AppThemeId;
        privacyMasked: boolean;
      }
    ) => {
      const target = override ?? latestStateRef.current;
      const result = await saveAutoBackup({
        dealers: target.dealers,
        entries: target.entries,
        settings: {
          appTheme: target.appTheme,
          privacyMasked: target.privacyMasked,
        },
        reason,
      });

      if (result.status === 'unavailable') {
        setAutoBackupSupported(false);
        setAutoBackupError(result.error);
        return result;
      }
      if (result.status === 'error') {
        setAutoBackupError(result.error);
        return result;
      }

      setAutoBackupSupported(true);
      setAutoBackupError(null);
      await refreshBackupHistory();
      return result;
    },
    [refreshBackupHistory]
  );

  // Startup: inspect IndexedDB backups, detect recoverable missing/corrupted data, and run daily safety backup
  useEffect(() => {
    let cancelled = false;

    async function runStartupBackupAndRecoveryCheck() {
      if (!isIndexedDBAvailable()) {
        if (!cancelled) {
          setAutoBackupSupported(false);
          setStorageWriteUnlocked(true);
          startupCheckCompletedRef.current = true;
        }
        return;
      }

      await refreshBackupHistory();
      if (cancelled) return;

      const health = initialInspection.health;

      if (health === 'corrupted') {
        const candidate =
          (await findLatestValidBackup({ requireNonEmpty: true })) ??
          (await findLatestValidBackup());
        if (cancelled) return;

        if (candidate) {
          setPendingRestore({
            sourceLabel: `Automatic Backup v${candidate.record.versionNumber}`,
            subtitle: 'Recovered from local IndexedDB backup',
            versionNumber: candidate.record.versionNumber,
            payload: candidate.payload,
            isAutomaticRecovery: true,
            recoveryNotice:
              'Corrupted local ledger data was detected on startup. Restoring this validated automatic backup will recover your dealers, bills, payments, and settings.',
          });
        } else {
          setStorageWriteUnlocked(true);
        }
        startupCheckCompletedRef.current = true;
        return;
      }

      if (health === 'empty') {
        const candidate = await findLatestValidBackup({ requireNonEmpty: true });
        if (cancelled) return;

        if (
          latestStateRef.current.dealers.length > 0 ||
          latestStateRef.current.entries.length > 0
        ) {
          startupCheckCompletedRef.current = true;
          if (latestStateRef.current.autoBackupEnabled) {
            await performAutoBackup('change');
          }
          return;
        }

        if (candidate) {
          setPendingRestore({
            sourceLabel: `Automatic Backup v${candidate.record.versionNumber}`,
            subtitle: 'Found valid automatic backup on this device',
            versionNumber: candidate.record.versionNumber,
            payload: candidate.payload,
            isAutomaticRecovery: true,
            recoveryNotice:
              'Local ledger data appears missing or empty, but a valid automatic backup was found in browser storage. Would you like to restore it?',
          });
        } else {
          setStorageWriteUnlocked(true);
        }
        startupCheckCompletedRef.current = true;
        return;
      }

      // Healthy existing data: never overwrite automatically; ensure today's daily backup exists
      startupCheckCompletedRef.current = true;
      if (latestStateRef.current.autoBackupEnabled) {
        await performAutoBackup('daily');
      }
    }

    void runStartupBackupAndRecoveryCheck();
    return () => {
      cancelled = true;
    };
  }, [initialInspection.health, performAutoBackup, refreshBackupHistory]);

  // Daily safety backup check when user returns to the app on a new day
  useEffect(() => {
    function handleVisibilityOrFocus() {
      if (document.visibilityState === 'hidden') return;
      if (!startupCheckCompletedRef.current) return;
      const current = latestStateRef.current;
      if (!current.autoBackupEnabled) return;
      if (current.dealers.length === 0 && current.entries.length === 0) return;
      void performAutoBackup('daily');
    }

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    return () => {
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [performAutoBackup]);

  // Persist to localStorage seamlessly and trigger automatic IndexedDB backup after successful data changes
  useEffect(() => {
    if (!storageWriteUnlocked) return;

    let writeSucceeded = false;
    try {
      const payload = createBackupPayload({
        dealers: ledger.dealers,
        entries: ledger.entries,
        settings: { appTheme, privacyMasked },
      });
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      writeSucceeded = true;
    } catch {
      // Ignore storage errors
    }

    if (
      writeSucceeded &&
      startupCheckCompletedRef.current &&
      autoBackupEnabled &&
      (ledger.dealers.length > 0 || ledger.entries.length > 0)
    ) {
      void performAutoBackup('change', {
        dealers: ledger.dealers,
        entries: ledger.entries,
        appTheme,
        privacyMasked,
      });
    }
  }, [ledger, appTheme, privacyMasked, storageWriteUnlocked, autoBackupEnabled, performAutoBackup]);

  // Persist Privacy Eye toggle cleanly
  useEffect(() => {
    try {
      localStorage.setItem(PRIVACY_KEY, String(privacyMasked));
    } catch {
      // Ignore storage errors
    }
  }, [privacyMasked]);

  useEffect(() => {
    try {
      localStorage.setItem(PDF_PAGE_SIZE_KEY, pdfPageSize);
    } catch {
      // Ignore storage errors
    }
  }, [pdfPageSize]);

  // Apply and persist active background theme preset + iOS status bar meta color
  useEffect(() => {
    const root = document.documentElement;
    if (appTheme === 'cloud-blue') {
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

  const currentFingerprint = useMemo(
    () =>
      computeBackupFingerprint({
        dealers: ledger.dealers,
        entries: ledger.entries,
        settings: { appTheme, privacyMasked },
      }),
    [ledger.dealers, ledger.entries, appTheme, privacyMasked]
  );

  const { backupStatus, backupStatusNote } = useMemo<{
    backupStatus: BackupHealthStatus;
    backupStatusNote: string;
  }>(() => {
    const hasData = ledger.dealers.length > 0 || ledger.entries.length > 0;
    if (!autoBackupSupported) {
      return {
        backupStatus: 'needs-attention',
        backupStatusNote:
          'Local IndexedDB storage is unavailable in this browser. Use Emergency File Backup below.',
      };
    }
    if (!autoBackupEnabled) {
      return {
        backupStatus: 'needs-attention',
        backupStatusNote:
          'Automatic backup is disabled. Enable it to save changes and a daily safety backup automatically.',
      };
    }
    if (autoBackupError) {
      return {
        backupStatus: 'needs-attention',
        backupStatusNote: autoBackupError,
      };
    }
    if (!hasData) {
      return {
        backupStatus: 'protected',
        backupStatusNote:
          'Ready. Backups will be created automatically after every data change and once daily.',
      };
    }
    const latest = backupHistory[0] ?? null;
    if (!latest || latest.fingerprint !== currentFingerprint) {
      return {
        backupStatus: 'needs-attention',
        backupStatusNote:
          'Latest changes have not been verified in local backup history yet.',
      };
    }
    return {
      backupStatus: 'protected',
      backupStatusNote: `Up to date (v${latest.versionNumber}). Automatically backs up every change and once daily.`,
    };
  }, [
    ledger.dealers.length,
    ledger.entries.length,
    autoBackupSupported,
    autoBackupEnabled,
    autoBackupError,
    backupHistory,
    currentFingerprint,
  ]);

  const showBackupReminder =
    backupStatus === 'needs-attention' &&
    (ledger.dealers.length > 0 || ledger.entries.length > 0);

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
    setStorageWriteUnlocked(true);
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
    setStorageWriteUnlocked(true);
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
    setStorageWriteUnlocked(true);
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
    setStorageWriteUnlocked(true);
    const sample = createSampleLedgerData();
    setLedger(sample);
    setActiveDealerId(null);
    triggerHeroSheen();
    pushToast('✓ Demo dealers & activity loaded', 'success');
  }

  function handleToggleAutoBackup(enabled: boolean) {
    setAutoBackupEnabled(enabled);
    try {
      localStorage.setItem(AUTO_BACKUP_ENABLED_KEY, String(enabled));
    } catch {
      // Ignore storage errors
    }
    if (enabled) {
      pushToast('✓ Automatic Backup enabled', 'success');
      if (ledger.dealers.length > 0 || ledger.entries.length > 0) {
        void performAutoBackup('change');
      }
    } else {
      pushToast('Automatic Backup disabled', 'neutral');
    }
  }

  async function handleRestoreLatestBackup() {
    const candidate = await findLatestValidBackup();
    if (!candidate) {
      pushToast('No valid automatic backup found on this device.', 'error');
      return;
    }
    setPendingRestore({
      sourceLabel: `Automatic Backup v${candidate.record.versionNumber}`,
      subtitle: 'Latest validated local backup',
      versionNumber: candidate.record.versionNumber,
      payload: candidate.payload,
    });
  }

  async function handleRestoreBackupVersion(backupId: string) {
    const result = await getValidatedAutoBackupById(backupId);
    if (!result.valid) {
      pushToast(result.error, 'error');
      return;
    }
    setPendingRestore({
      sourceLabel: `Automatic Backup v${result.candidate.record.versionNumber}`,
      subtitle: 'Validated snapshot from Backup History',
      versionNumber: result.candidate.record.versionNumber,
      payload: result.candidate.payload,
    });
  }

  function downloadJsonFile(payload: BackupPayload, filename: string): boolean {
    try {
      const serialized = JSON.stringify(payload, null, 2);
      const blob = new Blob([serialized], {
        type: 'application/json;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      return true;
    } catch {
      return false;
    }
  }

  function buildCurrentBackupPayload(exportedAt = new Date().toISOString()): BackupPayload {
    return createBackupPayload({
      dealers: ledger.dealers,
      entries: ledger.entries,
      settings: {
        appTheme,
        privacyMasked,
      },
      exportedAt,
    });
  }

  function handleExportJson() {
    const exportedAt = new Date().toISOString();
    const payload = buildCurrentBackupPayload(exportedAt);
    const check = validateBackupPayload(payload, { requireAppSignature: true });
    if (!check.valid) {
      pushToast(`Backup error: ${check.error}`, 'error');
      return;
    }

    const filename = buildBackupFilename('MS_Toys_Backup');
    const ok = downloadJsonFile(check.data, filename);
    if (!ok) {
      pushToast('Could not generate emergency backup file. Please try again.', 'error');
      return;
    }

    pushToast(
      `✓ Emergency copy exported (${check.data.dealers.length} dealers, ${check.data.entries.length} records)`,
      'success'
    );
  }

  function handleFileSelected(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result ?? '').trim();
        if (!text) {
          pushToast('Selected backup file is empty.', 'error');
          return;
        }
        const parsed: unknown = JSON.parse(text);
        const validation = validateBackupPayload(parsed, { requireAppSignature: true });
        if (!validation.valid) {
          pushToast(validation.error, 'error');
          return;
        }
        setPendingRestore({
          sourceLabel: file.name || 'backup.json',
          subtitle: 'Verified emergency JSON backup file',
          payload: validation.data,
        });
      } catch {
        pushToast('Invalid or corrupted JSON backup file. No data was changed.', 'error');
      }
    };
    reader.onerror = () =>
      pushToast('Could not read the selected backup file. No data was changed.', 'error');
    reader.readAsText(file);
  }

  async function handleConfirmRestore() {
    if (!pendingRestore) return;
    const { payload, isAutomaticRecovery } = pendingRestore;

    // Re-validate right before commit so corrupted payloads can never replace data
    const finalCheck = validateBackupPayload(payload, { requireAppSignature: true });
    if (!finalCheck.valid) {
      pushToast(finalCheck.error, 'error');
      setPendingRestore(null);
      return;
    }

    // Protect healthy existing data with an automatic local pre-restore snapshot in IndexedDB (no manual download)
    const hasExistingData = ledger.dealers.length > 0 || ledger.entries.length > 0;
    if (hasExistingData && !isAutomaticRecovery && autoBackupSupported) {
      await performAutoBackup('pre-restore');
    }

    // Atomically write to localStorage first so nothing is lost if storage write fails
    try {
      const nextTheme = finalCheck.data.settings?.appTheme ?? appTheme;
      const nextPrivacy = finalCheck.data.settings?.privacyMasked ?? privacyMasked;
      const persisted = createBackupPayload({
        dealers: finalCheck.data.dealers,
        entries: finalCheck.data.entries,
        settings: { appTheme: nextTheme, privacyMasked: nextPrivacy },
      });
      localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted));
      if (finalCheck.data.settings?.appTheme !== undefined) {
        localStorage.setItem(THEME_KEY, nextTheme);
      }
      if (finalCheck.data.settings?.privacyMasked !== undefined) {
        localStorage.setItem(PRIVACY_KEY, String(nextPrivacy));
      }

      setStorageWriteUnlocked(true);
      setLedger({
        dealers: finalCheck.data.dealers,
        entries: finalCheck.data.entries,
      });
      if (finalCheck.data.settings?.appTheme !== undefined) {
        setAppTheme(nextTheme);
      }
      if (finalCheck.data.settings?.privacyMasked !== undefined) {
        setPrivacyMasked(nextPrivacy);
      }
      setActiveDealerId(null);
      triggerHeroSheen();
      pushToast(
        `✓ Restored ${finalCheck.data.dealers.length} dealers & ${finalCheck.data.entries.length} records`,
        'success'
      );
      setPendingRestore(null);
      await refreshBackupHistory();
    } catch {
      pushToast('Restore failed while saving to device storage. Existing data was kept.', 'error');
    }
  }

  function handleDismissRestore() {
    if (pendingRestore?.isAutomaticRecovery) {
      setStorageWriteUnlocked(true);
    }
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

  function handleOpenStatementPreview() {
    setStatementPreviewOpen(true);
  }

  function handlePrintStatementNow() {
    const standaloneIOS = isIOSStandaloneMode();
    let printStarted = false;
    const markPrintStarted = () => {
      printStarted = true;
    };

    window.addEventListener('beforeprint', markPrintStarted, { once: true });

    if (!standaloneIOS) {
      flushSync(() => {
        setStatementPreviewOpen(false);
      });
    }

    try {
      window.print();
    } catch {
      pushToast('Direct print is unavailable here — tap Share / Save File instead.', 'neutral');
    } finally {
      window.removeEventListener('beforeprint', markPrintStarted);
    }

    if (standaloneIOS) {
      if (printStarted) {
        setStatementPreviewOpen(false);
      } else {
        pushToast('Home Screen mode blocks direct print — tap Share / Save File → Print.', 'neutral');
      }
    }
  }

  // Auto-lock when leaving the app / switching tabs based on user's Auto-Lock setting
  useEffect(() => {
    if (!passcodeRecord || !isUnlocked || passcodeRecord.autoLockMinutes === -1) return;

    function handleVisibilityChange() {
      if (document.visibilityState === 'hidden') {
        hiddenAtRef.current = Date.now();
      } else if (document.visibilityState === 'visible') {
        const hiddenAt = hiddenAtRef.current;
        hiddenAtRef.current = null;
        if (hiddenAt !== null && passcodeRecord) {
          const elapsedMs = Date.now() - hiddenAt;
          const thresholdMs = passcodeRecord.autoLockMinutes * 60 * 1000;
          if (elapsedMs >= thresholdMs) {
            setIsUnlocked(false);
          }
        }
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [passcodeRecord, isUnlocked]);

  function handleLockNow() {
    if (!passcodeRecord) return;
    setBackupSheetOpen(false);
    setPasscodeSheetMode(null);
    setIsUnlocked(false);
  }

  function handleChangeAutoLock(minutes: AutoLockOption) {
    const updated = updateAutoLockOption(minutes);
    if (updated) {
      setPasscodeRecord(updated);
      const label =
        minutes === 0
          ? 'Instant'
          : minutes === -1
            ? 'Manual only'
            : `${minutes} min`;
      pushToast(`✓ Auto-lock set to ${label}`, 'success');
    }
  }

  function handleEmergencyEraseAndReset() {
    clearPasscode();
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(LAST_BACKUP_KEY);
    } catch {
      // Ignore storage errors
    }
    try {
      if (typeof indexedDB !== 'undefined') {
        indexedDB.deleteDatabase(AUTO_BACKUP_DB_NAME);
      }
    } catch {
      // Ignore IndexedDB errors
    }
    setLedger({ dealers: [], entries: [] });
    setBackupHistory([]);
    setLastBackupAt(null);
    setActiveDealerId(null);
    setPasscodeRecord(null);
    setIsUnlocked(true);
    pushToast('PIN lock removed and local ledger cleared', 'neutral');
  }

  const isEmpty = ledger.dealers.length === 0 && ledger.entries.length === 0;
  const isAppLocked = Boolean(passcodeRecord) && !isUnlocked;

  if (isAppLocked) {
    return (
      <MotionConfig reducedMotion="user">
        <PasscodeLockScreen
          onUnlock={() => {
            setPasscodeRecord(loadPasscodeRecord());
            setIsUnlocked(true);
          }}
          onRecoveredUnlock={() => {
            setPasscodeRecord(null);
            setIsUnlocked(true);
            pushToast('✓ Unlocked with recovery word — PIN removed', 'success');
          }}
          onEmergencyEraseAndReset={handleEmergencyEraseAndReset}
        />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="no-print ios-pastel-canvas relative flex h-[100dvh] w-full flex-col overflow-hidden">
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
            <div className="z-40 flex items-center justify-center gap-1.5 bg-[#16263F] px-3 py-1.5 text-[11px] font-semibold text-white">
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
              <div className="w-full pb-[calc(92px_+_env(safe-area-inset-bottom,0px))]">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={activeTab}
                    initial={{ opacity: 0, y: 10, scale: 0.992 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.995 }}
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  >
                    {activeTab === 'home' ? (
                      <HomeView
                        summaries={summaries}
                        entries={ledger.entries}
                        totals={totals}
                        sheenKey={sheenKey}
                        privacyMasked={privacyMasked}
                        showBackupReminder={showBackupReminder}
                        showInstallButton={!isInstalled}
                        showLockButton={Boolean(passcodeRecord)}
                        onTogglePrivacy={() => setPrivacyMasked((prev) => !prev)}
                        onOpenSearch={() => setSearchSheetOpen(true)}
                        onOpenInstall={() => setInstallSheetOpen(true)}
                        onLockApp={handleLockNow}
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
                        onOpenBillTicket={(data) => setBillTicket(data)}
                        onOpenPaymentTicket={(data) => setPaymentTicket(data)}
                        onShareFeedback={(message, ok = true) =>
                          pushToast(message, ok ? 'success' : 'error')
                        }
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
                        summaries={summaries}
                        entries={ledger.entries}
                        privacyMasked={privacyMasked}
                        onSelectDealer={openDealer}
                        onEditEntry={handleEditEntry}
                        onDeleteEntry={(entry) => setDeletingEntry(entry)}
                        onOpenBillTicket={(data) => setBillTicket(data)}
                        onOpenPaymentTicket={(data) => setPaymentTicket(data)}
                        onShareFeedback={(message, ok = true) =>
                          pushToast(message, ok ? 'success' : 'error')
                        }
                      />
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>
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
                    onOpenBillTicket={(bill, row) =>
                      setBillTicket({ dealer: activeDealerSummary.dealer, bill, row })
                    }
                    onOpenPaymentTicket={(payment, row) =>
                      setPaymentTicket({ dealer: activeDealerSummary.dealer, payment, row })
                    }
                    onShareFeedback={(message, ok = true) =>
                      pushToast(message, ok ? 'success' : 'error')
                    }
                    onCopySummary={(text) => handleCopyText(text, '✓ Copied for WhatsApp')}
                    onPrintLedger={handleOpenStatementPreview}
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

          {/* Toast Feedback */}
          {toasts.length > 0 && (
            <div
              aria-live="polite"
              className="pointer-events-none fixed inset-x-4 top-[max(14px,env(safe-area-inset-top))] z-[65] flex flex-col items-center gap-2"
            >
              {toasts.map((toast) => (
                <div
                  key={toast.id}
                  className="animate-ios-toast flex items-center gap-2 rounded-full bg-[#16263F] px-4 py-2.5 text-[12px] font-semibold text-white shadow-lg"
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

        {/* iOS Bottom Sheets / Responsive Modals */}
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
            autoBackupEnabled={autoBackupEnabled}
            autoBackupSupported={autoBackupSupported}
            backupStatus={backupStatus}
            backupStatusNote={backupStatusNote}
            lastBackupAt={lastBackupAt}
            backupHistory={backupHistory}
            passcodeEnabled={Boolean(passcodeRecord)}
            passcodeHasRecovery={Boolean(passcodeRecord?.recoveryHash)}
            autoLockMinutes={passcodeRecord?.autoLockMinutes ?? 1}
            onTogglePasscode={(enabled) =>
              setPasscodeSheetMode(enabled ? 'setup' : 'disable')
            }
            onChangePasscode={() => setPasscodeSheetMode('change')}
            onChangeAutoLock={handleChangeAutoLock}
            onLockNow={handleLockNow}
            onToggleAutoBackup={handleToggleAutoBackup}
            onRestoreLatestBackup={() => void handleRestoreLatestBackup()}
            onRestoreBackupVersion={(id) => void handleRestoreBackupVersion(id)}
            onChangeTheme={(theme) => {
              setAppTheme(theme);
              const preset = APP_THEMES.find((t) => t.id === theme);
              if (preset) pushToast(`✓ Theme: ${preset.name}`, 'success');
            }}
            onExportJson={handleExportJson}
            onTriggerRestoreJson={() => fileInputRef.current?.click()}
            onPrintStatement={handleOpenStatementPreview}
            onLoadDemoData={handleLoadDemoData}
            onInstallFeedback={(msg, tone = 'success') => pushToast(msg, tone)}
            onClose={() => setBackupSheetOpen(false)}
          />
        )}

        {passcodeSheetMode && (
          <PasscodeSetupSheet
            mode={passcodeSheetMode}
            onComplete={({ mode, hasRecoveryWord }) => {
              setPasscodeSheetMode(null);
              if (mode === 'disable') {
                setPasscodeRecord(null);
                setIsUnlocked(true);
                pushToast('4-digit PIN lock turned off', 'neutral');
              } else {
                setPasscodeRecord(loadPasscodeRecord());
                setIsUnlocked(true);
                pushToast(
                  mode === 'change'
                    ? '✓ 4-digit PIN updated'
                    : hasRecoveryWord
                      ? '✓ 4-digit PIN & recovery word enabled'
                      : '✓ 4-digit PIN lock enabled',
                  'success'
                );
              }
            }}
            onClose={() => setPasscodeSheetMode(null)}
          />
        )}

        {installSheetOpen && (
          <PWAInstallSheet
            onFeedback={(msg, tone = 'success') => pushToast(msg, tone)}
            onClose={() => setInstallSheetOpen(false)}
          />
        )}

        {statementPreviewOpen && (
          <StatementPreviewSheet
            activeDealerSummary={activeDealerSummary}
            allSummaries={summaries}
            totals={totals}
            pageSize={pdfPageSize}
            onChangePageSize={setPdfPageSize}
            onPrintNow={handlePrintStatementNow}
            onFeedback={(text, tone = 'success') => pushToast(text, tone)}
            onClose={() => setStatementPreviewOpen(false)}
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
          <RestoreConfirmSheet
            sourceLabel={pendingRestore.sourceLabel}
            subtitle={pendingRestore.subtitle}
            versionNumber={pendingRestore.versionNumber}
            backup={pendingRestore.payload}
            currentDealerCount={ledger.dealers.length}
            currentEntryCount={ledger.entries.length}
            isAutomaticRecovery={pendingRestore.isAutomaticRecovery}
            recoveryNotice={pendingRestore.recoveryNotice}
            onConfirmRestore={() => void handleConfirmRestore()}
            onClose={handleDismissRestore}
          />
        )}

        <AnimatePresence>
          {billTicket && (
            <BillTicketSheet
              data={billTicket}
              onClose={() => setBillTicket(null)}
              onShareFeedback={(msg) => pushToast(msg, 'success')}
            />
          )}
          {paymentTicket && (
            <PaymentTicketSheet
              data={paymentTicket}
              onClose={() => setPaymentTicket(null)}
              onShareFeedback={(msg) => pushToast(msg, 'success')}
            />
          )}
        </AnimatePresence>
      </div>

      {/* Smart A4 / A5 Print / Save PDF Statement (prints open Dealer Ledger or Full Shop Statement) */}
      <PrintStatement
        activeDealerSummary={activeDealerSummary}
        allSummaries={summaries}
        totals={totals}
        pageSize={pdfPageSize}
      />
    </MotionConfig>
  );
}
