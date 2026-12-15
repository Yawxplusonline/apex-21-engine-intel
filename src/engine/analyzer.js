import {
  ALLOWED_SYSTEM_LEAGUE_IDS,
  ELITE_STREAK_CLUBS,
  FEDERATION_PROFILES,
  FIERCE_DERBIES,
  LEAGUES,
  OVER_05_STEPDOWN_CLUBS,
  OVER_15_STEPDOWN_CLUBS,
  SECOND_HALF_HIGHEST_CLUBS,
  SEEDED_PROBATION_CLUBS,
  SLOW_START_LEAGUE_IDS,
  TEAM_ALIASES,
  TEAM_ONLY_TARGETS,
} from './constants.js';
import {
  computeDixonColesModel,
  computeExpectedValue,
  computeHalfSplitModel,
  computeQuarterKellyStake,
} from './quant.js';
import { buildMatchTeamIntel } from './teamProfiles.js';

export function getOffsetUtcInfo(dayOffset = 0, nowMs = Date.now()) {
  const d = new Date(nowMs + dayOffset * 86400000);
  const isoDate = d.toISOString().slice(0, 10);
  const displayDate = d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  });
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  const ss = String(d.getUTCSeconds()).padStart(2, '0');
  return { isoDate, displayDate, gmtClock: `${hh}:${mm}:${ss} GMT`, shortClock: `${hh}:${mm} GMT` };
}

export function getCurrentUtcInfo(nowMs = Date.now()) {
  return getOffsetUtcInfo(0, nowMs);
}

export function getCountdownToMidnightUtc(nowMs = Date.now()) {
  const now = new Date(nowMs);
  const nextMidnight = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
    0,
    0,
    0
  );
  const diffSec = Math.max(0, Math.floor((nextMidnight - nowMs) / 1000));
  const hrs = String(Math.floor(diffSec / 3600)).padStart(2, '0');
  const mins = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
  const secs = String(diffSec % 60).padStart(2, '0');
  return `${hrs}h ${mins}m ${secs}s`;
}

export function getLeagueLabel(id) {
  const found = LEAGUES.find((l) => l.id === id);
  return found ? found.label : id;
}

