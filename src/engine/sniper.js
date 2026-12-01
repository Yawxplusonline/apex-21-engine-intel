// Unified 5-Engine Green-Light Sniper & Exact Quarter-Kelly Builder
// Single source of truth consumed by both BetNowSection and GreenLightSniperPanel

import { getMatchPhase } from './analyzer.js';
import { computeExpectedValue, computeQuarterKellyStake } from './quant.js';

export const SNIPER_CATEGORIES = [
  { id: 'ALL', label: 'All Systems' },
  { id: 'CORE', label: 'Core 1X/X2' },
  { id: 'INTERVAL', label: '5m/10m Interval' },
  { id: 'STEPDOWN', label: 'Goal Step-Down' },
  { id: 'SECOND_HALF', label: '2H > 1H' },
  { id: 'HT_FT_DRAW', label: 'HT/FT Draw' },
];

export const SNIPER_CAT_BADGE_STYLE = {
  CORE: 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300',
  INTERVAL: 'border-cyan-500/35 bg-cyan-500/15 text-cyan-300',
  STEPDOWN: 'border-teal-500/35 bg-teal-500/15 text-teal-300',
  SECOND_HALF: 'border-violet-500/35 bg-violet-500/15 text-violet-300',
  HT_FT_DRAW: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
};

export function buildUnifiedSniperTips({
  todayMatches = [],
  tomorrowMatches = [],
  nowMs = Date.now(),
  liveOddOverrides = {},
  bankrollNum = 1000,
}) {
  const activeToday = todayMatches.filter((m) => getMatchPhase(m, nowMs).phase !== 'FINISHED');
  const items = [];

  const ingest = (m, isToday) => {
    const teamFailsCount = m.tipSupport?.teamFails?.length ?? 0;

    // 1. Core System Tip (1X / X2 / Denmark O1.5)
    if (m.tipSupport) {
      items.push({
        key: `core::${m.id}`,
        category: 'CORE',
        categoryLabel: 'Core 1X/X2',
        match: m,
        isToday,
        marketLabel: m.pick,
        modelProb: m.modelProb || 0.7,
        baseOdd: Number(m.pickOdd),
        targetOdd: Number(m.tipSupport.targetGreenLightOdd || 1.18),
        minOddFloor: 1.16,
        teamFailsCount,
        blockedByTeam: teamFailsCount > 0,
      });
    }

    // 2. 5-Min / 10-Min Interval Tip (10-Min Draw Value Window)
    if (m.intervalQualified && m.quant?.probs?.draw_10m) {
      items.push({
        key: `interval::${m.id}`,
        category: 'INTERVAL',
        categoryLabel: '10m Interval',
        match: m,
        isToday,
        marketLabel: '10-Min Draw (00:00–09:59)',
        modelProb: m.quant.probs.draw_10m,
        baseOdd: Number(m.odd10mDraw || 1.21),
        targetOdd: Number(m.target10mOdd || 1.18),
        minOddFloor: 1.16,
        teamFailsCount: 0,
        blockedByTeam: false,
      });
    }

    // 3. Goal-Safety Step-Down Tip (O2.5 -> O1.5, O1.5 -> O0.5)
    if (m.goalStepDown?.qualified) {
      const isO15 = m.goalStepDown.tiers.includes('OVER_15');
      items.push({
        key: `stepdown::${m.id}`,
        category: 'STEPDOWN',
        categoryLabel: 'Goal Step-Down',
        match: m,
        isToday,
        marketLabel: isO15 ? 'Over 1.5 Goals (Ex-O2.5)' : 'Over 0.5 Goals (Ex-O1.5)',
        modelProb: isO15 ? m.quant.probs.over15 : m.quant.probs.over05,
        baseOdd: isO15 ? Number(m.goalStepDown.estOddOver15) : Number(m.goalStepDown.estOddOver05),
        targetOdd: isO15
          ? Number(m.goalStepDown.targetOver15Odd || 1.18)
          : Number(m.goalStepDown.targetOver05Odd || 1.18),
        minOddFloor: 1.16,
        teamFailsCount: m.goalStepDown.lowBlockVisitorRisk ? 1 : 0,
        blockedByTeam: false,
      });
    }

    // 4. 2nd-Half Highest Scoring Tip (2H > 1H — 11 Anchor Clubs) + Auto-Armed 0–0 HT Pivot
    if (m.secondHalfHighest?.qualified) {
      const sh = m.secondHalfHighest;
      items.push({
        key: `2h::${m.id}`,
        category: 'SECOND_HALF',
        categoryLabel: '2H > 1H',
        match: m,
        isToday,
        marketLabel: 'Highest Half: 2nd Half (2H > 1H)',
        modelProb: sh.prob2HHigherPct / 100,
        baseOdd: Number(sh.estOdd2HHigher || sh.fairOdd2HHigher),
        targetOdd: Number(sh.targetOdd2HHigher || 1.91),
        minOddFloor: 1.16,
        teamFailsCount: sh.gate2FirstHalfCeiling ? 0 : 1,
        blockedByTeam: false,
        sniperNote: sh.executionTip,
      });

      items.push({
        key: `2h_ht::${m.id}`,
        category: 'SECOND_HALF',
        categoryLabel: sh.isHalftimeZeroZero ? '⚡ LIVE 0-0 HT' : '0–0 HT Pivot',
        match: m,
        isToday,
        marketLabel: sh.isHalftimeZeroZero
          ? '⚡ 0–0 HT LIVE PIVOT: 2H O0.5 / 2H Highest'
          : '0–0 HT Pivot (2H O0.5 / 2H Highest)',
        modelProb: sh.prob2HOver05Pct / 100,
        baseOdd: Number(Math.max(1.12, (sh.fairOdd2HOver05 || 1.2) * 0.99).toFixed(2)),
        targetOdd: Number(sh.targetOddHtPivot || 1.25),
        minOddFloor: 1.16,
        teamFailsCount: 0,
        blockedByTeam: false,
        isHtPivot: true,
        isHalftimeZeroZero: Boolean(sh.isHalftimeZeroZero),
        sniperNote: sh.isHalftimeZeroZero
          ? `0–0 HT DETECTED! Enter live 2H O0.5 or 2H Highest @ ≥ ${Number(sh.targetOddHtPivot || 1.25).toFixed(2)} for auto Quarter-Kelly sizing.`
          : `Monitors every 30s for 0–0 Halftime · 2H O0.5 model ${sh.prob2HOver05Pct}% (Target ≥ @${Number(sh.targetOddHtPivot || 1.25).toFixed(2)}).`,
      });
    }

    // 5. HT / FT Draw Engine (1st Half Result OR Match Result — X · 4-Gate Filter)
    if (m.htFtDraw?.qualified) {
      const d = m.htFtDraw;
      items.push({
        key: `htft::${m.id}`,
        category: 'HT_FT_DRAW',
        categoryLabel: d.isAnchorClub ? 'HT/FT Anchor' : 'HT/FT Draw',
        match: m,
        isToday,
        marketLabel: '1st Half or Match Result — X',
        modelProb: d.probHtOrFtDrawPct / 100,
        baseOdd: Number(d.estOddHtOrFtDraw || d.fairOddHtOrFtDraw),
        targetOdd: Number(d.targetOddHtOrFtDraw || 1.6),
        minOddFloor: 1.16,
        teamFailsCount: d.allFourGatesPassed ? 0 : d.failedGates.length,
        blockedByTeam: !d.allFourGatesPassed,
        blockLabel: '🛑 4-GATE SKIP',
        sniperNote: d.executionTip,
      });
    }
  };

  activeToday.forEach((m) => ingest(m, true));
  tomorrowMatches.forEach((m) => ingest(m, false));

  return items.map((item) => {
    const overrideVal = parseFloat(liveOddOverrides[item.key]);
    const hasManualOverride = Number.isFinite(overrideVal) && overrideVal > 1.005;
    const effectiveOdd = hasManualOverride ? overrideVal : item.baseOdd;
    const liveEv = computeExpectedValue(item.modelProb, effectiveOdd);
    const liveKelly = item.blockedByTeam
      ? 0
      : computeQuarterKellyStake(item.modelProb, effectiveOdd, item.minOddFloor);
    const stakeUnits = Number(((bankrollNum * liveKelly) / 100).toFixed(1));
    const isGreenLight =
      !item.blockedByTeam &&
      effectiveOdd >= item.targetOdd &&
      liveEv >= 1.5 &&
      liveKelly > 0 &&
      (!item.isHtPivot || item.isHalftimeZeroZero || hasManualOverride);
    const gap = Number(Math.max(0, item.targetOdd - effectiveOdd).toFixed(2));
    const progressPct = Math.min(
      100,
      Math.max(12, Math.round(((effectiveOdd - 1) / Math.max(0.05, item.targetOdd - 1)) * 100))
    );

    return {
      ...item,
      effectiveOdd,
      liveEv,
      liveKelly,
      stakeUnits,
      isGreenLight,
      gap,
      progressPct,
      hasManualOverride,
    };
  });
}
