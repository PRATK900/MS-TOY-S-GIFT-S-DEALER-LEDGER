import type { BackupPayload, BackupSettings, Dealer, LedgerEntry } from '../types/ledger';
import {
  createBackupPayload,
  getTodayISO,
  validateBackupPayload,
} from './ledgerMath';

export const AUTO_BACKUP_DB_NAME = 'ms_toys_auto_backup_db';
export const AUTO_BACKUP_DB_VERSION = 1;
export const AUTO_BACKUP_STORE_NAME = 'backups';
export const AUTO_BACKUP_META_STORE = 'meta';
export const MAX_AUTO_BACKUPS = 10;

export type AutoBackupReason = 'change' | 'daily' | 'pre-restore';

export interface AutoBackupRecord {
  id: string;
  versionNumber: number;
  createdAt: string;
  dayKey: string;
  reason: AutoBackupReason;
  fingerprint: string;
  status: 'committed';
  dealerCount: number;
  billCount: number;
  paymentCount: number;
  totalRecords: number;
  payload: BackupPayload;
}

export interface AutoBackupSummary {
  id: string;
  versionNumber: number;
  createdAt: string;
  dayKey: string;
  reason: AutoBackupReason;
  fingerprint: string;
  dealerCount: number;
  billCount: number;
  paymentCount: number;
  totalRecords: number;
}

export type SaveBackupResult =
  | { status: 'saved'; record: AutoBackupRecord }
  | { status: 'skipped-unchanged'; latest: AutoBackupRecord | null }
  | { status: 'skipped-daily-exists'; latest: AutoBackupRecord | null }
  | { status: 'unavailable'; error: string }
  | { status: 'error'; error: string };

export interface ValidatedRecoveryCandidate {
  record: AutoBackupRecord;
  payload: BackupPayload;
}

/**
 * Deterministic fingerprint for dealers + entries + settings.
 * Excludes timestamps like `exportedAt` so identical data never triggers duplicate backups.
 */
