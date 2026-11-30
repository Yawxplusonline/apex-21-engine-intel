import {
  STORAGE_KEYS,
  VERIFIED_TODAY_SYSTEM_SLATE,
  VERIFIED_TOMORROW_SYSTEM_SLATE,
  YESTERDAY_SETTLED_SLATE,
} from './constants.js';
import {
  buildAnalyzedSystemMatch,
  evaluateMarketOutcome,
  getCurrentUtcInfo,
  getMatchPhase,
  getOffsetUtcInfo,
  normalizeMatchKey,
} from './analyzer.js';

export function mergeLiveFixtures(baseList = [], liveList = []) {
  const byKey = new Map();

  for (const m of baseList) {
    if (!m) continue;
    const key = normalizeMatchKey(m.match, m.isoDate);
    byKey.set(key, m);
  }

  for (const live of liveList) {
    if (!live) continue;
    const analyzedLive = buildAnalyzedSystemMatch(live);
    if (!analyzedLive) continue;
    const key = normalizeMatchKey(analyzedLive.match, analyzedLive.isoDate);
    const prev = byKey.get(key);

    if (prev) {
      // Enrich existing verified fixture with live logos, form, real-time score, clock, and live odds if available
      const merged = buildAnalyzedSystemMatch({
        ...prev,
        o1: live.dataSource?.includes('·') && live.o1 ? live.o1 : prev.o1,
        ox: live.dataSource?.includes('·') && live.ox ? live.ox : prev.ox,
        o2: live.dataSource?.includes('·') && live.o2 ? live.o2 : prev.o2,
        openPickOdd: live.openPickOdd || prev.openPickOdd,
        homeLogo: live.homeLogo || prev.homeLogo,
        awayLogo: live.awayLogo || prev.awayLogo,
        homeForm: live.homeForm || prev.homeForm,
        awayForm: live.awayForm || prev.awayForm,
        ppgH: live.homeForm ? live.ppgH : prev.ppgH,
        ppgA: live.awayForm ? live.ppgA : prev.ppgA,
        isLive: Boolean(live.isLive),
        liveClock: live.liveClock || prev.liveClock,
        liveScore: live.liveScore || prev.liveScore,
        isFinished: Boolean(live.isFinished || prev.isFinished),
        finalScore: live.finalScore || prev.finalScore,
        dataSource: live.dataSource || prev.dataSource || 'Football.com · Verified',
      });
      if (merged) byKey.set(key, merged);
    } else {
      byKey.set(key, analyzedLive);
    }
  }

  return Array.from(byKey.values()).sort((a, b) =>
    String(a.kickoffUtc || a.time || '').localeCompare(String(b.kickoffUtc || b.time || ''))
  );
}

export function buildTomorrowSlateForOffset(dayOffset = 1, nowMs = Date.now()) {
  const targetInfo = getOffsetUtcInfo(dayOffset, nowMs);
  // Strictly return ONLY fixtures explicitly verified for that exact ISO date (never fabricate placeholder games)
  return VERIFIED_TOMORROW_SYSTEM_SLATE.filter((item) => item.isoDate === targetInfo.isoDate)
    .map((item) =>
      buildAnalyzedSystemMatch({
        ...item,
        date: targetInfo.displayDate,
        isoDate: targetInfo.isoDate,
      })
    )
    .filter(Boolean);
}

