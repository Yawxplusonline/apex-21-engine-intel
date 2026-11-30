import React, { useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { analyzeGlobalOdds, getMatchPhase } from '../engine/analyzer.js';

const FILTERS = [
  { id: 'ALL', label: 'All Global Signals' },
  { id: 'HIGH_JUICE', label: 'Overround >108%' },
  { id: 'TRAP_RLM', label: 'Trap / RLM Drift' },
  { id: 'CUP_VARIANCE', label: 'Cup / Short Banker' },
];

export function GlobalLosingOddsSection({ todayMatches, nowMs }) {
  const [globalFilter, setGlobalFilter] = useState('ALL');
  const [league, setLeague] = useState('Morocco Botola Pro');
  const [match, setMatch] = useState('Ittihad Tanger vs Hassania Agadir');
  const [o1, setO1] = useState('2.15');
  const [ox, setOx] = useState('3.00');
  const [o2, setO2] = useState('3.65');
  const [openFav, setOpenFav] = useState('2.22');
  const [context, setContext] = useState('COMPETITIVE');
  const [analysis, setAnalysis] = useState(null);

  const active = todayMatches
    .filter((m) => getMatchPhase(m, nowMs).phase !== 'FINISHED')
    .filter((m) => {
      if (globalFilter === 'HIGH_JUICE') return m.overround > 108.0;
      if (globalFilter === 'TRAP_RLM') return m.steamPct < -1.5 || m.context === 'TRAP';
      if (globalFilter === 'CUP_VARIANCE') return m.context === 'CUP_VARIANCE' || m.pickOdd < 1.16;
      return true;
    });

  function handleAnalyze(e) {
    e.preventDefault();
    const res = analyzeGlobalOdds({
      league,
      match,
      o1: parseFloat(o1),
      ox: parseFloat(ox),
      o2: parseFloat(o2),
      openFav: parseFloat(openFav),
      context,
    });
    setAnalysis(res);
  }

  return (
    <section
      id="footballcom-global-losing-odds"
      className="glass-panel rounded-2xl border border-amber-500/35 p-4 sm:p-6 space-y-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-800 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-300">
              ALL GLOBAL SIGNALS · AUTO-REMOVED WHEN SETTLED
            </span>
          </div>
          <h2 className="mt-1.5 text-base font-black text-white sm:text-lg flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-amber-400 shrink-0" />
            Bookmaker Losing-Odds Detector &amp; Counter-Trap Terminal
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Flags Overround &gt;108%, Trap Pricing, RLM Drift, and High-Variance Cup Favorites. When any match finishes and settles, it is automatically removed from this feed.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 text-[11px]">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setGlobalFilter(f.id)}
              className={`rounded-lg px-2.5 py-1 transition cursor-pointer ${
                globalFilter === f.id
                  ? 'bg-amber-400 font-extrabold text-slate-950'
                  : 'border border-slate-700 bg-slate-900 font-bold text-slate-300 hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Instant Paste-Your-1/X/2-Odds Margin & Trap Calculator */}
      <div className="rounded-2xl border border-slate-800 bg-slate-950/85 p-4">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between mb-3">
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-emerald-300">
              Instant 1 / X / 2 Odds Margin &amp; Trap Analyzer
            </h3>
            <p className="text-[11px] text-slate-400">
              Enter any 1 / X / 2 decimal odds from Betwinner or Football.com to calculate exact Overround %, Vig-Free probabilities, and Counter-Trap recommendation.
            </p>
          </div>
          <span className="self-start rounded-lg bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-1 text-[11px] font-bold text-emerald-300">
            Live Margin Calculator Ready
          </span>
        </div>

        <form onSubmit={handleAnalyze} className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-8 text-xs">
          <input
            type="text"
            value={league}
            onChange={(e) => setLeague(e.target.value)}
            placeholder="League"
            className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white placeholder-slate-500 lg:col-span-2 focus:border-amber-400 focus:outline-none"
          />
          <input
            type="text"
            value={match}
            onChange={(e) => setMatch(e.target.value)}
            placeholder="Home vs Away"
            className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white placeholder-slate-500 lg:col-span-2 focus:border-amber-400 focus:outline-none"
          />
          <div>
            <label className="mb-0.5 block text-[10px] font-bold text-slate-400">Home (1)</label>
            <input
              type="number"
              step="0.01"
              min="1.01"
              value={o1}
              onChange={(e) => setO1(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white focus:border-amber-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-0.5 block text-[10px] font-bold text-slate-400">Draw (X)</label>
            <input
              type="number"
              step="0.01"
              min="1.01"
              value={ox}
              onChange={(e) => setOx(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white focus:border-amber-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-0.5 block text-[10px] font-bold text-slate-400">Away (2)</label>
            <input
              type="number"
              step="0.01"
              min="1.01"
              value={o2}
              onChange={(e) => setO2(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white focus:border-amber-400 focus:outline-none"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              className="w-full rounded-xl bg-amber-400 px-3 py-2 text-xs font-black text-slate-950 transition hover:bg-amber-300 cursor-pointer"
            >
              Analyze Odds &amp; Tip
            </button>
          </div>
        </form>

        <div className="mt-2.5 flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
          <label className="flex items-center gap-1.5">
            <span>Opening Fav Odd:</span>
            <input
              type="number"
              step="0.01"
              min="1.01"
              value={openFav}
              onChange={(e) => setOpenFav(e.target.value)}
              className="w-20 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-white"
            />
          </label>
          <label className="flex items-center gap-1.5">
            <span>Match Context:</span>
            <select
              value={context}
              onChange={(e) => setContext(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-white"
            >
              <option value="COMPETITIVE">Competitive League Match (Standard)</option>
              <option value="TRAP_OR_RLM">Favorite Drifting Up (RLM)</option>
              <option value="CUP_DEAD_RUBBER">Domestic Cup Tie / Group Dead Rubber</option>
              <option value="SHORT_BANKER">Ultra-Short Double Chance (1.08–1.15)</option>
            </select>
          </label>
        </div>

        {analysis && (
          <div
            className={`mt-3 rounded-xl border p-3.5 text-xs space-y-2 ${
              analysis.verdict === 'CLEAN VALUE'
                ? 'border-emerald-500/35 bg-emerald-500/10'
                : 'border-amber-500/40 bg-amber-500/10'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-extrabold text-white">
                {analysis.match} <span className="text-slate-400 font-normal">({analysis.league})</span>
              </p>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-black ${
                  analysis.verdict === 'CLEAN VALUE'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                }`}
              >
                {analysis.verdict}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
              <div className="rounded-lg bg-slate-950/70 px-2.5 py-1.5">
                <span className="text-slate-400">Overround:</span>{' '}
                <strong className={analysis.overround > 108 ? 'text-amber-300' : 'text-emerald-300'}>
                  {analysis.overround}%
                </strong>{' '}
                <span className="text-slate-500">(+{analysis.juice}% vig)</span>
              </div>
              <div className="rounded-lg bg-slate-950/70 px-2.5 py-1.5">
                <span className="text-slate-400">Vig-Free 1/X/2:</span>{' '}
                <strong className="text-white">
                  {analysis.fair1}% / {analysis.fairX}% / {analysis.fair2}%
                </strong>
              </div>
              <div className="rounded-lg bg-slate-950/70 px-2.5 py-1.5">
                <span className="text-slate-400">Fav Line Move:</span>{' '}
                <strong className={analysis.driftPct >= 3 ? 'text-rose-300' : 'text-sky-300'}>
                  {analysis.driftPct >= 0 ? '+' : ''}
                  {analysis.driftPct}%
                </strong>
              </div>
              <div className="rounded-lg bg-slate-950/70 px-2.5 py-1.5">
                <span className="text-slate-400">Rule Tip:</span>{' '}
                <strong className="text-emerald-300">{analysis.counterTip}</strong>
              </div>
            </div>
            {analysis.flags.length > 0 && (
              <ul className="list-disc pl-4 text-[11px] text-amber-200 space-y-0.5">
                {analysis.flags.map((flag, idx) => (
                  <li key={idx}>{flag}</li>
                ))}
              </ul>
            )}
            {!analysis.leagueId && (
              <p className="text-[11px] text-slate-400">
                Note: League is outside configured system leagues — strict system slate excludes non-system competitions.
              </p>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {active.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-950/75 col-span-full p-5 text-center text-xs text-slate-400">
            All finished matches have been settled and automatically removed from Global Signals.
          </div>
        ) : (
          active.map((m) => (
            <div
              key={m.id}
              className="rounded-2xl border border-slate-800 bg-slate-950/85 p-4 flex flex-col justify-between gap-2"
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-amber-300">
                  {m.leagueLabel} · {m.federation.code}
                </span>
                <span className="text-slate-400">
                  Overround: <strong className="text-white">{m.overround}%</strong>
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-white">{m.match}</span>
                <span className="rounded-lg bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-1 text-xs font-black text-emerald-300">
                  {m.pick} @ {Number(m.pickOdd).toFixed(2)}
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
