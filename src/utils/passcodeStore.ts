const PASSCODE_STORAGE_KEY = 'ms_toys_passcode_lock_v1';
const PBKDF2_ITERATIONS = 100_000;

export type AutoLockOption = 0 | 1 | 5 | -1;

export interface PasscodeRecord {
  version: 1;
  salt: string;
  hash: string;
  recoverySalt?: string;
  recoveryHash?: string;
  autoLockMinutes: AutoLockOption;
  failedAttempts: number;
  lockoutUntil: number;
  updatedAt: string;
}

export interface PasscodeVerifyResult {
  ok: boolean;
  lockedOut: boolean;
  failedAttempts: number;
  lockoutUntil: number;
}

export function isValidFourDigitPin(pin: string): boolean {
  return /^\d{4}$/.test(pin);
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(encoded: string): Uint8Array {
  const binary = atob(encoded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function generateSaltBase64(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return bytesToBase64(bytes);
}

function constantTimeEqual(a: string, b: string): boolean {
  const maxLen = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < maxLen; i += 1) {
    const codeA = i < a.length ? a.charCodeAt(i) : 0;
    const codeB = i < b.length ? b.charCodeAt(i) : 0;
    diff |= codeA ^ codeB;
  }
  return diff === 0;
}

async function deriveSaltedHash(secret: string, saltBase64: string): Promise<string> {
  const encoder = new TextEncoder();
  const secretBytes = encoder.encode(secret);
  const saltBytes = base64ToBytes(saltBase64);

  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      secretBytes,
      { name: 'PBKDF2' },
      false,
      ['deriveBits']
    );
    const derived = await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: saltBytes.buffer as ArrayBuffer,
        iterations: PBKDF2_ITERATIONS,
        hash: 'SHA-256',
      },
      keyMaterial,
      256
    );
    return bytesToBase64(new Uint8Array(derived));
  }

  throw new Error('Secure Web Crypto API is unavailable in this browser context.');
}

function normalizeRecoveryWord(word: string): string {
  return word.trim().toLowerCase().replace(/\s+/g, ' ');
}

function isValidAutoLockOption(value: unknown): value is AutoLockOption {
  return value === 0 || value === 1 || value === 5 || value === -1;
}

