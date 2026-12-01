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

export function GreenLightSniperPanel({
  todayMatches,
  tomorrowMatches,
  nowMs,
  onInspect,
  onNotifyToast,
}) {
  const [scope, setScope] = useState('ALL');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [notifPermission, setNotifPermission] = useState(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );
  // Live Betwinner/Football.com odd overrides entered by user during in-play monitoring
  const [liveOddOverrides, setLiveOddOverrides] = useState({});
  const alertedIdsRef = useRef(new Set());

  const activeTodayCount = useMemo(
    () =>
      todayMatches.filter(
        (m) =>
          getMatchPhase(m, nowMs).phase !== 'FINISHED' &&
          m.tipSupport &&
          m.tipSupport.teamFails.length === 0
      ).length,
    [todayMatches, nowMs]
  );

  const tomorrowCount = useMemo(
    () =>
      tomorrowMatches.filter((m) => m.tipSupport && m.tipSupport.teamFails.length === 0).length,
    [tomorrowMatches]
  );

  // Automatically arm every active match where Team Fails === 0 (team supported on football merit)
  const watchedMatches = useMemo(() => {
    const activeToday = todayMatches.filter((m) => getMatchPhase(m, nowMs).phase !== 'FINISHED');
    const pool =
      scope === 'TODAY'
        ? activeToday
        : scope === 'TOMORROW'
        ? tomorrowMatches
        : [...activeToday, ...tomorrowMatches];

    return pool
      .filter((m) => m.tipSupport && m.tipSupport.teamFails.length === 0)
      .map((m) => {
        const overrideVal = parseFloat(liveOddOverrides[m.id]);
        const effectiveOdd =
          Number.isFinite(overrideVal) && overrideVal > 1.005 ? overrideVal : Number(m.pickOdd);
        const targetOdd = Number(m.tipSupport.targetGreenLightOdd || 1.18);
        const liveEv = computeExpectedValue(m.modelProb, effectiveOdd);
        const liveKelly = computeQuarterKellyStake(m.modelProb, effectiveOdd, 1.16);
        const isGreenLight = effectiveOdd >= targetOdd && liveEv >= 1.5 && liveKelly > 0;
        const gap = Number(Math.max(0, targetOdd - effectiveOdd).toFixed(2));
        const progressPct = Math.min(
          100,
          Math.max(12, Math.round(((effectiveOdd - 1) / Math.max(0.05, targetOdd - 1)) * 100))
        );
        const isToday = activeToday.some((x) => x.id === m.id);

        return {
          match: m,
          isToday,
          effectiveOdd,
          targetOdd,
          liveEv,
          liveKelly,
          isGreenLight,
          gap,
          progressPct,
          hasManualOverride: Number.isFinite(overrideVal) && overrideVal > 1.005,
        };
      })
      .sort(
        (a, b) =>
          Number(b.isGreenLight) - Number(a.isGreenLight) ||
          Number(b.isToday) - Number(a.isToday) ||
          a.gap - b.gap
      );
  }, [todayMatches, tomorrowMatches, nowMs, scope, liveOddOverrides]);

  const greenLightItems = useMemo(
    () => watchedMatches.filter((w) => w.isGreenLight),
    [watchedMatches]
  );

  // Fire chime + desktop notification + toast the instant any watched match newly crosses Green Light
  useEffect(() => {
    for (const item of greenLightItems) {
      const alertKey = `${item.match.id}@${item.effectiveOdd.toFixed(2)}`;
      if (alertedIdsRef.current.has(alertKey)) continue;
      alertedIdsRef.current.add(alertKey);

      // Only trigger loud chime/desktop alert on transitions after initial render or manual live-odd entry
      if (item.hasManualOverride || alertedIdsRef.current.size > 1) {
        if (soundEnabled) playGreenLightChime();
        if (onNotifyToast) {
          onNotifyToast(
            `GREEN LIGHT TO STAKE: ${item.match.match} (${item.match.pick} @ ${item.effectiveOdd.toFixed(2)} · EV +${item.liveEv}% · Kelly ${item.liveKelly}%)`
          );
        }
        if (
          typeof window !== 'undefined' &&
          'Notification' in window &&
          Notification.permission === 'granted'
        ) {
          try {
            new Notification(`GREEN LIGHT: ${item.match.match}`, {
              body: `Back ${item.match.pick} @ ${item.effectiveOdd.toFixed(2)} | EV +${item.liveEv}% | Quarter-Kelly ${item.liveKelly}%`,
            });
          } catch {
            // ignore notification errors
          }
        }
      }
    }
  }, [greenLightItems, soundEnabled, onNotifyToast]);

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
              AUTOMATED ODDS SNIPER · {greenLightItems.length} GREEN LIGHT NOW
            </span>
            <span className="rounded-full border border-sky-500/35 bg-sky-500/10 px-2.5 py-0.5 text-[11px] font-bold text-sky-300">
              AUTO-CHECKS EVERY 30s + INSTANT BETWINNER/FOOTBALL.COM CHECKER
            </span>
          </div>
          <h2 className="mt-1.5 text-base font-black text-white sm:text-lg flex items-center gap-2">
            <Crosshair className="h-5 w-5 text-emerald-400 shrink-0" />
            Live Target-Odds Sniper &amp; Green-Light Stake Trigger
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Watches every <span className="text-emerald-300 font-semibold">Team-Supported</span> match (`0` Team Fails) automatically every 30s. The moment live odds reach your{' '}
            <span className="text-white font-semibold">Target Green-Light Odd</span> (or you enter a live Betwinner/Football.com price below), it chimes and flashes{' '}
            <span className="text-emerald-300 font-bold">GREEN LIGHT TO STAKE</span> with exact Quarter-Kelly sizing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          <div className="inline-flex rounded-xl border border-slate-700 bg-slate-900 p-0.5 text-[11px]">
            {['ALL', 'TODAY', 'TOMORROW'].map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setScope(k)}
                className={`rounded-lg px-2.5 py-1 font-bold transition cursor-pointer ${
                  scope === k ? 'bg-emerald-400 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                {k === 'ALL'
                  ? `All Armed (${activeTodayCount + tomorrowCount})`
                  : k === 'TODAY'
                  ? `Today (${activeTodayCount})`
                  : `Tomorrow (${tomorrowCount})`}
              </button>
            ))}
          </div>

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
              {notifPermission === 'granted' ? 'Desktop Alerts ON' : 'Enable Desktop Alerts'}
            </button>
          )}
        </div>
      </div>

      {/* Active Green-Light Alert Banner */}
      {greenLightItems.length > 0 && (
        <div className="rounded-2xl border border-emerald-400/60 bg-gradient-to-r from-emerald-500/20 via-teal-500/15 to-emerald-500/10 p-4 space-y-2 shadow-lg shadow-emerald-950/50">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-emerald-300">
            <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0" />
            GREEN LIGHT TO STAKE — {greenLightItems.length} MATCH{greenLightItems.length === 1 ? '' : 'ES'} CLEARED TARGET ODDS!
          </div>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {greenLightItems.map((item) => (
              <div
                key={item.match.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-400/40 bg-slate-950/85 px-3.5 py-2.5 text-xs"
              >
                <div>
                  <p className="font-black text-white">{item.match.match}</p>
                  <p className="num-tabular text-[11px] text-emerald-300 font-bold">
                    STAKE NOW: {item.match.pick} @ {item.effectiveOdd.toFixed(2)} (Target ≥ {item.targetOdd.toFixed(2)})
                  </p>
                </div>
                <div className="num-tabular flex items-center gap-1.5">
                  <span className="rounded-lg bg-emerald-500/20 border border-emerald-400/40 px-2 py-1 text-[11px] font-black text-emerald-300">
                    EV +{item.liveEv}%
                  </span>
                  <span className="rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-black text-slate-950">
                    Kelly {item.liveKelly}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sniper Watchlist Cards */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
        {watchedMatches.length === 0 ? (
          <div className="col-span-full rounded-xl border border-slate-800 bg-slate-950/75 p-4 text-center text-xs text-slate-400">
            No team-supported fixtures currently armed in this view.
          </div>
        ) : (
          watchedMatches.map((item) => {
            const m = item.match;
            return (
              <div
                key={m.id}
                className={`rounded-2xl border p-3.5 space-y-2.5 transition ${
                  item.isGreenLight
                    ? 'border-emerald-400/60 bg-emerald-500/10'
                    : 'border-slate-800 bg-slate-950/85'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md bg-slate-900 border border-slate-700 px-2 py-0.5 text-[10px] font-bold text-slate-300">
                    {item.isToday ? 'TODAY' : 'TOMORROW'} · {m.time}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                      item.isGreenLight
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-amber-500/15 border border-amber-500/35 text-amber-300'
                    }`}
                  >
                    {item.isGreenLight ? '🟢 GREEN LIGHT' : `⏳ WAIT ≥ ${item.targetOdd.toFixed(2)}`}
                  </span>
                </div>

                <div>
                  <h3 className="text-xs font-black text-white truncate">{m.match}</h3>
                  <p className="num-tabular text-[11px] text-slate-400">
                    Pick: <strong className="text-emerald-300">{m.pick}</strong> · Current:{' '}
                    <strong className="text-white">@{item.effectiveOdd.toFixed(2)}</strong> · Target:{' '}
                    <strong className="text-sky-300">≥@{item.targetOdd.toFixed(2)}</strong>
                  </p>
                </div>

                {/* Progress to Green Light Bar */}
                <div className="space-y-1">
                  <div className="num-tabular flex items-center justify-between text-[10px]">
                    <span className={item.liveEv >= 1.5 ? 'text-emerald-300 font-bold' : 'text-slate-400'}>
                      Live EV: {item.liveEv >= 0 ? '+' : ''}
                      {item.liveEv}%
                    </span>
                    <span className="text-slate-400">
                      {item.isGreenLight ? `Stake: Kelly ${item.liveKelly}%` : `Needs +${item.gap.toFixed(2)} drift`}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-900">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        item.isGreenLight ? 'bg-emerald-400' : 'bg-sky-400/80'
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
                      value={liveOddOverrides[m.id] ?? ''}
                      onChange={(e) =>
                        setLiveOddOverrides((prev) => ({
                          ...prev,
                          [m.id]: e.target.value,
                        }))
                      }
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
