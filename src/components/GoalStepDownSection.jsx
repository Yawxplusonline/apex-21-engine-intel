import React, { useState } from 'react';
import { Flame, ShieldCheck } from 'lucide-react';
import {
  ELITE_STREAK_CLUBS,
  OVER_05_STEPDOWN_CLUBS,
  OVER_15_STEPDOWN_CLUBS,
} from '../engine/constants.js';
import { getMatchPhase } from '../engine/analyzer.js';
import { computeExpectedValue, computeQuarterKellyStake } from '../engine/quant.js';

export function GoalStepDownSection({
  todayMatches,
  tomorrowMatches,
  nowMs,
  bankrollNum = 1000,
  liveOddOverrides = {},
  onLiveOddChange,
  onInspect,
}) {
  const [dayScope, setDayScope] = useState('TOMORROW');
  const [marketFilter, setMarketFilter] = useState('ALL');
  const [showWatchlist, setShowWatchlist] = useState(false);

  const todayQualified = todayMatches.filter(
    (m) => getMatchPhase(m, nowMs).phase !== 'FINISHED' && m.goalStepDown?.qualified
  );
  const tomorrowQualified = tomorrowMatches.filter((m) => m.goalStepDown?.qualified);

  const baseList = dayScope === 'TODAY' ? todayQualified : tomorrowQualified;
  const displayList = baseList.filter((m) => {
    if (marketFilter === 'OVER_15') return m.goalStepDown.tiers.includes('OVER_15');
    if (marketFilter === 'OVER_05') return m.goalStepDown.tiers.includes('OVER_05');
    return true;
  });

  return (
    <section
      id="goal-stepdown-section"
      className="glass-panel rounded-2xl border border-emerald-500/35 p-5 sm:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-800 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-300">
              GOAL-SAFETY STEP-DOWN TERMINAL
            </span>
            <span className="rounded-full border border-sky-500/35 bg-sky-500/10 px-2.5 py-0.5 text-[11px] font-bold text-sky-300">
              O2.5 → OVER 1.5 GOALS · O1.5 → OVER 0.5 GOALS
            </span>
          </div>
          <h2 className="mt-1.5 text-base font-black text-white sm:text-lg flex items-center gap-2">
            <Flame className="h-5 w-5 text-emerald-400 shrink-0" />
            Step-Down Goal Radar &amp; Elite Streak Club Monitor
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Converts <span className="text-emerald-300 font-semibold">90–100% Over 2.5 clubs → Over 1.5 Goals</span> and{' '}
            <span className="text-sky-300 font-semibold">100% Over 1.5 clubs → Over 0.5 Goals</span>, gated by{' '}
            <span className="text-white font-semibold">Combined xG ≥ 2.80</span>,{' '}
            <span className="text-white font-semibold">Low-Block Visitor Shield</span>, and live in-play odds triggers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          <div className="inline-flex rounded-xl border border-slate-700 bg-slate-900 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setDayScope('TODAY')}
              className={`rounded-lg px-2.5 py-1 font-bold transition cursor-pointer ${
                dayScope === 'TODAY' ? 'bg-emerald-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              Today ({todayQualified.length})
            </button>
            <button
              type="button"
              onClick={() => setDayScope('TOMORROW')}
              className={`rounded-lg px-2.5 py-1 font-bold transition cursor-pointer ${
                dayScope === 'TOMORROW' ? 'bg-emerald-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              Tomorrow ({tomorrowQualified.length})
            </button>
          </div>
          <button
            type="button"
            onClick={() => setShowWatchlist((v) => !v)}
            className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-[11px] font-bold text-slate-200 hover:border-emerald-500/50 hover:text-emerald-300 cursor-pointer"
          >
            {showWatchlist ? 'Hide Club Registry' : 'View Club Registry (34)'}
          </button>
        </div>
      </div>

      {/* Filter & Rules Strip */}
      <div className="grid grid-cols-1 gap-2.5 text-[11px] sm:grid-cols-3">
        <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3">
          <p className="font-extrabold text-emerald-300">Filter 1 · Combined xG + xGA ≥ 2.80</p>
          <p className="mt-1 text-slate-400">
            Do not rely on one attack alone — targets matches where Dixon-Coles combined <span className="text-white font-semibold">λ_H + λ_A ≥ 2.80</span>.
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3">
          <p className="font-extrabold text-sky-300">Filter 2 · Low-Block Visitor Shield</p>
          <p className="mt-1 text-slate-400">
            Flags bottom-tier defensive visitors that park 10 behind the ball (prevents 1–0 or 0–0 stalls).
          </p>
        </div>
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
          <p className="font-extrabold text-amber-300">Filter 3 · Odds-Math Value Guard</p>
          <p className="mt-1 text-slate-300">
            <span className="text-white font-semibold">Over 0.5</span> pre-match (~1.03) is <span className="text-amber-200 font-semibold">LIVE TRIGGER ONLY</span>: enter at <span className="text-white font-semibold">20&apos;–30&apos; (0-0) @ ≥ 1.18</span> or 1H O0.5.
          </p>
        </div>
      </div>

      {/* Market Tier Filter Buttons */}
      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
        {[
          { id: 'ALL', label: `All Step-Down Picks (${baseList.length})` },
          { id: 'OVER_15', label: 'Over 1.5 Goals (Ex-Over 2.5)' },
          { id: 'OVER_05', label: 'Over 0.5 Goals (Ex-Over 1.5)' },
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setMarketFilter(f.id)}
            className={`rounded-lg px-3 py-1.5 font-bold transition cursor-pointer ${
              marketFilter === f.id
                ? 'bg-emerald-500 text-slate-950'
                : 'border border-slate-700 bg-slate-900 text-slate-300 hover:text-white'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Expandable Tracked Club Registry */}
      {showWatchlist && (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-3 rounded-2xl border border-slate-800 bg-slate-950/85 p-4 text-[11px]">
          <div className="space-y-1.5">
            <p className="font-black uppercase tracking-wider text-emerald-300">
              Over 1.5 Goals (Converted from 90–100% O2.5)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {OVER_15_STEPDOWN_CLUBS.map((c) => (
                <span key={c.name} className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-emerald-200 font-semibold">
                  {c.name} ({c.sourceRate})
                </span>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="font-black uppercase tracking-wider text-sky-300">
              Over 0.5 Goals (Converted from 100% O1.5)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {OVER_05_STEPDOWN_CLUBS.map((c) => (
                <span key={c.name} className="rounded-md border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-sky-200 font-semibold">
                  {c.name} ({c.league})
                </span>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="font-black uppercase tracking-wider text-purple-300">
              Elite Streak Clubs (75–93% Win · 1X/X2 Protected)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {ELITE_STREAK_CLUBS.map((c) => (
                <span key={c.name} className="rounded-md border border-purple-500/30 bg-purple-500/10 px-2 py-0.5 text-purple-200 font-semibold">
                  {c.name} · {c.record}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Qualified Matches Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {displayList.length === 0 ? (
          <div className="col-span-full rounded-2xl border border-slate-800 bg-slate-950/75 p-5 text-center text-xs text-slate-400">
            No {dayScope === 'TODAY' ? 'active today' : 'tomorrow'} fixtures currently match the Goal-Safety Step-Down clubs for this filter.
            {dayScope === 'TODAY' && tomorrowQualified.length > 0 && (
              <button
                type="button"
                onClick={() => setDayScope('TOMORROW')}
                className="ml-2 font-bold text-emerald-300 underline hover:text-emerald-200 cursor-pointer"
              >
                View {tomorrowQualified.length} Tomorrow Step-Down Fixture(s) →
              </button>
            )}
          </div>
        ) : (
          displayList.map((m) => {
            const g = m.goalStepDown;
            const isO15Primary = g.tiers.includes('OVER_15');
            const sniperKey = `stepdown::${m.id}`;
            const rawOdd = liveOddOverrides[sniperKey] ?? '';
            const overrideOdd = parseFloat(rawOdd);
            const hasOverride = Number.isFinite(overrideOdd) && overrideOdd > 1.005;

            const primaryProb = isO15Primary ? m.quant.probs.over15 : m.quant.probs.over05;
            const primaryTarget = isO15Primary ? Number(g.targetOver15Odd || 1.18) : Number(g.targetOver05Odd || 1.18);
            const effPrimaryOdd = hasOverride
              ? overrideOdd
              : isO15Primary
              ? Number(g.estOddOver15)
              : Number(g.estOddOver05);
            const liveEvPrimary = computeExpectedValue(primaryProb, effPrimaryOdd);
            const liveKellyPrimary = computeQuarterKellyStake(primaryProb, effPrimaryOdd, 1.16);
            const isGreenPrimary = effPrimaryOdd >= primaryTarget && liveEvPrimary >= 1.5 && liveKellyPrimary > 0;

            const kelly15 = isO15Primary && hasOverride ? liveKellyPrimary : g.kellyOver15Pct;
            const kelly05 = !isO15Primary && hasOverride ? liveKellyPrimary : g.kellyOver05Pct;
            const units15 = Number(((bankrollNum * (kelly15 || 0)) / 100).toFixed(1));
            const units05 = Number(((bankrollNum * (kelly05 || 0)) / 100).toFixed(1));

            return (
              <div
                key={m.id}
                className="mission-card tier-top rounded-2xl p-4 space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-black text-emerald-300">
                        {g.primaryMarket} ({g.convertedFrom})
                      </span>
                      <span
                        className={`num-tabular rounded-lg border px-2 py-0.5 text-[10px] font-bold ${
                          g.passedXgGate
                            ? 'border-teal-500/35 bg-teal-500/15 text-teal-300'
                            : 'border-amber-500/35 bg-amber-500/15 text-amber-300'
                        }`}
                      >
                        Combined xG: {g.combinedXg} {g.passedXgGate ? '≥ 2.80 ✓' : '< 2.80'}
                      </span>
                      {g.lowBlockVisitorRisk && (
                        <span className="rounded-lg border border-rose-500/35 bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                          Low-Block Risk
                        </span>
                      )}
                    </div>
                    <span className="num-tabular text-[11px] font-bold text-slate-400">
                      {m.date} · {m.time}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-black text-white">{m.match}</h3>
                    <button
                      type="button"
                      onClick={() => onInspect(m)}
                      className="text-[11px] font-bold text-emerald-300 hover:text-emerald-200 shrink-0 cursor-pointer"
                    >
                      21E Audit →
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {g.matchedClubs.map((c) => (
                      <span
                        key={c.name}
                        className="rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] font-semibold text-slate-300"
                      >
                        {c.name}: {c.sourceRate} → <strong className="text-white">{c.targetMarket}</strong>
                      </span>
                    ))}
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div className="num-tabular grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-2.5">
                      <div className="flex items-center justify-between gap-1">
                        <p className="text-[10px] font-bold uppercase text-emerald-300">Over 1.5 (Ex-O2.5)</p>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[9px] font-black ${
                            isO15Primary && isGreenPrimary
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-emerald-500/20 text-emerald-200'
                          }`}
                        >
                          {kelly15 > 0 ? `Kelly ${kelly15}% (${units15}u)` : `Wait ≥@${g.targetOver15Odd}`}
                        </span>
                      </div>
                      <p className="mt-0.5 font-black text-white">
                        Model {g.probOver15Pct}% · @{isO15Primary ? effPrimaryOdd.toFixed(2) : g.estOddOver15.toFixed(2)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-2.5">
                      <div className="flex items-center justify-between gap-1">
                        <p className="text-[10px] font-bold uppercase text-sky-300">Over 0.5 (Ex-O1.5)</p>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[9px] font-black ${
                            !isO15Primary && isGreenPrimary
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-sky-500/20 text-sky-200'
                          }`}
                        >
                          {kelly05 > 0 ? `Kelly ${kelly05}% (${units05}u)` : `Live ≥@${g.targetOver05Odd}`}
                        </span>
                      </div>
                      <p className="mt-0.5 font-black text-white">
                        Model {g.probOver05Pct}% · {!isO15Primary && hasOverride ? `@${effPrimaryOdd.toFixed(2)}` : 'Live ≥1.18'}
                      </p>
                    </div>
                  </div>

                  {onLiveOddChange && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/90 px-3 py-1.5 text-[10px]">
                      <label className="inline-flex items-center gap-1.5 text-slate-300">
                        <span>Sniper Live {isO15Primary ? 'O1.5' : 'O0.5'} Odd (≥@{primaryTarget.toFixed(2)}):</span>
                        <input
                          type="number"
                          step="0.01"
                          min="1.01"
                          placeholder={effPrimaryOdd.toFixed(2)}
                          value={rawOdd}
                          onChange={(e) => onLiveOddChange(sniperKey, e.target.value)}
                          className="num-tabular w-16 rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-right font-bold text-white focus:border-emerald-400 focus:outline-none"
                        />
                      </label>
                      <span className={`num-tabular font-black ${isGreenPrimary ? 'text-emerald-300' : 'text-slate-400'}`}>
                        {isGreenPrimary
                          ? `🟢 GREEN LIGHT · Kelly ${liveKellyPrimary}% (${Number(((bankrollNum * liveKellyPrimary) / 100).toFixed(1))}u)`
                          : `EV ${liveEvPrimary >= 0 ? '+' : ''}${liveEvPrimary}% · Wait ≥@${primaryTarget.toFixed(2)}`}
                      </span>
                    </div>
                  )}

                  <div className="flex items-start gap-2 rounded-xl border border-slate-800 bg-slate-950/85 px-3 py-2 text-[11px] text-slate-200">
                    <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{g.executionAdvice}</span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
