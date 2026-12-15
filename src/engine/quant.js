// Quantitative Football Modeling Core:
// - Market-Calibrated Dixon-Coles Bivariate Poisson Goal Model (8x8 score matrix)
//   Step 1: Solves for exact (λ_H_mkt, λ_A_mkt) reproducing vig-free market (P1, PX, P2)
//   Step 2: Applies fundamental alpha shift from real Standings GF/GA, Form PPG, Rest Hours, Travel & Fortress
// - Expected Value (EV%), Fair Odds, Model Edge%
// - Quarter-Kelly Bankroll Staking (capped at 3.0% per Engine 10)
// - Brier Score & Closing Line Value (CLV%) calibration metrics

const FACTORIALS = [1, 1, 2, 6, 24, 120, 720, 5040, 40320];

function poissonPmf(k, lambda) {
  if (lambda <= 0) return k === 0 ? 1 : 0;
  return (Math.pow(lambda, k) * Math.exp(-lambda)) / (FACTORIALS[k] || 1);
}

// Dixon-Coles low-score correlation adjustment (tau)
function dixonColesTau(h, a, lambdaH, lambdaA, rho = -0.06) {
  if (h === 0 && a === 0) return Math.max(0.01, 1 - lambdaH * lambdaA * rho);
  if (h === 0 && a === 1) return Math.max(0.01, 1 + lambdaH * rho);
  if (h === 1 && a === 0) return Math.max(0.01, 1 + lambdaA * rho);
  if (h === 1 && a === 1) return Math.max(0.01, 1 - rho);
  return 1;
}

const LEAGUE_GOAL_BASELINES = {
  denmark2: { avgGoals: 1.52, homeAdv: 1.09, rho: -0.04 },
  argentina: { avgGoals: 1.10, homeAdv: 1.13, rho: -0.07 },
  argentina_nac: { avgGoals: 1.00, homeAdv: 1.14, rho: -0.08 },
  morocco: { avgGoals: 1.06, homeAdv: 1.13, rho: -0.07 },
  algeria: { avgGoals: 1.02, homeAdv: 1.14, rho: -0.08 },
  egypt: { avgGoals: 1.08, homeAdv: 1.12, rho: -0.07 },
  iran: { avgGoals: 1.00, homeAdv: 1.13, rho: -0.08 },
  southafrica: { avgGoals: 1.05, homeAdv: 1.11, rho: -0.07 },
  ghana: { avgGoals: 1.04, homeAdv: 1.15, rho: -0.07 },
  ethiopia: { avgGoals: 1.06, homeAdv: 1.13, rho: -0.07 },
  senegal: { avgGoals: 0.98, homeAdv: 1.12, rho: -0.08 },
  mali: { avgGoals: 1.00, homeAdv: 1.12, rho: -0.08 },
  kenya: { avgGoals: 1.04, homeAdv: 1.11, rho: -0.07 },
  cafcc: { avgGoals: 1.15, homeAdv: 1.16, rho: -0.06 },
  afcon: { avgGoals: 1.10, homeAdv: 1.08, rho: -0.06 },
  afc2: { avgGoals: 1.30, homeAdv: 1.11, rho: -0.05 },
  verified: { avgGoals: 1.40, homeAdv: 1.10, rho: -0.05 },
};

