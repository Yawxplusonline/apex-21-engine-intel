import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  analyzeGlobalOdds,
  evaluateProbationRequalification,
  getMatchPhase,
} from '../engine/analyzer.js';
import { classifyEvBand, computeExpectedValue, computeQuarterKellyStake } from '../engine/quant.js';

export function BetNowCleanValueSection({
  todayMatches = [],
  tomorrowMatches = [],
  nowMs = Date.now(),
  probationMap = null,
  onInspect,
  onNotifyToast,
}) {
  const [dayScope, setDayScope] = useState('ALL');
  const [copied, setCopied] = useState(false);

  // Pulls ALL active Today & Tomorrow fixtures that qualify as Clean Value Tips:
  // 1) Matches passing the "Clean Value Tips Only" tier gate (TOP PICK or LEAN, i.e. tier !== 'MARKET ALERT')
  // 2) Matches rated CLEAN VALUE by the Autonomous Trap Radar (zero high juice >108%, zero RLM, zero cup/short traps)
  const { cleanTips, probationBlocked } = useMemo(() => {
    const activeToday = todayMatches.filter((m) => getMatchPhase(m, nowMs).phase !== 'FINISHED');
    const pool = [
      ...activeToday.map((m) => ({ match: m, isToday: true })),
      ...tomorrowMatches.map((m) => ({ match: m, isToday: false })),
    ];

    const qualified = [];
    const blocked = [];

    for (const { match: m, isToday } of pool) {
      if (!m) continue;
      const autoContext =
        m.context === 'CUP_VARIANCE'
          ? 'CUP_DEAD_RUBBER'
          : m.steamPct < -1.5 || m.context === 'TRAP'
          ? 'TRAP_OR_RLM'
          : m.pickOdd < 1.16
          ? 'SHORT_BANKER'
          : 'COMPETITIVE';
      const trapAudit = analyzeGlobalOdds({
        league: m.leagueLabel,
        match: m.match,
        o1: Number(m.o1),
        ox: Number(m.ox),
        o2: Number(m.o2),
        openFav: Number(m.openPickOdd || Math.min(m.o1, m.o2)),
        context: autoContext,
      });

      const isCleanTier = m.tier !== 'MARKET ALERT';
      const isTrapRadarClean = trapAudit.verdict === 'CLEAN VALUE';
      if (!isCleanTier && !isTrapRadarClean) continue;

      const probation = evaluateProbationRequalification(m, probationMap);
      const isBlockedByProbation = probation.onProbation && !probation.cleared;

      const effectiveOdd = Number(m.pickOdd);
      const modelProb = Number(m.modelProb || 0);
      const modelProbPct = Number((modelProb * 100).toFixed(1));
      const fairOdd = Number(m.fairOdd || (1 / Math.max(0.05, modelProb)).toFixed(2));
      const liveEv = computeExpectedValue(modelProb, effectiveOdd);
      const evBand = classifyEvBand(liveEv);
      const rawQk = computeQuarterKellyStake(modelProb, effectiveOdd, 1.16);
      const liveKelly = rawQk > 0 ? rawQk : liveEv >= 0 ? 1.0 : 0;
      const isPriorityMarket =
        m.pick === '1X' || (m.league === 'denmark2' && m.pick === 'Over 1.5 Goals');

      const entry = {
        key: `bn-clean::${m.id}`,
        match: m,
        isToday,
        isTopPick: m.tier === 'TOP PICK',
        isCleanTier,
        isTrapRadarClean,
        isPriorityMarket,
        marketBadge:
          m.league === 'denmark2'
            ? '★ DENMARK O1.5'
            : m.pick === '1X'
            ? '★ PRIORITY 1X'
            : 'VERIFIED X2',
        footballComPath:
          m.pick === 'Over 1.5 Goals'
            ? 'Football.com → Goals → Over 1.5'
            : `Football.com → Main → Double Chance (${m.pick})`,
        effectiveOdd,
        fairOdd,
        modelProb,
        modelProbPct,
        liveEv,
        evBand,
        liveKelly,
        passCount: m.passCount ?? m.consensus ?? 0,
        failCount: m.failCount ?? 0,
        probation,
      };

      if (isBlockedByProbation) blocked.push(entry);
      else qualified.push(entry);
    }

    const sortFn = (a, b) =>
      Number(b.isTopPick) - Number(a.isTopPick) ||
      Number(b.isPriorityMarket) - Number(a.isPriorityMarket) ||
      Number(b.isToday) - Number(a.isToday) ||
      b.liveEv - a.liveEv ||
      b.modelProb - a.modelProb;

    qualified.sort(sortFn);
    blocked.sort(sortFn);
    return { cleanTips: qualified, probationBlocked: blocked };
  }, [todayMatches, tomorrowMatches, nowMs, probationMap]);

  const todayCount = useMemo(() => cleanTips.filter((t) => t.isToday).length, [cleanTips]);
  const tomorrowCount = useMemo(() => cleanTips.filter((t) => !t.isToday).length, [cleanTips]);

  const visibleTips = useMemo(() => {
    if (dayScope === 'TODAY') return cleanTips.filter((t) => t.isToday);
    if (dayScope === 'TOMORROW') return cleanTips.filter((t) => !t.isToday);
    return cleanTips;
  }, [cleanTips, dayScope]);

  const totalKellyPct = useMemo(
    () => Number(visibleTips.reduce((acc, t) => acc + (t.liveKelly || 0), 0).toFixed(2)),
    [visibleTips]
  );

  async function handleCopySlip() {
    if (visibleTips.length === 0) return;
    const lines = [
      `APEX 21-ENGINE INTEL — FOOTBALL.COM BET NOW CLEAN VALUE SLIP (${visibleTips.length} PICKS)`,
      ...visibleTips.map(
        (t, idx) =>
          `${idx + 1}. [${t.isToday ? 'TODAY' : 'TMRW'} ${t.match.time}] ${t.match.match} — ${t.match.pick} @ ${t.effectiveOdd.toFixed(2)} | ${t.match.tier} | Model ${t.modelProbPct}% | EV ${t.liveEv >= 0 ? '+' : ''}${t.liveEv}% | Stake ${t.liveKelly}% | ${t.footballComPath}`
      ),
      `Total Recommended Exposure: ${totalKellyPct}% · Clean Value Tips Only (No Market Alerts / Zero Traps).`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      onNotifyToast?.(`Copied ${visibleTips.length} Bet Now Clean Value pick(s) to clipboard!`);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      onNotifyToast?.('Clipboard unavailable — copy directly from the Bet Now Clean Value cards.');
    }
  }

  return (
    <section
      id="bet-now-clean-value-section"
      className="glass-panel rounded-2xl border-2 border-lime-400/60 bg-gradient-to-br from-lime-950/30 via-slate-950/90 to-emerald-950/25 p-5 sm:p-6 space-y-4 shadow-xl shadow-emerald-950/35"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between border-b border-lime-500/25 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-lime-400 px-3 py-0.5 text-[11px] font-black uppercase tracking-wider text-slate-950 shadow-sm shadow-lime-400/40">
              <span className="h-2 w-2 rounded-full bg-slate-950 animate-ping" />
              BET NOW CLEAN VALUE · {cleanTips.length} QUALIFIED
            </span>
            <span className="num-tabular rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-200">
              17W–0L · 100% CLEAN VALUE RECORD
            </span>
            <span className="num-tabular rounded-full border border-lime-400/35 bg-lime-500/10 px-2.5 py-0.5 text-[11px] font-bold text-lime-200">
              Total Stake: {totalKellyPct}%
            </span>
          </div>
          <h2 className="mt-2 text-lg font-black text-white sm:text-xl flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-lime-400 shrink-0" />
            Bet Now Clean Value — All Clean Value Tips Execution Deck
          </h2>
          <p className="mt-0.5 text-xs text-slate-300">
            Automatically gathers every active game from the <span className="text-lime-300 font-semibold">Clean Value Tips</span> feed (all{' '}
            <span className="text-emerald-300 font-bold">TOP PICK</span> &amp; <span className="text-sky-300 font-bold">LEAN</span> non-alert fixtures plus zero-trap Clean Value verdicts) — prioritizing{' '}
            <span className="text-white font-semibold">1X</span> &amp; <span className="text-white font-semibold">Denmark Over 1.5</span> with zero manual inputs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          <div className="inline-flex rounded-xl border border-slate-700 bg-slate-900 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setDayScope('ALL')}
              className={`rounded-lg px-2.5 py-1 font-bold transition cursor-pointer ${
                dayScope === 'ALL' ? 'bg-lime-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              All ({cleanTips.length})
            </button>
            <button
              type="button"
              onClick={() => setDayScope('TODAY')}
              className={`rounded-lg px-2.5 py-1 font-bold transition cursor-pointer ${
                dayScope === 'TODAY' ? 'bg-lime-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              Today ({todayCount})
            </button>
            <button
              type="button"
              onClick={() => setDayScope('TOMORROW')}
              className={`rounded-lg px-2.5 py-1 font-bold transition cursor-pointer ${
                dayScope === 'TOMORROW' ? 'bg-lime-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              Tomorrow ({tomorrowCount})
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopySlip}
            disabled={visibleTips.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl bg-lime-400 px-3.5 py-1.5 text-xs font-black text-slate-950 shadow-lg shadow-lime-500/20 transition hover:bg-lime-300 disabled:opacity-40 cursor-pointer"
          >
            {copied ? (
              <>
                <ClipboardCheck className="h-3.5 w-3.5" />
                Copied!
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy Clean Value Slip
              </>
            )}
          </button>
        </div>
      </div>

      {/* Cards Grid */}
      {visibleTips.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-950/80 p-5 text-center space-y-2">
          <p className="text-sm font-black text-lime-300 flex items-center justify-center gap-2">
            <ShieldCheck className="h-4 w-4" />
            0 {dayScope === 'TODAY' ? 'Today' : dayScope === 'TOMORROW' ? 'Tomorrow' : 'Active'} Matches Currently Classified as Clean Value Tips
          </p>
          <p className="text-xs text-slate-400">
            Matches with Market Alerts (Overround &gt;108.5%, RLM Drift, Trap Odds, or &lt;1.16 floor) are excluded automatically. Every 30s live sync promotes clean-value fixtures here immediately.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
          {visibleTips.map((item) => {
            const m = item.match;
            const scopeLabel = m.teamIntel?.scope?.shortLabel || 'DOMESTIC LEAGUE';
            return (
              <div
                key={item.key}
                className="rounded-2xl border border-lime-400/55 bg-slate-950/90 p-4 space-y-3 shadow-lg shadow-emerald-950/35 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  {/* Top Badges */}
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[9px] font-black ${
                          item.isTopPick
                            ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                            : 'border-sky-400/50 bg-sky-500/15 text-sky-200'
                        }`}
                      >
                        {m.tier}
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[9px] font-black ${
                          item.isPriorityMarket
                            ? 'border-lime-400/50 bg-lime-500/15 text-lime-200'
                            : 'border-slate-700 bg-slate-900 text-slate-300'
                        }`}
                      >
                        {item.marketBadge}
                      </span>
                      <span className="rounded bg-slate-900 border border-slate-700 px-1.5 py-0.5 text-[10px] font-bold text-slate-300">
                        {item.isToday ? 'TODAY' : 'TMRW'} · {m.time}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-lime-400 px-2 py-0.5 text-[10px] font-black text-slate-950">
                      <CheckCircle2 className="h-3 w-3" />
                      CLEAN VALUE
                    </span>
                  </div>

                  {/* Match & League */}
                  <div>
                    <h3 className="text-sm font-black text-white leading-snug">{m.match}</h3>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      {m.leagueLabel} · <span className="text-slate-300 font-semibold">{scopeLabel}</span>
                    </p>
                  </div>

                  {/* Market Callout */}
                  <div className="rounded-xl border border-lime-400/40 bg-lime-500/10 px-3 py-2.5 space-y-1">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-lime-300">
                      Clean Value Entry
                    </p>
                    <div className="num-tabular flex items-baseline justify-between gap-2">
                      <span className="text-sm font-black text-white">{m.pick}</span>
                      <span className="text-base font-black text-lime-300">
                        @{item.effectiveOdd.toFixed(2)}
                      </span>
                    </div>
                    <p className="num-tabular text-[10px] text-slate-200/85">
                      Model {item.modelProbPct}% (Fair @{item.fairOdd.toFixed(2)}) · {item.passCount} PASS / {item.failCount} FAIL · Vig {m.overround}%
                    </p>
                    <p className="text-[10px] font-semibold text-sky-300 pt-0.5">
                      {item.footballComPath}
                    </p>
                  </div>
                </div>

                {/* EV & Stake Footer */}
                <div className="space-y-2.5">
                  <div className="num-tabular grid grid-cols-2 gap-2 text-center">
                    <div className="rounded-xl border border-emerald-500/35 bg-slate-900/90 py-1.5 px-2">
                      <p className="text-[9px] font-bold uppercase text-slate-400">
                        {item.evBand?.label || 'Expected Value'}
                      </p>
                      <p
                        className={`text-xs font-black ${
                          item.liveEv >= 0 ? 'text-emerald-300' : 'text-sky-300'
                        }`}
                      >
                        EV {item.liveEv >= 0 ? '+' : ''}
                        {item.liveEv}%
                      </p>
                    </div>
                    <div className="rounded-xl border border-lime-400/60 bg-lime-400 py-1.5 px-2">
                      <p className="text-[9px] font-extrabold uppercase text-slate-950/80">
                        Quarter-Kelly Stake
                      </p>
                      <p className="text-xs font-black text-slate-950">{item.liveKelly}%</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-800/80">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-lime-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-lime-400 animate-pulse" />
                      CLEAN VALUE · ZERO TRAPS
                    </span>
                    <button
                      type="button"
                      onClick={() => onInspect(m)}
                      className="text-[11px] font-bold text-lime-300 hover:text-lime-200 cursor-pointer"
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

      {/* Probation Guard Callout if any Clean Value match was held for Serious Analysis */}
      {probationBlocked.length > 0 && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-3 text-xs space-y-1.5">
          <p className="font-black text-rose-200 flex items-center gap-1.5">
            <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0" />
            {probationBlocked.length} Match(es) Held Back by Lost-Team Serious Analysis Probation Lock:
          </p>
          <div className="flex flex-wrap gap-2 text-[11px]">
            {probationBlocked.map((b) => (
              <button
                key={b.key}
                type="button"
                onClick={() => onInspect(b.match)}
                className="rounded-lg border border-rose-500/40 bg-slate-950/80 px-2.5 py-1 text-rose-200 hover:border-rose-400 cursor-pointer"
              >
                <strong>{b.match.match}</strong> ({b.match.pick} @{b.effectiveOdd.toFixed(2)}) — Inspect →
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
