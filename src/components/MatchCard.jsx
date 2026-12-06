import React, { useState } from 'react';
import { ShieldAlert, Trash2 } from 'lucide-react';
import { evaluateProbationRequalification, getMatchPhase } from '../engine/analyzer.js';
import { computeExpectedValue, computeQuarterKellyStake } from '../engine/quant.js';

function TeamBadge({ name, logo }) {
  const [failed, setFailed] = useState(false);
  const initials = String(name || 'TM')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  if (logo && !failed) {
    return (
      <img
        src={logo}
        alt={name}
        className="h-6 w-6 shrink-0 rounded-full bg-slate-900/90 object-contain p-0.5 ring-1 ring-slate-700/80"
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-900 text-[9px] font-black text-slate-300 ring-1 ring-slate-700/80">
      {initials || 'FC'}
    </span>
  );
}

function FormPills({ form }) {
  if (!form) return null;
  const letters = String(form).toUpperCase().replace(/[^WDL]/g, '').slice(-5).split('');
  if (!letters.length) return null;

  return (
    <span className="inline-flex items-center gap-0.5">
      {letters.map((ch, idx) => (
        <span
          key={idx}
          className={`flex h-4 w-4 items-center justify-center rounded text-[9px] font-black ${
            ch === 'W'
              ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/35'
              : ch === 'D'
              ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/35'
              : 'bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/35'
          }`}
        >
          {ch}
        </span>
      ))}
    </span>
  );
}

export function MatchCard({
  match,
  isTomorrow = false,
  nowMs,
  probationMap = null,
  onInspect,
  onRemove,
  actionSlot,
}) {
  const phase = isTomorrow
    ? { phase: 'TOMORROW', label: `${match.date} · ${match.time}` }
    : getMatchPhase(match, nowMs);

  const isLive = phase.phase === 'LIVE';

  const tierClass = isLive
    ? 'tier-live'
    : match.tier === 'TOP PICK'
    ? 'tier-top'
    : match.tier === 'LEAN'
    ? 'tier-lean'
    : 'tier-alert';

  const tierBadge =
    match.tier === 'TOP PICK'
      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
      : match.tier === 'LEAN'
      ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
      : 'border-amber-500/40 bg-amber-500/15 text-amber-300';

  const [homeName = match.match, awayName = ''] = String(match.match || '').split(/\s+vs\s+/i);

  const passCount = match.passCount ?? match.consensus ?? 0;
  const neutralCount = match.neutralCount ?? 0;
  const failCount = match.failCount ?? Math.max(0, 21 - passCount - neutralCount);

  const passWidth = (passCount / 21) * 100;
  const neutralWidth = (neutralCount / 21) * 100;
  const failWidth = (failCount / 21) * 100;

  const support = match.tipSupport || null;
  const probation = evaluateProbationRequalification(match, probationMap);
  const blockedByProbation = probation.onProbation && !probation.cleared;
  const effectiveOdd = Number(match.pickOdd);
  const blockedByTeam =
    blockedByProbation ||
    (support?.teamFails?.length ?? 0) > 0 ||
    match.context === 'CUP_VARIANCE' ||
    match.context === 'TRAP' ||
    Boolean(match.steamForensics?.isCrashedBottom) ||
    Number(match.steamPct ?? 0) < -2.5 ||
    Number(match.overround ?? 105) > 108.5;
  const evPct = Number(match.evPct ?? 0);
  const rawKelly = blockedByTeam ? 0 : Number(match.kellyStakePct ?? 0);
  const tierCap = evPct >= 5.0 ? 3.0 : evPct >= 3.0 ? 1.5 : evPct >= 2.0 ? 1.25 : 0;
  const kellyStake = tierCap > 0 ? Number(Math.min(tierCap, rawKelly).toFixed(2)) : 0;
  const targetOdd = Number(support?.targetGreenLightOdd || 1.18);
  const isGreenLight =
    !blockedByTeam &&
    (match.modelProb || 0) >= 0.7 &&
    effectiveOdd >= targetOdd &&
    evPct >= 2.0 &&
    kellyStake > 0;
  const topScore = match.quant?.topScores?.[0];

  const supportStyles = {
    emerald: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300',
    sky: 'border-sky-500/35 bg-sky-500/10 text-sky-300',
    amber: 'border-amber-500/35 bg-amber-500/10 text-amber-300',
    rose: 'border-rose-500/35 bg-rose-500/10 text-rose-300',
  };

  const scopeBadgeStyles = {
    emerald: 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300',
    amber: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
    violet: 'border-violet-500/45 bg-violet-500/20 text-violet-200',
  };

  const flagToneStyles = {
    emerald: 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300',
    violet: 'border-violet-500/35 bg-violet-500/15 text-violet-200',
    amber: 'border-amber-500/35 bg-amber-500/15 text-amber-200',
    sky: 'border-sky-500/35 bg-sky-500/15 text-sky-200',
    rose: 'border-rose-500/40 bg-rose-500/15 text-rose-200',
  };

  const intel = match.teamIntel || null;

  return (
    <article className={`mission-card ${tierClass} flex h-full flex-col justify-between rounded-2xl p-4 sm:p-5 gap-3.5`}>
      {/* Top Meta & Teams */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span className="rounded-lg bg-slate-900/95 border border-slate-700/80 px-2.5 py-0.5 text-[11px] font-bold text-slate-200 truncate max-w-[220px]">
              {match.leagueLabel}
            </span>
            <span className="rounded-lg bg-purple-500/15 border border-purple-500/30 px-2 py-0.5 text-[10px] font-extrabold text-purple-300">
              {match.federation.code}
            </span>
            {match.streakInfo && match.streakInfo.length > 0 && (
              <span className="rounded-lg bg-teal-500/15 border border-teal-500/35 px-2 py-0.5 text-[10px] font-extrabold text-teal-300">
                STREAK: {match.streakInfo[0].record}
              </span>
            )}
            {isLive && (
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500/20 border border-rose-500/45 px-2 py-0.5 text-[10px] font-black text-rose-300">
                <span className="h-1.5 w-1.5 rounded-full bg-rose-400 animate-ping" />
                {phase.label}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className={`num-tabular rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${tierBadge}`}>
              {match.tier}
            </span>
            {match.isCustom && onRemove && (
              <button
                type="button"
                title="Remove custom fixture"
                onClick={() => onRemove(match.id)}
                className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-1 text-rose-300 transition hover:bg-rose-500/20 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Teams & Recommended Pick Row */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1.5">
            <div className="flex items-center gap-2">
              <TeamBadge name={homeName} logo={match.homeLogo} />
              <span className="text-sm font-black text-white truncate">{homeName}</span>
              <FormPills form={match.homeForm} />
            </div>
            {awayName && (
              <div className="flex items-center gap-2">
                <TeamBadge name={awayName} logo={match.awayLogo} />
                <span className="text-sm font-bold text-slate-200 truncate">{awayName}</span>
                <FormPills form={match.awayForm} />
              </div>
            )}
            <p className="num-tabular text-[11px] text-slate-400 pt-0.5">
              {phase.label}
              {match.venueName ? ` · ${match.venueName}` : ''}
              {match.weather ? ` · ${match.weather.tempC}°C` : ''}
              {Number.isFinite(match.awayTravelKm) ? ` · Travel ${match.awayTravelKm.toLocaleString()}km` : ''}
            </p>
          </div>

          <div className="text-right shrink-0 space-y-1">
            <span className="num-tabular inline-block rounded-xl bg-emerald-500/20 border border-emerald-400/45 px-3 py-1.5 text-xs font-black text-emerald-300 shadow-sm shadow-emerald-500/10">
              {match.pick} @ {effectiveOdd.toFixed(2)}
            </span>
            <div className="flex items-center justify-end gap-1.5">
              <span
                className={`num-tabular rounded-md border px-1.5 py-0.5 text-[10px] font-black ${
                  evPct >= 2.0
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                    : evPct >= 0
                    ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                    : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                }`}
              >
                EV {evPct >= 0 ? '+' : ''}
                {evPct}%
              </span>
              <span
                className={`num-tabular rounded-md border px-1.5 py-0.5 text-[10px] font-black ${
                  isGreenLight
                    ? 'border-emerald-400/60 bg-emerald-500 text-slate-950'
                    : kellyStake > 0
                    ? 'border-teal-500/40 bg-teal-500/15 text-teal-300'
                    : 'border-slate-700 bg-slate-900 text-slate-400'
                }`}
              >
                {kellyStake > 0 ? `Kelly ${kellyStake}%` : 'NO BET'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Dixon-Coles Quant Telemetry Strip */}
      <div className="space-y-3">
        {match.quant && (
          <div className="num-tabular grid grid-cols-3 gap-2 rounded-xl border border-slate-800/90 bg-slate-950/85 p-2 text-[10px]">
            <div className="rounded-lg bg-slate-900/70 px-2 py-1.5">
              <p className="text-slate-400 uppercase font-bold">Dixon-Coles xG</p>
              <p className="mt-0.5 text-xs font-black text-white">
                {match.quant.lambdaH} – {match.quant.lambdaA}
              </p>
            </div>
            <div className="rounded-lg bg-slate-900/70 px-2 py-1.5">
              <p className="text-slate-400 uppercase font-bold">Model vs Fair</p>
              <p className="mt-0.5 text-xs font-black text-emerald-300">
                {match.modelProbPct}% · @{Number(match.fairOdd).toFixed(2)}
              </p>
            </div>
            <div className="rounded-lg bg-slate-900/70 px-2 py-1.5">
              <p className="text-slate-400 uppercase font-bold">Top Score</p>
              <p className="mt-0.5 text-xs font-black text-sky-300">
                {topScore ? `${topScore.score} (${topScore.pct}%)` : '--'}
              </p>
            </div>
          </div>
        )}

        {/* Honest 3-State 21-Engine Breakdown Bar */}
        <div className="space-y-1">
          <div className="num-tabular flex items-center justify-between text-[10px] font-semibold">
            <span className="text-slate-400">21-Engine Honest Audit</span>
            <span className="flex items-center gap-2">
              <span className="text-emerald-300">{passCount} PASS</span>
              <span className="text-slate-400">{neutralCount} NEUTRAL</span>
              <span className={failCount > 0 ? 'text-rose-300' : 'text-slate-500'}>
                {failCount} FAIL
              </span>
            </span>
          </div>
          <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-slate-900 ring-1 ring-slate-800">
            <div className="bg-emerald-500 transition-all duration-500" style={{ width: `${passWidth}%` }} />
            <div className="bg-slate-600 transition-all duration-500" style={{ width: `${neutralWidth}%` }} />
            <div className="bg-rose-500 transition-all duration-500" style={{ width: `${failWidth}%` }} />
          </div>
        </div>

        {/* Team vs Match Fail Attribution & Tip Support Box */}
        {support && (
          <div className={`rounded-xl border p-2.5 text-[11px] space-y-1.5 ${supportStyles[support.supportTone] || supportStyles.amber}`}>
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="font-black uppercase tracking-wide text-[10px]">
                {support.supportLabel}
              </span>
              <div className="num-tabular flex items-center gap-1.5 text-[10px] font-bold">
                <span className={`rounded px-1.5 py-0.5 ${support.teamFails.length > 0 ? 'bg-rose-500/20 text-rose-200' : 'bg-emerald-500/20 text-emerald-200'}`}>
                  Team Fails: {support.teamFails.length}
                </span>
                <span className={`rounded px-1.5 py-0.5 ${support.matchFails.length > 0 ? 'bg-amber-500/20 text-amber-200' : 'bg-emerald-500/20 text-emerald-200'}`}>
                  Match/Mkt Fails: {support.matchFails.length}
                </span>
              </div>
            </div>
            <p className="text-slate-200/90 leading-snug">
              <strong className="text-white">Tip Support:</strong> {support.supportAction}
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-800/70 text-[10px]">
              <span className="text-slate-300 font-semibold">
                Auto-Sniper Feed (Target ≥ @{targetOdd.toFixed(2)})
              </span>
              <span
                className={`num-tabular font-black ${
                  isGreenLight
                    ? 'text-emerald-300'
                    : blockedByTeam
                    ? 'text-rose-300'
                    : 'text-amber-300'
                }`}
              >
                {isGreenLight
                  ? `🟢 BET NOW · Kelly ${kellyStake}%`
                  : blockedByProbation
                  ? `🛑 SERIOUS ANALYSIS LOCK (${probation.gatesPassed}/${probation.gatesTotal})`
                  : blockedByTeam
                  ? '🛑 AUTO-BLOCKED (Quality Guard)'
                  : `⏳ Auto-Watching 30s (≥ @${targetOdd.toFixed(2)})`}
              </span>
            </div>
            {blockedByProbation && probation.record && (
              <div className="rounded-lg border border-rose-500/45 bg-rose-500/15 px-2.5 py-1.5 text-[10px] text-rose-200 flex items-start gap-1.5">
                <ShieldAlert className="h-3.5 w-3.5 text-rose-400 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-white">Prior Tip Loss Probation ({probation.record.team}):</strong>{' '}
                  {probation.record.reason}. Locked until all 8/8 Deep In-Depth Analysis re-qualification gates pass.
                </span>
              </div>
            )}
          </div>
        )}

        {/* Domestic vs. International Club Strength & Weakness Profile */}
        {intel && (
          <div className="rounded-xl border border-slate-800/90 bg-slate-950/85 p-2.5 text-[10.5px] space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`rounded-md border px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide ${
                    scopeBadgeStyles[intel.scope?.badgeTone] || scopeBadgeStyles.emerald
                  }`}
                >
                  {intel.scope?.shortLabel || 'DOMESTIC LEAGUE'}
                </span>
                <span className="font-extrabold text-white">{intel.backedName} Profile</span>
              </div>
              {intel.activeFlags && intel.activeFlags.length > 0 && (
                <div className="flex flex-wrap items-center gap-1">
                  {intel.activeFlags.slice(0, 2).map((fl) => (
                    <span
                      key={fl.label}
                      className={`rounded border px-1.5 py-0.5 text-[9px] font-bold ${
                        flagToneStyles[fl.tone] || flagToneStyles.amber
                      }`}
                    >
                      {fl.label}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <p className="text-slate-200 leading-snug">
              <span className="font-black text-emerald-300">✓ Strength:</span> {intel.backedActive?.strength}
            </p>
            <p className="text-slate-300 leading-snug">
              <span className="font-black text-amber-300">⚠ Weakness:</span> {intel.backedActive?.weakness}
            </p>
          </div>
        )}

        {/* 1 / X / 2 Odds Strip */}
        <div className="num-tabular grid grid-cols-3 gap-2 rounded-xl border border-slate-800/90 bg-slate-950/80 p-1.5 text-center text-[11px]">
          <div className="rounded-lg bg-slate-900/60 py-1">
            <span className="text-slate-400">1:</span>{' '}
            <span className="font-extrabold text-white">{Number(match.o1).toFixed(2)}</span>
          </div>
          <div className="rounded-lg bg-slate-900/60 py-1">
            <span className="text-slate-400">X:</span>{' '}
            <span className="font-extrabold text-white">{Number(match.ox).toFixed(2)}</span>
          </div>
          <div className="rounded-lg bg-slate-900/60 py-1">
            <span className="text-slate-400">2:</span>{' '}
            <span className="font-extrabold text-white">{Number(match.o2).toFixed(2)}</span>
          </div>
        </div>

        {/* Footer Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/70 pt-2.5">
          <div className="min-w-0 flex items-center gap-1.5 text-[10px] text-slate-400">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400/80" />
            <span className="truncate">
              {match.dataSource || 'Football.com · Verified'} · Vig {match.overround}%
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {actionSlot}
            {onInspect && (
              <button
                type="button"
                onClick={() => onInspect(match)}
                className="rounded-xl border border-slate-700/80 bg-slate-900 px-3 py-1.5 text-[11px] font-bold text-emerald-300 transition hover:border-emerald-500/60 hover:bg-emerald-500/10 cursor-pointer"
              >
                Inspect 21 Engines →
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