function evaluateMatrix(lambdaH, lambdaA, rho) {
  let totalProb = 0;
  let pHome = 0;
  let pDraw = 0;
  let pAway = 0;
  let pOver05 = 0;
  let pOver15 = 0;
  let pOver25 = 0;
  let pOver35 = 0;
  let pBtts = 0;
  let pHomeO15 = 0;
  let pHomeO25 = 0;
  let pHomeO35 = 0;
  let pAwayO15 = 0;
  let pAwayO25 = 0;
  let pAwayO35 = 0;
  const scores = [];

  for (let h = 0; h <= 7; h++) {
    const ph = poissonPmf(h, lambdaH);
    for (let a = 0; a <= 7; a++) {
      const p = ph * poissonPmf(a, lambdaA) * dixonColesTau(h, a, lambdaH, lambdaA, rho);
      totalProb += p;
      scores.push({ score: `${h}-${a}`, h, a, p });
    }
  }

  const inv = 1 / (totalProb || 1);
  for (const s of scores) {
    const np = s.p * inv;
    s.prob = np;
    const total = s.h + s.a;
    if (s.h > s.a) {
      pHome += np;
      if (total >= 2) pHomeO15 += np;
      if (total >= 3) pHomeO25 += np;
      if (total >= 4) pHomeO35 += np;
    } else if (s.h === s.a) {
      pDraw += np;
    } else {
      pAway += np;
      if (total >= 2) pAwayO15 += np;
      if (total >= 3) pAwayO25 += np;
      if (total >= 4) pAwayO35 += np;
    }
    if (total >= 1) pOver05 += np;
    if (total >= 2) pOver15 += np;
    if (total >= 3) pOver25 += np;
    if (total >= 4) pOver35 += np;
    if (s.h >= 1 && s.a >= 1) pBtts += np;
  }

  return {
    pHome,
    pDraw,
    pAway,
    pOver05,
    pOver15,
    pOver25,
    pOver35,
    pBtts,
    pHomeO15,
    pHomeO25,
    pHomeO35,
    pAwayO15,
    pAwayO25,
    pAwayO35,
    scores,
  };
}

/**
 * Shin's Method De-Vigging for 3-Way Football (1X2) Markets.
 * Solves for insider-trading fraction z in [0, 0.4) via 24-iteration bisection so sum(p_i(z)) = 1,
 * correcting bookmaker favorite-longshot bias (much sharper than basic multiplicative normalization).
 */
export function computeShinDeVig(o1, ox, o2) {
  const q1 = 1 / Math.max(1.01, Number(o1) || 2.1);
  const qX = 1 / Math.max(1.01, Number(ox) || 3.1);
  const q2 = 1 / Math.max(1.01, Number(o2) || 3.5);
  const sumQ = q1 + qX + q2;

  if (sumQ <= 1.0005) {
    return { p1: q1 / sumQ, pX: qX / sumQ, p2: q2 / sumQ, shinZ: 0 };
  }

  const shinProb = (q, z) =>
    (Math.sqrt(z * z + (4 * (1 - z) * q * q) / sumQ) - z) / (2 * (1 - z));

  let lo = 0;
  let hi = 0.45;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    const s = shinProb(q1, mid) + shinProb(qX, mid) + shinProb(q2, mid);
    if (s > 1) lo = mid;
    else hi = mid;
  }

  const z = (lo + hi) / 2;
  const r1 = shinProb(q1, z);
  const rX = shinProb(qX, z);
  const r2 = shinProb(q2, z);
  const norm = r1 + rX + r2 || 1;

  return {
    p1: r1 / norm,
    pX: rX / norm,
    p2: r2 / norm,
    shinZ: Number((z * 100).toFixed(2)),
  };
}

/**
 * Standalone Dixon-Coles calculator from custom (lambdaH, lambdaA) for the Football.com Quick EV & 5x5 Heatmap tool.
 */
