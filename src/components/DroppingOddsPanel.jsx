import React, { useMemo } from 'react';
import { ShieldCheck, TrendingDown, TrendingUp } from 'lucide-react';

const TONE_BOX = {
  emerald: 'border-emerald-500/45 bg-emerald-500/10 text-emerald-200',
  amber: 'border-amber-500/45 bg-amber-500/10 text-amber-200',
  rose: 'border-rose-500/50 bg-rose-500/15 text-rose-200',
  slate: 'border-slate-800 bg-slate-950/85 text-slate-200',
};

const TONE_PILL = {
  emerald: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300',
  amber: 'bg-amber-500/20 border-amber-400/50 text-amber-300',
  rose: 'bg-rose-500/20 border-rose-400/50 text-rose-200',
  slate: 'bg-slate-800 border-slate-700 text-slate-300',
};

export function DroppingOddsPanel({
  pool,
  selectedId,
  onSelect,
  mode = 'FULL', // 'FULL' | 'ENGINE5_ONLY' | 'SCAN_ONLY'
}) {
  const cur = pool.find((m) => m.id === selectedId) || pool[0] || null;

  const prob1 = cur ? Math.round((cur.entropy?.probs?.[0] || 0.34) * 100) : 34;
  const probX = cur ? Math.round((cur.entropy?.probs?.[1] || 0.33) * 100) : 33;
  const prob2 = Math.max(0, 100 - prob1 - probX);

  const sf = cur?.steamForensics || null;
  const st = cur?.steamTelemetry || null;

  // Autonomous 30s full-slate steam scan (replaces manual Steam Forensic Checker)
  const autoSlateScan = useMemo(() => {
    let smartMoney = 0;
    let crashedBottom = 0;
    let rlmTraps = 0;
    let publicNoise = 0;
    const movers = [];

    pool.forEach((m) => {
      const f = m.steamForensics;
      if (f?.isCrashedBottom) {
        crashedBottom += 1;
        movers.push(m);
      } else if (f?.code === 'RLM_TRAP' || m.steamPct < -1.5) {
        rlmTraps += 1;
        movers.push(m);
      } else if (f?.code === 'SMART_MONEY' || f?.code === 'SHARP_STEAM' || m.steamPct >= 2.5) {
        smartMoney += 1;
        movers.push(m);
      } else {
        publicNoise += 1;
        if (Math.abs(m.steamPct) >= 1.0) movers.push(m);
      }
    });

    movers.sort((a, b) => Math.abs(b.steamPct) - Math.abs(a.steamPct));
    return {
      smartMoney,
      crashedBottom,
      rlmTraps,
      publicNoise,
      topMovers: mode === 'SCAN_ONLY' ? movers : movers.slice(0, 6),
    };
  }, [pool, mode]);

  if (mode === 'SCAN_ONLY') {
    return (
      <section
        id="steam-scan-section"
        className="glass-panel rounded-2xl border border-sky-500/35 p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3.5">
          <div>
            <p className="text-sm font-black text-sky-300 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              Autonomous All-Slate Steam Forensics Scan ({pool.length} Fixtures Monitored)
            </p>
            <p className="mt-0.5 text-xs text-slate-400">
              Live 30s scan classifying every active fixture across Smart Money plunges, Crashed Bottom traps, RLM drift, and stable/noise flows.
            </p>
          </div>
          <div className="num-tabular flex flex-wrap gap-1.5 text-[10px] font-bold">
            <span className="rounded-md border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-emerald-300">
              Smart Money: {autoSlateScan.smartMoney}
            </span>
            <span className="rounded-md border border-rose-500/35 bg-rose-500/10 px-2 py-0.5 text-rose-300">
              Crashed Bottom: {autoSlateScan.crashedBottom}
            </span>
            <span className="rounded-md border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-amber-300">
              RLM Traps: {autoSlateScan.rlmTraps}
            </span>
            <span className="rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-slate-300">
              Stable / Noise: {autoSlateScan.publicNoise}
            </span>
          </div>
        </div>

        {autoSlateScan.topMovers.length === 0 ? (
          <p className="text-xs text-slate-400">
            All {pool.length} monitored fixtures currently show stable bookmaker pricing with zero crashed-bottom or RLM anomalies.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {autoSlateScan.topMovers.map((m) => {
              const mf = m.steamForensics;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelect(m.id)}
                  className={`text-left rounded-xl border p-3 transition cursor-pointer ${
                    cur?.id === m.id
                      ? 'border-sky-400/60 bg-sky-500/10'
                      : 'border-slate-800 bg-slate-900/75 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[10px]">
                    <span className="font-bold text-slate-400 truncate">{m.leagueLabel}</span>
                    <span
                      className={`num-tabular font-black ${
                        mf?.isCrashedBottom || m.steamPct < -1.5
                          ? 'text-rose-300'
                          : m.steamPct >= 2.5
                          ? 'text-emerald-300'
                          : 'text-sky-300'
                      }`}
                    >
                      {m.steamPct >= 0 ? '−' : '+'}
                      {Math.abs(m.steamPct)}%
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-extrabold text-white truncate">{m.match}</p>
                  <p className="num-tabular mt-0.5 text-[10.5px] text-slate-400 truncate">
                    {m.pick}: {Number(m.openPickOdd).toFixed(2)} → {Number(m.pickOdd).toFixed(2)} · {mf?.badge || 'Normal'}
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </section>
    );
  }

  return (
    <section id="engine5-section" className="glass-panel rounded-2xl p-5 space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
            </span>
            <h2 className="text-sm font-extrabold uppercase tracking-wide text-white">
              Engine 5 · Autonomous Smart Money vs. Public Hype &amp; Steam Forensics
            </h2>
            <span className="rounded-full border border-rose-500/35 bg-rose-500/10 px-2 py-0.5 text-[10px] font-bold text-rose-300">
              AUTO BOTTOM GUARD (≥20% ML / ≥12% DC)
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Continuously tracks live 5–20 min drop velocity every 30s across all active fixtures, separating{' '}
            <span className="text-emerald-300 font-semibold">real syndicate smart money</span> from{' '}
            <span className="text-amber-300 font-semibold">casual public hype</span> and automatically blocking{' '}
            <span className="text-rose-300 font-semibold">crashed-bottom &amp; RLM traps</span>.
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
          <span className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-[11px] font-bold text-emerald-300">
            30s Auto-Velocity Active
          </span>
        </div>
      </div>

      {!cur ? (
        <p className="text-xs text-slate-400">No fixtures loaded in monitor.</p>
      ) : (
        <div className="space-y-3.5">
          {/* 4-Card KPI Telemetry */}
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
                Opening → Live &amp; Velocity
              </p>
              <p className="num-tabular mt-1.5 text-base font-black text-white">
                {Number(cur.openPickOdd).toFixed(2)} → {Number(cur.pickOdd).toFixed(2)}
              </p>
              <p className="num-tabular mt-0.5 text-[11px] text-slate-400">
                {st
                  ? `20m Vel: ${st.velocity20mDropPct >= 0 ? '−' : '+'}${Math.abs(st.velocity20mDropPct)}% (${st.tickCount} tick${st.tickCount === 1 ? '' : 's'})`
                  : `1X2: ${cur.o1.toFixed(2)} / ${cur.ox.toFixed(2)} / ${cur.o2.toFixed(2)}`}
              </p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950/85 p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Steam Delta &amp; Regime
              </p>
              <p
                className={`num-tabular mt-1.5 flex items-center gap-1 text-base font-black ${
                  sf?.isCrashedBottom || cur.steamPct < -2.5
                    ? 'text-rose-300'
                    : cur.steamPct >= 3.0
                    ? 'text-emerald-300'
                    : 'text-sky-300'
                }`}
              >
                {cur.steamPct >= 0 ? (
                  <TrendingDown className="h-4 w-4" />
                ) : (
                  <TrendingUp className="h-4 w-4" />
                )}
                {cur.steamPct >= 0 ? '−' : '+'}
                {Math.abs(cur.steamPct)}%
              </p>
              <p className="mt-0.5 text-[10px] font-bold text-slate-300 truncate">
                {sf ? sf.badge : 'Normal Liquidity Flow'}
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

          {/* Active Match Steam Forensics Verdict Box */}
          {sf && (
            <div className={`rounded-xl border p-3 text-xs space-y-1.5 ${TONE_BOX[sf.tone] || TONE_BOX.slate}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className={`rounded-md border px-2 py-0.5 text-[10px] font-black ${TONE_PILL[sf.tone] || TONE_PILL.slate}`}>
                  {sf.badge}
                </span>
                <span className="text-[10px] text-slate-400">
                  {sf.isLowerOrSystemLeague ? 'System/Mid-Tier League (Low Public Noise)' : sf.isPublicGiant ? 'High-Profile Public Club' : 'Standard Liquidity'}
                  {sf.marketLocked ? ' · 🔒 Market Lock Jump Detected' : ''}
                </span>
              </div>
              <p className="text-[11px] text-slate-200 leading-snug">
                <strong className="text-white">Behind-the-Scenes Signal:</strong> {sf.causeGuess}
              </p>
              <p className="text-[11px] text-slate-300 leading-snug">
                <strong className="text-white">Execution Rule:</strong> {sf.actionAdvice}
              </p>
              {sf.contrarianHint && (
                <p className="rounded-lg border border-sky-400/40 bg-sky-500/15 px-2.5 py-1 text-[11px] font-extrabold text-sky-200">
                  {sf.contrarianHint}
                </p>
              )}
            </div>
          )}

          {/* Autonomous All-Slate Steam Forensics Scanner (Zero Manual Inputs) */}
          <div className="rounded-xl border border-sky-500/35 bg-slate-950/90 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-black text-sky-300 flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                Autonomous All-Slate Steam Forensics Scan ({pool.length} Fixtures Monitored)
              </p>
              <div className="num-tabular flex flex-wrap gap-1.5 text-[10px] font-bold">
                <span className="rounded-md border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-emerald-300">
                  Smart Money: {autoSlateScan.smartMoney}
                </span>
                <span className="rounded-md border border-rose-500/35 bg-rose-500/10 px-2 py-0.5 text-rose-300">
                  Crashed Bottom: {autoSlateScan.crashedBottom}
                </span>
                <span className="rounded-md border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-amber-300">
                  RLM Traps: {autoSlateScan.rlmTraps}
                </span>
                <span className="rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-slate-300">
                  Stable / Noise: {autoSlateScan.publicNoise}
                </span>
              </div>
            </div>

            {autoSlateScan.topMovers.length === 0 ? (
              <p className="text-[11px] text-slate-400">
                All {pool.length} monitored fixtures currently show stable bookmaker pricing with zero crashed-bottom or RLM anomalies.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {autoSlateScan.topMovers.map((m) => {
                  const mf = m.steamForensics;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onSelect(m.id)}
                      className={`text-left rounded-xl border p-2.5 transition cursor-pointer ${
                        cur.id === m.id
                          ? 'border-sky-400/60 bg-sky-500/10'
                          : 'border-slate-800 bg-slate-900/70 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 text-[10px]">
                        <span className="font-bold text-slate-400 truncate">{m.leagueLabel}</span>
                        <span
                          className={`num-tabular font-black ${
                            mf?.isCrashedBottom || m.steamPct < -1.5
                              ? 'text-rose-300'
                              : m.steamPct >= 2.5
                              ? 'text-emerald-300'
                              : 'text-sky-300'
                          }`}
                        >
                          {m.steamPct >= 0 ? '−' : '+'}
                          {Math.abs(m.steamPct)}%
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] font-extrabold text-white truncate">{m.match}</p>
                      <p className="num-tabular mt-0.5 text-[10px] text-slate-400 truncate">
                        {m.pick}: {Number(m.openPickOdd).toFixed(2)} → {Number(m.pickOdd).toFixed(2)} · {mf?.badge || 'Normal'}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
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
