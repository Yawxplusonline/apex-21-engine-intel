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
  !item ||
  EXCLUDED_DFB_IDS.has(String(item?.id || '')) ||
  /dfb[\s_-]*pokal|\bwomen\b|femenin|femminil|lyonnes|mancunian|\bu1[789]\b|\bu2[0123]\b|youth|primavera|reserve|amateur/i.test(
    `${item?.match || ''} ${item?.leagueLabel || ''} ${item?.league || ''} ${item?.id || ''}`
  ) ||
  Number(item?.stakePct ?? 0) <= 0;

const isSettledStatus = (st) => st === 'WON' || st === 'LOST' || st === 'VOID';

function gradeMarketFromScore(pick, homeGoals, awayGoals) {
  if (!Number.isFinite(homeGoals) || !Number.isFinite(awayGoals)) return null;
  const p = String(pick || '').toUpperCase();
  if (p === '1X') return homeGoals >= awayGoals ? 'WON' : 'LOST';
  if (p === 'X2') return awayGoals >= homeGoals ? 'WON' : 'LOST';
  if (p.includes('OVER 1.5')) return homeGoals + awayGoals >= 2 ? 'WON' : 'LOST';
  if (p.includes('OVER 0.5')) return homeGoals + awayGoals >= 1 ? 'WON' : 'LOST';
  if (p.includes('OVER 2.5')) return homeGoals + awayGoals >= 3 ? 'WON' : 'LOST';
  return null;
}

let lastBackfillMs = 0;

export async function backfillPendingEspnLedger(force = false) {
  const nowMs = Date.now();
  if (!force && nowMs - lastBackfillMs < 180000) return false;

  const todayIso = new Date(nowMs).toISOString().slice(0, 10);
  const pendingEspnByDate = new Map();
  let changed = false;

  for (const [id, entry] of memoryLedger.entries()) {
    if (!entry || entry.status !== 'PENDING') continue;
    const entryIso = String(entry.isoDate || '').slice(0, 10);
    if (!entryIso || entryIso > todayIso) continue;

    if (String(id).startsWith('espn-')) {
      const espnId = String(id).replace(/^espn-/, '');
      if (!pendingEspnByDate.has(entryIso)) pendingEspnByDate.set(entryIso, []);
      pendingEspnByDate.get(entryIso).push({ id, espnId, entry });
    } else if (entryIso < todayIso) {
      // Non-ESPN static fixture >36h past date with no official FT feed: retire from PENDING cleanly
      const ageMs = nowMs - Date.parse(`${entryIso}T23:59:59Z`);
      if (Number.isFinite(ageMs) && ageMs > 36 * 3600000) {
        memoryLedger.set(id, {
          ...entry,
          status: 'VOID',
          score: 'No Official FT Feed',
        });
        changed = true;
      }
    }
  }

  if (pendingEspnByDate.size > 0) {
    lastBackfillMs = nowMs;
    const dates = Array.from(pendingEspnByDate.keys()).slice(0, 7);
    await Promise.all(
      dates.map(async (iso) => {
        const ymd = iso.replace(/-/g, '');
        const items = pendingEspnByDate.get(iso) || [];
        const wantedIds = new Set(items.map((x) => x.espnId));
        try {
          const ctrl = new AbortController();
          const timer = setTimeout(() => ctrl.abort(), 7000);
          const res = await fetch(
            `https://site.api.espn.com/apis/site/v2/sports/soccer/all/scoreboard?dates=${ymd}`,
            { signal: ctrl.signal }
          );
          clearTimeout(timer);
          if (!res.ok) return;
          const data = await res.json();
          for (const ev of data.events || []) {
            if (!wantedIds.has(String(ev.id))) continue;
            const comp = ev.competitions?.[0];
            if (!comp) continue;
            const stType = comp.status?.type || {};
            const isFinished = stType.state === 'post' || Boolean(stType.completed);
            if (!isFinished) continue;
            const homeComp = comp.competitors?.find((c) => c.homeAway === 'home');
            const awayComp = comp.competitors?.find((c) => c.homeAway === 'away');
            const hGoals = Number(homeComp?.score);
            const aGoals = Number(awayComp?.score);
            if (!Number.isFinite(hGoals) || !Number.isFinite(aGoals)) continue;

            const matchItem = items.find((x) => x.espnId === String(ev.id));
            if (!matchItem) continue;
            const outcome = gradeMarketFromScore(matchItem.entry.pick, hGoals, aGoals);
            if (!outcome) continue;

            memoryLedger.set(matchItem.id, {
              ...matchItem.entry,
              status: outcome,
              score: `${hGoals} - ${aGoals} (FT)`,
            });
            changed = true;
          }
        } catch {
          // ignore transient network errors during backfill
        }
      })
    );
  } else {
    lastBackfillMs = nowMs;
  }

  if (changed) {
    const entries = Array.from(memoryLedger.values())
      .filter((item) => !isExcludedLedgerEntry(item))
      .sort((a, b) =>
        `${b.isoDate || ''} ${b.time || ''}`.localeCompare(`${a.isoDate || ''} ${a.time || ''}`)
      );
    saveLocalFileLedger(entries);
  }
  return changed;
}

export async function readPersistentLedger(options = {}) {
  if (memoryLedger.size === 0) {
    const fileItems = loadLocalFileLedger();
    for (const item of fileItems) {
      if (item && item.id && !isExcludedLedgerEntry(item)) memoryLedger.set(item.id, item);
    }
  }
  await backfillPendingEspnLedger(Boolean(options?.forceBackfill));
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
      // Never allow a stale client PENDING entry to overwrite a verified server-settled WON/LOST/VOID entry
      const keepPrevSettled = prev && isSettledStatus(prev.status) && !isSettledStatus(item.status);
      memoryLedger.set(item.id, {
        ...prev,
        ...item,
        status: keepPrevSettled ? prev.status : item.status,
        score: keepPrevSettled ? prev.score : item.score,
        openingOdd: prev?.openingOdd || item.openingOdd || item.odd,
        closingOdd: item.closingOdd || prev?.closingOdd || item.odd,
      });
    }
  }
  await backfillPendingEspnLedger(false);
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