export function computeBackupFingerprint(params: {
  dealers: Dealer[];
  entries: LedgerEntry[];
  settings?: BackupSettings;
}): string {
  const canonicalDealers = [...params.dealers]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((d) => [
      d.id,
      d.name,
      d.contactPerson,
      d.phone,
      d.cityNotes,
      d.openingBalance,
      d.createdAt,
    ]);

  const canonicalEntries = [...params.entries]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((e) =>
      e.type === 'bill'
        ? [
            e.id,
            e.dealerId,
            e.type,
            e.invoiceNumber,
            e.date,
            e.dueDate ?? '',
            e.amount,
            e.notes,
            e.createdAt,
          ]
        : [
            e.id,
            e.dealerId,
            e.type,
            e.date,
            e.amount,
            e.paymentMode,
            e.reference,
            e.notes,
            e.createdAt,
          ]
    );

  const canonicalSettings = {
    appTheme: params.settings?.appTheme ?? '',
    privacyMasked: Boolean(params.settings?.privacyMasked),
  };

  const serialized = JSON.stringify({
    d: canonicalDealers,
    e: canonicalEntries,
    s: canonicalSettings,
  });

  // Two independent 32-bit FNV-1a passes + exact length for strong collision resistance without async crypto
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b1;
  for (let i = 0; i < serialized.length; i += 1) {
    const c = serialized.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}_${(h2 >>> 0).toString(16).padStart(8, '0')}_${serialized.length}`;
}

export function isIndexedDBAvailable(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined' && window.indexedDB !== null;
  } catch {
    return false;
  }
}

let dbPromise: Promise<IDBDatabase> | null = null;
let writeQueue: Promise<unknown> = Promise.resolve();

function openBackupDatabase(): Promise<IDBDatabase> {
  if (!isIndexedDBAvailable()) {
    return Promise.reject(new Error('IndexedDB is unavailable in this browser.'));
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    try {
      const request = window.indexedDB.open(AUTO_BACKUP_DB_NAME, AUTO_BACKUP_DB_VERSION);

      // Additive-only schema upgrade: NEVER delete existing object stores or backup records.
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(AUTO_BACKUP_STORE_NAME)) {
          const store = db.createObjectStore(AUTO_BACKUP_STORE_NAME, { keyPath: 'id' });
          store.createIndex('versionNumber', 'versionNumber', { unique: true });
          store.createIndex('createdAt', 'createdAt', { unique: false });
          store.createIndex('dayKey', 'dayKey', { unique: false });
        }
        if (!db.objectStoreNames.contains(AUTO_BACKUP_META_STORE)) {
          db.createObjectStore(AUTO_BACKUP_META_STORE, { keyPath: 'key' });
        }
      };

      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };

      request.onerror = () => {
        dbPromise = null;
        reject(request.error ?? new Error('Failed to open local backup database.'));
      };

      request.onblocked = () => {
        dbPromise = null;
        reject(new Error('Local backup database is temporarily busy.'));
      };
    } catch (error) {
      dbPromise = null;
      reject(error instanceof Error ? error : new Error('Failed to initialize IndexedDB.'));
    }
  });

  return dbPromise;
}

function enqueueWrite<T>(task: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(task, task);
  writeQueue = next.catch(() => undefined);
  return next;
}

function reqToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed.'));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed.'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction was interrupted.'));
  });
}

function isValidStoredRecord(raw: unknown): raw is AutoBackupRecord {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  const r = raw as Record<string, unknown>;
  if (
    typeof r.id !== 'string' ||
    !r.id ||
    typeof r.versionNumber !== 'number' ||
    !Number.isInteger(r.versionNumber) ||
    r.versionNumber < 1 ||
    typeof r.createdAt !== 'string' ||
    Number.isNaN(Date.parse(r.createdAt)) ||
    r.status !== 'committed' ||
    typeof r.fingerprint !== 'string'
  ) {
    return false;
  }
  const check = validateBackupPayload(r.payload, { requireAppSignature: true });
  return check.valid;
}

export function toBackupSummary(record: AutoBackupRecord): AutoBackupSummary {
  return {
    id: record.id,
    versionNumber: record.versionNumber,
    createdAt: record.createdAt,
    dayKey: record.dayKey,
    reason: record.reason,
    fingerprint: record.fingerprint,
    dealerCount: record.dealerCount,
    billCount: record.billCount,
    paymentCount: record.paymentCount,
    totalRecords: record.totalRecords,
  };
}

/**
 * List all valid committed backups sorted newest first (highest versionNumber first).
 * Silently skips any incomplete/corrupted entries without deleting them unless pruned normally.
 */
export async function listValidAutoBackups(): Promise<AutoBackupRecord[]> {
  if (!isIndexedDBAvailable()) return [];
  try {
    const db = await openBackupDatabase();
    const tx = db.transaction(AUTO_BACKUP_STORE_NAME, 'readonly');
    const store = tx.objectStore(AUTO_BACKUP_STORE_NAME);
    const allRaw = await reqToPromise<unknown[]>(store.getAll());
    await txDone(tx);

    const valid: AutoBackupRecord[] = [];
    for (const item of allRaw) {
      if (isValidStoredRecord(item)) {
        valid.push(item);
      }
    }
    valid.sort((a, b) => b.versionNumber - a.versionNumber);
    return valid;
  } catch {
    return [];
  }
}

/**
 * Retrieve and validate a single backup record by ID before restoration.
 */
export async function getValidatedAutoBackupById(
  backupId: string
): Promise<{ valid: true; candidate: ValidatedRecoveryCandidate } | { valid: false; error: string }> {
  if (!isIndexedDBAvailable()) {
    return { valid: false, error: 'Browser backup storage is unavailable.' };
  }
  try {
    const db = await openBackupDatabase();
    const tx = db.transaction(AUTO_BACKUP_STORE_NAME, 'readonly');
    const store = tx.objectStore(AUTO_BACKUP_STORE_NAME);
    const raw = await reqToPromise<unknown>(store.get(backupId));
    await txDone(tx);

    if (!raw || typeof raw !== 'object') {
      return { valid: false, error: 'Selected backup version was not found.' };
    }
    const candidate = raw as AutoBackupRecord;
    if (candidate.status !== 'committed') {
      return { valid: false, error: 'Selected backup was interrupted and cannot be restored.' };
    }
    const validation = validateBackupPayload(candidate.payload, { requireAppSignature: true });
    if (!validation.valid) {
      return { valid: false, error: `Backup validation failed: ${validation.error}` };
    }
    return {
      valid: true,
      candidate: {
        record: candidate,
        payload: validation.data,
      },
    };
  } catch {
    return { valid: false, error: 'Could not read the selected backup from browser storage.' };
  }
}

/**
 * Find the latest valid automatic backup.
 * When `requireNonEmpty` is true, picks the newest valid backup that contains at least 1 dealer or entry.
 */
export async function findLatestValidBackup(options?: {
  requireNonEmpty?: boolean;
}): Promise<ValidatedRecoveryCandidate | null> {
  const backups = await listValidAutoBackups();
  for (const record of backups) {
    const check = validateBackupPayload(record.payload, { requireAppSignature: true });
    if (!check.valid) continue;
    if (
      options?.requireNonEmpty &&
      check.data.dealers.length === 0 &&
      check.data.entries.length === 0
    ) {
      continue;
    }
    return {
      record,
      payload: check.data,
    };
  }
  return null;
}

/**
 * Atomically persist a new backup version in IndexedDB and prune old versions beyond MAX_AUTO_BACKUPS (10).
 * - Deduplicates unchanged state for 'change' and 'pre-restore' backups.
 * - For 'daily' backups, ensures at most one daily snapshot per calendar day and avoids duplicates on the same day.
 */
export function saveAutoBackup(params: {
  dealers: Dealer[];
  entries: LedgerEntry[];
  settings?: BackupSettings;
  reason: AutoBackupReason;
  dayKey?: string;
}): Promise<SaveBackupResult> {
  if (!isIndexedDBAvailable()) {
    return Promise.resolve({
      status: 'unavailable',
      error: 'IndexedDB is unavailable in this browser.',
    });
  }

  return enqueueWrite<SaveBackupResult>(async () => {
    const createdAt = new Date().toISOString();
    const dayKey = params.dayKey ?? getTodayISO();

    const rawPayload = createBackupPayload({
      dealers: params.dealers,
      entries: params.entries,
      settings: params.settings,
      exportedAt: createdAt,
    });

    const validation = validateBackupPayload(rawPayload, { requireAppSignature: true });
    if (!validation.valid) {
      return { status: 'error', error: validation.error };
    }

    const fingerprint = computeBackupFingerprint({
      dealers: validation.data.dealers,
      entries: validation.data.entries,
      settings: validation.data.settings,
    });

    try {
      const db = await openBackupDatabase();
      const tx = db.transaction([AUTO_BACKUP_STORE_NAME, AUTO_BACKUP_META_STORE], 'readwrite');
      const store = tx.objectStore(AUTO_BACKUP_STORE_NAME);
      const metaStore = tx.objectStore(AUTO_BACKUP_META_STORE);

      const allRaw = await reqToPromise<unknown[]>(store.getAll());
      const existingValid: AutoBackupRecord[] = allRaw
        .filter(isValidStoredRecord)
        .sort((a, b) => b.versionNumber - a.versionNumber);

      const latest = existingValid[0] ?? null;

      if (params.reason === 'daily') {
        const hasTodayDaily = existingValid.some(
          (b) => b.dayKey === dayKey && b.reason === 'daily'
        );
        const alreadyBackedUpTodaySameData =
          latest !== null && latest.dayKey === dayKey && latest.fingerprint === fingerprint;

        if (hasTodayDaily || alreadyBackedUpTodaySameData) {
          await txDone(tx);
          return { status: 'skipped-daily-exists', latest };
        }
      } else if (latest !== null && latest.fingerprint === fingerprint) {
        await txDone(tx);
        return { status: 'skipped-unchanged', latest };
      }

      const counterMeta = await reqToPromise<{ key: string; value: number } | undefined>(
        metaStore.get('lastVersionNumber')
      );
      const highestExisting = latest?.versionNumber ?? 0;
      const nextVersionNumber = Math.max(counterMeta?.value ?? 0, highestExisting) + 1;

      const billCount =
        validation.data.counts?.bills ??
        validation.data.entries.filter((e) => e.type === 'bill').length;
      const paymentCount =
        validation.data.counts?.payments ??
        validation.data.entries.filter((e) => e.type === 'payment').length;

      const record: AutoBackupRecord = {
        id: `bk_v${String(nextVersionNumber).padStart(5, '0')}_${Date.now().toString(36)}`,
        versionNumber: nextVersionNumber,
        createdAt,
        dayKey,
        reason: params.reason,
        fingerprint,
        status: 'committed',
        dealerCount: validation.data.dealers.length,
        billCount,
        paymentCount,
        totalRecords: validation.data.entries.length,
        payload: validation.data,
      };

      store.put(record);
      metaStore.put({ key: 'lastVersionNumber', value: nextVersionNumber });
      if (params.reason === 'daily') {
        metaStore.put({ key: 'lastDailyDayKey', value: dayKey });
      }

      // Retain only the latest MAX_AUTO_BACKUPS (10) versions; delete older versions atomically in same tx
      const allAfterWrite = [record, ...existingValid].sort(
        (a, b) => b.versionNumber - a.versionNumber
      );
      const toDelete = allAfterWrite.slice(MAX_AUTO_BACKUPS);
      for (const oldRecord of toDelete) {
        store.delete(oldRecord.id);
      }

      await txDone(tx);
      return { status: 'saved', record };
    } catch (error) {
      return {
        status: 'error',
        error:
          error instanceof Error
            ? error.message
            : 'Could not save automatic backup to browser storage.',
      };
    }
  });
}
