import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, BellRing, Calculator, CheckCircle2, Crosshair, Volume2, VolumeX } from 'lucide-react';
import {
  buildUnifiedSniperTips,
  SNIPER_CAT_BADGE_STYLE as CAT_BADGE_STYLE,
  SNIPER_CATEGORIES as CATEGORIES,
} from '../engine/sniper.js';
import {
  classifyEvBand,
  computeCustomDixonColes,
  computeExpectedValue,
  computeQuarterKellyStake,
} from '../engine/quant.js';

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
  bankroll: controlledBankroll,
  onBankrollChange,
  evMode = 'STANDARD',
  onEvModeChange,
  liveOddOverrides: controlledOverrides,
  onLiveOddChange,
  onInspect,
  onNotifyToast,
}) {
  const [scope, setScope] = useState('ALL');
  const [category, setCategory] = useState('ALL');
  const [localBankroll, setLocalBankroll] = useState('1000');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [showDcCalc, setShowDcCalc] = useState(false);
  const [calcLambdaH, setCalcLambdaH] = useState('1.65');
  const [calcLambdaA, setCalcLambdaA] = useState('1.05');
  const [calcMarket, setCalcMarket] = useState('dc1X');
  const [calcBookieOdd, setCalcBookieOdd] = useState('1.32');
  const [notifPermission, setNotifPermission] = useState(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );
  const [localOverrides, setLocalOverrides] = useState({});
  const alertedIdsRef = useRef(new Set());
  const initializedRef = useRef(false);

  const bankroll = controlledBankroll !== undefined ? controlledBankroll : localBankroll;
  const setBankrollValue = onBankrollChange || setLocalBankroll;
  const liveOddOverrides = controlledOverrides !== undefined ? controlledOverrides : localOverrides;
  const setLiveOddValue = (key, val) => {
    if (onLiveOddChange) onLiveOddChange(key, val);
    else setLocalOverrides((prev) => ({ ...prev, [key]: val }));
  };

  const bankrollNum = Math.max(10, Number(bankroll) || 1000);

  const customDc = useMemo(() => {
    const dc = computeCustomDixonColes(parseFloat(calcLambdaH), parseFloat(calcLambdaA));
    const prob = dc.probs[calcMarket] || dc.probs.dc1X;
    const odd = Math.max(1.01, parseFloat(calcBookieOdd) || 1.3);
    const fairOdd = Number((1 / Math.max(0.02, prob)).toFixed(2));
    const target5PctOdd = Number(Math.max(1.16, fairOdd * 1.05).toFixed(2));
    const ev = computeExpectedValue(prob, odd);
    const band = classifyEvBand(ev);
    const rawQk = computeQuarterKellyStake(prob, odd, 1.16);
    const cappedQk = ev >= 5 ? rawQk : ev >= 3 ? Math.min(1.5, rawQk) : 0;
    const units = Number(((bankrollNum * cappedQk) / 100).toFixed(1));
    return { dc, probPct: Number((prob * 100).toFixed(1)), fairOdd, target5PctOdd, ev, band, cappedQk, units };
  }, [calcLambdaH, calcLambdaA, calcMarket, calcBookieOdd, bankrollNum]);

  // Use precomputed shared tips from App.jsx (100% synced with BetNowSection), or compute locally if standalone
  const allSniperTips = useMemo(() => {
    if (Array.isArray(precomputedTips)) return precomputedTips;
    return buildUnifiedSniperTips({
      todayMatches,
      tomorrowMatches,
      nowMs,
      liveOddOverrides,
      bankrollNum,
    });
  }, [precomputedTips, todayMatches, tomorrowMatches, nowMs, liveOddOverrides, bankrollNum]);

  const counts = useMemo(() => {
    const byCat = {
      ALL: allSniperTips.length,
      CORE: 0,
      INTERVAL: 0,
      STEPDOWN: 0,
      SECOND_HALF: 0,
      HT_FT_DRAW: 0,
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
    // Seed initial pre-match green-light keys on first load so page refresh doesn't chime,
    // while ANY live 30s SSE transition OR ANY live bookie odd input immediately chimes & alerts!
    if (!initializedRef.current && allSniperTips.length > 0) {
      allGreenLightItems.forEach((item) => {
        if (!item.hasManualOverride) {
          alertedIdsRef.current.add(`${item.key}@${item.effectiveOdd.toFixed(2)}`);
        }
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
              UNIFIED ALL-TIPS ODDS SNIPER · {greenLightItems.length} GREEN LIGHT NOW
            </span>
            <span className="rounded-full border border-sky-500/35 bg-sky-500/10 px-2.5 py-0.5 text-[11px] font-bold text-sky-300">
              EXACT QUARTER-KELLY SIZING ACROSS ALL 5 TIP ENGINES
            </span>
          </div>
          <h2 className="mt-1.5 text-base font-black text-white sm:text-lg flex items-center gap-2">
            <Crosshair className="h-5 w-5 text-emerald-400 shrink-0" />
            Live Target-Odds Sniper &amp; Green-Light Quarter-Kelly Engine
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Unified Quarter-Kelly staking across <span className="text-emerald-300 font-semibold">Core 1X/X2</span>,{' '}
            <span className="text-cyan-300 font-semibold">5m/10m Intervals</span>,{' '}
            <span className="text-teal-300 font-semibold">Goal Step-Down (O1.5/O0.5)</span>,{' '}
            <span className="text-violet-300 font-semibold">2nd-Half Highest (2H &gt; 1H)</span>, and{' '}
            <span className="text-amber-300 font-semibold">HT/FT Draw (1H or FT — X)</span>. Every tip calculates exact{' '}
            <code className="rounded bg-slate-900 px-1 py-0.5 text-emerald-300">0.25 × ((b×p) − q) / b</code> stake % and unit stake.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          <button
            type="button"
            onClick={() => setShowDcCalc((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-bold cursor-pointer ${
              showDcCalc
                ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-sky-400/60'
            }`}
          >
            <Calculator className="h-3.5 w-3.5" />
            {showDcCalc ? 'Hide Football.com EV Calc' : 'Football.com EV Calc'}
          </button>

          {/* Bankroll Calculator Input */}
          <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] text-slate-300">
            <span className="font-bold text-slate-400">Bankroll:</span>
            <input
              type="number"
              min="10"
              step="50"
              value={bankroll}
              onChange={(e) => setBankrollValue(e.target.value)}
              className="num-tabular w-16 bg-transparent font-black text-emerald-300 focus:outline-none text-right"
            />
            <span className="text-slate-500 font-bold">u</span>
          </label>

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

      {/* Expandable Football.com Dixon-Coles Quick EV & 5x5 Heatmap Calculator */}
      {showDcCalc && (
        <div className="rounded-2xl border border-sky-500/40 bg-slate-950/90 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-black text-sky-300">
                Football.com Dixon-Coles EV % &amp; +5% Target Calculator (Any Global League)
              </p>
              <p className="text-[11px] text-slate-400">
                Enter expected goals (λ_H, λ_A) &amp; Football.com decimal odd → instant Fair Odd, +5% Live Target (`Fair × 1.05`), Quarter-Kelly stake &amp; 5×5 Scoreline Heatmap.
              </p>
            </div>
            <span className="num-tabular rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-black text-emerald-300">
              Combined xG: {customDc.dc.totalXg} {customDc.dc.totalXg >= 2.6 ? '· 0–0 HT Goal Pivot Eligible ✓' : ''}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 text-[11px]">
            <label className="flex flex-col gap-1 text-slate-400">
              <span className="font-bold">Home xG (λ_H)</span>
              <input
                type="number"
                step="0.05"
                min="0.2"
                max="4.5"
                value={calcLambdaH}
                onChange={(e) => setCalcLambdaH(e.target.value)}
                className="num-tabular rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-bold text-white focus:border-sky-400 focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1 text-slate-400">
              <span className="font-bold">Away xG (λ_A)</span>
              <input
                type="number"
                step="0.05"
                min="0.2"
                max="4.5"
                value={calcLambdaA}
                onChange={(e) => setCalcLambdaA(e.target.value)}
                className="num-tabular rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-bold text-white focus:border-sky-400 focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1 text-slate-400">
              <span className="font-bold">Football.com Market</span>
              <select
                value={calcMarket}
                onChange={(e) => setCalcMarket(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-bold text-white focus:border-sky-400 focus:outline-none"
              >
                <option value="dc1X">Double Chance (1X)</option>
                <option value="dcX2">Double Chance (X2)</option>
                <option value="home">Home Win (1)</option>
                <option value="draw">Draw (X)</option>
                <option value="away">Away Win (2)</option>
                <option value="over15">Over 1.5 Goals</option>
                <option value="over25">Over 2.5 Goals</option>
                <option value="btts">BTTS (Yes)</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-slate-400">
              <span className="font-bold">Football.com Odd</span>
              <input
                type="number"
                step="0.01"
                min="1.01"
                value={calcBookieOdd}
                onChange={(e) => setCalcBookieOdd(e.target.value)}
                className="num-tabular rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-bold text-white focus:border-sky-400 focus:outline-none"
              />
            </label>
          </div>

          <div className="num-tabular grid grid-cols-2 gap-2 sm:grid-cols-4 text-xs">
            <div className="rounded-xl border border-slate-800 bg-slate-900/85 p-2.5">
              <p className="text-[10px] font-bold uppercase text-slate-400">Dixon-Coles Prob / Fair</p>
              <p className="mt-0.5 font-black text-white">
                {customDc.probPct}% · @{customDc.fairOdd.toFixed(2)}
              </p>
            </div>
            <div className="rounded-xl border border-sky-500/35 bg-sky-500/10 p-2.5">
              <p className="text-[10px] font-bold uppercase text-sky-300">+5% EV Target (1.05×)</p>
              <p className="mt-0.5 font-black text-sky-200">≥ @{customDc.target5PctOdd.toFixed(2)}</p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/85 p-2.5">
              <p className="text-[10px] font-bold uppercase text-slate-400">EV % &amp; Band</p>
              <p
                className={`mt-0.5 font-black ${
                  customDc.ev >= 5 ? 'text-emerald-300' : customDc.ev >= 3 ? 'text-sky-300' : 'text-rose-300'
                }`}
              >
                {customDc.ev >= 0 ? '+' : ''}
                {customDc.ev}% · {customDc.band.label}
              </p>
            </div>
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 p-2.5">
              <p className="text-[10px] font-bold uppercase text-emerald-300">Quarter-Kelly Stake</p>
              <p className="mt-0.5 font-black text-emerald-200">
                {customDc.cappedQk > 0
                  ? `${customDc.cappedQk}% (${customDc.units}u)`
                  : `0% · Wait 15'–25' ≥@${customDc.target5PctOdd.toFixed(2)}`}
              </p>
            </div>
          </div>

          {/* Mini 5x5 Scoreline Heatmap */}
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
                {customDc.dc.scoreGrid.map((row, h) => (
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
            GREEN LIGHT TO STAKE — {greenLightItems.length} TIP{greenLightItems.length === 1 ? '' : 'S'} CLEARED TARGET ODDS!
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

      {/* Unified Sniper Watchlist Grid */}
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
                      ? item.blockLabel || '🛑 TEAM FAIL'
                      : item.isHtPivot && !item.isHalftimeZeroZero
                      ? `⏳ 0–0 HT ≥ ${item.targetOdd.toFixed(2)}`
                      : `⏳ WAIT ≥ ${item.targetOdd.toFixed(2)}`}
                  </span>
                </div>

                <div>
                  <h3 className="text-xs font-black text-white truncate">{m.match}</h3>
                  <p className="num-tabular text-[11px] text-slate-400">
                    <strong className="text-emerald-300">{item.marketLabel}</strong> · Now:{' '}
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
                    <span className={item.liveEv >= 1.5 ? 'text-emerald-300 font-bold' : 'text-slate-400'}>
                      Model {(item.modelProb * 100).toFixed(1)}% · EV {item.liveEv >= 0 ? '+' : ''}
                      {item.liveEv}%
                    </span>
                    <span className={item.liveKelly > 0 ? 'text-teal-300 font-extrabold' : 'text-slate-400'}>
                      {item.blockedByTeam
                        ? '0% (Team Risk)'
                        : item.liveKelly > 0
                        ? `Kelly ${item.liveKelly}% (${item.stakeUnits}u)`
                        : `0% · Needs +${item.gap.toFixed(2)}`}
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

                {/* Instant Football.com Live Odd Checker */}
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800/80">
                  <label className="flex items-center gap-1.5 text-[10px] text-slate-400">
                    <span>Football.com Odd:</span>
                    <input
                      type="number"
                      step="0.01"
                      min="1.01"
                      placeholder={item.effectiveOdd.toFixed(2)}
                      value={liveOddOverrides[item.key] ?? ''}
                      onChange={(e) => setLiveOddValue(item.key, e.target.value)}
                      className="num-tabular w-16 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] font-bold text-white focus:border-emerald-400 focus:outline-none"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => onInspect(m)}
                    className="text-[10px] font-bold text-emerald-300 hover:text-emerald-200 cursor-pointer"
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
