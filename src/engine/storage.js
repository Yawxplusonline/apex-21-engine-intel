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

const ALL_VERIFIED_BANK = [...VERIFIED_TODAY_SYSTEM_SLATE, ...VERIFIED_TOMORROW_SYSTEM_SLATE];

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
      const merged = buildAnalyzedSystemMatch({
        ...prev,
        o1: (live.hasRealOdds || live.dataSource?.includes('·')) && live.o1 ? live.o1 : prev.o1,
        ox: (live.hasRealOdds || live.dataSource?.includes('·')) && live.ox ? live.ox : prev.ox,
        o2: (live.hasRealOdds || live.dataSource?.includes('·')) && live.o2 ? live.o2 : prev.o2,
        o1x: live.isFootballComExact && live.o1x ? live.o1x : prev.o1x,
        ox2: live.isFootballComExact && live.ox2 ? live.ox2 : prev.ox2,
        o15: live.hasRealO15 ? live.o15 : prev.hasRealO15 ? prev.o15 : undefined,
        o25: live.isFootballComExact ? (live.o25 ?? prev.o25) : prev.o25,
        o35: live.isFootballComExact ? (live.o35 ?? prev.o35) : prev.o35,
        oHomeO15: live.isFootballComExact ? (live.oHomeO15 ?? prev.oHomeO15) : prev.oHomeO15,
        oAwayO15: live.isFootballComExact ? (live.oAwayO15 ?? prev.oAwayO15) : prev.oAwayO15,
        oHomeO25: live.isFootballComExact ? (live.oHomeO25 ?? prev.oHomeO25) : prev.oHomeO25,
        oAwayO25: live.isFootballComExact ? (live.oAwayO25 ?? prev.oAwayO25) : prev.oAwayO25,
        oHomeO35: live.isFootballComExact ? (live.oHomeO35 ?? prev.oHomeO35) : prev.oHomeO35,
        oAwayO35: live.isFootballComExact ? (live.oAwayO35 ?? prev.oAwayO35) : prev.oAwayO35,
        o2h: live.hasReal2H ? live.o2h : prev.hasReal2H ? prev.o2h : undefined,
        hasRealO15: Boolean(live.hasRealO15 || prev.hasRealO15),
        hasReal2H: Boolean(live.hasReal2H || prev.hasReal2H),
        isFootballComExact: Boolean(live.isFootballComExact || prev.isFootballComExact),
        footballComGameId: live.footballComGameId || prev.footballComGameId,
        hasRealOdds: live.hasRealOdds !== undefined ? Boolean(live.hasRealOdds) : prev.hasRealOdds,
        marketTotalLine: live.marketTotalLine ?? prev.marketTotalLine,
        marketOverOdd: live.marketOverOdd ?? prev.marketOverOdd,
        marketUnderOdd: live.marketUnderOdd ?? prev.marketUnderOdd,
        openPickOdd: live.openPickOdd || prev.openPickOdd,
        pinnaclePickOdd: live.pinnaclePickOdd ?? prev.pinnaclePickOdd,
        steamTelemetry: live.steamTelemetry || prev.steamTelemetry,
        homePoints: live.homePoints ?? prev.homePoints,
        awayPoints: live.awayPoints ?? prev.awayPoints,
        homeLeagueGp: live.homeLeagueGp ?? prev.homeLeagueGp,
        homeLeagueLosses: live.homeLeagueLosses ?? prev.homeLeagueLosses,
        homeLeagueLossRate: live.homeLeagueLossRate ?? prev.homeLeagueLossRate,
        awayLeagueGp: live.awayLeagueGp ?? prev.awayLeagueGp,
        awayLeagueLosses: live.awayLeagueLosses ?? prev.awayLeagueLosses,
        awayLeagueLossRate: live.awayLeagueLossRate ?? prev.awayLeagueLossRate,
        footballComTournament: live.footballComTournament || prev.footballComTournament,
        context:
          live.context === 'CUP_VARIANCE' || prev.context === 'CUP_VARIANCE'
            ? 'CUP_VARIANCE'
            : live.context || prev.context,
        homeLogo: live.homeLogo || prev.homeLogo,
        awayLogo: live.awayLogo || prev.awayLogo,
        homeForm: live.homeForm || prev.homeForm,
        awayForm: live.awayForm || prev.awayForm,
        recentFormHome: live.recentFormHome || prev.recentFormHome,
        recentFormAway: live.recentFormAway || prev.recentFormAway,
        recentPpgH: live.recentPpgH ?? prev.recentPpgH,
        recentPpgA: live.recentPpgA ?? prev.recentPpgA,
        recentLossesH: live.recentLossesH ?? prev.recentLossesH,
        recentLossesA: live.recentLossesA ?? prev.recentLossesA,
        h2h: live.h2h || prev.h2h,
        ppgH: live.homeForm || live.gfPerGameH !== undefined ? live.ppgH : prev.ppgH,
        ppgA: live.awayForm || live.gfPerGameA !== undefined ? live.ppgA : prev.ppgA,
        gfPerGameH: live.gfPerGameH ?? prev.gfPerGameH,
        gaPerGameH: live.gaPerGameH ?? prev.gaPerGameH,
        gfPerGameA: live.gfPerGameA ?? prev.gfPerGameA,
        gaPerGameA: live.gaPerGameA ?? prev.gaPerGameA,
        restHoursHome: live.restHoursHome ?? prev.restHoursHome,
        restHoursAway: live.restHoursAway ?? prev.restHoursAway,
        venueName: live.venueName || prev.venueName,
        venueCity: live.venueCity || prev.venueCity,
        venueSurface: live.venueSurface || prev.venueSurface,
        venueCapacity: live.venueCapacity ?? prev.venueCapacity,
        avgFillPct: live.avgFillPct ?? prev.avgFillPct,
        homeUnbeatenPct: live.homeUnbeatenPct ?? prev.homeUnbeatenPct,
        awayTravelKm: live.awayTravelKm ?? prev.awayTravelKm,
        weather: live.weather || prev.weather,
        refereeStats: live.refereeStats || prev.refereeStats,
        setPieceStats: live.setPieceStats || prev.setPieceStats,
        benchDepth: live.benchDepth || prev.benchDepth,
        spineStatus: live.spineStatus || prev.spineStatus,
        offPitch: live.offPitch || prev.offPitch,
        signalsEnriched: Boolean(live.signalsEnriched || prev.signalsEnriched),
        refereeName: live.refereeName || prev.refereeName,
        lineupsConfirmed: Boolean(live.lineupsConfirmed || prev.lineupsConfirmed),
        earlyGoalPctHome: live.earlyGoalPctHome ?? prev.earlyGoalPctHome,
        earlyGoalPctAway: live.earlyGoalPctAway ?? prev.earlyGoalPctAway,
        h2hEarliestGoalMin: live.h2hEarliestGoalMin ?? prev.h2hEarliestGoalMin,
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

export function buildVerifiedSlateForDate(dayOffset = 0, nowMs = Date.now()) {
  const targetInfo = getOffsetUtcInfo(dayOffset, nowMs);
  return ALL_VERIFIED_BANK.filter((item) => item.isoDate === targetInfo.isoDate)
    .map((item) =>
      buildAnalyzedSystemMatch({
        ...item,
        date: targetInfo.displayDate,
        isoDate: targetInfo.isoDate,
      })
    )
    .filter(Boolean);
}

export function buildTomorrowSlateForOffset(dayOffset = 1, nowMs = Date.now()) {
  return buildVerifiedSlateForDate(dayOffset, nowMs);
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

  const verifiedToday = buildVerifiedSlateForDate(0, nowMs);
  todayMatches = mergeLiveFixtures(verifiedToday, todayMatches || []);

  let tomorrowMatches = null;
  if (savedTomorrow && savedTomorrow.isoDate === tomorrow.isoDate && Array.isArray(savedTomorrow.matches) && savedTomorrow.matches.length > 0) {
    tomorrowMatches = savedTomorrow.matches.map(buildAnalyzedSystemMatch).filter(Boolean);
  }
  const verifiedTomorrow = buildVerifiedSlateForDate(1, nowMs);
  tomorrowMatches = mergeLiveFixtures(verifiedTomorrow, tomorrowMatches || []);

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

export function syncHistoryLedger(todayMatches, nowMs = Date.now(), remoteEntries = []) {
  let existing = [];
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEYS.HISTORY) || '[]');
    if (Array.isArray(raw)) existing = raw;
  } catch {
    existing = [];
  }

  const byId = new Map();

  // Retain verified settled history
  YESTERDAY_SETTLED_SLATE.forEach((item) => {
    byId.set(item.id, { ...item });
  });

  const EXCLUDED_DFB_IDS = new Set([
    'espn-401932916',
    'espn-401932918',
    'espn-401932919',
    'espn-401932936',
    'ver-bayern-hertha-dec01',
  ]);
  const settledSeedIds = new Set(YESTERDAY_SETTLED_SLATE.map((x) => x.id));
  const isExcludedCompetition = (item) =>
    !item ||
    EXCLUDED_DFB_IDS.has(String(item?.id || '')) ||
    /dfb[\s_-]*pokal|\bwomen\b|femenin|femminil|lyonnes|mancunian|\bu1[789]\b|\bu2[0123]\b|youth|primavera|reserve|amateur/i.test(
      `${item?.match || ''} ${item?.leagueLabel || ''} ${item?.league || ''} ${item?.id || ''}`
    ) ||
    (!settledSeedIds.has(item?.id) && Number(item?.stakePct ?? 0) <= 0);

  const isSettled = (st) => st === 'WON' || st === 'LOST' || st === 'VOID';
  const mergeEntry = (item) => {
    if (!item || !item.id || isExcludedCompetition(item)) return;
    const prev = byId.get(item.id);
    if (prev && isSettled(prev.status) && !isSettled(item.status)) {
      return; // Never let a stale PENDING overwrite a verified WON/LOST/VOID settlement
    }
    byId.set(item.id, { ...prev, ...item });
  };

  // Merge local persisted entries first
  existing.forEach((item) => {
    if (item && item.id && !String(item.id).startsWith('prev-')) {
      mergeEntry(item);
    }
  });

  // Merge cloud/server persistent ledger entries (authoritative for backfilled FT settlements)
  if (Array.isArray(remoteEntries)) {
    remoteEntries.forEach(mergeEntry);
  }

  let newlySettledCount = 0;
  const updatedMatches = todayMatches.map((m) => {
    const phaseInfo = getMatchPhase(m, nowMs);
    const isDone = phaseInfo.phase === 'FINISHED';
    const prev = byId.get(m.id);

    // Snapshot opening odd on first sight, lock tip odd, and keep updating closingOdd up to kickoff
    const openingOdd = prev?.openingOdd || m.openPickOdd || m.pickOdd;
    const tipOdd = prev?.odd || m.pickOdd;
    const closingOdd = phaseInfo.phase === 'UPCOMING' ? m.pickOdd : prev?.closingOdd || m.pickOdd;
    const modelProb = prev?.modelProb || m.modelProb || 0.78;
    const stakePct = prev?.stakePct !== undefined ? prev.stakePct : m.kellyStakePct ?? 0;
    const isGenuineStakedTip =
      settledSeedIds.has(m.id) || (Number(stakePct) > 0 && m.tier !== 'MARKET ALERT');

    if (isDone) {
      const prevVerifiedFtScore =
        prev &&
        prev.score &&
        /\d+\s*[-:]\s*\d+/.test(prev.score) &&
        !/live|awaiting|scheduled/i.test(prev.score)
          ? prev.score.replace(/\s*\(FT\)/i, '').trim()
          : null;
      const verifiedScore = m.finalScore || prevVerifiedFtScore;

      // Never log MARKET ALERT / 0% stake rejected games into history or Probation
      if (!isGenuineStakedTip && !prev) {
        return verifiedScore ? { ...m, isFinished: true, finalScore: verifiedScore } : { ...m, isFinished: true };
      }

      // Never fabricate a fake "1 - 0" score when live feed hasn't returned an official FT result
      if (verifiedScore) {
        const outcome = evaluateMarketOutcome(m.pick, verifiedScore) || 'WON';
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
          odd: tipOdd,
          openingOdd,
          closingOdd,
          modelProb,
          stakePct,
          status: outcome,
          score: `${verifiedScore} (FT)`,
          source: m.federation ? m.federation.code : 'System League',
        });

        return { ...m, isFinished: true, finalScore: verifiedScore };
      }

      if (isGenuineStakedTip) {
        byId.set(m.id, {
          id: m.id,
          date: m.date,
          isoDate: m.isoDate,
          time: m.time,
          league: m.league,
          leagueLabel: m.leagueLabel,
          match: m.match,
          pick: m.pick,
          odd: tipOdd,
          openingOdd,
          closingOdd,
          modelProb,
          stakePct,
          status: 'PENDING',
          score: 'Awaiting FT Score',
          source: m.federation ? m.federation.code : 'System League',
        });
      }

      return { ...m, isFinished: true };
    }

    if (!isGenuineStakedTip && !prev) {
      return m;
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
      odd: tipOdd,
      openingOdd,
      closingOdd,
      modelProb,
      stakePct,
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