export function loadPasscodeRecord(): PasscodeRecord | null {
  try {
    const raw = localStorage.getItem(PASSCODE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PasscodeRecord> | null;
    if (
      !parsed ||
      parsed.version !== 1 ||
      typeof parsed.salt !== 'string' ||
      typeof parsed.hash !== 'string' ||
      !parsed.salt ||
      !parsed.hash
    ) {
      return null;
    }

    return {
      version: 1,
      salt: parsed.salt,
      hash: parsed.hash,
      recoverySalt: typeof parsed.recoverySalt === 'string' ? parsed.recoverySalt : undefined,
      recoveryHash: typeof parsed.recoveryHash === 'string' ? parsed.recoveryHash : undefined,
      autoLockMinutes: isValidAutoLockOption(parsed.autoLockMinutes) ? parsed.autoLockMinutes : 1,
      failedAttempts:
        typeof parsed.failedAttempts === 'number' && Number.isFinite(parsed.failedAttempts)
          ? Math.max(0, Math.floor(parsed.failedAttempts))
          : 0,
      lockoutUntil:
        typeof parsed.lockoutUntil === 'number' && Number.isFinite(parsed.lockoutUntil)
          ? Math.max(0, parsed.lockoutUntil)
          : 0,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function hasPasscodeConfigured(): boolean {
  return loadPasscodeRecord() !== null;
}

function persistPasscodeRecord(record: PasscodeRecord): void {
  localStorage.setItem(PASSCODE_STORAGE_KEY, JSON.stringify(record));
}

export async function saveNewPasscode(params: {
  pin: string;
  recoveryWord?: string;
  autoLockMinutes?: AutoLockOption;
}): Promise<PasscodeRecord> {
  if (!isValidFourDigitPin(params.pin)) {
    throw new Error('Passcode must be exactly 4 digits.');
  }

  const existing = loadPasscodeRecord();
  const salt = generateSaltBase64();
  const hash = await deriveSaltedHash(params.pin, salt);

  let recoverySalt = existing?.recoverySalt;
  let recoveryHash = existing?.recoveryHash;

  if (params.recoveryWord !== undefined) {
    const normalized = normalizeRecoveryWord(params.recoveryWord);
    if (normalized.length > 0) {
      recoverySalt = generateSaltBase64();
      recoveryHash = await deriveSaltedHash(normalized, recoverySalt);
    } else {
      recoverySalt = undefined;
      recoveryHash = undefined;
    }
  }

  const record: PasscodeRecord = {
    version: 1,
    salt,
    hash,
    recoverySalt,
    recoveryHash,
    autoLockMinutes: params.autoLockMinutes ?? existing?.autoLockMinutes ?? 1,
    failedAttempts: 0,
    lockoutUntil: 0,
    updatedAt: new Date().toISOString(),
  };

  persistPasscodeRecord(record);
  return record;
}

function computeLockoutDurationMs(failedAttempts: number): number {
  if (failedAttempts >= 10) return 5 * 60 * 1000;
  if (failedAttempts >= 8) return 2 * 60 * 1000;
  if (failedAttempts >= 5) return 30 * 1000;
  return 0;
}

export async function verifyPasscode(pin: string): Promise<PasscodeVerifyResult> {
  const record = loadPasscodeRecord();
  if (!record) {
    return { ok: true, lockedOut: false, failedAttempts: 0, lockoutUntil: 0 };
  }

  const now = Date.now();
  if (record.lockoutUntil > now) {
    return {
      ok: false,
      lockedOut: true,
      failedAttempts: record.failedAttempts,
      lockoutUntil: record.lockoutUntil,
    };
  }

  if (!isValidFourDigitPin(pin)) {
    return {
      ok: false,
      lockedOut: false,
      failedAttempts: record.failedAttempts,
      lockoutUntil: 0,
    };
  }

  const candidateHash = await deriveSaltedHash(pin, record.salt);
  if (constantTimeEqual(candidateHash, record.hash)) {
    const resetRecord: PasscodeRecord = {
      ...record,
      failedAttempts: 0,
      lockoutUntil: 0,
    };
    persistPasscodeRecord(resetRecord);
    return { ok: true, lockedOut: false, failedAttempts: 0, lockoutUntil: 0 };
  }

  const nextFailures = record.failedAttempts + 1;
  const durationMs = computeLockoutDurationMs(nextFailures);
  const nextLockoutUntil = durationMs > 0 ? now + durationMs : 0;

  persistPasscodeRecord({
    ...record,
    failedAttempts: nextFailures,
    lockoutUntil: nextLockoutUntil,
  });

  return {
    ok: false,
    lockedOut: nextLockoutUntil > now,
    failedAttempts: nextFailures,
    lockoutUntil: nextLockoutUntil,
  };
}

export async function verifyRecoveryWord(word: string): Promise<boolean> {
  const record = loadPasscodeRecord();
  if (!record?.recoverySalt || !record.recoveryHash) return false;
  const now = Date.now();
  if (record.lockoutUntil > now) return false;
  const normalized = normalizeRecoveryWord(word);
  if (!normalized) return false;
  const candidate = await deriveSaltedHash(normalized, record.recoverySalt);
  if (constantTimeEqual(candidate, record.recoveryHash)) {
    return true;
  }
  const nextFailures = record.failedAttempts + 1;
  const durationMs = computeLockoutDurationMs(nextFailures);
  persistPasscodeRecord({
    ...record,
    failedAttempts: nextFailures,
    lockoutUntil: durationMs > 0 ? now + durationMs : 0,
  });
  return false;
}

export function updateAutoLockOption(autoLockMinutes: AutoLockOption): PasscodeRecord | null {
  const record = loadPasscodeRecord();
  if (!record) return null;
  const updated: PasscodeRecord = {
    ...record,
    autoLockMinutes,
    updatedAt: new Date().toISOString(),
  };
  persistPasscodeRecord(updated);
  return updated;
}

export function clearPasscode(): void {
  try {
    localStorage.removeItem(PASSCODE_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
