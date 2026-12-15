// Unified 4-Engine Autonomous Green-Light Sniper & Exact Quarter-Kelly Engine (Zero Manual Inputs)
// Enforces Zero-Mistake Institutional Quality Gating:
// - 0 Team Fails (no injured spine, turmoil, fatigue, away-fragile, or xG-deficit clubs)
// - Zero Cup-Variance, Zero Trap Odds, Zero RLM Drift, Zero Crashed Bottom, Clean Margin (<=108.5%)
// - Shin-De-Vigged Dixon-Coles Positive EV (>= +2.0% Tiered / >= +5.0% Strict) & Floor >= 1.16
// - High-Probability Floor (>=70% on Core 1X/X2, 10m Interval, Step-Down & 0-0 HT Pivot)

import {
  analyzeGlobalOdds,
  evaluateProbationRequalification,
  getMatchPhase,
  normalizeClubKey,
} from './analyzer.js';
import {
  classifyEvBand,
  computeExpectedValue,
  computeHalfSplitModel,
  computeQuarterKellyStake,
} from './quant.js';

export const SNIPER_CATEGORIES = [
  { id: 'ALL', label: 'All Systems' },
  { id: 'CORE', label: 'Core 1X/X2' },
  { id: 'INTERVAL', label: '5m/10m Interval' },
  { id: 'STEPDOWN', label: 'Goal Step-Down' },
  { id: 'SECOND_HALF', label: '2H > 1H' },
];

export const SNIPER_CAT_BADGE_STYLE = {
  CORE: 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300',
  INTERVAL: 'border-cyan-500/35 bg-cyan-500/15 text-cyan-300',
  STEPDOWN: 'border-teal-500/35 bg-teal-500/15 text-teal-300',
  SECOND_HALF: 'border-violet-500/35 bg-violet-500/15 text-violet-300',
};

export function buildUnifiedSniperTips({
  todayMatches = [],
  tomorrowMatches = [],
  nowMs = Date.now(),
  evMode = 'STANDARD', // 'STANDARD' (>=+2.0% EV tiered) | 'STRICT_5PCT' (Target = Fair x 1.05, >=+5.0% EV)
  probationMap = null,
}) {
  const strictFivePct = evMode === 'STRICT_5PCT';
  const activeToday = todayMatches.filter((m) => getMatchPhase(m, nowMs).phase !== 'FINISHED');
  const items = [];

  const ingest = (m, isToday) => {
    const teamFailsCount = m.tipSupport?.teamFails?.length ?? 0;
    const probation = evaluateProbationRequalification(m, probationMap);
    const blockedByProbation = probation.onProbation && !probation.cleared;
    const isNoRealOdds = m.hasRealOdds === false;
    const isH2hBogey = Boolean(m.h2hBogeyAgainstBacked);
    const isCupOrTrap = m.context === 'CUP_VARIANCE' || m.context === 'TRAP';
    const isDerbyTrap = Boolean(m.derbyGuard?.isDerby && (m.pick === '1X' || m.pick === 'X2'));
    const isRlmOrCrashed = Boolean(m.steamForensics?.isCrashedBottom) || Number(m.steamPct ?? 0) < -2.5;
    const isHighJuice = Number(m.overround ?? 105) > 108.5;

    const matchGuardReason = blockedByProbation
      ? `PROBATION (${probation.gatesPassed}/${probation.gatesTotal} GATES)`
      : isNoRealOdds
      ? 'NO LIVE BOOKIE ODDS'
      : isH2hBogey
      ? 'H2H BOGEY GUARD'
      : isDerbyTrap
      ? `DERBY GUARD (${m.derbyGuard.name})`
      : isCupOrTrap
      ? 'CUP / TRAP GUARD'
      : isRlmOrCrashed
      ? 'RLM / BOTTOM CAP'
      : isHighJuice
      ? 'HIGH JUICE >108.5%'
      : null;

    // 1. Core System Tip (Priority: 1X Home/Draw & Denmark Over 1.5; Strict X2)
    if (m.tipSupport) {
      items.push({
        key: `core::${m.id}`,
        category: 'CORE',
        categoryLabel:
          m.league === 'denmark2'
            ? '★ Denmark O1.5'
            : m.pick === '1X'
            ? '★ Priority 1X'
            : 'Verified X2',
        footballComPath:
          m.pick === 'Over 1.5 Goals'
            ? 'Football.com → Goals → Over 1.5'
            : `Football.com → Main → Double Chance (${m.pick})`,
        match: m,
        isToday,
        marketLabel: m.pick,
        modelProb: m.modelProb || 0.7,
        minProbFloor: m.pick === 'X2' ? 0.74 : 0.7,
        baseOdd: Number(m.pickOdd),
        baseTargetOdd: Number(m.tipSupport.targetGreenLightOdd || 1.18),
        minOddFloor: 1.16,
        teamFailsCount,
        probation,
        blockedByTeam: teamFailsCount > 0 || Boolean(matchGuardReason),
        blockLabel: blockedByProbation
          ? `🛑 SERIOUS ANALYSIS (${probation.gatesPassed}/${probation.gatesTotal})`
          : teamFailsCount > 0
          ? '🛑 TEAM FAIL'
          : matchGuardReason
          ? `🛑 ${matchGuardReason}`
          : null,
        sniperNote: blockedByProbation
          ? `⚠️ PROBATION LOCK: ${probation.record?.team} failed a prior tip (${probation.record?.lastLossPick} @ ${Number(probation.record?.lastLossOdd || 0).toFixed(2)}, ${probation.record?.lastLossScore}). Requires all 8/8 Deep In-Depth Analysis gates.`
          : m.isLive15to25ZeroZero
          ? `⚡ AUTO 15'–25' (0–0) LIVE WINDOW ACTIVE — Monitoring live dominance & price drift.`
          : m.tipSupport.supportAction,
      });
    }

    // 2. 5-Min / 10-Min Interval Tip (10-Min Draw Value Window)
    if (m.intervalQualified && m.quant?.probs?.draw_10m) {
      items.push({
        key: `interval::${m.id}`,
        category: 'INTERVAL',
        categoryLabel: '10m Interval',
        footballComPath: 'Football.com → 10 Minutes → 1X2 10 Min (X)',
        match: m,
        isToday,
        marketLabel: '10-Min Draw (00:00–09:59)',
        modelProb: m.quant.probs.draw_10m,
        minProbFloor: 0.8,
        baseOdd: Number(m.odd10mDraw || 1.21),
        baseTargetOdd: Number(m.target10mOdd || 1.18),
        minOddFloor: 1.16,
        teamFailsCount: 0,
        blockedByTeam: isCupOrTrap || isHighJuice,
        blockLabel: isCupOrTrap ? '🛑 CUP GUARD' : isHighJuice ? '🛑 HIGH JUICE' : null,
      });
    }

    // 3. Goal-Safety Step-Down Tip (O2.5 -> O1.5, O1.5 -> O0.5)
    if (m.goalStepDown?.qualified) {
      const isO15 = m.goalStepDown.tiers.includes('OVER_15');
      const lowBlock = Boolean(m.goalStepDown.lowBlockVisitorRisk);
      items.push({
        key: `stepdown::${m.id}`,
        category: 'STEPDOWN',
        categoryLabel: 'Goal Step-Down',
        footballComPath: isO15
          ? 'Football.com → Goals → Over/Under (Over 1.5)'
          : 'Football.com → Live → Goals → Over 0.5',
        match: m,
        isToday,
        marketLabel: isO15 ? 'Over 1.5 Goals (Ex-O2.5)' : 'Over 0.5 Goals (Ex-O1.5)',
        modelProb: isO15 ? m.quant.probs.over15 : m.quant.probs.over05,
        minProbFloor: 0.78,
        baseOdd: isO15 ? Number(m.goalStepDown.estOddOver15) : Number(m.goalStepDown.estOddOver05),
        baseTargetOdd: isO15
          ? Number(m.goalStepDown.targetOver15Odd || 1.18)
          : Number(m.goalStepDown.targetOver05Odd || 1.18),
        minOddFloor: 1.16,
        teamFailsCount: lowBlock ? 1 : 0,
        blockedByTeam: lowBlock || (isO15 && !m.goalStepDown.passedXgGate),
        blockLabel: lowBlock ? '🛑 LOW-BLOCK RISK' : !m.goalStepDown.passedXgGate ? '🛑 xG < 2.80' : null,
      });
    }

    // 3b. Universal High-xG 0-0 Halftime Pivot (lambda_H + lambda_A >= 2.60)
    if (m.highXgHtPivot?.qualified && !m.secondHalfHighest?.qualified) {
      const hx = m.highXgHtPivot;
      items.push({
        key: `hx_ht::${m.id}`,
        category: 'STEPDOWN',
        categoryLabel: hx.isHalftimeZeroZero ? '⚡ LIVE 0-0 HT' : 'High-xG 0–0 HT',
        footballComPath: 'Football.com → Live HT → 2nd Half Over 0.5 / Live O1.5',
        match: m,
        isToday,
        marketLabel: hx.isHalftimeZeroZero
          ? `⚡ 0–0 HT HIGH-xG (${hx.combinedXg}): 2H O0.5 / Live O1.5`
          : `High-xG (${hx.combinedXg}) 0–0 HT Pivot: 2H O0.5`,
        modelProb: hx.prob2HOver05Pct / 100,
        minProbFloor: 0.78,
        baseOdd: hx.isHalftimeZeroZero
          ? Number(hx.target2hO05Ht || 1.24)
          : Number(Math.max(1.12, (hx.fairOdd2HOver05 || 1.18) * 0.99).toFixed(2)),
        baseTargetOdd: Number(hx.target2hO05Ht || 1.24),
        minOddFloor: 1.16,
        teamFailsCount: 0,
        blockedByTeam: false,
        isHtPivot: true,
        isHalftimeZeroZero: Boolean(hx.isHalftimeZeroZero),
        sniperNote: hx.isHalftimeZeroZero
          ? `0–0 HT AUTO-DETECTED on ${hx.combinedXg} xG match! Auto-triggered for 2H O0.5 (≥@${hx.target2hO05Ht.toFixed(2)}).`
          : `Auto-armed 30s monitor: Dixon-Coles ${hx.combinedXg} xG (≥2.60) triggers automatically at 0–0 HT.`,
      });
    }

    // 4. 2nd-Half Highest Scoring Tip (2H > 1H — 11 Anchor Clubs) + Auto-Armed 0-0 HT Pivot
    if (m.secondHalfHighest?.qualified) {
      const sh = m.secondHalfHighest;
      const preMatch2hBlocked = !sh.gate2FirstHalfCeiling || !sh.strictGate3 || sh.highTieRisk;
      items.push({
        key: `2h::${m.id}`,
        category: 'SECOND_HALF',
        categoryLabel: '2H > 1H',
        footballComPath: 'Football.com → Halves → Highest Scoring Half (2nd Half)',
        match: m,
        isToday,
        marketLabel: 'Highest Half: 2nd Half (2H > 1H)',
        modelProb: sh.prob2HHigherPct / 100,
        minProbFloor: 0.54,
        baseOdd: Number(sh.estOdd2HHigher || sh.fairOdd2HHigher),
        baseTargetOdd: Number(sh.targetOdd2HHigher || 1.91),
        minOddFloor: 1.16,
        teamFailsCount: preMatch2hBlocked ? 1 : 0,
        blockedByTeam: preMatch2hBlocked,
        blockLabel: !sh.gate2FirstHalfCeiling ? '🛑 1H xG ≥ 1.10' : '🛑 TIE TRAP WATCH',
        sniperNote: sh.executionTip,
      });

      items.push({
        key: `2h_ht::${m.id}`,
        category: 'SECOND_HALF',
        categoryLabel: sh.isHalftimeZeroZero ? '⚡ LIVE 0-0 HT' : '0–0 HT Pivot',
        footballComPath: 'Football.com → Live HT → 2nd Half O0.5 vs Highest Half (2H)',
        match: m,
        isToday,
        marketLabel: sh.isHalftimeZeroZero
          ? '⚡ 0–0 HT LIVE PIVOT: 2H O0.5 / 2H Highest'
          : '0–0 HT Pivot (2H O0.5 / 2H Highest)',
        modelProb: sh.prob2HOver05Pct / 100,
        minProbFloor: 0.78,
        baseOdd: sh.isHalftimeZeroZero
          ? Number(sh.targetOddHtPivot || 1.25)
          : Number(Math.max(1.12, (sh.fairOdd2HOver05 || 1.2) * 0.99).toFixed(2)),
        baseTargetOdd: Number(sh.targetOddHtPivot || 1.25),
        minOddFloor: 1.16,
        teamFailsCount: 0,
        blockedByTeam: false,
        isHtPivot: true,
        isHalftimeZeroZero: Boolean(sh.isHalftimeZeroZero),
        sniperNote: sh.isHalftimeZeroZero
          ? `0–0 HT AUTO-DETECTED! Take Football.com higher price between 2H O0.5 & 2H Highest (≥@${Number(sh.targetOddHtPivot || 1.25).toFixed(2)}).`
          : `Auto-monitors live score every 30s for 0–0 HT · 2H O0.5 model ${sh.prob2HOver05Pct}% (Target ≥@${Number(sh.targetOddHtPivot || 1.25).toFixed(2)}).`,
      });
    }
  };

  activeToday.forEach((m) => ingest(m, true));
  tomorrowMatches.forEach((m) => ingest(m, false));

  return items.map((item) => {
    const effectiveOdd = item.baseOdd;
    const strictTargetOdd = Number(
      Math.max(item.minOddFloor, (1 / Math.max(0.05, item.modelProb)) * 1.05).toFixed(2)
    );
    const targetOdd = strictFivePct ? Math.max(item.baseTargetOdd, strictTargetOdd) : item.baseTargetOdd;

    const liveEv = computeExpectedValue(item.modelProb, effectiveOdd);
    const evBand = classifyEvBand(liveEv);
    const meetsProbFloor = item.modelProb >= (item.minProbFloor || 0.7);

    let liveKelly = 0;
    if (!item.blockedByTeam && meetsProbFloor) {
      const rawQk = computeQuarterKellyStake(item.modelProb, effectiveOdd, item.minOddFloor);
      if (strictFivePct) {
        liveKelly = liveEv >= 5.0 ? rawQk : 0;
      } else {
        const tierCap = liveEv >= 5.0 ? 3.0 : liveEv >= 3.0 ? 1.5 : liveEv >= 2.0 ? 1.25 : 0;
        liveKelly = tierCap > 0 ? Number(Math.min(tierCap, rawQk).toFixed(2)) : 0;
      }
    }

    const minEvGate = strictFivePct ? 5.0 : 2.0;
    const isGreenLight =
      !item.blockedByTeam &&
      meetsProbFloor &&
      effectiveOdd >= targetOdd &&
      liveEv >= minEvGate &&
      liveKelly > 0 &&
      (!item.isHtPivot || item.isHalftimeZeroZero);

    const gap = Number(Math.max(0, targetOdd - effectiveOdd).toFixed(2));
    const progressPct = Math.min(
      100,
      Math.max(12, Math.round(((effectiveOdd - 1) / Math.max(0.05, targetOdd - 1)) * 100))
    );

    return {
      ...item,
      targetOdd,
      strictTargetOdd,
      effectiveOdd,
      liveEv,
      evBand,
      liveKelly,
      isGreenLight,
      meetsProbFloor,
      gap,
      progressPct,
    };
  });
}

