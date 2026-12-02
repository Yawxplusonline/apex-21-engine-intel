import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, BellRing, CheckCircle2, Crosshair, Sparkles, Volume2, VolumeX } from 'lucide-react';
import {
  buildUnifiedSniperTips,
  SNIPER_CAT_BADGE_STYLE as CAT_BADGE_STYLE,
  SNIPER_CATEGORIES as CATEGORIES,
} from '../engine/sniper.js';

function playGreenLightChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [660, 880, 1108].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.11);
      gain.gain.setValueAtTime(0.001, now + i * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.14, now + i * 0.11 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.11 + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.11);
      osc.stop(now + i * 0.11 + 0.26);
    });
  } catch {
    // ignore autoplay restriction
  }
}

export function GreenLightSniperPanel({
  todayMatches,
  tomorrowMatches,
  nowMs,
  precomputedTips,
  bankrollNum = 1000,
  evMode = 'STANDARD',
  onInspect,
  onNotifyToast,
}) {
  const [scope, setScope] = useState('ALL');
  const [category, setCategory] = useState('ALL');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [showTopHeatmap, setShowTopHeatmap] = useState(false);
  const [notifPermission, setNotifPermission] = useState(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );
  const alertedIdsRef = useRef(new Set());
  const initializedRef = useRef(false);

  const allSniperTips = useMemo(() => {
    if (Array.isArray(precomputedTips)) return precomputedTips;
    return buildUnifiedSniperTips({
      todayMatches,
      tomorrowMatches,
      nowMs,
      bankrollNum,
      evMode,
    });
  }, [precomputedTips, todayMatches, tomorrowMatches, nowMs, bankrollNum, evMode]);

  // Automatically pick the #1 highest-EV active match for the live Dixon-Coles 5x5 Heatmap Screener
  const topSpotlightTip = useMemo(() => {
    const withGrid = allSniperTips.filter((t) => !t.blockedByTeam && t.match?.quant?.scoreGrid);
    if (!withGrid.length) return null;
    return [...withGrid].sort((a, b) => b.liveEv - a.liveEv)[0];
  }, [allSniperTips]);

  const counts = useMemo(() => {
    const byCat = {
      ALL: allSniperTips.length,
      CORE: 0,
      INTERVAL: 0,
      STEPDOWN: 0,
      SECOND_HALF: 0,
    };
    let todayC = 0;
    let tmrwC = 0;
    for (const t of allSniperTips) {
      byCat[t.category] = (byCat[t.category] || 0) + 1;
      if (t.isToday) todayC += 1;
      else tmrwC += 1;
    }
    return { byCat, todayC, tmrwC };
  }, [allSniperTips]);

  const watchedMatches = useMemo(() => {
    return allSniperTips
      .filter((t) => {
        if (scope === 'TODAY' && !t.isToday) return false;
        if (scope === 'TOMORROW' && t.isToday) return false;
        if (category !== 'ALL' && t.category !== category) return false;
        return true;
      })
      .sort(
        (a, b) =>
          Number(b.isGreenLight) - Number(a.isGreenLight) ||
          Number(a.blockedByTeam) - Number(b.blockedByTeam) ||
          Number(b.isToday) - Number(a.isToday) ||
          a.gap - b.gap
      );
  }, [allSniperTips, scope, category]);

  const greenLightItems = useMemo(
    () => watchedMatches.filter((w) => w.isGreenLight),
    [watchedMatches]
  );

  const allGreenLightItems = useMemo(
    () => allSniperTips.filter((w) => w.isGreenLight),
    [allSniperTips]
  );

  useEffect(() => {
    if (!initializedRef.current && allSniperTips.length > 0) {
      allGreenLightItems.forEach((item) => {
        alertedIdsRef.current.add(`${item.key}@${item.effectiveOdd.toFixed(2)}`);
      });
      initializedRef.current = true;
    }

    for (const item of allGreenLightItems) {
      const alertKey = `${item.key}@${item.effectiveOdd.toFixed(2)}`;
      if (alertedIdsRef.current.has(alertKey)) continue;
      alertedIdsRef.current.add(alertKey);

      if (soundEnabled) playGreenLightChime();
      onNotifyToast?.(
        `GREEN LIGHT TO STAKE: ${item.match.match} (${item.marketLabel} @ ${item.effectiveOdd.toFixed(2)} · EV +${item.liveEv}% · Kelly ${item.liveKelly}% / ${item.stakeUnits}u)`
      );
      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        try {
          new Notification(`GREEN LIGHT: ${item.match.match}`, {
            body: `${item.marketLabel} @ ${item.effectiveOdd.toFixed(2)} | EV +${item.liveEv}% | Quarter-Kelly ${item.liveKelly}% (${item.stakeUnits}u)`,
          });
        } catch {
          // ignore notification errors
        }
      }
    }
  }, [allGreenLightItems, allSniperTips.length, soundEnabled, onNotifyToast]);

  async function requestDesktopNotifications() {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const perm = await Notification.requestPermission();
      setNotifPermission(perm);
      if (perm === 'granted') {
        playGreenLightChime();
        onNotifyToast?.('Desktop Green-Light alerts enabled!');
      }
    } catch {
      // ignore
    }
  }

  return (
    <section
      id="sniper-section"
      className="glass-panel rounded-2xl border border-emerald-500/40 p-5 space-y-4"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between border-b border-slate-800 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/45 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-black text-emerald-300">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              100% AUTONOMOUS ODDS SNIPER · {greenLightItems.length} GREEN LIGHT NOW
            </span>
            <span className="rounded-full border border-sky-500/35 bg-sky-500/10 px-2.5 py-0.5 text-[11px] font-bold text-sky-300">
              EXACT QUARTER-KELLY ACROSS ALL 4 TIP ENGINES · ZERO MANUAL INPUTS
            </span>
          </div>
          <h2 className="mt-1.5 text-base font-black text-white sm:text-lg flex items-center gap-2">
            <Crosshair className="h-5 w-5 text-emerald-400 shrink-0" />
            Autonomous Live Target-Odds Sniper &amp; Compounding Quarter-Kelly Engine
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Auto-syncs every 30s across <span className="text-emerald-300 font-semibold">Core 1X/X2</span>,{' '}
            <span className="text-cyan-300 font-semibold">5m/10m Intervals</span>,{' '}
            <span className="text-teal-300 font-semibold">Goal Step-Down (O1.5/O0.5)</span>, and{' '}
            <span className="text-violet-300 font-semibold">2nd-Half Highest (2H &gt; 1H)</span> using Shin-De-Vigged Dixon-Coles probabilities and auto-compounded bankroll sizing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          {/* Auto-Compounded Bankroll Readout (No manual input) */}
          <span className="num-tabular inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-slate-900 px-3 py-1.5 text-[11px] text-slate-300">
            <span className="font-bold text-slate-400">Auto-Bankroll:</span>
            <strong className="font-black text-emerald-300">{bankrollNum}u</strong>
          </span>

          {topSpotlightTip && (
            <button
              type="button"
              onClick={() => setShowTopHeatmap((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-bold cursor-pointer ${
                showTopHeatmap
                  ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                  : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-sky-400/60'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {showTopHeatmap ? 'Hide Auto #1 Heatmap' : 'Auto #1 EV Heatmap'}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setSoundEnabled((v) => !v);
              if (!soundEnabled) playGreenLightChime();
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-bold cursor-pointer ${
              soundEnabled
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                : 'border-slate-700 bg-slate-900 text-slate-400'
            }`}
          >
            {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            {soundEnabled ? 'Chime ON' : 'Muted'}
          </button>

          {notifPermission !== 'unsupported' && (
            <button
              type="button"
              onClick={requestDesktopNotifications}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-bold cursor-pointer ${
                notifPermission === 'granted'
                  ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                  : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-sky-400'
              }`}
            >
              {notifPermission === 'granted' ? (
                <BellRing className="h-3.5 w-3.5" />
              ) : (
                <Bell className="h-3.5 w-3.5" />
              )}
              {notifPermission === 'granted' ? 'Desktop Alerts ON' : 'Desktop Alerts'}
            </button>
          )}
        </div>
      </div>

      {/* Autonomous #1 Highest-EV Dixon-Coles 5x5 Scoreline Heatmap Spotlight */}
      {showTopHeatmap && topSpotlightTip && (
        <div className="rounded-2xl border border-sky-500/40 bg-slate-950/90 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-black text-sky-300">
                Autonomous #1 Value Match Spotlight — {topSpotlightTip.match.match}
              </p>
              <p className="num-tabular text-[11px] text-slate-400">
                Market: <strong className="text-white">{topSpotlightTip.marketLabel} @ {topSpotlightTip.effectiveOdd.toFixed(2)}</strong> · Shin Dixon-Coles Model{' '}
                <strong className="text-emerald-300">{(topSpotlightTip.modelProb * 100).toFixed(1)}%</strong> · EV{' '}
                <strong className="text-emerald-300">{topSpotlightTip.liveEv >= 0 ? '+' : ''}{topSpotlightTip.liveEv}%</strong> · +5% Target ≥@{topSpotlightTip.strictTargetOdd.toFixed(2)}
              </p>
            </div>
            <span className="num-tabular rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-black text-emerald-300">
              xG {topSpotlightTip.match.quant.lambdaH} – {topSpotlightTip.match.quant.lambdaA} (Total {topSpotlightTip.match.quant.totalXg})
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
                {topSpotlightTip.match.quant.scoreGrid.map((row, h) => (
                  <tr key={h}>
                    <td className="py-1 px-1.5 text-left font-bold text-slate-300">Home {h}</td>
                    {row.map((cell) => (
                      <td
                        key={cell.score}
                        className={`py-1 px-1.5 rounded border border-slate-900 font-bold ${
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

      {/* Scope + System Category Filters */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-xl border border-slate-700 bg-slate-900 p-0.5 text-[11px] self-start">
          {[
            { id: 'ALL', label: `All Armed (${counts.todayC + counts.tmrwC})` },
            { id: 'TODAY', label: `Today (${counts.todayC})` },
            { id: 'TOMORROW', label: `Tomorrow (${counts.tmrwC})` },
          ].map((k) => (
            <button
              key={k.id}
              type="button"
              onClick={() => setScope(k.id)}
              className={`rounded-lg px-2.5 py-1 font-bold transition cursor-pointer ${
                scope === k.id ? 'bg-emerald-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              {k.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`rounded-lg px-2.5 py-1 font-bold transition cursor-pointer ${
                category === c.id
                  ? 'bg-sky-400 text-slate-950'
                  : 'border border-slate-700 bg-slate-900 text-slate-300 hover:text-white'
              }`}
            >
              {c.label} ({counts.byCat[c.id] || 0})
            </button>
          ))}
        </div>
      </div>

      {/* Active Green-Light Alert Banner */}
      {greenLightItems.length > 0 && (
        <div className="rounded-2xl border border-emerald-400/60 bg-gradient-to-r from-emerald-500/20 via-teal-500/15 to-emerald-500/10 p-4 space-y-2 shadow-lg shadow-emerald-950/50">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-emerald-300">
            <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0" />
            AUTO GREEN LIGHT TO STAKE — {greenLightItems.length} TIP{greenLightItems.length === 1 ? '' : 'S'} CLEARED ALL QUALITY &amp; EV GATES!
          </div>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {greenLightItems.map((item) => (
              <div
                key={item.key}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-400/40 bg-slate-950/85 px-3.5 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className={`rounded border px-1.5 py-0.5 text-[9px] font-black ${CAT_BADGE_STYLE[item.category]}`}>
                      {item.categoryLabel}
                    </span>
                    <p className="font-black text-white truncate">{item.match.match}</p>
                  </div>
                  <p className="num-tabular mt-0.5 text-[11px] text-emerald-300 font-bold">
                    STAKE NOW: {item.marketLabel} @ {item.effectiveOdd.toFixed(2)} (Target ≥ {item.targetOdd.toFixed(2)})
                  </p>
                </div>
                <div className="num-tabular flex items-center gap-1.5 shrink-0">
                  <span className="rounded-lg bg-emerald-500/20 border border-emerald-400/40 px-2 py-1 text-[11px] font-black text-emerald-300">
                    EV +{item.liveEv}%
                  </span>
                  <span className="rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-black text-slate-950">
                    Kelly {item.liveKelly}% ({item.stakeUnits}u)
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Unified Autonomous Sniper Watchlist Grid */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
        {watchedMatches.length === 0 ? (
          <div className="col-span-full rounded-xl border border-slate-800 bg-slate-950/75 p-4 text-center text-xs text-slate-400">
            No tips match the active filter.
          </div>
        ) : (
          watchedMatches.map((item) => {
            const m = item.match;
            return (
              <div
                key={item.key}
                className={`rounded-2xl border p-3.5 space-y-2.5 transition ${
                  item.isGreenLight
                    ? 'border-emerald-400/60 bg-emerald-500/10'
                    : item.blockedByTeam
                    ? 'border-rose-500/35 bg-rose-500/5'
                    : 'border-slate-800 bg-slate-950/85'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5">
                    <span className={`rounded border px-1.5 py-0.5 text-[9px] font-black ${CAT_BADGE_STYLE[item.category]}`}>
                      {item.categoryLabel}
                    </span>
                    <span className="rounded-md bg-slate-900 border border-slate-700 px-1.5 py-0.5 text-[10px] font-bold text-slate-300">
                      {item.isToday ? 'TODAY' : 'TMRW'} · {m.time}
                    </span>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                      item.isGreenLight
                        ? 'bg-emerald-500 text-slate-950'
                        : item.blockedByTeam
                        ? 'bg-rose-500/20 border border-rose-500/40 text-rose-300'
                        : 'bg-amber-500/15 border border-amber-500/35 text-amber-300'
                    }`}
                  >
                    {item.isGreenLight
                      ? '🟢 GREEN LIGHT'
                      : item.blockedByTeam
                      ? item.blockLabel || '🛑 AUTO-BLOCKED'
                      : item.isHtPivot && !item.isHalftimeZeroZero
                      ? `⏳ 0–0 HT ≥ ${item.targetOdd.toFixed(2)}`
                      : `⏳ AUTO-WAIT ≥ ${item.targetOdd.toFixed(2)}`}
                  </span>
                </div>

                <div>
                  <h3 className="text-xs font-black text-white truncate">{m.match}</h3>
                  <p className="num-tabular text-[11px] text-slate-400">
                    <strong className="text-emerald-300">{item.marketLabel}</strong> · Live:{' '}
                    <strong className="text-white">@{item.effectiveOdd.toFixed(2)}</strong> · Target:{' '}
                    <strong className="text-sky-300">≥@{item.targetOdd.toFixed(2)}</strong>
                  </p>
                  {item.sniperNote && (
                    <p className="mt-1 text-[10px] leading-snug text-slate-300/90">
                      {item.sniperNote}
                    </p>
                  )}
                </div>

                {/* Quarter-Kelly & Progress Bar */}
                <div className="space-y-1">
                  <div className="num-tabular flex items-center justify-between text-[10px]">
                    <span className={item.liveEv >= 2.0 ? 'text-emerald-300 font-bold' : 'text-slate-400'}>
                      Model {(item.modelProb * 100).toFixed(1)}% · EV {item.liveEv >= 0 ? '+' : ''}
                      {item.liveEv}%
                    </span>
                    <span className={item.liveKelly > 0 ? 'text-teal-300 font-extrabold' : 'text-slate-400'}>
                      {item.blockedByTeam
                        ? '0% (Auto-Guarded)'
                        : item.liveKelly > 0
                        ? `Kelly ${item.liveKelly}% (${item.stakeUnits}u)`
                        : `0% · Gap +${item.gap.toFixed(2)}`}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-900">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        item.isGreenLight
                          ? 'bg-emerald-400'
                          : item.blockedByTeam
                          ? 'bg-rose-500/70'
                          : 'bg-sky-400/80'
                      }`}
                      style={{ width: `${item.progressPct}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800/80 text-[10px]">
                  <span className="text-slate-400 font-semibold truncate">
                    {item.footballComPath || 'Auto-Synced 30s Live Feed'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onInspect(m)}
                    className="font-bold text-emerald-300 hover:text-emerald-200 shrink-0 cursor-pointer"
                  >
                    21E →
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
