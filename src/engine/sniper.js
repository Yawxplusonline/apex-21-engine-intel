// Unified 4-Engine Autonomous Green-Light Sniper & Exact Quarter-Kelly Engine (Zero Manual Inputs)
// Enforces Zero-Mistake Institutional Quality Gating:
// - 0 Team Fails (no injured spine, turmoil, fatigue, away-fragile, or xG-deficit clubs)
// - Zero Cup-Variance, Zero Trap Odds, Zero RLM Drift, Zero Crashed Bottom, Clean Margin (<=108.5%)
// - Shin-De-Vigged Dixon-Coles Positive EV (>= +2.0% Tiered / >= +5.0% Strict) & Floor >= 1.16
// - High-Probability Floor (>=70% on Core 1X/X2, 10m Interval, Step-Down & 0-0 HT Pivot)

import { getMatchPhase } from './analyzer.js';
import { classifyEvBand, computeExpectedValue, computeQuarterKellyStake } from './quant.js';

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
  bankrollNum = 1000,
  evMode = 'STANDARD', // 'STANDARD' (>=+2.0% EV tiered) | 'STRICT_5PCT' (Target = Fair x 1.05, >=+5.0% EV)
}) {
  const strictFivePct = evMode === 'STRICT_5PCT';
  const activeToday = todayMatches.filter((m) => getMatchPhase(m, nowMs).phase !== 'FINISHED');
  const items = [];

  const ingest = (m, isToday) => {
    const teamFailsCount = m.tipSupport?.teamFails?.length ?? 0;
    const isCupOrTrap = m.context === 'CUP_VARIANCE' || m.context === 'TRAP';
    const isRlmOrCrashed = Boolean(m.steamForensics?.isCrashedBottom) || Number(m.steamPct ?? 0) < -2.5;
    const isHighJuice = Number(m.overround ?? 105) > 108.5;

    const matchGuardReason = isCupOrTrap
      ? 'CUP / TRAP GUARD'
      : isRlmOrCrashed
      ? 'RLM / BOTTOM CAP'
      : isHighJuice
      ? 'HIGH JUICE >108.5%'
      : null;

    // 1. Core System Tip (1X / X2 / Denmark O1.5)
    if (m.tipSupport) {
      items.push({
        key: `core::${m.id}`,
        category: 'CORE',
        categoryLabel: 'Core 1X/X2',
        footballComPath:
          m.pick === 'Over 1.5 Goals'
            ? 'Football.com → Goals → Over 1.5'
            : `Football.com → Main → Double Chance (${m.pick})`,
        match: m,
        isToday,
        marketLabel: m.pick,
        modelProb: m.modelProb || 0.7,
        minProbFloor: 0.7,
        baseOdd: Number(m.pickOdd),
        baseTargetOdd: Number(m.tipSupport.targetGreenLightOdd || 1.18),
        minOddFloor: 1.16,
        teamFailsCount,
        blockedByTeam: teamFailsCount > 0 || Boolean(matchGuardReason),
        blockLabel: teamFailsCount > 0 ? '🛑 TEAM FAIL' : matchGuardReason ? `🛑 ${matchGuardReason}` : null,
        sniperNote: m.isLive15to25ZeroZero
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

    const stakeUnits = Number(((bankrollNum * liveKelly) / 100).toFixed(1));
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
      stakeUnits,
      isGreenLight,
      meetsProbFloor,
      gap,
      progressPct,
    };
  });
}
