import React, { useMemo, useState } from 'react';
import { CheckCircle2, ClipboardCheck, Copy, Eye, Flame, ShieldCheck } from 'lucide-react';

export function BetNowOver15Section({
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
      `APEX 21-ENGINE INTEL — FOOTBALL.COM BET NOW OVER 1.5 SLIP (${visibleQualified.length} PICKS · ${evMode === 'STRICT_5PCT' ? 'Strict +5% EV' : 'Tiered EV'})`,
      ...visibleQualified.map(
        (t, idx) =>
          `${idx + 1}. [${t.isToday ? 'TODAY' : 'TMRW'} ${t.match.time}] ${t.match.match} — Over 1.5 Goals @ ${t.effectiveOdd.toFixed(2)} | Model ${t.modelProbPct}% (xG ${t.combinedXg}) | EV +${t.liveEv}% | Quarter-Kelly ${t.liveKelly}% | ${t.footballComPath}`
      ),
      `Total Recommended Exposure: ${totalKellyPct}% · Floor ≥ @1.18 · Zero Low-Block / Cup / Weather Traps.`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      onNotifyToast?.(`Copied ${visibleQualified.length} Bet Now Over 1.5 pick(s) to clipboard!`);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      onNotifyToast?.('Clipboard unavailable — copy directly from the Bet Now Over 1.5 cards.');
    }
  }

  return (
    <section
      id="bet-now-over15-section"
      className="glass-panel rounded-2xl border-2 border-cyan-400/60 bg-gradient-to-br from-cyan-950/35 via-slate-950/90 to-teal-950/25 p-5 sm:p-6 space-y-4 shadow-xl shadow-cyan-950/35"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between border-b border-cyan-500/25 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-400 px-3 py-0.5 text-[11px] font-black uppercase tracking-wider text-slate-950 shadow-sm shadow-cyan-400/40">
              <span className="h-2 w-2 rounded-full bg-slate-950 animate-ping" />
              BET NOW OVER 1.5 · {allQualified.length} QUALIFIED
            </span>
            <span className="num-tabular rounded-full border border-cyan-400/40 bg-cyan-500/15 px-2.5 py-0.5 text-[11px] font-bold text-cyan-200">
              Total Stake: {totalKellyPct}%
            </span>
            <span className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
              PROFITABLE ODDS ≥ @1.18 · +EV ONLY
            </span>
          </div>
          <h2 className="mt-2 text-lg font-black text-white sm:text-xl flex items-center gap-2">
            <Flame className="h-5 w-5 text-cyan-400 shrink-0" />
            Bet Now Over 1.5 — Profitable Odds Execution Deck
          </h2>
          <p className="mt-0.5 text-xs text-slate-300">
            Scans all <span className="text-white font-semibold">{deck.totalScanned}</span> active system matches every 30s against live O/U market lines — only games with{' '}
            <span className="text-cyan-300 font-bold">Odd ≥ @1.18</span>,{' '}
            <span className="text-emerald-300 font-bold">Dixon-Coles ≥ 74% &amp; xG ≥ 2.40</span>,{' '}
            <span className="text-white font-semibold">
              {evMode === 'STRICT_5PCT' ? 'EV ≥ +5.0%' : 'EV ≥ +2.0%'}
            </span>
            , and zero Low-Block / Cup / Weather traps qualify.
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
                    ? 'bg-cyan-400 text-slate-950'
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
                dayScope === 'ALL' ? 'bg-cyan-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              All ({allQualified.length})
            </button>
            <button
              type="button"
              onClick={() => setDayScope('TODAY')}
              className={`rounded-lg px-2.5 py-1 font-bold transition cursor-pointer ${
                dayScope === 'TODAY' ? 'bg-cyan-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              Today ({todayCount})
            </button>
            <button
              type="button"
              onClick={() => setDayScope('TOMORROW')}
              className={`rounded-lg px-2.5 py-1 font-bold transition cursor-pointer ${
                dayScope === 'TOMORROW' ? 'bg-cyan-400 text-slate-950' : 'text-slate-300 hover:text-white'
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
                  ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-cyan-400/60'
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
            className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-400 px-3.5 py-1.5 text-xs font-black text-slate-950 shadow-lg shadow-cyan-500/20 transition hover:bg-cyan-300 disabled:opacity-40 cursor-pointer"
          >
            {copied ? (
              <>
                <ClipboardCheck className="h-3.5 w-3.5" />
                Copied Slip!
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy O1.5 Slip
              </>
            )}
          </button>
        </div>
      </div>

      {/* Qualified Over 1.5 Profitable-Odds Cards */}
      {visibleQualified.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-950/80 p-5 text-center space-y-2">
          <p className="text-sm font-black text-cyan-300 flex items-center justify-center gap-2">
            <ShieldCheck className="h-4 w-4" />
            {dayScope === 'TODAY'
              ? '0 Today Matches Currently Clear the Profitable Over 1.5 Odds Floor (≥@1.18 +EV)'
              : dayScope === 'TOMORROW'
              ? '0 Tomorrow Matches Currently Clear the Profitable Over 1.5 Odds Floor (≥@1.18 +EV)'
              : '0 Matches Currently Clear All Profitable Over 1.5 Gates — Auto-Monitoring Every 30s!'}
          </p>
          <p className="text-xs text-slate-400">
            Short-priced <strong className="text-white">@1.05–@1.17</strong> or negative-EV Over 1.5 lines are strictly excluded to protect profitability.
            {visibleWatchlist.length > 0 && (
              <button
                type="button"
                onClick={() => setShowWatchlist(true)}
                className="ml-2 font-bold text-cyan-300 underline hover:text-cyan-200 cursor-pointer"
              >
                Inspect {visibleWatchlist.length} High-xG Watchlist Match(es) Waiting for Live Drift →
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
                className="rounded-2xl border border-cyan-400/55 bg-slate-950/90 p-4 space-y-3 shadow-lg shadow-cyan-950/35 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  {/* Top Badges */}
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded border border-cyan-500/40 bg-cyan-500/15 px-1.5 py-0.5 text-[9px] font-black text-cyan-200">
                        OVER 1.5 GOALS
                      </span>
                      <span className="rounded bg-slate-900 border border-slate-700 px-1.5 py-0.5 text-[10px] font-bold text-slate-300">
                        {item.isToday ? 'TODAY' : 'TMRW'} · {m.time}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-cyan-400 px-2 py-0.5 text-[10px] font-black text-slate-950">
                      <CheckCircle2 className="h-3 w-3" />
                      BET NOW O1.5
                    </span>
                  </div>

                  {/* Match & League */}
                  <div>
                    <h3 className="text-sm font-black text-white leading-snug">{m.match}</h3>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      {m.leagueLabel} · <span className="text-slate-300 font-semibold">{scopeLabel}</span>
                    </p>
                  </div>

                  {/* Actionable Profitable Odds Callout */}
                  <div className="rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3 py-2.5 space-y-1">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-cyan-300">
                      Profitable Over 1.5 Entry
                    </p>
                    <div className="num-tabular flex items-baseline justify-between gap-2">
                      <span className="text-sm font-black text-white">{item.marketLabel}</span>
                      <span className="text-base font-black text-cyan-300">
                        @{item.effectiveOdd.toFixed(2)}
                      </span>
                    </div>
                    <p className="num-tabular text-[10px] text-cyan-100/85">
                      Model {item.modelProbPct}% (Fair @{item.fairOdd.toFixed(2)}) · xG {item.combinedXg} vs Mkt {item.marketTotalXg}
                    </p>
                    <p className="text-[10px] font-semibold text-sky-300 pt-0.5">
                      {item.footballComPath}
                    </p>
                  </div>

                  {/* Qualification Signal Tags */}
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
                    <div className="rounded-xl border border-cyan-400/60 bg-cyan-400 py-1.5 px-2">
                      <p className="text-[9px] font-extrabold uppercase text-slate-950/80">
                        Quarter-Kelly Stake
                      </p>
                      <p className="text-xs font-black text-slate-950">{item.liveKelly}%</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-800/80">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-cyan-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse" />
                      AUTO-PRICED · ZERO TRAPS
                    </span>
                    <button
                      type="button"
                      onClick={() => onInspect(m)}
                      className="text-[11px] font-bold text-cyan-300 hover:text-cyan-200 cursor-pointer"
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

      {/* Optional Near-Miss High-xG Watchlist (waiting for live 15'-25' price drift) */}
      {showWatchlist && visibleWatchlist.length > 0 && (
        <div className="rounded-2xl border border-slate-800 bg-slate-950/85 p-4 space-y-2.5">
          <p className="text-[11px] font-black uppercase tracking-wider text-cyan-300">
            High-xG Over 1.5 Watchlist ({visibleWatchlist.length}) — Wait for Live 15&apos;–25&apos; (0–0) Price Drift to Target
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
                  Now @{item.effectiveOdd.toFixed(2)} · Model {item.modelProbPct}% · xG {item.combinedXg} · EV{' '}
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