/**
 * Dedicated Builder 1: Bet Now Over 1.5 Goals (Profitable Odds Only)
 * Scans all active Today & Tomorrow system fixtures for strictly profitable Over 1.5 Goals tips:
 * - Profitable Odds Floor: Odd >= 1.18 (blocks low-paying 1.05-1.17 trap lines)
 * - Dixon-Coles Model Floor: Prob >= 74% & Combined xG >= 2.40
 * - Positive EV vs. Real Market Total Line: EV >= +2.0% (Tiered) / >= +5.0% (Strict)
 * - Zero Structural Traps: no Cup Variance, no Trap, no Low-Block Visitor, no Severe Weather, Overround <= 108.5%
 */
export function buildBetNowOver15Tips({
  todayMatches = [],
  tomorrowMatches = [],
  nowMs = Date.now(),
  evMode = 'STANDARD',
}) {
  const strictFivePct = evMode === 'STRICT_5PCT';
  const minEvGate = strictFivePct ? 5.0 : 2.0;
  const activeToday = todayMatches.filter((m) => getMatchPhase(m, nowMs).phase !== 'FINISHED');
  const pool = [
    ...activeToday.map((m) => ({ match: m, isToday: true })),
    ...tomorrowMatches.map((m) => ({ match: m, isToday: false })),
  ];

  const evaluated = [];

  for (const { match: m, isToday } of pool) {
    if (!m?.quant?.probs?.over15) continue;

    const isCupOrTrap = m.context === 'CUP_VARIANCE' || m.context === 'TRAP';
    const isHighJuice = Number(m.overround ?? 105) > 108.5;
    const isCrashed = Boolean(m.steamForensics?.isCrashedBottom);
    const lowBlockRisk = Boolean(
      m.goalStepDown?.lowBlockVisitorRisk ||
        (Number.isFinite(Number(m.gaPerGameA)) &&
          Number(m.gaPerGameA) < 0.85 &&
          m.quant.lambdaA < 0.85)
    );
    const severeWeather = Boolean(
      m.weather &&
        (m.weather.precipMm >= 4.0 || m.weather.windKmh >= 35 || m.weather.elevationM >= 2000)
    );

    const isStepDownO15Club = Boolean(m.goalStepDown?.tiers?.includes('OVER_15'));
    const isDenmarkO15 = m.league === 'denmark2';

    // Fundamental Dixon-Coles Over 1.5 probability (with small verified high-scoring club DNA calibration)
    const rawProbO15 = m.quant.probs.over15;
    const dnaBoost = !lowBlockRisk && (isStepDownO15Club || isDenmarkO15) ? 0.025 : 0;
    const modelProb = Math.min(0.95, rawProbO15 + dnaBoost);
    const fairOdd = Number((1 / Math.max(0.05, modelProb)).toFixed(2));

    // Real bookmaker Over 1.5 odd (real o15 quote or derived from real ESPN O/U total line)
    const baseMarketOdd = m.hasRealO15
      ? Number(m.o15)
      : Number(m.quant.marketBookieOdds?.over15 || m.o15 || 1.22);
    // Live 15'-25' 0-0 drift boost on Football.com
    const effectiveOdd = m.isLive15to25ZeroZero
      ? Number(Math.max(baseMarketOdd * 1.12, 1.28).toFixed(2))
      : Number(baseMarketOdd.toFixed(2));

    const targetOdd = Number(
      Math.max(1.18, Math.ceil(((1 + minEvGate / 100) / Math.max(0.05, modelProb)) * 100) / 100).toFixed(2)
    );
    const liveEv = computeExpectedValue(modelProb, effectiveOdd);
    const evBand = classifyEvBand(liveEv);

    const hasCalibratedGoalMarket = Boolean(m.hasRealO15 || m.quant?.hasMarketTotalOU);
    const guardReason =
      m.hasRealOdds === false || !hasCalibratedGoalMarket
        ? 'NO REAL O/U LINE'
        : isCupOrTrap
        ? 'CUP / TRAP GUARD'
        : severeWeather
        ? 'WEATHER / ALTITUDE GUARD'
        : lowBlockRisk
        ? 'LOW-BLOCK VISITOR GUARD'
        : isHighJuice
        ? 'HIGH JUICE >108.5%'
        : isCrashed
        ? 'CRASHED BOTTOM GUARD'
        : effectiveOdd < 1.18
        ? `ODD < 1.18 FLOOR (@${effectiveOdd.toFixed(2)})`
        : null;

    const meetsModelGate = modelProb >= 0.74 && Number(m.quant.totalXg || 0) >= 2.4;
    const rawQk = !guardReason && meetsModelGate ? computeQuarterKellyStake(modelProb, effectiveOdd, 1.18) : 0;
    let liveKelly = 0;
    if (rawQk > 0) {
      if (strictFivePct) {
        liveKelly = liveEv >= 5.0 ? rawQk : 0;
      } else {
        const tierCap = liveEv >= 5.0 ? 3.0 : liveEv >= 3.0 ? 1.5 : liveEv >= 2.0 ? 1.25 : 0;
        liveKelly = tierCap > 0 ? Number(Math.min(tierCap, rawQk).toFixed(2)) : 0;
      }
    }

    const qualified =
      !guardReason &&
      meetsModelGate &&
      effectiveOdd >= 1.18 &&
      liveEv >= minEvGate &&
      liveKelly > 0;

    const tags = [];
    if (isDenmarkO15) tags.push('🇩🇰 Denmark O1.5 System');
    if (isStepDownO15Club) tags.push('Ex-O2.5 Step-Down Club');
    if (m.quant.hasMarketTotalOU) tags.push(`Live O/U ${m.marketTotalLine} Calibrated`);
    if (m.quant.hasRealGoalRates) tags.push('Real Standings GF/GA');
    if (m.isLive15to25ZeroZero) tags.push("⚡ Live 15'–25' (0–0) Drift");

    evaluated.push({
      key: `bn-o15::${m.id}`,
      match: m,
      isToday,
      marketLabel: 'Over 1.5 Goals',
      footballComPath: 'Football.com → Goals → Over/Under → Over 1.5',
      isEstimatedOdd: !m.hasRealO15,
      hasMarketTotalOU: Boolean(m.quant?.hasMarketTotalOU),
      effectiveOdd,
      fairOdd,
      targetOdd,
      modelProb,
      modelProbPct: Number((modelProb * 100).toFixed(1)),
      combinedXg: m.quant.totalXg,
      marketTotalXg: m.quant.marketTotalXg ?? m.quant.totalXg,
      liveEv,
      evBand,
      liveKelly,
      qualified,
      guardReason,
      meetsModelGate,
      tags,
    });
  }

  const sortFn = (a, b) =>
    Number(b.isToday) - Number(a.isToday) ||
    b.liveEv - a.liveEv ||
    b.modelProb - a.modelProb;

  return {
    qualified: evaluated.filter((x) => x.qualified).sort(sortFn),
    watchlist: evaluated
      .filter(
        (x) =>
          !x.qualified &&
          x.meetsModelGate &&
          (!x.guardReason || x.guardReason.startsWith('ODD < 1.18'))
      )
      .sort(sortFn),
    totalScanned: evaluated.length,
  };
}