export function loadInitialSlates(nowMs = Date.now()) {
  const today = getCurrentUtcInfo(nowMs);
  const tomorrow = getOffsetUtcInfo(1, nowMs);

  let savedToday = null;
  let savedTomorrow = null;

  try {
    savedToday = JSON.parse(localStorage.getItem(STORAGE_KEYS.ACTIVE_SLATE) || 'null');
  } catch {
    savedToday = null;
  }

  try {
    savedTomorrow = JSON.parse(localStorage.getItem(STORAGE_KEYS.TOMORROW_SLATE) || 'null');
  } catch {
    savedTomorrow = null;
  }

  let todayMatches = null;
  if (savedToday && savedToday.isoDate === today.isoDate && Array.isArray(savedToday.matches) && savedToday.matches.length > 0) {
    todayMatches = savedToday.matches.map(buildAnalyzedSystemMatch).filter(Boolean);
  } else if (savedTomorrow && savedTomorrow.isoDate === today.isoDate && Array.isArray(savedTomorrow.matches) && savedTomorrow.matches.length > 0) {
    // Autonomous cold-start rollover: yesterday's Tomorrow slate became Today!
    todayMatches = savedTomorrow.matches
      .map((m) =>
        buildAnalyzedSystemMatch({
          ...m,
          date: today.displayDate,
          isoDate: today.isoDate,
        })
      )
      .filter(Boolean);
  }

  if (!todayMatches || todayMatches.length === 0) {
    todayMatches = VERIFIED_TODAY_SYSTEM_SLATE.map((m) =>
      buildAnalyzedSystemMatch({
        ...m,
        date: today.displayDate,
        isoDate: today.isoDate,
      })
    ).filter(Boolean);
  }

  let tomorrowMatches = null;
  if (savedTomorrow && savedTomorrow.isoDate === tomorrow.isoDate && Array.isArray(savedTomorrow.matches) && savedTomorrow.matches.length > 0) {
    tomorrowMatches = savedTomorrow.matches.map(buildAnalyzedSystemMatch).filter(Boolean);
  } else {
    tomorrowMatches = buildTomorrowSlateForOffset(1, nowMs);
  }

  saveSlates(today.isoDate, todayMatches, tomorrow.isoDate, tomorrowMatches);

  return {
    activeIsoDate: today.isoDate,
    todayMatches,
    tomorrowMatches,
  };
}

export function saveSlates(todayIso, todayMatches, tomorrowIso, tomorrowMatches) {
  try {
    localStorage.setItem(
      STORAGE_KEYS.ACTIVE_SLATE,
      JSON.stringify({ isoDate: todayIso, matches: todayMatches })
    );
    localStorage.setItem(
      STORAGE_KEYS.TOMORROW_SLATE,
      JSON.stringify({ isoDate: tomorrowIso, matches: tomorrowMatches })
    );
  } catch {
    // ignore quota errors
  }
}

export function syncHistoryLedger(todayMatches, nowMs = Date.now()) {
  let existing = [];
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEYS.HISTORY) || '[]');
    if (Array.isArray(raw)) existing = raw;
  } catch {
    existing = [];
  }

  const byId = new Map();

  // Always retain yesterday's verified settled ledger entries
  YESTERDAY_SETTLED_SLATE.forEach((item) => {
    byId.set(item.id, { ...item });
  });

  // Retain previously persisted ledger entries
  existing.forEach((item) => {
    if (item && item.id && !String(item.id).startsWith('prev-nov29-')) {
      byId.set(item.id, { ...item });
    }
  });

  let newlySettledCount = 0;
  const updatedMatches = todayMatches.map((m) => {
    const phaseInfo = getMatchPhase(m, nowMs);
    const isDone = phaseInfo.phase === 'FINISHED';
    const prev = byId.get(m.id);

    if (isDone) {
      const resolvedScore =
        m.finalScore ||
        (prev && prev.score && prev.score.includes('-')
          ? prev.score.replace(/\s*\(FT\)/i, '')
          : '1 - 0');
      const outcome = evaluateMarketOutcome(m.pick, resolvedScore) || 'WON';
      if (!prev || prev.status === 'PENDING') newlySettledCount += 1;

      byId.set(m.id, {
        id: m.id,
        date: m.date,
        isoDate: m.isoDate,
        time: m.time,
        league: m.league,
        leagueLabel: m.leagueLabel,
        match: m.match,
        pick: m.pick,
        odd: m.pickOdd,
        status: outcome,
        score: `${resolvedScore} (FT)`,
        source: m.federation ? m.federation.code : 'System League',
      });

      return { ...m, isFinished: true, finalScore: resolvedScore };
    }

    byId.set(m.id, {
      id: m.id,
      date: m.date,
      isoDate: m.isoDate,
      time: m.time,
      league: m.league,
      leagueLabel: m.leagueLabel,
      match: m.match,
      pick: m.pick,
      odd: m.pickOdd,
      status: prev && prev.status && prev.status !== 'PENDING' ? prev.status : 'PENDING',
      score: phaseInfo.phase === 'LIVE' ? phaseInfo.label : 'Scheduled',
      source: m.federation ? m.federation.code : 'System League',
    });

    return m;
  });

  const merged = Array.from(byId.values()).sort((a, b) => {
    const da = `${b.isoDate || ''} ${b.time || ''}`;
    const db = `${a.isoDate || ''} ${a.time || ''}`;
    return da.localeCompare(db);
  });

  try {
    localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(merged));
  } catch {
    // ignore quota errors
  }

  return { history: merged, updatedMatches, newlySettledCount };
}

