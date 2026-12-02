import React, { useMemo, useState } from 'react';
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

  const analyzedActive = useMemo(() => {
    return todayMatches
      .filter((m) => getMatchPhase(m, nowMs).phase !== 'FINISHED')
      .map((m) => {
        const autoContext =
          m.context === 'CUP_VARIANCE'
            ? 'CUP_DEAD_RUBBER'
            : m.steamPct < -1.5 || m.context === 'TRAP'
            ? 'TRAP_OR_RLM'
            : m.pickOdd < 1.16
            ? 'SHORT_BANKER'
            : 'COMPETITIVE';
        const audit = analyzeGlobalOdds({
          league: m.leagueLabel,
          match: m.match,
          o1: Number(m.o1),
          ox: Number(m.ox),
          o2: Number(m.o2),
          openFav: Number(m.openPickOdd || Math.min(m.o1, m.o2)),
          context: autoContext,
        });
        return { match: m, audit };
      });
  }, [todayMatches, nowMs]);

  const counts = useMemo(
    () => ({
      highJuice: analyzedActive.filter(({ match }) => match.overround > 108.0).length,
      trapRlm: analyzedActive.filter(
        ({ match }) => match.steamPct < -1.5 || match.context === 'TRAP'
      ).length,
      cupShort: analyzedActive.filter(
        ({ match }) => match.context === 'CUP_VARIANCE' || match.pickOdd < 1.16
      ).length,
      clean: analyzedActive.filter(({ audit }) => audit.verdict === 'CLEAN VALUE').length,
    }),
    [analyzedActive]
  );

  const visible = useMemo(() => {
    return analyzedActive.filter(({ match: m }) => {
      if (globalFilter === 'HIGH_JUICE') return m.overround > 108.0;
      if (globalFilter === 'TRAP_RLM') return m.steamPct < -1.5 || m.context === 'TRAP';
      if (globalFilter === 'CUP_VARIANCE') return m.context === 'CUP_VARIANCE' || m.pickOdd < 1.16;
      return true;
    });
  }, [analyzedActive, globalFilter]);

  return (
    <section
      id="footballcom-global-losing-odds"
      className="glass-panel rounded-2xl border border-amber-500/35 p-4 sm:p-6 space-y-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-800 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-300">
              AUTONOMOUS TRAP RADAR · AUTO-REMOVED WHEN SETTLED
            </span>
          </div>
          <h2 className="mt-1.5 text-base font-black text-white sm:text-lg flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-amber-400 shrink-0" />
            Autonomous Bookmaker Losing-Odds Detector &amp; Counter-Trap Terminal
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Automatically audits every active fixture&apos;s 1 / X / 2 overround, vig-free probability, RLM drift, and cup-trap variance on every 30s live sync — zero manual entry required.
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

      {/* Autonomous Radar Telemetry Strip */}
      <div className="num-tabular grid grid-cols-2 gap-2.5 sm:grid-cols-4 text-xs">
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
          <p className="text-[10px] font-bold uppercase text-emerald-300">Clean Margin Fixtures</p>
          <p className="mt-1 text-lg font-black text-white">{counts.clean}</p>
        </div>
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
          <p className="text-[10px] font-bold uppercase text-amber-300">Overround &gt;108%</p>
          <p className="mt-1 text-lg font-black text-amber-200">{counts.highJuice}</p>
        </div>
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3">
          <p className="text-[10px] font-bold uppercase text-rose-300">RLM / Trap Drift</p>
          <p className="mt-1 text-lg font-black text-rose-200">{counts.trapRlm}</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/85 p-3">
          <p className="text-[10px] font-bold uppercase text-slate-400">Cup / &lt;1.16 Blocked</p>
          <p className="mt-1 text-lg font-black text-slate-200">{counts.cupShort}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {visible.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-950/75 col-span-full p-5 text-center text-xs text-slate-400">
            No active fixtures currently match this trap filter. All settled games are automatically removed.
          </div>
        ) : (
          visible.map(({ match: m, audit }) => (
            <div
              key={m.id}
              className={`rounded-2xl border p-4 flex flex-col justify-between gap-2.5 ${
                audit.verdict === 'CLEAN VALUE'
                  ? 'border-slate-800 bg-slate-950/85'
                  : 'border-amber-500/35 bg-amber-500/5'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-bold text-amber-300">
                  {m.leagueLabel} · {m.federation.code}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                    audit.verdict === 'CLEAN VALUE'
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'bg-amber-500/20 text-amber-200 border border-amber-500/40'
                  }`}
                >
                  {audit.verdict} · Vig {audit.overround}%
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-white">{m.match}</span>
                <span className="num-tabular rounded-lg bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-1 text-xs font-black text-emerald-300 shrink-0">
                  {m.pick} @ {Number(m.pickOdd).toFixed(2)}
                </span>
              </div>

              <div className="num-tabular flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400">
                <span>
                  Vig-Free 1/X/2: <strong className="text-slate-200">{audit.fair1}% / {audit.fairX}% / {audit.fair2}%</strong>
                </span>
                <span className="text-sky-300 font-semibold">{audit.counterTip}</span>
              </div>

              {audit.flags.length > 0 && (
                <ul className="list-disc pl-4 text-[10px] text-amber-200 space-y-0.5">
                  {audit.flags.map((flag, idx) => (
                    <li key={idx}>{flag}</li>
                  ))}
                </ul>
              )}
            </div>
          ))
        )}
      </div>
    </section>
  );
}