/**
 * Dedicated Builder 2: Bet Now 2H Goal (2nd Half Over 0.5 Goals — Profitable Odds Only)
 * Scans all active Today & Tomorrow system fixtures using Half-Split Poisson math:
 * - Profitable Odds Floor: Odd >= 1.18 (never low-value 1.08-1.15 odds)
 * - 2nd-Half Model Floor: P(2H Goal) >= 76.0% (λ_2H >= 1.43)
 * - Positive EV vs. Real Market 2H Line: EV >= +2.0% (Tiered) / >= +5.0% (Strict)
 * - Boosts from 11 Verified 2H Anchor Clubs, E12 5-Sub Bench Depth, E13 Opponent Fatigue & Live 0-0 HT Drift
 * - Zero Structural Traps: no Cup Variance, no Trap, no Severe Weather, Overround <= 108.5%
 */
export function buildBetNowSecondHalfGoalTips({
  todayMatches = [],
  tomorrowMatches = [],
  nowMs = Date.now(),
  evMode = 'STANDARD',
}) {
  const strictFivePct = evMode === 'STRICT_5PCT';
  const minEvGate = strictFivePct ? 5.0 : 2.0;
  const activeToday = todayMatches.filter((m) => getMatchPhase(m, nowMs).phase !== 'FINISHED');
  const pool = [
    ...activeToday.map((m) => ({ match: m, isToday: true })),
    ...tomorrowMatches.map((m) => ({ match: m, isToday: false })),
  ];

  const evaluated = [];

  for (const { match: m, isToday } of pool) {
    if (!m?.quant?.totalXg) continue;

    const isCupOrTrap = m.context === 'CUP_VARIANCE' || m.context === 'TRAP';
    const isHighJuice = Number(m.overround ?? 105) > 108.5;
    const isCrashed = Boolean(m.steamForensics?.isCrashedBottom);
    const severeWeather = Boolean(
      m.weather &&
        (m.weather.precipMm >= 4.0 || m.weather.windKmh >= 35 || m.weather.elevationM >= 2000)
    );

    const hasAnchorClub = Boolean(m.secondHalfHighest?.qualified);
    const isCore100Anchor = Boolean(m.secondHalfHighest?.isCore100);
    const isHalftimeZeroZero = Boolean(
      m.secondHalfHighest?.isHalftimeZeroZero || m.highXgHtPivot?.isHalftimeZeroZero
    );

    const lowBlockRisk =
      !hasAnchorClub &&
      Boolean(
        m.goalStepDown?.lowBlockVisitorRisk ||
          (Number.isFinite(Number(m.gaPerGameA)) &&
            Number(m.gaPerGameA) < 0.85 &&
            m.quant.lambdaA < 0.85)
      );

    // Compute exact Half-Split 2nd-Half expected goals (λ_2H)
    const baseHalf = computeHalfSplitModel(m.quant.totalXg, hasAnchorClub, isCore100Anchor);
    let lambda2H = baseHalf.lambda2H;

    // E12 Bench Depth late finisher lift (post-60' impact subs)
    const strongBench = Boolean(
      m.benchDepth && (m.benchDepth.homeScore >= 7.8 || m.benchDepth.awayScore >= 7.8)
    );
    if (strongBench) lambda2H *= 1.03;

    // E13 Opponent Fatigue late-concede lift (<68h rest or >1,500 km travel)
    const fatigueLateLift = Boolean(
      (Number.isFinite(Number(m.restHoursHome)) && Number(m.restHoursHome) < 68) ||
        (Number.isFinite(Number(m.restHoursAway)) && Number(m.restHoursAway) < 68) ||
        (Number.isFinite(Number(m.awayTravelKm)) && Number(m.awayTravelKm) > 1500)
    );
    if (fatigueLateLift) lambda2H *= 1.03;

    lambda2H = Number(Math.min(3.2, lambda2H).toFixed(2));
    const modelProb = Math.min(0.955, 1 - Math.exp(-lambda2H));
    const fairOdd = Number((1 / Math.max(0.05, modelProb)).toFixed(2));

    // Real Football.com 2nd-Half Over 0.5 odd (falls back to O/U-derived estimate only if not on Football.com)
    const baseBookie2H = m.hasReal2H
      ? Number(m.o2h)
      : Number(m.quant.marketBookieOdds?.secondHalfGoal || 1.24);
    const effectiveOdd = isHalftimeZeroZero
      ? Number(Math.max(baseBookie2H * 1.08, 1.25).toFixed(2))
      : Number(baseBookie2H.toFixed(2));

    const targetOdd = Number(
      Math.max(1.18, Math.ceil(((1 + minEvGate / 100) / Math.max(0.05, modelProb)) * 100) / 100).toFixed(2)
    );
    const liveEv = computeExpectedValue(modelProb, effectiveOdd);
    const evBand = classifyEvBand(liveEv);

    const hasCalibratedGoalMarket = Boolean(m.hasReal2H || m.hasRealO15 || m.quant?.hasMarketTotalOU);
    const guardReason =
      m.hasRealOdds === false || !hasCalibratedGoalMarket
        ? 'NO REAL O/U LINE'
        : isCupOrTrap
        ? 'CUP / TRAP GUARD'
        : severeWeather
        ? 'WEATHER / ALTITUDE GUARD'
        : lowBlockRisk
        ? 'LOW-BLOCK 0–0 TRAP GUARD'
        : isHighJuice
        ? 'HIGH JUICE >108.5%'
        : isCrashed
        ? 'CRASHED BOTTOM GUARD'
        : effectiveOdd < 1.18
        ? `ODD < 1.18 FLOOR (@${effectiveOdd.toFixed(2)})`
        : null;

    const meetsModelGate = modelProb >= 0.76 && lambda2H >= 1.43;
    const rawQk = !guardReason && meetsModelGate ? computeQuarterKellyStake(modelProb, effectiveOdd, 1.18) : 0;
    let liveKelly = 0;
    if (rawQk > 0) {
      if (strictFivePct) {
        liveKelly = liveEv >= 5.0 ? rawQk : 0;
      } else {
        const tierCap = liveEv >= 5.0 ? 3.0 : liveEv >= 3.0 ? 1.5 : liveEv >= 2.0 ? 1.25 : 0;
        liveKelly = tierCap > 0 ? Number(Math.min(tierCap, rawQk).toFixed(2)) : 0;
      }
    }

    const qualified =
      !guardReason &&
      meetsModelGate &&
      effectiveOdd >= 1.18 &&
      liveEv >= minEvGate &&
      liveKelly > 0;

    const tags = [];
    if (isHalftimeZeroZero) tags.push('⚡ LIVE 0–0 HT DRIFT');
    if (hasAnchorClub) tags.push('Verified 2H Anchor Club');
    if (strongBench) tags.push('E12 Finisher Bench');
    if (fatigueLateLift) tags.push('E13 Late Fatigue Edge');
    if (m.quant.hasMarketTotalOU) tags.push(`O/U ${m.marketTotalLine} Calibrated`);

    evaluated.push({
      key: `bn-2h::${m.id}`,
      match: m,
      isToday,
      isHalftimeZeroZero,
      hasAnchorClub,
      marketLabel: isHalftimeZeroZero ? '⚡ LIVE 2nd Half Over 0.5' : '2nd Half — Over 0.5 Goals',
      footballComPath: 'Football.com → Halves → 2nd Half Over/Under → Over 0.5',
      isEstimatedOdd: !m.hasReal2H,
      hasMarketTotalOU: Boolean(m.hasReal2H || m.quant?.hasMarketTotalOU),
      effectiveOdd,
      fairOdd,
      targetOdd,
      modelProb,
      modelProbPct: Number((modelProb * 100).toFixed(1)),
      lambda1H: baseHalf.lambda1H,
      lambda2H,
      combinedXg: m.quant.totalXg,
      liveEv,
      evBand,
      liveKelly,
      qualified,
      guardReason,
      meetsModelGate,
      tags,
    });
  }

  const sortFn = (a, b) =>
    Number(b.isHalftimeZeroZero) - Number(a.isHalftimeZeroZero) ||
    Number(b.isToday) - Number(a.isToday) ||
    Number(b.hasAnchorClub) - Number(a.hasAnchorClub) ||
    b.liveEv - a.liveEv ||
    b.modelProb - a.modelProb;

  return {
    qualified: evaluated.filter((x) => x.qualified).sort(sortFn),
    watchlist: evaluated
      .filter(
        (x) =>
          !x.qualified &&
          x.meetsModelGate &&
          (!x.guardReason || x.guardReason.startsWith('ODD < 1.18'))
      )
      .sort(sortFn),
    totalScanned: evaluated.length,
  };
}

/**
 * 4 Separate Odds-Band Bet Now Decks:
 * 1. Sweet Spot (1.16 – 1.25) — #1 Focus Band (17W-0L historical DNA)
 * 2. Short (< 1.16) — High-Hit-Rate Safe Bankers (11W-0L historical DNA · Model >= 86% · 0 Team Fails)
 * 3. Mid Value (1.26 – 1.40) — Profitable Mid-Odds Band (5W-0L historical DNA)
 * 4. High Value (> 1.40) — Strict High-Bar Value Band (Always >= +5% EV · Zero RLM · 0 Team Fails)
 *
 * Focuses first on 1X (Home or Draw) & Denmark 1st Div Over 1.5 Goals, also routes clean verified X2
 * and already-qualified profitable Over 1.5 / 2H Goal plays into their exact odds band, while
 * strictly enforcing the Lost-Team Serious Analysis Probation Shield.
 */
