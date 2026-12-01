import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, BellRing, CheckCircle2, Crosshair, Volume2, VolumeX } from 'lucide-react';
import { getMatchPhase } from '../engine/analyzer.js';
import { computeExpectedValue, computeQuarterKellyStake } from '../engine/quant.js';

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

const CATEGORIES = [
  { id: 'ALL', label: 'All Systems' },
  { id: 'CORE', label: 'Core 1X/X2' },
  { id: 'INTERVAL', label: '5m/10m Interval' },
  { id: 'STEPDOWN', label: 'Goal Step-Down' },
  { id: 'SECOND_HALF', label: '2H > 1H' },
  { id: 'HT_FT_DRAW', label: 'HT/FT Draw' },
];

const CAT_BADGE_STYLE = {
  CORE: 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300',
  INTERVAL: 'border-cyan-500/35 bg-cyan-500/15 text-cyan-300',
  STEPDOWN: 'border-teal-500/35 bg-teal-500/15 text-teal-300',
  SECOND_HALF: 'border-violet-500/35 bg-violet-500/15 text-violet-300',
  HT_FT_DRAW: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
};

export function GreenLightSniperPanel({
  todayMatches,
  tomorrowMatches,
  nowMs,
  bankroll: controlledBankroll,
  onBankrollChange,
  liveOddOverrides: controlledOverrides,
  onLiveOddChange,
  onInspect,
  onNotifyToast,
}) {
  const [scope, setScope] = useState('ALL');
  const [category, setCategory] = useState('ALL');
  const [localBankroll, setLocalBankroll] = useState('1000');
  const [soundEnabled, setSoundEnabled] = useState(true);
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

  // Build unified Sniper items across ALL 4 tip engines in the entire system
  const allSniperTips = useMemo(() => {
    const activeToday = todayMatches.filter((m) => getMatchPhase(m, nowMs).phase !== 'FINISHED');
    const items = [];

    const ingest = (m, isToday) => {
      const teamFailsCount = m.tipSupport?.teamFails?.length ?? 0;

      // 1. Core System Tip (1X / X2 / Denmark O1.5)
      if (m.tipSupport) {
        items.push({
          key: `core::${m.id}`,
          category: 'CORE',
          categoryLabel: 'Core 1X/X2',
          match: m,
          isToday,
          marketLabel: m.pick,
          modelProb: m.modelProb || 0.7,
          baseOdd: Number(m.pickOdd),
          targetOdd: Number(m.tipSupport.targetGreenLightOdd || 1.18),
          minOddFloor: 1.16,
          teamFailsCount,
          blockedByTeam: teamFailsCount > 0,
        });
      }

      // 2. 5-Min / 10-Min Interval Tip (10-Min Draw Value Window)
      if (m.intervalQualified && m.quant?.probs?.draw_10m) {
        items.push({
          key: `interval::${m.id}`,
          category: 'INTERVAL',
          categoryLabel: '10m Interval',
          match: m,
          isToday,
          marketLabel: "10-Min Draw (00:00–09:59)",
          modelProb: m.quant.probs.draw_10m,
          baseOdd: Number(m.odd10mDraw || 1.21),
          targetOdd: Number(m.target10mOdd || 1.18),
          minOddFloor: 1.16,
          teamFailsCount: 0,
          blockedByTeam: false,
        });
      }

      // 3. Goal-Safety Step-Down Tip (O2.5 -> O1.5, O1.5 -> O0.5)
      if (m.goalStepDown?.qualified) {
        const isO15 = m.goalStepDown.tiers.includes('OVER_15');
        items.push({
          key: `stepdown::${m.id}`,
          category: 'STEPDOWN',
          categoryLabel: 'Goal Step-Down',
          match: m,
          isToday,
          marketLabel: isO15 ? 'Over 1.5 Goals (Ex-O2.5)' : 'Over 0.5 Goals (Ex-O1.5)',
          modelProb: isO15 ? m.quant.probs.over15 : m.quant.probs.over05,
          baseOdd: isO15 ? Number(m.goalStepDown.estOddOver15) : Number(m.goalStepDown.estOddOver05),
          targetOdd: isO15
            ? Number(m.goalStepDown.targetOver15Odd || 1.18)
            : Number(m.goalStepDown.targetOver05Odd || 1.18),
          minOddFloor: 1.16,
          teamFailsCount: m.goalStepDown.lowBlockVisitorRisk ? 1 : 0,
          blockedByTeam: false,
        });
      }

      // 4. 2nd-Half Highest Scoring Tip (2H > 1H — 11 Anchor Clubs) + Auto-Armed 0–0 HT Pivot
      if (m.secondHalfHighest?.qualified) {
        const sh = m.secondHalfHighest;
        items.push({
          key: `2h::${m.id}`,
          category: 'SECOND_HALF',
          categoryLabel: '2H > 1H',
          match: m,
          isToday,
          marketLabel: 'Highest Half: 2nd Half (2H > 1H)',
          modelProb: sh.prob2HHigherPct / 100,
          baseOdd: Number(sh.estOdd2HHigher || sh.fairOdd2HHigher),
          targetOdd: Number(sh.targetOdd2HHigher || 1.91),
          minOddFloor: 1.16,
          teamFailsCount: sh.gate2FirstHalfCeiling ? 0 : 1,
          blockedByTeam: false,
          sniperNote: sh.executionTip,
        });

        // Auto-armed 0-0 HT Pivot Trigger (monitors live HT 0-0 every 30s OR live Betwinner odd input)
        items.push({
          key: `2h_ht::${m.id}`,
          category: 'SECOND_HALF',
          categoryLabel: sh.isHalftimeZeroZero ? '⚡ LIVE 0-0 HT' : '0–0 HT Pivot',
          match: m,
          isToday,
          marketLabel: sh.isHalftimeZeroZero
            ? '⚡ 0–0 HT LIVE PIVOT: 2H O0.5 / 2H Highest'
            : '0–0 HT Pivot (2H O0.5 / 2H Highest)',
          modelProb: sh.prob2HOver05Pct / 100,
          baseOdd: Number(Math.max(1.12, (sh.fairOdd2HOver05 || 1.2) * 0.99).toFixed(2)),
          targetOdd: Number(sh.targetOddHtPivot || 1.25),
          minOddFloor: 1.16,
          teamFailsCount: 0,
          blockedByTeam: false,
          isHtPivot: true,
          isHalftimeZeroZero: Boolean(sh.isHalftimeZeroZero),
          sniperNote: sh.isHalftimeZeroZero
            ? `0–0 HT DETECTED! Enter live 2H O0.5 or 2H Highest @ ≥ ${Number(sh.targetOddHtPivot || 1.25).toFixed(2)} for auto Quarter-Kelly sizing.`
            : `Monitors every 30s for 0–0 Halftime · 2H O0.5 model ${sh.prob2HOver05Pct}% (Target ≥ @${Number(sh.targetOddHtPivot || 1.25).toFixed(2)}).`,
        });
      }

      // 5. HT / FT Draw Engine (1st Half Result OR Match Result — X · 4-Gate Filter)
      if (m.htFtDraw?.qualified) {
        const d = m.htFtDraw;
        items.push({
          key: `htft::${m.id}`,
          category: 'HT_FT_DRAW',
          categoryLabel: d.isAnchorClub ? 'HT/FT Anchor' : 'HT/FT Draw',
          match: m,
          isToday,
          marketLabel: '1st Half or Match Result — X',
          modelProb: d.probHtOrFtDrawPct / 100,
          baseOdd: Number(d.estOddHtOrFtDraw || d.fairOddHtOrFtDraw),
          targetOdd: Number(d.targetOddHtOrFtDraw || 1.6),
          minOddFloor: 1.16,
          teamFailsCount: d.allFourGatesPassed ? 0 : d.failedGates.length,
          blockedByTeam: !d.allFourGatesPassed,
          blockLabel: '🛑 4-GATE SKIP',
          sniperNote: d.executionTip,
        });
      }
    };

    activeToday.forEach((m) => ingest(m, true));
    tomorrowMatches.forEach((m) => ingest(m, false));

    return items.map((item) => {
      const overrideVal = parseFloat(liveOddOverrides[item.key]);
      const hasManualOverride = Number.isFinite(overrideVal) && overrideVal > 1.005;
      const effectiveOdd = hasManualOverride ? overrideVal : item.baseOdd;
      const liveEv = computeExpectedValue(item.modelProb, effectiveOdd);
      const liveKelly = item.blockedByTeam
        ? 0
        : computeQuarterKellyStake(item.modelProb, effectiveOdd, item.minOddFloor);
      const stakeUnits = Number(((bankrollNum * liveKelly) / 100).toFixed(1));
      const isGreenLight =
        !item.blockedByTeam &&
        effectiveOdd >= item.targetOdd &&
        liveEv >= 1.5 &&
        liveKelly > 0 &&
        (!item.isHtPivot || item.isHalftimeZeroZero || hasManualOverride);
      const gap = Number(Math.max(0, item.targetOdd - effectiveOdd).toFixed(2));
      const progressPct = Math.min(
        100,
        Math.max(12, Math.round(((effectiveOdd - 1) / Math.max(0.05, item.targetOdd - 1)) * 100))
      );

      return {
        ...item,
        effectiveOdd,
        liveEv,
        liveKelly,
        stakeUnits,
        isGreenLight,
        gap,
        progressPct,
        hasManualOverride,
      };
    });
  }, [todayMatches, tomorrowMatches, nowMs, liveOddOverrides, bankrollNum]);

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

                {/* Instant Betwinner / Football.com Live Odd Checker */}
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800/80">
                  <label className="flex items-center gap-1.5 text-[10px] text-slate-400">
                    <span>Live Bookie Odd:</span>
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
