import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  ShieldCheck,
  Ticket,
} from 'lucide-react';
import { buildLegsSlipsDecks } from '../engine/sniper.js';

const SLIP_CONFIGS = [
  {
    key: 'legs2',
    id: 'legs-slip-2',
    title: '2 Legs',
    subtitle: 'Engine 10 Institutional Optimal Slip — top 2 highest-value, zero-team-fail unique matches.',
    accent: 'emerald',
    border: 'border-emerald-400/55 bg-emerald-950/20',
    badge: 'bg-emerald-400 text-slate-950',
    pill: 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200',
    oddColor: 'text-emerald-300',
    btn: 'bg-emerald-400 text-slate-950 hover:bg-emerald-300',
  },
  {
    key: 'legs3',
    id: 'legs-slip-3',
    title: '3 Legs',
    subtitle: 'Engine 10 Max Recommended Multi — top 3 profitable unique matches with strong combined win rate.',
    accent: 'teal',
    border: 'border-teal-400/55 bg-teal-950/20',
    badge: 'bg-teal-400 text-slate-950',
    pill: 'border-teal-400/45 bg-teal-500/15 text-teal-200',
    oddColor: 'text-teal-300',
    btn: 'bg-teal-400 text-slate-950 hover:bg-teal-300',
  },
  {
    key: 'legs4',
    id: 'legs-slip-4',
    title: '4 Legs',
    subtitle: 'Balanced Quartet Slip — top 4 zero-team-fail unique matches with clean margins and strong value.',
    accent: 'sky',
    border: 'border-sky-400/55 bg-sky-950/20',
    badge: 'bg-sky-400 text-slate-950',
    pill: 'border-sky-400/45 bg-sky-500/15 text-sky-200',
    oddColor: 'text-sky-300',
    btn: 'bg-sky-400 text-slate-950 hover:bg-sky-300',
  },
  {
    key: 'legs10',
    id: 'legs-slip-10',
    title: '10 Legs',
    subtitle: '10-Leg Safety-Ranked Accumulator — selects up to 10 highest-probability (≥72%) unique matches. High multi variance: micro-stake cap ≤0.5%.',
    accent: 'violet',
    border: 'border-violet-400/55 bg-violet-950/20',
    badge: 'bg-violet-400 text-slate-950',
    pill: 'border-violet-400/45 bg-violet-500/15 text-violet-200',
    oddColor: 'text-violet-300',
    btn: 'bg-violet-400 text-slate-950 hover:bg-violet-300',
    highVariance: true,
  },
  {
    key: 'legs15',
    id: 'legs-slip-15',
    title: '15 Legs',
    subtitle: '15-Leg Mega Accumulator — selects up to 15 highest-probability (≥72%) unique matches; never pads with coin-flip games. Micro-stake cap ≤0.25%.',
    accent: 'amber',
    border: 'border-amber-400/55 bg-amber-950/20',
    badge: 'bg-amber-400 text-slate-950',
    pill: 'border-amber-400/45 bg-amber-500/15 text-amber-200',
    oddColor: 'text-amber-300',
    btn: 'bg-amber-400 text-slate-950 hover:bg-amber-300',
    highVariance: true,
  },
];