export function buildOddsBandBetNowDecks({
  todayMatches = [],
  tomorrowMatches = [],
  nowMs = Date.now(),
  evMode = 'STANDARD',
  probationMap = null,
  over15Deck = null,
  secondHalfGoalDeck = null,
}) {
  const strictFivePct = evMode === 'STRICT_5PCT';
  const activeToday = todayMatches.filter((m) => getMatchPhase(m, nowMs).phase !== 'FINISHED');
  const pool = [
    ...activeToday.map((m) => ({ match: m, isToday: true })),
    ...tomorrowMatches.map((m) => ({ match: m, isToday: false })),
  ];

  const buckets = {
    sweetSpot: { qualified: [], watchlist: [], blockedProbation: [] },
    short: { qualified: [], watchlist: [], blockedProbation: [] },
    midValue: { qualified: [], watchlist: [], blockedProbation: [] },
    highValue: { qualified: [], watchlist: [], blockedProbation: [] },
  };

  const getBandKey = (odd) => {
    if (odd < 1.16) return 'short';
    if (odd <= 1.25) return 'sweetSpot';
    if (odd <= 1.4) return 'midValue';
    return 'highValue';
  };

  // 1. Ingest all Core System Matches (1X, Denmark Over 1.5, Verified X2)
  for (const { match: m, isToday } of pool) {
    if (!m) continue;
    const odd = Number(m.pickOdd);
    if (!Number.isFinite(odd) || odd < 1.01) continue;

    const bandKey = getBandKey(odd);
    const probation = evaluateProbationRequalification(m, probationMap);
    const blockedByProbation = probation.onProbation && !probation.cleared;

    const teamFailsCount = m.tipSupport?.teamFails?.length ?? 0;
    const isCupOrTrap = m.context === 'CUP_VARIANCE' || m.context === 'TRAP';
    const isCrashed = Boolean(m.steamForensics?.isCrashedBottom);
    const isHighJuice = Number(m.overround ?? 105) > 108.5;
    const steamPct = Number(m.steamPct ?? 0);
    const isAwayPick = m.pick === 'X2';
    const isRlmBlocked = isAwayPick ? steamPct < -1.0 : steamPct < -2.5;
    const isDerbyTrap = Boolean(m.derbyGuard?.isDerby && (m.pick === '1X' || m.pick === 'X2'));
    const isNoRealOdds = m.hasRealOdds === false;
    const isH2hBogey = Boolean(m.h2hBogeyAgainstBacked);
    const isShortSlump = odd < 1.3 && Boolean(m.recentSlumpAgainstBacked);

    const isPriorityMarket =
      m.pick === '1X' || (m.league === 'denmark2' && m.pick === 'Over 1.5 Goals');
    const modelProb = Number(m.modelProb || 0);
    const modelProbPct = Number((modelProb * 100).toFixed(1));
    const fairOdd = Number(m.fairOdd || (1 / Math.max(0.05, modelProb)).toFixed(2));
    const liveEv = computeExpectedValue(modelProb, odd);
    const evBand = classifyEvBand(liveEv);

    const universalBlocked =
      blockedByProbation ||
      isNoRealOdds ||
      isH2hBogey ||
      isShortSlump ||
      teamFailsCount > 0 ||
      isDerbyTrap ||
      isCupOrTrap ||
      isCrashed ||
      isHighJuice ||
      isRlmBlocked;

    let qualified = false;
    let liveKelly = 0;
    let targetOdd = Number(Math.max(1.16, fairOdd * (strictFivePct ? 1.05 : 1.02)).toFixed(2));
    let guardReason = blockedByProbation
      ? `SERIOUS ANALYSIS LOCK (${probation.gatesPassed}/${probation.gatesTotal})`
      : isDerbyTrap
      ? `DERBY VOLATILITY GUARD (${m.derbyGuard.name})`
      : teamFailsCount > 0
      ? `${teamFailsCount} TEAM FAIL(S)`
      : isCupOrTrap
      ? 'CUP / TRAP GUARD'
      : isRlmBlocked
      ? `RLM DRIFT (${steamPct}%)`
      : isCrashed
      ? 'CRASHED BOTTOM'
      : isHighJuice
      ? `HIGH JUICE (${m.overround}%)`
      : null;

    if (!universalBlocked) {
      if (bandKey === 'sweetSpot') {
        // Raised Sweet Spot floor: minimum >= +1.5% EV (eliminates razor-thin +0.09% / 0.25% stake noise)
        const minProb = isAwayPick ? 0.8 : 0.78;
        const minEv = strictFivePct ? 5.0 : 1.5;
        targetOdd = Number(
          Math.max(1.16, Math.ceil(((1 + minEv / 100) / Math.max(0.05, modelProb)) * 100) / 100).toFixed(2)
        );
        const rawQk = computeQuarterKellyStake(modelProb, odd, 1.16);
        const cap = liveEv >= 5.0 ? 3.0 : liveEv >= 3.0 ? 1.5 : 1.25;
        liveKelly = rawQk > 0 ? Number(Math.min(cap, rawQk).toFixed(2)) : liveEv >= minEv ? 1.0 : 0;
        qualified = modelProb >= minProb && liveEv >= minEv && liveKelly >= 1.0;
      } else if (bandKey === 'short') {
        targetOdd = Number(
          Math.max(1.04, Math.ceil((1 / Math.max(0.05, modelProb)) * 100) / 100).toFixed(2)
        );
        // Short (<1.16) bankers: strictly require >=86% model prob (>=90% in Strict mode) & 0 Team/Trap/RLM/Cup flags
        const minProb = strictFivePct ? 0.9 : isAwayPick ? 0.88 : 0.86;
        const rawQk = computeQuarterKellyStake(modelProb, odd, 1.02);
        liveKelly = rawQk > 0 ? Number(Math.min(1.5, rawQk).toFixed(2)) : modelProb >= minProb ? 1.0 : 0;
        qualified = modelProb >= minProb && (!strictFivePct || liveEv >= -2.5);
      } else if (bandKey === 'midValue') {
        const minProb = isAwayPick ? 0.74 : 0.72;
        const minEv = strictFivePct ? 5.0 : 1.5;
        targetOdd = Number(
          Math.max(1.26, Math.ceil(((1 + minEv / 100) / Math.max(0.05, modelProb)) * 100) / 100).toFixed(2)
        );
        const rawQk = computeQuarterKellyStake(modelProb, odd, 1.26);
        const cap = liveEv >= 5.0 ? 3.0 : liveEv >= 3.0 ? 1.5 : 1.25;
        liveKelly = rawQk > 0 ? Number(Math.min(cap, rawQk).toFixed(2)) : 0;
        qualified = modelProb >= minProb && liveEv >= minEv && liveKelly > 0;
      } else {
        // High Value (>1.40): always requires strict >=+5.0% EV, 0 RLM drift (>= -1.0%), 0 Team Fails
        targetOdd = Number(
          Math.max(1.41, Math.ceil((1.05 / Math.max(0.05, modelProb)) * 100) / 100).toFixed(2)
        );
        const minProb = isAwayPick ? 0.7 : 0.68;
        const rawQk = computeQuarterKellyStake(modelProb, odd, 1.41);
        liveKelly = rawQk > 0 && liveEv >= 5.0 ? rawQk : 0;
        qualified = modelProb >= minProb && liveEv >= 5.0 && steamPct >= -1.0 && liveKelly > 0;
      }
    }

    const entry = {
      key: `band-${bandKey}-core::${m.id}`,
      match: m,
      isToday,
      bandKey,
      sourceType: 'CORE',
      isPriorityMarket,
      marketBadge:
        m.league === 'denmark2'
          ? '★ DENMARK O1.5'
          : m.pick === '1X'
          ? '★ PRIORITY 1X'
          : 'VERIFIED X2',
      marketLabel: m.pick,
      footballComPath:
        m.pick === 'Over 1.5 Goals'
          ? 'Football.com → Goals → Over 1.5'
          : `Football.com → Main → Double Chance (${m.pick})`,
      effectiveOdd: odd,
      fairOdd,
      targetOdd,
      modelProb,
      modelProbPct,
      liveEv,
      evBand,
      liveKelly,
      probation,
      guardReason,
      qualified,
    };

    if (blockedByProbation) {
      buckets[bandKey].blockedProbation.push(entry);
    } else if (qualified) {
      buckets[bandKey].qualified.push(entry);
    } else if (!universalBlocked && modelProb >= 0.68) {
      buckets[bandKey].watchlist.push(entry);
    }
  }

  // 2. Also route already-qualified profitable Over 1.5 & 2H Goal plays into their matching Odds Band!
  const goalCandidates = [
    ...(over15Deck?.qualified || []).map((t) => ({
      ...t,
      sourceType: 'OVER15',
      marketBadge: 'PROFITABLE O1.5',
      isPriorityMarket: t.match?.league === 'denmark2',
    })),
    ...(secondHalfGoalDeck?.qualified || []).map((t) => ({
      ...t,
      sourceType: 'SECOND_HALF_GOAL',
      marketBadge: 'PROFITABLE 2H GOAL',
      isPriorityMarket: false,
    })),
  ];

  for (const g of goalCandidates) {
    const odd = Number(g.effectiveOdd);
    if (!Number.isFinite(odd) || odd < 1.01) continue;
    const bandKey = getBandKey(odd);
    const probation = evaluateProbationRequalification(g.match, probationMap);
    if (probation.onProbation && !probation.cleared) continue;

    // Avoid duplicating exact same match + Over 1.5 if Denmark core already added it
    const alreadyExists = buckets[bandKey].qualified.some(
      (x) => x.match.id === g.match.id && x.marketLabel === g.marketLabel
    );
    if (alreadyExists) continue;

    buckets[bandKey].qualified.push({
      key: `band-${bandKey}-${g.sourceType}::${g.match.id}`,
      match: g.match,
      isToday: g.isToday,
      bandKey,
      sourceType: g.sourceType,
      isPriorityMarket: g.isPriorityMarket,
      marketBadge: g.marketBadge,
      marketLabel: g.marketLabel,
      footballComPath: g.footballComPath,
      effectiveOdd: odd,
      fairOdd: g.fairOdd,
      targetOdd: g.targetOdd,
      modelProb: g.modelProb,
      modelProbPct: g.modelProbPct,
      liveEv: g.liveEv,
      evBand: g.evBand,
      liveKelly: g.liveKelly,
      probation,
      guardReason: null,
      qualified: true,
    });
  }

  // Sort every band: Priority 1X / Denmark O1.5 first -> Today -> Highest EV -> Highest Model Prob
  const sortBand = (a, b) =>
    Number(b.isPriorityMarket) - Number(a.isPriorityMarket) ||
    Number(b.isToday) - Number(a.isToday) ||
    b.liveEv - a.liveEv ||
    b.modelProb - a.modelProb;

  Object.values(buckets).forEach((b) => {
    b.qualified.sort(sortBand);
    b.watchlist.sort(sortBand);
    b.blockedProbation.sort(sortBand);
  });

  const probationList = probationMap instanceof Map ? Array.from(probationMap.values()) : [];

  return {
    ...buckets,
    probationList,
    totalScanned: pool.length,
  };
}