export function computeCustomDixonColes(lambdaH, lambdaA, rho = -0.06) {
  const lH = Math.max(0.15, Math.min(4.5, Number(lambdaH) || 1.35));
  const lA = Math.max(0.15, Math.min(4.5, Number(lambdaA) || 1.1));
  const matrix = evaluateMatrix(lH, lA, rho);
  const scoreGrid = [];
  for (let h = 0; h <= 4; h++) {
    const row = [];
    for (let a = 0; a <= 4; a++) {
      const cell = matrix.scores.find((s) => s.h === h && s.a === a);
      row.push({ h, a, score: `${h}-${a}`, pct: Number(((cell?.prob || 0) * 100).toFixed(1)) });
    }
    scoreGrid.push(row);
  }
  const p1X = Math.min(0.99, matrix.pHome + matrix.pDraw);
  const pX2 = Math.min(0.99, matrix.pAway + matrix.pDraw);
  return {
    lambdaH: Number(lH.toFixed(2)),
    lambdaA: Number(lA.toFixed(2)),
    totalXg: Number((lH + lA).toFixed(2)),
    probs: {
      home: matrix.pHome,
      draw: matrix.pDraw,
      away: matrix.pAway,
      dc1X: p1X,
      dcX2: pX2,
      over05: matrix.pOver05,
      over15: matrix.pOver15,
      over25: matrix.pOver25,
      btts: matrix.pBtts,
    },
    scoreGrid,
  };
}

// Fast numerical inversion: finds exact (λ_H, λ_A) whose Dixon-Coles matrix matches vig-free market (P1, PX, P2)
function solveMarketImpliedLambdas(mktP1, mktPX, mktP2, defaultTotal, rho) {
  let total = defaultTotal;
  let shareH = Math.max(0.15, Math.min(0.85, 0.5 + (mktP1 - mktP2) * 0.65));

  for (let iter = 0; iter < 14; iter++) {
    const lH = Math.max(0.22, total * shareH);
    const lA = Math.max(0.22, total * (1 - shareH));
    const { pHome, pDraw, pAway } = evaluateMatrix(lH, lA, rho);

    // Adjust total goals so draw probability matches market draw probability (lower total -> higher draw)
    const drawErr = mktPX - pDraw;
    total = Math.max(1.25, Math.min(4.2, total - drawErr * 3.6));

    // Adjust home/away split so (pHome - pAway) matches market (mktP1 - mktP2)
    const diffErr = (mktP1 - mktP2) - (pHome - pAway);
    shareH = Math.max(0.12, Math.min(0.88, shareH + diffErr * 0.32));
  }

  return {
    mktLambdaH: Math.max(0.22, total * shareH),
    mktLambdaA: Math.max(0.22, total * (1 - shareH)),
  };
}

// Invert real bookmaker Over/Under total line (e.g., O/U 2.5 @ 1.87 / 1.91) into exact market-implied total λ
export function solveTotalLambdaFromMarketOU(totalLine, overOdd, underOdd) {
  const line = Number(totalLine);
  const oOver = Number(overOdd);
  const oUnder = Number(underOdd);
  if (!Number.isFinite(line) || line < 0.5 || line > 5.5) return null;
  if (!Number.isFinite(oOver) || oOver <= 1.01 || !Number.isFinite(oUnder) || oUnder <= 1.01) return null;

  const qOver = 1 / oOver;
  const qUnder = 1 / oUnder;
  const pOverTarget = qOver / (qOver + qUnder);
  const maxUnderGoals = Math.floor(line); // e.g., for 2.5, Under means <= 2 goals

  let lo = 0.6;
  let hi = 5.8;
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2;
    let pUnder = 0;
    for (let g = 0; g <= maxUnderGoals; g++) {
      pUnder += poissonPmf(g, mid);
    }
    const pOver = 1 - pUnder;
    if (pOver < pOverTarget) lo = mid;
    else hi = mid;
  }
  return Number(((lo + hi) / 2).toFixed(3));
}

