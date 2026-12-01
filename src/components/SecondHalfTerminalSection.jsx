import React, { useState } from 'react';
import { Clock, Zap } from 'lucide-react';
import { SECOND_HALF_HIGHEST_CLUBS } from '../engine/constants.js';
import { getMatchPhase } from '../engine/analyzer.js';
import { computeExpectedValue, computeQuarterKellyStake } from '../engine/quant.js';

export function SecondHalfTerminalSection({
  todayMatches,
  tomorrowMatches,
  nowMs,
  bankrollNum = 1000,
  liveOddOverrides = {},
  onLiveOddChange,
  onInspect,
}) {
  const [dayScope, setDayScope] = useState('TODAY');
  const [showRegistry, setShowRegistry] = useState(false);
  const [localPivotOdds, setLocalPivotOdds] = useState({});

  const todayQualified = todayMatches.filter(
    (m) => getMatchPhase(m, nowMs).phase !== 'FINISHED' && m.secondHalfHighest?.qualified
  );
  const tomorrowQualified = tomorrowMatches.filter((m) => m.secondHalfHighest?.qualified);

  const displayList = dayScope === 'TODAY' ? todayQualified : tomorrowQualified;

  function getOddValue(matchId, field) {
    const key = field === 'odd2hHigher' ? `2h::${matchId}` : `2h_ht::${matchId}`;
    if (onLiveOddChange) return liveOddOverrides[key] ?? '';
    return localPivotOdds[matchId]?.[field] ?? '';
  }

  function updatePivot(matchId, field, value) {
    const key = field === 'odd2hHigher' ? `2h::${matchId}` : `2h_ht::${matchId}`;
    if (onLiveOddChange) {
      onLiveOddChange(key, value);
    } else {
      setLocalPivotOdds((prev) => ({
        ...prev,
        [matchId]: { ...(prev[matchId] || {}), [field]: value },
      }));
    }
  }

  return (
    <section
      id="second-half-section"
      className="glass-panel rounded-2xl border border-violet-500/35 p-5 sm:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-800 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-violet-400/45 bg-violet-500/15 px-2.5 py-0.5 text-[11px] font-black text-violet-300">
              2ND HALF HIGHEST SCORING (2H &gt; 1H) · 11 ANCHOR CLUBS
            </span>
            <span className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
              LIVE 0–0 HT PIVOT ENGINE
            </span>
          </div>
          <h2 className="mt-1.5 text-base font-black text-white sm:text-lg flex items-center gap-2">
            <Clock className="h-5 w-5 text-violet-400 shrink-0" />
            2nd-Half Highest Scoring Terminal &amp; Halftime 0–0 Pivot Comparator
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Targets <span className="text-violet-300 font-semibold">Slow 1st-Half + Strong 2nd-Half</span> matchups across your verified{' '}
            <span className="text-white font-semibold">11 Anchor Clubs</span> using Half-Split Poisson math (`λ_1H &lt; 1.10`, `2H O0.5 ≥ 85%`, Equal/Tie Trap shield, and live `0–0 HT` Betwinner comparator).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          <div className="inline-flex rounded-xl border border-slate-700 bg-slate-900 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setDayScope('TODAY')}
              className={`rounded-lg px-2.5 py-1 font-bold transition cursor-pointer ${
                dayScope === 'TODAY' ? 'bg-violet-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              Today ({todayQualified.length})
            </button>
            <button
              type="button"
              onClick={() => setDayScope('TOMORROW')}
              className={`rounded-lg px-2.5 py-1 font-bold transition cursor-pointer ${
                dayScope === 'TOMORROW' ? 'bg-violet-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              Tomorrow ({tomorrowQualified.length})
            </button>
          </div>
          <button
            type="button"
            onClick={() => setShowRegistry((v) => !v)}
            className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-[11px] font-bold text-slate-200 hover:border-violet-400/60 hover:text-violet-300 cursor-pointer"
          >
            {showRegistry ? 'Hide 11 Anchor Clubs' : 'View 11 Anchor Clubs'}
          </button>
        </div>
      </div>

      {/* 4-Gate Selection & Execution Formula Strip */}
      <div className="grid grid-cols-1 gap-2.5 text-[11px] sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3">
          <p className="font-extrabold text-violet-300">1 · Anchor Team Gate (11 Clubs)</p>
          <p className="mt-1 text-slate-400">
            Requires ≥1 verified club: Gamba Osaka, MK Dons, OH Leuven, Benfica, Monaco, Union Berlin, St. Pauli, Tottenham, Nantes, Vissel Kobe, or Sevilla.
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3">
          <p className="font-extrabold text-sky-300">2 · 1st-Half Ceiling (&lt; 1.10 λ_1H)</p>
          <p className="mt-1 text-slate-400">
            Prevents early 2–3 goal first-half blowouts that ruin `2H &gt; 1H` before halftime even arrives.
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3">
          <p className="font-extrabold text-amber-300">3 · 2nd-Half Floor (≥ 85% 2H O0.5)</p>
          <p className="mt-1 text-slate-400">
            Guards against the <span className="text-white font-semibold">0–0 HT / 0–0 FT Equal (X) Trap</span> common in defensive leagues.
          </p>
        </div>
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
          <p className="font-extrabold text-emerald-300">4 · Live 0–0 Halftime Pivot</p>
          <p className="mt-1 text-slate-300">
            At <span className="text-white font-semibold">0–0 HT</span>, `2H Over 0.5` and `2H Highest Half` are identical — compare both Betwinner prices &amp; take the higher odd!
          </p>
        </div>
      </div>

      {/* Expandable 11-Club Verified Registry */}
      {showRegistry && (
        <div className="rounded-2xl border border-slate-800 bg-slate-950/85 p-4 space-y-2.5 text-[11px]">
          <p className="font-black uppercase tracking-wider text-violet-300">
            Verified 11 Anchor Clubs (2026/27 · 2nd Half Highest Scoring)
          </p>
          <div className="flex flex-wrap gap-1.5">
            {SECOND_HALF_HIGHEST_CLUBS.map((c) => (
              <span
                key={c.name}
                className={`rounded-lg border px-2.5 py-1 font-semibold ${
                  c.tier === 'CORE_100'
                    ? 'border-violet-500/40 bg-violet-500/15 text-violet-200'
                    : 'border-slate-700 bg-slate-900 text-slate-300'
                }`}
              >
                <strong className="text-white">{c.name}</strong> · {c.league} ·{' '}
                <span className="text-emerald-300">{c.record}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Qualified Matches Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {displayList.length === 0 ? (
          <div className="col-span-full rounded-2xl border border-slate-800 bg-slate-950/75 p-5 text-center text-xs text-slate-400">
            No {dayScope === 'TODAY' ? 'active today' : 'tomorrow'} fixtures currently involve the 11 Anchor Clubs.
            {dayScope === 'TODAY' && tomorrowQualified.length > 0 && (
              <button
                type="button"
                onClick={() => setDayScope('TOMORROW')}
                className="ml-2 font-bold text-violet-300 underline hover:text-violet-200 cursor-pointer"
              >
                View {tomorrowQualified.length} Tomorrow Anchor Fixture(s) →
              </button>
            )}
            {dayScope === 'TOMORROW' && todayQualified.length > 0 && (
              <button
                type="button"
                onClick={() => setDayScope('TODAY')}
                className="ml-2 font-bold text-violet-300 underline hover:text-violet-200 cursor-pointer"
              >
                View {todayQualified.length} Today Anchor Fixture(s) →
              </button>
            )}
          </div>
        ) : (
          displayList.map((m) => {
            const sh = m.secondHalfHighest;
            const raw2h = getOddValue(m.id, 'odd2hHigher');
            const raw2h05 = getOddValue(m.id, 'odd2hO05');
            const o2h = parseFloat(raw2h);
            const o2h05 = parseFloat(raw2h05);

            // Live 2H > 1H Quarter-Kelly (pre-match / live before HT)
            const eff2hOdd = Number.isFinite(o2h) && o2h > 1.005 ? o2h : Number(sh.estOdd2HHigher || sh.fairOdd2HHigher);
            const ev2h = computeExpectedValue(sh.prob2HHigherPct / 100, eff2hOdd);
            const kelly2h = computeQuarterKellyStake(sh.prob2HHigherPct / 100, eff2hOdd, 1.16);
            const stake2hUnits = Number(((bankrollNum * kelly2h) / 100).toFixed(1));
            const is2hGreen = eff2hOdd >= Number(sh.targetOdd2HHigher || 1.91) && ev2h >= 1.5 && kelly2h > 0;

            let pivotWinner = null;
            if (Number.isFinite(o2h) && o2h > 1 && Number.isFinite(o2h05) && o2h05 > 1) {
              const bestOdd = Math.max(o2h, o2h05);
              // At 0-0 HT, 2H Highest & 2H Over 0.5 share identical probability P(2H Over 0.5)
              const htProb = sh.prob2HOver05Pct / 100;
              const htEv = computeExpectedValue(htProb, bestOdd);
              const htKelly = computeQuarterKellyStake(htProb, bestOdd, 1.16);
              const htUnits = Number(((bankrollNum * htKelly) / 100).toFixed(1));
              pivotWinner =
                o2h > o2h05
                  ? `🟢 GREEN LIGHT (0–0 HT): "2H Highest" @ ${o2h.toFixed(2)} (+${((o2h - o2h05) * 100).toFixed(0)}bp) · EV ${htEv >= 0 ? '+' : ''}${htEv}% · Quarter-Kelly ${htKelly}% (${htUnits}u)`
                  : o2h05 > o2h
                  ? `🟢 GREEN LIGHT (0–0 HT): "2H Over 0.5" @ ${o2h05.toFixed(2)} (+${((o2h05 - o2h) * 100).toFixed(0)}bp) · EV ${htEv >= 0 ? '+' : ''}${htEv}% · Quarter-Kelly ${htKelly}% (${htUnits}u)`
                  : `EQUAL @ ${o2h.toFixed(2)} · 0–0 HT EV ${htEv >= 0 ? '+' : ''}${htEv}% · Quarter-Kelly ${htKelly}% (${htUnits}u)`;
            } else if (Number.isFinite(o2h05) && o2h05 > 1) {
              const htProb = sh.prob2HOver05Pct / 100;
              const htEv = computeExpectedValue(htProb, o2h05);
              const htKelly = computeQuarterKellyStake(htProb, o2h05, 1.16);
              const htUnits = Number(((bankrollNum * htKelly) / 100).toFixed(1));
              const htGreen = o2h05 >= Number(sh.targetOddHtPivot || 1.25) && htEv >= 1.5 && htKelly > 0;
              pivotWinner = htGreen
                ? `🟢 GREEN LIGHT (0–0 HT): "2H Over 0.5" @ ${o2h05.toFixed(2)} · EV +${htEv}% · Quarter-Kelly ${htKelly}% (${htUnits}u)`
                : `0–0 HT "2H O0.5" @ ${o2h05.toFixed(2)} · EV ${htEv >= 0 ? '+' : ''}${htEv}% · ${htKelly > 0 ? `Kelly ${htKelly}% (${htUnits}u)` : `Wait ≥ @${Number(sh.targetOddHtPivot || 1.25).toFixed(2)}`}`;
            } else if (Number.isFinite(o2h) && o2h > 1) {
              pivotWinner = is2hGreen
                ? `🟢 GREEN LIGHT (2H > 1H): @ ${o2h.toFixed(2)} · EV +${ev2h}% · Quarter-Kelly ${kelly2h}% (${stake2hUnits}u)`
                : `2H > 1H @ ${o2h.toFixed(2)} · EV ${ev2h >= 0 ? '+' : ''}${ev2h}% · Wait ≥ @${Number(sh.targetOdd2HHigher).toFixed(2)} for Green Light`;
            }

            return (
              <div
                key={m.id}
                className={`mission-card ${
                  sh.isHalftimeZeroZero ? 'tier-live' : sh.gate2FirstHalfCeiling && sh.strictGate3 ? 'tier-top' : 'tier-lean'
                } rounded-2xl p-4 space-y-3 flex flex-col justify-between`}
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`rounded-lg border px-2.5 py-0.5 text-[10px] font-black ${
                        sh.isHalftimeZeroZero
                          ? 'border-rose-400/60 bg-rose-500/20 text-rose-200 animate-pulse'
                          : sh.gate2FirstHalfCeiling && sh.strictGate3
                          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                          : 'border-violet-500/40 bg-violet-500/15 text-violet-300'
                      }`}
                    >
                      {sh.statusLabel}
                    </span>
                    <span className="num-tabular text-[11px] font-bold text-slate-400">
                      {m.date} · {m.time}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-black text-white">{m.match}</h3>
                    <button
                      type="button"
                      onClick={() => onInspect(m)}
                      className="text-[11px] font-bold text-violet-300 hover:text-violet-200 shrink-0 cursor-pointer"
                    >
                      21E Audit →
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {sh.matchedClubs.map((c) => (
                      <span
                        key={c.name}
                        className="rounded-md border border-violet-500/35 bg-violet-500/10 px-2 py-0.5 text-[10px] font-bold text-violet-200"
                      >
                        Anchor: {c.name} ({c.record})
                      </span>
                    ))}
                    <span
                      className={`num-tabular rounded-md border px-2 py-0.5 text-[10px] font-bold ${
                        sh.gate2FirstHalfCeiling
                          ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                          : 'border-rose-500/35 bg-rose-500/10 text-rose-300'
                      }`}
                    >
                      λ_1H: {sh.lambda1H} {sh.gate2FirstHalfCeiling ? '< 1.10 ✓' : '≥ 1.10 ✕'}
                    </span>
                    <span
                      className={`num-tabular rounded-md border px-2 py-0.5 text-[10px] font-bold ${
                        sh.strictGate3
                          ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                          : 'border-amber-500/35 bg-amber-500/10 text-amber-300'
                      }`}
                    >
                      2H O0.5: {sh.prob2HOver05Pct}% {sh.strictGate3 ? '≥ 85% ✓' : '< 85%'}
                    </span>
                  </div>
                </div>

                {/* Half-Split Probability Breakdown & Live 0-0 HT Comparator */}
                <div className="space-y-2.5">
                  <div className="rounded-xl border border-slate-800 bg-slate-950/85 p-2.5 space-y-1.5">
                    <div className="num-tabular flex items-center justify-between text-[10px] font-bold">
                      <span className="text-sky-300">1H &gt; 2H: {sh.prob1HHigherPct}%</span>
                      <span className="text-amber-300">Equal (X) Trap: {sh.probEqualPct}%</span>
                      <span className="text-emerald-300">2H &gt; 1H: {sh.prob2HHigherPct}% (@{sh.fairOdd2HHigher})</span>
                    </div>
                    <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-900">
                      <div className="bg-sky-500" style={{ width: `${sh.prob1HHigherPct}%` }} />
                      <div className="bg-amber-500" style={{ width: `${sh.probEqualPct}%` }} />
                      <div className="bg-emerald-500" style={{ width: `${sh.prob2HHigherPct}%` }} />
                    </div>
                  </div>

                  {/* Live 0-0 HT Betwinner Odds Comparator */}
                  <div className="rounded-xl border border-slate-800 bg-slate-950/90 p-2.5 space-y-2 text-[11px]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-violet-300 inline-flex items-center gap-1">
                        <Zap className="h-3.5 w-3.5" /> Sniper-Synced Betwinner Odds &amp; Quarter-Kelly
                      </span>
                      <span className="num-tabular text-[10px] text-slate-400">
                        2H&gt;1H: ≥@{sh.targetOdd2HHigher.toFixed(2)} · 0–0 HT: ≥@{Number(sh.targetOddHtPivot || 1.25).toFixed(2)}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="flex items-center justify-between gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 text-[10px] text-slate-400">
                        <span>2H Highest:</span>
                        <input
                          type="number"
                          step="0.01"
                          min="1.01"
                          placeholder={sh.targetOdd2HHigher.toFixed(2)}
                          value={raw2h}
                          onChange={(e) => updatePivot(m.id, 'odd2hHigher', e.target.value)}
                          className="num-tabular w-14 bg-transparent text-right font-bold text-white focus:outline-none"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 text-[10px] text-slate-400">
                        <span>2H O0.5 (HT):</span>
                        <input
                          type="number"
                          step="0.01"
                          min="1.01"
                          placeholder={Number(sh.targetOddHtPivot || 1.25).toFixed(2)}
                          value={raw2h05}
                          onChange={(e) => updatePivot(m.id, 'odd2hO05', e.target.value)}
                          className="num-tabular w-14 bg-transparent text-right font-bold text-white focus:outline-none"
                        />
                      </label>
                    </div>
                    {pivotWinner ? (
                      <p
                        className={`rounded-lg border px-2.5 py-1.5 font-extrabold ${
                          pivotWinner.startsWith('🟢')
                            ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300'
                            : 'border-amber-500/35 bg-amber-500/10 text-amber-200'
                        }`}
                      >
                        {pivotWinner}
                      </p>
                    ) : (
                      <p className="text-slate-300 leading-snug">{sh.executionTip}</p>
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