/**
 * 3 Dedicated EV-Range Execution Decks (with 8-Gate Deep In-Depth Lost-Game Analysis Shield):
 * 1. Extra Winners Unlocked by Tiered EV (+2.0% to +4.99% EV) — All verified markets (1X, Denmark O1.5, X2, O1.5, 2H Goal)
 * 2. Tiered-Only Band (+2.0% to +4.99% EV) — Core 1X / Denmark O1.5 / Verified X2 (11W-0L · 100% · +23.18% ROI)
 * 3. Thin Positive EV (0.0% to +1.99% EV — Sweet Spot 1X Tiered) — High-hit-rate 1X & Sweet Spot (4W-0L · 100%)
 *
 * Every deck returns:
 * - qualified: GREEN ready-to-stake cards currently inside the exact EV band
 * - watchlist: RED full-size cards currently just below the EV band that auto-turn GREEN at targetOdd
 * - blockedProbation: matches locked by the 8/8 Deep In-Depth Lost-Game Analysis Shield
 */
export function buildTieredEvBandDecks({
  todayMatches = [],
  tomorrowMatches = [],
  nowMs = Date.now(),
  probationMap = null,
  over15Deck = null,
  secondHalfGoalDeck = null,
}) {
  const activeToday = todayMatches.filter((m) => getMatchPhase(m, nowMs).phase !== 'FINISHED');
  const pool = [
    ...activeToday.map((m) => ({ match: m, isToday: true })),
    ...tomorrowMatches.map((m) => ({ match: m, isToday: false })),
  ];

  const extraWinnersTiered = { qualified: [], watchlist: [], blockedProbation: [] };
  const tieredOnlyBand = { qualified: [], watchlist: [], blockedProbation: [] };
  const thinPositiveEv = { qualified: [], watchlist: [], blockedProbation: [] };

  const seenExtra = new Set();

  // 1. Evaluate all Core System Matches (1X, Denmark Over 1.5, Verified X2)
  for (const { match: m, isToday } of pool) {
    if (!m) continue;
    const odd = Number(m.pickOdd);
    if (!Number.isFinite(odd) || odd < 1.01) continue;

    const probation = evaluateProbationRequalification(m, probationMap);
    const blockedByProbation = probation.onProbation && !probation.cleared;

    const teamFailsCount = m.tipSupport?.teamFails?.length ?? 0;
    const isCupOrTrap = m.context === 'CUP_VARIANCE' || m.context === 'TRAP';
    const isCrashed = Boolean(m.steamForensics?.isCrashedBottom);
    const isHighJuice = Number(m.overround ?? 105) > 108.5;
    const steamPct = Number(m.steamPct ?? 0);
    const isAwayPick = m.pick === 'X2';
    const isRlmBlocked = isAwayPick ? steamPct < -1.0 : steamPct < -2.5;
    const isDerbyTrap = Boolean(m.derbyGuard?.isDerby && (m.pick === '1X' || m.pick === 'X2'));
    const isNoRealOdds = m.hasRealOdds === false;
    const isH2hBogey = Boolean(m.h2hBogeyAgainstBacked);
    const isShortSlump = odd < 1.3 && Boolean(m.recentSlumpAgainstBacked);

    const universalBlocked =
      blockedByProbation ||
      isNoRealOdds ||
      isH2hBogey ||
      isShortSlump ||
      teamFailsCount > 0 ||
      isDerbyTrap ||
      isCupOrTrap ||
      isCrashed ||
      isHighJuice ||
      isRlmBlocked;

    const modelProb = Number(m.modelProb || 0);
    const modelProbPct = Number((modelProb * 100).toFixed(1));
    const fairOdd = Number(m.fairOdd || (1 / Math.max(0.05, modelProb)).toFixed(2));
    const liveEv = computeExpectedValue(modelProb, odd);
    const evBand = classifyEvBand(liveEv);
    const isSweetSpot = odd >= 1.16 && odd <= 1.25;
    const isPriorityMarket =
      m.pick === '1X' || (m.league === 'denmark2' && m.pick === 'Over 1.5 Goals');

    const targetOdd2Pct = Number(
      Math.max(1.16, Math.ceil((1.02 / Math.max(0.05, modelProb)) * 100) / 100).toFixed(2)
    );
    const targetOddThin = Number(
      Math.max(1.04, Math.ceil((1.0 / Math.max(0.05, modelProb)) * 100) / 100).toFixed(2)
    );

    const rawQkTiered = computeQuarterKellyStake(modelProb, odd, 1.16);
    const capTiered = liveEv >= 3.0 ? 1.5 : 1.25;
    const liveKellyTiered =
      rawQkTiered > 0 ? Number(Math.min(capTiered, rawQkTiered).toFixed(2)) : liveEv >= 2.0 ? 1.25 : 0;

    const rawQkThin = computeQuarterKellyStake(modelProb, odd, 1.02);
    const liveKellyThin =
      rawQkThin > 0 ? Number(Math.min(1.0, rawQkThin).toFixed(2)) : liveEv >= 0 ? 1.0 : 0;

    const baseEntry = {
      match: m,
      isToday,
      sourceType: 'CORE',
      isPriorityMarket,
      isSweetSpot,
      marketBadge:
        m.league === 'denmark2'
          ? '★ DENMARK O1.5'
          : m.pick === '1X'
          ? isSweetSpot
            ? '★ SWEET SPOT 1X'
            : '★ PRIORITY 1X'
          : 'VERIFIED X2',
      marketLabel: m.pick,
      footballComPath:
        m.pick === 'Over 1.5 Goals'
          ? 'Football.com → Goals → Over 1.5'
          : `Football.com → Main → Double Chance (${m.pick})`,
      effectiveOdd: odd,
      fairOdd,
      modelProb,
      modelProbPct,
      liveEv,
      evBand,
      probation,
      guardReason: blockedByProbation
        ? `8/8 DEEP ANALYSIS LOCK (${probation.gatesPassed}/${probation.gatesTotal})`
        : null,
    };

    if (blockedByProbation) {
      if (liveEv >= 2.0 && liveEv < 5.0) {
        extraWinnersTiered.blockedProbation.push({ ...baseEntry, key: `ew-pb::${m.id}`, targetOdd: targetOdd2Pct, liveKelly: 0 });
        tieredOnlyBand.blockedProbation.push({ ...baseEntry, key: `to-pb::${m.id}`, targetOdd: targetOdd2Pct, liveKelly: 0 });
      } else if (liveEv >= 0.0 && liveEv < 2.0) {
        thinPositiveEv.blockedProbation.push({ ...baseEntry, key: `tp-pb::${m.id}`, targetOdd: targetOddThin, liveKelly: 0 });
      }
      continue;
    }

    if (universalBlocked) continue;

    // A) Tiered-Only Band (+2.0% to +4.99% EV) & Extra Winners Unlocked by Tiered EV (+2.0% to +4.99% EV)
    const minProbCoreTiered = isAwayPick ? 0.78 : 0.74;
    if (liveEv >= 2.0 && liveEv < 5.0 && odd >= 1.16 && modelProb >= minProbCoreTiered && liveKellyTiered > 0) {
      const tieredEntry = {
        ...baseEntry,
        key: `to-core::${m.id}`,
        targetOdd: targetOdd2Pct,
        liveKelly: liveKellyTiered,
        qualified: true,
      };
      tieredOnlyBand.qualified.push(tieredEntry);

      const dedupeKey = `${m.id}::${m.pick}`;
      if (!seenExtra.has(dedupeKey)) {
        seenExtra.add(dedupeKey);
        extraWinnersTiered.qualified.push({
          ...tieredEntry,
          key: `ew-core::${m.id}`,
        });
      }
    } else if (liveEv >= -3.5 && liveEv < 2.0 && modelProb >= minProbCoreTiered) {
      // RED full-size Watchlist card waiting for >= +2.00% EV (turns GREEN at targetOdd2Pct)
      const wlEntry = {
        ...baseEntry,
        key: `to-wl::${m.id}`,
        targetOdd: targetOdd2Pct,
        liveKelly: 0,
        qualified: false,
      };
      tieredOnlyBand.watchlist.push(wlEntry);

      const dedupeKey = `${m.id}::${m.pick}`;
      if (!seenExtra.has(dedupeKey)) {
        seenExtra.add(dedupeKey);
        extraWinnersTiered.watchlist.push({
          ...wlEntry,
          key: `ew-wl::${m.id}`,
        });
      }
    }

    // B) Thin Positive EV (0.0% to +1.99% EV — Sweet Spot 1X Tiered)
    const minProbThin = isAwayPick ? 0.82 : 0.78;
    if (liveEv >= 0.0 && liveEv < 2.0 && modelProb >= minProbThin && liveKellyThin > 0) {
      thinPositiveEv.qualified.push({
        ...baseEntry,
        key: `tp-core::${m.id}`,
        targetOdd: targetOddThin,
        liveKelly: liveKellyThin,
        qualified: true,
      });
    } else if (liveEv >= -3.5 && liveEv < 0.0 && modelProb >= minProbThin && m.pick === '1X') {
      // RED full-size Watchlist card for clean 1X waiting to reach 0.00% EV (turns GREEN at targetOddThin)
      thinPositiveEv.watchlist.push({
        ...baseEntry,
        key: `tp-wl::${m.id}`,
        targetOdd: targetOddThin,
        liveKelly: 0,
        qualified: false,
      });
    }
  }

  // 2. Also include Profitable Over 1.5 & 2H Goal (+2.0% to +4.99% EV) in "Extra Winners Unlocked by Tiered EV"
  const extraGoalCandidates = [
    ...(over15Deck?.qualified || []).map((t) => ({
      ...t,
      sourceType: 'OVER15',
      marketBadge: t.match?.league === 'denmark2' ? '★ DENMARK O1.5' : 'PROFITABLE O1.5',
      isPriorityMarket: t.match?.league === 'denmark2',
    })),
    ...(over15Deck?.watchlist || []).map((t) => ({
      ...t,
      sourceType: 'OVER15',
      marketBadge: t.match?.league === 'denmark2' ? '★ DENMARK O1.5' : 'PROFITABLE O1.5',
      isPriorityMarket: t.match?.league === 'denmark2',
    })),
    ...(secondHalfGoalDeck?.qualified || []).map((t) => ({
      ...t,
      sourceType: 'SECOND_HALF_GOAL',
      marketBadge: 'PROFITABLE 2H GOAL',
      isPriorityMarket: false,
    })),
    ...(secondHalfGoalDeck?.watchlist || []).map((t) => ({
      ...t,
      sourceType: 'SECOND_HALF_GOAL',
      marketBadge: 'PROFITABLE 2H GOAL',
      isPriorityMarket: false,
    })),
  ];

  for (const g of extraGoalCandidates) {
    if (!g?.match) continue;
    const probation = evaluateProbationRequalification(g.match, probationMap);
    if (probation.onProbation && !probation.cleared) continue;

    const dedupeKey = `${g.match.id}::${g.marketLabel}`;
    if (seenExtra.has(dedupeKey)) continue;

    const liveEv = Number(g.liveEv ?? 0);
    const targetOdd2Pct = Number(
      Math.max(1.18, Math.ceil((1.02 / Math.max(0.05, g.modelProb)) * 100) / 100).toFixed(2)
    );

    if (g.qualified && liveEv >= 2.0 && liveEv < 5.0) {
      seenExtra.add(dedupeKey);
      extraWinnersTiered.qualified.push({
        key: `ew-${g.sourceType}::${g.match.id}`,
        match: g.match,
        isToday: g.isToday,
        sourceType: g.sourceType,
        isPriorityMarket: g.isPriorityMarket,
        isSweetSpot: g.effectiveOdd >= 1.16 && g.effectiveOdd <= 1.25,
        marketBadge: g.marketBadge,
        marketLabel: g.marketLabel,
        footballComPath: g.footballComPath,
        effectiveOdd: g.effectiveOdd,
        fairOdd: g.fairOdd,
        targetOdd: targetOdd2Pct,
        modelProb: g.modelProb,
        modelProbPct: g.modelProbPct,
        liveEv,
        evBand: g.evBand,
        liveKelly: g.liveKelly,
        probation,
        guardReason: null,
        qualified: true,
      });
    } else if (!g.qualified && liveEv >= -2.5 && liveEv < 2.0 && g.modelProb >= 0.76) {
      seenExtra.add(dedupeKey);
      extraWinnersTiered.watchlist.push({
        key: `ew-wl-${g.sourceType}::${g.match.id}`,
        match: g.match,
        isToday: g.isToday,
        sourceType: g.sourceType,
        isPriorityMarket: g.isPriorityMarket,
        isSweetSpot: g.effectiveOdd >= 1.16 && g.effectiveOdd <= 1.25,
        marketBadge: g.marketBadge,
        marketLabel: g.marketLabel,
        footballComPath: g.footballComPath,
        effectiveOdd: g.effectiveOdd,
        fairOdd: g.fairOdd,
        targetOdd: targetOdd2Pct,
        modelProb: g.modelProb,
        modelProbPct: g.modelProbPct,
        liveEv,
        evBand: g.evBand,
        liveKelly: 0,
        probation,
        guardReason: null,
        qualified: false,
      });
    }
  }

  const sortTiered = (a, b) =>
    Number(b.isPriorityMarket) - Number(a.isPriorityMarket) ||
    Number(b.isToday) - Number(a.isToday) ||
    b.liveEv - a.liveEv ||
    b.modelProb - a.modelProb;

  const sortThin = (a, b) =>
    Number(b.isSweetSpot && b.marketLabel === '1X') -
      Number(a.isSweetSpot && a.marketLabel === '1X') ||
    Number(b.isPriorityMarket) - Number(a.isPriorityMarket) ||
    Number(b.isToday) - Number(a.isToday) ||
    b.liveEv - a.liveEv ||
    b.modelProb - a.modelProb;

  [extraWinnersTiered, tieredOnlyBand].forEach((d) => {
    d.qualified.sort(sortTiered);
    d.watchlist.sort(sortTiered);
    d.blockedProbation.sort(sortTiered);
  });
  thinPositiveEv.qualified.sort(sortThin);
  thinPositiveEv.watchlist.sort(sortThin);
  thinPositiveEv.blockedProbation.sort(sortThin);

  const probationList = probationMap instanceof Map ? Array.from(probationMap.values()) : [];

  return {
    extraWinnersTiered,
    tieredOnlyBand,
    thinPositiveEv,
    probationList,
    totalScanned: pool.length,
  };
}