export function computeDixonColesModel({
  leagueId,
  o1 = 2.1,
  ox = 3.1,
  o2 = 3.5,
  marketTotalLine = null,
  marketOverOdd = null,
  marketUnderOdd = null,
  ppgH = 1.6,
  ppgA = 1.25,
  recentPpgH = null,
  recentPpgA = null,
  h2h = null,
  gfPerGameH = null,
  gaPerGameH = null,
  gfPerGameA = null,
  gaPerGameA = null,
  xgDiffH = 0,
  restHoursH = null,
  restHoursA = null,
  awayTravelKm = null,
  context = 'OPTIMAL',
  bothVerified = false,
}) {
  const base = LEAGUE_GOAL_BASELINES[leagueId] || { avgGoals: 1.2, homeAdv: 1.1, rho: -0.06 };
  const lgAvg = base.avgGoals;

  // 1. Exact Shin's De-Vigged Market-Implied Dixon-Coles Baseline (corrects favorite-longshot bias)
  const shin = computeShinDeVig(o1, ox, o2);
  const mktP1 = shin.p1;
  const mktPX = shin.pX;
  const mktP2 = shin.p2;

  const mktTotalFromOU = solveTotalLambdaFromMarketOU(marketTotalLine, marketOverOdd, marketUnderOdd);

  const { mktLambdaH, mktLambdaA } = solveMarketImpliedLambdas(
    mktP1,
    mktPX,
    mktP2,
    mktTotalFromOU || lgAvg * 2.0,
    base.rho
  );

  // Market-implied total goals & bookmaker baseline Over 1.5 / 2H Goal prices (before fundamental alpha)
  const marketTotalXg = Number((mktTotalFromOU || mktLambdaH + mktLambdaA).toFixed(2));
  const mktProbOver15 = Math.max(0.05, Math.min(0.96, 1 - Math.exp(-marketTotalXg) * (1 + marketTotalXg)));
  const mktProb2HGoal = Math.max(0.05, Math.min(0.95, 1 - Math.exp(-(marketTotalXg * 0.56))));
  const marketBookieOdds = {
    over15: Number(Math.max(1.06, (1 / mktProbOver15) * 0.955).toFixed(2)),
    secondHalfGoal: Number(Math.max(1.06, (1 / mktProb2HGoal) * 0.955).toFixed(2)),
  };

  // 2. Conservative Anti-Double-Counting Alpha (Market odds ALREADY price season PPG & table rank!)
  // Only adjust for genuine unexpected GF/GA divergence + recent 5-game momentum delta vs season baseline + real H2H bogey teams
  let hasRealGoalRates = false;
  let alphaH = 1.0;
  let alphaA = 1.0;
  let totalGoalsAlpha = 1.0;

  if (
    Number.isFinite(gfPerGameH) &&
    Number.isFinite(gaPerGameH) &&
    Number.isFinite(gfPerGameA) &&
    Number.isFinite(gaPerGameA) &&
    gfPerGameH >= 0 &&
    gfPerGameA >= 0
  ) {
    hasRealGoalRates = true;
    const obsNetH = (gfPerGameH - gaPerGameH) - (gfPerGameA - gaPerGameA);
    const mktNetH = mktLambdaH - mktLambdaA;
    // Tight Bayesian shrinkage (±5.5% max on λ — prevents double-counting favorite strength into fake +EV)
    const cap = context === 'CUP_VARIANCE' ? 0.03 : 0.055;
    const netDelta = Math.max(-cap, Math.min(cap, (obsNetH - mktNetH) * 0.04));
    alphaH += netDelta;
    alphaA -= netDelta;

    // Conservative Total-Goals Alpha from real GF/g + GA/g vs real market O/U expectation (±7.5% max)
    const obsTotal = (gfPerGameH + gaPerGameA + gfPerGameA + gaPerGameH) / 2;
    const totalCap = context === 'CUP_VARIANCE' ? 0.04 : 0.075;
    const totalShift = Math.max(
      -totalCap,
      Math.min(totalCap, ((obsTotal - marketTotalXg) / Math.max(1.6, marketTotalXg)) * 0.28)
    );
    totalGoalsAlpha = 1 + totalShift;
  }

  // Real Recent 5-Game Momentum Divergence ONLY (recentPpg vs season ppg — never double-counts season PPG!)
  if (Number.isFinite(recentPpgH) && Number.isFinite(recentPpgA)) {
    const safePpgH = Math.max(0.3, Math.min(3.0, Number(ppgH) || 1.5));
    const safePpgA = Math.max(0.3, Math.min(3.0, Number(ppgA) || 1.2));
    const momentumDelta = (recentPpgH - safePpgH) - (recentPpgA - safePpgA);
    const momCap = context === 'CUP_VARIANCE' ? 0.025 : 0.04;
    const momShift = Math.max(-momCap, Math.min(momCap, momentumDelta * 0.035));
    alphaH += momShift;
    alphaA -= momShift;
  }

  let lambdaH = mktLambdaH * Math.max(0.88, Math.min(1.12, alphaH)) * totalGoalsAlpha;
  let lambdaA = mktLambdaA * Math.max(0.88, Math.min(1.12, alphaA)) * totalGoalsAlpha;

  // Real Head-to-Head Bogey-Team Penalty (e.g. Sunderland 3W-1D-1L vs Newcastle in last 5 H2H)
  if (h2h?.bogeyAgainstHome) {
    lambdaH *= 0.91;
    lambdaA *= 1.09;
  } else if (h2h?.bogeyAgainstAway) {
    lambdaA *= 0.91;
    lambdaH *= 1.09;
  }

  // Signal 6: Rest & Haversine Travel Fatigue Adjustments (Engine 13)
  if (Number.isFinite(restHoursH) && restHoursH < 64) {
    lambdaH *= 0.92;
    lambdaA *= 1.06;
  }
  if (Number.isFinite(restHoursA) && restHoursA < 64) {
    lambdaA *= 0.92;
    lambdaH *= 1.06;
  }
  if (Number.isFinite(awayTravelKm) && awayTravelKm > 1500) {
    lambdaA *= 0.94;
    lambdaH *= 1.04;
  }

  // Context adjustments (Engine 2)
  if (context === 'CUP_VARIANCE') {
    lambdaH = lambdaH * 0.94 + lgAvg * 0.06;
    lambdaA = lambdaA * 0.94 + lgAvg * 0.06;
  } else if (context === 'FATIGUE') {
    lambdaH *= 0.91;
    lambdaA *= 1.06;
  }

  lambdaH = Number(Math.max(0.24, Math.min(3.6, lambdaH)).toFixed(2));
  lambdaA = Number(Math.max(0.22, Math.min(3.4, lambdaA)).toFixed(2));

  // 3. Evaluate final 8x8 Dixon-Coles Score Matrix + 5x5 Visual Heatmap
  const matrix = evaluateMatrix(lambdaH, lambdaA, base.rho);
  const scoreGrid = [];
  for (let h = 0; h <= 4; h++) {
    const row = [];
    for (let a = 0; a <= 4; a++) {
      const cell = matrix.scores.find((s) => s.h === h && s.a === a);
      row.push({ h, a, score: `${h}-${a}`, pct: Number(((cell?.prob || 0) * 100).toFixed(1)) });
    }
    scoreGrid.push(row);
  }
  matrix.scores.sort((x, y) => y.prob - x.prob);
  const topScores = matrix.scores.slice(0, 3).map((s) => ({
    score: s.score,
    pct: Number((s.prob * 100).toFixed(1)),
  }));

  const p1X = Math.min(0.985, matrix.pHome + matrix.pDraw);
  const pX2 = Math.min(0.985, matrix.pAway + matrix.pDraw);

  const totalLambda = lambdaH + lambdaA;
  const rawSum = Math.max(0.5, totalLambda);
  const goalTotalXg = mktTotalFromOU
    ? Number(Math.max(0.85, Math.min(5.2, mktTotalFromOU * totalGoalsAlpha)).toFixed(2))
    : Number(rawSum.toFixed(2));
  const goalLambdaH = Number(Math.max(0.18, goalTotalXg * (lambdaH / rawSum)).toFixed(2));
  const goalLambdaA = Number(Math.max(0.18, goalTotalXg * (lambdaA / rawSum)).toFixed(2));
  const goalMatrix = mktTotalFromOU ? evaluateMatrix(goalLambdaH, goalLambdaA, base.rho) : matrix;

  const p5mUnder05 = Math.exp(-totalLambda * (5 / 90) * 0.78);
  const p10mNoGoal = Math.exp(-totalLambda * (10 / 90) * 0.82);
  const p10mDraw = Math.min(0.96, p10mNoGoal + 0.005);

  return {
    lambdaH,
    lambdaA,
    totalXg: Number(totalLambda.toFixed(2)),
    goalTotalXg,
    goalLambdaH,
    goalLambdaA,
    marketTotalXg,
    hasMarketTotalOU: Boolean(mktTotalFromOU),
    marketBookieOdds,
    shinZ: shin.shinZ,
    hasRealGoalRates,
    scoreGrid,
    probs: {
      home: matrix.pHome,
      draw: matrix.pDraw,
      away: matrix.pAway,
      dc1X: p1X,
      dcX2: pX2,
      over05: matrix.pOver05,
      over15: matrix.pOver15,
      over25: matrix.pOver25,
      over35: matrix.pOver35,
      btts: matrix.pBtts,
      under05_5m: p5mUnder05,
      draw_10m: p10mDraw,
    },
    goalCalibratedProbs: {
      over15: goalMatrix.pOver15,
      over25: goalMatrix.pOver25,
      over35: goalMatrix.pOver35,
      homeO15: goalMatrix.pHomeO15,
      homeO25: goalMatrix.pHomeO25,
      homeO35: goalMatrix.pHomeO35,
      awayO15: goalMatrix.pAwayO15,
      awayO25: goalMatrix.pAwayO25,
      awayO35: goalMatrix.pAwayO35,
    },
    fairOdds: {
      home: Number((1 / Math.max(0.01, matrix.pHome)).toFixed(2)),
      draw: Number((1 / Math.max(0.01, matrix.pDraw)).toFixed(2)),
      away: Number((1 / Math.max(0.01, matrix.pAway)).toFixed(2)),
      dc1X: Number((1 / Math.max(0.01, p1X)).toFixed(2)),
      dcX2: Number((1 / Math.max(0.01, pX2)).toFixed(2)),
      over05: Number((1 / Math.max(0.01, matrix.pOver05)).toFixed(2)),
      over15: Number((1 / Math.max(0.01, matrix.pOver15)).toFixed(2)),
    },
    topScores,
  };
}

