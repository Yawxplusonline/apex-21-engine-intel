import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, ShieldCheck, Star } from 'lucide-react';
import { buildFiftyStarDailyPick } from '../engine/sniper.js';
import { getMatchPhase } from '../engine/analyzer.js';

export function FiftyStarSection({
  todayMatches = [],
  tomorrowMatches = [],
  probationMap = null,
  nowMs = Date.now(),
  onInspect,
}) {
  const [dayScope, setDayScope] = useState('TODAY');

  const result = useMemo(
    () =>
      buildFiftyStarDailyPick({
        todayMatches,
        tomorrowMatches,
        nowMs,
        probationMap,
      }),
    [todayMatches, tomorrowMatches, nowMs, probationMap]
  );

  const activePick = dayScope === 'TOMORROW' ? result.tomorrowPick : result.todayPick;
  const activeCount =
    dayScope === 'TOMORROW' ? result.tomorrowCandidatesCount : result.todayCandidatesCount;
  const todayHasPick = result.todayPick ? 1 : 0;
  const tomorrowHasPick = result.tomorrowPick ? 1 : 0;

  return (
    <section
      id="fifty-star-section"
      className="glass-panel rounded-2xl border-2 border-amber-400/75 bg-gradient-to-br from-amber-950/35 via-slate-950/95 to-yellow-950/20 p-5 sm:p-6 space-y-4 shadow-2xl shadow-amber-950/40"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between border-b border-amber-500/30 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-3 py-0.5 text-[11px] font-black uppercase tracking-wider text-slate-950 shadow-sm shadow-amber-400/50">
              <Star className="h-3 w-3 fill-slate-950" />
              50 STAR ENGINE · {activePick ? '1 DAILY LOCK READY' : '0 QUALIFIED'}
            </span>
            <span className="num-tabular rounded-full border border-amber-400/45 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-200">
              STRICT 50/50 STAR ONLY · 2.00–2.85 · EV ≥ +5.0% · ≥96h REST · ZERO RLM / DRAW TRAPS
            </span>
            <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-200">
              HOME / AWAY WIN · OVER 1.5 / 2.5 / 3.5 · WIN + GOALS
            </span>
          </div>
          <h2 className="mt-2 text-lg font-black text-white sm:text-xl flex items-center gap-2">
            <Award className="h-5 w-5 text-amber-400 shrink-0" />
            50 Star — Daily Single Power-Odds Sniper (2.00 – 2.85)
          </h2>
          <p className="mt-0.5 text-xs text-slate-300">
            Scans all <strong className="text-white">11 high-odds exact Football.com markets</strong> (Home Win, Away Win, Over 1.5 / 2.5 / 3.5 Goals, and Win &amp; Over 1.5 / 2.5 / 3.5) with{' '}
            <span className="text-amber-300 font-semibold">OU-calibrated 8×8 Dixon–Coles math</span> — strictly requiring{' '}
            <strong className="text-white">★ 50/50 Star certification</strong> (≥+5.0% EV cushion, ≥96h full rest, 0 structural/engine fails, zero RLM drift, zero draw traps — never 47/50 fallbacks) for{' '}
            <strong className="text-emerald-300">at most ONE game every day</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          <div className="inline-flex rounded-xl border border-amber-500/40 bg-slate-950/90 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setDayScope('TODAY')}
              className={`rounded-lg px-3 py-1 font-bold transition cursor-pointer ${
                dayScope === 'TODAY'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Today ({todayHasPick})
            </button>
            <button
              type="button"
              onClick={() => setDayScope('TOMORROW')}
              className={`rounded-lg px-3 py-1 font-bold transition cursor-pointer ${
                dayScope === 'TOMORROW'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Tomorrow ({tomorrowHasPick})
            </button>
          </div>
        </div>
      </div>

      {/* Single Daily Lock Feature Card or Empty Shield State */}
      {!activePick ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-950/85 p-5 text-center space-y-2">
          <p className="text-sm font-black text-amber-300 flex items-center justify-center gap-2">
            <ShieldCheck className="h-4 w-4" />
            0 {dayScope === 'TODAY' ? 'Today' : 'Tomorrow'} Fixtures Achieve Strict 50/50 Star Certification (2.00–2.85 · EV ≥ +5.0% · ≥96h Rest · Zero RLM / Draw Traps)
          </p>
          <p className="text-xs text-slate-400">
            50 Star never forces 47/50 runner-ups, &lt;96h tired clubs, RLM drifters, or draw-heavy coin flips. Live Football.com odds sync automatically every 30s and show the single #1 game only when every 50/50 gate clears.
          </p>
        </div>
      ) : (
        (() => {
          const m = activePick.match;
          const phase = getMatchPhase(m, nowMs);
          const isLiveNow = activePick.isToday && phase.phase === 'LIVE';
          const topScores = m.quant?.topScores || [];
          return (
            <div className="rounded-2xl border-2 border-amber-400/80 bg-gradient-to-br from-amber-950/40 via-slate-950/95 to-emerald-950/20 p-4 sm:p-5 space-y-4 shadow-xl shadow-amber-950/40">
              {/* Card Top Badges */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-black text-slate-950">
                    <Star className="h-3 w-3 fill-slate-950" />
                    ★ {activePick.starRating}/50 STAR POWER RATING
                  </span>
                  <span className="rounded border border-emerald-400/55 bg-emerald-500/20 px-2 py-0.5 text-[10px] font-black text-emerald-200">
                    {activePick.categoryBadge}
                  </span>
                  {isLiveNow ? (
                    <span className="inline-flex items-center gap-1 rounded bg-emerald-500/20 border border-emerald-400/50 px-2 py-0.5 text-[10px] font-black text-emerald-200">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-ping" />
                      {phase.label}
                    </span>
                  ) : (
                    <span className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-slate-300">
                      {activePick.isToday ? 'TODAY' : 'TMRW'} · {m.time}
                    </span>
                  )}
                </div>
                <span className="num-tabular inline-flex items-center gap-1 rounded-full border border-amber-400/50 bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-black text-amber-200">
                  <CheckCircle2 className="h-3 w-3 text-emerald-300" />
                  #1 OF {activeCount} QUALIFIED {activePick.isToday ? 'TODAY' : 'TOMORROW'}
                </span>
              </div>

              {/* Match Title & Football.com Tournament */}
              <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
                <div>
                  <h3 className="text-base sm:text-lg font-black text-white leading-snug">
                    {m.match}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {m.leagueLabel}
                    {m.footballComTournament ? (
                      <span className="text-slate-300 font-semibold"> · {m.footballComTournament}</span>
                    ) : null}
                  </p>
                </div>
                <span className="num-tabular text-[11px] font-bold text-amber-300">
                  Power Score: {activePick.powerScore} · Overround {m.overround}%
                </span>
              </div>

              {/* Main Callout + Metrics Grid */}
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
                <div className="lg:col-span-2 rounded-xl border border-amber-400/50 bg-amber-500/10 px-4 py-3 space-y-1.5">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
                    50-Star #1 Daily Power Entry
                  </p>
                  <div className="num-tabular flex items-baseline justify-between gap-2">
                    <span className="text-base sm:text-lg font-black text-white">
                      {activePick.marketLabel}
                    </span>
                    <span className="text-xl sm:text-2xl font-black text-amber-300">
                      @{activePick.effectiveOdd.toFixed(2)}
                    </span>
                  </div>
                  <p className="num-tabular text-xs text-slate-200/90">
                    Model Prob <strong className="text-white">{activePick.modelProbPct}%</strong> (Fair @{activePick.fairOdd.toFixed(2)}) ·{' '}
                    <strong className="text-emerald-300">EV +{activePick.liveEv}%</strong>
                  </p>
                  <p className="text-[11px] font-semibold text-sky-300 pt-0.5">
                    {activePick.footballComPath}
                  </p>
                  <p className="text-[10px] font-bold text-emerald-300">
                    ✓ Exact Live Football.com Odd{m.footballComGameId ? ` · ID #${m.footballComGameId}` : ''}
                  </p>
                </div>

                {/* Right Column: Dixon-Coles Split & Quarter-Kelly Stake */}
                <div className="flex flex-col justify-between gap-2.5 rounded-xl border border-slate-800 bg-slate-950/90 p-3">
                  <div className="num-tabular space-y-1 text-[11px]">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Dixon–Coles xG &amp; Projections
                    </p>
                    <p className="text-slate-200">
                      Home λ <strong className="text-white">{m.quant?.lambdaH}</strong> vs Away λ{' '}
                      <strong className="text-white">{m.quant?.lambdaA}</strong>
                    </p>
                    <p className="text-slate-300">
                      OU-Calibrated Total xG: <strong className="text-amber-300">{activePick.goalTotalXg}</strong>
                    </p>
                    {topScores.length > 0 && (
                      <p className="text-[10px] text-slate-400">
                        Top Scores: {topScores.map((s) => `${s.score} (${s.pct}%)`).join(' · ')}
                      </p>
                    )}
                  </div>

                  <div className="num-tabular rounded-xl border border-amber-400/70 bg-amber-400 py-2 px-3 text-center">
                    <p className="text-[9.5px] font-extrabold uppercase text-slate-950/85">
                      High-Odds Quarter-Kelly Stake (Cap ≤1.5%)
                    </p>
                    <p className="text-sm font-black text-slate-950">
                      {activePick.recommendedStakePct}%
                    </p>
                  </div>
                </div>
              </div>

              {/* Reason Chips + 21E Audit Footer */}
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between pt-2 border-t border-slate-800/80">
                <div className="flex flex-wrap gap-1.5">
                  {activePick.reasons.map((r) => (
                    <span
                      key={r}
                      className="rounded-md border border-amber-500/35 bg-amber-950/60 px-2 py-0.5 text-[10px] font-bold text-amber-200"
                    >
                      ✓ {r}
                    </span>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => onInspect?.(m)}
                  className="text-xs font-bold text-amber-300 hover:text-amber-200 cursor-pointer self-start sm:self-auto shrink-0"
                >
                  21E Audit →
                </button>
              </div>
            </div>
          );
        })()
      )}
    </section>
  );
}