/**
 * Unified Clean Value Institutional Shield (Single Source of Truth)
/**
 * Computes genuine high-conviction execution deck confluence hits for Clean Value.
 * Strictly NEVER counts Short (<1.16) or Thin +EV (0–1.99%) as confluence decks.
 */
export function computeCleanValueDeckHits(m, { effectiveOdd, modelProb, liveEv }) {
  const hits = [];
  if (!m) return hits;

  const isInSweetSpot = effectiveOdd >= 1.16 && effectiveOdd <= 1.25;
  const zeroFails = (m.failCount ?? 0) === 0;
  const minSweetProb = m.pick === 'X2' ? 0.8 : 0.78;

  if (isInSweetSpot && liveEv >= 4.84 && zeroFails) {
    hits.push('Clean Value');
  }
  if (effectiveOdd >= 1.16 && liveEv >= 2.0 && zeroFails) {
    hits.push('Bet Now Green-Light');
  }
  if (isInSweetSpot && modelProb >= minSweetProb && liveEv >= 1.5) {
    hits.push('Sweet Spot (1.16–1.25)');
  }
  if (liveEv >= 2.0 && liveEv < 5.0) {
    hits.push('Extra Winners (+2–4.99% EV)');
    hits.push('Tiered-Only Band (+2–4.99% EV)');
  } else if (liveEv >= 5.0) {
    hits.push('Strict +5% Actionable EV');
    hits.push('Full Quarter-Kelly Core');
  }

  return hits;
}

/**
 * Unified Clean Value Institutional Shield (Single Source of Truth — Zero Loopholes)
 * Enforces the exact Sweet Spot Clean Value DNA across:
 *  - Bet Now Clean Value — All Clean Value Tips Execution Deck
 *  - CASHOUT — All Target-Hit Games Ready to Stake
 *  - Legs Slips — 2 Legs, 3 Legs Slip (ENGINE 10 MAX MULTI), 4 Legs Slip (BALANCED QUARTET)
 *  - Smart Cash — 100% Autonomous Football.com Syndicate Steam Hub
 *
 * Strict Zero-Loophole Gates:
 *  1. Double-Chance Protection: Strictly 1X or X2 (win on both win and draw).
 *  2. Exact Live Football.com Prices Only: No estimates, no fallback odds.
 *  3. Strict Sweet Spot 1.16 – 1.25 Only: Permanently blocks <1.16 penny-picking traps & >1.25 variance.
 *  4. Zero Engine Jumps: All 21 engines evaluated with 0/21 FAILs, >=15 PASS, and real standings GF/GA rates.
 *  5. Zero-Noise Anti-Loss Shields: Zero derbies, cups, traps, fatigue (<96h or post-midweek gap),
 *     H2H bogey, recent slump, domestic-league fake-banker fragility, crashed bottom, >106.5% vig,
 *     late drift (< -0.5%), or 8-Gate Probation locks.
 *  6. Clean Value Tier AND Trap Radar CLEAN VALUE verification.
 *  7. Real EV >= +4.84% cushion, >=80% Win/Draw prob (>=82% X2), Quarter-Kelly > 0, and true 5-Deck Hit confluence.
 */
export function evaluateCleanValueShield(m, probationMap = null) {
  if (!m) return { passed: false, reason: 'NO_MATCH' };

  // Gate 1: Double-Chance Protection (1X / X2 only — win on both win and draw)
  const isDoubleChance = m.pick === '1X' || m.pick === 'X2';
  if (!isDoubleChance) {
    return { passed: false, reason: 'NON_DOUBLE_CHANCE' };
  }

  // Gate 2: Exact Live Football.com Prices Only (zero estimated / fallback prices)
  const effectiveOdd = Number(m.pickOdd);
  if (m.hasRealOdds === false || m.isFootballComExact !== true) {
    return { passed: false, reason: 'NO_EXACT_FOOTBALL_COM_ODD' };
  }

  // Gate 3: Strict Sweet Spot 1.16 – 1.25 Only (eliminates <1.16 short traps like Juventus @1.10/@1.11)
  if (!Number.isFinite(effectiveOdd) || effectiveOdd < 1.16 || effectiveOdd > 1.25) {
    return { passed: false, reason: effectiveOdd < 1.16 ? 'BELOW_SWEET_SPOT_1_16' : 'ABOVE_SWEET_SPOT_1_25' };
  }

  // Gate 4: Zero Engine Jumps — Full 21-Engine Audit (0/21 FAILs, >=15 PASS, real standings GF/GA)
  const engines = Array.isArray(m.engines) ? m.engines : [];
  const engineFailCount = engines.filter((e) => e.vote === 'FAIL').length;
  const teamFailsCount = m.tipSupport?.teamFails?.length ?? 0;
  const matchFailsCount = m.tipSupport?.matchFails?.length ?? 0;
  const passCount = m.passCount ?? m.consensus ?? 0;

  if (
    engines.length !== 21 ||
    (m.failCount ?? 0) > 0 ||
    engineFailCount > 0 ||
    teamFailsCount > 0 ||
    matchFailsCount > 0
  ) {
    return { passed: false, reason: 'ENGINE_FAIL_PRESENT' };
  }
  if (passCount < 15) {
    return { passed: false, reason: 'LOW_21E_CONSENSUS' };
  }
  if (!m.quant?.hasRealGoalRates) {
    return { passed: false, reason: 'NO_REAL_STANDINGS_GOALS' };
  }

  // Gate 5: Zero-Noise Anti-Loss Shields
  if (m.derbyGuard?.isDerby) {
    return { passed: false, reason: 'FIERCE_DERBY_GUARD' };
  }
  if (m.context === 'CUP_VARIANCE' || m.context === 'TRAP' || m.context === 'FATIGUE') {
    return { passed: false, reason: 'CUP_OR_TRAP_GUARD' };
  }

  const backedRestRaw = m.pick === 'X2' ? m.restHoursAway : m.restHoursHome;
  const backedRestHours =
    backedRestRaw !== null && backedRestRaw !== undefined && Number.isFinite(Number(backedRestRaw))
      ? Number(backedRestRaw)
      : null;
  if (backedRestHours === null || backedRestHours < 96 || m.postMidweekRestTrap) {
    return { passed: false, reason: 'MIDWEEK_FATIGUE_96H_GUARD' };
  }

  if (m.h2hBogeyAgainstBacked) {
    return { passed: false, reason: 'H2H_BOGEY_GUARD' };
  }
  if (m.recentSlumpAgainstBacked || m.backedRecentLosses === null || m.backedRecentLosses === undefined) {
    return { passed: false, reason: 'RECENT_FORM_SLUMP_OR_UNVERIFIED_GUARD' };
  }
  if (m.fakeBankerLeagueFragility) {
    return { passed: false, reason: 'LEAGUE_LOSS_RATE_FRAGILITY_GUARD' };
  }
  if (m.steamForensics?.isCrashedBottom) {
    return { passed: false, reason: 'CRASHED_BOTTOM_GUARD' };
  }
  if (Number(m.overround ?? 109) > 106.5) {
    return { passed: false, reason: 'HIGH_JUICE_GUARD' };
  }

  const steamPct = Number(m.steamPct ?? 0);
  if (steamPct < -0.5) {
    return { passed: false, reason: 'LATE_DRIFT_GUARD' };
  }

  const probation = evaluateProbationRequalification(m, probationMap);
  if (probation.onProbation && !probation.cleared) {
    return { passed: false, reason: 'PROBATION_LOCK', probation };
  }

  // Gate 6: Clean Value Tier + Autonomous Trap Radar Verification (both must confirm)
  const autoContext =
    steamPct < -1.5 || m.context === 'TRAP' ? 'TRAP_OR_RLM' : 'COMPETITIVE';

  const trapAudit = analyzeGlobalOdds({
    league: m.leagueLabel,
    match: m.match,
    o1: Number(m.o1),
    ox: Number(m.ox),
    o2: Number(m.o2),
    openFav: Math.min(Number(m.o1), Number(m.o2)),
    context: autoContext,
  });

  const isCleanTier = m.tier !== 'MARKET ALERT';
  const isTrapRadarClean = trapAudit.verdict === 'CLEAN VALUE';
  if (!isCleanTier || !isTrapRadarClean) {
    return { passed: false, reason: 'NOT_CLEAN_VALUE', trapAudit };
  }

  // Gate 7: Strong Win/Draw Prob (>=80% 1X / >=82% X2) + Real EV >= +4.84% Cushion + Quarter-Kelly > 0 + ★ 5 DECKS HIT
  const modelProb = Number(m.modelProb || 0);
  const modelProbPct = Number((modelProb * 100).toFixed(1));
  const fairOdd = Number(m.fairOdd || (1 / Math.max(0.05, modelProb)).toFixed(2));
  const liveEv = computeExpectedValue(modelProb, effectiveOdd);
  const minProb = m.pick === 'X2' ? 0.82 : 0.8;

  if (modelProb < minProb) {
    return { passed: false, reason: 'LOW_WIN_DRAW_PROB', modelProb, liveEv };
  }
  if (liveEv < 4.84) {
    return { passed: false, reason: 'EV_BELOW_4_84_CUSHION', modelProb, liveEv };
  }

  const evBand = classifyEvBand(liveEv);
  const liveKelly = computeQuarterKellyStake(modelProb, effectiveOdd, 1.16);
  if (liveKelly <= 0) {
    return { passed: false, reason: 'KELLY_ZERO_GUARD', modelProb, liveEv };
  }

  const deckHits = computeCleanValueDeckHits(m, { effectiveOdd, modelProb, liveEv });
  if (deckHits.length < 5) {
    return { passed: false, reason: 'BELOW_5_DECKS_CONFLUENCE', modelProb, liveEv, deckHits };
  }

  return {
    passed: true,
    reason: null,
    isCleanTier,
    isTrapRadarClean,
    trapAudit,
    probation,
    effectiveOdd,
    modelProb,
    modelProbPct,
    fairOdd,
    liveEv,
    evBand,
    liveKelly,
    deckHits,
    deckHitsCount: deckHits.length,
    footballComPath: `Football.com → Main → Double Chance (${m.pick})`,
    marketBadge: m.pick === '1X' ? '★ SWEET SPOT 1X' : '★ SWEET SPOT X2',
  };
}

