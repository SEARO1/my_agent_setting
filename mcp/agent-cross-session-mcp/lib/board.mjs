/**
 * The shared cross-session board.
 *
 * One append-only JSONL file under the DSH home that every session may post to.
 * Each note carries an `expiresAt` timestamp (default TTL 24h, override with
 * CROSS_SESSION_BOARD_TTL_MINUTES or the announce tool's `ttl_minutes` argument).
 * Expired notes are pruned lazily on the next board read or announce; legacy notes
 * without `expiresAt` expire at `at + TTL`. Mutations take a short-lived sibling
 * `.lock` file so concurrent sessions cannot lose each other's notes during a prune
 * or compaction rewrite.
 *
 * Location: `<DSH_HOME>/cross-session/board.jsonl` (override: `CROSS_SESSION_BOARD`)
 *
 * @module cross-session/board
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/** Compact the board once it grows past this size. */
const MAX_BOARD_BYTES = 1024 * 1024;
/** Announcements kept when compacting. */
const KEEP_LINES = 500;
/** Default note lifetime in minutes (24 hours). */
export const DEFAULT_BOARD_TTL_MINUTES = 24 * 60;
/** How long to wait for another process's board lock. */
const LOCK_TIMEOUT_MS = 2000;
/** A lock older than this is treated as left behind by a crashed process. */
const LOCK_STALE_MS = 10000;
/** Sleep between lock attempts (synchronous, main-thread safe). */
const LOCK_SLEEP = new Int32Array(new SharedArrayBuffer(4));

/**
 * Resolve the board file path.
 * @returns the absolute path of the announcement log.
 */
export function boardFile() {
  if (process.env.CROSS_SESSION_BOARD) return process.env.CROSS_SESSION_BOARD;
  const home = process.env.DSH_HOME ?? path.join(os.homedir(), '.dsh');
  return path.join(home, 'cross-session', 'board.jsonl');
}

/**
 * Default note lifetime in minutes, from CROSS_SESSION_BOARD_TTL_MINUTES or 24h.
 * @returns the default TTL in minutes.
 */
