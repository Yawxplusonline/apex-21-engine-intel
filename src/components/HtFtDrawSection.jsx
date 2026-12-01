import React, { useState } from 'react';
import { Scale, ShieldAlert, Zap } from 'lucide-react';
import { HT_FT_DRAW_CLUBS } from '../engine/constants.js';
import { getMatchPhase } from '../engine/analyzer.js';
import { computeExpectedValue, computeQuarterKellyStake } from '../engine/quant.js';

export function HtFtDrawSection({
  todayMatches,
  tomorrowMatches,
  nowMs,
  bankrollNum = 1000,
  liveOddOverrides = {},
  onLiveOddChange,
  onInspect,
}) {
  const [dayScope, setDayScope] = useState('TODAY');
  const [gateFilter, setGateFilter] = useState('ALL');
  const [showRegistry, setShowRegistry] = useState(false);
  const [localOdds, setLocalOdds] = useState({});

  const todayQualified = todayMatches.filter(
    (m) => getMatchPhase(m, nowMs).phase !== 'FINISHED' && m.htFtDraw?.qualified
  );
  const tomorrowQualified = tomorrowMatches.filter((m) => m.htFtDraw?.qualified);

  const baseList = dayScope === 'TODAY' ? todayQualified : tomorrowQualified;
  const displayList = baseList.filter((m) => {
    if (gateFilter === 'ALGERIA') return m.htFtDraw.isAlgeriaRestricted;
    if (gateFilter === 'PASSED_4') return m.htFtDraw.allFourGatesPassed;
    if (gateFilter === 'ANCHORS') return m.htFtDraw.isAnchorClub;
    return true;
  });

  const tier1Clubs = HT_FT_DRAW_CLUBS.filter((c) => c.tier === 'TIER1_HT');
  const tier2Clubs = HT_FT_DRAW_CLUBS.filter((c) => c.tier === 'TIER2_FT');

  function getOddValue(matchId, field) {
    const key = field === 'htft' ? `htft::${matchId}` : `ht1h::${matchId}`;
    if (onLiveOddChange) return liveOddOverrides[key] ?? '';
    return localOdds[key] ?? '';
  }

  function updateOdd(matchId, field, value) {
    const key = field === 'htft' ? `htft::${matchId}` : `ht1h::${matchId}`;
    if (onLiveOddChange) onLiveOddChange(key, value);
    else setLocalOdds((prev) => ({ ...prev, [key]: value }));
  }

  return (
    <section
      id="ht-ft-draw-section"
      className="glass-panel rounded-2xl border border-amber-500/35 p-5 sm:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-800 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-amber-400/45 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-black text-amber-300">
              HT / FT DRAW ENGINE · 1ST HALF OR MATCH RESULT (X)
            </span>
            <span className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
              🇩🇿 ALL ALGERIA LIGUE 1 GAMES RESTRICTED HERE (ZERO 1X/X2)
            </span>
          </div>
          <h2 className="mt-1.5 text-base font-black text-white sm:text-lg flex items-center gap-2">
            <Scale className="h-5 w-5 text-amber-400 shrink-0" />
            1st-Half Result OR Match Result (Draw) Terminal &amp; Football.com / Betwinner Comparator
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Computes exact Half-Split Poisson probability{' '}
            <code className="rounded bg-slate-900 px-1 py-0.5 text-amber-300">
              P(HT=X ∪ FT=X) = P(1H X) + P(FT X) − P(1H X)×P(2H X)
            </code>{' '}
            for <span className="text-white font-semibold">1st Half or Match Result — X</span> (protects `1–0 HT → 1–1 FT` comebacks) vs. plain{' '}
            <span className="text-sky-300 font-semibold">1st Half Draw (X)</span>. Strictly skips any fixture failing even 1 gate.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          <div className="inline-flex rounded-xl border border-slate-700 bg-slate-900 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setDayScope('TODAY')}
              className={`rounded-lg px-2.5 py-1 font-bold transition cursor-pointer ${
                dayScope === 'TODAY' ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              Today ({todayQualified.length})
            </button>
            <button
              type="button"
              onClick={() => setDayScope('TOMORROW')}
              className={`rounded-lg px-2.5 py-1 font-bold transition cursor-pointer ${
                dayScope === 'TOMORROW' ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              Tomorrow ({tomorrowQualified.length})
            </button>
          </div>
          <button
            type="button"
            onClick={() => setShowRegistry((v) => !v)}
            className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-[11px] font-bold text-slate-200 hover:border-amber-400/60 hover:text-amber-300 cursor-pointer"
          >
            {showRegistry ? 'Hide 18-Club Registry' : 'View 18-Club Registry'}
          </button>
        </div>
      </div>

      {/* 4-Gate Pre-Match Qualification Filter Strip */}
      <div className="grid grid-cols-1 gap-2.5 text-[11px] sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3">
          <p className="font-extrabold text-amber-300">Gate 1 · Opp Scoring &lt; 1.80 GF/g</p>
          <p className="mt-1 text-slate-400">
            Rejects clashes vs runaway 2.0+ GF/g attacks (e.g., Bayern, Al-Hilal) where an early 2–0 kills both HT &amp; FT draws.
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3">
          <p className="font-extrabold text-sky-300">Gate 2 · Combined Avg &lt; 2.40/g</p>
          <p className="mt-1 text-slate-400">
            Targets low-tempo games (`≤ 1.20` each) keeping `0–0` and `1–1` alive at both 45&apos; and 90&apos;.
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3">
          <p className="font-extrabold text-teal-300">Gate 3 · Table Parity (≤ 5 Pts)</p>
          <p className="mt-1 text-slate-400">
            Matches balanced mid-table / parity rivals (`≤ 5 pts` gap or tight 1X2 odds spread) with zero talent mismatch.
          </p>
        </div>
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
          <p className="font-extrabold text-emerald-300">Gate 4 · League Only · 1–2 Legs Max</p>
          <p className="mt-1 text-slate-300">
            Skip cups &amp; dead rubbers. Betwinner → <span className="text-white font-semibold">1st Half / Full Time → 1st Half or Match Result (X)</span> · Quarter-Kelly ≤ 3%.
          </p>
        </div>
      </div>

      {/* Sub-Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
        {[
          { id: 'ALL', label: `All Candidates (${baseList.length})` },
          {
            id: 'ALGERIA',
            label: `🇩🇿 Algeria Ligue 1 (${baseList.filter((m) => m.htFtDraw.isAlgeriaRestricted).length})`,
          },
          {
            id: 'PASSED_4',
            label: `4/4 Gates Passed (${baseList.filter((m) => m.htFtDraw.allFourGatesPassed).length})`,
          },
          {
            id: 'ANCHORS',
            label: `18-Club Anchors (${baseList.filter((m) => m.htFtDraw.isAnchorClub).length})`,
          },
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setGateFilter(f.id)}
            className={`rounded-lg px-3 py-1.5 font-bold transition cursor-pointer ${
              gateFilter === f.id
                ? 'bg-amber-400 text-slate-950'
                : 'border border-slate-700 bg-slate-900 text-slate-300 hover:text-white'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Expandable 18-Club Registry */}
      {showRegistry && (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 rounded-2xl border border-slate-800 bg-slate-950/85 p-4 text-[11px]">
          <div className="space-y-2">
            <p className="font-black uppercase tracking-wider text-amber-300">
              Tier 1 · 1st-Half Draw Specialists (90%–100% Last 10 · 11 Clubs)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {tier1Clubs.map((c) => (
                <span
                  key={c.name}
                  className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 font-semibold text-amber-100"
                >
                  <strong className="text-white">{c.name}</strong> · {c.league} ·{' '}
                  <span className="text-emerald-300">{c.record}</span>
                </span>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <p className="font-black uppercase tracking-wider text-sky-300">
              Tier 2 · Consecutive Full-Time Draw Streaks (7 Clubs)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {tier2Clubs.map((c) => (
                <span
                  key={c.name}
                  className="rounded-lg border border-sky-500/35 bg-sky-500/10 px-2.5 py-1 font-semibold text-sky-100"
                >
                  <strong className="text-white">{c.name}</strong> · {c.league} ·{' '}
                  <span className="text-emerald-300">{c.record}</span>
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
            No {dayScope === 'TODAY' ? 'active today' : 'tomorrow'} fixtures currently match this HT/FT Draw filter.
            {dayScope === 'TODAY' && tomorrowQualified.length > 0 && (
              <button
                type="button"
                onClick={() => setDayScope('TOMORROW')}
                className="ml-2 font-bold text-amber-300 underline hover:text-amber-200 cursor-pointer"
              >
                View {tomorrowQualified.length} Tomorrow Candidate(s) →
              </button>
            )}
            {dayScope === 'TOMORROW' && todayQualified.length > 0 && (
              <button
                type="button"
                onClick={() => setDayScope('TODAY')}
                className="ml-2 font-bold text-amber-300 underline hover:text-amber-200 cursor-pointer"
              >
                View {todayQualified.length} Today Candidate(s) →
              </button>
            )}
          </div>
        ) : (
          displayList.map((m) => {
            const d = m.htFtDraw;
            const rawHtFt = getOddValue(m.id, 'htft');
            const raw1H = getOddValue(m.id, 'ht1h');
            const oHtFt = parseFloat(rawHtFt);
            const o1H = parseFloat(raw1H);
            const hasHtFt = Number.isFinite(oHtFt) && oHtFt > 1.005;
            const has1H = Number.isFinite(o1H) && o1H > 1.005;

            const probHtFt = d.probHtOrFtDrawPct / 100;
            const prob1H = d.prob1HDrawPct / 100;

            const evHtFt = hasHtFt ? computeExpectedValue(probHtFt, oHtFt) : d.evHtOrFtPct;
            const kellyHtFt = !d.allFourGatesPassed
              ? 0
              : hasHtFt
              ? computeQuarterKellyStake(probHtFt, oHtFt, 1.16)
              : d.kellyHtOrFtPct;
            const unitsHtFt = Number(((bankrollNum * kellyHtFt) / 100).toFixed(1));
            const greenHtFt =
              d.allFourGatesPassed && hasHtFt && oHtFt >= d.targetOddHtOrFtDraw && evHtFt >= 1.5 && kellyHtFt > 0;

            const ev1H = has1H ? computeExpectedValue(prob1H, o1H) : null;
            const kelly1H =
              !d.allFourGatesPassed || !has1H
                ? 0
                : computeQuarterKellyStake(prob1H, o1H, 1.16);
            const units1H = Number(((bankrollNum * kelly1H) / 100).toFixed(1));
            const green1H =
              d.allFourGatesPassed && has1H && o1H >= d.targetOdd1HDraw && ev1H >= 1.5 && kelly1H > 0;

            let comparatorMsg = null;
            if (!d.allFourGatesPassed && (hasHtFt || has1H)) {
              comparatorMsg = `🛑 4-GATE SKIP ACTIVE (${d.failedGates.join(', ')}) — 0% Quarter-Kelly stake enforced.`;
            } else if (hasHtFt && has1H) {
              if (evHtFt >= ev1H) {
                comparatorMsg = greenHtFt
                  ? `🟢 GREEN LIGHT: "HT or FT Draw (X)" @ ${oHtFt.toFixed(2)} beats Plain 1H Draw (+${(evHtFt - ev1H).toFixed(1)}% EV) · EV +${evHtFt}% · Quarter-Kelly ${kellyHtFt}% (${unitsHtFt}u)`
                  : `"HT or FT Draw (X)" @ ${oHtFt.toFixed(2)} has higher EV (${evHtFt >= 0 ? '+' : ''}${evHtFt}% vs ${ev1H >= 0 ? '+' : ''}${ev1H}%) · Wait ≥ @${d.targetOddHtOrFtDraw.toFixed(2)} for Green Light`;
              } else {
                comparatorMsg = green1H
                  ? `🟢 GREEN LIGHT: Plain "1H Draw (X)" @ ${o1H.toFixed(2)} beats HT/FT (+${(ev1H - evHtFt).toFixed(1)}% EV) · EV +${ev1H}% · Quarter-Kelly ${kelly1H}% (${units1H}u)`
                  : `Plain "1H Draw (X)" @ ${o1H.toFixed(2)} has higher EV (${ev1H >= 0 ? '+' : ''}${ev1H}% vs ${evHtFt >= 0 ? '+' : ''}${evHtFt}%) · Wait ≥ @${d.targetOdd1HDraw.toFixed(2)} for Green Light`;
              }
            } else if (hasHtFt) {
              comparatorMsg = greenHtFt
                ? `🟢 GREEN LIGHT: "1st Half or Match Result — X" @ ${oHtFt.toFixed(2)} · EV +${evHtFt}% · Quarter-Kelly ${kellyHtFt}% (${unitsHtFt}u)`
                : `"HT or FT Draw (X)" @ ${oHtFt.toFixed(2)} · EV ${evHtFt >= 0 ? '+' : ''}${evHtFt}% · Wait ≥ @${d.targetOddHtOrFtDraw.toFixed(2)} for Green Light`;
            } else if (has1H) {
              comparatorMsg = green1H
                ? `🟢 GREEN LIGHT: Plain "1H Draw (X)" @ ${o1H.toFixed(2)} · EV +${ev1H}% · Quarter-Kelly ${kelly1H}% (${units1H}u)`
                : `Plain "1H Draw (X)" @ ${o1H.toFixed(2)} · EV ${ev1H >= 0 ? '+' : ''}${ev1H}% · Wait ≥ @${d.targetOdd1HDraw.toFixed(2)} for Green Light`;
            }

            return (
              <div
                key={m.id}
                className={`mission-card ${
                  d.allFourGatesPassed ? 'tier-top' : 'tier-alert'
                } rounded-2xl p-4 space-y-3 flex flex-col justify-between`}
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`rounded-lg border px-2.5 py-0.5 text-[10px] font-black ${
                        d.allFourGatesPassed
                          ? d.isAnchorClub
                            ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                            : 'border-amber-400/45 bg-amber-500/15 text-amber-200'
                          : 'border-rose-500/45 bg-rose-500/15 text-rose-200'
                      }`}
                    >
                      {d.statusLabel}
                    </span>
                    <span className="num-tabular text-[11px] font-bold text-slate-400">
                      {m.leagueLabel} · {m.time}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-black text-white">{m.match}</h3>
                    <button
                      type="button"
                      onClick={() => onInspect(m)}
                      className="text-[11px] font-bold text-amber-300 hover:text-amber-200 shrink-0 cursor-pointer"
                    >
                      21E Audit →
                    </button>
                  </div>

                  {/* Matched Registry Anchor Tags + 4-Gate Status Pills */}
                  <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
                    {d.matchedClubs.map((c) => (
                      <span
                        key={c.name}
                        className="rounded-md border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-amber-200"
                      >
                        Anchor: {c.name} ({c.record})
                      </span>
                    ))}
                    <span
                      className={`num-tabular rounded-md border px-2 py-0.5 ${
                        d.gate1OppCeiling
                          ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                          : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                      }`}
                    >
                      G1 Max GF: {d.maxScoringRate} {d.gate1OppCeiling ? '<1.80 ✓' : '≥1.80 ✕'}
                    </span>
                    <span
                      className={`num-tabular rounded-md border px-2 py-0.5 ${
                        d.gate2CombinedUnder240
                          ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                          : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                      }`}
                    >
                      G2 Total xG: {d.combinedGoalAvg} {d.gate2CombinedUnder240 ? '<2.40 ✓' : '≥2.40 ✕'}
                    </span>
                    <span
                      className={`num-tabular rounded-md border px-2 py-0.5 ${
                        d.gate3Parity
                          ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                          : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                      }`}
                    >
                      G3 Parity: {d.pointsGap !== null ? `${d.pointsGap} pts` : `Δ${d.marketSpread}`}{' '}
                      {d.gate3Parity ? '✓' : '✕'}
                    </span>
                    <span
                      className={`rounded-md border px-2 py-0.5 ${
                        d.gate4LeagueOnly
                          ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                          : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                      }`}
                    >
                      G4 League {d.gate4LeagueOnly ? '✓' : '✕'}
                    </span>
                  </div>
                </div>

                {/* Probability Breakdown & Betwinner Live Comparator */}
                <div className="space-y-2.5">
                  <div className="rounded-xl border border-slate-800 bg-slate-950/85 p-2.5 space-y-1.5">
                    <div className="num-tabular flex flex-wrap items-center justify-between gap-1 text-[10px] font-bold">
                      <span className="text-sky-300">
                        1H Draw: {d.prob1HDrawPct}% (@{d.fairOdd1HDraw})
                      </span>
                      <span className="text-teal-300">
                        2H Rescue: +{d.rescueEdgePct}%
                      </span>
                      <span className="text-amber-300">
                        HT X or FT X: {d.probHtOrFtDrawPct}% (@{d.fairOddHtOrFtDraw})
                      </span>
                    </div>
                    <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-900">
                      <div className="bg-sky-400" style={{ width: `${d.prob1HDrawPct}%` }} />
                      <div className="bg-amber-400" style={{ width: `${d.rescueEdgePct}%` }} />
                    </div>
                  </div>

                  {/* Sniper-Synced Football.com / Betwinner Comparator */}
                  <div className="rounded-xl border border-slate-800 bg-slate-950/90 p-2.5 space-y-2 text-[11px]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-amber-300 inline-flex items-center gap-1">
                        <Zap className="h-3.5 w-3.5" /> Football.com / Betwinner Draw Comparator
                      </span>
                      <span className="num-tabular text-[10px] text-slate-400">
                        HT/FT X: ≥@{d.targetOddHtOrFtDraw.toFixed(2)} · 1H X: ≥@{d.targetOdd1HDraw.toFixed(2)}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <label className="flex items-center justify-between gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 text-[10px] text-slate-400">
                        <span>HT or FT (X):</span>
                        <input
                          type="number"
                          step="0.01"
                          min="1.01"
                          placeholder={d.targetOddHtOrFtDraw.toFixed(2)}
                          value={rawHtFt}
                          onChange={(e) => updateOdd(m.id, 'htft', e.target.value)}
                          className="num-tabular w-14 bg-transparent text-right font-bold text-white focus:outline-none"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 text-[10px] text-slate-400">
                        <span>Plain 1H (X):</span>
                        <input
                          type="number"
                          step="0.01"
                          min="1.01"
                          placeholder={d.targetOdd1HDraw.toFixed(2)}
                          value={raw1H}
                          onChange={(e) => updateOdd(m.id, 'ht1h', e.target.value)}
                          className="num-tabular w-14 bg-transparent text-right font-bold text-white focus:outline-none"
                        />
                      </label>
                    </div>

                    {comparatorMsg ? (
                      <p
                        className={`rounded-lg border px-2.5 py-1.5 font-extrabold ${
                          comparatorMsg.startsWith('🟢')
                            ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300'
                            : comparatorMsg.startsWith('🛑')
                            ? 'border-rose-500/45 bg-rose-500/15 text-rose-200'
                            : 'border-amber-500/35 bg-amber-500/10 text-amber-200'
                        }`}
                      >
                        {comparatorMsg}
                      </p>
                    ) : (
                      <p className="text-slate-300 leading-snug flex items-start gap-1.5">
                        {!d.allFourGatesPassed && (
                          <ShieldAlert className="h-3.5 w-3.5 text-rose-400 shrink-0 mt-0.5" />
                        )}
                        <span>{d.executionTip}</span>
                      </p>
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
