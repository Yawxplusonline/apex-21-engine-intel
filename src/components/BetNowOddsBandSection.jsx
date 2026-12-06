import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  ShieldAlert,
  ShieldCheck,
  Target,
} from 'lucide-react';
import { getMatchPhase } from '../engine/analyzer.js';

const THEME_MAP = {
  emerald: {
    section: 'border-emerald-400/65 bg-gradient-to-br from-emerald-950/35 via-slate-950/90 to-teal-950/25 shadow-emerald-950/40',
    headerBorder: 'border-emerald-500/25',
    badge: 'bg-emerald-400 text-slate-950 shadow-emerald-400/40',
    pill: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200',
    icon: 'text-emerald-400',
    activeBtn: 'bg-emerald-400 text-slate-950',
    card: 'border-emerald-400/55 bg-slate-950/90 shadow-emerald-950/35',
    callout: 'border-emerald-400/40 bg-emerald-500/15',
    calloutLabel: 'text-emerald-300',
    oddText: 'text-emerald-300',
    kellyBox: 'border-emerald-400/60 bg-emerald-400',
    accentText: 'text-emerald-300',
    accentDot: 'bg-emerald-400',
  },
  sky: {
    section: 'border-sky-400/65 bg-gradient-to-br from-sky-950/35 via-slate-950/90 to-blue-950/25 shadow-sky-950/40',
    headerBorder: 'border-sky-500/25',
    badge: 'bg-sky-400 text-slate-950 shadow-sky-400/40',
    pill: 'border-sky-400/40 bg-sky-500/15 text-sky-200',
    icon: 'text-sky-400',
    activeBtn: 'bg-sky-400 text-slate-950',
    card: 'border-sky-400/55 bg-slate-950/90 shadow-sky-950/35',
    callout: 'border-sky-400/40 bg-sky-500/15',
    calloutLabel: 'text-sky-300',
    oddText: 'text-sky-300',
    kellyBox: 'border-sky-400/60 bg-sky-400',
    accentText: 'text-sky-300',
    accentDot: 'bg-sky-400',
  },
  teal: {
    section: 'border-teal-400/65 bg-gradient-to-br from-teal-950/35 via-slate-950/90 to-cyan-950/25 shadow-teal-950/40',
    headerBorder: 'border-teal-500/25',
    badge: 'bg-teal-400 text-slate-950 shadow-teal-400/40',
    pill: 'border-teal-400/40 bg-teal-500/15 text-teal-200',
    icon: 'text-teal-400',
    activeBtn: 'bg-teal-400 text-slate-950',
    card: 'border-teal-400/55 bg-slate-950/90 shadow-teal-950/35',
    callout: 'border-teal-400/40 bg-teal-500/15',
    calloutLabel: 'text-teal-300',
    oddText: 'text-teal-300',
    kellyBox: 'border-teal-400/60 bg-teal-400',
    accentText: 'text-teal-300',
    accentDot: 'bg-teal-400',
  },
  amber: {
    section: 'border-amber-400/65 bg-gradient-to-br from-amber-950/35 via-slate-950/90 to-orange-950/25 shadow-amber-950/40',
    headerBorder: 'border-amber-500/25',
    badge: 'bg-amber-400 text-slate-950 shadow-amber-400/40',
    pill: 'border-amber-400/40 bg-amber-500/15 text-amber-200',
    icon: 'text-amber-400',
    activeBtn: 'bg-amber-400 text-slate-950',
    card: 'border-amber-400/55 bg-slate-950/90 shadow-amber-950/35',
    callout: 'border-amber-400/40 bg-amber-500/15',
    calloutLabel: 'text-amber-300',
    oddText: 'text-amber-300',
    kellyBox: 'border-amber-400/60 bg-amber-400',
    accentText: 'text-amber-300',
    accentDot: 'bg-amber-400',
  },
};

