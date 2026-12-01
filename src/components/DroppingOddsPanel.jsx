import React, { useMemo, useState } from 'react';
import { Activity, AlertTriangle, ShieldCheck, TrendingDown, TrendingUp } from 'lucide-react';
import { classifySteamForensics } from '../engine/analyzer.js';
import { computeExpectedValue, computeQuarterKellyStake } from '../engine/quant.js';

const TONE_BOX = {
  emerald: 'border-emerald-500/45 bg-emerald-500/10 text-emerald-200',
  amber: 'border-amber-500/45 bg-amber-500/10 text-amber-200',
  rose: 'border-rose-500/50 bg-rose-500/15 text-rose-200',
  slate: 'border-slate-800 bg-slate-950/85 text-slate-200',
};

const TONE_PILL = {
  emerald: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300',
  amber: 'bg-amber-500/20 border-amber-400/50 text-amber-300',
  rose: 'bg-rose-500/20 border-rose-400/50 text-rose-200',
  slate: 'bg-slate-800 border-slate-700 text-slate-300',
};

export function DroppingOddsPanel({
  pool,
  selectedId,
  onSelect,
  onPulseTick,
  bankrollNum = 1000,
}) {
  const cur = pool.find((m) => m.id === selectedId) || pool[0] || null;

  // Interactive Live Steam Forensic Checker state (for any Betwinner / Football.com sudden drop)
  const [checkerMarket, setCheckerMarket] = useState('ML'); // 'ML' (≥20% crash) | 'DC' (≥12% crash)
  const [checkerOpen, setCheckerOpen] = useState('');
  const [checkerLive, setCheckerLive] = useState('');
  const [checkerMins, setCheckerMins] = useState('15');
  const [checkerLeagueTier, setCheckerLeagueTier] = useState('LOWER'); // 'LOWER' | 'GIANT'
  const [checkerLocked, setCheckerLocked] = useState(false);

  const prob1 = cur ? Math.round((cur.entropy?.probs?.[0] || 0.34) * 100) : 34;
  const probX = cur ? Math.round((cur.entropy?.probs?.[1] || 0.33) * 100) : 33;
  const prob2 = Math.max(0, 100 - prob1 - probX);

  const sf = cur?.steamForensics || null;
  const st = cur?.steamTelemetry || null;

  const checkerResult = useMemo(() => {
    const o = parseFloat(checkerOpen);
    const l = parseFloat(checkerLive);
    if (!Number.isFinite(o) || o <= 1.01 || !Number.isFinite(l) || l <= 1.005) return null;

    const mins = Math.max(1, parseInt(checkerMins, 10) || 15);
    const isDc = checkerMarket === 'DC';

    // Estimate residual fair probability from pre-crash vig-free opening baseline plus partial sharp info weight
    const openImplied = (1 / o) * 0.945;
    const liveImplied = (1 / l) * 0.945;
    const rawDrop = ((o - l) / o) * 100;
    // If drop is crashed bottom (≥20% ML / ≥12% DC), market usually over-adjusts past true fair prob
    const infoWeight = rawDrop >= (isDc ? 12 : 20) ? 0.55 : mins <= 25 ? 0.85 : 0.45;
    const estTrueProb = Math.min(0.95, Math.max(0.08, openImplied + (liveImplied - openImplied) * infoWeight));
    const estEv = computeExpectedValue(estTrueProb, l);

    const forensic = classifySteamForensics({
      openOdd: o,
      liveOdd: l,
      dropMinutes: mins,
      matchName: checkerLeagueTier === 'GIANT' ? 'Real Madrid vs Opponent' : 'Mid-Tier League Fixture',
      leagueId: checkerLeagueTier === 'LOWER' ? 'algeria' : 'verified',
      minsToKo: mins <= 20 ? 70 : 12,
      isDoubleChance: isDc,
      marketLocked: checkerLocked,
      evPct: estEv,
    });

    const kellyPct =
      forensic.isCrashedBottom || forensic.code === 'RLM_TRAP'
        ? 0
        : computeQuarterKellyStake(estTrueProb, l, 1.16);
    const stakeUnits = Number(((bankrollNum * kellyPct) / 100).toFixed(1));

    return {
      forensic,
      estTrueProbPct: Number((estTrueProb * 100).toFixed(1)),
      estEv,
      kellyPct,
      stakeUnits,
    };
  }, [checkerOpen, checkerLive, checkerMins, checkerMarket, checkerLeagueTier, checkerLocked, bankrollNum]);

  return (
    <section id="engine5-section" className="glass-panel rounded-2xl p-5 space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
            </span>
            <h2 className="text-sm font-extrabold uppercase tracking-wide text-white">
              Engine 5 · Smart Money vs. Public Hype &amp; Steam Forensics Monitor
            </h2>
            <span className="rounded-full border border-rose-500/35 bg-rose-500/10 px-2 py-0.5 text-[10px] font-bold text-rose-300">
              NEVER BUY AT BOTTOM (≥20% ML / ≥12% DC GUARD)
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Tracks live 5–20 min drop velocity, separates <span className="text-emerald-300 font-semibold">real syndicate smart money</span> from{' '}
            <span className="text-amber-300 font-semibold">casual public hype</span>, blocks <span className="text-rose-300 font-semibold">crashed-bottom traps</span>, and flags contrarian `1X/X2` over-adjustments.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={cur ? cur.id : ''}
            onChange={(e) => onSelect(e.target.value)}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-emerald-400 focus:outline-none max-w-xs"
          >
            {pool.map((m) => (
              <option key={m.id} value={m.id}>
                {m.match} ({m.leagueLabel})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={onPulseTick}
            disabled={!cur}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500/20 border border-sky-400/40 px-3.5 py-2 text-xs font-bold text-sky-300 transition hover:bg-sky-500/30 disabled:opacity-50 cursor-pointer"
          >
            <Activity className="h-3.5 w-3.5" />
            Pulse Live Odds Tick
          </button>
        </div>
      </div>

      {!cur ? (
        <p className="text-xs text-slate-400">No fixtures loaded in monitor.</p>
      ) : (
        <div className="space-y-3.5">
          {/* 4-Card KPI Telemetry */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
            <div className="rounded-xl border border-slate-800 bg-slate-950/85 p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Recommended Market
              </p>
              <p className="num-tabular mt-1.5 text-base font-black text-emerald-300">
                {cur.pick} @ {Number(cur.pickOdd).toFixed(2)}
              </p>
              <p className="num-tabular mt-0.5 text-[11px] text-slate-400">
                Vig-Free Implied:{' '}
                <span className="text-slate-200 font-semibold">{cur.vigFreePickProb}%</span>
              </p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950/85 p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Opening → Live &amp; Velocity
              </p>
              <p className="num-tabular mt-1.5 text-base font-black text-white">
                {Number(cur.openPickOdd).toFixed(2)} → {Number(cur.pickOdd).toFixed(2)}
              </p>
              <p className="num-tabular mt-0.5 text-[11px] text-slate-400">
                {st
                  ? `20m Vel: ${st.velocity20mDropPct >= 0 ? '−' : '+'}${Math.abs(st.velocity20mDropPct)}% (${st.tickCount} tick${st.tickCount === 1 ? '' : 's'})`
                  : `1X2: ${cur.o1.toFixed(2)} / ${cur.ox.toFixed(2)} / ${cur.o2.toFixed(2)}`}
              </p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950/85 p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Steam Delta &amp; Regime
              </p>
              <p
                className={`num-tabular mt-1.5 flex items-center gap-1 text-base font-black ${
                  sf?.isCrashedBottom || cur.steamPct < -2.5
                    ? 'text-rose-300'
                    : cur.steamPct >= 3.0
                    ? 'text-emerald-300'
                    : 'text-sky-300'
                }`}
              >
                {cur.steamPct >= 0 ? (
                  <TrendingDown className="h-4 w-4" />
                ) : (
                  <TrendingUp className="h-4 w-4" />
                )}
                {cur.steamPct >= 0 ? '−' : '+'}
                {Math.abs(cur.steamPct)}%
              </p>
              <p className="mt-0.5 text-[10px] font-bold text-slate-300 truncate">
                {sf ? sf.badge : 'Normal Liquidity Flow'}
              </p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950/85 p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Bookmaker Overround
              </p>
              <p
                className={`num-tabular mt-1.5 text-base font-black ${
                  cur.overround <= 108 ? 'text-sky-300' : 'text-amber-300'
                }`}
              >
                {cur.overround}%
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                {cur.overround <= 108 ? 'Clean Margin (≤108%)' : 'High Juice Alert (>108%)'}
              </p>
            </div>
          </div>

          {/* Active Match Steam Forensics Verdict Box */}
          {sf && (
            <div className={`rounded-xl border p-3 text-xs space-y-1.5 ${TONE_BOX[sf.tone] || TONE_BOX.slate}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className={`rounded-md border px-2 py-0.5 text-[10px] font-black ${TONE_PILL[sf.tone] || TONE_PILL.slate}`}>
                  {sf.badge}
                </span>
                <span className="text-[10px] text-slate-400">
                  {sf.isLowerOrSystemLeague ? 'System/Mid-Tier League (Low Public Noise)' : sf.isPublicGiant ? 'High-Profile Public Club' : 'Standard Liquidity'}
                  {sf.marketLocked ? ' · 🔒 Market Lock Jump Detected' : ''}
                </span>
              </div>
              <p className="text-[11px] text-slate-200 leading-snug">
                <strong className="text-white">Behind-the-Scenes Signal:</strong> {sf.causeGuess}
              </p>
              <p className="text-[11px] text-slate-300 leading-snug">
                <strong className="text-white">Execution Rule:</strong> {sf.actionAdvice}
              </p>
              {sf.contrarianHint && (
                <p className="rounded-lg border border-sky-400/40 bg-sky-500/15 px-2.5 py-1 text-[11px] font-extrabold text-sky-200">
                  {sf.contrarianHint}
                </p>
              )}
            </div>
          )}

          {/* 4-Clue Smart Money vs. Public Hype Reference Strip */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4 text-[10.5px]">
            <div className="rounded-xl border border-slate-800/90 bg-slate-950/80 p-2.5">
              <p className="font-extrabold text-emerald-300">1 · Speed (5–20m vs 24–48h)</p>
              <p className="mt-0.5 text-slate-400">
                <strong className="text-white">Smart:</strong> Violent 5–20m plunge across books.{' '}
                <strong className="text-amber-300">Noise:</strong> Slow 24–48h drift.
              </p>
            </div>
            <div className="rounded-xl border border-slate-800/90 bg-slate-950/80 p-2.5">
              <p className="font-extrabold text-sky-300">2 · League Liquidity Profile</p>
              <p className="mt-0.5 text-slate-400">
                <strong className="text-white">Smart:</strong> Mid/lower-tier &amp; system leagues.{' '}
                <strong className="text-amber-300">Noise:</strong> Televised giants (Real/Arsenal/Al-Hilal).
              </p>
            </div>
            <div className="rounded-xl border border-slate-800/90 bg-slate-950/80 p-2.5">
              <p className="font-extrabold text-violet-300">3 · Pre-KO Timing Window</p>
              <p className="mt-0.5 text-slate-400">
                <strong className="text-white">Smart:</strong> Early morning limits or T-60–90m XI leak.{' '}
                <strong className="text-amber-300">Noise:</strong> Last 15m weekend accas.
              </p>
            </div>
            <div className="rounded-xl border border-slate-800/90 bg-slate-950/80 p-2.5">
              <p className="font-extrabold text-rose-300">4 · Lock Reaction &amp; Bottom Cap</p>
              <p className="mt-0.5 text-slate-400">
                <strong className="text-white">Smart:</strong> Market suspends/locks then drops.{' '}
                <strong className="text-rose-300">Rule:</strong> ≥20% ML drop → DO NOT CHASE!
              </p>
            </div>
          </div>

          {/* Interactive Live Steam Forensic Checker (Any Betwinner / Football.com Drop) */}
          <div className="rounded-xl border border-sky-500/35 bg-slate-950/90 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-black text-sky-300 flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                Live Steam Forensic Checker — Spot Smart Money vs. Public Noise vs. Crashed Bottom
              </p>
              <span className="text-[10px] text-slate-400">
                Enter any sudden Betwinner / Football.com price drop
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-6 text-[11px]">
              <label className="flex flex-col gap-1 text-slate-400">
                <span className="text-[10px] font-bold">Market</span>
                <select
                  value={checkerMarket}
                  onChange={(e) => setCheckerMarket(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 font-bold text-white focus:border-sky-400 focus:outline-none"
                >
                  <option value="ML">Straight Win (≥20% cap)</option>
                  <option value="DC">1X / X2 (≥12% cap)</option>
                </select>
              </label>

              <label className="flex flex-col gap-1 text-slate-400">
                <span className="text-[10px] font-bold">Opening Odd</span>
                <input
                  type="number"
                  step="0.01"
                  min="1.05"
                  placeholder="2.10"
                  value={checkerOpen}
                  onChange={(e) => setCheckerOpen(e.target.value)}
                  className="num-tabular rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 font-bold text-white focus:border-sky-400 focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1 text-slate-400">
                <span className="text-[10px] font-bold">Current Live Odd</span>
                <input
                  type="number"
                  step="0.01"
                  min="1.01"
                  placeholder="1.65"
                  value={checkerLive}
                  onChange={(e) => setCheckerLive(e.target.value)}
                  className="num-tabular rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 font-bold text-white focus:border-sky-400 focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1 text-slate-400">
                <span className="text-[10px] font-bold">Drop Window (min)</span>
                <input
                  type="number"
                  min="1"
                  max="2880"
                  value={checkerMins}
                  onChange={(e) => setCheckerMins(e.target.value)}
                  className="num-tabular rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 font-bold text-white focus:border-sky-400 focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1 text-slate-400">
                <span className="text-[10px] font-bold">League Tier</span>
                <select
                  value={checkerLeagueTier}
                  onChange={(e) => setCheckerLeagueTier(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 font-bold text-white focus:border-sky-400 focus:outline-none"
                >
                  <option value="LOWER">Mid / Lower League</option>
                  <option value="GIANT">Famous Giant Club</option>
                </select>
              </label>

              <label className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 self-end text-[10px] font-bold text-slate-300 cursor-pointer h-[34px]">
                <input
                  type="checkbox"
                  checked={checkerLocked}
                  onChange={(e) => setCheckerLocked(e.target.checked)}
                  className="accent-sky-400"
                />
                <span>Market Locked?</span>
              </label>
            </div>

            {checkerResult && (
              <div
                className={`rounded-xl border p-3 text-xs space-y-1.5 ${
                  TONE_BOX[checkerResult.forensic.tone] || TONE_BOX.slate
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-black inline-flex items-center gap-1.5">
                    {checkerResult.forensic.isCrashedBottom && (
                      <AlertTriangle className="h-4 w-4 text-rose-300 shrink-0" />
                    )}
                    {checkerResult.forensic.badge}
                  </span>
                  <span className="num-tabular rounded-lg bg-slate-950/80 border border-slate-700 px-2.5 py-0.5 text-[11px] font-black text-white">
                    {checkerResult.forensic.isCrashedBottom
                      ? '0% Stake — DO NOT BUY AT BOTTOM'
                      : checkerResult.kellyPct > 0
                      ? `Residual EV ${checkerResult.estEv >= 0 ? '+' : ''}${checkerResult.estEv}% · Quarter-Kelly ${checkerResult.kellyPct}% (${checkerResult.stakeUnits}u)`
                      : `Residual EV ${checkerResult.estEv >= 0 ? '+' : ''}${checkerResult.estEv}% · 0% (Skip / Wait)`}
                  </span>
                </div>
                <p className="text-[11px] text-slate-200">
                  <strong>Diagnosis:</strong> {checkerResult.forensic.causeGuess}
                </p>
                <p className="text-[11px] text-slate-300">
                  <strong>Action:</strong> {checkerResult.forensic.actionAdvice}
                </p>
              </div>
            )}
          </div>

          {/* Visual Vig-Free Probability Distribution Bar */}
          <div className="rounded-xl border border-slate-800/80 bg-slate-950/75 p-3 space-y-2">
            <div className="num-tabular flex items-center justify-between text-[11px] font-semibold">
              <span className="text-emerald-300">Home (1): {prob1}%</span>
              <span className="text-slate-300">Draw (X): {probX}%</span>
              <span className="text-sky-300">Away (2): {prob2}%</span>
            </div>
            <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-900">
              <div className="bg-emerald-500 transition-all duration-500" style={{ width: `${prob1}%` }} />
              <div className="bg-slate-500 transition-all duration-500" style={{ width: `${probX}%` }} />
              <div className="bg-sky-500 transition-all duration-500" style={{ width: `${prob2}%` }} />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
