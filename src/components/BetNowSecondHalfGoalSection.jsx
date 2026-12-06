import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Clock, Eye, ShieldCheck } from 'lucide-react';
import { getMatchPhase } from '../engine/analyzer.js';

export function BetNowSecondHalfGoalSection({
  deck = { qualified: [], watchlist: [], totalScanned: 0 },
  nowMs = Date.now(),
  evMode = 'STANDARD',
  onEvModeChange,
  onInspect,
  onNotifyToast,
}) {
  const [dayScope, setDayScope] = useState('TODAY');
  const [showWatchlist, setShowWatchlist] = useState(false);
  const prevWatchlistKeysRef = useRef(new Set());
  const notifiedKeysRef = useRef(new Set());
  const [newlyPromotedKeys, setNewlyPromotedKeys] = useState(() => new Set());

  const allQualified = deck.qualified || [];
  const allWatchlist = deck.watchlist || [];

  // Detect any hidden Watchlist (match + market) that genuinely hit its target odds and auto-appeared in Qualified (GREEN)
  useEffect(() => {
    const prevWl = prevWatchlistKeysRef.current;
    const promotedNow = [];
    for (const q of allQualified) {
      const mk = q.match?.id ? `${q.match.id}::${q.marketLabel}` : null;
      if (mk && prevWl.has(mk) && !notifiedKeysRef.current.has(mk)) {
        notifiedKeysRef.current.add(mk);
        promotedNow.push({ item: q, mk });
      }
    }
    if (promotedNow.length > 0) {
      setNewlyPromotedKeys((prev) => {
        const next = new Set(prev);
        promotedNow.forEach((p) => next.add(p.mk));
        return next;
      });
      const first = promotedNow[0].item;
      onNotifyToast?.(
        `TARGET HIT (2H Goal): ${first.match.match} (${first.marketLabel} @${first.effectiveOdd.toFixed(2)}) ready to stake!`
      );
    }
    prevWatchlistKeysRef.current = new Set(
      allWatchlist.map((w) => (w.match?.id ? `${w.match.id}::${w.marketLabel}` : null)).filter(Boolean)
    );
  }, [allQualified, allWatchlist, onNotifyToast]);

  const todayCount = useMemo(() => allQualified.filter((t) => t.isToday).length, [allQualified]);
  const tomorrowCount = useMemo(() => allQualified.filter((t) => !t.isToday).length, [allQualified]);

  const visibleQualified = useMemo(() => {
    return dayScope === 'TOMORROW'
      ? allQualified.filter((t) => !t.isToday)
      : allQualified.filter((t) => t.isToday);
  }, [allQualified, dayScope]);

  const visibleWatchlist = useMemo(() => {
    const scoped =
      dayScope === 'TOMORROW'
        ? allWatchlist.filter((t) => !t.isToday)
        : allWatchlist.filter((t) => t.isToday);
    return [...scoped].sort((a, b) => {
      const aLive = getMatchPhase(a.match, nowMs).phase === 'LIVE' ? 1 : 0;
      const bLive = getMatchPhase(b.match, nowMs).phase === 'LIVE' ? 1 : 0;
      return bLive - aLive || b.liveEv - a.liveEv || b.modelProb - a.modelProb;
    });
  }, [allWatchlist, dayScope, nowMs]);

  const totalKellyPct = useMemo(
    () => Number(visibleQualified.reduce((acc, t) => acc + (t.liveKelly || 0), 0).toFixed(2)),
    [visibleQualified]
  );

  return (
    <section
      id="bet-now-2h-goal-section"
      className="glass-panel rounded-2xl border-2 border-violet-400/60 bg-gradient-to-br from-violet-950/35 via-slate-950/90 to-indigo-950/25 p-5 sm:p-6 space-y-4 shadow-xl shadow-violet-950/35"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between border-b border-violet-500/25 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-400 px-3 py-0.5 text-[11px] font-black uppercase tracking-wider text-slate-950 shadow-sm shadow-violet-400/40">
              <span className="h-2 w-2 rounded-full bg-slate-950 animate-ping" />
              BET NOW 2H GOAL · {visibleQualified.length} QUALIFIED
            </span>
            <span className="num-tabular rounded-full border border-violet-400/40 bg-violet-500/15 px-2.5 py-0.5 text-[11px] font-bold text-violet-200">
              Total Stake: {totalKellyPct}%
            </span>
            <span className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
              PROFITABLE ODDS ≥ @1.18 · 2ND HALF OVER 0.5
            </span>
            {visibleWatchlist.length > 0 && (
              <span className="num-tabular rounded-full border border-rose-500/45 bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-bold text-rose-200">
                Waiting Price (Red): {visibleWatchlist.length}
              </span>
            )}
          </div>
          <h2 className="mt-2 text-lg font-black text-white sm:text-xl flex items-center gap-2">
            <Clock className="h-5 w-5 text-violet-400 shrink-0" />
            Bet Now 2H Goal — Profitable 2nd-Half Goal Execution Deck
          </h2>
          <p className="mt-0.5 text-xs text-slate-300">
            Evaluates all <span className="text-white font-semibold">{deck.totalScanned}</span> active system matches via Half-Split Poisson + 11 Verified 2H Anchor Clubs + E12 Bench Depth &amp; E13 Fatigue — only{' '}
            <span className="text-violet-300 font-bold">Odd ≥ @1.18</span>,{' '}
            <span className="text-emerald-300 font-bold">P(2H Goal) ≥ 76% (λ_2H ≥ 1.43)</span>, and{' '}
            <span className="text-white font-semibold">
              {evMode === 'STRICT_5PCT' ? 'EV ≥ +5.0%' : 'EV ≥ +2.0%'}
            </span>{' '}
            qualify.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          {/* EV Mode Toggle */}
          {onEvModeChange && (
            <div className="inline-flex rounded-xl border border-slate-700 bg-slate-900 p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => onEvModeChange('STANDARD')}
                className={`rounded-lg px-2.5 py-1 font-bold transition cursor-pointer ${
                  evMode !== 'STRICT_5PCT'
                    ? 'bg-violet-400 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Tiered EV
              </button>
              <button
                type="button"
                onClick={() => onEvModeChange('STRICT_5PCT')}
                className={`rounded-lg px-2.5 py-1 font-bold transition cursor-pointer ${
                  evMode === 'STRICT_5PCT'
                    ? 'bg-emerald-400 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Strict +5% EV
              </button>
            </div>
          )}

          {/* Day Scope Filter */}
          <div className="inline-flex rounded-xl border border-slate-700 bg-slate-900 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setDayScope('TODAY')}
              className={`rounded-lg px-2.5 py-1 font-bold transition cursor-pointer ${
                dayScope === 'TODAY' ? 'bg-violet-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              Today ({todayCount})
            </button>
            <button
              type="button"
              onClick={() => setDayScope('TOMORROW')}
              className={`rounded-lg px-2.5 py-1 font-bold transition cursor-pointer ${
                dayScope === 'TOMORROW' ? 'bg-violet-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              Tomorrow ({tomorrowCount})
            </button>
          </div>

          {visibleWatchlist.length > 0 && (
            <button
              type="button"
              onClick={() => setShowWatchlist((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-bold transition cursor-pointer ${
                showWatchlist
                  ? 'border-violet-400 bg-violet-500/20 text-violet-200'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-violet-400/60'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              {showWatchlist
                ? `Hide Watchlist (${visibleWatchlist.length})`
                : `Watchlist (${visibleWatchlist.length})`}
            </button>
          )}
        </div>
      </div>

      {/* Qualified 2H Goal (GREEN — Ready to Stake) + Watchlist (RED — Waiting for Target Value Price, Auto-Turns Green) */}
      {visibleQualified.length === 0 && (!showWatchlist || visibleWatchlist.length === 0) ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-950/80 p-5 text-center space-y-2">
          <p className="text-sm font-black text-emerald-300 flex items-center justify-center gap-2">
            <ShieldCheck className="h-4 w-4" />
            {dayScope === 'TODAY'
              ? '0 Today Matches Currently Clear the Profitable 2H Goal Odds Floor (≥@1.18 +EV)'
              : '0 Tomorrow Matches Currently Clear the Profitable 2H Goal Odds Floor (≥@1.18 +EV)'}
          </p>
          <p className="text-xs text-slate-400">
            Hidden Watchlist games are auto-monitored every 30s — any game that hits its profitable 2H Goal target odds (or 0–0 HT drift) will{' '}
            <strong className="text-emerald-300">automatically appear here in GREEN by itself</strong>.
            {visibleWatchlist.length > 0 && (
              <button
                type="button"
                onClick={() => setShowWatchlist(true)}
                className="ml-2 font-bold text-rose-300 underline hover:text-rose-200 cursor-pointer"
              >
                View {visibleWatchlist.length} Hidden Watchlist Match(es) →
              </button>
            )}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleQualified.length === 0 && showWatchlist && visibleWatchlist.length > 0 && (
            <div className="rounded-xl border border-rose-500/35 bg-rose-950/25 px-4 py-2.5 text-xs text-rose-100 flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold">
                0 Green Ready Cards Yet — {visibleWatchlist.length} {dayScope === 'TODAY' ? 'Today' : 'Tomorrow'} 2H Goal Game(s) Armed in <strong className="text-rose-300">RED</strong> Below (Auto-Turns <strong className="text-emerald-300">GREEN</strong> at Target Price)
              </span>
              <span className="text-[11px] text-rose-200/80">Auto-Scanning Live Odds Every 30s</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
            {/* GREEN CARDS — Target Value Price Hit · Ready to Stake */}
            {visibleQualified.map((item) => {
              const m = item.match;
              const scopeLabel = m.teamIntel?.scope?.shortLabel || 'DOMESTIC LEAGUE';
              const phase = getMatchPhase(m, nowMs);
              const isLiveNow = item.isToday && phase.phase === 'LIVE';
              return (
                <div
                  key={item.key}
                  className="rounded-2xl border-2 border-emerald-400/65 bg-gradient-to-br from-emerald-950/30 via-slate-950/90 to-teal-950/20 p-4 space-y-3 shadow-lg shadow-emerald-950/40 flex flex-col justify-between transition-colors duration-300"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded border border-emerald-400/55 bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-black text-emerald-200">
                          2H GOAL (O0.5)
                        </span>
                        {isLiveNow ? (
                          <span className="inline-flex items-center gap-1 rounded bg-emerald-500/20 border border-emerald-400/50 px-1.5 py-0.5 text-[10px] font-black text-emerald-200">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-ping" />
                            {phase.label}
                          </span>
                        ) : (
                          <span className="rounded bg-slate-900 border border-slate-700 px-1.5 py-0.5 text-[10px] font-bold text-slate-300">
                            {item.isToday ? 'TODAY' : 'TMRW'} · {m.time}
                          </span>
                        )}
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black bg-emerald-400 text-slate-950 ${
                          item.isHalftimeZeroZero ? 'animate-pulse' : ''
                        }`}
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        {item.isHalftimeZeroZero
                          ? 'LIVE 0–0 HT · BET NOW'
                          : newlyPromotedKeys.has(`${m.id}::${item.marketLabel}`)
                          ? '⚡ TARGET HIT · BET NOW 2H'
                          : 'BET NOW 2H'}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-sm font-black text-white leading-snug">{m.match}</h3>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {m.leagueLabel} · <span className="text-slate-300 font-semibold">{scopeLabel}</span>
                      </p>
                    </div>

                    <div className="rounded-xl border border-emerald-400/45 bg-emerald-500/15 px-3 py-2.5 space-y-1">
                      <p className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-300">
                        Profitable 2nd-Half Goal Entry · Ready to Stake
                      </p>
                      <div className="num-tabular flex items-baseline justify-between gap-2">
                        <span className="text-sm font-black text-white">{item.marketLabel}</span>
                        <span className="text-base font-black text-emerald-300">
                          @{item.effectiveOdd.toFixed(2)}
                        </span>
                      </div>
                      <p className="num-tabular text-[10px] text-emerald-100/85">
                        Model {item.modelProbPct}% (Fair @{item.fairOdd.toFixed(2)}) · λ_2H {item.lambda2H} (1H {item.lambda1H})
                      </p>
                      <p className="text-[10px] font-semibold text-sky-300 pt-0.5">
                        {item.footballComPath}
                      </p>
                      {!item.isEstimatedOdd ? (
                        <p className="text-[9.5px] font-bold text-emerald-300 pt-0.5">
                          ✓ Exact Live Football.com 2H Over 0.5 Odd
                        </p>
                      ) : (
                        <p className="text-[9.5px] font-bold text-amber-300 pt-0.5">
                          ⚠ O/U {m.marketTotalLine || '2.5'} Derived — Verify ≥ @{item.targetOdd.toFixed(2)} on Football.com
                        </p>
                      )}
                    </div>

                    {item.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {item.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-md border border-slate-700/80 bg-slate-900/90 px-1.5 py-0.5 text-[9px] font-bold text-slate-300"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2.5">
                    <div className="num-tabular grid grid-cols-2 gap-2 text-center">
                      <div className="rounded-xl border border-emerald-500/35 bg-slate-900/90 py-1.5 px-2">
                        <p className="text-[9px] font-bold uppercase text-slate-400">
                          {item.evBand?.label || 'Expected Value'}
                        </p>
                        <p className="text-xs font-black text-emerald-300">EV +{item.liveEv}%</p>
                      </div>
                      <div className="rounded-xl border border-emerald-400/60 bg-emerald-400 py-1.5 px-2">
                        <p className="text-[9px] font-extrabold uppercase text-slate-950/80">
                          Quarter-Kelly Stake
                        </p>
                        <p className="text-xs font-black text-slate-950">{item.liveKelly}%</p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-800/80">
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-emerald-300">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        TARGET HIT · READY TO STAKE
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

            {/* RED FULL-SIZE WATCHLIST CARDS — Waiting for Target Value Price (Auto-Turns Green When Target Hit) */}
            {showWatchlist &&
              visibleWatchlist.map((item) => {
                const m = item.match;
                const scopeLabel = m.teamIntel?.scope?.shortLabel || 'DOMESTIC LEAGUE';
                const phase = getMatchPhase(m, nowMs);
                const isLiveNow = item.isToday && phase.phase === 'LIVE';
                return (
                  <div
                    key={`wl-${item.key}`}
                    data-watchlist-card="true"
                    className="rounded-2xl border-2 border-rose-500/65 bg-gradient-to-br from-rose-950/40 via-slate-950/90 to-red-950/25 p-4 space-y-3 shadow-lg shadow-rose-950/40 flex flex-col justify-between transition-colors duration-300"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded border border-rose-400/55 bg-rose-500/20 px-1.5 py-0.5 text-[9px] font-black text-rose-200">
                            2H GOAL (O0.5)
                          </span>
                          {isLiveNow ? (
                            <span className="inline-flex items-center gap-1 rounded bg-rose-500/25 border border-rose-400/60 px-1.5 py-0.5 text-[10px] font-black text-rose-200">
                              <span className="h-1.5 w-1.5 rounded-full bg-rose-400 animate-ping" />
                              {phase.label}
                            </span>
                          ) : (
                            <span className="rounded bg-rose-950/70 border border-rose-500/40 px-1.5 py-0.5 text-[10px] font-bold text-rose-200">
                              {item.isToday ? `PLAYING TODAY · ${m.time}` : `TMRW · ${m.time}`}
                            </span>
                          )}
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-black text-white">
                          <Clock className="h-3 w-3" />
                          WAIT PRICE
                        </span>
                      </div>

                      <div>
                        <h3 className="text-sm font-black text-white leading-snug">{m.match}</h3>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          {m.leagueLabel} · <span className="text-slate-300 font-semibold">{scopeLabel}</span>
                        </p>
                      </div>

                      <div className="rounded-xl border border-rose-500/45 bg-rose-500/15 px-3 py-2.5 space-y-1">
                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-rose-300">
                          Waiting for Target Value Price
                        </p>
                        <div className="num-tabular flex items-baseline justify-between gap-2">
                          <span className="text-sm font-black text-white">{item.marketLabel}</span>
                          <span className="text-base font-black text-rose-300">
                            @{item.effectiveOdd.toFixed(2)}
                          </span>
                        </div>
                        <p className="num-tabular text-[10px] text-rose-100/85">
                          Model {item.modelProbPct}% (Fair @{item.fairOdd.toFixed(2)}) · λ_2H {item.lambda2H} (1H {item.lambda1H})
                        </p>
                        <p className="text-[10px] font-semibold text-sky-300 pt-0.5">
                          {item.footballComPath}
                        </p>
                      </div>

                      {item.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {item.tags.map((tag) => (
                            <span
                              key={tag}
                              className="rounded-md border border-rose-500/30 bg-rose-950/40 px-1.5 py-0.5 text-[9px] font-bold text-rose-200/90"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="space-y-2.5">
                      <div className="num-tabular grid grid-cols-2 gap-2 text-center">
                        <div className="rounded-xl border border-rose-500/40 bg-slate-900/90 py-1.5 px-2">
                          <p className="text-[9px] font-bold uppercase text-rose-300/80">
                            Current Price EV
                          </p>
                          <p className="text-xs font-black text-rose-300">
                            EV {item.liveEv >= 0 ? '+' : ''}
                            {item.liveEv}%
                          </p>
                        </div>
                        <div className="rounded-xl border border-rose-400/70 bg-rose-500 py-1.5 px-2">
                          <p className="text-[9px] font-extrabold uppercase text-rose-50/90">
                            Turns Green At
                          </p>
                          <p className="text-xs font-black text-white">≥ @{item.targetOdd.toFixed(2)}</p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-rose-500/25">
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-rose-300">
                          <span className="h-1.5 w-1.5 rounded-full bg-rose-400 animate-pulse" />
                          AUTO-WATCHING 30s · TURNS GREEN WHEN HIT
                        </span>
                        <button
                          type="button"
                          onClick={() => onInspect(m)}
                          className="text-[11px] font-bold text-rose-300 hover:text-rose-200 cursor-pointer"
                        >
                          21E Audit →
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}
    </section>
  );
}
