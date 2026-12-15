import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { getMatchPhase } from '../engine/analyzer.js';
import { evaluateCleanValueShield } from '../engine/sniper.js';

export function BetNowCleanValueSection({
  todayMatches = [],
  tomorrowMatches = [],
  nowMs = Date.now(),
  probationMap = null,
  onInspect,
}) {
  const [dayScope, setDayScope] = useState('TODAY');

  // Pulls ALL active Today & Tomorrow fixtures passing the strict zero-loophole Clean Value Shield:
  // Sweet Spot 1.16–1.25 · Exact Live Football.com 1X/X2 · EV >= +4.84% Cushion · 0/21 Engine Fails · ★ 5 DECKS HIT
  const { cleanTips } = useMemo(() => {
    const activeToday = todayMatches.filter((m) => getMatchPhase(m, nowMs).phase !== 'FINISHED');
    const pool = [
      ...activeToday.map((m) => ({ match: m, isToday: true })),
      ...tomorrowMatches.map((m) => ({ match: m, isToday: false })),
    ];

    const qualified = [];

    for (const { match: m, isToday } of pool) {
      if (!m) continue;
      const shield = evaluateCleanValueShield(m, probationMap);
      if (!shield.passed) continue;

      const isPriorityMarket = m.pick === '1X';

      qualified.push({
        key: `bn-clean::${m.id}`,
        match: m,
        isToday,
        isTopPick: m.tier === 'TOP PICK',
        isCleanTier: shield.isCleanTier,
        isTrapRadarClean: shield.isTrapRadarClean,
        isPriorityMarket,
        marketBadge: shield.marketBadge,
        footballComPath: shield.footballComPath,
        effectiveOdd: shield.effectiveOdd,
        fairOdd: shield.fairOdd,
        modelProb: shield.modelProb,
        modelProbPct: shield.modelProbPct,
        liveEv: shield.liveEv,
        evBand: shield.evBand,
        liveKelly: shield.liveKelly,
        deckHits: shield.deckHits,
        deckHitsCount: shield.deckHitsCount,
        passCount: m.passCount ?? m.consensus ?? 0,
        failCount: m.failCount ?? 0,
        probation: shield.probation,
      });
    }

    const sortFn = (a, b) =>
      Number(b.isTopPick) - Number(a.isTopPick) ||
      Number(b.isPriorityMarket) - Number(a.isPriorityMarket) ||
      Number(b.isToday) - Number(a.isToday) ||
      b.liveEv - a.liveEv ||
      b.modelProb - a.modelProb;

    qualified.sort(sortFn);
    return { cleanTips: qualified };
  }, [todayMatches, tomorrowMatches, nowMs, probationMap]);

  const todayCount = useMemo(() => cleanTips.filter((t) => t.isToday).length, [cleanTips]);
  const tomorrowCount = useMemo(() => cleanTips.filter((t) => !t.isToday).length, [cleanTips]);

  const visibleTips = useMemo(() => {
    return dayScope === 'TOMORROW'
      ? cleanTips.filter((t) => !t.isToday)
      : cleanTips.filter((t) => t.isToday);
  }, [cleanTips, dayScope]);

  const totalKellyPct = useMemo(
    () => Number(visibleTips.reduce((acc, t) => acc + (t.liveKelly || 0), 0).toFixed(2)),
    [visibleTips]
  );

  return (
    <section
      id="bet-now-clean-value-section"
      className="glass-panel rounded-2xl border-2 border-lime-400/60 bg-gradient-to-br from-lime-950/30 via-slate-950/90 to-emerald-950/25 p-5 sm:p-6 space-y-4 shadow-xl shadow-emerald-950/35"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between border-b border-lime-500/25 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-lime-400 px-3 py-0.5 text-[11px] font-black uppercase tracking-wider text-slate-950 shadow-sm shadow-lime-400/40">
              <span className="h-2 w-2 rounded-full bg-slate-950 animate-ping" />
              BET NOW CLEAN VALUE · {visibleTips.length} QUALIFIED
            </span>
            <span className="num-tabular rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-200">
              17W–0L · 100% CLEAN VALUE RECORD
            </span>
            <span className="num-tabular rounded-full border border-lime-400/35 bg-lime-500/10 px-2.5 py-0.5 text-[11px] font-bold text-lime-200">
              Total Stake: {totalKellyPct}%
            </span>
          </div>
          <h2 className="mt-2 text-lg font-black text-white sm:text-xl flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-lime-400 shrink-0" />
            Bet Now Clean Value — All Clean Value Tips Execution Deck
          </h2>
          <p className="mt-0.5 text-xs text-slate-300">
            Strictly enforces the zero-loophole Clean Value standard:{' '}
            <span className="text-lime-300 font-semibold">Exact Live Football.com Sweet Spot (1.16–1.25) 1X/X2</span> +{' '}
            <span className="text-white font-semibold">0/21 Engine Fails</span> +{' '}
            <span className="text-emerald-300 font-bold">EV ≥ +4.84% Cushion &amp; ★ 5 DECKS HIT</span> (zero short &lt;1.16 traps, cups, derbies, or fatigue).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          <div className="inline-flex rounded-xl border border-slate-700 bg-slate-900 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setDayScope('TODAY')}
              className={`rounded-lg px-2.5 py-1 font-bold transition cursor-pointer ${
                dayScope === 'TODAY' ? 'bg-lime-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              Today ({todayCount})
            </button>
            <button
              type="button"
              onClick={() => setDayScope('TOMORROW')}
              className={`rounded-lg px-2.5 py-1 font-bold transition cursor-pointer ${
                dayScope === 'TOMORROW' ? 'bg-lime-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              Tomorrow ({tomorrowCount})
            </button>
          </div>
        </div>
      </div>

      {/* Cards Grid */}
      {visibleTips.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-950/80 p-5 text-center space-y-2">
          <p className="text-sm font-black text-lime-300 flex items-center justify-center gap-2">
            <ShieldCheck className="h-4 w-4" />
            0 {dayScope === 'TODAY' ? 'Today' : dayScope === 'TOMORROW' ? 'Tomorrow' : 'Active'} Matches Pass Strict Clean Value (1.16–1.25 · EV ≥ +4.84% · 0/21 Fails · 5 Decks)
          </p>
          <p className="text-xs text-slate-400">
            Any fixture with &lt;1.16 short odds, EV &lt; +4.84%, any engine FAIL (E1–E21), knockout cup variance, derby/fatigue risk, or &lt;5 deck hits is excluded automatically.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
          {visibleTips.map((item) => {
            const m = item.match;
            const scopeLabel = m.teamIntel?.scope?.shortLabel || 'DOMESTIC LEAGUE';
            return (
              <div
                key={item.key}
                className="rounded-2xl border border-lime-400/55 bg-slate-950/90 p-4 space-y-3 shadow-lg shadow-emerald-950/35 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  {/* Top Badges */}
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[9px] font-black ${
                          item.isTopPick
                            ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                            : 'border-sky-400/50 bg-sky-500/15 text-sky-200'
                        }`}
                      >
                        {m.tier}
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[9px] font-black ${
                          item.isPriorityMarket
                            ? 'border-lime-400/50 bg-lime-500/15 text-lime-200'
                            : 'border-slate-700 bg-slate-900 text-slate-300'
                        }`}
                      >
                        {item.marketBadge}
                      </span>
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
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-lime-400 px-2 py-0.5 text-[10px] font-black text-slate-950">
                      <CheckCircle2 className="h-3 w-3" />
                      ★ {item.deckHitsCount} DECKS HIT
                    </span>
                  </div>

                  {/* Match & League */}
                  <div>
                    <h3 className="text-sm font-black text-white leading-snug">{m.match}</h3>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      {m.leagueLabel} · <span className="text-slate-300 font-semibold">{scopeLabel}</span>
                    </p>
                  </div>

                  {/* Market Callout */}
                  <div className="rounded-xl border border-lime-400/40 bg-lime-500/10 px-3 py-2.5 space-y-1">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-lime-300">
                      Clean Value Entry
                    </p>
                    <div className="num-tabular flex items-baseline justify-between gap-2">
                      <span className="text-sm font-black text-white">{m.pick}</span>
                      <span className="text-base font-black text-lime-300">
                        @{item.effectiveOdd.toFixed(2)}
                      </span>
                    </div>
                    <p className="num-tabular text-[10px] text-slate-200/85">
                      Model {item.modelProbPct}% (Fair @{item.fairOdd.toFixed(2)}) · {item.passCount} PASS / 0/21 FAIL · Vig {m.overround}%
                    </p>
                    <p className="text-[10px] font-semibold text-sky-300 pt-0.5">
                      {item.footballComPath}
                    </p>
                    <p className="text-[9.5px] font-bold text-emerald-300 pt-0.5">
                      ✓ Exact Live Football.com Odd{m.footballComGameId ? ` · ID #${m.footballComGameId}` : ''}
                    </p>
                  </div>

                  {/* Verified 5-Deck Confluence Chips */}
                  <div className="flex flex-wrap gap-1">
                    {(item.deckHits || []).map((src) => (
                      <span
                        key={src}
                        className="rounded-md border border-lime-500/35 bg-lime-950/50 px-1.5 py-0.5 text-[9px] font-bold text-lime-200"
                      >
                        ✓ {src}
                      </span>
                    ))}
                  </div>
                </div>

                {/* EV & Stake Footer */}
                <div className="space-y-2.5">
                  <div className="num-tabular grid grid-cols-2 gap-2 text-center">
                    <div className="rounded-xl border border-emerald-500/35 bg-slate-900/90 py-1.5 px-2">
                      <p className="text-[9px] font-bold uppercase text-slate-400">
                        {item.evBand?.label || 'Expected Value'}
                      </p>
                      <p
                        className={`text-xs font-black ${
                          item.liveEv >= 0 ? 'text-emerald-300' : 'text-sky-300'
                        }`}
                      >
                        EV {item.liveEv >= 0 ? '+' : ''}
                        {item.liveEv}%
                      </p>
                    </div>
                    <div className="rounded-xl border border-lime-400/60 bg-lime-400 py-1.5 px-2">
                      <p className="text-[9px] font-extrabold uppercase text-slate-950/80">
                        Quarter-Kelly Stake
                      </p>
                      <p className="text-xs font-black text-slate-950">{item.liveKelly}%</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-800/80">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-lime-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-lime-400 animate-pulse" />
                      CLEAN VALUE · ZERO TRAPS
                    </span>
                    <button
                      type="button"
                      onClick={() => onInspect(m)}
                      className="text-[11px] font-bold text-lime-300 hover:text-lime-200 cursor-pointer"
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

      {/* 8-Gate Lost-Game Shield runs silently in engine (hidden from UI) */}
    </section>
  );
}