export function computeExpectedValue(modelProb, bookieOdd) {
  const p = Math.max(0.001, Math.min(0.999, Number(modelProb) || 0.5));
  const odd = Number(bookieOdd) || 1.01;
  const ev = p * odd - 1;
  return Number((ev * 100).toFixed(2));
}

// Quarter-Kelly staking capped at 3.0% bankroll per Engine 10; 0% when EV <= 0 or odd < 1.16
export function computeQuarterKellyStake(modelProb, bookieOdd, minOddFloor = 1.16) {
  const p = Math.max(0.001, Math.min(0.999, Number(modelProb) || 0.5));
  const odd = Number(bookieOdd) || 1.01;
  if (odd < minOddFloor) return 0;
  const b = odd - 1;
  if (b <= 0) return 0;
  const fullKelly = (b * p - (1 - p)) / b;
  if (fullKelly <= 0) return 0;
  const quarterKellyPct = fullKelly * 0.25 * 100;
  return Number(Math.min(3.0, Math.max(0.25, quarterKellyPct)).toFixed(2));
}

/**
 * Classifies Dixon-Coles EV % into actionable staking bands:
 * - NEGATIVE (<0%): Skip or wait for 15'–25' live drift
 * - THIN (0% to <3%): Thin edge (0% in Strict +5% mode)
 * - MODEST (+3% to <5%): Standard 1.0%–1.5% modest cap
 * - ACTIONABLE (≥+5%): Full Quarter-Kelly up to 3.0% cap
 */