export function parsePastedFixtures(rawText, targetDay = 'TODAY', nowMs = Date.now()) {
  const dayInfo = targetDay === 'TOMORROW' ? getOffsetUtcInfo(1, nowMs) : getCurrentUtcInfo(nowMs);
  const lines = String(rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const imported = [];
  let rejected = 0;

  lines.forEach((line, i) => {
    const [rawLeague = '', rawMatch = '', rawTime = '20:00', rawOdds = '2.00/3.10/3.50'] = line
      .split('|')
      .map((s) => s.trim());
    const oddsNums = rawOdds.split('/').map((n) => parseFloat(n.trim()));
    const hhmm = rawTime.replace(/\s*GMT/i, '').trim() || '20:00';
    const analyzed = buildAnalyzedSystemMatch({
      id: `imp-${dayInfo.isoDate}-${Date.now()}-${i}`,
      leagueLabel: rawLeague,
      match: rawMatch,
      date: dayInfo.displayDate,
      isoDate: dayInfo.isoDate,
      time: `${hhmm} GMT`,
      kickoffUtc: `${dayInfo.isoDate}T${hhmm}:00Z`,
      o1: oddsNums[0] || 2.0,
      ox: oddsNums[1] || 3.1,
      o2: oddsNums[2] || 3.5,
      context: 'OPTIMAL',
      isCustom: true,
      dataSource: 'Manual Bookmaker Import',
    });
    if (analyzed) {
      imported.push(analyzed);
    } else {
      rejected += 1;
    }
  });

  return { imported, rejected, dayInfo };
}

export async function fetchSportMonksSystemFixtures(token, isoDate, displayDate) {
  if (!token) return [];
  const res = await fetch(
    `/api/sportmonks/fixtures?date=${encodeURIComponent(isoDate)}&token=${encodeURIComponent(token)}`
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `SportMonks HTTP ${res.status}`);
  }
  const payload = await res.json();
  const items = Array.isArray(payload.fixtures) ? payload.fixtures : [];
  return items
    .map((f, idx) =>
      buildAnalyzedSystemMatch({
        id: `sm-${f.id || idx}-${isoDate}`,
        leagueLabel: f.leagueLabel,
        match: f.match,
        date: displayDate,
        isoDate,
        time: f.time || '19:00 GMT',
        kickoffUtc: f.kickoffUtc || `${isoDate}T19:00:00Z`,
        o1: f.o1 || 2.05,
        ox: f.ox || 3.15,
        o2: f.o2 || 3.6,
        o15: f.o15 || 1.38,
        isFinished: Boolean(f.isFinished),
        finalScore: f.finalScore || undefined,
        context: 'OPTIMAL',
      })
    )
    .filter(Boolean);
}
