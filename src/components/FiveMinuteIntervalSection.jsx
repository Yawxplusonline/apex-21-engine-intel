import React, { useState } from 'react';
import { Timer } from 'lucide-react';
import { getMatchPhase } from '../engine/analyzer.js';
import { computeExpectedValue, computeQuarterKellyStake } from '../engine/quant.js';

export function FiveMinuteIntervalSection({
  todayMatches,
  tomorrowMatches,
  nowMs,
  bankrollNum = 1000,
  liveOddOverrides = {},
  onLiveOddChange,
  onInspect,
}) {
  const [scope, setScope] = useState('TODAY');

  const todayQualified = todayMatches.filter(
    (m) => getMatchPhase(m, nowMs).phase !== 'FINISHED' && m.intervalQualified
  );
  const tomorrowQualified = tomorrowMatches.filter((m) => m.intervalQualified);
  const displayList = scope === 'TODAY' ? todayQualified : tomorrowQualified;

  return (
    <section
      id="five-minute-interval-section"
      className="glass-panel rounded-2xl border border-cyan-500/35 p-4 sm:p-6 space-y-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-800 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-cyan-400/40 bg-cyan-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-cyan-300">
              21-ENGINE INTERVAL CORE · SLOW-START LEAGUES ONLY
            </span>
            <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
              BETWINNER 00:00–04:59 &amp; 00:00–09:59 RULES
            </span>
          </div>
          <h2 className="mt-1.5 text-base font-black text-white sm:text-lg flex items-center gap-2">
            <Timer className="h-5 w-5 text-cyan-400 shrink-0" />
            5-Minute Draw &amp; 5-Minute Under 0.5 Goals Terminal (With 10-Min Draw Value Edge)
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Evaluates slow-start leagues (
            <span className="text-cyan-300 font-semibold">
              Egypt Premier League, Algeria Ligue 1, Iran Pro League / Azadegan, Morocco Botola Pro, South Africa PSL, Senegal Ligue 1, Mali Première Division, Kenya Premier League, Argentina Primera Nacional
            </span>
            ) across all <span className="text-white font-semibold">21 Engines</span> for{' '}
            <span className="text-emerald-300 font-semibold">5-Min Under 0.5 / Draw (00:00–04:59)</span> &amp;{' '}
            <span className="text-sky-300 font-semibold">10-Min Draw (00:00–09:59)</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          <div className="inline-flex rounded-xl border border-slate-700 bg-slate-900 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setScope('TODAY')}
              className={`rounded-lg px-2.5 py-1 font-bold transition cursor-pointer ${
                scope === 'TODAY' ? 'bg-cyan-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              Today ({todayQualified.length})
            </button>
            <button
              type="button"
              onClick={() => setScope('TOMORROW')}
              className={`rounded-lg px-2.5 py-1 font-bold transition cursor-pointer ${
                scope === 'TOMORROW' ? 'bg-cyan-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              Tomorrow ({tomorrowQualified.length})
            </button>
          </div>
          <span className="rounded-xl border border-cyan-500/35 bg-cyan-500/10 px-3 py-1.5 text-xs font-extrabold text-cyan-300">
            {displayList.length} Qualified Interval Pick{displayList.length === 1 ? '' : 's'}
          </span>
        </div>
      </div>

      {/* Crucial Interval Rules & Betwinner Grading Strip */}
      <div className="grid grid-cols-1 gap-2.5 text-[11px] sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3">
          <p className="font-extrabold text-cyan-300">1 · Odds Floor ≥ 1.10 &amp; Early-Goal &lt; 10%</p>
          <p className="mt-1 text-slate-400">
            Rejects prices &lt; 1.10 (at 1.05, 1 goal wipes out 20 wins). Both teams must score/concede{' '}
            <span className="text-white font-semibold">&lt; 10%</span> of goals in minutes 1–15.
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3">
          <p className="font-extrabold text-cyan-300">2 · Pre-Match H2H &amp; Favorite Shield</p>
          <p className="mt-1 text-slate-400">
            Skips cup ties/dead rubbers, heavy home favorites (
            <span className="text-rose-300 font-semibold">odd &lt; 1.40</span>), and any H2H pair with a goal{' '}
            <span className="text-white font-semibold">before 10&apos;</span> in the last 5 meetings.
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3">
          <p className="font-extrabold text-amber-300">3 · Betwinner 00:00–04:59 &amp; VAR Cutoff</p>
          <p className="mt-1 text-slate-400">
            Window ends at <span className="text-white font-semibold">04:59</span> (05:01 wins; 04:35 displays as 5&apos; and loses). Settled by official competition report timestamp even if VAR confirms at 06:40.
          </p>
        </div>
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
          <p className="font-extrabold text-emerald-300">4 · 10-Min Window (00:00–09:59) Value</p>
          <p className="mt-1 text-slate-300">
            5-min draws often pay 1.06–1.09, whereas <span className="text-white font-semibold">Result up to 10&apos; (X)</span> jumps to{' '}
            <span className="text-emerald-300 font-bold">1.16–1.25</span> (max 2–3 legs).
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {displayList.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-950/75 col-span-full p-5 text-center text-xs text-slate-400">
            No {scope === 'TODAY' ? 'active unplayed today' : 'tomorrow'} slow-start fixtures currently qualify under the 21-Engine &lt;10% early-goal &amp; ≥1.10 odds floor gates.
            {scope === 'TODAY' && tomorrowQualified.length > 0 && (
              <button
                type="button"
                onClick={() => setScope('TOMORROW')}
                className="ml-2 font-bold text-cyan-300 underline hover:text-cyan-200 cursor-pointer"
              >
                View {tomorrowQualified.length} Qualified Tomorrow Pick(s) →
              </button>
            )}
          </div>
        ) : (
          displayList.map((m) => {
            const sniperKey = `interval::${m.id}`;
            const raw10m = liveOddOverrides[sniperKey] ?? '';
            const override10m = parseFloat(raw10m);
            const hasOverride10m = Number.isFinite(override10m) && override10m > 1.005;
            const eff10mOdd = hasOverride10m ? override10m : Number(m.odd10mDraw);
            const prob10m = m.quant?.probs?.draw_10m || 0.84;
            const liveEv10m = hasOverride10m ? computeExpectedValue(prob10m, eff10mOdd) : m.ev10mPct;
            const liveKelly10m = hasOverride10m
              ? computeQuarterKellyStake(prob10m, eff10mOdd, 1.16)
              : m.kelly10mPct;
            const units5m = Number(((bankrollNum * (m.kelly5mPct || 0)) / 100).toFixed(1));
            const units10m = Number(((bankrollNum * (liveKelly10m || 0)) / 100).toFixed(1));
            const is10mGreen = eff10mOdd >= Number(m.target10mOdd || 1.18) && liveEv10m >= 1.5 && liveKelly10m > 0;

            return (
              <div key={m.id} className="rounded-2xl border border-cyan-500/30 bg-slate-950/85 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-lg bg-cyan-500/15 border border-cyan-400/30 px-2.5 py-0.5 text-[11px] font-bold text-cyan-300">
                    {m.leagueLabel} · {m.federation.code}
                  </span>
                  <span className="text-[11px] font-bold text-slate-400">
                    {scope === 'TOMORROW' ? `${m.date} · ` : ''}
                    {m.time}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-black text-white">{m.match}</h3>
                  <button
                    type="button"
                    onClick={() => onInspect(m)}
                    className="text-[11px] font-bold text-cyan-300 hover:text-cyan-200 cursor-pointer"
                  >
                    21E Audit →
                  </button>
                </div>
                <p className="num-tabular text-[11px] text-slate-400">
                  1–15m Goal Share:{' '}
                  <span className="text-white font-semibold">
                    {m.earlyGoalPctHome}% H / {m.earlyGoalPctAway}% A
                  </span>{' '}
                  · Earliest H2H Goal:{' '}
                  <span className="text-emerald-300 font-semibold">{m.h2hEarliestGoalMin}&apos;</span>{' '}
                  <span className="ml-1 rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[9px] font-bold text-slate-300">
                    {m.hasVerifiedIntervalStats ? 'VERIFIED STATS' : 'POISSON EST.'}
                  </span>
                </p>
                <div className="num-tabular grid grid-cols-2 gap-2 pt-1 text-xs">
                  <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-2.5">
                    <div className="flex items-center justify-between gap-1">
                      <p className="text-[10px] font-bold uppercase text-slate-400">5-Min (00:00–04:59)</p>
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[9px] font-black text-cyan-300">
                        {m.kelly5mPct > 0 ? `Kelly ${m.kelly5mPct}% (${units5m}u)` : `Wait ≥@${m.target5mOdd}`}
                      </span>
                    </div>
                    <p className="mt-0.5 font-black text-cyan-300">
                      Under 0.5 / Draw @ {Number(m.odd5mUnder05).toFixed(2)}
                    </p>
                    <p className="mt-0.5 text-[10px] text-slate-400">
                      Poisson: {((m.quant?.probs?.under05_5m || 0.91) * 100).toFixed(1)}% · EV{' '}
                      <span className={m.ev5mPct >= 0 ? 'text-emerald-300 font-bold' : 'text-rose-300 font-bold'}>
                        {m.ev5mPct >= 0 ? '+' : ''}
                        {m.ev5mPct}%
                      </span>
                    </p>
                  </div>
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-2.5 space-y-1">
                    <div className="flex items-center justify-between gap-1">
                      <p className="text-[10px] font-bold uppercase text-emerald-300">10-Min (00:00–09:59)</p>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[9px] font-black ${
                          is10mGreen ? 'bg-emerald-500 text-slate-950' : 'bg-emerald-500/20 text-emerald-200'
                        }`}
                      >
                        {liveKelly10m > 0 ? `Kelly ${liveKelly10m}% (${units10m}u)` : `Wait ≥@${m.target10mOdd}`}
                      </span>
                    </div>
                    <p className="font-black text-white">
                      Result up to 10&apos; (X) @ {eff10mOdd.toFixed(2)}
                    </p>
                    <p className="text-[10px] text-emerald-200/80">
                      Poisson: {(prob10m * 100).toFixed(1)}% · EV{' '}
                      <span className={liveEv10m >= 0 ? 'text-emerald-300 font-bold' : 'text-amber-300 font-bold'}>
                        {liveEv10m >= 0 ? '+' : ''}
                        {liveEv10m}%
                      </span>
                    </p>
                    {onLiveOddChange && (
                      <label className="flex items-center justify-between gap-1 pt-1 border-t border-emerald-500/20 text-[10px] text-slate-300">
                        <span>Live 10m Odd:</span>
                        <input
                          type="number"
                          step="0.01"
                          min="1.01"
                          placeholder={eff10mOdd.toFixed(2)}
                          value={raw10m}
                          onChange={(e) => onLiveOddChange(sniperKey, e.target.value)}
                          className="num-tabular w-14 rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-right font-bold text-white focus:border-emerald-400 focus:outline-none"
                        />
                      </label>
                    )}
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