export function LegsSlipsSection({
  todayMatches = [],
  tomorrowMatches = [],
  nowMs = Date.now(),
  probationMap = null,
  over15Deck = null,
  secondHalfGoalDeck = null,
  onInspect,
  onNotifyToast,
}) {
  const [dayScope, setDayScope] = useState('ALL'); // 'ALL' (Today + Tomorrow) | 'TODAY'
  const [copiedKey, setCopiedKey] = useState(null);

  const decks = useMemo(
    () =>
      buildLegsSlipsDecks({
        todayMatches,
        tomorrowMatches,
        nowMs,
        dayScope,
        probationMap,
        over15Deck,
        secondHalfGoalDeck,
      }),
    [todayMatches, tomorrowMatches, nowMs, dayScope, probationMap, over15Deck, secondHalfGoalDeck]
  );

  async function handleCopySlip(cfg, slip) {
    if (!slip || slip.legs.length === 0) return;
    const lines = [
      `APEX 21-ENGINE INTEL — FOOTBALL.COM ${cfg.title.toUpperCase()} SLIP (${slip.legs.length}/${slip.targetLegs} LEGS · Combined @${slip.combinedOdd.toFixed(2)})`,
      ...slip.legs.map(
        (leg, i) =>
          `${i + 1}. [${leg.isToday ? 'TODAY' : 'TMRW'} ${leg.match.time}] ${leg.match.match} — ${leg.marketLabel} @ ${leg.effectiveOdd.toFixed(2)} | Model ${leg.modelProbPct}% | EV ${leg.liveEv >= 0 ? '+' : ''}${leg.liveEv}% | ${leg.footballComPath}`
      ),
      `Combined Odds: @${slip.combinedOdd.toFixed(2)} | Combined Model Win Prob: ${slip.combinedProbPct}% | Combined EV: ${slip.combinedEvPct >= 0 ? '+' : ''}${slip.combinedEvPct}% | Stake Cap: ${slip.recommendedStakePct}%`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedKey(cfg.key);
      onNotifyToast?.(`Copied Football.com ${cfg.title} Slip (@${slip.combinedOdd.toFixed(2)}) to clipboard!`);
      setTimeout(() => setCopiedKey(null), 2500);
    } catch {
      onNotifyToast?.(`Clipboard unavailable — copy legs directly from ${cfg.title}.`);
    }
  }

  return (
    <section
      id="legs-slips-section"
      className="glass-panel rounded-2xl border-2 border-indigo-400/55 bg-gradient-to-br from-indigo-950/35 via-slate-950/90 to-slate-950/95 p-5 sm:p-6 space-y-6 shadow-xl shadow-indigo-950/35"
    >
      {/* Top Parent Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between border-b border-indigo-500/25 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-400 px-3 py-0.5 text-[11px] font-black uppercase tracking-wider text-slate-950 shadow-sm shadow-indigo-400/40">
              <Ticket className="h-3.5 w-3.5" />
              LEGS SLIPS · 5 SEPARATE TIERS
            </span>
            <span className="num-tabular rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
              {decks.eligibleMatchCount} Safe Matches Qualified / {decks.totalScanned} Scanned
            </span>
            <span className="rounded-full border border-indigo-400/35 bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-bold text-indigo-200">
              1 UNIQUE LEG PER MATCH · ZERO COIN-FLIPS
            </span>
          </div>
          <h2 className="mt-2 text-lg font-black text-white sm:text-xl flex items-center gap-2">
            <Ticket className="h-5 w-5 text-indigo-400 shrink-0" />
            Legs Slips — Autonomous Profitable Multi-Leg Builder
          </h2>
          <p className="mt-0.5 text-xs text-slate-300">
            Automatically assembles <strong className="text-white">2 Legs</strong>,{' '}
            <strong className="text-white">3 Legs</strong>, <strong className="text-white">4 Legs</strong>,{' '}
            <strong className="text-white">10 Legs</strong>, and <strong className="text-white">15 Legs</strong>{' '}
            separately from your highest-probability, profitable tips (<span className="text-emerald-300 font-semibold">1X</span>,{' '}
            <span className="text-cyan-300 font-semibold">Over 1.5</span>,{' '}
            <span className="text-violet-300 font-semibold">2H Goal</span>, verified <span className="text-sky-300 font-semibold">X2</span>) — strictly excluding Probation, Cup, Trap, RLM, and &lt;72% coin-flip games.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          {/* Quick Jump Inside Legs Slips */}
          <div className="flex flex-wrap items-center gap-1">
            {SLIP_CONFIGS.map((cfg) => (
              <a
                key={`jump-${cfg.id}`}
                href={`#${cfg.id}`}
                className={`rounded-lg border px-2 py-1 text-[10.5px] font-bold transition hover:opacity-90 ${cfg.pill}`}
              >
                {cfg.title}
              </a>
            ))}
          </div>

          {/* Day Scope Toggle */}
          <div className="inline-flex rounded-xl border border-slate-700 bg-slate-900 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setDayScope('ALL')}
              className={`rounded-lg px-2.5 py-1 font-bold transition cursor-pointer ${
                dayScope === 'ALL' ? 'bg-indigo-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              Today + Tomorrow
            </button>
            <button
              type="button"
              onClick={() => setDayScope('TODAY')}
              className={`rounded-lg px-2.5 py-1 font-bold transition cursor-pointer ${
                dayScope === 'TODAY' ? 'bg-indigo-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              Today Only
            </button>
          </div>
        </div>
      </div>

      {/* 5 Separate Sub-Sections: 2 Legs, 3 Legs, 4 Legs, 10 Legs, 15 Legs */}
      <div className="space-y-5">
        {SLIP_CONFIGS.map((cfg) => {
          const slip = decks[cfg.key];
          const isCopied = copiedKey === cfg.key;

          return (
            <section
              key={cfg.id}
              id={cfg.id}
              className={`rounded-2xl border p-4 sm:p-5 space-y-4 ${cfg.border}`}
            >
              {/* Sub-Section Header */}
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between border-b border-slate-800/90 pb-3.5">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-[11px] font-black uppercase tracking-wider ${cfg.badge}`}
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      {cfg.title} · {slip.legs.length}/{slip.targetLegs} LEGS
                    </span>
                    <span className={`num-tabular rounded-full border px-2.5 py-0.5 text-[11px] font-black ${cfg.pill}`}>
                      Combined Odd: @{slip.combinedOdd > 0 ? slip.combinedOdd.toFixed(2) : '--'}
                    </span>
                    <span className="num-tabular rounded-full border border-slate-700 bg-slate-900 px-2.5 py-0.5 text-[11px] font-bold text-slate-200">
                      Combined Win Prob: {slip.combinedProbPct}%
                    </span>
                    <span
                      className={`num-tabular rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                        slip.combinedEvPct >= 0
                          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                          : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                      }`}
                    >
                      Combined EV: {slip.combinedEvPct >= 0 ? '+' : ''}
                      {slip.combinedEvPct}%
                    </span>
                    <span className="num-tabular rounded-full border border-slate-700 bg-slate-950 px-2.5 py-0.5 text-[10.5px] font-bold text-sky-300">
                      Stake Cap: {slip.recommendedStakePct}%
                    </span>
                  </div>
                  <h3 className="mt-1.5 text-base font-black text-white">
                    {cfg.title} Slip — {slip.riskTier}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-400">{cfg.subtitle}</p>
                </div>

                <button
                  type="button"
                  onClick={() => handleCopySlip(cfg, slip)}
                  disabled={slip.legs.length === 0}
                  className={`inline-flex items-center gap-1.5 self-start rounded-xl px-3.5 py-2 text-xs font-black shadow-lg transition disabled:opacity-40 cursor-pointer shrink-0 ${cfg.btn}`}
                >
                  {isCopied ? (
                    <>
                      <ClipboardCheck className="h-3.5 w-3.5" />
                      Copied {cfg.title}!
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy {cfg.title} Slip
                    </>
                  )}
                </button>
              </div>

              {/* Honest High-Variance / Partial Fill Notice */}
              {(cfg.highVariance || !slip.isComplete) && slip.legs.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-100">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                    {!slip.isComplete
                      ? `Quality Guard: ${slip.legs.length} of ${slip.targetLegs} safe legs currently qualify (${slip.missingCount} waiting — coin-flips <72% & traps are never padded into slips).`
                      : `Honest Multi Math: Even with ${slip.legs.length} high-probability legs, combined hit rate is ${slip.combinedProbPct}% — keep stakes tiny (≤${slip.maxStakeCap}%).`}
                  </span>
                  <span className="num-tabular font-black text-amber-300">
                    Exact Payout: {slip.combinedOdd.toFixed(2)}×
                  </span>
                </div>
              )}

              {/* Legs List */}
              {slip.legs.length === 0 ? (
                <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-4 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                  No safe legs currently qualify for {cfg.title} — auto-monitoring every 30s.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
                  {slip.legs.map((leg, idx) => (
                    <div
                      key={`${cfg.key}-${leg.match.id}`}
                      className="rounded-xl border border-slate-800 bg-slate-950/90 p-3 flex flex-col justify-between gap-2"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-1.5 text-[10px]">
                          <div className="flex items-center gap-1.5">
                            <span className={`num-tabular rounded px-1.5 py-0.5 font-black ${cfg.badge}`}>
                              #{idx + 1}
                            </span>
                            <span className={`rounded border px-1.5 py-0.5 font-black ${cfg.pill}`}>
                              {leg.marketBadge}
                            </span>
                          </div>
                          <span className="num-tabular font-bold text-slate-400">
                            {leg.isToday ? 'TODAY' : 'TMRW'} · {leg.match.time}
                          </span>
                        </div>

                        <p className="text-xs font-black text-white leading-snug">
                          {leg.match.match}
                        </p>
                        <p className="text-[10px] text-slate-400 truncate">
                          {leg.match.leagueLabel}
                        </p>
                      </div>

                      <div className="space-y-1.5 pt-1.5 border-t border-slate-800/80">
                        <div className="num-tabular flex items-baseline justify-between gap-2">
                          <span className="text-xs font-extrabold text-white">
                            {leg.marketLabel}
                          </span>
                          <span className={`text-sm font-black ${cfg.oddColor}`}>
                            @{leg.effectiveOdd.toFixed(2)}
                          </span>
                        </div>
                        <div className="num-tabular flex items-center justify-between gap-2 text-[10px]">
                          <span className="text-slate-300">
                            Model <strong className="text-white">{leg.modelProbPct}%</strong> · EV{' '}
                            <strong className={leg.liveEv >= 0 ? 'text-emerald-300' : 'text-sky-300'}>
                              {leg.liveEv >= 0 ? '+' : ''}
                              {leg.liveEv}%
                            </strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => onInspect(leg.match)}
                            className="font-bold text-indigo-300 hover:text-indigo-200 cursor-pointer"
                          >
                            21E Audit →
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </section>
  );
}
