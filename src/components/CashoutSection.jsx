import React, { useMemo, useState } from 'react';
import { CheckCircle2, ShieldCheck, Trophy } from 'lucide-react';
import { getMatchPhase } from '../engine/analyzer.js';
import { evaluateCleanValueShield } from '../engine/sniper.js';

function normalizeMarketKey(marketLabel = '') {
  const raw = String(marketLabel || '').trim();
  if (/over\s*1\.5/i.test(raw)) return 'Over 1.5 Goals';
  if (/2nd\s*half|2h/i.test(raw)) return '2nd Half — Over 0.5 Goals';
  return raw;
}

export function CashoutSection({
  sniperTips = [],
  evBandDecks = null,
  oddsBandDecks = null,
  over15Deck = null,
  secondHalfGoalDeck = null,
  todayMatches = [],
  tomorrowMatches = [],
  earlyNextDayActive = false,
  upcomingTodayCount = 0,
  probationMap = null,
  nowMs = Date.now(),
  onInspect,
}) {
  const [dayScope, setDayScope] = useState('TODAY');

  // Aggregate target-hit (qualified GREEN) Double Chance plays STRICTLY enforcing Clean Value Rules:
  // 1) Exact Live Football.com Double Chance (1X/X2) odds only (>= @1.06, zero estimated odds)
  // 2) Zero-Noise Anti-Loss Shields (no fierce derbies, <96h midweek fatigue, bogey H2H, form slumps, traps, or probation)
  // 3) Double-Chance Protection: Strong Win/Draw prob (>=74%, >=86% if <1.16) + genuine positive EV (>0%)
  const allCashoutPlays = useMemo(() => {
    const merged = new Map();

    const addPlay = (raw, sourceLabel) => {
      if (!raw || !raw.match?.id) return;
      const m = raw.match;
      // Exclude finished matches
      if (raw.isToday && getMatchPhase(m, nowMs).phase === 'FINISHED') return;

      const normMarket = normalizeMarketKey(raw.marketLabel || m.pick);
      // Strictly Double-Chance Protection (1X / X2 only — win on both win and draw)
      if (normMarket !== '1X' && normMarket !== 'X2') return;

      // Enforce the exact same strict Clean Value Shield (Exact Football.com 1X/X2 + Zero-Noise + Genuine +EV)
      const shield = evaluateCleanValueShield(m, probationMap);
      if (!shield.passed) return;

      const dedupeKey = `${m.id}::${normMarket}::${raw.isToday ? 'T' : 'M'}`;

      const existing = merged.get(dedupeKey);
      if (existing) {
        if (!existing.sources.includes(sourceLabel)) {
          existing.sources.push(sourceLabel);
        }
        return;
      }

      merged.set(dedupeKey, {
        key: `cashout::${dedupeKey}`,
        match: m,
        isToday: Boolean(raw.isToday),
        marketLabel: m.pick,
        normMarket,
        marketBadge: shield.marketBadge,
        footballComPath: shield.footballComPath,
        effectiveOdd: shield.effectiveOdd,
        fairOdd: shield.fairOdd,
        targetOdd: Number(raw.targetOdd || shield.fairOdd),
        isDerivedGoal: false,
        modelProb: shield.modelProb,
        modelProbPct: shield.modelProbPct,
        liveEv: shield.liveEv,
        evBand: shield.evBand,
        liveKelly: shield.liveKelly,
        sources: [sourceLabel],
      });
    };

    // 1. Clean Value Primary Source (strict exact Football.com 1X/X2 + Zero-Noise Shield)
    const activeToday = todayMatches.filter((m) => getMatchPhase(m, nowMs).phase !== 'FINISHED');
    const cleanPool = [
      ...activeToday.map((m) => ({ match: m, isToday: true })),
      ...tomorrowMatches.map((m) => ({ match: m, isToday: false })),
    ];
    for (const { match: m, isToday } of cleanPool) {
      if (!m) continue;
      addPlay({ match: m, isToday, marketLabel: m.pick }, 'Clean Value');
    }

    // 2. Tag additional deck confirmations (only Double-Chance plays passing the exact Clean Value Shield)
    for (const t of sniperTips) {
      if (t?.isGreenLight) addPlay(t, 'Bet Now Green-Light');
    }
    for (const t of evBandDecks?.extraWinnersTiered?.qualified || []) {
      addPlay(t, 'Extra Winners (+2–4.99% EV)');
    }
    for (const t of evBandDecks?.tieredOnlyBand?.qualified || []) {
      addPlay(t, 'Tiered-Only Band (+2–4.99% EV)');
    }
    for (const t of evBandDecks?.thinPositiveEv?.qualified || []) {
      addPlay(t, 'Thin +EV (0–1.99%)');
    }
    for (const t of oddsBandDecks?.sweetSpot?.qualified || []) {
      addPlay(t, 'Sweet Spot (1.16–1.25)');
    }
    for (const t of oddsBandDecks?.short?.qualified || []) {
      addPlay(t, 'Short (<1.16)');
    }
    for (const t of oddsBandDecks?.midValue?.qualified || []) {
      addPlay(t, 'Mid Value (1.26–1.40)');
    }
    for (const t of oddsBandDecks?.highValue?.qualified || []) {
      addPlay(t, 'High Value (>1.40)');
    }

    return Array.from(merged.values()).sort((a, b) => {
      const aLive = a.isToday && getMatchPhase(a.match, nowMs).phase === 'LIVE' ? 1 : 0;
      const bLive = b.isToday && getMatchPhase(b.match, nowMs).phase === 'LIVE' ? 1 : 0;
      return (
        bLive - aLive ||
        b.sources.length - a.sources.length ||
        b.liveEv - a.liveEv ||
        b.modelProb - a.modelProb
      );
    });
  }, [
    sniperTips,
    evBandDecks,
    oddsBandDecks,
    over15Deck,
    secondHalfGoalDeck,
    todayMatches,
    tomorrowMatches,
    probationMap,
    nowMs,
  ]);

  const todayCount = useMemo(
    () => allCashoutPlays.filter((p) => p.isToday).length,
    [allCashoutPlays]
  );
  const tomorrowCount = useMemo(
    () => allCashoutPlays.filter((p) => !p.isToday).length,
    [allCashoutPlays]
  );

  const visiblePlays = useMemo(() => {
    return dayScope === 'TOMORROW'
      ? allCashoutPlays.filter((p) => !p.isToday)
      : allCashoutPlays.filter((p) => p.isToday);
  }, [allCashoutPlays, dayScope]);

  const totalKellyPct = useMemo(
    () => Number(visiblePlays.reduce((acc, p) => acc + (p.liveKelly || 0), 0).toFixed(2)),
    [visiblePlays]
  );

  return (
    <section
      id="cashout-section"
      className="glass-panel rounded-2xl border-2 border-emerald-400/80 bg-gradient-to-br from-emerald-950/45 via-slate-950/95 to-teal-950/35 p-5 sm:p-6 space-y-4 shadow-2xl shadow-emerald-950/50"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between border-b border-emerald-500/30 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400 px-3 py-0.5 text-[11px] font-black uppercase tracking-wider text-slate-950 shadow-sm shadow-emerald-400/50">
              <span className="h-2 w-2 rounded-full bg-slate-950 animate-ping" />
              CASHOUT · {visiblePlays.length} TARGET{visiblePlays.length === 1 ? '' : 'S'} HIT
            </span>
            <span className="num-tabular rounded-full border border-emerald-400/45 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-200">
              CLEAN VALUE SHIELD · EXACT FOOTBALL.COM 1X/X2 ONLY
            </span>
            <span className="num-tabular rounded-full border border-slate-700 bg-slate-900 px-2.5 py-0.5 text-[11px] font-bold text-slate-200">
              Total Stake: {totalKellyPct}%
            </span>
            {earlyNextDayActive && (
              <span className="rounded-full border border-sky-400/50 bg-sky-500/20 px-2.5 py-0.5 text-[11px] font-black text-sky-200">
                ⚡ EARLY NEXT-DAY ACTIVE (≤5 LEFT TODAY · BIG OPENING ODDS)
              </span>
            )}
          </div>

          <h2 className="mt-2 text-xl font-black text-white sm:text-2xl flex items-center gap-2">
            <Trophy className="h-6 w-6 text-emerald-400 shrink-0" />
            CASHOUT — All Target-Hit Games Ready to Stake
          </h2>
          <p className="mt-0.5 text-xs text-slate-300">
            Strictly enforces <span className="text-emerald-300 font-bold">Clean Value Rules</span>: exact live{' '}
            <span className="text-white font-semibold">Football.com Double Chance (1X/X2) odds only</span> (no estimates, no @1.01–@1.05 traps) +{' '}
            <span className="text-white font-semibold">Zero-Noise Anti-Loss Shields</span> (zero fierce derbies, &lt;96h midweek fatigue, bogey H2H, form slumps, or probation locks) + strong Win/Draw probability &amp; genuine +EV.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          <div className="inline-flex rounded-xl border border-emerald-500/40 bg-slate-950/90 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setDayScope('TODAY')}
              className={`rounded-lg px-3 py-1 font-bold transition cursor-pointer ${
                dayScope === 'TODAY'
                  ? 'bg-emerald-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Today ({todayCount})
            </button>
            <button
              type="button"
              onClick={() => setDayScope('TOMORROW')}
              className={`rounded-lg px-3 py-1 font-bold transition cursor-pointer ${
                dayScope === 'TOMORROW'
                  ? 'bg-emerald-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Tomorrow ({tomorrowCount})
            </button>
          </div>
        </div>
      </div>

      {/* Target-Hit Cards Grid */}
      {visiblePlays.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-950/80 p-5 text-center space-y-2">
          <p className="text-sm font-black text-emerald-300 flex items-center justify-center gap-2">
            <ShieldCheck className="h-4 w-4" />
            0 {dayScope === 'TODAY' ? 'Today' : 'Tomorrow'} Games Currently Pass the Strict Clean Value Football.com 1X/X2 Shield
          </p>
          <p className="text-xs text-slate-400">
            Scanning live exact Football.com Double Chance (1X/X2) odds every 30s — the moment a zero-noise match hits genuine +EV, it{' '}
            <strong className="text-emerald-300">appears here automatically in GREEN</strong>.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
          {visiblePlays.map((item) => {
            const m = item.match;
            const scopeLabel = m.teamIntel?.scope?.shortLabel || 'DOMESTIC LEAGUE';
            const phase = getMatchPhase(m, nowMs);
            const isLiveNow = item.isToday && phase.phase === 'LIVE';
            return (
              <div
                key={item.key}
                className="rounded-2xl border-2 border-emerald-400/70 bg-gradient-to-br from-emerald-950/35 via-slate-950/95 to-teal-950/25 p-4 space-y-3 shadow-lg shadow-emerald-950/45 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  {/* Top Badges */}
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded border border-emerald-400/55 bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-black text-emerald-200">
                        {item.marketBadge}
                      </span>
                      {isLiveNow ? (
                        <span className="inline-flex items-center gap-1 rounded bg-emerald-500/20 border border-emerald-400/50 px-1.5 py-0.5 text-[10px] font-black text-emerald-200">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-ping" />
                          {phase.label}
                        </span>
                      ) : (
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${
                            m.isEarlyNextDay
                              ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                              : 'bg-slate-900 border-slate-700 text-slate-300'
                          }`}
                        >
                          {m.isEarlyNextDay
                            ? `EARLY NEXT-DAY · ${m.time}`
                            : `${item.isToday ? 'TODAY' : 'TMRW'} · ${m.time}`}
                        </span>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400 px-2 py-0.5 text-[10px] font-black text-slate-950">
                      <CheckCircle2 className="h-3 w-3" />
                      {item.sources.length > 1 ? `★ ${item.sources.length} DECKS HIT` : 'CASHOUT READY'}
                    </span>
                  </div>

                  {/* Match & League */}
                  <div>
                    <h3 className="text-sm font-black text-white leading-snug">{m.match}</h3>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      {m.leagueLabel} · <span className="text-slate-300 font-semibold">{scopeLabel}</span>
                    </p>
                  </div>

                  {/* Actionable Callout */}
                  <div className="rounded-xl border border-emerald-400/45 bg-emerald-500/15 px-3 py-2.5 space-y-1">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-300">
                      Target Hit · Ready to Stake
                    </p>
                    <div className="num-tabular flex items-baseline justify-between gap-2">
                      <span className="text-sm font-black text-white">{item.marketLabel}</span>
                      <span className="text-base font-black text-emerald-300">
                        @{item.effectiveOdd.toFixed(2)}
                      </span>
                    </div>
                    <p className="num-tabular text-[10px] text-slate-200/85">
                      Model {item.modelProbPct}% (Fair @{item.fairOdd.toFixed(2)}) · Overround {m.overround}%
                    </p>
                    <p className="text-[10px] font-semibold text-sky-300 pt-0.5">
                      {item.footballComPath}
                    </p>
                    {m.isFootballComExact && !item.isDerivedGoal ? (
                      <p className="text-[9.5px] font-bold text-emerald-300 pt-0.5">
                        ✓ Exact Live Football.com Odd{m.footballComGameId ? ` · ID #${m.footballComGameId}` : ''}
                      </p>
                    ) : item.isDerivedGoal ? (
                      <p className="text-[9.5px] font-bold text-amber-300 pt-0.5">
                        ⚠ O/U {m.marketTotalLine || '2.5'} Derived Odd — Verify ≥ @{item.targetOdd.toFixed(2)} on Football.com
                      </p>
                    ) : null}
                  </div>

                  {/* Matched Source Decks */}
                  <div className="flex flex-wrap gap-1">
                    {item.sources.map((src) => (
                      <span
                        key={src}
                        className="rounded-md border border-emerald-500/35 bg-emerald-950/60 px-1.5 py-0.5 text-[9px] font-bold text-emerald-200"
                      >
                        ✓ {src}
                      </span>
                    ))}
                  </div>
                </div>

                {/* EV & Recommended Stake Footer */}
                <div className="space-y-2.5">
                  <div className="num-tabular grid grid-cols-2 gap-2 text-center">
                    <div className="rounded-xl border border-emerald-500/35 bg-slate-900/90 py-1.5 px-2">
                      <p className="text-[9px] font-bold uppercase text-slate-400">
                        {item.liveEv >= 0 ? item.evBand?.label || 'Expected Value' : 'Hit-Rate Edge'}
                      </p>
                      <p
                        className={`text-xs font-black ${
                          item.liveEv >= 0 ? 'text-emerald-300' : 'text-sky-300'
                        }`}
                      >
                        {item.liveEv >= 0 ? `EV +${item.liveEv}%` : `Prob ${item.modelProbPct}%`}
                      </p>
                    </div>
                    <div className="rounded-xl border border-emerald-400/60 bg-emerald-400 py-1.5 px-2">
                      <p className="text-[9px] font-extrabold uppercase text-slate-950/80">
                        Recommended Stake
                      </p>
                      <p className="text-xs font-black text-slate-950">{item.liveKelly}%</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-800/80">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-emerald-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      TARGET HIT · AUTO-SYNCED 30s
                    </span>
                    <button
                      type="button"
                      onClick={() => onInspect(m)}
                      className="text-[11px] font-bold text-emerald-300 hover:text-emerald-200 cursor-pointer"
                    >
                      21E Audit →
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
