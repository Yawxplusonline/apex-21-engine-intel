// Quantitative Football Modeling Core:
// - Dixon-Coles Bivariate Poisson Goal Model (8x8 score matrix)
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

// League-specific baseline goals per team per game & home advantage factor
const LEAGUE_GOAL_BASELINES = {
  denmark2: { avgGoals: 1.52, homeAdv: 1.10, rho: -0.04 },
  argentina: { avgGoals: 1.12, homeAdv: 1.15, rho: -0.08 },
  argentina_nac: { avgGoals: 1.02, homeAdv: 1.16, rho: -0.09 },
  morocco: { avgGoals: 1.08, homeAdv: 1.15, rho: -0.08 },
  algeria: { avgGoals: 1.04, homeAdv: 1.16, rho: -0.09 },
  egypt: { avgGoals: 1.10, homeAdv: 1.14, rho: -0.08 },
  iran: { avgGoals: 1.02, homeAdv: 1.15, rho: -0.09 },
  southafrica: { avgGoals: 1.06, homeAdv: 1.13, rho: -0.08 },
  ghana: { avgGoals: 1.05, homeAdv: 1.18, rho: -0.08 },
  ethiopia: { avgGoals: 1.08, homeAdv: 1.15, rho: -0.08 },
  senegal: { avgGoals: 0.98, homeAdv: 1.14, rho: -0.09 },
  mali: { avgGoals: 1.00, homeAdv: 1.14, rho: -0.09 },
  kenya: { avgGoals: 1.04, homeAdv: 1.13, rho: -0.08 },
  cafcc: { avgGoals: 1.16, homeAdv: 1.18, rho: -0.07 },
  afcon: { avgGoals: 1.12, homeAdv: 1.10, rho: -0.07 },
  afc2: { avgGoals: 1.32, homeAdv: 1.13, rho: -0.06 },
  verified: { avgGoals: 1.44, homeAdv: 1.13, rho: -0.05 },
};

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
  context = 'OPTIMAL',
  bothVerified = false,
}) {
  const base = LEAGUE_GOAL_BASELINES[leagueId] || { avgGoals: 1.22, homeAdv: 1.12, rho: -0.06 };
  const lgAvg = base.avgGoals;

  // 1. Market-Implied Strength Prior (eliminates cross-division cup hallucinations like 2nd-tier Hertha vs Bayern)
  const invSum = 1 / o1 + 1 / ox + 1 / o2;
  const mktP1 = (1 / o1) / invSum;
  const mktP2 = (1 / o2) / invSum;
  // Market dominance delta in [-1, +1]
  const mktDelta = Math.max(-0.88, Math.min(0.88, mktP1 - mktP2));
  const mktTotalGoals = lgAvg * 2.08;
  const mktLambdaH = Math.max(0.32, mktTotalGoals * (0.52 + mktDelta * 0.42));
  const mktLambdaA = Math.max(0.28, mktTotalGoals * (0.48 - mktDelta * 0.42));

  // 2. Observed Fundamental Attack/Defense Strength (Standings + Last-5 Form)
  let attH;
  let defH;
  let attA;
  let defA;
  let hasRealGoalRates = false;

  if (
    Number.isFinite(gfPerGameH) &&
    Number.isFinite(gaPerGameH) &&
    Number.isFinite(gfPerGameA) &&
    Number.isFinite(gaPerGameA) &&
    gfPerGameH >= 0 &&
    gfPerGameA >= 0
  ) {
    hasRealGoalRates = true;
    const regGfH = 0.7 * gfPerGameH + 0.3 * lgAvg;
    const regGaH = 0.7 * gaPerGameH + 0.3 * lgAvg;
    const regGfA = 0.7 * gfPerGameA + 0.3 * lgAvg;
    const regGaA = 0.7 * gaPerGameA + 0.3 * lgAvg;

    attH = Math.max(0.45, Math.min(2.35, regGfH / lgAvg));
    defH = Math.max(0.45, Math.min(2.1, regGaH / lgAvg));
    attA = Math.max(0.45, Math.min(2.35, regGfA / lgAvg));
    defA = Math.max(0.45, Math.min(2.1, regGaA / lgAvg));
  } else {
    const safePpgH = Math.max(0.3, Math.min(3.0, Number(ppgH) || 1.5));
    const safePpgA = Math.max(0.3, Math.min(3.0, Number(ppgA) || 1.2));
    const xgBoost = Math.max(-0.4, Math.min(0.4, (Number(xgDiffH) || 0) * 0.14));

    attH = Math.max(0.55, Math.min(2.1, 0.72 + (safePpgH / 3.0) * 0.72 + xgBoost));
    defH = Math.max(0.55, Math.min(1.85, 1.38 - (safePpgH / 3.0) * 0.58 - xgBoost * 0.5));
    attA = Math.max(0.5, Math.min(2.05, 0.70 + (safePpgA / 3.0) * 0.72 - xgBoost * 0.5));
    defA = Math.max(0.55, Math.min(1.9, 1.40 - (safePpgA / 3.0) * 0.58 + xgBoost * 0.4));
  }

  const statLambdaH = lgAvg * attH * defA * base.homeAdv;
  const statLambdaA = lgAvg * attA * defH * (bothVerified ? 0.94 : 1.0);

  // 3. Bayesian Shrinkage Blend: 72% Market Prior + 28% Fundamental Stats (80/20 on cross-tier Cup ties)
  const marketWeight = context === 'CUP_VARIANCE' ? 0.84 : hasRealGoalRates ? 0.68 : 0.74;
  const statWeight = 1 - marketWeight;

  let lambdaH = marketWeight * mktLambdaH + statWeight * statLambdaH;
  let lambdaA = marketWeight * mktLambdaA + statWeight * statLambdaA;

  // Rest / Turnaround fatigue adjustments (Engine 13)
  if (Number.isFinite(restHoursH) && restHoursH < 64) {
    lambdaH *= 0.92;
    lambdaA *= 1.07;
  }
  if (Number.isFinite(restHoursA) && restHoursA < 64) {
    lambdaA *= 0.91;
    lambdaH *= 1.07;
  }

  // Cup rotation / dead-rubber mean-reversion damping (Engine 2)
  if (context === 'CUP_VARIANCE') {
    lambdaH = lambdaH * 0.9 + lgAvg * 0.1;
    lambdaA = lambdaA * 0.9 + lgAvg * 0.1;
  } else if (context === 'FATIGUE') {
    lambdaH *= 0.9;
    lambdaA *= 1.06;
  }

  lambdaH = Number(Math.max(0.28, Math.min(3.6, lambdaH)).toFixed(2));
  lambdaA = Number(Math.max(0.24, Math.min(3.4, lambdaA)).toFixed(2));

  // Build 8x8 Dixon-Coles bivariate score probability matrix
  let totalProb = 0;
  const scoreProbs = [];
  for (let h = 0; h <= 7; h++) {
    for (let a = 0; a <= 7; a++) {
      const p =
        poissonPmf(h, lambdaH) *
        poissonPmf(a, lambdaA) *
        dixonColesTau(h, a, lambdaH, lambdaA, base.rho);
      totalProb += p;
      scoreProbs.push({ h, a, p });
    }
  }

  let pHome = 0;
  let pDraw = 0;
  let pAway = 0;
  let pOver15 = 0;
  let pOver25 = 0;
  let pBtts = 0;

  const normalizedScores = scoreProbs.map(({ h, a, p }) => {
    const np = p / (totalProb || 1);
    if (h > a) pHome += np;
    else if (h === a) pDraw += np;
    else pAway += np;
    if (h + a >= 2) pOver15 += np;
    if (h + a >= 3) pOver25 += np;
    if (h >= 1 && a >= 1) pBtts += np;
    return { score: `${h}-${a}`, prob: np };
  });

  normalizedScores.sort((x, y) => y.prob - x.prob);
  const topScores = normalizedScores.slice(0, 3).map((s) => ({
    score: s.score,
    pct: Number((s.prob * 100).toFixed(1)),
  }));

  const p1X = Math.min(0.985, pHome + pDraw);
  const pX2 = Math.min(0.985, pAway + pDraw);

  // Early-window Poisson goal-free probabilities (00:00–04:59 = 5/90; 00:00–09:59 = 10/90)
  // Empirical early-minute intensity factor ~0.78 in slow-start football (teams probe cautiously)
  const totalLambda = lambdaH + lambdaA;
  const p5mUnder05 = Math.exp(-totalLambda * (5 / 90) * 0.78);
  const p10mNoGoal = Math.exp(-totalLambda * (10 / 90) * 0.82);
  // 10-min Draw includes 0-0 plus rare 1-1 (~0.5%)
  const p10mDraw = Math.min(0.96, p10mNoGoal + 0.005);

  return {
    lambdaH,
    lambdaA,
    totalXg: Number(totalLambda.toFixed(2)),
    hasRealGoalRates,
    probs: {
      home: pHome,
      draw: pDraw,
      away: pAway,
      dc1X: p1X,
      dcX2: pX2,
      over15: pOver15,
      over25: pOver25,
      btts: pBtts,
      under05_5m: p5mUnder05,
      draw_10m: p10mDraw,
    },
    fairOdds: {
      home: Number((1 / Math.max(0.01, pHome)).toFixed(2)),
      draw: Number((1 / Math.max(0.01, pDraw)).toFixed(2)),
      away: Number((1 / Math.max(0.01, pAway)).toFixed(2)),
      dc1X: Number((1 / Math.max(0.01, p1X)).toFixed(2)),
      dcX2: Number((1 / Math.max(0.01, pX2)).toFixed(2)),
      over15: Number((1 / Math.max(0.01, pOver15)).toFixed(2)),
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