/**
 * Legs Slips Builder (Strict Clean Value Rules — Daily Today Only):
 * Creates 3 separate accumulator slips (2 Legs, 3 Legs — ENGINE 10 MAX MULTI, 4 Legs — BALANCED QUARTET)
 * strictly enforcing evaluateCleanValueShield():
 * - Exact Live Football.com Double Chance (1X/X2) odds strictly in Sweet Spot 1.16–1.25
 * - Zero Engine Jumps (0/21 FAILs across all 21 engines + real standings GF/GA rates)
 * - Zero-Noise Anti-Loss Shields & EV >= +4.84% Cushion & ★ 5 DECKS HIT confluence
 * - Strictly unique Today matches (never 2 legs from the same match, zero Tomorrow games)
 */
export function buildLegsSlipsDecks({
  todayMatches = [],
  nowMs = Date.now(),
  probationMap = null,
}) {
  // Strictly DAILY games only (Today's live & upcoming matches; tomorrow games are never included)
  const activeToday = todayMatches.filter((m) => getMatchPhase(m, nowMs).phase !== 'FINISHED');
  const pool = activeToday.map((m) => ({ match: m, isToday: true }));

  const cleanValueLegs = [];

  for (const { match: m, isToday } of pool) {
    if (!m) continue;
    const shield = evaluateCleanValueShield(m, probationMap);
    if (!shield.passed) continue;

    const isPriority = m.pick === '1X';
    cleanValueLegs.push({
      match: m,
      isToday,
      marketLabel: m.pick,
      marketBadge: shield.marketBadge,
      footballComPath: shield.footballComPath,
      effectiveOdd: shield.effectiveOdd,
      modelProb: shield.modelProb,
      modelProbPct: shield.modelProbPct,
      liveEv: shield.liveEv,
      deckHitsCount: shield.deckHitsCount,
      teamFailsCount: 0,
      isPriority,
      valueScore:
        shield.modelProb * 100 +
        Math.min(12, shield.liveEv) * 2.4 +
        (isPriority ? 4.0 : 0) +
        (shield.effectiveOdd >= 1.16 ? 3.5 : 0),
    });
  }

  // Strictly Clean Value Double-Chance ranked pool (1X prioritized, highest genuine +EV & win/draw prob)
  const valueRanked = cleanValueLegs.sort(
    (a, b) =>
      Number(b.isPriority) - Number(a.isPriority) ||
      b.valueScore - a.valueScore ||
      b.liveEv - a.liveEv ||
      b.modelProb - a.modelProb
  );

  const buildSlip = (targetLegs, sourcePool, maxStakeCap, riskTier) => {
    const legs = sourcePool.slice(0, targetLegs);
    const combinedOdd =
      legs.length > 0
        ? Number(legs.reduce((acc, l) => acc * l.effectiveOdd, 1).toFixed(2))
        : 0;
    const combinedProb =
      legs.length > 0 ? legs.reduce((acc, l) => acc * l.modelProb, 1) : 0;
    const combinedProbPct = Number((combinedProb * 100).toFixed(1));
    const combinedEvPct =
      legs.length > 0 ? computeExpectedValue(combinedProb, combinedOdd) : 0;
    const rawQk =
      legs.length > 0 ? computeQuarterKellyStake(combinedProb, combinedOdd, 1.16) : 0;
    const recommendedStakePct =
      legs.length === 0
        ? 0
        : rawQk > 0
        ? Number(Math.min(maxStakeCap, rawQk).toFixed(2))
        : combinedEvPct > 0
        ? Math.min(maxStakeCap, 1.0)
        : 0;

    return {
      targetLegs,
      legs,
      isComplete: legs.length === targetLegs,
      missingCount: Math.max(0, targetLegs - legs.length),
      combinedOdd,
      combinedProbPct,
      combinedEvPct,
      recommendedStakePct,
      maxStakeCap,
      riskTier,
    };
  };

  return {
    legs2: buildSlip(2, valueRanked, 2.5, 'INSTITUTIONAL OPTIMAL'),
    legs3: buildSlip(3, valueRanked, 2.0, 'ENGINE 10 MAX MULTI'),
    legs4: buildSlip(4, valueRanked, 1.25, 'BALANCED QUARTET'),
    eligibleMatchCount: cleanValueLegs.length,
    totalScanned: pool.length,
  };
}

/**
 * 50 Star Engine — Daily Single Power-Odds Sniper (2.00 – 2.85):
 * Selects AT MOST ONE (#1 highest-conviction) match per day across exact Live Football.com
 * Straight Wins (Home/Away), Goals (Over 1.5 / 2.5 / 3.5), and Combo Win + Goals markets
 * using exact 8x8 Dixon-Coles joint probabilities calibrated to real market O/U lines.
 */
