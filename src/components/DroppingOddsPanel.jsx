import React from 'react';
import { Activity, TrendingDown, TrendingUp } from 'lucide-react';

export function DroppingOddsPanel({ pool, selectedId, onSelect, onPulseTick }) {
  const cur = pool.find((m) => m.id === selectedId) || pool[0] || null;

  const prob1 = cur ? Math.round((cur.entropy?.probs?.[0] || 0.34) * 100) : 34;
  const probX = cur ? Math.round((cur.entropy?.probs?.[1] || 0.33) * 100) : 33;
  const prob2 = Math.max(0, 100 - prob1 - probX);

  return (
    <section id="engine5-section" className="glass-panel rounded-2xl p-5 space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
            </span>
            <h2 className="text-sm font-extrabold uppercase tracking-wide text-white">
              Engine 5 · Live Odds, Overround &amp; Reverse Line Movement Monitor
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Compares real-time opening vs. live odds, computes Vig-Free market probability, and flags Reverse Line Drift or &gt;108% bookmaker juice.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={cur ? cur.id : ''}
            onChange={(e) => onSelect(e.target.value)}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-emerald-400 focus:outline-none max-w-xs"
          >
            {pool.map((m) => (
              <option key={m.id} value={m.id}>
                {m.match} ({m.leagueLabel})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={onPulseTick}
            disabled={!cur}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500/20 border border-sky-400/40 px-3.5 py-2 text-xs font-bold text-sky-300 transition hover:bg-sky-500/30 disabled:opacity-50 cursor-pointer"
          >
            <Activity className="h-3.5 w-3.5" />
            Pulse Live Odds Tick
          </button>
        </div>
      </div>

      {!cur ? (
        <p className="text-xs text-slate-400">No fixtures loaded in monitor.</p>
      ) : (
        <div className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
            <div className="rounded-xl border border-slate-800 bg-slate-950/85 p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Recommended Market
              </p>
              <p className="num-tabular mt-1.5 text-base font-black text-emerald-300">
                {cur.pick} @ {Number(cur.pickOdd).toFixed(2)}
              </p>
              <p className="num-tabular mt-0.5 text-[11px] text-slate-400">
                Vig-Free Implied:{' '}
                <span className="text-slate-200 font-semibold">{cur.vigFreePickProb}%</span>
              </p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950/85 p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Opening vs Live Line
              </p>
              <p className="num-tabular mt-1.5 text-base font-black text-white">
                {Number(cur.openPickOdd).toFixed(2)} → {Number(cur.pickOdd).toFixed(2)}
              </p>
              <p className="num-tabular mt-0.5 text-[11px] text-slate-400">
                1X2: {cur.o1.toFixed(2)} / {cur.ox.toFixed(2)} / {cur.o2.toFixed(2)}
              </p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950/85 p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Sharp Steam Delta
              </p>
              <p
                className={`num-tabular mt-1.5 flex items-center gap-1 text-base font-black ${
                  cur.steamPct >= 0 ? 'text-emerald-300' : 'text-rose-300'
                }`}
              >
                {cur.steamPct >= 0 ? (
                  <TrendingDown className="h-4 w-4" />
                ) : (
                  <TrendingUp className="h-4 w-4" />
                )}
                {cur.steamPct >= 0 ? '+' : ''}
                {cur.steamPct}%
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                {cur.steamPct >= 3.0
                  ? '≥3% Sharp Steam Confirmed'
                  : cur.steamPct < -2.5
                  ? 'RLM Drift Flagged'
                  : 'Normal Liquidity Flow'}
              </p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950/85 p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Bookmaker Overround
              </p>
              <p
                className={`num-tabular mt-1.5 text-base font-black ${
                  cur.overround <= 108 ? 'text-sky-300' : 'text-amber-300'
                }`}
              >
                {cur.overround}%
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                {cur.overround <= 108 ? 'Clean Margin (≤108%)' : 'High Juice Alert (>108%)'}
              </p>
            </div>
          </div>

          {/* Visual Vig-Free Probability Distribution Bar */}
          <div className="rounded-xl border border-slate-800/80 bg-slate-950/75 p-3 space-y-2">
            <div className="num-tabular flex items-center justify-between text-[11px] font-semibold">
              <span className="text-emerald-300">Home (1): {prob1}%</span>
              <span className="text-slate-300">Draw (X): {probX}%</span>
              <span className="text-sky-300">Away (2): {prob2}%</span>
            </div>
            <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-900">
              <div className="bg-emerald-500 transition-all duration-500" style={{ width: `${prob1}%` }} />
              <div className="bg-slate-500 transition-all duration-500" style={{ width: `${probX}%` }} />
              <div className="bg-sky-500 transition-all duration-500" style={{ width: `${prob2}%` }} />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
