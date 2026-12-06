import React, { useMemo, useState } from 'react';
import { CheckCircle2, ClipboardCheck, Clock, Copy, Eye, ShieldCheck } from 'lucide-react';

export function BetNowSecondHalfGoalSection({
  deck = { qualified: [], watchlist: [], totalScanned: 0 },
  evMode = 'STANDARD',
  onEvModeChange,
  onInspect,
  onNotifyToast,
}) {
  const [dayScope, setDayScope] = useState('ALL');
  const [showWatchlist, setShowWatchlist] = useState(false);
  const [copied, setCopied] = useState(false);

  const allQualified = deck.qualified || [];
  const allWatchlist = deck.watchlist || [];

  const todayCount = useMemo(() => allQualified.filter((t) => t.isToday).length, [allQualified]);
  const tomorrowCount = useMemo(() => allQualified.filter((t) => !t.isToday).length, [allQualified]);

  const visibleQualified = useMemo(() => {
    if (dayScope === 'TODAY') return allQualified.filter((t) => t.isToday);
    if (dayScope === 'TOMORROW') return allQualified.filter((t) => !t.isToday);
    return allQualified;
  }, [allQualified, dayScope]);

  const visibleWatchlist = useMemo(() => {
    if (dayScope === 'TODAY') return allWatchlist.filter((t) => t.isToday);
    if (dayScope === 'TOMORROW') return allWatchlist.filter((t) => !t.isToday);
    return allWatchlist;
  }, [allWatchlist, dayScope]);

  const totalKellyPct = useMemo(
    () => Number(visibleQualified.reduce((acc, t) => acc + (t.liveKelly || 0), 0).toFixed(2)),
    [visibleQualified]
  );

  async function handleCopySlip() {
    if (visibleQualified.length === 0) return;
    const lines = [
      `APEX 21-ENGINE INTEL — FOOTBALL.COM BET NOW 2H GOAL SLIP (${visibleQualified.length} PICKS · ${evMode === 'STRICT_5PCT' ? 'Strict +5% EV' : 'Tiered EV'})`,
      ...visibleQualified.map(
        (t, idx) =>
          `${idx + 1}. [${t.isToday ? 'TODAY' : 'TMRW'} ${t.match.time}] ${t.match.match} — 2nd Half Over 0.5 Goals @ ${t.effectiveOdd.toFixed(2)} | Model ${t.modelProbPct}% (λ_2H ${t.lambda2H}) | EV +${t.liveEv}% | Quarter-Kelly ${t.liveKelly}% | ${t.footballComPath}`
      ),
      `Total Recommended Exposure: ${totalKellyPct}% · Floor ≥ @1.18 · Half-Split Poisson +EV Verified.`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      onNotifyToast?.(`Copied ${visibleQualified.length} Bet Now 2H Goal pick(s) to clipboard!`);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      onNotifyToast?.('Clipboard unavailable — copy directly from the Bet Now 2H Goal cards.');
    }
  }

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
              BET NOW 2H GOAL · {allQualified.length} QUALIFIED
            </span>
            <span className="num-tabular rounded-full border border-violet-400/40 bg-violet-500/15 px-2.5 py-0.5 text-[11px] font-bold text-violet-200">
              Total Stake: {totalKellyPct}%
            </span>
            <span className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
              PROFITABLE ODDS ≥ @1.18 · 2ND HALF OVER 0.5
            </span>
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
              onClick={() => setDayScope('ALL')}
              className={`rounded-lg px-2.5 py-1 font-bold transition cursor-pointer ${
                dayScope === 'ALL' ? 'bg-violet-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              All ({allQualified.length})
            </button>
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

          {allWatchlist.length > 0 && (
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
              {showWatchlist ? 'Hide Watchlist' : `Watchlist (${visibleWatchlist.length})`}
            </button>
          )}

          <button
            type="button"
            onClick={handleCopySlip}
            disabled={visibleQualified.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl bg-violet-400 px-3.5 py-1.5 text-xs font-black text-slate-950 shadow-lg shadow-violet-500/20 transition hover:bg-violet-300 disabled:opacity-40 cursor-pointer"
          >
            {copied ? (
              <>
                <ClipboardCheck className="h-3.5 w-3.5" />
                Copied Slip!
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy 2H Goal Slip
              </>
            )}
          </button>
        </div>
      </div>

      {/* Qualified 2H Goal Profitable-Odds Cards */}
      {visibleQualified.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-950/80 p-5 text-center space-y-2">
          <p className="text-sm font-black text-violet-300 flex items-center justify-center gap-2">
            <ShieldCheck className="h-4 w-4" />
            {dayScope === 'TODAY'
              ? '0 Today Matches Currently Clear the Profitable 2H Goal Odds Floor (≥@1.18 +EV)'
              : dayScope === 'TOMORROW'
              ? '0 Tomorrow Matches Currently Clear the Profitable 2H Goal Odds Floor (≥@1.18 +EV)'
              : '0 Matches Currently Clear All Profitable 2H Goal Gates — Auto-Monitoring Every 30s!'}
          </p>
          <p className="text-xs text-slate-400">
            Sub-@1.18 or negative-EV 2nd-Half lines are strictly blocked; live <strong className="text-white">0–0 Halftime</strong> matches auto-promote here when odds drift into profitable +EV.
            {visibleWatchlist.length > 0 && (
              <button
                type="button"
                onClick={() => setShowWatchlist(true)}
                className="ml-2 font-bold text-violet-300 underline hover:text-violet-200 cursor-pointer"
              >
                Inspect {visibleWatchlist.length} Armed 2H Watchlist Match(es) →
              </button>
            )}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
          {visibleQualified.map((item) => {
            const m = item.match;
            const scopeLabel = m.teamIntel?.scope?.shortLabel || 'DOMESTIC LEAGUE';
            return (
              <div
                key={item.key}
                className={`rounded-2xl border p-4 space-y-3 shadow-lg flex flex-col justify-between ${
                  item.isHalftimeZeroZero
                    ? 'border-rose-400/70 bg-rose-950/25 shadow-rose-950/40'
                    : 'border-violet-400/55 bg-slate-950/90 shadow-violet-950/35'
                }`}
              >
                <div className="space-y-2">
                  {/* Top Badges */}
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded border border-violet-500/40 bg-violet-500/15 px-1.5 py-0.5 text-[9px] font-black text-violet-200">
                        2H GOAL (O0.5)
                      </span>
                      <span className="rounded bg-slate-900 border border-slate-700 px-1.5 py-0.5 text-[10px] font-bold text-slate-300">
                        {item.isToday ? 'TODAY' : 'TMRW'} · {m.time}
                      </span>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black ${
                        item.isHalftimeZeroZero
                          ? 'bg-rose-400 text-slate-950 animate-pulse'
                          : 'bg-violet-400 text-slate-950'
                      }`}
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      {item.isHalftimeZeroZero ? 'LIVE 0–0 HT' : 'BET NOW 2H'}
                    </span>
                  </div>

                  {/* Match & League */}
                  <div>
                    <h3 className="text-sm font-black text-white leading-snug">{m.match}</h3>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      {m.leagueLabel} · <span className="text-slate-300 font-semibold">{scopeLabel}</span>
                    </p>
                  </div>

                  {/* Actionable Profitable 2H Goal Callout */}
                  <div className="rounded-xl border border-violet-400/40 bg-violet-500/15 px-3 py-2.5 space-y-1">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-violet-300">
                      Profitable 2nd-Half Goal Entry
                    </p>
                    <div className="num-tabular flex items-baseline justify-between gap-2">
                      <span className="text-sm font-black text-white">{item.marketLabel}</span>
                      <span className="text-base font-black text-violet-300">
                        @{item.effectiveOdd.toFixed(2)}
                      </span>
                    </div>
                    <p className="num-tabular text-[10px] text-violet-100/85">
                      Model {item.modelProbPct}% (Fair @{item.fairOdd.toFixed(2)}) · λ_2H {item.lambda2H} (1H {item.lambda1H})
                    </p>
                    <p className="text-[10px] font-semibold text-sky-300 pt-0.5">
                      {item.footballComPath}
                    </p>
                  </div>

                  {/* Signal Tags */}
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

                {/* EV & Quarter-Kelly Footer */}
                <div className="space-y-2.5">
                  <div className="num-tabular grid grid-cols-2 gap-2 text-center">
                    <div className="rounded-xl border border-emerald-500/35 bg-slate-900/90 py-1.5 px-2">
                      <p className="text-[9px] font-bold uppercase text-slate-400">
                        {item.evBand?.label || 'Expected Value'}
                      </p>
                      <p className="text-xs font-black text-emerald-300">EV +{item.liveEv}%</p>
                    </div>
                    <div className="rounded-xl border border-violet-400/60 bg-violet-400 py-1.5 px-2">
                      <p className="text-[9px] font-extrabold uppercase text-slate-950/80">
                        Quarter-Kelly Stake
                      </p>
                      <p className="text-xs font-black text-slate-950">{item.liveKelly}%</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-800/80">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-violet-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-violet-400 animate-pulse" />
                      HALF-SPLIT POISSON · ZERO TRAPS
                    </span>
                    <button
                      type="button"
                      onClick={() => onInspect(m)}
                      className="text-[11px] font-bold text-violet-300 hover:text-violet-200 cursor-pointer"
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

      {/* Optional Near-Miss 2H Watchlist */}
      {showWatchlist && visibleWatchlist.length > 0 && (
        <div className="rounded-2xl border border-slate-800 bg-slate-950/85 p-4 space-y-2.5">
          <p className="text-[11px] font-black uppercase tracking-wider text-violet-300">
            Armed 2H Goal Watchlist ({visibleWatchlist.length}) — Auto-Fires on 0–0 HT Drift or Target Price
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 text-xs">
            {visibleWatchlist.slice(0, 9).map((item) => (
              <div
                key={`wl-${item.key}`}
                className="rounded-xl border border-slate-800 bg-slate-900/75 p-2.5 space-y-1"
              >
                <div className="flex items-center justify-between gap-1 text-[10px]">
                  <span className="font-bold text-slate-400">
                    {item.isToday ? 'TODAY' : 'TMRW'} · {item.match.time}
                  </span>
                  <span className="num-tabular font-bold text-amber-300">
                    Wait ≥ @{item.targetOdd.toFixed(2)}
                  </span>
                </div>
                <p className="font-extrabold text-white truncate">{item.match.match}</p>
                <p className="num-tabular text-[10px] text-slate-400">
                  Now @{item.effectiveOdd.toFixed(2)} · Model {item.modelProbPct}% · λ_2H {item.lambda2H} · EV{' '}
                  {item.liveEv >= 0 ? '+' : ''}
                  {item.liveEv}%
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