export function BetNowOddsBandSection({
  sectionId,
  bandTitle,
  oddsRangeLabel,
  trackRecordLabel,
  subtitle,
  theme = 'emerald',
  deck = { qualified: [], watchlist: [], blockedProbation: [] },
  probationList = [],
  showProbationBanner = false,
  nowMs = Date.now(),
  evMode = 'STANDARD',
  onEvModeChange,
  onInspect,
}) {
  const [dayScope, setDayScope] = useState('TODAY');
  const [showWatchlist, setShowWatchlist] = useState(true);

  const t = THEME_MAP[theme] || THEME_MAP.emerald;
  const allQualified = deck.qualified || [];
  const allWatchlist = deck.watchlist || [];
  const allProbationBlocked = deck.blockedProbation || [];

  const todayCount = useMemo(() => allQualified.filter((x) => x.isToday).length, [allQualified]);
  const tomorrowCount = useMemo(() => allQualified.filter((x) => !x.isToday).length, [allQualified]);

  const visibleQualified = useMemo(() => {
    return dayScope === 'TOMORROW'
      ? allQualified.filter((x) => !x.isToday)
      : allQualified.filter((x) => x.isToday);
  }, [allQualified, dayScope]);

  const visibleWatchlist = useMemo(() => {
    const scoped =
      dayScope === 'TOMORROW'
        ? allWatchlist.filter((x) => !x.isToday)
        : allWatchlist.filter((x) => x.isToday);
    return [...scoped].sort((a, b) => {
      const aLive = getMatchPhase(a.match, nowMs).phase === 'LIVE' ? 1 : 0;
      const bLive = getMatchPhase(b.match, nowMs).phase === 'LIVE' ? 1 : 0;
      return bLive - aLive || b.liveEv - a.liveEv || b.modelProb - a.modelProb;
    });
  }, [allWatchlist, dayScope, nowMs]);

  const totalKellyPct = useMemo(
    () => Number(visibleQualified.reduce((acc, x) => acc + (x.liveKelly || 0), 0).toFixed(2)),
    [visibleQualified]
  );

  return (
    <section
      id={sectionId}
      className={`glass-panel rounded-2xl border-2 p-5 sm:p-6 space-y-4 shadow-xl ${t.section}`}
    >
      {/* Header */}
      <div
        className={`flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between border-b pb-4 ${t.headerBorder}`}
      >
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-[11px] font-black uppercase tracking-wider shadow-sm ${t.badge}`}
            >
              <span className="h-2 w-2 rounded-full bg-slate-950 animate-ping" />
              {bandTitle} · {visibleQualified.length} QUALIFIED
            </span>
            <span className={`num-tabular rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${t.pill}`}>
              Odds Band: {oddsRangeLabel}
            </span>
            <span className="num-tabular rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
              {trackRecordLabel}
            </span>
            <span className="num-tabular rounded-full border border-slate-700 bg-slate-900 px-2.5 py-0.5 text-[11px] font-bold text-slate-200">
              Total Stake: {totalKellyPct}%
            </span>
            {visibleWatchlist.length > 0 && (
              <span className="num-tabular rounded-full border border-rose-500/45 bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-bold text-rose-200">
                Waiting Price (Red): {visibleWatchlist.length}
              </span>
            )}
          </div>

          <h2 className="mt-2 text-lg font-black text-white sm:text-xl flex items-center gap-2">
            <Target className={`h-5 w-5 shrink-0 ${t.icon}`} />
            {bandTitle} ({oddsRangeLabel}) — Football.com Execution Deck
          </h2>
          <p className="mt-0.5 text-xs text-slate-300">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          {onEvModeChange && (
            <div className="inline-flex rounded-xl border border-slate-700 bg-slate-900 p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => onEvModeChange('STANDARD')}
                className={`rounded-lg px-2.5 py-1 font-bold transition cursor-pointer ${
                  evMode !== 'STRICT_5PCT' ? t.activeBtn : 'text-slate-300 hover:text-white'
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

          <div className="inline-flex rounded-xl border border-slate-700 bg-slate-900 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setDayScope('TODAY')}
              className={`rounded-lg px-2.5 py-1 font-bold transition cursor-pointer ${
                dayScope === 'TODAY' ? t.activeBtn : 'text-slate-300 hover:text-white'
              }`}
            >
              Today ({todayCount})
            </button>
            <button
              type="button"
              onClick={() => setDayScope('TOMORROW')}
              className={`rounded-lg px-2.5 py-1 font-bold transition cursor-pointer ${
                dayScope === 'TOMORROW' ? t.activeBtn : 'text-slate-300 hover:text-white'
              }`}
            >
              Tomorrow ({tomorrowCount})
            </button>
          </div>

          {visibleWatchlist.length > 0 && (
            <button
              type="button"
              onClick={() => setShowWatchlist((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-bold transition cursor-pointer ${
                showWatchlist
                  ? t.pill
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:text-white'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              {showWatchlist
                ? `Hide Watchlist (${visibleWatchlist.length})`
                : `Watchlist (${visibleWatchlist.length})`}
            </button>
          )}
        </div>
      </div>

      {/* Lost-Team Serious Analysis Probation Banner (shown on High Value deck or whenever a match in this band is blocked by Probation) */}
      {(showProbationBanner || allProbationBlocked.length > 0) && probationList.length > 0 && (
        <div className="rounded-xl border border-rose-500/45 bg-rose-500/10 px-4 py-3 text-xs space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-black uppercase tracking-wide text-rose-200 inline-flex items-center gap-1.5">
              <ShieldAlert className="h-4 w-4 text-rose-400 shrink-0" />
              Lost-Team Serious Analysis Probation Shield Active ({probationList.length} Club
              {probationList.length === 1 ? '' : 's'} Locked)
            </span>
            <span className="rounded-md border border-rose-400/40 bg-rose-950/70 px-2 py-0.5 text-[10px] font-bold text-rose-200">
              Requires 8/8 Deep In-Depth Analysis Gates (All +EV & Strict +5% EV Shield)
            </span>
          </div>
          <div className="flex flex-wrap gap-2 text-[11px] text-rose-100/90">
            {probationList.map((p) => (
              <span
                key={p.team}
                className="rounded-lg border border-rose-500/35 bg-slate-950/80 px-2.5 py-1"
              >
                <strong className="text-white">{p.team}</strong> — {p.reason}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Qualified (GREEN — Ready to Stake) + Watchlist (RED — Waiting for Target Value Price, Auto-Turns Green) */}
      {visibleQualified.length === 0 && (!showWatchlist || visibleWatchlist.length === 0) ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-950/80 p-5 text-center space-y-2">
          <p className={`text-sm font-black flex items-center justify-center gap-2 ${t.accentText}`}>
            <ShieldCheck className="h-4 w-4" />
            0 {dayScope === 'TODAY' ? 'Today' : 'Tomorrow'} Games Currently Pass All {bandTitle} ({oddsRangeLabel}) Quality Gates
          </p>
          <p className="text-xs text-slate-400">
            Every match is checked for <strong className="text-white">0 Team Fails</strong>, zero RLM/Cup/Trap flags, Probation clearance, and strict odds-band value every 30s.
            {visibleWatchlist.length > 0 && (
              <button
                type="button"
                onClick={() => setShowWatchlist(true)}
                className="ml-2 font-bold text-rose-300 underline hover:text-rose-200 cursor-pointer"
              >
                Show {visibleWatchlist.length} Red Watchlist Game(s) Waiting for Target Price →
              </button>
            )}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleQualified.length === 0 && showWatchlist && visibleWatchlist.length > 0 && (
            <div className="rounded-xl border border-rose-500/35 bg-rose-950/25 px-4 py-2.5 text-xs text-rose-100 flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold">
                0 Green Ready Cards Yet — {visibleWatchlist.length} {dayScope === 'TODAY' ? 'Today' : 'Tomorrow'} Game(s) Armed in <strong className="text-rose-300">RED</strong> Below (Auto-Turns <strong className="text-emerald-300">GREEN</strong> at Target Price)
              </span>
              <span className="text-[11px] text-rose-200/80">Auto-Scanning Live Odds Every 30s</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
            {/* GREEN CARDS — Target Value Price Hit · Ready to Stake */}
            {visibleQualified.map((item) => {
              const m = item.match;
              const scopeLabel = m.teamIntel?.scope?.shortLabel || 'DOMESTIC LEAGUE';
              const phase = getMatchPhase(m, nowMs);
              const isLiveNow = item.isToday && phase.phase === 'LIVE';
              return (
                <div
                  key={item.key}
                  className="rounded-2xl border-2 border-emerald-400/65 bg-gradient-to-br from-emerald-950/30 via-slate-950/90 to-teal-950/20 p-4 space-y-3 shadow-lg shadow-emerald-950/40 flex flex-col justify-between transition-colors duration-300"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded border border-emerald-400/55 bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-black text-emerald-200">
                          {item.marketBadge}
                        </span>
                        {isLiveNow ? (
                          <span className="inline-flex items-center gap-1 rounded bg-emerald-500/20 border border-emerald-400/50 px-1.5 py-0.5 text-[10px] font-black text-emerald-200">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-ping" />
                            {phase.label}
                          </span>
                        ) : (
                          <span className="rounded bg-slate-900 border border-slate-700 px-1.5 py-0.5 text-[10px] font-bold text-slate-300">
                            {item.isToday ? 'TODAY' : 'TMRW'} · {m.time}
                          </span>
                        )}
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400 px-2 py-0.5 text-[10px] font-black text-slate-950">
                        <CheckCircle2 className="h-3 w-3" />
                        BET NOW
                      </span>
                    </div>

                    <div>
                      <h3 className="text-sm font-black text-white leading-snug">{m.match}</h3>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {m.leagueLabel} · <span className="text-slate-300 font-semibold">{scopeLabel}</span>
                      </p>
                    </div>

                    <div className="rounded-xl border border-emerald-400/45 bg-emerald-500/15 px-3 py-2.5 space-y-1">
                      <p className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-300">
                        {oddsRangeLabel} Entry · Ready to Stake
                      </p>
                      <div className="num-tabular flex items-baseline justify-between gap-2">
                        <span className="text-sm font-black text-white">{item.marketLabel}</span>
                        <span className="text-base font-black text-emerald-300">
                          @{item.effectiveOdd.toFixed(2)}
                        </span>
                      </div>
                      <p className="num-tabular text-[10px] text-slate-200/85">
                        Model {item.modelProbPct}% (Fair @{item.fairOdd.toFixed(2)}) · Overround {m.overround}%
                      </p>
                      <p className="text-[10px] font-semibold text-sky-300 pt-0.5">
                        {item.footballComPath}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <div className="num-tabular grid grid-cols-2 gap-2 text-center">
                      <div className="rounded-xl border border-emerald-500/35 bg-slate-900/90 py-1.5 px-2">
                        <p className="text-[9px] font-bold uppercase text-slate-400">
                          {item.liveEv >= 0 ? item.evBand?.label || 'Expected Value' : 'Hit-Rate Edge'}
                        </p>
                        <p
                          className={`text-xs font-black ${
                            item.liveEv >= 0 ? 'text-emerald-300' : 'text-sky-300'
                          }`}
                        >
                          {item.liveEv >= 0 ? `EV +${item.liveEv}%` : `Prob ${item.modelProbPct}%`}
                        </p>
                      </div>
                      <div className="rounded-xl border border-emerald-400/60 bg-emerald-400 py-1.5 px-2">
                        <p className="text-[9px] font-extrabold uppercase text-slate-950/80">
                          Recommended Stake
                        </p>
                        <p className="text-xs font-black text-slate-950">{item.liveKelly}%</p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-800/80">
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-emerald-300">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        TARGET HIT · READY TO STAKE
                      </span>
                      <button
                        type="button"
                        onClick={() => onInspect(m)}
                        className="text-[11px] font-bold cursor-pointer text-emerald-300 hover:text-emerald-200"
                      >
                        21E Audit →
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            {/* RED FULL-SIZE WATCHLIST CARDS — Waiting for Target Value Price (Auto-Turns Green When Target Hit) */}
            {showWatchlist &&
              visibleWatchlist.map((item) => {
                const m = item.match;
                const scopeLabel = m.teamIntel?.scope?.shortLabel || 'DOMESTIC LEAGUE';
                const phase = getMatchPhase(m, nowMs);
                const isLiveNow = item.isToday && phase.phase === 'LIVE';
                return (
                  <div
                    key={`wl-${item.key}`}
                    data-watchlist-card="true"
                    className="rounded-2xl border-2 border-rose-500/65 bg-gradient-to-br from-rose-950/40 via-slate-950/90 to-red-950/25 p-4 space-y-3 shadow-lg shadow-rose-950/40 flex flex-col justify-between transition-colors duration-300"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded border border-rose-400/55 bg-rose-500/20 px-1.5 py-0.5 text-[9px] font-black text-rose-200">
                            {item.marketBadge}
                          </span>
                          {isLiveNow ? (
                            <span className="inline-flex items-center gap-1 rounded bg-rose-500/25 border border-rose-400/60 px-1.5 py-0.5 text-[10px] font-black text-rose-200">
                              <span className="h-1.5 w-1.5 rounded-full bg-rose-400 animate-ping" />
                              {phase.label}
                            </span>
                          ) : (
                            <span className="rounded bg-rose-950/70 border border-rose-500/40 px-1.5 py-0.5 text-[10px] font-bold text-rose-200">
                              {item.isToday ? `PLAYING TODAY · ${m.time}` : `TMRW · ${m.time}`}
                            </span>
                          )}
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-black text-white">
                          <Clock className="h-3 w-3" />
                          WAIT PRICE
                        </span>
                      </div>

                      <div>
                        <h3 className="text-sm font-black text-white leading-snug">{m.match}</h3>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          {m.leagueLabel} · <span className="text-slate-300 font-semibold">{scopeLabel}</span>
                        </p>
                      </div>

                      <div className="rounded-xl border border-rose-500/45 bg-rose-500/15 px-3 py-2.5 space-y-1">
                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-rose-300">
                          Waiting for Target Value Price
                        </p>
                        <div className="num-tabular flex items-baseline justify-between gap-2">
                          <span className="text-sm font-black text-white">{item.marketLabel}</span>
                          <span className="text-base font-black text-rose-300">
                            @{item.effectiveOdd.toFixed(2)}
                          </span>
                        </div>
                        <p className="num-tabular text-[10px] text-rose-100/85">
                          Model {item.modelProbPct}% (Fair @{item.fairOdd.toFixed(2)}) · Overround {m.overround}%
                        </p>
                        <p className="text-[10px] font-semibold text-sky-300 pt-0.5">
                          {item.footballComPath}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      <div className="num-tabular grid grid-cols-2 gap-2 text-center">
                        <div className="rounded-xl border border-rose-500/40 bg-slate-900/90 py-1.5 px-2">
                          <p className="text-[9px] font-bold uppercase text-rose-300/80">
                            Current Price EV
                          </p>
                          <p className="text-xs font-black text-rose-300">
                            EV {item.liveEv >= 0 ? '+' : ''}
                            {item.liveEv}%
                          </p>
                        </div>
                        <div className="rounded-xl border border-rose-400/70 bg-rose-500 py-1.5 px-2">
                          <p className="text-[9px] font-extrabold uppercase text-rose-50/90">
                            Turns Green At
                          </p>
                          <p className="text-xs font-black text-white">≥ @{item.targetOdd.toFixed(2)}</p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-rose-500/25">
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-rose-300">
                          <span className="h-1.5 w-1.5 rounded-full bg-rose-400 animate-pulse" />
                          AUTO-WATCHING 30s · TURNS GREEN WHEN HIT
                        </span>
                        <button
                          type="button"
                          onClick={() => onInspect(m)}
                          className="text-[11px] font-bold cursor-pointer text-rose-300 hover:text-rose-200"
                        >
                          21E Audit →
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* Blocked by Probation Notice if any match in this band was stopped */}
      {allProbationBlocked.length > 0 && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-3 text-xs space-y-1.5">
          <p className="font-black text-rose-200 flex items-center gap-1.5">
            <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0" />
            {allProbationBlocked.length} Match(es) Auto-Blocked in This Band by Lost-Team Serious Analysis Lock:
          </p>
          <div className="flex flex-wrap gap-2 text-[11px]">
            {allProbationBlocked.map((b) => (
              <button
                key={b.key}
                type="button"
                onClick={() => onInspect(b.match)}
                className="rounded-lg border border-rose-500/40 bg-slate-950/80 px-2.5 py-1 text-rose-200 hover:border-rose-400 cursor-pointer"
              >
                <strong>{b.match.match}</strong> ({b.marketLabel} @{b.effectiveOdd.toFixed(2)}) ·{' '}
                {b.guardReason} — Inspect →
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