export function classifyEvBand(evPct) {
  const e = Number(evPct) || 0;
  if (e >= 5.0) {
    return { id: 'ACTIONABLE', label: '≥ +5% EV · Full Q-Kelly', maxCap: 3.0, tone: 'emerald' };
  }
  if (e >= 3.0) {
    return { id: 'MODEST', label: '+3–5% EV · Modest (1–1.5%)', maxCap: 1.5, tone: 'sky' };
  }
  if (e > 0) {
    return { id: 'THIN', label: '+0–3% EV · Thin Edge', maxCap: 1.5, tone: 'amber' };
  }
  return { id: 'NEGATIVE', label: '< 0% EV · Wait 15–25m Live', maxCap: 0, tone: 'rose' };
}

export function computeClvPct(tipOdd, closingOdd) {
  const t = Number(tipOdd);
  const c = Number(closingOdd);
  if (!Number.isFinite(t) || !Number.isFinite(c) || t <= 1 || c <= 1) return null;
  return Number((((t / c) - 1) * 100).toFixed(2));
}

export function computeBrierScore(entries = []) {
  const valid = entries.filter(
    (e) =>
      (e.status === 'WON' || e.status === 'LOST') &&
      Number.isFinite(Number(e.modelProb)) &&
      Number(e.modelProb) > 0 &&
      Number(e.modelProb) <= 1
  );
  if (!valid.length) return null;
  const sumSq = valid.reduce((acc, e) => {
    const y = e.status === 'WON' ? 1 : 0;
    const p = Number(e.modelProb);
    return acc + Math.pow(p - y, 2);
  }, 0);
  return Number((sumSq / valid.length).toFixed(4));
}

