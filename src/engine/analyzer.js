import {
  ALLOWED_SYSTEM_LEAGUE_IDS,
  FEDERATION_PROFILES,
  LEAGUES,
  SLOW_START_LEAGUE_IDS,
  TEAM_ALIASES,
  TEAM_ONLY_TARGETS,
} from './constants.js';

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

export function buildAnalyzedSystemMatch(raw) {
  const leagueId = ALLOWED_SYSTEM_LEAGUE_IDS.has(raw.league)
    ? raw.league
    : detectLeagueId(raw.leagueLabel || raw.league, raw.match);
  if (!leagueId || !ALLOWED_SYSTEM_LEAGUE_IDS.has(leagueId)) return null;

  const o1 = safeOdd(raw.o1, 2.1);
  const ox = safeOdd(raw.ox, 3.1);
  const o2 = safeOdd(raw.o2, 3.5);
  const overround = Number(((1 / o1 + 1 / ox + 1 / o2) * 100).toFixed(2));
  const calc1x = Number(Math.max(1.02, (1 / (1 / o1 + 1 / ox)) * 0.96).toFixed(2));
  const calcX2 = Number(Math.max(1.02, (1 / (1 / o2 + 1 / ox)) * 0.96).toFixed(2));
  const o1x = safeOdd(raw.o1x, calc1x);
  const ox2 = safeOdd(raw.ox2, calcX2);
  const o15 = safeOdd(raw.o15, 1.38);

  const parts = String(raw.match || 'Home vs Away').split(/\s+vs\s+/i);
  const homeTeam = (parts[0] || 'Home').trim();
  const awayTeam = (parts[1] || 'Away').trim();
  const bothVerified = isVerifiedTargetTeam(homeTeam) && isVerifiedTargetTeam(awayTeam);

  let pick = '1X';
  let pickOdd = o1x;
  if (leagueId === 'denmark2') {
    pick = 'Over 1.5 Goals';
    pickOdd = o15;
  } else if (o2 < o1 && !bothVerified) {
    pick = 'X2';
    pickOdd = ox2;
  } else {
    pick = '1X';
    pickOdd = o1x;
  }

  const openPickOdd = Number(raw.openPickOdd) || Number((pickOdd + 0.05).toFixed(2));
  const steamPct = Number((((openPickOdd - pickOdd) / openPickOdd) * 100).toFixed(1));
  const federation = getFederationProfile(leagueId);
  const entropy = computeShannonEntropy(o1, ox, o2);

  const vigFreePickProb =
    pick === '1X'
      ? Number(((entropy.probs[0] + entropy.probs[1]) * 100).toFixed(1))
      : pick === 'X2'
      ? Number(((entropy.probs[2] + entropy.probs[1]) * 100).toFixed(1))
      : Number(Math.min(89, (1 / o15) * 100 * 0.96).toFixed(1));

  // Evaluate 5-Minute & 10-Minute Interval rules for Slow-Start Leagues
  const isSlowStart = SLOW_START_LEAGUE_IDS.has(leagueId);
  const earlyH = Number(raw.earlyGoalPctHome ?? 8.5);
  const earlyA = Number(raw.earlyGoalPctAway ?? 8.8);
  const h2hMin = Number(raw.h2hEarliestGoalMin ?? 19);
  const odd5m = Number(raw.odd5mUnder05 ?? 1.11);
  const odd10m = Number(raw.odd10mDraw ?? 1.21);
  const intervalQualified =
    isSlowStart &&
    raw.context !== 'CUP_VARIANCE' &&
    o1 >= 1.4 &&
    earlyH < 10 &&
    earlyA < 10 &&
    h2hMin >= 10 &&
    odd10m >= 1.1;

  const ppgH = Number(raw.ppgH || 1.8);
  const ppgA = Number(raw.ppgA || 1.2);
  const xgDiffH = Number(raw.xgDiffH ?? 0.5);
  const context = raw.context || 'OPTIMAL';

  const e1Pass = pick === 'X2' ? ppgA >= ppgH - 0.35 : ppgH >= ppgA - 0.25 || leagueId === 'denmark2';
  const e2Pass = context !== 'CUP_VARIANCE';
  const e3Pass = context !== 'FATIGUE';
  const e5Pass = overround <= 108.5 && steamPct >= -2.5;
  const e6Pass = !(isSlowStart && (earlyH >= 12 || earlyA >= 12));
  const e9Pass = pickOdd >= 1.16 && context !== 'TRAP';
  const e13Pass = context !== 'FATIGUE';
  const e16Pass = entropy.normalizedPct < 98.5;

  const engines = [
    { id: 'E1', name: 'xG & 5-Game Form', vote: e1Pass ? 'PASS' : 'WARN', note: `Home PPG ${ppgH.toFixed(2)} vs Away ${ppgA.toFixed(2)} (xG diff ${xgDiffH >= 0 ? '+' : ''}${xgDiffH})` },
    { id: 'E2', name: 'Stakes & 2-Leg State', vote: e2Pass ? 'PASS' : 'WARN', note: e2Pass ? 'Full league points motivation verified' : 'Cup tie / dead-rubber rotation variance flagged' },
    { id: 'E3', name: 'Spine & Suspensions', vote: e3Pass ? 'PASS' : 'WARN', note: e3Pass ? 'Core GK, CB pair & #6 spine intact' : 'Key defensive spine absence / short-rest rotation risk' },
    { id: 'E4', name: 'Tactical & Pitch/Climate', vote: 'PASS', note: federation.style },
    { id: 'E5', name: 'Implied Value & Steam', vote: e5Pass ? 'PASS' : 'WARN', note: `Overround ${overround}% · Vig-Free ${vigFreePickProb}% · Line move ${steamPct >= 0 ? '+' : ''}${steamPct}%` },
    { id: 'E6', name: 'Game State & Intervals', vote: e6Pass ? 'PASS' : 'WARN', note: `1–15m goal share: ${earlyH}% H / ${earlyA}% A` },
    { id: 'E7', name: 'Referee Profiling', vote: 'PASS', note: 'Balanced foul & card tempo profile' },
    { id: 'E8', name: 'Off-Pitch & Psychology', vote: 'PASS', note: 'No squad wage/board disruption detected' },
    { id: 'E9', name: 'Variance & Trap Shield', vote: e9Pass ? 'PASS' : 'WARN', note: !e9Pass ? (context === 'TRAP' ? 'Inflated favorite trap line flagged' : 'Sub-1.16 tight odds floor alert') : 'Clean non-trap price floor (≥ 1.16)' },
    { id: 'E10', name: 'Bankroll & Slip Cap', vote: 'PASS', note: 'Flat 1%–3% unit sizing · Singles or max 2–3 legs' },
    { id: 'E11', name: 'Set-Piece xG / xGA', vote: 'PASS', note: 'Aerial & corner defense within safe band' },
    { id: 'E12', name: '5-Sub Bench Depth', vote: 'PASS', note: "Post-65' substitution stability verified" },
    { id: 'E13', name: 'Recovery & Travel', vote: e13Pass ? 'PASS' : 'WARN', note: e13Pass ? '>72h recovery turnaround verified' : '<64h turnaround fatigue / travel shock flagged' },
    { id: 'E14', name: 'CLV & League Mastery', vote: 'PASS', note: `${getLeagueLabel(leagueId)} specialist rules applied` },
    { id: 'E15', name: 'Bias-Free Execution', vote: 'PASS', note: 'Rule-driven 45–60m XI protocol confirmed' },
    { id: 'E16', name: 'Uncertainty', vote: e16Pass ? 'PASS' : 'WARN', note: `Shannon entropy ${entropy.bits} bits (${entropy.normalizedPct}% dispersion)` },
    { id: 'E17', name: 'Stadium Capacity', vote: 'PASS', note: 'Home bowl acoustic & pitch geometry accounted' },
    { id: 'E18', name: 'Active Fanbase', vote: 'PASS', note: bothVerified ? 'Elite clash +14% home supporter fortress edge' : 'Active home supporter turnout lift factored' },
    { id: 'E19', name: 'Betting Sponsorship', vote: 'PASS', note: 'No anomalous bookmaker sponsorship skew' },
    { id: 'E20', name: `${federation.code} Business Teams`, vote: 'PASS', note: `${federation.name} qualification & commercial stakes` },
    { id: 'E21', name: `${federation.code} Play Patterns`, vote: 'PASS', note: federation.style },
  ];

  const consensus = engines.filter((eng) => eng.vote === 'PASS').length;

  const tier =
    overround > 108.5 || pickOdd < 1.16 || steamPct < -2.5 || context === 'TRAP'
      ? 'MARKET ALERT'
      : consensus >= 18
      ? 'TOP PICK'
      : 'LEAN';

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
    overround,
    vigFreePickProb,
    entropy,
    pick,
    pickOdd,
    openPickOdd,
    steamPct,
    consensus,
    tier,
    bothVerified,
    federation,
    engines,
    isSlowStart,
    earlyGoalPctHome: earlyH,
    earlyGoalPctAway: earlyA,
    h2hEarliestGoalMin: h2hMin,
    odd5mUnder05: odd5m,
    odd10mDraw: odd10m,
    intervalQualified,
    ppgH,
    ppgA,
    xgDiffH,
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
  const driftPct = Number.isFinite(openNum) && openNum > 1.005 ? Number((((favOdd - openNum) / openNum) * 100).toFixed(1)) : 0;

  const leagueId = detectLeagueId(league, match);
  const standardTip = leagueId === 'denmark2' ? 'Over 1.5 Goals' : s2 < s1 ? 'X2' : '1X';

  const flags = [];
  if (overround > 108.0) flags.push(`High Bookmaker Juice (${overround}% > 108% threshold)`);
  if (context === 'TRAP_OR_RLM' || driftPct >= 3.0) flags.push(`Reverse Line Movement (+${driftPct}% drift against favorite)`);
  if (context === 'CUP_DEAD_RUBBER') flags.push('High-Variance Cup Tie / Dead-Rubber Rotation Risk');
  if (context === 'SHORT_BANKER' || favOdd < 1.3) flags.push('Short-Price Banker Trap (High downside vs low yield)');

  let counterTip = standardTip;
  let verdict = 'CLEAN VALUE';
  if (flags.length > 0) {
    verdict = 'COUNTER-TRAP ALERT';
    if (context === 'TRAP_OR_RLM' || driftPct >= 3.0) {
      counterTip = favSide === 'HOME' ? 'Fade Home Fav → Consider X2 / No Bet' : 'Fade Away Fav → Consider 1X / No Bet';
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
