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
  let pBtts = 0;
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
    if (s.h > s.a) pHome += np;
    else if (s.h === s.a) pDraw += np;
    else pAway += np;
    if (s.h + s.a >= 1) pOver05 += np;
    if (s.h + s.a >= 2) pOver15 += np;
    if (s.h + s.a >= 3) pOver25 += np;
    if (s.h >= 1 && s.a >= 1) pBtts += np;
  }

  return { pHome, pDraw, pAway, pOver05, pOver15, pOver25, pBtts, scores };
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

export function computeDixonColesModel({
  leagueId,
  o1 = 2.1,
  ox = 3.1,
  o2 = 3.5,
  ppgH = 1.6,
  ppgA = 1.25,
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

  const { mktLambdaH, mktLambdaA } = solveMarketImpliedLambdas(
    mktP1,
    mktPX,
    mktP2,
    lgAvg * 2.0,
    base.rho
  );

  // 2. Fundamental Alpha Signal (Observed GF/GA + PPG Form Gap vs Market Implied Strength)
  let hasRealGoalRates = false;
  let alphaH = 1.0;
  let alphaA = 1.0;

  if (
    Number.isFinite(gfPerGameH) &&
    Number.isFinite(gaPerGameH) &&
    Number.isFinite(gfPerGameA) &&
    Number.isFinite(gaPerGameA) &&
    gfPerGameH >= 0 &&
    gfPerGameA >= 0
  ) {
    hasRealGoalRates = true;
    // Compare observed goal superiority against market baseline
    const obsNetH = (gfPerGameH - gaPerGameH) - (gfPerGameA - gaPerGameA);
    const mktNetH = mktLambdaH - mktLambdaA;
    // Bounded fundamental alpha adjustment (±14% max on λ to avoid cross-tier cup distortions)
    const cap = context === 'CUP_VARIANCE' ? 0.06 : 0.14;
    const netDelta = Math.max(-cap, Math.min(cap, (obsNetH - mktNetH) * 0.09));
    alphaH += netDelta;
    alphaA -= netDelta;
  }

  // PPG Form Superiority Alpha (captures strong recent dominance like Arsenal 2.42 vs 1.67 or Newcastle 1.33 vs 0.67)
  const safePpgH = Math.max(0.3, Math.min(3.0, Number(ppgH) || 1.5));
  const safePpgA = Math.max(0.3, Math.min(3.0, Number(ppgA) || 1.2));
  const ppgGap = safePpgH - safePpgA; // positive favors Home, negative favors Away
  const ppgCap = context === 'CUP_VARIANCE' ? 0.05 : 0.13;
  const ppgShift = Math.max(-ppgCap, Math.min(ppgCap, ppgGap * 0.095));
  alphaH += ppgShift;
  alphaA -= ppgShift;

  let lambdaH = mktLambdaH * Math.max(0.76, Math.min(1.26, alphaH));
  let lambdaA = mktLambdaA * Math.max(0.76, Math.min(1.26, alphaA));

  // Elite clash home-fortress protection when both verified targets meet
  if (bothVerified) {
    lambdaH *= 1.05;
    lambdaA *= 0.95;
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
  const p5mUnder05 = Math.exp(-totalLambda * (5 / 90) * 0.78);
  const p10mNoGoal = Math.exp(-totalLambda * (10 / 90) * 0.82);
  const p10mDraw = Math.min(0.96, p10mNoGoal + 0.005);

  return {
    lambdaH,
    lambdaA,
    totalXg: Number(totalLambda.toFixed(2)),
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
      btts: matrix.pBtts,
      under05_5m: p5mUnder05,
      draw_10m: p10mDraw,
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

// Exact Half-Split Poisson Model for "1st Half Result OR Match Result — Draw (HT X or FT X)"
// Uses Inclusion-Exclusion: P(HT=X ∪ FT=X) = P(1H=X) + P(FT=X) - P(1H=X) * P(2H=X)
export function computeHtFtDrawModel({
  lambdaH,
  lambdaA,
  isTier1HtDraw = false,
  isTier2FtDraw = false,
  isSlowStart = false,
}) {
  const lH = Math.max(0.25, Math.min(3.4, Number(lambdaH) || 1.05));
  const lA = Math.max(0.25, Math.min(3.4, Number(lambdaA) || 0.95));

  // Bounded 1H goal-share calibration (prevents naive 90% streak overfitting while capturing slow-1H tempo)
  const share1H = isTier1HtDraw ? 0.395 : isSlowStart || isTier2FtDraw ? 0.42 : 0.44;
  const h1 = lH * share1H;
  const a1 = lA * share1H;
  const h2 = lH * (1 - share1H);
  const a2 = lA * (1 - share1H);

  const halfDrawProb = (lam1, lam2, dcBoost = 1.04) => {
    let pDraw = 0;
    let total = 0;
    for (let x = 0; x <= 6; x++) {
      const px = poissonPmf(x, lam1);
      for (let y = 0; y <= 6; y++) {
        let p = px * poissonPmf(y, lam2);
        if (x === 0 && y === 0) p *= dcBoost;
        else if (x === 1 && y === 1) p *= 1.02;
        total += p;
        if (x === y) pDraw += p;
      }
    }
    return pDraw / (total || 1);
  };

  let p1HDraw = halfDrawProb(h1, a1, isTier1HtDraw ? 1.07 : 1.04);
  const p2HDraw = halfDrawProb(h2, a2, isTier2FtDraw ? 1.06 : 1.03);
  let pFtDraw = evaluateMatrix(lH, lA, isTier2FtDraw ? -0.1 : -0.07).pDraw;

  // Modest bounded empirical anchor adjustment (+2.5% max on 1H/FT draw) to respect mean-reversion
  if (isTier1HtDraw) p1HDraw = Math.min(0.68, p1HDraw + 0.025);
  if (isTier2FtDraw) pFtDraw = Math.min(0.42, pFtDraw + 0.025);

  const pBothDraw = p1HDraw * p2HDraw;
  const pHtOrFtDraw = Math.max(0.2, Math.min(0.76, p1HDraw + pFtDraw - pBothDraw));
  const pSecondHalfEqualizerRescue = Math.max(0, pFtDraw - pBothDraw);

  const fairOdd1HDraw = Number((1 / Math.max(0.05, p1HDraw)).toFixed(2));
  const fairOddFtDraw = Number((1 / Math.max(0.05, pFtDraw)).toFixed(2));
  const fairOddHtOrFtDraw = Number((1 / Math.max(0.05, pHtOrFtDraw)).toFixed(2));

  return {
    prob1HDrawPct: Number((p1HDraw * 100).toFixed(1)),
    probFtDrawPct: Number((pFtDraw * 100).toFixed(1)),
    probHtOrFtDrawPct: Number((pHtOrFtDraw * 100).toFixed(1)),
    rescueEdgePct: Number((pSecondHalfEqualizerRescue * 100).toFixed(1)),
    fairOdd1HDraw,
    fairOddFtDraw,
    fairOddHtOrFtDraw,
    estOdd1HDraw: Number(Math.max(1.55, fairOdd1HDraw * 0.96).toFixed(2)),
    estOddHtOrFtDraw: Number(Math.max(1.38, fairOddHtOrFtDraw * 0.96).toFixed(2)),
    targetOdd1HDraw: Number(Math.max(1.75, fairOdd1HDraw * 1.03).toFixed(2)),
    targetOddHtOrFtDraw: Number(Math.max(1.45, fairOddHtOrFtDraw * 1.03).toFixed(2)),
  };
}