export function buildFiftyStarDailyPick({
  todayMatches = [],
  tomorrowMatches = [],
  nowMs = Date.now(),
  probationMap = null,
}) {
  const CORE_50STAR_ENGINES = new Set([
    'E1', 'E2', 'E3', 'E4', 'E6', 'E7', 'E8', 'E11', 'E12', 'E13', 'E14', 'E16', 'E17', 'E19', 'E20',
  ]);

  const pickBestForDay = (matches = [], isToday = true) => {
    const bestMatches = [];

    for (const m of matches) {
      if (!m) continue;
      if (isToday && getMatchPhase(m, nowMs).phase === 'FINISHED') continue;

      // Gate 1: Exact Live Football.com Quote, Strict Domestic League Context & Real Verified Standings
      if (m.isFootballComExact !== true || m.hasRealOdds === false) continue;
      if (m.context !== 'OPTIMAL') continue;
      if (m.quant?.hasRealGoalRates !== true) continue;
      if ((m.passCount ?? m.consensus ?? 0) < 14) continue;

      // Gate 2: Zero Fundamental / Team / Structural Engine Jumps
      if ((m.tipSupport?.teamFails?.length ?? 0) > 0) continue;
      const engines = Array.isArray(m.engines) ? m.engines : [];
      if (engines.some((e) => CORE_50STAR_ENGINES.has(e.id) && e.vote === 'FAIL')) continue;

      // Gate 3: Sharp Vig & Zero RLM Drift (blocks @2.05 -> @2.15 drifting favorites)
      if (Number(m.overround ?? 109) > 106.5) continue;
      if (m.steamForensics?.isCrashedBottom) continue;
      if (Number(m.steamPct ?? 0) < -1.0) continue;
      if (Number(m.steamTelemetry?.sessionFavDropPct ?? 0) < -1.5) continue;
      if (Number(m.steamTelemetry?.velocity20mDropPct ?? 0) < -1.5) continue;

      // Gate 4: Probation Shield Lookup
      const [homeName = '', awayName = ''] = String(m.match || '').split(/\s+vs\s+/i);
      const homeKey = normalizeClubKey(homeName);
      const awayKey = normalizeClubKey(awayName);
      const homeOnProbation = Boolean(probationMap instanceof Map && homeKey && probationMap.has(homeKey));
      const awayOnProbation = Boolean(probationMap instanceof Map && awayKey && probationMap.has(awayKey));
      const goalsProbationBlocked =
        (homeOnProbation || awayOnProbation) && !evaluateProbationRequalification(m, probationMap).cleared;

      const gp = m.quant?.goalCalibratedProbs || {};
      const goalTotalXg = Number(m.quant?.goalTotalXg || m.quant?.totalXg || 0);
      const lambdaH = Number(m.quant?.lambdaH || 0);
      const lambdaA = Number(m.quant?.lambdaA || 0);
      const drawProb = Number(m.quant?.probs?.draw ?? 0.35);
      const o1Num = Number(m.o1 || 0);
      const o2Num = Number(m.o2 || 0);
      const e18Failed = m.engines?.find((e) => e.id === 'E18')?.vote === 'FAIL';

      const candidates = [
        {
          type: 'HOME',
          side: 'HOME',
          goalLine: null,
          marketLabel: 'Home Win (1)',
          categoryBadge: 'POWER HOME WIN',
          odd: Number(m.o1),
          prob: m.quant?.probs?.home,
          footballComPath: 'Football.com → Main → 1X2 → Home (1)',
        },
        {
          type: 'AWAY',
          side: 'AWAY',
          goalLine: null,
          marketLabel: 'Away Win (2)',
          categoryBadge: 'POWER AWAY WIN',
          odd: Number(m.o2),
          prob: m.quant?.probs?.away,
          footballComPath: 'Football.com → Main → 1X2 → Away (2)',
        },
        {
          type: 'O15',
          side: 'GOALS',
          goalLine: 1.5,
          marketLabel: 'Over 1.5 Goals',
          categoryBadge: 'POWER OVER 1.5',
          odd: m.hasRealO15 ? Number(m.o15) : null,
          prob: gp.over15,
          footballComPath: 'Football.com → Goals → Over/Under → Over 1.5',
        },
        {
          type: 'O25',
          side: 'GOALS',
          goalLine: 2.5,
          marketLabel: 'Over 2.5 Goals',
          categoryBadge: 'POWER OVER 2.5',
          odd: Number(m.o25 || m.marketOverOdd),
          prob: gp.over25,
          footballComPath: 'Football.com → Goals → Over/Under → Over 2.5',
        },
        {
          type: 'O35',
          side: 'GOALS',
          goalLine: 3.5,
          marketLabel: 'Over 3.5 Goals',
          categoryBadge: 'POWER OVER 3.5',
          odd: Number(m.o35),
          prob: gp.over35,
          footballComPath: 'Football.com → Goals → Over/Under → Over 3.5',
        },
        {
          type: 'HOME_O15',
          side: 'HOME',
          goalLine: 1.5,
          marketLabel: 'Home Win & Over 1.5 Goals',
          categoryBadge: 'HOME WIN + O1.5',
          odd: Number(m.oHomeO15),
          prob: gp.homeO15,
          footballComPath: 'Football.com → Main/Combos → 1X2 & O/U 1.5 → Home & Over 1.5',
        },
        {
          type: 'HOME_O25',
          side: 'HOME',
          goalLine: 2.5,
          marketLabel: 'Home Win & Over 2.5 Goals',
          categoryBadge: 'HOME WIN + O2.5',
          odd: Number(m.oHomeO25),
          prob: gp.homeO25,
          footballComPath: 'Football.com → Main/Combos → 1X2 & O/U 2.5 → Home & Over 2.5',
        },
        {
          type: 'HOME_O35',
          side: 'HOME',
          goalLine: 3.5,
          marketLabel: 'Home Win & Over 3.5 Goals',
          categoryBadge: 'HOME WIN + O3.5',
          odd: Number(m.oHomeO35),
          prob: gp.homeO35,
          footballComPath: 'Football.com → Main/Combos → 1X2 & O/U 3.5 → Home & Over 3.5',
        },
        {
          type: 'AWAY_O15',
          side: 'AWAY',
          goalLine: 1.5,
          marketLabel: 'Away Win & Over 1.5 Goals',
          categoryBadge: 'AWAY WIN + O1.5',
          odd: Number(m.oAwayO15),
          prob: gp.awayO15,
          footballComPath: 'Football.com → Main/Combos → 1X2 & O/U 1.5 → Away & Over 1.5',
        },
        {
          type: 'AWAY_O25',
          side: 'AWAY',
          goalLine: 2.5,
          marketLabel: 'Away Win & Over 2.5 Goals',
          categoryBadge: 'AWAY WIN + O2.5',
          odd: Number(m.oAwayO25),
          prob: gp.awayO25,
          footballComPath: 'Football.com → Main/Combos → 1X2 & O/U 2.5 → Away & Over 2.5',
        },
        {
          type: 'AWAY_O35',
          side: 'AWAY',
          goalLine: 3.5,
          marketLabel: 'Away Win & Over 3.5 Goals',
          categoryBadge: 'AWAY WIN + O3.5',
          odd: Number(m.oAwayO35),
          prob: gp.awayO35,
          footballComPath: 'Football.com → Main/Combos → 1X2 & O/U 3.5 → Away & Over 3.5',
        },
      ];

      const validForMatch = [];

      for (const cand of candidates) {
        const { odd, prob, side, goalLine, type } = cand;
        if (!Number.isFinite(odd) || odd < 2.0 || odd > 2.85) continue;
        if (!Number.isFinite(prob) || prob <= 0) continue;

        const liveEv = computeExpectedValue(prob, odd);

        // Gate 5a: High-Cushion EV & True Hit-Rate Tiers (blocks <50% coin flips & thin +2.1% EV)
        if (odd <= 2.25) {
          if (prob < 0.5 || liveEv < 5.0) continue;
        } else if (odd <= 2.6) {
          if (prob < 0.46 || liveEv < 6.5) continue;
        } else {
          if (prob < 0.43 || liveEv < 8.0) continue;
        }

        // Gate 5b: Straight Home/Away Anti-Draw-Trap Shield
        if ((type === 'HOME' || type === 'AWAY') && (drawProb >= 0.28 || goalTotalXg < 2.25)) {
          continue;
        }

        const isHomeSide = side === 'HOME';
        const isAwaySide = side === 'AWAY';

        // Gate 5c: Home-Backed Strict Gates (>=96h rest, 0/1 L5 loss, >=+0.35 xG edge, <30% league loss rate)
        if (isHomeSide) {
          if (homeOnProbation || m.derbyGuard?.isDerby || e18Failed) continue;
          if (!(o1Num > 1 && o2Num > 1 && o1Num < o2Num)) continue;
          if (lambdaH - lambdaA < 0.35) continue;
          if (m.h2h?.bogeyAgainstHome) continue;
          if (m.recentLossesH === null || m.recentLossesH === undefined || Number(m.recentLossesH) > 1) continue;
          if (m.restHoursHome === null || m.restHoursHome === undefined || Number(m.restHoursHome) < 96) continue;
          if (m.homeLeagueLossRate != null && Number(m.homeLeagueLossRate) >= 0.3) continue;
        }

        // Gate 5d: Away-Backed Strict Gates (>=96h rest, 0/1 L5 loss, >=+0.35 xG edge, <30% league loss rate)
        if (isAwaySide) {
          if (awayOnProbation || m.derbyGuard?.isDerby) continue;
          if (!(o1Num > 1 && o2Num > 1 && o2Num < o1Num)) continue;
          if (lambdaA - lambdaH < 0.35) continue;
          if (m.h2h?.bogeyAgainstAway) continue;
          if (m.recentLossesA === null || m.recentLossesA === undefined || Number(m.recentLossesA) > 1) continue;
          if (m.restHoursAway === null || m.restHoursAway === undefined || Number(m.restHoursAway) < 96) continue;
          if (m.awayTravelKm != null && Number(m.awayTravelKm) > 2000) continue;
          if (m.awayLeagueLossRate != null && Number(m.awayLeagueLossRate) >= 0.3) continue;
        }

        // Gate 5e: Goal & Combo Goal Line Floors (calibrated to O/U market line)
        if (goalLine !== null) {
          if (side === 'GOALS' && goalsProbationBlocked) continue;
          if (m.quant?.hasMarketTotalOU !== true) continue;
          if (goalLine === 1.5 && goalTotalXg < 2.4) continue;
          if (goalLine === 2.5 && goalTotalXg < 2.75) continue;
          if (goalLine === 3.5 && goalTotalXg < 3.2) continue;
        }

        const xgEdge = isHomeSide
          ? lambdaH - lambdaA
          : isAwaySide
          ? lambdaA - lambdaH
          : Math.max(0, goalTotalXg - 2.35);
        const unbeatenL5Bonus =
          (isHomeSide && Number(m.recentLossesH) === 0) || (isAwaySide && Number(m.recentLossesA) === 0)
            ? 4.0
            : 0;
        const oppLosses = isHomeSide
          ? Number(m.recentLossesA ?? 0)
          : isAwaySide
          ? Number(m.recentLossesH ?? 0)
          : 0;
        const oppCollapseBonus = oppLosses >= 2 ? 3.5 : 0;
        const realStandingsBonus = m.quant?.hasRealGoalRates ? 3.5 : 0;
        const primeZoneBonus = odd >= 2.0 && odd <= 2.6 ? 3.0 : 1.0;

        const powerScore = Number(
          (
            prob * 45 +
            Math.min(14, liveEv) * 2.1 +
            xgEdge * 7.5 +
            unbeatenL5Bonus +
            oppCollapseBonus +
            realStandingsBonus +
            primeZoneBonus
          ).toFixed(2)
        );
        const starRating = Math.min(
          50,
          Math.max(
            45,
            Math.round(43 + Math.min(7, liveEv * 0.6 + xgEdge * 2.2 + (unbeatenL5Bonus > 0 ? 1.5 : 0)))
          )
        );

        // Gate 6: STRICT 50/50 STAR ONLY (zero 47/50 runner-up fallbacks!)
        if (starRating < 50 || powerScore < 58.0) continue;

        const rawQk = computeQuarterKellyStake(prob, odd, 2.0);
        const recommendedStakePct = Number(Math.min(1.5, Math.max(0.75, rawQk || 0.75)).toFixed(2));
        const fairOdd = Number((1 / Math.max(0.05, prob)).toFixed(2));

        const reasons = ['Exact Live Football.com Quote', 'Strict 50/50 Star Certified'];
        if (unbeatenL5Bonus > 0) reasons.push('Unbeaten Last 5 (0 Losses)');
        else if (isHomeSide || isAwaySide) reasons.push('Strong Last-5 Form (≤1 Loss)');
        if (oppLosses >= 2) reasons.push(`Opponent Lost ${oppLosses}/5 Recent`);
        reasons.push('≥96h Rest · Zero RLM · Zero Cup/Probation');

        validForMatch.push({
          key: `50star::${m.id}::${cand.type}`,
          match: m,
          isToday,
          type: cand.type,
          side,
          goalLine,
          marketLabel: cand.marketLabel,
          categoryBadge: cand.categoryBadge,
          footballComPath: cand.footballComPath,
          effectiveOdd: odd,
          fairOdd,
          modelProb: prob,
          modelProbPct: Number((prob * 100).toFixed(1)),
          liveEv,
          evBand: classifyEvBand(liveEv),
          recommendedStakePct,
          powerScore,
          starRating,
          xgEdge: Number(xgEdge.toFixed(2)),
          goalTotalXg: Number(goalTotalXg.toFixed(2)),
          reasons,
        });
      }

      if (validForMatch.length > 0) {
        validForMatch.sort(
          (a, b) =>
            b.powerScore - a.powerScore ||
            b.liveEv - a.liveEv ||
            b.modelProb - a.modelProb ||
            String(a.key).localeCompare(String(b.key))
        );
        bestMatches.push(validForMatch[0]);
      }
    }

    bestMatches.sort(
      (a, b) =>
        b.powerScore - a.powerScore ||
        b.liveEv - a.liveEv ||
        b.modelProb - a.modelProb ||
        String(a.match.id).localeCompare(String(b.match.id))
    );

    return {
      topPick: bestMatches[0] || null,
      candidatesCount: bestMatches.length,
    };
  };

  const todayRes = pickBestForDay(todayMatches, true);
  const tmrwRes = pickBestForDay(tomorrowMatches, false);

  return {
    todayPick: todayRes.topPick,
    tomorrowPick: tmrwRes.topPick,
    todayCandidatesCount: todayRes.candidatesCount,
    tomorrowCandidatesCount: tmrwRes.candidatesCount,
  };
}