export function boardTtlMinutes() {
  const raw = process.env.CROSS_SESSION_BOARD_TTL_MINUTES;
  if (raw !== undefined && raw.trim() !== '') {
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return DEFAULT_BOARD_TTL_MINUTES;
}

/**
 * Resolve when one stored announcement expires.
 * @param entry - parsed board record.
 * @param ttlMs - default TTL in milliseconds for legacy records.
 * @returns expiry epoch ms; 0 when the record has no usable timestamp.
 */
export function expiresAtOf(entry, ttlMs = boardTtlMinutes() * 60_000) {
  if (typeof entry?.expiresAt === 'number' && Number.isFinite(entry.expiresAt)) return entry.expiresAt;
  if (typeof entry?.at === 'number' && Number.isFinite(entry.at)) return entry.at + ttlMs;
  return 0;
}

/**
 * Append one announcement to the board, pruning expired entries in the same rewrite.
 * @param entry - announcement fields; `at` defaults to now, `ttlMinutes` to the board default.
 * @returns the stored announcement.
 */
export function appendAnnouncement({ sessionId = null, cwd = null, text, at = Date.now(), ttlMinutes } = {}) {
  const ttl = resolveTtlMinutes(ttlMinutes);
  const file = boardFile();
  const now = Date.now();
  const ttlMs = ttl * 60_000;
  const record = {
    at,
    sessionId,
    cwd,
    text: String(text ?? '').trim(),
    expiresAt: at + ttlMs,
  };
  withBoardLock(file, () => {
    const entries = readFileEntries(file).filter((entry) => expiresAtOf(entry, ttlMs) > now);
    entries.push(record);
    writeEntries(file, entries);
  });
  return record;
}

/**
 * Read announcements, newest first. Expired entries are deleted before reading.
 * @param options - `limit` caps the result, `sinceMs` drops older entries.
 * @returns parsed announcements.
 */
export function readAnnouncements({ limit = 20, sinceMs = null } = {}) {
  const file = boardFile();
  try {
    pruneExpired(file);
  } catch {
    // A concurrent writer still owns the lock; readers filter expired entries below.
  }
  const ttlMs = boardTtlMinutes() * 60_000;
  const now = Date.now();
  const entries = readFileEntries(file).filter((entry) => expiresAtOf(entry, ttlMs) > now);
  const filtered = entries.filter((parsed) => sinceMs === null || typeof parsed.at !== 'number' || parsed.at >= sinceMs);
  return filtered.slice(-limit).reverse();
}

/**
 * Delete expired entries from the board file. No-op when nothing is expired.
 * @param file - board file path; defaults to {@link boardFile}.
 * @param now - comparison timestamp in epoch ms.
 * @returns number of expired entries removed.
 */
export function pruneExpired(file = boardFile(), now = Date.now()) {
  if (!fs.existsSync(file)) return 0;
  const ttlMs = boardTtlMinutes() * 60_000;
  const snapshot = readFileEntries(file);
  if (snapshot.every((entry) => expiresAtOf(entry, ttlMs) > now)) return 0;
  return withBoardLock(file, () => {
    let entries;
    try {
      entries = readFileEntries(file);
    } catch {
      return 0;
    }
    const live = entries.filter((entry) => expiresAtOf(entry, ttlMs) > now);
    const removed = entries.length - live.length;
    if (removed > 0) writeEntries(file, live);
    return removed;
  });
}

/**
 * Validate an explicit TTL or fall back to the configured default.
 * @param ttlMinutes - optional caller-supplied TTL in minutes.
 * @returns TTL in minutes.
 */
function resolveTtlMinutes(ttlMinutes) {
  if (ttlMinutes === undefined || ttlMinutes === null) return boardTtlMinutes();
  const parsed = Number(ttlMinutes);
  if (!Number.isFinite(parsed) || parsed <= 0) throw new Error('ttl_minutes must be a positive number');
  return parsed;
}

/** Parse every JSON object line from a board file; unreadable files yield an empty list. */
function readFileEntries(file) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch {
    return [];
  }
  const entries = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    try {
      const parsed = JSON.parse(line);
      if (parsed !== null && typeof parsed === 'object') entries.push(parsed);
    } catch {
      // Skip torn or corrupt lines; the next write drops them.
    }
  }
  return entries;
}

/** Serialize entries as JSONL. */
function serializeEntries(entries) {
  return entries.length === 0 ? '' : entries.map((entry) => JSON.stringify(entry)).join('\n') + '\n';
}

/** Atomically rewrite the board, compacting to the newest 500 entries above 1MB. */
function writeEntries(file, entries) {
  let text = serializeEntries(entries);
  if (Buffer.byteLength(text, 'utf8') > MAX_BOARD_BYTES) text = serializeEntries(entries.slice(-KEEP_LINES));
  const temp = `${file}.${process.pid}.${Date.now()}.tmp`;
  try {
    fs.writeFileSync(temp, text, 'utf8');
    fs.renameSync(temp, file);
  } catch (error) {
    try { fs.rmSync(temp, { force: true }); } catch { /* best-effort cleanup */ }
    throw error;
  }
}

/** Run a mutation under a best-effort cross-process lock beside the board file. */
function withBoardLock(file, fn) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const lockPath = `${file}.lock`;
  const deadline = Date.now() + LOCK_TIMEOUT_MS;
  let fd;
  for (;;) {
    try {
      fd = fs.openSync(lockPath, 'wx');
      break;
    } catch (error) {
      if (error?.code !== 'EEXIST') throw error;
      try {
        if (Date.now() - fs.statSync(lockPath).mtimeMs > LOCK_STALE_MS) {
          fs.rmSync(lockPath, { force: true });
          continue;
        }
      } catch {
        // Lock vanished between open and stat; retry immediately.
      }
      if (Date.now() >= deadline) throw new Error(`timed out waiting for board lock ${lockPath}`);
      Atomics.wait(LOCK_SLEEP, 0, 0, 10);
    }
  }
  try {
    return fn();
  } finally {
    try { fs.closeSync(fd); } catch { /* ignore */ }
    fs.rmSync(lockPath, { force: true });
  }
}
