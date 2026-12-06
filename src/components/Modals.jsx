import React from 'react';
import { ShieldAlert, X } from 'lucide-react';
import { evaluateProbationRequalification } from '../engine/analyzer.js';

export function AuditModal({ match, probationMap = null, onClose }) {
  if (!match) return null;

  const probation = evaluateProbationRequalification(match, probationMap);
  const passCount = match.engines.filter((e) => e.vote === 'PASS').length;
  const neutralCount = match.engines.filter((e) => e.vote === 'NEUTRAL').length;
  const failCount = match.engines.filter((e) => e.vote === 'FAIL').length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="glass-panel max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl p-5 sm:p-6 shadow-2xl scrollbar-thin space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
              {match.leagueLabel} · {match.federation.code}
            </span>
            <h3 className="mt-1 text-lg font-black text-white">
              {match.match} — {match.pick} @ {Number(match.pickOdd).toFixed(2)}
            </h3>
            <p className="num-tabular text-xs text-slate-400">
              {match.date} · {match.time} · Honest 21-Engine Audit:{' '}
              <span className="text-emerald-300 font-semibold">{passCount} PASS</span>,{' '}
              <span className="text-slate-300 font-semibold">{neutralCount} NEUTRAL</span>,{' '}
              <span className="text-rose-300 font-semibold">{failCount} FAIL</span> · Overround {match.overround}%
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" /> Close
          </button>
        </div>

        {/* Lost-Team Serious Analysis Probation Audit */}
        {probation.onProbation && probation.record && (
          <div className="rounded-xl border border-rose-500/50 bg-rose-950/35 p-3.5 text-xs space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rose-500/30 pb-2">
              <span className="font-black uppercase tracking-wide text-rose-200 inline-flex items-center gap-1.5">
                <ShieldAlert className="h-4 w-4 text-rose-400" />
                Serious Analysis Probation — {probation.record.team}
              </span>
              <span
                className={`rounded-md border px-2 py-0.5 text-[10px] font-black ${
                  probation.cleared
                    ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                    : 'border-rose-400/50 bg-rose-500/20 text-rose-200'
                }`}
              >
                {probation.cleared
                  ? 'CLEARED (8/8 DEEP GATES PASSED)'
                  : `LOCKED (${probation.gatesPassed}/${probation.gatesTotal} GATES)`}
              </span>
            </div>
            <p className="text-[11px] text-rose-100/90">
              <strong className="text-white">Prior Failed Tip:</strong> {probation.record.reason}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
              {probation.gates.map((g) => (
                <div
                  key={g.label}
                  className={`rounded-lg border px-2.5 py-1.5 font-semibold ${
                    g.passed
                      ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                      : 'border-rose-500/35 bg-rose-500/10 text-rose-200'
                  }`}
                >
                  {g.passed ? '✓ ' : '✕ '}
                  {g.label}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Dixon-Coles Quantitative Summary */}
        {match.quant && (
          <div className="num-tabular grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <div className="rounded-xl border border-slate-800 bg-slate-950/90 p-3">
              <p className="text-[10px] font-bold uppercase text-slate-400">Dixon-Coles xG</p>
              <p className="mt-1 text-sm font-black text-white">
                {match.quant.lambdaH} – {match.quant.lambdaA}
              </p>
              <p className="text-[10px] text-slate-400">
                Top: {match.quant.topScores.map((s) => `${s.score} (${s.pct}%)`).join(', ')}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/90 p-3">
              <p className="text-[10px] font-bold uppercase text-slate-400">Model vs Fair Odd</p>
              <p className="mt-1 text-sm font-black text-emerald-300">
                {match.modelProbPct}% (@{Number(match.fairOdd).toFixed(2)})
              </p>
              <p className="text-[10px] text-slate-400">
                Vig-Free Implied: {match.vigFreePickProb}%
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/90 p-3">
              <p className="text-[10px] font-bold uppercase text-slate-400">Expected Value (EV)</p>
              <p
                className={`mt-1 text-sm font-black ${
                  match.evPct >= 2 ? 'text-emerald-300' : match.evPct >= 0 ? 'text-sky-300' : 'text-rose-300'
                }`}
              >
                {match.evPct >= 0 ? '+' : ''}
                {match.evPct}%
              </p>
              <p className="text-[10px] text-slate-400">
                Edge vs Vig-Free: {match.modelEdgePct >= 0 ? '+' : ''}
                {match.modelEdgePct}%
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/90 p-3">
              <p className="text-[10px] font-bold uppercase text-slate-400">Quarter-Kelly Stake</p>
              <p className="mt-1 text-sm font-black text-teal-300">
                {match.kellyStakePct > 0 ? `${match.kellyStakePct}% Stake` : '0.0% (NO BET)'}
              </p>
              <p className="text-[10px] text-slate-400">
                Shin z: {match.quant.shinZ ?? 0}% · +5% Target ≥@{Number((Number(match.fairOdd) * 1.05).toFixed(2))}
              </p>
            </div>
          </div>
        )}

        {/* 5x5 Dixon-Coles Scoreline Probability Heatmap */}
        {match.quant?.scoreGrid && (
          <div className="rounded-xl border border-slate-800 bg-slate-950/90 p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-black uppercase tracking-wider text-sky-300">
                Dixon-Coles 5×5 Scoreline Probability Heatmap (Shin De-Vigged)
              </span>
              <span className="num-tabular text-[10px] font-bold text-slate-400">
                Combined xG: {match.quant.totalXg} · O1.5: {(match.quant.probs.over15 * 100).toFixed(1)}% · O2.5:{' '}
                {(match.quant.probs.over25 * 100).toFixed(1)}% · BTTS: {(match.quant.probs.btts * 100).toFixed(1)}%
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-center text-[10px] num-tabular border-collapse">
                <thead>
                  <tr className="text-slate-400">
                    <th className="py-1 px-1.5 text-left">H \ A</th>
                    {[0, 1, 2, 3, 4].map((a) => (
                      <th key={a} className="py-1 px-1.5">Away {a}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {match.quant.scoreGrid.map((row, h) => (
                    <tr key={h}>
                      <td className="py-1 px-1.5 text-left font-bold text-slate-300">Home {h}</td>
                      {row.map((cell) => (
                        <td
                          key={cell.score}
                          className={`py-1 px-1.5 rounded border border-slate-950 font-bold ${
                            cell.pct >= 11
                              ? 'bg-emerald-500/35 text-emerald-100'
                              : cell.pct >= 7
                              ? 'bg-emerald-500/20 text-emerald-200'
                              : cell.pct >= 4
                              ? 'bg-sky-500/15 text-sky-200'
                              : 'bg-slate-900/70 text-slate-500'
                          }`}
                        >
                          {cell.score} ({cell.pct}%)
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Team vs Match Fail Attribution & Tip Support Summary */}
        {match.tipSupport && (
          <div className="rounded-xl border border-slate-700/80 bg-slate-950/90 p-3.5 text-xs space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
              <span className="font-black uppercase tracking-wide text-emerald-300">
                Fail Engine Attribution &amp; Tip Support — {match.tipSupport.supportLabel}
              </span>
              <div className="num-tabular flex items-center gap-2 text-[11px] font-bold">
                <span className="rounded bg-rose-500/15 border border-rose-500/30 px-2 py-0.5 text-rose-300">
                  Team Fails: {match.tipSupport.teamFails.length}
                </span>
                <span className="rounded bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-amber-300">
                  Match/Market Fails: {match.tipSupport.matchFails.length}
                </span>
              </div>
            </div>

            <p className="text-slate-200 leading-relaxed">{match.tipSupport.supportHeadline}</p>
            <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-emerald-200 font-semibold">
              Tip Support Verdict: {match.tipSupport.supportAction}
            </p>

            {(match.tipSupport.teamFails.length > 0 || match.tipSupport.matchFails.length > 0) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <div className="rounded-lg border border-rose-500/25 bg-rose-500/5 p-2.5 space-y-1">
                  <p className="text-[10px] font-black uppercase tracking-wider text-rose-300">
                    Fails Against Team ({match.tipSupport.teamFails.length})
                  </p>
                  {match.tipSupport.teamFails.length === 0 ? (
                    <p className="text-[11px] text-emerald-300">None — backed team passes all team-level checks.</p>
                  ) : (
                    <ul className="space-y-1 text-[11px] text-slate-300">
                      {match.tipSupport.teamFails.map((f) => (
                        <li key={f.id}>
                          <strong className="text-rose-300">{f.id} ({f.target}):</strong> {f.reason}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-lg border border-amber-500/25 bg-amber-500/5 p-2.5 space-y-1">
                  <p className="text-[10px] font-black uppercase tracking-wider text-amber-300">
                    Fails Against Match / Market ({match.tipSupport.matchFails.length})
                  </p>
                  {match.tipSupport.matchFails.length === 0 ? (
                    <p className="text-[11px] text-emerald-300">None — match context &amp; bookmaker odds are clean.</p>
                  ) : (
                    <ul className="space-y-1 text-[11px] text-slate-300">
                      {match.tipSupport.matchFails.map((f) => (
                        <li key={f.id}>
                          <strong className="text-amber-300">{f.id} ({f.target}):</strong> {f.reason}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Domestic vs. International Club Strength & Weakness Scouting Report */}
        {match.teamIntel && (
          <div className="rounded-xl border border-violet-500/35 bg-slate-950/90 p-3.5 text-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
              <span className="font-black uppercase tracking-wide text-violet-300">
                Domestic vs. International Team Scouting Report
              </span>
              <span
                className={`rounded-md border px-2 py-0.5 text-[10px] font-black uppercase ${
                  match.teamIntel.scope?.isInternational
                    ? 'border-violet-400/50 bg-violet-500/20 text-violet-200'
                    : match.teamIntel.scope?.isDomesticCup
                    ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                    : 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                }`}
              >
                Active Mode: {match.teamIntel.scope?.scopeLabel}
              </span>
            </div>

            {(match.teamIntel.e4Warnings?.length > 0 ||
              match.teamIntel.e13Warnings?.length > 0 ||
              match.teamIntel.e4Bonuses?.length > 0) && (
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                {match.teamIntel.e4Bonuses?.map((b, idx) => (
                  <span
                    key={`b-${idx}`}
                    className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 font-semibold text-emerald-200"
                  >
                    E4 Bonus: {b}
                  </span>
                ))}
                {match.teamIntel.e4Warnings?.map((w, idx) => (
                  <span
                    key={`e4w-${idx}`}
                    className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 font-semibold text-rose-200"
                  >
                    E4 Flag: {w}
                  </span>
                ))}
                {match.teamIntel.e13Warnings?.map((w, idx) => (
                  <span
                    key={`e13w-${idx}`}
                    className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 font-semibold text-amber-200"
                  >
                    E13 Flag: {w}
                  </span>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { side: 'HOME', profile: match.teamIntel.homeProfile },
                { side: 'AWAY', profile: match.teamIntel.awayProfile },
              ].map(({ side, profile }) => {
                if (!profile) return null;
                const isBacked =
                  match.teamIntel.backedSide === side || match.teamIntel.backedSide === 'BOTH';
                const isIntl = match.teamIntel.scope?.isInternational;
                return (
                  <div
                    key={side}
                    className={`rounded-xl border p-3 space-y-2 ${
                      isBacked
                        ? 'border-emerald-500/40 bg-emerald-500/5'
                        : 'border-slate-800 bg-slate-900/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-black text-white text-xs">
                        {side}: {profile.name}
                      </span>
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[9px] font-bold text-slate-300">
                        {profile.verified ? profile.region : 'Live League Profile'}
                      </span>
                    </div>

                    <div
                      className={`rounded-lg border p-2 space-y-1 text-[11px] ${
                        !isIntl
                          ? 'border-emerald-500/35 bg-emerald-500/10'
                          : 'border-slate-800 bg-slate-950/70 opacity-80'
                      }`}
                    >
                      <p className="text-[10px] font-black uppercase tracking-wider text-emerald-300">
                        Domestic League {!isIntl ? '· ACTIVE' : ''}
                      </p>
                      <p className="text-slate-200">
                        <strong className="text-emerald-300">✓</strong> {profile.domestic?.strength}
                      </p>
                      <p className="text-slate-300">
                        <strong className="text-amber-300">⚠</strong> {profile.domestic?.weakness}
                      </p>
                    </div>

                    <div
                      className={`rounded-lg border p-2 space-y-1 text-[11px] ${
                        isIntl
                          ? 'border-violet-500/45 bg-violet-500/15'
                          : 'border-slate-800 bg-slate-950/70 opacity-80'
                      }`}
                    >
                      <p className="text-[10px] font-black uppercase tracking-wider text-violet-300">
                        International / Continental {isIntl ? '· ACTIVE' : ''}
                      </p>
                      <p className="text-slate-200">
                        <strong className="text-emerald-300">✓</strong> {profile.international?.strength}
                      </p>
                      <p className="text-slate-300">
                        <strong className="text-amber-300">⚠</strong> {profile.international?.weakness}
                      </p>
                    </div>

                    <p className="text-[10px] text-sky-300 font-semibold">
                      Optimal 21E Play: {profile.bestAction}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
          {match.engines.map((eng) => {
            const badgeStyle =
              eng.vote === 'PASS'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35'
                : eng.vote === 'NEUTRAL'
                ? 'bg-slate-800 text-slate-300 border border-slate-700'
                : 'bg-rose-500/20 text-rose-300 border border-rose-500/35';

            return (
              <div key={eng.id} className="rounded-xl border border-slate-800 bg-slate-950/85 p-3 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-emerald-300">
                    {eng.id} · {eng.name}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {eng.scope && (
                      <span
                        className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${
                          eng.scope === 'TEAM'
                            ? 'bg-purple-500/15 text-purple-300 border border-purple-500/30'
                            : 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
                        }`}
                      >
                        {eng.scope === 'TEAM' ? `TEAM: ${eng.target}` : 'MATCH / MKT'}
                      </span>
                    )}
                    <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${badgeStyle}`}>
                      {eng.vote}
                    </span>
                  </div>
                </div>
                {eng.vote === 'FAIL' && eng.reason && (
                  <p className="text-[11px] font-semibold text-rose-300">{eng.reason}</p>
                )}
                <p className="text-slate-400">{eng.note}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
