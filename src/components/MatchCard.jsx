import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { getMatchPhase } from '../engine/analyzer.js';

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
  const consensusPct = Math.round((match.consensus / 21) * 100);

  return (
    <article className={`mission-card ${tierClass} flex h-full flex-col justify-between rounded-2xl p-4 sm:p-5 gap-3.5`}>
      {/* Top Meta Row */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span className="rounded-lg bg-slate-900/95 border border-slate-700/80 px-2.5 py-0.5 text-[11px] font-bold text-slate-200 truncate max-w-[230px]">
              {match.leagueLabel}
            </span>
            <span className="rounded-lg bg-purple-500/15 border border-purple-500/30 px-2 py-0.5 text-[10px] font-extrabold text-purple-300">
              {match.federation.code}
            </span>
            {isLive && (
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500/20 border border-rose-500/45 px-2 py-0.5 text-[10px] font-black text-rose-300">
                <span className="h-1.5 w-1.5 rounded-full bg-rose-400 animate-ping" />
                {phase.label}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className={`num-tabular rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${tierBadge}`}>
              {match.tier} · {match.consensus}/21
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
              {phase.label} · Overround:{' '}
              <span className={match.overround > 108 ? 'text-amber-300 font-semibold' : 'text-slate-200 font-semibold'}>
                {match.overround}%
              </span>
              {match.vigFreePickProb ? (
                <>
                  {' '}· Vig-Free:{' '}
                  <span className="text-emerald-300 font-semibold">{match.vigFreePickProb}%</span>
                </>
              ) : null}
            </p>
          </div>

          <div className="text-right shrink-0">
            <span className="num-tabular inline-block rounded-xl bg-emerald-500/20 border border-emerald-400/45 px-3 py-1.5 text-xs font-black text-emerald-300 shadow-sm shadow-emerald-500/10">
              {match.pick} @ {Number(match.pickOdd).toFixed(2)}
            </span>
            {match.bothVerified && (
              <p className="mt-1 text-[10px] font-bold text-sky-300">+14% Home Target Edge</p>
            )}
            {match.steamPct !== 0 && (
              <p
                className={`num-tabular mt-0.5 text-[10px] font-bold ${
                  match.steamPct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                Steam {match.steamPct >= 0 ? '+' : ''}
                {match.steamPct}%
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Metrics & Actions */}
      <div className="space-y-3">
        {/* 21-Engine Consensus Bar */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[10px] font-semibold">
            <span className="text-slate-400">21-Engine Consensus Strength</span>
            <span className="num-tabular text-slate-300">
              {match.consensus}/21 ({consensusPct}%)
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-900 ring-1 ring-slate-800">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                match.tier === 'TOP PICK'
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-300'
                  : match.tier === 'LEAN'
                  ? 'bg-gradient-to-r from-sky-500 to-indigo-400'
                  : 'bg-gradient-to-r from-amber-500 to-rose-400'
              }`}
              style={{ width: `${consensusPct}%` }}
            />
          </div>
        </div>

        {/* 1 / X / 2 Odds Strip */}
        <div className="num-tabular grid grid-cols-3 gap-2 rounded-xl border border-slate-800/90 bg-slate-950/80 p-2 text-center text-[11px]">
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
              {match.dataSource || 'Football.com · Verified'}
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
