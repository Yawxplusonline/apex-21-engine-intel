import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellRing,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Lock,
  Radio,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { evaluateSmartCashSignals, getMatchPhase } from '../engine/analyzer.js';
import { computeExpectedValue, computeQuarterKellyStake } from '../engine/quant.js';

function playSmartCashAlertChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.09);
      gain.gain.setValueAtTime(0.001, now + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.16, now + i * 0.09 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.26);
    });
  } catch {
    // ignore browser autoplay restriction
  }
}

export function SmartCashSection({
  todayMatches = [],
  tomorrowMatches = [],
  nowMs = Date.now(),
  bankrollNum = 1000,
  liveOddOverrides = {},
  onLiveOddChange,
  onInspect,
  onNotifyToast,
}) {
  const [viewMode, setViewMode] = useState('CONFIRMED'); // 'CONFIRMED' (4/4 only) | 'TRACKER' (all Football.com system games)
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [copied, setCopied] = useState(false);
  const [notifPermission, setNotifPermission] = useState(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );
  // Live Football.com drop/lock overrides per matchId: { [id]: { liveOdd, mins, locked } }
  const [fcDrops, setFcDrops] = useState({});
  const alertedKeysRef = useRef(new Set());

  function updateFcDrop(matchId, patch) {
    setFcDrops((prev) => ({
      ...prev,
      [matchId]: { ...(prev[matchId] || { liveOdd: '', mins: '10', locked: false }), ...patch },
    }));
    if (patch.liveOdd !== undefined && onLiveOddChange) {
      onLiveOddChange(`core::${matchId}`, patch.liveOdd);
    }
  }

  // Evaluate EVERY active system game continuously (Today active + Tomorrow)
  const trackedGames = useMemo(() => {
    const activeToday = todayMatches
      .filter((m) => getMatchPhase(m, nowMs).phase !== 'FINISHED')
      .map((m) => ({ m, isToday: true }));
    const activeTomorrow = tomorrowMatches.map((m) => ({ m, isToday: false }));

    return [...activeToday, ...activeTomorrow]
      .map(({ m, isToday }) => {
        const koMs = m.kickoffUtc ? Date.parse(m.kickoffUtc) : NaN;
        const minsToKo = !Number.isNaN(koMs) ? Math.round((koMs - nowMs) / 60000) : null;

        const manual = fcDrops[m.id] || {};
        const sharedOverride = liveOddOverrides[`core::${m.id}`];
        const rawOddStr = manual.liveOdd !== undefined && manual.liveOdd !== '' ? manual.liveOdd : sharedOverride ?? '';
        const parsedOdd = parseFloat(rawOddStr);
        const hasManualOdd = Number.isFinite(parsedOdd) && parsedOdd > 1.005;

        const st = m.steamTelemetry || null;
        const effLiveOdd = hasManualOdd ? parsedOdd : Number(m.pickOdd);
        const effOpenOdd = Number(m.openPickOdd || m.pickOdd);
        const effDropMins = hasManualOdd
          ? Math.max(1, parseInt(manual.mins, 10) || 10)
          : st?.velocityWindowMin ?? 120;
        const effLocked = Boolean(manual.locked) || Boolean(st?.marketLockedDetected);

        const sc = evaluateSmartCashSignals({
          openOdd: effOpenOdd,
          liveOdd: effLiveOdd,
          dropMinutes: effDropMins,
          velocity20mDropPct: hasManualOdd ? null : st?.velocity20mDropPct ?? null,
          matchName: m.match,
          leagueId: m.league,
          minsToKo,
          isDoubleChance: m.pick === '1X' || m.pick === 'X2',
          marketLocked: effLocked,
        });

        const modelProb = m.modelProb || 0.7;
        const liveEv = computeExpectedValue(modelProb, effLiveOdd);
        const blockedByTeam = (m.tipSupport?.teamFails?.length ?? 0) > 0;
        const rawKelly =
          sc.isCrashedBottom || blockedByTeam
            ? 0
            : computeQuarterKellyStake(modelProb, effLiveOdd, 1.16);
        // Smart Cash 4/4 confirmed games above the 1.16 safety floor (and safely above Bottom Cap)
        // receive exact Quarter-Kelly sizing (minimum disciplined 1.0% tactical syndicate stake when 4/4 confirmed)
        const smartKelly =
          sc.isCrashedBottom || blockedByTeam || effLiveOdd < 1.16
            ? 0
            : rawKelly > 0
            ? rawKelly
            : sc.allFourMatched
            ? 1.0
            : 0;
        const stakeUnits = Number(((bankrollNum * smartKelly) / 100).toFixed(1));

        return {
          match: m,
          isToday,
          minsToKo,
          effOpenOdd,
          effLiveOdd,
          effDropMins,
          effLocked,
          hasManualOdd,
          rawOddStr,
          manualMins: manual.mins ?? '10',
          manualLocked: Boolean(manual.locked),
          sc,
          liveEv,
          smartKelly,
          stakeUnits,
          blockedByTeam,
          footballComPath:
            m.pick === 'Over 1.5 Goals'
              ? 'Football.com → Goals → Over 1.5'
              : `Football.com → Main → Double Chance (${m.pick})`,
        };
      })
      .sort(
        (a, b) =>
          Number(b.sc.allFourMatched) - Number(a.sc.allFourMatched) ||
          b.sc.signalsHit - a.sc.signalsHit ||
          Number(b.isToday) - Number(a.isToday) ||
          b.sc.effDropPct - a.sc.effDropPct
      );
  }, [todayMatches, tomorrowMatches, nowMs, fcDrops, liveOddOverrides, bankrollNum]);

  const confirmedGames = useMemo(
    () => trackedGames.filter((g) => g.sc.allFourMatched),
    [trackedGames]
  );
  const nearReadyCount = useMemo(
    () => trackedGames.filter((g) => !g.sc.allFourMatched && g.sc.signalsHit >= 2).length,
    [trackedGames]
  );

  // Automatic Real-Time Alert Engine: fires Chime + Desktop Notification + Toast the instant ANY game hits 4/4 Smart Cash!
  useEffect(() => {
    for (const item of confirmedGames) {
      const alertKey = `smartcash::${item.match.id}@${item.effLiveOdd.toFixed(2)}`;
      if (alertedKeysRef.current.has(alertKey)) continue;
      alertedKeysRef.current.add(alertKey);

      if (soundEnabled) playSmartCashAlertChime();
      onNotifyToast?.(
        `⚡ SMART CASH 4/4 ALERT: ${item.match.match} (${item.match.pick} @ ${item.effLiveOdd.toFixed(2)} · −${item.sc.effDropPct}% in ${item.effDropMins}m · Stake ${item.smartKelly}% / ${item.stakeUnits}u)`
      );

      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        try {
          new Notification(`⚡ SMART CASH 4/4: ${item.match.match}`, {
            body: `ALL 4 SIGNALS CONFIRMED on Football.com! ${item.match.pick} @ ${item.effLiveOdd.toFixed(2)} (−${item.sc.effDropPct}% in ${item.effDropMins}m · Lock Drop) | Stake: ${item.smartKelly}% (${item.stakeUnits}u)`,
          });
        } catch {
          // ignore desktop notification errors
        }
      }
    }
  }, [confirmedGames, soundEnabled, onNotifyToast]);

  async function requestDesktopAlerts() {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const perm = await Notification.requestPermission();
      setNotifPermission(perm);
      if (perm === 'granted') {
        playSmartCashAlertChime();
        onNotifyToast?.('⚡ Smart Cash Desktop Notifications ENABLED! You will be alerted the instant all 4 signals hit.');
      }
    } catch {
      // ignore
    }
  }

  async function handleCopySmartCashSlip() {
    if (confirmedGames.length === 0) return;
    const lines = [
      `APEX 21-ENGINE INTEL — FOOTBALL.COM SMART CASH 4/4 SLIP (${confirmedGames.length} CONFIRMED)`,
      ...confirmedGames.map(
        (g, i) =>
          `${i + 1}. [${g.isToday ? 'TODAY' : 'TMRW'} ${g.match.time}] ${g.match.match} — ${g.match.pick} @ ${g.effLiveOdd.toFixed(2)} (−${g.sc.effDropPct}% in ${g.effDropMins}m · Market Lock) | Stake ${g.smartKelly}% (${g.stakeUnits}u) | ${g.footballComPath}`
      ),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      onNotifyToast?.(`Copied ${confirmedGames.length} Smart Cash 4/4 game(s) to clipboard!`);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // ignore clipboard restriction
    }
  }

  const displayList = viewMode === 'CONFIRMED' ? confirmedGames : trackedGames;

  return (
    <section
      id="smart-cash-section"
      className="glass-panel rounded-2xl border-2 border-amber-400/55 bg-gradient-to-br from-amber-950/30 via-slate-950/90 to-emerald-950/20 p-5 sm:p-6 space-y-4 shadow-xl shadow-amber-950/30"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between border-b border-amber-500/25 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-3 py-0.5 text-[11px] font-black uppercase tracking-wider text-slate-950 shadow-sm shadow-amber-400/40">
              <Zap className="h-3.5 w-3.5" />
              SMART CASH · {confirmedGames.length} CONFIRMED (4/4 SIGNALS)
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
              <Radio className="h-3 w-3 animate-pulse" />
              TRACKING ALL {trackedGames.length} FOOTBALL.COM SYSTEM GAMES (30s)
            </span>
            <span className="rounded-full border border-sky-500/35 bg-sky-500/10 px-2.5 py-0.5 text-[11px] font-bold text-sky-300">
              {nearReadyCount} ARMED AT 2–3/4 SIGNALS
            </span>
          </div>
          <h2 className="mt-2 text-lg font-black text-white sm:text-xl flex items-center gap-2">
            <Lock className="h-5 w-5 text-amber-400 shrink-0" />
            Smart Cash — Real-Time Football.com Syndicate Steam &amp; Alert Hub
          </h2>
          <p className="mt-0.5 text-xs text-slate-300">
            Continuously monitors every game in the system for <strong className="text-white">all 4 Smart Money clues simultaneously</strong>. The moment a game fires all 4 (without breaching the bottom cap), it chimes, sends a <span className="text-amber-300 font-semibold">Desktop + Toast Alert</span>, and lands here ready to stake on <span className="text-emerald-300 font-semibold">Football.com</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          <button
            type="button"
            onClick={() => {
              setSoundEnabled((v) => !v);
              if (!soundEnabled) playSmartCashAlertChime();
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-bold cursor-pointer ${
              soundEnabled
                ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                : 'border-slate-700 bg-slate-900 text-slate-400'
            }`}
          >
            {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            {soundEnabled ? 'Alert Chime ON' : 'Muted'}
          </button>

          {notifPermission !== 'unsupported' && (
            <button
              type="button"
              onClick={requestDesktopAlerts}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-bold cursor-pointer ${
                notifPermission === 'granted'
                  ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
                  : 'border-amber-400/45 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
              }`}
            >
              {notifPermission === 'granted' ? (
                <BellRing className="h-3.5 w-3.5" />
              ) : (
                <Bell className="h-3.5 w-3.5" />
              )}
              {notifPermission === 'granted' ? 'Push Alerts ON' : 'Enable Push Alerts'}
            </button>
          )}

          {confirmedGames.length > 0 && (
            <button
              type="button"
              onClick={handleCopySmartCashSlip}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-3 py-1.5 text-[11px] font-black text-emerald-200 hover:bg-emerald-500/30 cursor-pointer"
            >
              {copied ? <ClipboardCheck className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy Slip'}
            </button>
          )}
        </div>
      </div>

      {/* 4 Mandatory Smart Cash Qualification Signals */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4 text-[10.5px]">
        <div className="rounded-xl border border-amber-500/30 bg-slate-950/85 p-2.5">
          <p className="font-black text-amber-300">1 · Speed (5–20m Plunge)</p>
          <p className="mt-0.5 text-slate-300">
            <strong className="text-white">Smart:</strong> Violent 5–20m drop (≥3% inside ≤20m) across books — not 24–48h drift.
          </p>
        </div>
        <div className="rounded-xl border border-emerald-500/30 bg-slate-950/85 p-2.5">
          <p className="font-black text-emerald-300">2 · League Liquidity Profile</p>
          <p className="mt-0.5 text-slate-300">
            <strong className="text-white">Smart:</strong> Mid/lower-tier &amp; system leagues where casual fan hype is minimal.
          </p>
        </div>
        <div className="rounded-xl border border-sky-500/30 bg-slate-950/85 p-2.5">
          <p className="font-black text-sky-300">3 · Pre-KO Timing Window</p>
          <p className="mt-0.5 text-slate-300">
            <strong className="text-white">Smart:</strong> Early morning sharp limits (≥5h) or <strong className="text-white">T-60–90m</strong> team-sheet leak window.
          </p>
        </div>
        <div className="rounded-xl border border-violet-500/30 bg-slate-950/85 p-2.5">
          <p className="font-black text-violet-300">4 · Lock Reaction &amp; Bottom Cap</p>
          <p className="mt-0.5 text-slate-300">
            <strong className="text-white">Smart:</strong> Market suspends/locks then drops — blocked if crashed ≥20% ML / ≥12% DC!
          </p>
        </div>
      </div>

      {/* View Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl border border-amber-500/35 bg-slate-950/90 p-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => setViewMode('CONFIRMED')}
            className={`rounded-lg px-3 py-1 font-extrabold transition cursor-pointer ${
              viewMode === 'CONFIRMED'
                ? 'bg-amber-400 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            ⚡ 4/4 Smart Cash Confirmed ({confirmedGames.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode('TRACKER')}
            className={`rounded-lg px-3 py-1 font-extrabold transition cursor-pointer ${
              viewMode === 'TRACKER'
                ? 'bg-emerald-400 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            👁 Track All Football.com System Games ({trackedGames.length})
          </button>
        </div>
        <span className="text-[11px] text-slate-400">
          Spotted a Football.com market lock &amp; drop? Switch to <strong className="text-emerald-300">Track All</strong> to log the live drop &amp; fire instant 4/4 verification.
        </span>
      </div>

      {/* Active 4/4 Smart Cash Alert Banner */}
      {confirmedGames.length > 0 && (
        <div className="rounded-2xl border border-amber-400/70 bg-gradient-to-r from-amber-500/20 via-emerald-500/15 to-amber-500/10 p-4 space-y-2.5 shadow-lg shadow-amber-950/50">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-amber-300">
            <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0" />
            ⚡ SMART CASH ALERT — {confirmedGames.length} GAME{confirmedGames.length === 1 ? '' : 'S'} MATCHED ALL 4 SYNDICATE SIGNALS!
          </div>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {confirmedGames.map((g) => (
              <div
                key={`banner-${g.match.id}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/45 bg-slate-950/90 px-3.5 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-black text-white truncate">{g.match.match}</p>
                  <p className="num-tabular text-[11px] font-bold text-amber-300">
                    STAKE ON FOOTBALL.COM: {g.match.pick} @ {g.effLiveOdd.toFixed(2)} (−{g.sc.effDropPct}% in {g.effDropMins}m · 🔒 Lock)
                  </p>
                </div>
                <span className="num-tabular rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-black text-slate-950 shrink-0">
                  Stake {g.smartKelly}% ({g.stakeUnits}u)
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Cards Grid */}
      {displayList.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-950/85 p-5 text-center space-y-2">
          <p className="text-sm font-black text-amber-300">
            0 Games Currently Firing All 4 Smart Cash Signals — Live 30s Radar Armed Across {trackedGames.length} Football.com System Games!
          </p>
          <p className="text-xs text-slate-400">
            Currently <strong className="text-white">{nearReadyCount}</strong> system games already meet <strong className="text-emerald-300">2/4 signals</strong> (Mid/Lower System League + Early Limits / T-60–90m Leak Window) and are being watched every 30 seconds for a violent 5–20m plunge &amp; market lock.{' '}
            <button
              type="button"
              onClick={() => setViewMode('TRACKER')}
              className="font-bold text-amber-300 underline hover:text-amber-200 cursor-pointer"
            >
              Open Live Football.com Tracker ({trackedGames.length} Games) →
            </button>
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
          {displayList.map((g) => {
            const m = g.match;
            const sc = g.sc;
            return (
              <div
                key={m.id}
                className={`rounded-2xl border p-4 space-y-3 flex flex-col justify-between transition ${
                  sc.allFourMatched
                    ? 'border-amber-400/70 bg-amber-500/10 shadow-lg shadow-amber-950/40'
                    : sc.isCrashedBottom
                    ? 'border-rose-500/45 bg-rose-500/5'
                    : 'border-slate-800 bg-slate-950/90'
                }`}
              >
                <div className="space-y-2">
                  {/* Top Row */}
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="rounded-md bg-slate-900 border border-slate-700 px-1.5 py-0.5 text-[10px] font-bold text-slate-300">
                      {g.isToday ? 'TODAY' : 'TMRW'} · {m.time}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                        sc.allFourMatched
                          ? 'bg-amber-400 text-slate-950'
                          : sc.isCrashedBottom
                          ? 'bg-rose-500/20 border border-rose-500/50 text-rose-200'
                          : 'bg-slate-800 border border-slate-700 text-slate-300'
                      }`}
                    >
                      {sc.allFourMatched
                        ? '⚡ 4/4 SMART CASH'
                        : sc.isCrashedBottom
                        ? `🛑 BOTTOM CAP (−${sc.totalDropPct}%)`
                        : `${sc.signalsHit}/4 SIGNALS`}
                    </span>
                  </div>

                  {/* Match Title & Market */}
                  <div>
                    <h3 className="text-sm font-black text-white leading-snug">{m.match}</h3>
                    <p className="num-tabular text-[11px] text-slate-400 mt-0.5">
                      {m.leagueLabel} ·{' '}
                      <strong className="text-emerald-300">
                        {m.pick} @ {g.effLiveOdd.toFixed(2)}
                      </strong>{' '}
                      <span className="text-slate-500">(Open @{g.effOpenOdd.toFixed(2)})</span>
                    </p>
                  </div>

                  {/* 4 Signal Live Checklist Pills */}
                  <div className="grid grid-cols-2 gap-1.5 text-[10px] font-bold">
                    <span
                      className={`rounded-lg border px-2 py-1 ${
                        sc.sig1Speed
                          ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-200'
                          : 'border-slate-800 bg-slate-900/80 text-slate-400'
                      }`}
                    >
                      1·Speed: {sc.sig1Speed ? `−${sc.effDropPct}%/${g.effDropMins}m ✓` : `−${sc.effDropPct}%`}
                    </span>
                    <span
                      className={`rounded-lg border px-2 py-1 ${
                        sc.sig2League
                          ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-200'
                          : 'border-amber-500/35 bg-amber-500/10 text-amber-300'
                      }`}
                    >
                      2·League: {sc.sig2League ? 'System/Low ✓' : 'Public Giant'}
                    </span>
                    <span
                      className={`rounded-lg border px-2 py-1 truncate ${
                        sc.sig3Timing
                          ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-200'
                          : 'border-slate-800 bg-slate-900/80 text-slate-400'
                      }`}
                    >
                      3·{sc.timingLabel}
                    </span>
                    <span
                      className={`rounded-lg border px-2 py-1 ${
                        sc.sig4LockAndCap
                          ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-200'
                          : sc.isCrashedBottom
                          ? 'border-rose-500/45 bg-rose-500/15 text-rose-200'
                          : 'border-slate-800 bg-slate-900/80 text-slate-400'
                      }`}
                    >
                      4·Lock: {sc.sig4LockAndCap ? 'Locked+Drop ✓' : sc.isCrashedBottom ? 'Crashed ✕' : 'Watching'}
                    </span>
                  </div>
                </div>

                {/* Stake Box + Live Football.com Drop/Lock Logger */}
                <div className="space-y-2.5">
                  {sc.allFourMatched ? (
                    <div className="num-tabular rounded-xl border border-amber-400/50 bg-amber-500/15 p-2.5 space-y-1">
                      <div className="flex items-center justify-between text-xs font-black">
                        <span className="text-amber-200">STAKE NOW ({m.pick})</span>
                        <span className="rounded bg-amber-400 px-2 py-0.5 text-slate-950">
                          {g.smartKelly}% ({g.stakeUnits}u)
                        </span>
                      </div>
                      <p className="text-[10px] font-semibold text-sky-300">{g.footballComPath}</p>
                    </div>
                  ) : sc.isCrashedBottom ? (
                    <div className="rounded-xl border border-rose-500/45 bg-rose-500/10 p-2 text-[10.5px] font-bold text-rose-200 flex items-center gap-1.5">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      Bottom Cap Triggered (−{sc.totalDropPct}% ≥ {sc.bottomCapPct}%) — 0% Stake! Do NOT chase.
                    </div>
                  ) : null}

                  {/* Live Football.com Drop & Market-Lock Confirmation Controls */}
                  <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-2 space-y-1.5 text-[10px]">
                    <div className="flex items-center justify-between text-slate-400 font-bold">
                      <span>Football.com Live Plunge / Lock Check</span>
                      <button
                        type="button"
                        onClick={() => onInspect(m)}
                        className="text-amber-300 hover:text-amber-200 cursor-pointer"
                      >
                        21E →
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      <label className="flex flex-col gap-0.5 text-slate-400">
                        <span>Live Odd</span>
                        <input
                          type="number"
                          step="0.01"
                          min="1.01"
                          placeholder={g.effLiveOdd.toFixed(2)}
                          value={g.rawOddStr}
                          onChange={(e) => updateFcDrop(m.id, { liveOdd: e.target.value })}
                          className="num-tabular rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-[11px] font-bold text-white focus:border-amber-400 focus:outline-none"
                        />
                      </label>
                      <label className="flex flex-col gap-0.5 text-slate-400">
                        <span>Drop (min)</span>
                        <input
                          type="number"
                          min="1"
                          max="1440"
                          value={g.manualMins}
                          onChange={(e) => updateFcDrop(m.id, { mins: e.target.value })}
                          className="num-tabular rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-[11px] font-bold text-white focus:border-amber-400 focus:outline-none"
                        />
                      </label>
                      <label className="flex items-center justify-center gap-1 rounded border border-slate-700 bg-slate-950 px-1.5 py-1 self-end h-[28px] font-bold text-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={g.manualLocked}
                          onChange={(e) => updateFcDrop(m.id, { locked: e.target.checked })}
                          className="accent-amber-400"
                        />
                        <span>Locked?</span>
                      </label>
                    </div>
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