// Bivariate Poisson Half-Split Model for "Highest Scoring Half: 2nd Half (2H > 1H)"
export function computeHalfSplitModel(totalXg, hasAnchorClub = false, isCore100 = false) {
  const total = Math.max(1.2, Math.min(4.8, Number(totalXg) || 2.4));
  // Standard football sees ~43% goals in 1H / 57% in 2H; slow-1H / strong-2H anchor clubs shift to ~37-39% 1H / 61-63% 2H
  const share1H = isCore100 ? 0.365 : hasAnchorClub ? 0.385 : 0.43;
  const lambda1H = Number((total * share1H).toFixed(2));
  const lambda2H = Number((total * (1 - share1H)).toFixed(2));

  let p2HHigher = 0;
  let pEqual = 0;
  let p1HHigher = 0;

  for (let g1 = 0; g1 <= 7; g1++) {
    const pg1 = poissonPmf(g1, lambda1H);
    for (let g2 = 0; g2 <= 7; g2++) {
      const p = pg1 * poissonPmf(g2, lambda2H);
      if (g2 > g1) p2HHigher += p;
      else if (g2 === g1) pEqual += p;
      else p1HHigher += p;
    }
  }

  const norm = p2HHigher + pEqual + p1HHigher || 1;
  p2HHigher /= norm;
  pEqual /= norm;
  p1HHigher /= norm;

  const p2HOver05 = 1 - Math.exp(-lambda2H);
  const p1HUnder05 = Math.exp(-lambda1H);

  return {
    lambda1H,
    lambda2H,
    prob2HHigherPct: Number((p2HHigher * 100).toFixed(1)),
    probEqualPct: Number((pEqual * 100).toFixed(1)),
    prob1HHigherPct: Number((p1HHigher * 100).toFixed(1)),
    prob2HOver05Pct: Number((p2HOver05 * 100).toFixed(1)),
    prob1HUnder05Pct: Number((p1HUnder05 * 100).toFixed(1)),
    fairOdd2HHigher: Number((1 / Math.max(0.05, p2HHigher)).toFixed(2)),
    fairOdd2HOver05: Number((1 / Math.max(0.05, p2HOver05)).toFixed(2)),
  };
}
