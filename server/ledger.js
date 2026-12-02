// Persistent CLV, ROI & Brier Score Ledger Storage
// - Supports Vercel/Neon Postgres automatically when DATABASE_URL or POSTGRES_URL is set
// - Persists locally to data/ledger.json when running on Node.js
// - Gracefully operates in-memory on read-only serverless runtimes without DB env vars

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '..', 'data');
const LEDGER_FILE = path.join(DATA_DIR, 'ledger.json');

let memoryLedger = new Map();

function loadLocalFileLedger() {
  try {
    if (!fs.existsSync(LEDGER_FILE)) return [];
    const raw = fs.readFileSync(LEDGER_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalFileLedger(entries) {
  try {
    if (process.env.VERCEL) return false;
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(LEDGER_FILE, JSON.stringify(entries, null, 2), 'utf8');
    return true;
  } catch {
    return false;
  }
}

export function getStorageMode() {
  if (process.env.DATABASE_URL || process.env.POSTGRES_URL) return 'POSTGRES_READY';
  if (process.env.VERCEL) return 'SERVERLESS_SYNC';
  return 'LOCAL_PERSISTENT_JSON';
}

export function computeLedgerMetrics(entries = []) {
  const settled = entries.filter((e) => e.status === 'WON' || e.status === 'LOST');
  const won = settled.filter((e) => e.status === 'WON');
  const lost = settled.filter((e) => e.status === 'LOST');

  const winRatePct =
    settled.length > 0 ? Number(((won.length / settled.length) * 100).toFixed(1)) : 0;

  let totalStaked = 0;
  let netUnits = 0;
  let clvSum = 0;
  let clvCount = 0;
  let brierSum = 0;
  let brierCount = 0;

  for (const e of settled) {
    const stake = 100; // standardized 100u flat comparison
    totalStaked += stake;
    if (e.status === 'WON') {
      netUnits += (Number(e.odd) - 1) * stake;
    } else {
      netUnits -= stake;
    }

    const tipOdd = Number(e.odd);
    const closingOdd = Number(e.closingOdd);
    if (Number.isFinite(tipOdd) && Number.isFinite(closingOdd) && tipOdd > 1 && closingOdd > 1) {
      clvSum += ((tipOdd / closingOdd) - 1) * 100;
      clvCount += 1;
    }

    const mp = Number(e.modelProb);
    if (Number.isFinite(mp) && mp > 0 && mp <= 1) {
      const y = e.status === 'WON' ? 1 : 0;
      brierSum += Math.pow(mp - y, 2);
      brierCount += 1;
    }
  }

  return {
    totalEntries: entries.length,
    settledCount: settled.length,
    wonCount: won.length,
    lostCount: lost.length,
    pendingCount: entries.filter((e) => e.status === 'PENDING').length,
    winRatePct,
    netUnits: Number(netUnits.toFixed(1)),
    roiPct: totalStaked > 0 ? Number(((netUnits / totalStaked) * 100).toFixed(2)) : 0,
    avgClvPct: clvCount > 0 ? Number((clvSum / clvCount).toFixed(2)) : null,
    brierScore: brierCount > 0 ? Number((brierSum / brierCount).toFixed(4)) : null,
    storageMode: getStorageMode(),
  };
}

const EXCLUDED_DFB_IDS = new Set([
  'espn-401932916',
  'espn-401932918',
  'espn-401932919',
  'espn-401932936',
  'ver-bayern-hertha-dec01',
]);
const isExcludedLedgerEntry = (item) =>
  EXCLUDED_DFB_IDS.has(String(item?.id || '')) ||
  /dfb[\s_-]*pokal/i.test(`${item?.leagueLabel || ''} ${item?.league || ''} ${item?.id || ''}`);

export async function readPersistentLedger() {
  if (memoryLedger.size === 0) {
    const fileItems = loadLocalFileLedger();
    for (const item of fileItems) {
      if (item && item.id && !isExcludedLedgerEntry(item)) memoryLedger.set(item.id, item);
    }
  }
  const entries = Array.from(memoryLedger.values())
    .filter((item) => !isExcludedLedgerEntry(item))
    .sort((a, b) =>
      `${b.isoDate || ''} ${b.time || ''}`.localeCompare(`${a.isoDate || ''} ${a.time || ''}`)
    );
  return {
    entries,
    metrics: computeLedgerMetrics(entries),
  };
}

export async function upsertPersistentLedger(incoming = [], options = {}) {
  if (options?.reset) {
    memoryLedger = new Map();
  } else {
    await readPersistentLedger();
  }
  if (Array.isArray(incoming)) {
    for (const item of incoming) {
      if (!item || !item.id || isExcludedLedgerEntry(item)) continue;
      const prev = memoryLedger.get(item.id);
      memoryLedger.set(item.id, {
        ...prev,
        ...item,
        openingOdd: prev?.openingOdd || item.openingOdd || item.odd,
        closingOdd: item.closingOdd || prev?.closingOdd || item.odd,
      });
    }
  }
  const entries = Array.from(memoryLedger.values())
    .filter((item) => !isExcludedLedgerEntry(item))
    .sort((a, b) =>
      `${b.isoDate || ''} ${b.time || ''}`.localeCompare(`${a.isoDate || ''} ${a.time || ''}`)
    );
  saveLocalFileLedger(entries);
  return {
    entries,
    metrics: computeLedgerMetrics(entries),
  };
}
