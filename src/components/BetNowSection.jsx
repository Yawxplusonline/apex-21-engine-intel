import React, { useMemo, useState } from 'react';
import { CheckCircle2, ClipboardCheck, Copy, ShieldCheck, Zap } from 'lucide-react';
import { SNIPER_CAT_BADGE_STYLE } from '../engine/sniper.js';

export function BetNowSection({
  tips = [],
  bankrollNum = 1000,
  evMode = 'STANDARD',
  onEvModeChange,
  liveOddOverrides = {},
  onLiveOddChange,
  onInspect,
  onNotifyToast,
}) {
  const [dayScope, setDayScope] = useState('ALL');
  const [copied, setCopied] = useState(false);

  const allGreen = useMemo(
    () =>
      tips
        .filter((t) => t.isGreenLight)
        .sort(
          (a, b) =>
            Number(b.isToday) - Number(a.isToday) ||
            b.liveEv - a.liveEv ||
            b.liveKelly - a.liveKelly
        ),
    [tips]
  );

  const todayCount = useMemo(() => allGreen.filter((t) => t.isToday).length, [allGreen]);
  const tomorrowCount = useMemo(() => allGreen.filter((t) => !t.isToday).length, [allGreen]);

  const visibleGreen = useMemo(() => {
    if (dayScope === 'TODAY') return allGreen.filter((t) => t.isToday);
    if (dayScope === 'TOMORROW') return allGreen.filter((t) => !t.isToday);
    return allGreen;
  }, [allGreen, dayScope]);

  const totalKellyPct = useMemo(
    () => Number(visibleGreen.reduce((acc, t) => acc + (t.liveKelly || 0), 0).toFixed(2)),
    [visibleGreen]
  );
  const totalStakeUnits = useMemo(
    () => Number(visibleGreen.reduce((acc, t) => acc + (t.stakeUnits || 0), 0).toFixed(1)),
    [visibleGreen]
  );

  async function handleCopySlip() {
    if (visibleGreen.length === 0) return;
    const lines = [
      `APEX 21-ENGINE INTEL — FOOTBALL.COM BET NOW SLIP (${visibleGreen.length} PICKS · Bankroll ${bankrollNum}u · ${evMode === 'STRICT_5PCT' ? 'Strict +5% EV' : 'Tiered EV'})`,
      ...visibleGreen.map(
        (t, idx) =>
          `${idx + 1}. [${t.isToday ? 'TODAY' : 'TMRW'} ${t.match.time}] ${t.match.match} — ${t.marketLabel} @ ${t.effectiveOdd.toFixed(2)} | EV +${t.liveEv}% | Quarter-Kelly ${t.liveKelly}% (${t.stakeUnits}u) | ${t.footballComPath || t.categoryLabel}`
      ),
      `Total Recommended Exposure: ${totalKellyPct}% (${totalStakeUnits}u) · Engine 10 Rule: Singles or max 2–3 leg slips.`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      onNotifyToast?.(`Copied ${visibleGreen.length} Green-Light Bet Now pick(s) to clipboard!`);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      onNotifyToast?.('Clipboard unavailable — copy directly from the Bet Now cards.');
    }
  }

  return (
    <section
      id="bet-now-section"
      className="glass-panel rounded-2xl border-2 border-emerald-400/60 bg-gradient-to-br from-emerald-950/35 via-slate-950/90 to-teal-950/25 p-5 sm:p-6 space-y-4 shadow-xl shadow-emerald-950/40"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between border-b border-emerald-500/25 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400 px-3 py-0.5 text-[11px] font-black uppercase tracking-wider text-slate-950 shadow-sm shadow-emerald-400/40">
              <span className="h-2 w-2 rounded-full bg-slate-950 animate-ping" />
              BET NOW · {allGreen.length} GREEN LIGHT{allGreen.length === 1 ? '' : 'S'} ACTIVE
            </span>
            <span className="num-tabular rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-200">
              Total Stake: {totalKellyPct}% ({totalStakeUnits}u / {bankrollNum}u)
            </span>
            <span className="rounded-full border border-sky-500/35 bg-sky-500/10 px-2.5 py-0.5 text-[11px] font-bold text-sky-300">
              SINGLES OR MAX 2–3 LEGS
            </span>
          </div>
          <h2 className="mt-2 text-lg font-black text-white sm:text-xl flex items-center gap-2">
            <Zap className="h-5 w-5 text-emerald-400 shrink-0" />
            Bet Now — Football.com Green-Light Execution Deck
          </h2>
          <p className="mt-0.5 text-xs text-slate-300">
            Powered by <span className="text-sky-300 font-semibold">Shin-De-Vigged Dixon-Coles</span> across all{' '}
            <span className="text-emerald-300 font-bold">4 Tip Engines</span>. Only games clearing their{' '}
            <span className="text-white font-semibold">
              {evMode === 'STRICT_5PCT' ? '+5% EV Target (Fair × 1.05)' : 'Tiered EV Target (+3–5% Modest / ≥+5% Full Q-Kelly)'}
            </span>{' '}
            appear here automatically.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          {onEvModeChange && (
            <div className="inline-flex rounded-xl border border-sky-500/40 bg-slate-950/90 p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => onEvModeChange('STANDARD')}
                className={`rounded-lg px-2.5 py-1 font-bold transition cursor-pointer ${
                  evMode !== 'STRICT_5PCT'
                    ? 'bg-sky-400 text-slate-950'
                    : 'text-slate-300 hover:text-white'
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
                Strict +5% EV (1.05×)
              </button>
            </div>
          )}

          <div className="inline-flex rounded-xl border border-emerald-500/35 bg-slate-950/90 p-0.5 text-[11px]">
            {[
              { id: 'ALL', label: `All Ready (${allGreen.length})` },
              { id: 'TODAY', label: `Today (${todayCount})` },
              { id: 'TOMORROW', label: `Tomorrow (${tomorrowCount})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setDayScope(tab.id)}
                className={`rounded-lg px-2.5 py-1 font-bold transition cursor-pointer ${
                  dayScope === tab.id
                    ? 'bg-emerald-400 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleCopySlip}
            disabled={visibleGreen.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-3 py-1.5 text-[11px] font-black text-emerald-200 transition hover:bg-emerald-500/30 disabled:opacity-40 cursor-pointer"
          >
            {copied ? (
              <>
                <ClipboardCheck className="h-3.5 w-3.5 text-emerald-300" />
                Slip Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy Bet Slip
              </>
            )}
          </button>
        </div>
      </div>

      {/* Green-Light Execution Cards */}
      {visibleGreen.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-950/80 p-5 text-center space-y-2">
          <p className="text-sm font-black text-emerald-300 flex items-center justify-center gap-2">
            <ShieldCheck className="h-4 w-4" />
            {dayScope === 'TODAY'
              ? '0 Today Games Currently Hold a Green Light — Bankroll Protected!'
              : dayScope === 'TOMORROW'
              ? '0 Tomorrow Games Currently Hold a Green Light.'
              : 'No Games Currently Hold a Green Light — Sniper Watching Every 30s!'}
          </p>
          <p className="text-xs text-slate-400">
            The moment a live odd hits its target in the{' '}
            <a href="#sniper-section" className="text-emerald-300 font-bold underline">
              Live Target-Odds Sniper
            </a>{' '}
            (or you type a qualifying Betwinner / Football.com live price), the game automatically moves right here into{' '}
            <strong className="text-white">Bet Now</strong>.
            {dayScope === 'TODAY' && tomorrowCount > 0 && (
              <button
                type="button"
                onClick={() => setDayScope('TOMORROW')}
                className="ml-2 font-bold text-sky-300 underline hover:text-sky-200 cursor-pointer"
              >
                View {tomorrowCount} Tomorrow Green-Light Pick(s) →
              </button>
            )}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
          {visibleGreen.map((item) => {
            const m = item.match;
            const scopeLabel = m.teamIntel?.scope?.shortLabel || 'DOMESTIC LEAGUE';
            return (
              <div
                key={item.key}
                className="rounded-2xl border border-emerald-400/55 bg-slate-950/90 p-4 space-y-3 shadow-lg shadow-emerald-950/40 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  {/* Top Badges */}
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[9px] font-black ${
                          SNIPER_CAT_BADGE_STYLE[item.category]
                        }`}
                      >
                        {item.categoryLabel}
                      </span>
                      <span className="rounded bg-slate-900 border border-slate-700 px-1.5 py-0.5 text-[10px] font-bold text-slate-300">
                        {item.isToday ? 'TODAY' : 'TMRW'} · {m.time}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400 px-2 py-0.5 text-[10px] font-black text-slate-950">
                      <CheckCircle2 className="h-3 w-3" />
                      BET NOW
                    </span>
                  </div>

                  {/* Match & League */}
                  <div>
                    <h3 className="text-sm font-black text-white leading-snug">{m.match}</h3>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      {m.leagueLabel} · <span className="text-slate-300 font-semibold">{scopeLabel}</span>
                    </p>
                  </div>

                  {/* Actionable Stake Callout */}
                  <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3 py-2.5 space-y-1">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-300">
                      Stake Now Market
                    </p>
                    <div className="num-tabular flex items-baseline justify-between gap-2">
                      <span className="text-sm font-black text-white">{item.marketLabel}</span>
                      <span className="text-base font-black text-emerald-300">
                        @{item.effectiveOdd.toFixed(2)}
                      </span>
                    </div>
                    <p className="num-tabular text-[10px] text-emerald-200/85">
                      Target ≥ @{item.targetOdd.toFixed(2)} · Model {(item.modelProb * 100).toFixed(1)}%
                      {item.hasManualOverride ? ' · Live Football.com Price' : ' · Live Feed Price'}
                    </p>
                    {item.footballComPath && (
                      <p className="text-[10px] font-semibold text-sky-300 pt-0.5">
                        {item.footballComPath}
                      </p>
                    )}
                  </div>
                </div>

                {/* Exact EV & Quarter-Kelly Unit Stake Footer */}
                <div className="space-y-2.5">
                  <div className="num-tabular grid grid-cols-2 gap-2 text-center">
                    <div className="rounded-xl border border-emerald-500/35 bg-slate-900/90 py-1.5 px-2">
                      <p className="text-[9px] font-bold uppercase text-slate-400">
                        {item.evBand?.label || 'Expected Value'}
                      </p>
                      <p className="text-xs font-black text-emerald-300">EV +{item.liveEv}%</p>
                    </div>
                    <div className="rounded-xl border border-emerald-400/60 bg-emerald-500 py-1.5 px-2">
                      <p className="text-[9px] font-extrabold uppercase text-slate-950/80">
                        Quarter-Kelly Stake
                      </p>
                      <p className="text-xs font-black text-slate-950">
                        {item.liveKelly}% ({item.stakeUnits}u)
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-800/80">
                    {onLiveOddChange ? (
                      <label className="flex items-center gap-1.5 text-[10px] text-slate-400">
                        <span>Football.com Odd:</span>
                        <input
                          type="number"
                          step="0.01"
                          min="1.01"
                          placeholder={item.effectiveOdd.toFixed(2)}
                          value={liveOddOverrides[item.key] ?? ''}
                          onChange={(e) => onLiveOddChange(item.key, e.target.value)}
                          className="num-tabular w-16 rounded-lg border border-slate-700 bg-slate-900 px-2 py-0.5 text-[11px] font-bold text-white focus:border-emerald-400 focus:outline-none"
                        />
                      </label>
                    ) : (
                      <span />
                    )}
                    <button
                      type="button"
                      onClick={() => onInspect(m)}
                      className="text-[11px] font-bold text-emerald-300 hover:text-emerald-200 cursor-pointer"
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
    </section>
  );
}