export function normalizeClubKey(name = '') {
  return String(name || '')
    .toLowerCase()
    .replace(/\b(fc|sc|ac|cf|cd|as|cr|ir|afc|fk|bk|sk|ik|if|united|city)\b/g, (m) =>
      m === 'united' || m === 'city' ? m : ''
    )
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function buildProbationTeamMap(history = []) {
  const map = new Map();

  // 1. Seed permanently known prior-loss clubs (e.g., Kuching City — X2 @ 1.71 lost 2-0 FT)
  for (const item of SEEDED_PROBATION_CLUBS) {
    const key = normalizeClubKey(item.team);
    if (!key) continue;
    map.set(key, {
      ...item,
      lossCount: 1,
    });
  }

  // 2. Dynamically scan every LOST entry in the persistent Win/Loss Ledger (never 0% stake non-tips or Women/Youth)
  if (Array.isArray(history)) {
    for (const h of history) {
      if (!h || h.status !== 'LOST' || !h.match) continue;
      if (Number(h.stakePct ?? 0) <= 0) continue;
      if (
        /dfb[\s_-]*pokal|\bwomen\b|femenin|femminil|lyonnes|mancunian|\bu1[789]\b|\bu2[0123]\b|youth|primavera|reserve|amateur/i.test(
          `${h.match || ''} ${h.leagueLabel || ''}`
        )
      ) {
        continue;
      }
      const parts = String(h.match).split(/\s+vs\s+/i);
      const home = (parts[0] || '').trim();
      const away = (parts[1] || '').trim();
      const failedTeams =
        h.pick === '1X' ? [home] : h.pick === 'X2' ? [away] : [home, away];

      for (const teamName of failedTeams) {
        const key = normalizeClubKey(teamName);
        if (!key) continue;
        const prev = map.get(key);
        const alreadySameMatch = prev && prev.lastLossMatch === h.match;
        map.set(key, {
          team: teamName,
          lastLossMatch: h.match,
          lastLossPick: h.pick,
          lastLossOdd: Number(h.odd) || 0,
          lastLossScore: h.score || 'FT Loss',
          lastLossDate: h.isoDate || h.date || '',
          lossCount: alreadySameMatch ? prev.lossCount : (prev?.lossCount || 0) + 1,
          reason:
            prev?.reason && alreadySameMatch
              ? prev.reason
              : `Prior ${h.pick} @ ${Number(h.odd || 0).toFixed(2)} tip failed (${h.score || 'FT Loss'}) in ${h.match}`,
        });
      }
    }
  }

  return map;
}

export function evaluateProbationRequalification(match, probationMap) {
  if (!match || !(probationMap instanceof Map) || probationMap.size === 0) {
    return { onProbation: false, cleared: true, record: null, gatesPassed: 8, gatesTotal: 8, gates: [] };
  }

  const parts = String(match.match || '').split(/\s+vs\s+/i);
  const home = (parts[0] || '').trim();
  const away = (parts[1] || '').trim();
  const backedTeams =
    match.pick === '1X' ? [home] : match.pick === 'X2' ? [away] : [home, away];

  let matchedRecord = null;
  let backedSide = match.pick === 'X2' ? 'AWAY' : 'HOME';
  for (const t of backedTeams) {
    const key = normalizeClubKey(t);
    if (key && probationMap.has(key)) {
      matchedRecord = probationMap.get(key);
      if (t === away && match.pick !== '1X') backedSide = 'AWAY';
      break;
    }
  }

  if (!matchedRecord) {
    return { onProbation: false, cleared: true, record: null, gatesPassed: 8, gatesTotal: 8, gates: [] };
  }

  const teamFailsCount = match.tipSupport?.teamFails?.length ?? 0;
  const passCount = match.passCount ?? match.consensus ?? 0;
  const failCount = match.failCount ?? 0;
  const steamPct = Number(match.steamPct ?? 0);
  const overround = Number(match.overround ?? 108);
  const evPct = Number(match.evPct ?? 0);
  const modelProb = Number(match.modelProb ?? 0);
  const pickOdd = Number(match.pickOdd ?? 0);
  const lineupsConfirmed = Boolean(match.lineupsConfirmed);
  const lambdaH = Number(match.quant?.lambdaH ?? 1.25);
  const lambdaA = Number(match.quant?.lambdaA ?? 1.1);
  const backedXg = backedSide === 'HOME' ? lambdaH : lambdaA;
  const oppXg = backedSide === 'HOME' ? lambdaA : lambdaH;
  const xgDiff = Number((backedXg - oppXg).toFixed(2));
  const isCupOrTrap = match.context === 'CUP_VARIANCE' || match.context === 'TRAP';
  const isCrashed = Boolean(match.steamForensics?.isCrashedBottom);
  const restHours =
    backedSide === 'HOME'
      ? Number(match.restHoursHome ?? 120)
      : Number(match.restHoursAway ?? 120);
  const awayTravelKm = Number(match.awayTravelKm ?? 0);
  const fatigueOrTravelTrap =
    (Number.isFinite(restHours) && restHours < 72) ||
    (backedSide === 'AWAY' && Number.isFinite(awayTravelKm) && awayTravelKm > 1500);

  // 8-Gate Deep In-Depth Pre-Tip Re-Qualification Audit (protects BOTH All Positive EV ≥0.0% & Strict +5% EV)
  const gates = [
    {
      label: 'Gate 1 · 0 Structural Team Fails (E1/E3/E4/E8/E11–E13/E18)',
      passed: teamFailsCount === 0,
    },
    {
      label: 'Gate 2 · Elite 21-Pillar Consensus (≥19/21 PASS & 0 Fails)',
      passed: passCount >= 19 && failCount === 0,
    },
    {
      label: 'Gate 3 · Zero RLM Drift (≥0.0%) & Sharp Margin (≤106.5%)',
      passed: steamPct >= 0 && overround <= 106.5 && !isCrashed,
    },
    {
      label: 'Gate 4 · Confirmed Starting XI & True Deep Value (EV ≥+5.0%)',
      passed: lineupsConfirmed && evPct >= 5.0,
    },
    {
      label: 'Gate 5 · High-Confidence Dominance (≥78% Home 1X / ≥82% Away X2)',
      passed: match.pick === '1X' ? modelProb >= 0.78 : modelProb >= 0.82,
    },
    {
      label: 'Gate 6 · Positive xG Superiority (Diff ≥+0.45) & Opp xG ≤1.15',
      passed: xgDiff >= 0.45 && oppXg <= 1.15,
    },
    {
      label: 'Gate 7 · Domestic League Only (Zero Cup/Trap/Fatigue/Long-Travel)',
      passed: !isCupOrTrap && !fatigueOrTravelTrap,
    },
    {
      label: 'Gate 8 · High-Odds Away Trap Ban (No X2 >@1.40 Re-Entry)',
      passed: !(match.pick === 'X2' && pickOdd > 1.4),
    },
  ];

  const gatesPassed = gates.filter((g) => g.passed).length;
  return {
    onProbation: true,
    cleared: gatesPassed === gates.length,
    record: matchedRecord,
    gatesPassed,
    gatesTotal: gates.length,
    gates,
    xgDiff,
    oppXg,
  };
}

export function detectFierceDerby(matchName = '') {
  const parts = String(matchName || '').split(/\s+vs\s+/i);
  const home = (parts[0] || '').trim();
  const away = (parts[1] || '').trim();
  if (!home || !away) return { isDerby: false, name: null, reason: null };
  for (const d of FIERCE_DERBIES) {
    const ab = d.a.test(home) && d.b.test(away);
    const ba = d.a.test(away) && d.b.test(home);
    if (ab || ba) {
      return {
        isDerby: true,
        name: d.name,
        reason: `Fierce Local Derby Volatility (${d.name}): elevated red-card, penalty & H2H bogey-team upset risk`,
      };
    }
  }
  return { isDerby: false, name: null, reason: null };
}

export function isVerifiedTargetTeam(name) {
  const n = String(name || '').toLowerCase();
  return TEAM_ONLY_TARGETS.some((t) => n.includes(t.toLowerCase()));
}

export function matchesSelectedTeam(matchName, selectedTeam) {
  if (!selectedTeam) return true;
  const hay = String(matchName || '').toLowerCase();
  const key = selectedTeam.toLowerCase();
  const aliases = TEAM_ALIASES[key] || [key];
  return aliases.some((alias) => hay.includes(alias));
}

export function detectLeagueId(rawLeague, matchName = '') {
  const hay = `${rawLeague || ''} ${matchName || ''}`.toLowerCase();
  if (hay.includes('denmark') || hay.includes('1st division') || hay.includes('first division') || hay.includes('nordicbet')) return 'denmark2';
  if (hay.includes('morocco') || hay.includes('botola')) return 'morocco';
  if (hay.includes('ethiopia')) return 'ethiopia';
  if (hay.includes('iran') || hay.includes('persian gulf') || hay.includes('azadegan')) return 'iran';
  if (hay.includes('ghana')) return 'ghana';
  if (hay.includes('south africa') || hay.includes('psl') || hay.includes('betway premiership')) return 'southafrica';
  if (hay.includes('primera nacional')) return 'argentina_nac';
  if (hay.includes('argentina') || hay.includes('liga profesional') || hay.includes('lpf')) return 'argentina';
  if (hay.includes('caf confed')) return 'cafcc';
  if (hay.includes('afc cl2') || hay.includes('afc champions league two')) return 'afc2';
  if (hay.includes('afcon')) return 'afcon';
  if (hay.includes('egypt')) return 'egypt';
  if (hay.includes('algeria')) return 'algeria';
  if (hay.includes('senegal')) return 'senegal';
  if (hay.includes('mali')) return 'mali';
  if (hay.includes('kenya')) return 'kenya';
  if (isVerifiedTargetTeam(matchName) || hay.includes('verified')) return 'verified';
  return null;
}

export function getFederationProfile(leagueId) {
  return (
    FEDERATION_PROFILES[leagueId] || {
      code: 'FIFA',
      name: 'FIFA Member Association',
      style: 'Standard 21-engine tactical & market equilibrium',
    }
  );
}

export function safeOdd(val, fallback = 2.0) {
  const n = Number(val);
  return Number.isFinite(n) && n > 1.005 ? Number(n.toFixed(2)) : fallback;
}

export function normalizeMatchKey(matchStr, isoDate = '') {
  const norm = String(matchStr || '')
    .toLowerCase()
    .replace(/\binternazionale\b/g, 'inter milan')
    .replace(/\bbayern m[uü]nchen\b/g, 'bayern munich')
    .replace(/\bhertha berlin\b/g, 'hertha')
    .replace(/\bhertha bsc\b/g, 'hertha')
    .replace(/\b(fc|sc|ac|cf|cd|as|cr|ir|usm|js|mc|bsc|ik|if|nouakchott)\b/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  return `${isoDate}::${norm}`;
}

export function computeShannonEntropy(o1, ox, o2) {
  const s1 = safeOdd(o1, 2.1);
  const sx = safeOdd(ox, 3.1);
  const s2 = safeOdd(o2, 3.5);
  const sum = 1 / s1 + 1 / sx + 1 / s2;
  const probs = [1 / s1 / sum, 1 / sx / sum, 1 / s2 / sum];
  const h = -probs.reduce((acc, p) => (p > 0 ? acc + p * Math.log2(p) : acc), 0);
  const normalized = Number(((h / Math.log2(3)) * 100).toFixed(1));
  return { bits: Number(h.toFixed(3)), normalizedPct: normalized, probs };
}

const PUBLIC_GIANT_RE =
  /real madrid|barcelona|arsenal|manchester city|man city|liverpool|bayern|paris saint[- ]germain|\bpsg\b|inter( milan|nazionale)?\b|juventus|chelsea|al[- ]?hilal|manchester united|ac milan/i;

/**
 * Classifies an odds movement into:
 * - CRASHED_BOTTOM (≥20% ML / ≥12% DC drop — DO NOT CHASE BOTTOM)
 * - RLM_TRAP (reverse line drift / fake steam bounce)
 * - SMART_MONEY (fast 5–20m velocity, lower/system league, 60–90m leak window, or market lock)
 * - PUBLIC_HYPE (slow multi-hour drift on famous club or <15m weekend accumulator noise)
 * - NORMAL_FLOW (balanced liquidity)
 */
export function classifySteamForensics({
  openOdd,
  liveOdd,
  dropMinutes = 120,
  matchName = '',
  leagueId = '',
  minsToKo = null,
  isDoubleChance = true,
  marketLocked = false,
  hasE3News = false,
  hasE8Turmoil = false,
  evPct = 0,
  oppDcLabel = null,
  oppDcEvPct = null,
}) {
  const o = safeOdd(openOdd, 1.5);
  const c = safeOdd(liveOdd, 1.5);
  const totalDropPct = Number((((o - c) / o) * 100).toFixed(1));
  const bottomThreshold = isDoubleChance ? 12.0 : 20.0;
  const isCrashedBottom = totalDropPct >= bottomThreshold;
  const isPublicGiant = PUBLIC_GIANT_RE.test(matchName);
  const isLowerOrSystemLeague = leagueId && leagueId !== 'verified';

  const fastDrop = Number(dropMinutes) <= 25;
  const leakWindow = minsToKo !== null && minsToKo >= 45 && minsToKo <= 105;
  const earlyMorningWindow = minsToKo !== null && minsToKo >= 300;
  const lateAccaRush = minsToKo !== null && minsToKo >= 0 && minsToKo <= 20;

  let smartScore = 0;
  const smartClues = [];
  const publicClues = [];

  if (fastDrop && totalDropPct >= 3.0) {
    smartScore += 2;
    smartClues.push(`Rapid drop (${dropMinutes}m velocity)`);
  } else if (totalDropPct >= 2.5) {
    publicClues.push(`Gradual drift (${dropMinutes}m+)`);
  }

  if (isLowerOrSystemLeague) {
    smartScore += 1;
    smartClues.push('Mid/lower-tier system league (low casual hype)');
  } else if (isPublicGiant) {
    publicClues.push('High-profile club (heavy casual public action)');
  }

  if (leakWindow) {
    smartScore += 2;
    smartClues.push(`60–90m pre-KO team-sheet leak window (T-${minsToKo}m)`);
  } else if (earlyMorningWindow) {
    smartScore += 1;
    smartClues.push('Early limit opening window');
  } else if (lateAccaRush && !marketLocked) {
    publicClues.push(`Last-15m public accumulator window (T-${minsToKo}m)`);
  }

  if (marketLocked) {
    smartScore += 2;
    smartClues.push('Market lock-and-reopen jump detected');
  }
  if (hasE3News) {
    smartScore += 2;
    smartClues.push('E3 Spine/Injury RSS alert active');
  }
  if (hasE8Turmoil) {
    smartScore += 2;
    smartClues.push('E8 Off-Pitch/Wage turmoil RSS alert active');
  }

  let code = 'NORMAL_FLOW';
  let badge = 'NORMAL LIQUIDITY FLOW';
  let tone = 'slate';
  let causeGuess = 'Balanced two-way bookmaker liquidity with no abnormal syndicate plunge.';
  let actionAdvice = 'Evaluate strictly on Dixon-Coles EV % and Green-Light Sniper target odd.';
  let contrarianHint = null;

  if (isCrashedBottom) {
    code = 'CRASHED_BOTTOM';
    badge = `🛑 CRASHED BOTTOM (−${totalDropPct}% · DO NOT CHASE)`;
    tone = 'rose';
    causeGuess =
      hasE3News || hasE8Turmoil
        ? 'Confirmed behind-the-scenes team news/turmoil already fully priced into the market.'
        : fastDrop || marketLocked
        ? 'Violent syndicate plunge (likely lineup leak, heavy rotation, or opening line error) — value is now exhausted.'
        : 'Massive sustained drop (≥20% ML / ≥12% DC) — bookmakers have over-adjusted to the floor.';
    actionAdvice =
      'NEVER BUY AT THE BOTTOM: Verify Sofascore/FotMob team news immediately, skip the crashed straight win, and check Double Chance (1X/X2) or Goal line for residual value.';
    if (oppDcLabel && Number.isFinite(oppDcEvPct) && oppDcEvPct >= 1.5) {
      contrarianHint = `Contrarian Over-Adjustment Detected: Opposite ${oppDcLabel} now carries +${oppDcEvPct}% model EV!`;
    }
  } else if (totalDropPct <= -2.5) {
    code = 'RLM_TRAP';
    badge = `⚠ RLM / FAKE STEAM DRIFT (+${Math.abs(totalDropPct)}%)`;
    tone = 'rose';
    causeGuess = 'Odds drifting UP against this side — sharp money is opposing it or decoy steam just bounced.';
    actionAdvice = 'Hold off pre-match; verify confirmed StartXI (T-45m) and check for late injury/rotation leaks.';
  } else if (totalDropPct >= 3.0 && (smartScore >= 3 || (!isPublicGiant && fastDrop))) {
    code = 'SMART_MONEY';
    badge = `⚡ SHARP SMART MONEY (−${totalDropPct}%)`;
    tone = 'emerald';
    causeGuess = hasE3News
      ? 'Unannounced lineup / spine injury leak aligned with E3 RSS.'
      : hasE8Turmoil
      ? 'Off-pitch club turmoil / wage issue aligned with E8 RSS.'
      : isLowerOrSystemLeague
      ? 'Syndicate steam on low-public league (likely rotation, internal news, or opening line error).'
      : 'Fast institutional move inside sharp limit / lineup leak window.';
    actionAdvice =
      evPct >= 1.5
        ? `Early steam still holds +${evPct}% model EV — verify Sofascore/FotMob XI and stake Quarter-Kelly only while price stays above Sniper target.`
        : 'Real smart money moved this line, but current price has caught up to fair value — wait for live Sniper target or skip.';
  } else if (totalDropPct >= 2.5 && (isPublicGiant || lateAccaRush)) {
    code = 'PUBLIC_HYPE';
    badge = `📢 PUBLIC HYPE NOISE (−${totalDropPct}%)`;
    tone = 'amber';
    causeGuess = 'Gradual casual fan / weekend accumulator money piling onto a popular club — NOT hidden team news.';
    actionAdvice = 'Do NOT treat this drop as an insider tip; follow Dixon-Coles EV % & wait for live value.';
  }

  return {
    code,
    badge,
    tone,
    totalDropPct,
    bottomThreshold,
    isCrashedBottom,
    isPublicGiant,
    isLowerOrSystemLeague,
    fastDrop,
    leakWindow,
    earlyMorningWindow,
    lateAccaRush,
    marketLocked,
    smartScore,
    smartClues,
    publicClues,
    causeGuess,
    actionAdvice,
    contrarianHint,
  };
}

/**
 * Evaluates all 4 mandatory Smart Cash signals for Football.com / live system fixtures:
 * 1. Speed: Violent 5–20m plunge (≥3.0% within ≤20m)
 * 2. League Liquidity Profile: Mid/lower-tier & system leagues (low casual hype)
 * 3. Pre-KO Timing Window: Early morning limits (≥300m) OR T-60–90m XI leak window (45–105m)
 * 4. Lock Reaction & Bottom Cap: Market suspended/locked then dropped AND NOT crashed bottom (<20% ML / <12% DC)
 */
export function evaluateSmartCashSignals({
  openOdd,
  liveOdd,
  dropMinutes = 120,
  velocity20mDropPct = null,
  matchName = '',
  leagueId = '',
  minsToKo = null,
  isDoubleChance = true,
  marketLocked = false,
}) {
  const o = safeOdd(openOdd, 1.5);
  const c = safeOdd(liveOdd, 1.5);
  const totalDropPct = Number((((o - c) / o) * 100).toFixed(1));
  const effDropPct =
    Number.isFinite(Number(velocity20mDropPct)) && Number(velocity20mDropPct) > totalDropPct
      ? Number(velocity20mDropPct)
      : totalDropPct;

  const bottomCapPct = isDoubleChance ? 12.0 : 20.0;
  const isCrashedBottom = totalDropPct >= bottomCapPct;
  const isPublicGiant = PUBLIC_GIANT_RE.test(matchName);

  // Signal 1: Violent 5–20m plunge across books (≥3.0% drop inside ≤20m)
  const sig1Speed = effDropPct >= 3.0 && Number(dropMinutes) <= 20 && !isCrashedBottom;

  // Signal 2: Mid/lower-tier & system leagues (non-public-giant)
  const sig2League = Boolean(leagueId && leagueId !== 'verified') || !isPublicGiant;

  // Signal 3: Pre-KO Timing Window (Early morning limits ≥300m OR T-60–90m XI leak 45–105m)
  const inLeakWindow = minsToKo !== null && minsToKo >= 45 && minsToKo <= 105;
  const inEarlyLimits = minsToKo !== null && minsToKo >= 300;
  const sig3Timing = inLeakWindow || inEarlyLimits;
  const timingLabel = inLeakWindow
    ? `T-${minsToKo}m XI Leak Window ✓`
    : inEarlyLimits
    ? `Early Limits (T-${Math.round(minsToKo / 60)}h) ✓`
    : minsToKo !== null && minsToKo > 105 && minsToKo < 300
    ? `Pre-Leak (T-${Math.round(minsToKo / 60)}h)`
    : minsToKo !== null && minsToKo >= 0
    ? `Late Public Window (T-${minsToKo}m)`
    : 'In-Play / Settled';

  // Signal 4: Market suspends/locks then drops AND remains safely above bottom cap
  const sig4LockAndCap = Boolean(marketLocked) && effDropPct >= 3.0 && !isCrashedBottom;

  const signalsHit =
    Number(sig1Speed) + Number(sig2League) + Number(sig3Timing) + Number(sig4LockAndCap);
  const allFourMatched = sig1Speed && sig2League && sig3Timing && sig4LockAndCap;

  return {
    allFourMatched,
    signalsHit,
    totalDropPct,
    effDropPct,
    bottomCapPct,
    isCrashedBottom,
    sig1Speed,
    sig2League,
    sig3Timing,
    sig4LockAndCap,
    timingLabel,
    inLeakWindow,
    inEarlyLimits,
    isPublicGiant,
  };
}

const EXCLUDED_DFB_IDS = new Set([
  'espn-401932916',
  'espn-401932918',
  'espn-401932919',
  'espn-401932936',
  'ver-bayern-hertha-dec01',
]);

export function buildAnalyzedSystemMatch(raw) {
  if (
    EXCLUDED_DFB_IDS.has(String(raw?.id || '')) ||
    /dfb[\s_-]*pokal/i.test(
      `${raw?.leagueLabel || ''} ${raw?.league || ''} ${raw?.espnSummarySlug || ''}`
    )
  ) {
    return null;
  }
  const leagueId = ALLOWED_SYSTEM_LEAGUE_IDS.has(raw.league)
    ? raw.league
    : detectLeagueId(raw.leagueLabel || raw.league, raw.match);
  if (!leagueId || !ALLOWED_SYSTEM_LEAGUE_IDS.has(leagueId)) return null;

  const o1 = safeOdd(raw.o1, 2.1);
  const ox = safeOdd(raw.ox, 3.1);
  const o2 = safeOdd(raw.o2, 3.5);
  const overround = Number(((1 / o1 + 1 / ox + 1 / o2) * 100).toFixed(2));
  // Real market Double Chance odds already inherit 1X2 vig (no double-vig 0.96 haircut)
  const calc1x = Number(Math.max(1.02, (1 / (1 / o1 + 1 / ox)) * 0.995).toFixed(2));
  const calcX2 = Number(Math.max(1.02, (1 / (1 / o2 + 1 / ox)) * 0.995).toFixed(2));
  const o1x = safeOdd(raw.o1x, calc1x);
  const ox2 = safeOdd(raw.ox2, calcX2);
  const hasRealO15 =
    Number.isFinite(Number(raw.o15)) && Number(raw.o15) > 1.005 && raw.hasRealO15 !== false;
  const normFbOdd = (val) => {
    const n = Number(val);
    return Number.isFinite(n) && n > 1.005 ? Number(n.toFixed(2)) : null;
  };
  const o25 = normFbOdd(raw.o25 ?? raw.marketOverOdd);
  const o35 = normFbOdd(raw.o35);
  const oHomeO15 = normFbOdd(raw.oHomeO15);
  const oAwayO15 = normFbOdd(raw.oAwayO15);
  const oHomeO25 = normFbOdd(raw.oHomeO25);
  const oAwayO25 = normFbOdd(raw.oAwayO25);
  const oHomeO35 = normFbOdd(raw.oHomeO35);
  const oAwayO35 = normFbOdd(raw.oAwayO35);
  const o2h = Number.isFinite(Number(raw.o2h)) && Number(raw.o2h) > 1.005 ? Number(Number(raw.o2h).toFixed(2)) : null;
  const hasReal2H = Boolean(o2h !== null && raw.hasReal2H !== false);
  const isFootballComExact = Boolean(raw.isFootballComExact);

  const parts = String(raw.match || 'Home vs Away').split(/\s+vs\s+/i);
  const homeTeam = (parts[0] || 'Home').trim();
  const awayTeam = (parts[1] || 'Away').trim();
  const homeVerified = isVerifiedTargetTeam(homeTeam);
  const awayVerified = isVerifiedTargetTeam(awayTeam);
  const bothVerified = homeVerified && awayVerified;

  const ppgH = Number(raw.ppgH || 1.65);
  const ppgA = Number(raw.ppgA || 1.25);
  const xgDiffH = Number(raw.xgDiffH ?? Number(((ppgH - ppgA) * 0.6).toFixed(2)));
  const context = raw.context || 'OPTIMAL';
  const restHoursH = Number.isFinite(Number(raw.restHoursHome)) ? Number(raw.restHoursHome) : null;
  const restHoursA = Number.isFinite(Number(raw.restHoursAway)) ? Number(raw.restHoursAway) : null;

  // 1. Run Bayesian Market-Anchored Dixon-Coles Bivariate Poisson Goal Model
  const quant = computeDixonColesModel({
    leagueId,
    o1,
    ox,
    o2,
    marketTotalLine: Number.isFinite(Number(raw.marketTotalLine)) ? Number(raw.marketTotalLine) : null,
    marketOverOdd: Number.isFinite(Number(raw.marketOverOdd)) ? Number(raw.marketOverOdd) : null,
    marketUnderOdd: Number.isFinite(Number(raw.marketUnderOdd)) ? Number(raw.marketUnderOdd) : null,
    ppgH,
    ppgA,
    recentPpgH: Number.isFinite(Number(raw.recentPpgH)) ? Number(raw.recentPpgH) : null,
    recentPpgA: Number.isFinite(Number(raw.recentPpgA)) ? Number(raw.recentPpgA) : null,
    h2h: raw.h2h || null,
    gfPerGameH: Number.isFinite(Number(raw.gfPerGameH)) ? Number(raw.gfPerGameH) : null,
    gaPerGameH: Number.isFinite(Number(raw.gaPerGameH)) ? Number(raw.gaPerGameH) : null,
    gfPerGameA: Number.isFinite(Number(raw.gfPerGameA)) ? Number(raw.gfPerGameA) : null,
    gaPerGameA: Number.isFinite(Number(raw.gaPerGameA)) ? Number(raw.gaPerGameA) : null,
    xgDiffH,
    restHoursH,
    restHoursA,
    awayTravelKm: Number.isFinite(Number(raw.awayTravelKm)) ? Number(raw.awayTravelKm) : null,
    context,
    bothVerified,
  });

  // Compute realistic Over 1.5 odd from real market O/U line when available (prevents fake @1.38 leakage)
  const o15 = hasRealO15
    ? safeOdd(raw.o15, 1.3)
    : quant.marketBookieOdds?.over15 || Number(Math.max(1.08, quant.fairOdds.over15 * 0.96).toFixed(2));

  // 2. Priority Market Selection: focuses on 1X (Home or Draw, 27W-0L) & Denmark Over 1.5 Goals (1W-0L)
  // Stricter bar for X2 (Away or Draw): requires clear dominance (≥70-72%) & never backs a seeded-probation away club unless ≥82%
  let pick = '1X';
  let pickOdd = o1x;
  let modelProb = quant.probs.dc1X;
  let fairOdd = quant.fairOdds.dc1X;

  if (leagueId === 'denmark2') {
    pick = 'Over 1.5 Goals';
    pickOdd = o15;
    modelProb = quant.probs.over15;
    fairOdd = quant.fairOdds.over15;
  } else {
    const ev1X = computeExpectedValue(quant.probs.dc1X, o1x);
    const evX2 = computeExpectedValue(quant.probs.dcX2, ox2);
    const awayKey = normalizeClubKey(awayTeam);
    const awaySeededProbation = SEEDED_PROBATION_CLUBS.some(
      (c) => normalizeClubKey(c.team) === awayKey
    );

    const pickAwayByModel =
      !bothVerified &&
      (!awaySeededProbation || quant.probs.dcX2 >= 0.82) &&
      ((quant.probs.dcX2 >= 0.72 && quant.probs.dcX2 > quant.probs.dc1X + 0.06) ||
        (awayVerified && !homeVerified && o2 < o1 && quant.probs.dcX2 >= 0.7) ||
        (evX2 > ev1X + 5.0 && quant.probs.dcX2 >= 0.7));

    if (pickAwayByModel) {
      pick = 'X2';
      pickOdd = ox2;
      modelProb = quant.probs.dcX2;
      fairOdd = quant.fairOdds.dcX2;
    } else {
      pick = '1X';
      pickOdd = o1x;
      modelProb = quant.probs.dc1X;
      fairOdd = quant.fairOdds.dc1X;
    }
  }

  // Fierce Local Derby & Short-Turnaround (<96h) Volatility Calibration
  const derbyGuard = detectFierceDerby(raw.match || `${homeTeam} vs ${awayTeam}`);
  const backedRestCheck = pick === 'X2' ? restHoursA : restHoursH;
  const oppRestCheck = pick === 'X2' ? restHoursH : restHoursA;
  const shortTurnaround96h = backedRestCheck !== null && backedRestCheck < 96;

  if ((pick === '1X' || pick === 'X2') && derbyGuard.isDerby) {
    // Apply realistic 3.5% derby volatility hair-cut (elevated red-card, penalty & H2H upset variance)
    modelProb = Number(Math.max(0.4, modelProb - 0.035).toFixed(4));
    fairOdd = Number((1 / Math.max(0.05, modelProb)).toFixed(2));
  }
  if ((pick === '1X' || pick === 'X2') && shortTurnaround96h && (derbyGuard.isDerby || pickOdd < 1.25)) {
    // Apply 2.5% short-turnaround fatigue hair-cut when playing <96h after a midweek match
    modelProb = Number(Math.max(0.4, modelProb - 0.025).toFixed(4));
    fairOdd = Number((1 / Math.max(0.05, modelProb)).toFixed(2));
  }

  const evPct = computeExpectedValue(modelProb, pickOdd);
  const kellyStakePct = computeQuarterKellyStake(modelProb, pickOdd, 1.16);
  const modelProbPct = Number((modelProb * 100).toFixed(1));

  const openPickOdd = safeOdd(raw.openPickOdd, Number((pickOdd + 0.04).toFixed(2)));
  const steamPct = Number((((openPickOdd - pickOdd) / openPickOdd) * 100).toFixed(1));
  const federation = getFederationProfile(leagueId);
  const entropy = computeShannonEntropy(o1, ox, o2);

  const vigFreePickProb =
    pick === '1X'
      ? Number(((entropy.probs[0] + entropy.probs[1]) * 100).toFixed(1))
      : pick === 'X2'
      ? Number(((entropy.probs[2] + entropy.probs[1]) * 100).toFixed(1))
      : Number(Math.min(89, (1 / o15) * 100 * 0.96).toFixed(1));

  const modelEdgePct = Number((modelProbPct - vigFreePickProb).toFixed(1));

  // Sharp benchmark comparison if Pinnacle odds exist (from The Odds API)
  const pinnacleOdd = Number.isFinite(Number(raw.pinnaclePickOdd)) ? Number(raw.pinnaclePickOdd) : null;
  const sharpEdgePct = pinnacleOdd ? Number((((pickOdd / pinnacleOdd) - 1) * 100).toFixed(2)) : null;

  // 3. 5-Minute & 10-Minute Interval Evaluation (Poisson-backed + Early-Goal Gate)
  const isSlowStart = SLOW_START_LEAGUE_IDS.has(leagueId);
  const hasVerifiedIntervalStats = Boolean(raw.earlyGoalPctHome !== undefined && raw.h2hEarliestGoalMin !== undefined);
  const earlyH = Number(raw.earlyGoalPctHome ?? Number(((1 - quant.probs.under05_5m) * 100).toFixed(1)));
  const earlyA = Number(raw.earlyGoalPctAway ?? Number(((1 - quant.probs.under05_5m) * 100).toFixed(1)));
  const h2hMin = Number(raw.h2hEarliestGoalMin ?? 18);
  const odd5m = safeOdd(raw.odd5mUnder05, Number(Math.max(1.06, (1 / quant.probs.under05_5m) * 0.96).toFixed(2)));
  const odd10m = safeOdd(raw.odd10mDraw, Number(Math.max(1.12, (1 / quant.probs.draw_10m) * 0.96).toFixed(2)));
  const ev5mPct = computeExpectedValue(quant.probs.under05_5m, odd5m);
  const ev10mPct = computeExpectedValue(quant.probs.draw_10m, odd10m);
  const kelly5mPct = computeQuarterKellyStake(quant.probs.under05_5m, odd5m, 1.1);
  const kelly10mPct = computeQuarterKellyStake(quant.probs.draw_10m, odd10m, 1.16);
  const target5mOdd = Number(Math.max(1.1, (1 / Math.max(0.05, quant.probs.under05_5m)) * 1.02).toFixed(2));
  const target10mOdd = Number(Math.max(1.18, (1 / Math.max(0.05, quant.probs.draw_10m)) * 1.02).toFixed(2));

  const intervalQualified =
    isSlowStart &&
    context !== 'CUP_VARIANCE' &&
    o1 >= 1.4 &&
    earlyH < 10 &&
    earlyA < 10 &&
    h2hMin >= 10 &&
    odd10m >= 1.1;

  // 4. Live 10-Signal 21-Engine Audit (Eliminates NEUTRAL blind spots with real Weather, Travel km, RSS, Set-Piece, Bench, Referee & Fortress signals)
  const hasRealForm = Boolean(raw.homeForm || raw.awayForm || quant.hasRealGoalRates || raw.ppgH);
  const hasLineups = Boolean(raw.lineupsConfirmed);
  const spine = raw.spineStatus || null;
  const refStats = raw.refereeStats || null;
  const spStats = raw.setPieceStats || null;
  const bench = raw.benchDepth || null;
  const offPitch = raw.offPitch || null;
  const weather = raw.weather || null;
  const awayTravelKm = Number.isFinite(Number(raw.awayTravelKm)) ? Number(raw.awayTravelKm) : null;
  const venueSurface = raw.venueSurface || '';
  const venueCapacity = Number.isFinite(Number(raw.venueCapacity)) ? Number(raw.venueCapacity) : null;
  const avgFillPct = Number.isFinite(Number(raw.avgFillPct)) ? Number(raw.avgFillPct) : null;
  const homeUnbeatenPct = Number.isFinite(Number(raw.homeUnbeatenPct)) ? Number(raw.homeUnbeatenPct) : null;

  // Minutes to kickoff for Signal 5 (45–60m XI Execution Gate)
  const koMs = raw.kickoffUtc ? Date.parse(raw.kickoffUtc) : NaN;
  const minsToKo = !Number.isNaN(koMs) ? Math.round((koMs - Date.now()) / 60000) : null;

  // Club-Specific Domestic vs. International Strength/Weakness Intelligence (87 tracked clubs)
  const teamIntel = buildMatchTeamIntel({
    raw,
    leagueId,
    homeTeam,
    awayTeam,
    pick,
    federation,
    restHoursH,
    restHoursA,
    weather,
    ppgA,
  });

  const postMidweekRestTrap = Boolean(
    (pick === '1X' || pick === 'X2') &&
      backedRestCheck !== null &&
      oppRestCheck !== null &&
      backedRestCheck <= 102 &&
      oppRestCheck - backedRestCheck >= 72 &&
      (pickOdd < 1.18 || evPct < 2.5)
  );

  const hasFatigueRisk =
    context === 'FATIGUE' ||
    teamIntel.e13TeamFail ||
    ((pick === '1X' || pick === 'X2') && backedRestCheck !== null && backedRestCheck < 96) ||
    postMidweekRestTrap ||
    (pick === 'X2' && awayTravelKm !== null && awayTravelKm > 2000);

  const severeWeather = Boolean(
    weather && (weather.precipMm >= 4.0 || weather.windKmh >= 35 || weather.elevationM >= 2000)
  );
  const extremeTurmoil = Boolean(offPitch?.turmoilAlert);
  const spineAlert = Boolean(spine?.missingSpineCount >= 2 || spine?.rssInjuryFlag);
  const highCardRef = Boolean(refStats && (refStats.avgFouls >= 30 || refStats.avgCards >= 6.0));

  // Engine 5 Steam Forensics: Smart Money vs. Public Hype vs. Crashed-Bottom Guard
  const st = raw.steamTelemetry || null;
  const oppDcLabel = pick === '1X' ? 'X2' : pick === 'X2' ? '1X' : null;
  const oppDcProb = pick === '1X' ? quant.probs.dcX2 : pick === 'X2' ? quant.probs.dc1X : null;
  const oppDcOdd = pick === '1X' ? ox2 : pick === 'X2' ? o1x : null;
  const oppDcEvPct = oppDcProb && oppDcOdd ? computeExpectedValue(oppDcProb, oppDcOdd) : null;

  const steamForensics = classifySteamForensics({
    openOdd: openPickOdd,
    liveOdd: pickOdd,
    dropMinutes: st?.velocityWindowMin ?? 120,
    matchName: raw.match || '',
    leagueId,
    minsToKo,
    isDoubleChance: pick === '1X' || pick === 'X2',
    marketLocked: Boolean(st?.marketLockedDetected),
    hasE3News: spineAlert,
    hasE8Turmoil: extremeTurmoil,
    evPct,
    oppDcLabel,
    oppDcEvPct,
  });

  const smartCash = evaluateSmartCashSignals({
    openOdd: openPickOdd,
    liveOdd: pickOdd,
    dropMinutes: st?.velocityWindowMin ?? 120,
    velocity20mDropPct: st?.velocity20mDropPct ?? null,
    matchName: raw.match || '',
    leagueId,
    minsToKo,
    isDoubleChance: pick === '1X' || pick === 'X2',
    marketLocked: Boolean(st?.marketLockedDetected),
  });

  const e1Vote = !hasRealForm
    ? 'NEUTRAL'
    : (pick === 'X2' ? quant.lambdaA >= quant.lambdaH - 0.15 : quant.lambdaH >= quant.lambdaA - 0.15) ||
      leagueId === 'denmark2'
    ? 'PASS'
    : 'FAIL';

  const e2Vote = context === 'CUP_VARIANCE' ? 'FAIL' : 'PASS';
  const e3Vote =
    context === 'FATIGUE' || spineAlert
      ? 'FAIL'
      : spine || hasLineups
      ? 'PASS'
      : 'NEUTRAL';
  const e4Vote = severeWeather || teamIntel.e4TeamFail ? 'FAIL' : 'PASS';
  const e5Vote =
    overround > 108.5 || steamPct < -2.5 || evPct < 0 || (steamForensics.isCrashedBottom && evPct < 1.5)
      ? 'FAIL'
      : 'PASS';
  const e6Vote =
    isSlowStart && (earlyH >= 12 || earlyA >= 12)
      ? 'FAIL'
      : 'PASS';
  const e7Vote = derbyGuard.isDerby
    ? 'FAIL'
    : refStats
    ? highCardRef
      ? 'FAIL'
      : 'PASS'
    : 'NEUTRAL';
  const e8Vote = offPitch ? (extremeTurmoil ? 'FAIL' : 'PASS') : 'NEUTRAL';
  const e9Vote = pickOdd < 1.16 || context === 'TRAP' || evPct < 0 ? 'FAIL' : 'PASS';
  const e10Vote = kellyStakePct > 0 ? 'PASS' : 'FAIL';
  const e11Vote = spStats
    ? pick === 'X2'
      ? spStats.awaySetPieceXg + 0.12 >= spStats.homeSetPieceXg
        ? 'PASS'
        : 'FAIL'
      : spStats.homeSetPieceXg + 0.12 >= spStats.awaySetPieceXg || leagueId === 'denmark2'
      ? 'PASS'
      : 'FAIL'
    : 'NEUTRAL';
  const e12Vote = bench
    ? pick === 'X2'
      ? bench.awayScore + 0.8 >= bench.homeScore
        ? 'PASS'
        : 'FAIL'
      : bench.homeScore + 0.8 >= bench.awayScore || leagueId === 'denmark2'
      ? 'PASS'
      : 'FAIL'
    : 'NEUTRAL';
  const hasRealOdds = raw.hasRealOdds !== false;
  const h2h = raw.h2h || null;
  const h2hBogeyAgainstBacked = Boolean(
    (pick === '1X' && h2h?.bogeyAgainstHome) || (pick === 'X2' && h2h?.bogeyAgainstAway)
  );
  const backedRecentLosses =
    pick === 'X2'
      ? Number.isFinite(Number(raw.recentLossesA))
        ? Number(raw.recentLossesA)
        : null
      : Number.isFinite(Number(raw.recentLossesH))
      ? Number(raw.recentLossesH)
      : null;
  const recentSlumpAgainstBacked = backedRecentLosses !== null && backedRecentLosses >= 2;
  const backedLeagueGp =
    pick === 'X2'
      ? Number.isFinite(Number(raw.awayLeagueGp))
        ? Number(raw.awayLeagueGp)
        : null
      : Number.isFinite(Number(raw.homeLeagueGp))
      ? Number(raw.homeLeagueGp)
      : null;
  const backedLeagueLossRate =
    pick === 'X2'
      ? Number.isFinite(Number(raw.awayLeagueLossRate))
        ? Number(raw.awayLeagueLossRate)
        : null
      : Number.isFinite(Number(raw.homeLeagueLossRate))
      ? Number(raw.homeLeagueLossRate)
      : null;
  const fakeBankerLeagueFragility = Boolean(
    (pick === '1X' || pick === 'X2') &&
      backedLeagueGp !== null &&
      backedLeagueGp >= 6 &&
      backedLeagueLossRate !== null &&
      (modelProb - (1 - backedLeagueLossRate) >= 0.22 || backedLeagueLossRate >= 0.42)
  );
  const asymmetricRiskFail =
    !hasRealOdds ||
    ((pick === '1X' || pick === 'X2') &&
      pickOdd < 1.3 &&
      modelProb < 1 / Math.max(1.01, pickOdd) + 0.015);

  const e13Vote = hasFatigueRisk ? 'FAIL' : restHoursH !== null || awayTravelKm !== null ? 'PASS' : 'NEUTRAL';
  // Honest E14: NEVER award fake PASS when Pinnacle/sharp benchmark odds are unavailable
  const e14Vote = sharpEdgePct !== null ? (sharpEdgePct >= 0 ? 'PASS' : 'FAIL') : 'NEUTRAL';
  // Honest E15: NEVER award fake PASS before real 11v11 Starting XIs are confirmed
  const e15Vote = hasLineups ? 'PASS' : 'NEUTRAL';
  const e16Vote = entropy.normalizedPct >= 98.5 ? 'FAIL' : 'PASS';
  const e17Vote = weather || raw.venueName ? (severeWeather ? 'FAIL' : 'PASS') : 'NEUTRAL';
  const e18Vote =
    homeUnbeatenPct !== null && avgFillPct !== null
      ? pick === '1X' && homeUnbeatenPct < 60
        ? 'FAIL'
        : 'PASS'
      : 'NEUTRAL';
  const e19Vote = !hasRealOdds || overround > 110 ? 'FAIL' : 'PASS';
  // Real E20: Head-to-Head Bogey-Team, Last-5 Slump & Domestic League Loss-Rate Fake-Banker Audit
  const e20Vote =
    h2hBogeyAgainstBacked || recentSlumpAgainstBacked || fakeBankerLeagueFragility
      ? 'FAIL'
      : h2h || backedRecentLosses !== null || backedLeagueLossRate !== null
      ? 'PASS'
      : 'NEUTRAL';
  // Real E21: Asymmetric Risk-Reward & Real Bookmaker Odds Audit (no dummy PASS!)
  const e21Vote = asymmetricRiskFail ? 'FAIL' : 'PASS';

  // Quarter-Kelly formula transparency (Signal 10)
  const bDec = Number((pickOdd - 1).toFixed(2));
  const qProb = Number((1 - modelProb).toFixed(3));
  const rawFullKellyPct = bDec > 0 ? Number((((bDec * modelProb - qProb) / bDec) * 100).toFixed(1)) : 0;

  // Determine which team is backed & which team is affected by any team-specific fails
  const backedTeam = pick === 'X2' ? awayTeam : pick === '1X' ? homeTeam : `${homeTeam} / ${awayTeam}`;
  const oppTeam = pick === 'X2' ? homeTeam : awayTeam;

  const detectHeadlineTeam = (headline) => {
    const hl = String(headline || '').toLowerCase();
    const hShort = homeTeam.toLowerCase().replace(/\b(fc|sc|ac|cf|cr|ir|js|mc|as)\b/g, '').trim().split(/\s+/)[0];
    const aShort = awayTeam.toLowerCase().replace(/\b(fc|sc|ac|cf|cr|ir|js|mc|as)\b/g, '').trim().split(/\s+/)[0];
    if (hShort && hl.includes(hShort)) return homeTeam;
    if (aShort && hl.includes(aShort)) return awayTeam;
    return backedTeam;
  };

  const spineAffectedTeam = spine?.rssHeadline ? detectHeadlineTeam(spine.rssHeadline) : backedTeam;
  const turmoilAffectedTeam = offPitch?.turmoilHeadline ? detectHeadlineTeam(offPitch.turmoilHeadline) : backedTeam;
  const fatiguedTeam =
    teamIntel.e13TeamFail || e13Vote === 'FAIL'
      ? backedTeam
      : pick === 'X2' && ((restHoursA !== null && restHoursA < 64) || (awayTravelKm !== null && awayTravelKm > 2000))
      ? awayTeam
      : homeTeam;

  const engines = [
    {
      id: 'E1',
      name: 'Dixon-Coles xG & Form',
      scope: 'TEAM',
      target: backedTeam,
      vote: e1Vote,
      reason: e1Vote === 'FAIL' ? `Against ${backedTeam}: projected xG trails ${oppTeam} (${quant.lambdaH}–${quant.lambdaA})` : '',
      note: `Projected xG ${quant.lambdaH}–${quant.lambdaA} (${quant.hasRealGoalRates ? 'Real GF/GA + Market Prior' : 'Bayesian Market + PPG'}) · Form ${raw.homeForm || ppgH.toFixed(2) + ' PPG'} vs ${raw.awayForm || ppgA.toFixed(2) + ' PPG'}`,
    },
    {
      id: 'E2',
      name: 'Stakes & 2-Leg State',
      scope: 'MATCH',
      target: 'Match Competition',
      vote: e2Vote,
      reason: e2Vote === 'FAIL' ? 'Against Match: Knockout Cup / rotation variance increases upset risk' : '',
      note: context === 'CUP_VARIANCE' ? 'Knockout cup / rotation variance flagged (damped model)' : 'Regular league points motivation verified',
    },
    {
      id: 'E3',
      name: 'Spine & Suspensions',
      scope: 'TEAM',
      target: spineAffectedTeam,
      vote: e3Vote,
      reason: e3Vote === 'FAIL' ? `Against ${spineAffectedTeam}: confirmed spine injury/suspension alert in live RSS` : '',
      note: spineAlert
        ? `RSS Injury/Spine Alert (${spineAffectedTeam}): "${String(spine?.rssHeadline || spine?.headline || 'Live injury/suspension alert').slice(0, 95)}"`
        : hasLineups
        ? 'Confirmed starting XI spine (GK/CB/DM) verified'
        : spine
        ? `GK/CB/DM spine clean (${spine.source} · 0 red/spine crisis alerts)`
        : 'Awaiting spine availability telemetry',
    },
    {
      id: 'E4',
      name: 'Tactical & Pitch/Climate',
      scope: teamIntel.e4TeamFail ? 'TEAM' : 'MATCH',
      target: teamIntel.e4TeamFail ? backedTeam : 'Match Conditions',
      vote: e4Vote,
      reason:
        e4Vote === 'FAIL'
          ? teamIntel.e4TeamFail
            ? `Against ${backedTeam}: ${teamIntel.e4Warnings[0]}`
            : 'Against Match: Severe weather, heavy wind, or high altitude disrupts control'
          : '',
      note: `${teamIntel.scope.shortLabel} · ${venueSurface ? `${venueSurface} · ` : ''}${weather ? `${weather.tempC}°C, Wind ${weather.windKmh} km/h, Rain ${weather.precipMm}mm · ` : ''}${
        teamIntel.e4Warnings.length > 0
          ? teamIntel.e4Warnings.join(' · ')
          : teamIntel.e4Bonuses.length > 0
          ? teamIntel.e4Bonuses.join(' · ')
          : federation.style
      }`,
    },
    {
      id: 'E5',
      name: 'EV %, Implied Value & Steam',
      scope: 'MATCH',
      target: 'Match Market Price',
      vote: e5Vote,
      reason:
        e5Vote === 'FAIL'
          ? `Against Match Market: ${
              steamForensics.isCrashedBottom
                ? `Crashed bottom (−${steamForensics.totalDropPct}% drop) — value exhausted, do NOT chase`
                : evPct < 0
                ? `Negative EV (${evPct}%) vs fair @${fairOdd.toFixed(2)}`
                : overround > 108.5
                ? `High bookmaker juice (${overround}%)`
                : `Reverse line drift (${steamPct}%)`
            }`
          : '',
      note: `${steamForensics.badge} · EV ${evPct >= 0 ? '+' : ''}${evPct}% (Model ${modelProbPct}% vs Fair ${fairOdd.toFixed(2)}) · Overround ${overround}% · Steam ${steamPct >= 0 ? '+' : ''}${steamPct}%`,
    },
    {
      id: 'E6',
      name: 'Game State & Intervals',
      scope: 'MATCH',
      target: 'Match Tempo',
      vote: e6Vote,
      reason: e6Vote === 'FAIL' ? 'Against Match Tempo: Elevated early 1–15m goal volatility' : '',
      note: `Poisson 5m U0.5: ${(quant.probs.under05_5m * 100).toFixed(1)}% · 10m Draw: ${(quant.probs.draw_10m * 100).toFixed(1)}% (${hasVerifiedIntervalStats ? 'Verified H2H' : 'Poisson Est.'})`,
    },
    {
      id: 'E7',
      name: 'Referee & Derby Volatility',
      scope: 'MATCH',
      target: derbyGuard.isDerby ? derbyGuard.name : 'Match Official',
      vote: e7Vote,
      reason:
        e7Vote === 'FAIL'
          ? derbyGuard.isDerby
            ? derbyGuard.reason
            : 'Against Match Official: High foul/card tempo-killer referee profile'
          : '',
      note: derbyGuard.isDerby
        ? `⚠️ ${derbyGuard.name}: −3.5% derby volatility hair-cut applied (red-card & penalty upset guard)`
        : refStats
        ? `${refStats.name} · Avg ${refStats.avgCards} cards, ${refStats.avgFouls} fouls, ${(refStats.penRate * 100).toFixed(0)}% pen/g (${refStats.style})`
        : 'Awaiting referee assignment',
    },
    {
      id: 'E8',
      name: 'Off-Pitch & Psychology',
      scope: 'TEAM',
      target: turmoilAffectedTeam,
      vote: e8Vote,
      reason: e8Vote === 'FAIL' ? `Against ${turmoilAffectedTeam}: Active off-pitch wage/dressing-room turmoil detected` : '',
      note: offPitch?.turmoilAlert
        ? `Turmoil Alert (${turmoilAffectedTeam}): "${offPitch.turmoilHeadline.slice(0, 90)}"`
        : offPitch?.managerBounceAlert
        ? `Manager Bounce Watch (<21d): "${offPitch.managerHeadline.slice(0, 90)}"`
        : offPitch
        ? `Google News RSS Live (${offPitch.scannedCount} headlines scanned · 0 wage/unrest alerts)`
        : 'Awaiting off-pitch RSS scan',
    },
    {
      id: 'E9',
      name: 'Variance & Trap Shield',
      scope: 'MATCH',
      target: 'Match Market Price',
      vote: e9Vote,
      reason:
        e9Vote === 'FAIL'
          ? pickOdd < 1.16
            ? `Against Match Price: Odd @${pickOdd.toFixed(2)} breaches ≥1.16 minimum safety floor (needs >${((1 / pickOdd) * 100).toFixed(1)}% win rate)`
            : `Against Match Price: Negative EV (${evPct}%) offers poor risk-reward vs fair @${fairOdd.toFixed(2)}`
          : '',
      note:
        pickOdd < 1.16
          ? `Rejected sub-1.16 floor (${pickOdd.toFixed(2)} needs >${((1 / pickOdd) * 100).toFixed(1)}% hit rate to break even)`
          : evPct < 0
          ? `Negative EV (${evPct}%) — bookie price too short vs fair odd ${fairOdd.toFixed(2)}`
          : `Clean +EV non-trap price floor (${pickOdd.toFixed(2)} ≥ Fair ${fairOdd.toFixed(2)})`,
    },
    {
      id: 'E10',
      name: 'Quarter-Kelly Stake Cap',
      scope: 'MATCH',
      target: 'Match Stake Sizing',
      vote: e10Vote,
      reason: e10Vote === 'FAIL' ? `Against Match Stake: 0% Kelly allocation (requires +EV and odd ≥1.16)` : '',
      note:
        kellyStakePct > 0
          ? `0.25 × ((${bDec}×${modelProb.toFixed(2)}) - ${qProb}) / ${bDec} = ${kellyStakePct}% stake (Full Kelly ${rawFullKellyPct}%, capped 3.0%)`
          : `0.0% NO BET — Formula: b=${bDec}, p=${modelProb.toFixed(2)}, q=${qProb} (Full Kelly ${rawFullKellyPct}% · Floor ≥1.16)`,
    },
    {
      id: 'E11',
      name: 'Set-Piece xG / xGA',
      scope: 'TEAM',
      target: backedTeam,
      vote: e11Vote,
      reason: e11Vote === 'FAIL' ? `Against ${backedTeam}: Trails ${oppTeam} in set-piece xG threat (${spStats?.homeSetPieceXg} vs ${spStats?.awaySetPieceXg})` : '',
      note: spStats
        ? `Home SP xG ${spStats.homeSetPieceXg} / xGA ${spStats.homeSetPieceXga} (${spStats.homeCornerSharePct}% share) vs Away SP xG ${spStats.awaySetPieceXg} / xGA ${spStats.awaySetPieceXga}`
        : 'Awaiting set-piece breakdown',
    },
    {
      id: 'E12',
      name: '5-Sub Bench Depth',
      scope: 'TEAM',
      target: backedTeam,
      vote: e12Vote,
      reason: e12Vote === 'FAIL' ? `Against ${backedTeam}: Thinner post-60' bench depth than ${oppTeam} (${bench?.homeScore} vs ${bench?.awayScore})` : '',
      note: bench
        ? `Home Bench ${bench.homeScore}/10 (${bench.homeTier}) vs Away Bench ${bench.awayScore}/10 (${bench.awayTier}) · Post-60' finisher rating`
        : 'Awaiting squad bench depth',
    },
    {
      id: 'E13',
      name: 'Recovery & Travel Hours',
      scope: 'TEAM',
      target: fatiguedTeam,
      vote: e13Vote,
      reason:
        e13Vote === 'FAIL'
          ? teamIntel.e13TeamFail
            ? `Against ${backedTeam}: ${teamIntel.e13Warnings[0]}`
            : postMidweekRestTrap
            ? `Against ${fatiguedTeam}: Post-midweek fatigue gap (${backedRestCheck}h vs ${oppRestCheck}h opponent rest on short/thin odd)`
            : shortTurnaround96h
            ? `Against ${fatiguedTeam}: Short turnaround (<96h rest: ${backedRestCheck}h)`
            : `Against ${fatiguedTeam}: Short rest (<64h) or >2,000km travel fatigue risk`
          : '',
      note: `Rest: Home ${restHoursH ?? 96}h vs Away ${restHoursA ?? 96}h${awayTravelKm !== null ? ` · Away Haversine Travel: ${awayTravelKm.toLocaleString()} km` : ''}${teamIntel.e13Warnings.length > 0 ? ` · ${teamIntel.e13Warnings[0]}` : ''}${hasFatigueRisk ? ' (FATIGUE FLAG)' : ''}`,
    },
    {
      id: 'E14',
      name: 'CLV & Sharp Benchmark',
      scope: 'MATCH',
      target: 'Match Market Line',
      vote: e14Vote,
      reason: e14Vote === 'FAIL' ? 'Against Match Line: Bookmaker price trails Pinnacle sharp line' : '',
      note:
        sharpEdgePct !== null
          ? `vs Pinnacle (${pinnacleOdd.toFixed(2)}): ${sharpEdgePct >= 0 ? '+' : ''}${sharpEdgePct}% sharp edge`
          : `${getLeagueLabel(leagueId)} specialist baseline · Closing line auto-tracked at KO`,
    },
    {
      id: 'E15',
      name: '45–60m XI Execution Gate',
      scope: 'MATCH',
      target: 'Match Pre-KO Gate',
      vote: e15Vote,
      reason: '',
      note: hasLineups
        ? 'Confirmed StartXI verified inside 45–60m execution window'
        : minsToKo !== null && minsToKo > 60
        ? `Gate armed · Lineup check triggers at T-45m (in ${Math.floor(minsToKo / 60)}h ${minsToKo % 60}m)`
        : minsToKo !== null && minsToKo >= 0
        ? `Inside T-${minsToKo}m lineup window — awaiting final StartXI drop`
        : 'Match active / settled — execution gate closed',
    },
    {
      id: 'E16',
      name: 'Uncertainty (Shannon Entropy)',
      scope: 'MATCH',
      target: 'Match Dispersion',
      vote: e16Vote,
      reason: e16Vote === 'FAIL' ? `Against Match: High 3-way coin-flip entropy (${entropy.normalizedPct}% dispersion)` : '',
      note: `Shannon entropy ${entropy.bits} bits (${entropy.normalizedPct}% 1X2 dispersion) · Top score: ${quant.topScores[0]?.score} (${quant.topScores[0]?.pct}%)`,
    },
    {
      id: 'E17',
      name: 'Stadium & Venue Context',
      scope: 'MATCH',
      target: 'Match Venue',
      vote: e17Vote,
      reason: e17Vote === 'FAIL' ? 'Against Match Venue: Severe rain/wind or high altitude (>2,000m)' : '',
      note: `${raw.venueName || 'Home Venue'}${raw.venueCity ? ` (${raw.venueCity})` : ''}${venueCapacity ? ` · Cap ${venueCapacity.toLocaleString()}` : ''}${venueSurface ? ` · ${venueSurface}` : ''}${weather ? ` · ${weather.tempC}°C, ${weather.elevationM}m elev (${weather.source})` : ''}`,
    },
    {
      id: 'E18',
      name: 'Active Fanbase & Fortress',
      scope: 'TEAM',
      target: homeTeam,
      vote: e18Vote,
      reason: e18Vote === 'FAIL' ? `Against ${homeTeam}: Weak home unbeaten fortress (${homeUnbeatenPct}% < 60%)` : '',
      note:
        homeUnbeatenPct !== null && avgFillPct !== null
          ? `Home Unbeaten (1X): ${homeUnbeatenPct}% · Avg Stadium Fill: ${avgFillPct}%${bothVerified ? ' · Elite +14% Fortress' : ''}`
          : 'Awaiting home attendance & unbeaten split',
    },
    {
      id: 'E19',
      name: 'Bookmaker Juice Audit',
      scope: 'MATCH',
      target: 'Match Bookmaker',
      vote: e19Vote,
      reason: e19Vote === 'FAIL' ? `Against Match Bookmaker: Excessive ${overround}% overround (>110% margin)` : '',
      note: overround > 110 ? `Extreme bookmaker margin (${overround}%)` : `Bookmaker overround ${overround}%`,
    },
    {
      id: 'E20',
      name: 'H2H Bogey & Last-5 Form',
      scope: 'TEAM',
      target: backedTeam,
      vote: e20Vote,
      reason:
        e20Vote === 'FAIL'
          ? h2hBogeyAgainstBacked
            ? `Against ${backedTeam}: H2H Bogey-Team Alert (${h2h.summary}) — opponent dominates recent matchups`
            : recentSlumpAgainstBacked
            ? `Against ${backedTeam}: Recent form slump (${backedRecentLosses} losses in last 5 matches)`
            : `Against ${backedTeam}: Domestic League Fragility (lost ${(backedLeagueLossRate * 100).toFixed(1)}% of league games vs ${modelProbPct}% model claim)`
          : '',
      note: `${h2h ? `Real H2H: ${h2h.summary}` : 'H2H pending'}${backedRecentLosses !== null ? ` · Last-5 Losses: ${backedRecentLosses}` : ''}${backedLeagueLossRate !== null ? ` · League Loss Rate: ${(backedLeagueLossRate * 100).toFixed(1)}%` : ''}`,
    },
    {
      id: 'E21',
      name: 'Asymmetric Risk & Real Odds',
      scope: 'MATCH',
      target: 'Risk-Reward Floor',
      vote: e21Vote,
      reason:
        e21Vote === 'FAIL'
          ? !hasRealOdds
            ? 'Against Match Price: No verified live bookmaker odds (fallback estimate blocked)'
            : `Against Match Price: Asymmetric short-odd downside (@${pickOdd.toFixed(2)} needs ≥${((1 / pickOdd + 0.015) * 100).toFixed(1)}% true prob, model has ${modelProbPct}%)`
          : '',
      note: !hasRealOdds
        ? 'Unverified fallback odds — blocked from CASHOUT execution'
        : `Real bookmaker odds · Break-even ${((1 / pickOdd) * 100).toFixed(1)}% vs Conservative Model ${modelProbPct}%`,
    },
  ];

  // Synthesize Team vs Match Fail Attribution & Actionable Tip Support Verdict
  const teamFails = engines.filter((e) => e.vote === 'FAIL' && e.scope === 'TEAM');
  const matchFails = engines.filter((e) => e.vote === 'FAIL' && e.scope === 'MATCH');

  // Exact mathematical Green-Light Target Odd: guarantees >= 1.18 floor AND >= +2.0% EV
  const targetGreenLightOdd = Number(
    Math.max(1.18, Number((fairOdd * 1.02).toFixed(2))).toFixed(2)
  );
  const isGreenLightNow =
    teamFails.length === 0 &&
    pickOdd >= 1.16 &&
    evPct >= 2.0 &&
    overround <= 108.5 &&
    context !== 'TRAP';

  let supportLabel = 'FULL TIP SUPPORT';
  let supportTone = 'emerald';
  let supportAction = `GREEN LIGHT — Back ${backedTeam} (${pick} @ ${pickOdd.toFixed(2)}) · Quarter-Kelly ${kellyStakePct}% stake.`;
  let supportHeadline = '';

  if (teamFails.length === 0 && matchFails.length === 0) {
    supportLabel = 'FULL TIP SUPPORT (TEAM + MARKET)';
    supportTone = 'emerald';
    supportHeadline = `Strong support for ${backedTeam} (${pick}): 0 team flaws and 0 match/market flags. Model gives ${modelProbPct}% (fair @${fairOdd.toFixed(2)}) vs bookie @${pickOdd.toFixed(2)} (+${evPct}% EV).`;
  } else if (teamFails.length === 0 && matchFails.length > 0) {
    if (pickOdd < 1.16) {
      supportLabel = `TEAM SUPPORTED · MATCH PRICE TOO SHORT`;
      supportTone = 'sky';
      supportHeadline = `${backedTeam} (${pick}) is strongly supported on football merit (0 team fails, ${modelProbPct}% model prob, ${quant.lambdaH}–${quant.lambdaA} xG), but ${matchFails.length} engine(s) fail against the Match Market Price (@${pickOdd.toFixed(2)} is below the 1.16 floor with ${evPct}% EV).`;
      supportAction = `Do NOT stake pre-match @${pickOdd.toFixed(2)}. Green-Light Target: wait for live in-play odds ≥ ${targetGreenLightOdd.toFixed(2)}.`;
    } else {
      supportLabel = `TEAM SUPPORTED · MATCH MARKET CAUTION`;
      supportTone = 'amber';
      supportHeadline = `${backedTeam} (${pick}) passes every team check (0 team fails, ${modelProbPct}% model prob), but ${matchFails.length} engine(s) fail against the Match/Market (${matchFails.map((f) => f.id).join(', ')} — ${evPct}% EV vs fair @${fairOdd.toFixed(2)}).`;
      supportAction = `Green-Light Target: stake ${backedTeam} (${pick}) only if odds reach ≥ ${targetGreenLightOdd.toFixed(2)} (+2% EV); otherwise skip.`;
    }
  } else if (teamFails.length > 0 && matchFails.length === 0) {
    supportLabel = `TEAM WARNING (${teamFails.map((f) => f.target).join(', ')})`;
    supportTone = 'amber';
    supportHeadline = `Market price is clean (@${pickOdd.toFixed(2)}, ${evPct >= 0 ? '+' : ''}${evPct}% EV), but ${teamFails.length} engine(s) fail directly against ${teamFails[0].target}: ${teamFails[0].reason}.`;
    supportAction = `Verify starting XI 45m before kickoff before staking on ${backedTeam} (${pick}).`;
  } else {
    supportLabel = `TEAM + MATCH RISK (${teamFails.length} Team · ${matchFails.length} Match Fails)`;
    supportTone = 'rose';
    supportHeadline = `Fails against both ${teamFails[0].target} (${teamFails.map((f) => f.id).join(', ')}) and the Match/Market (${matchFails.map((f) => f.id).join(', ')} — ${evPct}% EV at @${pickOdd.toFixed(2)}).`;
    supportAction = pickOdd < 1.16
      ? `NO BET pre-match on ${backedTeam} (${pick} @${pickOdd.toFixed(2)}). High downside risk for minimal return.`
      : `NO BET — wait for confirmed XI and price ≥ ${targetGreenLightOdd.toFixed(2)}.`;
  }

  const tipSupport = {
    backedTeam,
    supportLabel,
    supportTone,
    supportHeadline,
    supportAction,
    targetGreenLightOdd,
    isGreenLightNow,
    teamFails: teamFails.map((f) => ({ id: f.id, name: f.name, target: f.target, reason: f.reason })),
    matchFails: matchFails.map((f) => ({ id: f.id, name: f.name, target: f.target, reason: f.reason })),
  };

  // 5. Goal-Safety Step-Down Engine (Over 2.5 -> Over 1.5 Goals, Over 1.5 -> Over 0.5 Goals) + Elite Streak Detection
  const matchTeamsText = `${homeTeam} ${awayTeam}`;
  const o15ClubsMatched = OVER_15_STEPDOWN_CLUBS.filter(
    (c) => c.pattern.test(homeTeam) || c.pattern.test(awayTeam)
  );
  const o05ClubsMatched = OVER_05_STEPDOWN_CLUBS.filter(
    (c) => c.pattern.test(homeTeam) || c.pattern.test(awayTeam)
  );
  const streakClubsMatched = ELITE_STREAK_CLUBS.filter(
    (c) => c.pattern.test(homeTeam) || c.pattern.test(awayTeam)
  );

  // Quick Filter 1: Combined xG + xGA >= 2.80
  const combinedXg = quant.totalXg;
  const passedXgGate = combinedXg >= 2.8;

  // Quick Filter 2: Low-Block Visitor Shield (detects bottom-3 / ultra-defensive visitor likely to park the bus)
  const lowBlockVisitorRisk =
    (Number.isFinite(Number(raw.gaPerGameA)) && Number(raw.gaPerGameA) < 0.85 && quant.lambdaA < 0.85) ||
    (ppgA < 0.9 && quant.lambdaA < 0.72);

  const probOver15Pct = Number((quant.probs.over15 * 100).toFixed(1));
  const probOver05Pct = Number((quant.probs.over05 * 100).toFixed(1));
  const estOddOver15 = hasRealO15
    ? o15
    : quant.marketBookieOdds?.over15 || Number(Math.max(1.08, quant.fairOdds.over15 * 0.96).toFixed(2));
  const estOddOver05 = Number(Math.max(1.02, quant.fairOdds.over05 * 0.97).toFixed(2));
  const evOver15Pct = computeExpectedValue(quant.probs.over15, estOddOver15);
  const evOver05Pct = computeExpectedValue(quant.probs.over05, estOddOver05);
  const kellyOver15Pct = computeQuarterKellyStake(quant.probs.over15, estOddOver15, 1.16);
  const kellyOver05Pct = computeQuarterKellyStake(quant.probs.over05, estOddOver05, 1.16);
  const targetOver15Odd = Number(Math.max(1.18, quant.fairOdds.over15 * 1.02).toFixed(2));
  const targetOver05Odd = Number(Math.max(1.18, quant.fairOdds.over05 * 1.02).toFixed(2));

  const isOver15Tier = o15ClubsMatched.length > 0;
  const isOver05Tier = o05ClubsMatched.length > 0;
  const hasGoalStepDown = isOver15Tier || isOver05Tier;

  // Smart Odds-Math Execution Guidance (prevents bleeding bankroll on 1.02–1.05 pre-match Over 0.5)
  let stepDownExecution = '';
  if (isOver15Tier) {
    if (estOddOver15 >= 1.16 && passedXgGate && !lowBlockVisitorRisk) {
      stepDownExecution = `PRE-MATCH READY: Back Over 1.5 Goals @ ${estOddOver15.toFixed(2)} (Combined xG ${combinedXg} ≥ 2.80 · Model ${probOver15Pct}%).`;
    } else if (lowBlockVisitorRisk) {
      stepDownExecution = `LOW-BLOCK CAUTION: Visitor may park the bus — wait for live Over 1.5 @ ≥ 1.30 around 15'–20'.`;
    } else {
      stepDownExecution = `LIVE ENTRY TARGET: Pre-match Over 1.5 (@${estOddOver15.toFixed(2)}) is tight — enter live at 15'–20' (0-0) @ ≥ 1.28.`;
    }
  } else if (isOver05Tier) {
    stepDownExecution = `LIVE IN-PLAY TRIGGER: Pre-match Over 0.5 (~@${estOddOver05.toFixed(2)}) is too short — wait for 20'–30' (0-0) @ ≥ 1.18 or 1H Over 0.5 @ ≥ 1.25.`;
  }

  const goalStepDown = hasGoalStepDown
    ? {
        qualified: true,
        tiers: [
          ...(isOver15Tier ? ['OVER_15'] : []),
          ...(isOver05Tier ? ['OVER_05'] : []),
        ],
        primaryMarket: isOver15Tier ? 'Over 1.5 Goals' : 'Over 0.5 Goals',
        convertedFrom: isOver15Tier ? 'Ex-Over 2.5 (90–100%)' : 'Ex-Over 1.5 (100%)',
        matchedClubs: [
          ...o15ClubsMatched.map((c) => ({ ...c, tier: 'OVER_15' })),
          ...o05ClubsMatched
            .filter((c) => !o15ClubsMatched.some((x) => x.name === c.name))
            .map((c) => ({ ...c, tier: 'OVER_05' })),
        ],
        combinedXg,
        passedXgGate,
        lowBlockVisitorRisk,
        probOver15Pct,
        probOver05Pct,
        estOddOver15,
        estOddOver05,
        evOver15Pct,
        evOver05Pct,
        kellyOver15Pct,
        kellyOver05Pct,
        targetOver15Odd,
        targetOver05Odd,
        executionAdvice: stepDownExecution,
        matchTeamsText,
      }
    : null;

  const streakInfo = streakClubsMatched.length > 0 ? streakClubsMatched : null;

  // 6. Highest Scoring Half: 2nd Half (2H > 1H) Engine — Strict 11 Anchor Clubs + 4-Gate Formula
  const shClubsMatched = SECOND_HALF_HIGHEST_CLUBS.filter(
    (c) => c.pattern.test(homeTeam) || c.pattern.test(awayTeam)
  );
  let secondHalfHighest = null;
  if (shClubsMatched.length > 0) {
    const isCore100 = shClubsMatched.some((c) => c.tier === 'CORE_100');
    const halfModel = computeHalfSplitModel(quant.totalXg, true, isCore100);
    const gate1Anchor = true;
    const gate2FirstHalfCeiling = halfModel.lambda1H < 1.1;
    const gate3SecondHalfFloor = halfModel.prob2HOver05Pct >= 80.0;
    const strictGate3 = halfModel.prob2HOver05Pct >= 85.0;
    const isHalftimeZeroZero =
      Boolean(raw.isLive) &&
      /ht|half/i.test(String(raw.liveClock || '')) &&
      /0\s*[-:]\s*0/.test(String(raw.liveScore || ''));
    const highTieRisk = shClubsMatched.some((c) => c.tieRisk === 'HIGH') || halfModel.probEqualPct >= 26.5;

    const targetOdd2HHigher = Number(
      (halfModel.fairOdd2HHigher * (highTieRisk ? 1.04 : 1.03)).toFixed(2)
    );
    const targetOddHtPivot = Number(
      Math.max(1.18, Number((halfModel.fairOdd2HOver05 * 1.02).toFixed(2))).toFixed(2)
    );
    const estOdd2HHigher = Number(Math.max(1.65, halfModel.fairOdd2HHigher * 0.97).toFixed(2));
    const ev2HHigherPct = computeExpectedValue(halfModel.prob2HHigherPct / 100, estOdd2HHigher);
    const kelly2HHigherPct = computeQuarterKellyStake(halfModel.prob2HHigherPct / 100, estOdd2HHigher, 1.16);

    let statusLabel = 'MONITOR · LIVE 0-0 HT PIVOT';
    let executionTip = `Watch 1H tempo: if 0–0 at Halftime, enter live 2H Over 0.5 or 2H Highest @ ≥ ${targetOddHtPivot.toFixed(2)} for auto Quarter-Kelly sizing.`;
    if (isHalftimeZeroZero) {
      statusLabel = '⚡ LIVE 0-0 HT PIVOT ACTIVE!';
      executionTip = `HALFTIME 0–0 DETECTED! Compare Betwinner live 2H Over 0.5 vs Highest Scoring Half (2H) — Green-Light Target ≥ ${targetOddHtPivot.toFixed(2)}!`;
    } else if (gate2FirstHalfCeiling && strictGate3 && !highTieRisk) {
      statusLabel = 'PRE-MATCH QUALIFIED (ALL GATES ✓)';
      executionTip = `Passes 1H Ceiling (λ_1H ${halfModel.lambda1H} < 1.10) & 2H Floor (${halfModel.prob2HOver05Pct}% ≥ 85%). Sniper Target: ≥ ${targetOdd2HHigher.toFixed(2)}.`;
    } else if (!gate2FirstHalfCeiling) {
      statusLabel = '1H BLOWOUT CAUTION (λ_1H ≥ 1.10)';
      executionTip = `1st-Half xG (${halfModel.lambda1H}) exceeds 1.10 ceiling — skip pre-match; Sniper armed for live 0–0 HT pivot @ ≥ ${targetOddHtPivot.toFixed(2)}.`;
    } else if (!strictGate3 || highTieRisk) {
      statusLabel = 'EQUAL / TIE (X) TRAP WATCH';
      executionTip = `Elevated Equal/Tie risk (${halfModel.probEqualPct}% tie prob · 2H O0.5 ${halfModel.prob2HOver05Pct}%). Sniper armed: Wait for 0–0 HT pivot (≥ ${targetOddHtPivot.toFixed(2)}) or verify 2H>1H ≥ ${targetOdd2HHigher.toFixed(2)}.`;
    }

    secondHalfHighest = {
      qualified: true,
      matchedClubs: shClubsMatched,
      isCore100,
      ...halfModel,
      gate1Anchor,
      gate2FirstHalfCeiling,
      gate3SecondHalfFloor,
      strictGate3,
      highTieRisk,
      isHalftimeZeroZero,
      estOdd2HHigher,
      ev2HHigherPct,
      kelly2HHigherPct,
      targetOdd2HHigher,
      targetOddHtPivot,
      statusLabel,
      executionTip,
    };
  }

  // 8. Universal High-xG 0–0 Halftime Pivot (λ_H + λ_A ≥ 2.60) & Live 15'–25' 0–0 Value Window
  const liveClockNum = parseInt(String(raw.liveClock || '').replace(/[^0-9]/g, ''), 10);
  const isScoreZeroZero = /0\s*[-:]\s*0/.test(String(raw.liveScore || ''));
  const isLive15to25ZeroZero =
    Boolean(raw.isLive) && isScoreZeroZero && Number.isFinite(liveClockNum) && liveClockNum >= 15 && liveClockNum <= 28;
  const isGlobalHalftimeZeroZero =
    Boolean(raw.isLive) && /ht|half/i.test(String(raw.liveClock || '')) && isScoreZeroZero;

  let highXgHtPivot = null;
  if (quant.totalXg >= 2.6) {
    const halfModelHighXg = computeHalfSplitModel(quant.totalXg, false, false);
    const p2hO05 = halfModelHighXg.prob2HOver05Pct / 100;
    const target2hO05Ht = Number(Math.max(1.18, (1 / Math.max(0.05, p2hO05)) * 1.05).toFixed(2));
    const targetLiveO15Ht = Number(
      Math.max(1.4, (1 / Math.max(0.05, quant.probs.over15 * 0.72)) * 1.05).toFixed(2)
    );
    highXgHtPivot = {
      qualified: true,
      combinedXg: quant.totalXg,
      prob2HOver05Pct: halfModelHighXg.prob2HOver05Pct,
      fairOdd2HOver05: halfModelHighXg.fairOdd2HOver05,
      target2hO05Ht,
      targetLiveO15Ht,
      isHalftimeZeroZero: isGlobalHalftimeZeroZero,
      isLive15to25ZeroZero,
    };
  }

  const passCount = engines.filter((e) => e.vote === 'PASS').length;
  const neutralCount = engines.filter((e) => e.vote === 'NEUTRAL').length;
  const failCount = engines.filter((e) => e.vote === 'FAIL').length;
  const evaluatedCount = passCount + failCount;
  const consensus = passCount;

  // Strict Quant Tiering (NO fake TOP PICKS / LEANS on <1.16 traps, engine fails, or knockout cups!)
  let tier = 'MARKET ALERT';
  if (
    hasRealOdds &&
    pickOdd >= 1.16 &&
    overround <= 108.5 &&
    evPct >= 2.0 &&
    failCount === 0 &&
    steamPct >= -1.5 &&
    context !== 'TRAP' &&
    context !== 'CUP_VARIANCE'
  ) {
    tier = 'TOP PICK';
  } else if (
    hasRealOdds &&
    pickOdd >= 1.16 &&
    overround <= 108.5 &&
    evPct >= 0.5 &&
    failCount <= 1 &&
    teamFails.length === 0 &&
    context !== 'TRAP' &&
    context !== 'CUP_VARIANCE'
  ) {
    tier = 'LEAN';
  }

  return {
    ...raw,
    league: leagueId,
    leagueLabel: raw.leagueLabel || getLeagueLabel(leagueId),
    o1,
    ox,
    o2,
    o1x,
    ox2,
    o15,
    hasRealO15,
    o25,
    o35,
    oHomeO15,
    oAwayO15,
    oHomeO25,
    oAwayO25,
    oHomeO35,
    oAwayO35,
    o2h,
    hasReal2H,
    isFootballComExact,
    footballComGameId: raw.footballComGameId || null,
    footballComTournament: raw.footballComTournament || null,
    hasRealOdds,
    h2h,
    h2hBogeyAgainstBacked,
    backedRecentLosses,
    recentSlumpAgainstBacked,
    postMidweekRestTrap,
    fakeBankerLeagueFragility,
    backedLeagueGp,
    backedLeagueLossRate,
    recentFormHome: raw.recentFormHome || raw.homeForm || '',
    recentFormAway: raw.recentFormAway || raw.awayForm || '',
    overround,
    vigFreePickProb,
    entropy,
    quant,
    modelProb,
    modelProbPct,
    fairOdd,
    evPct,
    modelEdgePct,
    kellyStakePct,
    pinnacleOdd,
    sharpEdgePct,
    pick,
    pickOdd,
    openPickOdd,
    steamPct,
    steamForensics,
    derbyGuard,
    smartCash,
    consensus,
    passCount,
    neutralCount,
    failCount,
    evaluatedCount,
    tier,
    bothVerified,
    federation,
    engines,
    teamIntel,
    tipSupport,
    goalStepDown,
    streakInfo,
    secondHalfHighest,
    highXgHtPivot,
    isLive15to25ZeroZero,
    isSlowStart,
    hasVerifiedIntervalStats,
    earlyGoalPctHome: earlyH,
    earlyGoalPctAway: earlyA,
    h2hEarliestGoalMin: h2hMin,
    odd5mUnder05: odd5m,
    odd10mDraw: odd10m,
    ev5mPct,
    ev10mPct,
    kelly5mPct,
    kelly10mPct,
    target5mOdd,
    target10mOdd,
    intervalQualified,
    ppgH,
    ppgA,
    xgDiffH,
    restHoursHome: restHoursH,
    restHoursAway: restHoursA,
    context,
  };
}

export function evaluateMarketOutcome(pick, scoreStr) {
  const m = String(scoreStr || '').match(/(\d+)\s*[-:]\s*(\d+)/);
  if (!m) return null;
  const h = parseInt(m[1], 10);
  const a = parseInt(m[2], 10);
  if (pick === '1X') return h >= a ? 'WON' : 'LOST';
  if (pick === 'X2') return a >= h ? 'WON' : 'LOST';
  if (pick === 'Over 1.5 Goals') return h + a >= 2 ? 'WON' : 'LOST';
  return 'WON';
}

export function getMatchPhase(m, nowMs = Date.now()) {
  if (!m) return { phase: 'UPCOMING', label: 'Upcoming' };
  const koMs = m.kickoffUtc ? Date.parse(m.kickoffUtc) : NaN;
  if (m.isFinished === true || (!Number.isNaN(koMs) && nowMs - koMs >= 130 * 60000 && !m.isLive)) {
    return {
      phase: 'FINISHED',
      label: m.finalScore ? `FT (${m.finalScore})` : 'Finished (FT)',
    };
  }
  if (m.isLive) {
    const scorePart = m.liveScore ? ` ${m.liveScore}` : '';
    const clockPart = m.liveClock ? ` · ${m.liveClock}` : '';
    return { phase: 'LIVE', label: `LIVE${scorePart}${clockPart}` };
  }
  if (!Number.isNaN(koMs) && nowMs >= koMs) {
    const min = Math.max(1, Math.min(90, Math.floor((nowMs - koMs) / 60000)));
    return { phase: 'LIVE', label: min >= 90 ? "LIVE 90+'" : `LIVE ${min}'` };
  }
  return { phase: 'UPCOMING', label: `${m.date} · ${m.time}` };
}

export function analyzeGlobalOdds({ league, match, o1, ox, o2, openFav, context }) {
  const s1 = safeOdd(o1, 2.0);
  const sx = safeOdd(ox, 3.1);
  const s2 = safeOdd(o2, 3.5);
  const sum = 1 / s1 + 1 / sx + 1 / s2;
  const overround = Number((sum * 100).toFixed(2));
  const juice = Number((overround - 100).toFixed(2));
  const fair1 = Number(((1 / s1 / sum) * 100).toFixed(1));
  const fairX = Number(((1 / sx / sum) * 100).toFixed(1));
  const fair2 = Number(((1 / s2 / sum) * 100).toFixed(1));

  const favOdd = Math.min(s1, s2);
  const favSide = s1 <= s2 ? 'HOME' : 'AWAY';
  const openNum = Number(openFav);
  const driftPct =
    Number.isFinite(openNum) && openNum > 1.005
      ? Number((((favOdd - openNum) / openNum) * 100).toFixed(1))
      : 0;

  const leagueId = detectLeagueId(league, match);
  const standardTip = leagueId === 'denmark2' ? 'Over 1.5 Goals' : s2 < s1 ? 'X2' : '1X';

  const flags = [];
  if (overround > 108.0) flags.push(`High Bookmaker Juice (${overround}% > 108% threshold)`);
  if (context === 'TRAP_OR_RLM' || driftPct >= 3.0) {
    flags.push(`Reverse Line Movement (+${driftPct}% drift against favorite)`);
  }
  if (context === 'CUP_DEAD_RUBBER') flags.push('High-Variance Cup Tie / Dead-Rubber Rotation Risk');
  if (context === 'SHORT_BANKER' || favOdd < 1.3) {
    flags.push('Short-Price Banker Trap (High downside vs low yield)');
  }

  let counterTip = standardTip;
  let verdict = 'CLEAN VALUE';
  if (flags.length > 0) {
    verdict = 'COUNTER-TRAP ALERT';
    if (context === 'TRAP_OR_RLM' || driftPct >= 3.0) {
      counterTip =
        favSide === 'HOME'
          ? 'Fade Home Fav → Consider X2 / No Bet'
          : 'Fade Away Fav → Consider 1X / No Bet';
    } else if (context === 'CUP_DEAD_RUBBER') {
      counterTip = 'Skip Straight Winner · Wait for Confirmed XI (45–60m pre-KO)';
    } else if (overround > 108.0) {
      counterTip = `Shop Lower-Vig Bookie Before Backing ${standardTip}`;
    } else {
      counterTip = 'Reject Sub-1.16 Double Chance Floor';
    }
  }

  return {
    league,
    match,
    leagueId,
    overround,
    juice,
    fair1,
    fairX,
    fair2,
    driftPct,
    standardTip,
    counterTip,
    verdict,
    flags,
  };
}
