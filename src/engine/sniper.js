// Unified 5-Engine Green-Light Sniper & Exact Quarter-Kelly Builder (Tailored for Football.com)
// Single source of truth consumed by both BetNowSection and GreenLightSniperPanel

import { getMatchPhase } from './analyzer.js';
import { classifyEvBand, computeExpectedValue, computeQuarterKellyStake } from './quant.js';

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
  evMode = 'STANDARD', // 'STANDARD' (+1.5% EV tiered) | 'STRICT_5PCT' (Target = Fair × 1.05, ≥ +5% EV only)
}) {
  const strictFivePct = evMode === 'STRICT_5PCT';
  const activeToday = todayMatches.filter((m) => getMatchPhase(m, nowMs).phase !== 'FINISHED');
  const items = [];

  const ingest = (m, isToday) => {
    const teamFailsCount = m.tipSupport?.teamFails?.length ?? 0;

    // 1. Core System Tip (1X / X2 / Denmark O1.5 — Algeria Ligue 1 strictly excluded & routed to HT/FT Draw only!)
    if (m.tipSupport && m.league !== 'algeria') {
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
        baseOdd: Number(m.pickOdd),
        baseTargetOdd: Number(m.tipSupport.targetGreenLightOdd || 1.18),
        minOddFloor: 1.16,
        teamFailsCount,
        blockedByTeam: teamFailsCount > 0,
        sniperNote: m.isLive15to25ZeroZero
          ? `⚡ LIVE 15'–25' (0–0) WINDOW! Verify ≥60% possession / ≥0.50 live xG on Sofascore before clicking Bet Now.`
          : undefined,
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
        baseOdd: Number(m.odd10mDraw || 1.21),
        baseTargetOdd: Number(m.target10mOdd || 1.18),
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
        footballComPath: isO15
          ? 'Football.com → Goals → Over/Under (Over 1.5)'
          : 'Football.com → Live → Goals → Over 0.5',
        match: m,
        isToday,
        marketLabel: isO15 ? 'Over 1.5 Goals (Ex-O2.5)' : 'Over 0.5 Goals (Ex-O1.5)',
        modelProb: isO15 ? m.quant.probs.over15 : m.quant.probs.over05,
        baseOdd: isO15 ? Number(m.goalStepDown.estOddOver15) : Number(m.goalStepDown.estOddOver05),
        baseTargetOdd: isO15
          ? Number(m.goalStepDown.targetOver15Odd || 1.18)
          : Number(m.goalStepDown.targetOver05Odd || 1.18),
        minOddFloor: 1.16,
        teamFailsCount: m.goalStepDown.lowBlockVisitorRisk ? 1 : 0,
        blockedByTeam: false,
      });
    }

    // 3b. Universal High-xG 0–0 Halftime Pivot (λ_H + λ_A ≥ 2.60 on ANY fixture not in 2H Anchor list)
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
        baseOdd: Number(Math.max(1.12, (hx.fairOdd2HOver05 || 1.18) * 0.99).toFixed(2)),
        baseTargetOdd: Number(hx.target2hO05Ht || 1.24),
        minOddFloor: 1.16,
        teamFailsCount: 0,
        blockedByTeam: false,
        isHtPivot: true,
        isHalftimeZeroZero: Boolean(hx.isHalftimeZeroZero),
        sniperNote: hx.isHalftimeZeroZero
          ? `0–0 HT on ${hx.combinedXg} xG match! Back Football.com 2H O0.5 (≥@${hx.target2hO05Ht.toFixed(2)}) or Live O1.5 (≥@${hx.targetLiveO15Ht.toFixed(2)}).`
          : `Dixon-Coles projects ${hx.combinedXg} xG (≥2.60) — armed for 0–0 Halftime goal regression pivot.`,
      });
    }

    // 4. 2nd-Half Highest Scoring Tip (2H > 1H — 11 Anchor Clubs) + Auto-Armed 0–0 HT Pivot
    if (m.secondHalfHighest?.qualified) {
      const sh = m.secondHalfHighest;
      items.push({
        key: `2h::${m.id}`,
        category: 'SECOND_HALF',
        categoryLabel: '2H > 1H',
        footballComPath: 'Football.com → Halves → Highest Scoring Half (2nd Half)',
        match: m,
        isToday,
        marketLabel: 'Highest Half: 2nd Half (2H > 1H)',
        modelProb: sh.prob2HHigherPct / 100,
        baseOdd: Number(sh.estOdd2HHigher || sh.fairOdd2HHigher),
        baseTargetOdd: Number(sh.targetOdd2HHigher || 1.91),
        minOddFloor: 1.16,
        teamFailsCount: sh.gate2FirstHalfCeiling ? 0 : 1,
        blockedByTeam: false,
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
        baseOdd: Number(Math.max(1.12, (sh.fairOdd2HOver05 || 1.2) * 0.99).toFixed(2)),
        baseTargetOdd: Number(sh.targetOddHtPivot || 1.25),
        minOddFloor: 1.16,
        teamFailsCount: 0,
        blockedByTeam: false,
        isHtPivot: true,
        isHalftimeZeroZero: Boolean(sh.isHalftimeZeroZero),
        sniperNote: sh.isHalftimeZeroZero
          ? `0–0 HT DETECTED! Compare Football.com live 2H O0.5 vs 2H Highest @ ≥ ${Number(sh.targetOddHtPivot || 1.25).toFixed(2)}.`
          : `Monitors every 30s for 0–0 Halftime · 2H O0.5 model ${sh.prob2HOver05Pct}% (Target ≥ @${Number(sh.targetOddHtPivot || 1.25).toFixed(2)}).`,
      });
    }

    // 5. HT / FT Draw Engine (1st Half Result OR Match Result — X · 4-Gate Filter · Strict home for Algeria Ligue 1)
    if (m.htFtDraw?.qualified) {
      const d = m.htFtDraw;
      items.push({
        key: `htft::${m.id}`,
        category: 'HT_FT_DRAW',
        categoryLabel: d.isAlgeriaRestricted
          ? '🇩🇿 Algeria HT/FT'
          : d.isAnchorClub
          ? 'HT/FT Anchor'
          : 'HT/FT Draw',
        footballComPath: 'Football.com → Halves / Combo → 1st Half or Match Result (X)',
        match: m,
        isToday,
        marketLabel: '1st Half or Match Result — X',
        modelProb: d.probHtOrFtDrawPct / 100,
        baseOdd: Number(d.estOddHtOrFtDraw || d.fairOddHtOrFtDraw),
        baseTargetOdd: Number(d.targetOddHtOrFtDraw || 1.6),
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

    // Exact +5% EV target = (1 / P) × 1.05 when Strict +5% EV Mode is enabled
    const strictTargetOdd = Number(
      Math.max(item.minOddFloor, (1 / Math.max(0.05, item.modelProb)) * 1.05).toFixed(2)
    );
    const targetOdd = strictFivePct ? Math.max(item.baseTargetOdd, strictTargetOdd) : item.baseTargetOdd;

    const liveEv = computeExpectedValue(item.modelProb, effectiveOdd);
    const evBand = classifyEvBand(liveEv);

    let liveKelly = 0;
    if (!item.blockedByTeam) {
      const rawQk = computeQuarterKellyStake(item.modelProb, effectiveOdd, item.minOddFloor);
      if (strictFivePct) {
        // Strict +5% EV mode: only actionable ≥+5% EV qualifies for Full Quarter-Kelly
        liveKelly = liveEv >= 5.0 ? rawQk : 0;
      } else {
        // Standard tiered EV discipline: +3–5% EV capped at 1.5%, ≥+5% full 3.0% Quarter-Kelly
        const tierCap = liveEv >= 5.0 ? 3.0 : liveEv >= 3.0 ? 1.5 : liveEv >= 1.5 ? 1.25 : 0;
        liveKelly = tierCap > 0 ? Number(Math.min(tierCap, rawQk).toFixed(2)) : 0;
      }
    }

    const stakeUnits = Number(((bankrollNum * liveKelly) / 100).toFixed(1));
    const minEvGate = strictFivePct ? 5.0 : 1.5;
    const isGreenLight =
      !item.blockedByTeam &&
      effectiveOdd >= targetOdd &&
      liveEv >= minEvGate &&
      liveKelly > 0 &&
      (!item.isHtPivot || item.isHalftimeZeroZero || hasManualOverride);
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
      gap,
      progressPct,
      hasManualOverride,
    };
  });
}
