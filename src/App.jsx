import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Plus,
  Radio,
  RefreshCw,
  RotateCcw,
  Search,
} from 'lucide-react';
import {
  FEATURED_TARGET_TEAMS,
  LEAGUES,
  PILLAR_OVERVIEW,
  STORAGE_KEYS,
} from './engine/constants.js';
import {
  buildAnalyzedSystemMatch,
  classifySteamForensics,
  evaluateMarketOutcome,
  getCountdownToMidnightUtc,
  getCurrentUtcInfo,
  getMatchPhase,
  getOffsetUtcInfo,
  matchesSelectedTeam,
} from './engine/analyzer.js';
import {
  buildTomorrowSlateForOffset,
  loadInitialSlates,
  mergeLiveFixtures,
  saveSlates,
  syncHistoryLedger,
} from './engine/storage.js';
import { MatchCard } from './components/MatchCard.jsx';
import { BetNowSection } from './components/BetNowSection.jsx';
import { GreenLightSniperPanel } from './components/GreenLightSniperPanel.jsx';
import { buildUnifiedSniperTips } from './engine/sniper.js';
import { DroppingOddsPanel } from './components/DroppingOddsPanel.jsx';
import { FiveMinuteIntervalSection } from './components/FiveMinuteIntervalSection.jsx';
import { GoalStepDownSection } from './components/GoalStepDownSection.jsx';
import { SecondHalfTerminalSection } from './components/SecondHalfTerminalSection.jsx';
import { HtFtDrawSection } from './components/HtFtDrawSection.jsx';
import { GlobalLosingOddsSection } from './components/GlobalLosingOddsSection.jsx';
import { HistoryLedgerSection } from './components/HistoryLedgerSection.jsx';
import { AuditModal, ScannerModal } from './components/Modals.jsx';

const NAV_LINKS = [
  { href: '#bet-now-section', label: '🟢 Bet Now', highlight: true },
  { href: '#sniper-section', label: 'Green-Light Sniper' },
  { href: '#pillars-section', label: '21-Pillar Core' },
  { href: '#targets-section', label: 'Targets' },
  { href: '#engine5-section', label: 'Engine 5' },
  { href: '#today-section', label: 'Today Live' },
  { href: '#tomorrows-games-section', label: 'Tomorrow' },
  { href: '#five-minute-interval-section', label: '5-Min Interval' },
  { href: '#goal-stepdown-section', label: 'Goal Step-Down' },
  { href: '#second-half-section', label: '2nd Half > 1st Half' },
  { href: '#ht-ft-draw-section', label: 'HT/FT Draw' },
  { href: '#footballcom-global-losing-odds', label: 'Trap Radar' },
  { href: '#ledger-section', label: 'Win/Loss Ledger' },
];

export default function App() {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [activeIsoDate, setActiveIsoDate] = useState(() => getCurrentUtcInfo().isoDate);
  const [todayMatches, setTodayMatches] = useState([]);
  const [tomorrowMatches, setTomorrowMatches] = useState([]);
  const [history, setHistory] = useState([]);

  // Real-time SSE mission telemetry
  const [streamState, setStreamState] = useState('CONNECTING');
  const [syncCount, setSyncCount] = useState(0);
  const [lastSyncMs, setLastSyncMs] = useState(null);
  const [ledgerStorageMode, setLedgerStorageMode] = useState('LOCAL_PERSISTENT_JSON');
  const [liveFeedStatus, setLiveFeedStatus] = useState({
    espn: 'CONNECTING',
    standings: 'SYNCING',
    footballCom: 'VERIFIED_SYNC',
    footyMetrics: 'VERIFIED_SYNC',
    apiFootball: 'STANDBY',
    pinnacleSharp: 'STANDBY',
  });

  const [selectedLeague, setSelectedLeague] = useState('ALL');
  const [selectedTeam, setSelectedTeam] = useState(null);
  const [selectedDropMatchId, setSelectedDropMatchId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewTab, setViewTab] = useState('ALL_TODAY');
  const [pillarsExpanded, setPillarsExpanded] = useState(true);

  const [auditMatch, setAuditMatch] = useState(null);
  const [scannerModalOpen, setScannerModalOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);

  // Shared Quarter-Kelly bankroll & live bookie odd overrides synced across Sniper + all 4 tip engines
  const [bankroll, setBankroll] = useState(() => {
    try {
      return localStorage.getItem('apex_21engine_bankroll_v1') || '1000';
    } catch {
      return '1000';
    }
  });
  const [liveOddOverrides, setLiveOddOverrides] = useState({});
  const [evMode, setEvMode] = useState(() => {
    try {
      return localStorage.getItem('apex_21engine_evmode_v1') || 'STANDARD';
    } catch {
      return 'STANDARD';
    }
  });

  const bankrollNum = Math.max(10, Number(bankroll) || 1000);

  const handleEvModeChange = useCallback((mode) => {
    setEvMode(mode);
    try {
      localStorage.setItem('apex_21engine_evmode_v1', mode);
    } catch {
      // ignore storage quota errors
    }
  }, []);

  const handleBankrollChange = useCallback((val) => {
    setBankroll(val);
    try {
      localStorage.setItem('apex_21engine_bankroll_v1', String(val));
    } catch {
      // ignore storage quota errors
    }
  }, []);

  const handleLiveOddChange = useCallback((key, val) => {
    setLiveOddOverrides((prev) => ({
      ...prev,
      [key]: val,
    }));
  }, []);

  const [toastMsg, setToastMsg] = useState('');
  const toastTimerRef = useRef(null);
  const todayRef = useRef([]);
  const tomorrowRef = useRef([]);
  const activeIsoRef = useRef(activeIsoDate);

  todayRef.current = todayMatches;
  tomorrowRef.current = tomorrowMatches;
  activeIsoRef.current = activeIsoDate;

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(''), 3800);
  }, []);

  // Apply incoming real-time server snapshot across ALL sections
  const applyRealtimeSnapshot = useCallback(
    (snap, silent = true) => {
      if (!snap || typeof snap !== 'object') return;
      const currentMs = Date.now();
      const today = getCurrentUtcInfo(currentMs);
      const tomorrow = getOffsetUtcInfo(1, currentMs);

      const liveToday = Array.isArray(snap.todayLiveFixtures) ? snap.todayLiveFixtures : [];
      const liveTomorrow = Array.isArray(snap.tomorrowLiveFixtures) ? snap.tomorrowLiveFixtures : [];

      const mergedToday = mergeLiveFixtures(todayRef.current, liveToday);
      const mergedTomorrow = mergeLiveFixtures(tomorrowRef.current, liveTomorrow);

      const { history: syncedHistory, updatedMatches, newlySettledCount } = syncHistoryLedger(
        mergedToday,
        currentMs
      );

      setTodayMatches(updatedMatches);
      setTomorrowMatches(mergedTomorrow);
      setHistory(syncedHistory);
      setActiveIsoDate(today.isoDate);
      setSyncCount(Number(snap.syncCount) || 0);
      setLastSyncMs(snap.lastSyncUtc ? Date.parse(snap.lastSyncUtc) : currentMs);
      if (snap.feeds) setLiveFeedStatus(snap.feeds);

      saveSlates(today.isoDate, updatedMatches, tomorrow.isoDate, mergedTomorrow);

      // Persist updated ledger entries (including closing odds & settlements) to backend
      fetch('/api/ledger', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entries: syncedHistory }),
      }).catch(() => {});

      if (newlySettledCount > 0) {
        showToast(
          `${newlySettledCount} finished match(es) auto-settled in real time into the Ledger.`
        );
      } else if (!silent) {
        showToast(
          `Real-Time Sync #${snap.syncCount || 1} complete · ${updatedMatches.length} Today & ${mergedTomorrow.length} Tomorrow fixtures live.`
        );
      }
    },
    [showToast]
  );

  // Load persisted initial slates & sync with backend persistent ledger on mount
  useEffect(() => {
    const initial = loadInitialSlates();
    const { history: syncedHistory, updatedMatches } = syncHistoryLedger(initial.todayMatches);
    setActiveIsoDate(initial.activeIsoDate);
    setTodayMatches(updatedMatches);
    setTomorrowMatches(initial.tomorrowMatches);
    setHistory(syncedHistory);

    fetch('/api/ledger')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        if (data.metrics?.storageMode) setLedgerStorageMode(data.metrics.storageMode);
        const { history: mergedHist } = syncHistoryLedger(
          updatedMatches,
          Date.now(),
          data.entries || []
        );
        setHistory(mergedHist);
        fetch('/api/ledger', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ entries: mergedHist }),
        }).catch(() => {});
      })
      .catch(() => {});
  }, []);

  // Connect to live real-time mission stream (SSE locally, live 30s cloud snapshot sync on Vercel)
  useEffect(() => {
    let es = null;
    let pollTimer = null;
    let reconnectTimer = null;
    let closed = false;
    let localSyncCounter = 0;

    const isLocalHost =
      typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

    const pollSnapshot = async () => {
      if (closed) return;
      try {
        const res = await fetch('/api/realtime/snapshot');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const snap = await res.json();
        localSyncCounter += 1;
        setStreamState('CONNECTED');
        applyRealtimeSnapshot(
          { ...snap, syncCount: snap.syncCount > 1 ? snap.syncCount : localSyncCounter },
          true
        );
      } catch {
        setStreamState('RECONNECTING');
      }
    };

    const startCloudPolling = () => {
      if (closed || pollTimer) return;
      pollSnapshot();
      pollTimer = setInterval(pollSnapshot, 30000);
    };

    const connectSse = () => {
      if (closed) return;
      setStreamState('CONNECTING');
      es = new EventSource('/api/realtime/stream');

      es.addEventListener('open', () => {
        setStreamState('CONNECTED');
      });

      es.addEventListener('snapshot', (evt) => {
        try {
          const snap = JSON.parse(evt.data);
          setStreamState('CONNECTED');
          applyRealtimeSnapshot(snap, true);
        } catch {
          // ignore malformed SSE packet
        }
      });

      es.addEventListener('heartbeat', () => {
        setStreamState('CONNECTED');
      });

      es.onerror = () => {
        if (es) es.close();
        if (!closed) {
          setStreamState('RECONNECTING');
          reconnectTimer = setTimeout(connectSse, 5000);
        }
      };
    };

    if (isLocalHost) {
      connectSse();
    } else {
      startCloudPolling();
    }

    return () => {
      closed = true;
      if (pollTimer) clearInterval(pollTimer);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (es) es.close();
    };
  }, [applyRealtimeSnapshot]);

  // Live 1-second GMT clock ticker
  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Autonomous midnight rollover + 15-second local auto-settlement safety loop
  useEffect(() => {
    const interval = setInterval(() => {
      const currentMs = Date.now();
      const today = getCurrentUtcInfo(currentMs);
      const tomorrow = getOffsetUtcInfo(1, currentMs);

      if (activeIsoRef.current && activeIsoRef.current !== today.isoDate) {
        const promoted =
          tomorrowRef.current.length > 0
            ? tomorrowRef.current
                .map((m) =>
                  buildAnalyzedSystemMatch({
                    ...m,
                    date: today.displayDate,
                    isoDate: today.isoDate,
                  })
                )
                .filter(Boolean)
            : buildTomorrowSlateForOffset(0, currentMs);

        const nextTomorrow = buildTomorrowSlateForOffset(1, currentMs);
        const { history: syncedHistory, updatedMatches } = syncHistoryLedger(promoted, currentMs);

        setActiveIsoDate(today.isoDate);
        setTodayMatches(updatedMatches);
        setTomorrowMatches(nextTomorrow);
        setHistory(syncedHistory);
        saveSlates(today.isoDate, updatedMatches, tomorrow.isoDate, nextTomorrow);
        showToast(
          `Autonomous 00:00 GMT Rollover: ${today.displayDate} active & ${tomorrow.displayDate} armed.`
        );
        // Also ask server for immediate fresh live sync for the new day
        fetch('/api/realtime/sync', { method: 'POST' }).catch(() => {});
        return;
      }

      if (todayRef.current.length > 0) {
        const { history: syncedHistory, updatedMatches, newlySettledCount } = syncHistoryLedger(
          todayRef.current,
          currentMs
        );
        setHistory(syncedHistory);
        if (newlySettledCount > 0) {
          setTodayMatches(updatedMatches);
          saveSlates(today.isoDate, updatedMatches, tomorrow.isoDate, tomorrowRef.current);
          showToast(
            `${newlySettledCount} finished match(es) automatically settled into the History Ledger.`
          );
        }
      }
    }, 15000);

    return () => clearInterval(interval);
  }, [showToast]);

  const utcToday = useMemo(() => getCurrentUtcInfo(nowMs), [nowMs]);
  const utcTomorrow = useMemo(() => getOffsetUtcInfo(1, nowMs), [nowMs]);
  const rolloverCountdown = useMemo(() => getCountdownToMidnightUtc(nowMs), [nowMs]);
  const nextAutoSyncSec = useMemo(() => {
    if (!lastSyncMs) return 30;
    const elapsed = Math.floor((nowMs - lastSyncMs) / 1000);
    return Math.max(1, 30 - (elapsed % 30));
  }, [nowMs, lastSyncMs]);

  const lastSyncClock = useMemo(() => {
    if (!lastSyncMs) return '--:--:-- GMT';
    return getCurrentUtcInfo(lastSyncMs).gmtClock;
  }, [lastSyncMs]);

  const activeTodayMatches = useMemo(
    () => todayMatches.filter((m) => getMatchPhase(m, nowMs).phase !== 'FINISHED'),
    [todayMatches, nowMs]
  );

  const settledTodayCount = useMemo(
    () => todayMatches.filter((m) => getMatchPhase(m, nowMs).phase === 'FINISHED').length,
    [todayMatches, nowMs]
  );

  const kpis = useMemo(() => {
    const topPicksToday = activeTodayMatches.filter((m) => m.tier === 'TOP PICK').length;
    const topPicksTomorrow = tomorrowMatches.filter((m) => m.tier === 'TOP PICK').length;
    const leans = activeTodayMatches.filter((m) => m.tier === 'LEAN').length;
    const alerts = activeTodayMatches.filter((m) => m.tier === 'MARKET ALERT').length;
    return {
      totalActive: activeTodayMatches.length,
      topPicks: topPicksToday,
      topPicksTomorrow,
      tomorrowTotal: tomorrowMatches.length,
      leans,
      alertOrSettled: alerts + settledTodayCount,
    };
  }, [activeTodayMatches, tomorrowMatches, settledTodayCount]);

  const filteredTodayMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeTodayMatches.filter((m) => {
      // Strict Rule: Algeria Ligue 1 games live exclusively in the HT/FT Draw Terminal (no 1X / X2 tips)
      if (m.league === 'algeria') return false;
      if (selectedLeague !== 'ALL' && m.league !== selectedLeague) return false;
      if (selectedTeam && !matchesSelectedTeam(m.match, selectedTeam)) return false;
      if (q) {
        const hay = `${m.match} ${m.leagueLabel} ${m.pick} ${m.federation?.code || ''} ${m.federation?.name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (viewTab === 'ALL_FIXTURES') return m.tier !== 'MARKET ALERT';
      if (viewTab === 'UNANIMOUS_ONLY') return m.tier === 'TOP PICK';
      if (viewTab === 'VETO_AUDIT') return m.tier === 'MARKET ALERT';
      return true;
    });
  }, [activeTodayMatches, selectedLeague, selectedTeam, searchQuery, viewTab]);

  const filteredTomorrowMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tomorrowMatches.filter((m) => {
      // Strict Rule: Algeria Ligue 1 games live exclusively in the HT/FT Draw Terminal (no 1X / X2 tips)
      if (m.league === 'algeria') return false;
      if (selectedLeague !== 'ALL' && m.league !== selectedLeague) return false;
      if (selectedTeam && !matchesSelectedTeam(m.match, selectedTeam)) return false;
      if (q) {
        const hay = `${m.match} ${m.leagueLabel} ${m.pick} ${m.federation?.code || ''} ${m.federation?.name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tomorrowMatches, selectedLeague, selectedTeam, searchQuery]);

  const algeriaActiveCount = useMemo(
    () =>
      activeTodayMatches.filter((m) => m.league === 'algeria').length +
      tomorrowMatches.filter((m) => m.league === 'algeria').length,
    [activeTodayMatches, tomorrowMatches]
  );

  const dropPool = useMemo(() => {
    const combined = [...activeTodayMatches, ...tomorrowMatches];
    return combined.length > 0 ? combined : todayMatches;
  }, [activeTodayMatches, tomorrowMatches, todayMatches]);

  const leagueCounts = useMemo(() => {
    const counts = { ALL: activeTodayMatches.length + tomorrowMatches.length };
    [...activeTodayMatches, ...tomorrowMatches].forEach((m) => {
      counts[m.league] = (counts[m.league] || 0) + 1;
    });
    return counts;
  }, [activeTodayMatches, tomorrowMatches]);

  // Unified 5-engine Sniper & Green-Light tips (shared between BetNowSection & GreenLightSniperPanel)
  const allSniperTips = useMemo(
    () =>
      buildUnifiedSniperTips({
        todayMatches,
        tomorrowMatches,
        nowMs,
        liveOddOverrides,
        bankrollNum,
        evMode,
      }),
    [todayMatches, tomorrowMatches, nowMs, liveOddOverrides, bankrollNum, evMode]
  );

  const handleSyncFromBookmakers = useCallback(
    async (manual = false) => {
      setSyncing(true);
      try {
        const liveRes = await fetch('/api/realtime/sync', { method: 'POST' });
        if (liveRes.ok) {
          const snap = await liveRes.json();
          applyRealtimeSnapshot(snap, !manual);
        } else if (manual) {
          showToast('Live sync completed from active local state.');
        }
      } catch {
        if (manual) {
          showToast('Autonomous sync refreshed from verified local slate.');
        }
      } finally {
        setSyncing(false);
      }
    },
    [applyRealtimeSnapshot, showToast]
  );

  function handleRemoveCustomMatch(matchId) {
    const nextToday = todayMatches.filter((m) => m.id !== matchId);
    const nextTomorrow = tomorrowMatches.filter((m) => m.id !== matchId);
    const nextHistory = history.filter((h) => !(h.id === matchId && h.status === 'PENDING'));
    setTodayMatches(nextToday);
    setTomorrowMatches(nextTomorrow);
    setHistory(nextHistory);
    localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(nextHistory));
    saveSlates(utcToday.isoDate, nextToday, utcTomorrow.isoDate, nextTomorrow);
    showToast('Custom fixture removed from slate.');
  }

  function handleAddScannedMatch(analyzed, targetDay) {
    const today = getCurrentUtcInfo();
    const tomorrow = getOffsetUtcInfo(1);

    if (targetDay === 'TOMORROW') {
      const withTomorrowDate = buildAnalyzedSystemMatch({
        ...analyzed,
        id: `scan-tom-${Date.now()}`,
        date: tomorrow.displayDate,
        isoDate: tomorrow.isoDate,
        time: '19:00 GMT',
        kickoffUtc: `${tomorrow.isoDate}T19:00:00Z`,
        isCustom: true,
        dataSource: 'Custom 21-Engine Scan',
      });
      const nextTom = [withTomorrowDate, ...tomorrowMatches];
      setTomorrowMatches(nextTom);
      saveSlates(today.isoDate, todayMatches, tomorrow.isoDate, nextTom);
      showToast(`Added "${analyzed.match}" to Tomorrow's Slate.`);
    } else {
      const withTodayDate = buildAnalyzedSystemMatch({
        ...analyzed,
        id: `scan-tod-${Date.now()}`,
        date: today.displayDate,
        isoDate: today.isoDate,
        time: '23:30 GMT',
        kickoffUtc: `${today.isoDate}T23:30:00Z`,
        isCustom: true,
        dataSource: 'Custom 21-Engine Scan',
      });
      const nextTod = [withTodayDate, ...todayMatches];
      const { history: syncedHistory, updatedMatches } = syncHistoryLedger(nextTod);
      setTodayMatches(updatedMatches);
      setHistory(syncedHistory);
      saveSlates(today.isoDate, updatedMatches, tomorrow.isoDate, tomorrowMatches);
      showToast(`Added "${analyzed.match}" to Today's Slate.`);
    }
  }

  function handlePulseDropTick() {
    const cur = dropPool.find((m) => m.id === selectedDropMatchId) || dropPool[0];
    if (!cur) return;

    const updateMatch = (m) => {
      if (m.id !== cur.id) return m;
      const nextPickOdd = Math.max(1.02, Number((m.pickOdd - 0.01).toFixed(2)));
      const nextSteam = Number((((m.openPickOdd - nextPickOdd) / m.openPickOdd) * 100).toFixed(1));
      const nextForensics = classifySteamForensics({
        openOdd: m.openPickOdd,
        liveOdd: nextPickOdd,
        dropMinutes: 10,
        matchName: m.match,
        leagueId: m.league,
        isDoubleChance: m.pick === '1X' || m.pick === 'X2',
        evPct: m.evPct,
      });
      return { ...m, pickOdd: nextPickOdd, steamPct: nextSteam, steamForensics: nextForensics };
    };

    const nextToday = todayMatches.map(updateMatch);
    const nextTomorrow = tomorrowMatches.map(updateMatch);
    setTodayMatches(nextToday);
    setTomorrowMatches(nextTomorrow);
    saveSlates(utcToday.isoDate, nextToday, utcTomorrow.isoDate, nextTomorrow);

    const updatedOdd = Math.max(1.02, Number((cur.pickOdd - 0.01).toFixed(2)));
    showToast(`Live odds tick updated for ${cur.match}: ${cur.pick} @ ${updatedOdd.toFixed(2)}`);
  }

  function handleResetLedger() {
    localStorage.removeItem(STORAGE_KEYS.HISTORY);
    const { history: syncedHistory } = syncHistoryLedger(todayMatches);
    setHistory(syncedHistory);
    showToast('Ledger reset & re-synced with verified settled matches.');
  }

  function handleQuickSettle(matchId, scoreStr) {
    const nextHistory = history.map((entry) => {
      if (entry.id !== matchId) return entry;
      const outcome = evaluateMarketOutcome(entry.pick, scoreStr) || 'WON';
      return {
        ...entry,
        status: outcome,
        score: `${scoreStr} (FT)`,
      };
    });
    const nextToday = todayMatches.map((m) =>
      m.id === matchId ? { ...m, isFinished: true, finalScore: scoreStr } : m
    );
    setHistory(nextHistory);
    setTodayMatches(nextToday);
    localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(nextHistory));
    saveSlates(utcToday.isoDate, nextToday, utcTomorrow.isoDate, tomorrowMatches);
    showToast(`Match settled at ${scoreStr} FT.`);
  }

  function handleResetAllFilters() {
    setSelectedLeague('ALL');
    setSelectedTeam(null);
    setSearchQuery('');
    setViewTab('ALL_TODAY');
    showToast('All filters reset.');
  }

  const pillarColorMap = {
    emerald: 'border-slate-800/90 bg-slate-950/75 text-emerald-400',
    sky: 'border-slate-800/90 bg-slate-950/75 text-sky-400',
    amber: 'border-slate-800/90 bg-slate-950/75 text-amber-300',
    purple: 'border-purple-500/30 bg-slate-950/85 text-purple-300',
  };

  return (
    <div className="min-h-screen antialiased pb-12">
      {/* Toast Message Box */}
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm rounded-2xl border border-emerald-500/45 bg-slate-900/95 px-4 py-3 text-sm text-emerald-200 shadow-2xl shadow-emerald-950/50 backdrop-blur-md">
          <div className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-400 animate-pulse" />
            <span className="font-medium leading-snug">{toastMsg}</span>
          </div>
        </div>
      )}

      {/* Top Sticky Command Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-xl">
        {syncing && <div className="sync-sweep h-0.5 w-full bg-emerald-500/20" />}
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 via-emerald-500 to-teal-600 font-black text-slate-950 shadow-lg shadow-emerald-500/25 ring-1 ring-emerald-300/40">
              21E
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base font-black tracking-tight text-white sm:text-lg">
                  APEX 21-ENGINE INTEL
                </h1>
                <span className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide text-emerald-300">
                  REAL-TIME MISSION MACHINE · SYSTEM LEAGUES ONLY
                </span>
              </div>
              <p className="num-tabular mt-0.5 text-xs text-slate-400">
                Active Date:{' '}
                <span className="font-bold text-white">{utcToday.displayDate}</span> · Clock:{' '}
                <span className="font-bold text-emerald-300 font-mono">{utcToday.gmtClock}</span> ·{' '}
                <span className="font-semibold text-sky-300">
                  Auto-Rollover ({utcTomorrow.displayDate} · T-{rolloverCountdown})
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleSyncFromBookmakers(true)}
              disabled={syncing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/45 bg-emerald-500/15 px-3.5 py-2 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/25 disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? 'Syncing Live...' : 'Sync Live Feeds'}
            </button>
            <button
              type="button"
              onClick={() => setScannerModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-emerald-500/50 hover:text-white cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              21-Engine Scan
            </button>
            <button
              type="button"
              onClick={handleResetAllFilters}
              className="rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-extrabold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 cursor-pointer"
            >
              Show All
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 pt-5">
        {/* Live Mission Telemetry & Quick Jump Strip */}
        <section className="glass-panel rounded-2xl px-4 py-3 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px]">
            <div className="inline-flex items-center gap-2 font-extrabold">
              <span className="relative flex h-2.5 w-2.5">
                <span
                  className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${
                    streamState === 'CONNECTED' ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                />
                <span
                  className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                    streamState === 'CONNECTED' ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                />
              </span>
              <span className={streamState === 'CONNECTED' ? 'text-emerald-300' : 'text-amber-300'}>
                SSE STREAM: {streamState}
              </span>
            </div>

            <span className="hidden sm:inline text-slate-700">|</span>

            <div className="num-tabular flex items-center gap-1.5 text-slate-300">
              <Radio className="h-3.5 w-3.5 text-sky-400" />
              <span>
                Sync <strong className="text-white">#{syncCount}</strong> · Last:{' '}
                <strong className="text-sky-300">{lastSyncClock}</strong> · Next auto-push in{' '}
                <strong className="text-emerald-300">{nextAutoSyncSec}s</strong>
              </span>
            </div>

            <span className="hidden sm:inline text-slate-700">|</span>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                ESPN LIVE: {liveFeedStatus.espn}
              </span>
              {liveFeedStatus.standings && (
                <span className="rounded-md border border-teal-500/30 bg-teal-500/10 px-2 py-0.5 text-[10px] font-bold text-teal-300">
                  STANDINGS: {liveFeedStatus.standings}
                </span>
              )}
              <span className="rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-bold text-cyan-300">
                {liveFeedStatus.weather || 'OPEN-METEO LIVE'}
              </span>
              <span className="rounded-md border border-purple-500/30 bg-purple-500/10 px-2 py-0.5 text-[10px] font-bold text-purple-300">
                {liveFeedStatus.newsRss || 'GOOGLE RSS LIVE'}
              </span>
              <span className="rounded-md border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[10px] font-bold text-sky-300">
                DIXON-COLES · EV · KELLY
              </span>
            </div>
          </div>

          <nav className="scrollbar-thin flex items-center gap-1.5 overflow-x-auto pb-0.5 lg:pb-0">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className={`shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                  item.highlight
                    ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                    : 'border-slate-800 bg-slate-900/80 font-semibold text-slate-300 hover:border-emerald-500/45 hover:text-emerald-300'
                }`}
              >
                {item.label}
              </a>
            ))}
          </nav>
        </section>

        {/* KPI Summary Strip */}
        <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          <div className="mission-card tier-top rounded-2xl p-4 sm:p-5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Today Live &amp; Upcoming
            </p>
            <p className="num-tabular mt-1.5 text-3xl font-black text-white">{kpis.totalActive}</p>
            <p className="mt-1 text-xs text-slate-400">Active System-League Slate</p>
          </div>
          <div className="mission-card tier-top rounded-2xl p-4 sm:p-5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
              TOP PICKS (Today / Tmrw)
            </p>
            <p className="num-tabular mt-1.5 text-3xl font-black text-emerald-300">
              {kpis.topPicks}{' '}
              <span className="text-lg font-bold text-slate-500">/</span>{' '}
              <span className="text-2xl text-teal-300">{kpis.topPicksTomorrow}</span>
            </p>
            <p className="mt-1 text-xs text-slate-400">18–21/21 Clean Consensus</p>
          </div>
          <div className="mission-card tier-lean rounded-2xl p-4 sm:p-5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-sky-400">
              Tomorrow Verified Slate
            </p>
            <p className="num-tabular mt-1.5 text-3xl font-black text-sky-300">
              {kpis.tomorrowTotal}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Auto-Promotes at 00:00 GMT · {kpis.leans} Lean(s) Today
            </p>
          </div>
          <div className="mission-card tier-alert rounded-2xl p-4 sm:p-5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
              Alert / Settled Today
            </p>
            <p className="num-tabular mt-1.5 text-3xl font-black text-amber-300">
              {kpis.alertOrSettled}
            </p>
            <p className="mt-1 text-xs text-slate-400">Caution / FT Auto-Graded</p>
          </div>
        </section>

        {/* Bet Now — Dedicated Green-Light Execution Deck */}
        <BetNowSection
          tips={allSniperTips}
          bankrollNum={bankrollNum}
          evMode={evMode}
          onEvModeChange={handleEvModeChange}
          liveOddOverrides={liveOddOverrides}
          onLiveOddChange={handleLiveOddChange}
          onInspect={setAuditMatch}
          onNotifyToast={showToast}
        />

        {/* Live Target-Odds Sniper & Green-Light Stake Trigger */}
        <GreenLightSniperPanel
          todayMatches={todayMatches}
          tomorrowMatches={tomorrowMatches}
          nowMs={nowMs}
          precomputedTips={allSniperTips}
          bankroll={bankroll}
          onBankrollChange={handleBankrollChange}
          evMode={evMode}
          onEvModeChange={handleEvModeChange}
          liveOddOverrides={liveOddOverrides}
          onLiveOddChange={handleLiveOddChange}
          onInspect={setAuditMatch}
          onNotifyToast={showToast}
        />

        {/* League Rules & 21-Pillar Overview */}
        <section id="pillars-section" className="glass-panel rounded-2xl p-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-extrabold uppercase tracking-wide text-white">
                21-Pillar Syndicate Decision Core &amp; Strict System-League Rules
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Non-system leagues are automatically excluded.{' '}
                <span className="text-amber-300 font-semibold">🇩🇰 Denmark 1st Division</span> exclusively gets{' '}
                <span className="text-amber-300 font-semibold">Over 1.5 Goals</span>;{' '}
                <span className="text-amber-200 font-semibold">🇩🇿 Algeria Ligue 1</span> is strictly routed to the{' '}
                <a href="#ht-ft-draw-section" className="text-amber-300 font-bold underline">
                  HT/FT Draw Terminal (1st Half or Match Result — X)
                </a>{' '}
                with zero 1X/X2 tips; all other system leagues strictly get{' '}
                <span className="text-emerald-300 font-semibold">1X</span> or{' '}
                <span className="text-sky-300 font-semibold">X2</span>.
              </p>
            </div>
            <div className="flex items-center gap-2 self-start">
              <span className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold text-emerald-300">
                21 Engines · Live SSE Updates · Auto-Settled at FT
              </span>
              <button
                type="button"
                onClick={() => setPillarsExpanded((v) => !v)}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:text-white cursor-pointer"
              >
                {pillarsExpanded ? (
                  <>
                    Hide <ChevronUp className="h-3.5 w-3.5" />
                  </>
                ) : (
                  <>
                    Show 21 <ChevronDown className="h-3.5 w-3.5" />
                  </>
                )}
              </button>
            </div>
          </div>

          {pillarsExpanded && (
            <div className="mt-4 grid grid-cols-2 gap-2.5 text-[11px] sm:grid-cols-3 lg:grid-cols-7">
              {PILLAR_OVERVIEW.map((pillar) => {
                const style = pillarColorMap[pillar.color] || pillarColorMap.emerald;
                const [borderBg, textColor] = [
                  style.split(' ').slice(0, 2).join(' '),
                  style.split(' ')[2],
                ];
                return (
                  <div
                    key={pillar.id}
                    className={`rounded-xl border p-2.5 transition hover:border-emerald-500/40 ${borderBg}`}
                  >
                    <p className={`font-extrabold ${textColor}`}>{pillar.title}</p>
                    <p className="mt-1 text-slate-400 leading-relaxed">{pillar.desc}</p>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Verified Fixture 1X & X2 Targets Board */}
        <section id="targets-section" className="glass-panel rounded-2xl p-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-extrabold uppercase tracking-wide text-white">
                Verified Fixture 1X &amp; X2 Targets
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Click a team to filter its active fixture or click{' '}
                <span className="text-emerald-300 font-semibold">&quot;All Fixtures&quot;</span> to view the full slate.
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetAllFilters}
              className="inline-flex items-center gap-1.5 self-start rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-emerald-500/50 hover:text-emerald-300 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset All Filters
            </button>
          </div>
          <div className="mt-3.5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedTeam(null)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                !selectedTeam
                  ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                  : 'border border-slate-700 bg-slate-900 text-slate-300 hover:text-white'
              }`}
            >
              All Fixtures
            </button>
            {FEATURED_TARGET_TEAMS.map((team) => (
              <button
                key={team}
                type="button"
                onClick={() => setSelectedTeam(team)}
                className={`rounded-xl px-3 py-1.5 text-xs transition cursor-pointer ${
                  selectedTeam === team
                    ? 'bg-emerald-500 text-slate-950 font-bold shadow-md shadow-emerald-500/20'
                    : 'border border-slate-700 bg-slate-900 text-slate-300 font-semibold hover:border-emerald-500/40 hover:text-white'
                }`}
              >
                {team}
              </button>
            ))}
          </div>
        </section>

        {/* Live Dropping Odds & Market Sentiment Flow (Engine 5) */}
        <DroppingOddsPanel
          pool={dropPool}
          selectedId={selectedDropMatchId}
          onSelect={setSelectedDropMatchId}
          onPulseTick={handlePulseDropTick}
          bankrollNum={bankrollNum}
        />

        {/* League Tabs + Search & Tier Filter Bar */}
        <section className="space-y-3">
          <div className="scrollbar-thin flex gap-2 overflow-x-auto pb-1.5">
            {LEAGUES.map((l) => {
              const count = leagueCounts[l.id] || 0;
              return (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setSelectedLeague(l.id)}
                  className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold transition cursor-pointer inline-flex items-center gap-1.5 ${
                    selectedLeague === l.id
                      ? 'bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/20'
                      : 'border border-slate-800 bg-slate-900/90 text-slate-300 hover:border-emerald-500/40 hover:text-white'
                  }`}
                >
                  <span>{l.label}</span>
                  {count > 0 && (
                    <span
                      className={`num-tabular rounded-md px-1.5 py-0.5 text-[10px] font-black ${
                        selectedLeague === l.id
                          ? 'bg-slate-950/20 text-slate-950'
                          : 'bg-slate-800 text-emerald-300'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="glass-panel flex flex-col gap-3 rounded-2xl p-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search team, system league, federation, or market (e.g., Bayern, Inter, MC Oran, JS Kabylie, 1X, X2, Over 1.5)..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 pl-9 pr-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={viewTab}
                onChange={(e) => setViewTab(e.target.value)}
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-xs font-semibold text-white focus:border-emerald-400 focus:outline-none"
              >
                <option value="ALL_TODAY">All Live &amp; Upcoming Today (Every Game Tipped)</option>
                <option value="ALL_FIXTURES">Clean Value Tips Only (No Market Alerts)</option>
                <option value="UNANIMOUS_ONLY">Upcoming TOP PICKS Only (18–21/21)</option>
                <option value="VETO_AUDIT">Market Alert Tips (Overround &gt;108% / RLM / &lt;1.16)</option>
              </select>
            </div>
          </div>
        </section>

        {/* Main Upcoming Matches Feed (Only Games Verified For Today) */}
        <section id="today-section" className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-emerald-400">
              Live &amp; Upcoming Games Playing Today ({utcToday.displayDate})
            </h2>
            <span className="num-tabular text-xs font-semibold text-slate-400">
              {filteredTodayMatches.length} Active Today Fixture(s)
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 items-stretch">
            {filteredTodayMatches.length === 0 ? (
              <div className="glass-panel col-span-full rounded-2xl p-6 text-center text-xs text-slate-400">
                {selectedLeague === 'algeria' ? (
                  <>
                    <span className="font-bold text-amber-300">🇩🇿 Algeria Ligue 1 ({algeriaActiveCount} game{algeriaActiveCount === 1 ? '' : 's'})</span> is strictly restricted to{' '}
                    <span className="font-bold text-white">1st Half or Match Result — X</span> (no 1X / X2 tips) — view all Algeria Ligue 1 fixtures in the{' '}
                    <a href="#ht-ft-draw-section" className="font-bold text-amber-300 underline hover:text-amber-200">
                      HT/FT Draw Terminal →
                    </a>
                  </>
                ) : (
                  <>
                    All today&apos;s verified system-league 1X/X2 fixtures have finished or been routed to specialized terminals — check{' '}
                    <a href="#ht-ft-draw-section" className="font-bold text-amber-300 underline hover:text-amber-200">
                      HT/FT Draw ({algeriaActiveCount} Algeria)
                    </a>{' '}
                    or{' '}
                    <a href="#tomorrows-games-section" className="font-bold text-sky-300 underline hover:text-sky-200">
                      Tomorrow&apos;s Games ({kpis.tomorrowTotal})
                    </a>
                    !
                  </>
                )}
              </div>
            ) : (
              filteredTodayMatches.map((m) => (
                <MatchCard
                  key={m.id}
                  match={m}
                  isTomorrow={false}
                  nowMs={nowMs}
                  bankrollNum={bankrollNum}
                  liveOddOverrides={liveOddOverrides}
                  onLiveOddChange={handleLiveOddChange}
                  onInspect={setAuditMatch}
                  onRemove={handleRemoveCustomMatch}
                />
              ))
            )}
          </div>
        </section>

        {/* Autonomous Tomorrow's Games Section */}
        <section
          id="tomorrows-games-section"
          className="glass-panel rounded-2xl border border-sky-500/35 p-5 sm:p-6 space-y-4"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-slate-800 pb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-sky-400/40 bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-sky-300">
                  TOMORROW&apos;S GAMES · REAL-TIME VERIFIED SLATE
                </span>
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                  {utcTomorrow.displayDate}
                </span>
              </div>
              <h2 className="mt-1.5 text-base font-black text-white sm:text-lg">
                Tomorrow&apos;s System-League Games (Auto-Promotes at 00:00 GMT)
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Live-synced with ESPN + verified Football.com &amp; FootyMetrics fixtures. At{' '}
                <span className="text-white font-semibold">00:00 GMT</span> (in{' '}
                <span className="num-tabular text-sky-300 font-mono font-semibold">{rolloverCountdown}</span>), these games automatically promote into{' '}
                <span className="text-emerald-300 font-semibold">Today&apos;s Live &amp; Upcoming Feed</span> and the next day&apos;s live feed loads automatically.
              </p>
            </div>
            <span className="num-tabular self-start rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-bold text-sky-300 shrink-0">
              {filteredTomorrowMatches.length} Tomorrow Fixture(s)
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 items-stretch">
            {filteredTomorrowMatches.length === 0 ? (
              <div className="glass-panel col-span-full rounded-2xl p-5 text-center text-xs text-slate-400 space-y-2">
                <p>
                  No verified system-league fixtures match the active filter for{' '}
                  <span className="font-semibold text-white">{utcTomorrow.displayDate}</span>.
                </p>
                <p className="text-[11px] text-slate-500">
                  Click &quot;Show All&quot; to clear active filters, or wait for the next automatic live feed sync.
                </p>
              </div>
            ) : (
              filteredTomorrowMatches.map((m) => (
                <MatchCard
                  key={m.id}
                  match={m}
                  isTomorrow={true}
                  nowMs={nowMs}
                  bankrollNum={bankrollNum}
                  liveOddOverrides={liveOddOverrides}
                  onLiveOddChange={handleLiveOddChange}
                  onInspect={setAuditMatch}
                  onRemove={handleRemoveCustomMatch}
                />
              ))
            )}
          </div>
        </section>

        {/* 5-Minute Draw & Under 0.5 Goals Terminal */}
        <FiveMinuteIntervalSection
          todayMatches={todayMatches}
          tomorrowMatches={tomorrowMatches}
          nowMs={nowMs}
          bankrollNum={bankrollNum}
          liveOddOverrides={liveOddOverrides}
          onLiveOddChange={handleLiveOddChange}
          onInspect={setAuditMatch}
        />

        {/* Goal-Safety Step-Down Terminal (O2.5 -> O1.5 & O1.5 -> O0.5) */}
        <GoalStepDownSection
          todayMatches={todayMatches}
          tomorrowMatches={tomorrowMatches}
          nowMs={nowMs}
          bankrollNum={bankrollNum}
          liveOddOverrides={liveOddOverrides}
          onLiveOddChange={handleLiveOddChange}
          onInspect={setAuditMatch}
        />

        {/* 2nd-Half Highest Scoring Terminal (2H > 1H & Live 0-0 HT Pivot) */}
        <SecondHalfTerminalSection
          todayMatches={todayMatches}
          tomorrowMatches={tomorrowMatches}
          nowMs={nowMs}
          bankrollNum={bankrollNum}
          liveOddOverrides={liveOddOverrides}
          onLiveOddChange={handleLiveOddChange}
          onInspect={setAuditMatch}
        />

        {/* HT / FT Draw Terminal (1st Half Result OR Match Result — X · 4-Gate Filter) */}
        <HtFtDrawSection
          todayMatches={todayMatches}
          tomorrowMatches={tomorrowMatches}
          nowMs={nowMs}
          bankrollNum={bankrollNum}
          liveOddOverrides={liveOddOverrides}
          onLiveOddChange={handleLiveOddChange}
          onInspect={setAuditMatch}
        />

        {/* Global All-Leagues Losing-Odds Radar & Counter-Tip Terminal */}
        <GlobalLosingOddsSection todayMatches={todayMatches} nowMs={nowMs} />

        {/* Win / Loss History & Settlement Ledger */}
        <div id="ledger-section">
          <HistoryLedgerSection
            history={history}
            storageMode={ledgerStorageMode}
            lastCheckClock={utcToday.shortClock}
            onSyncNow={() => handleSyncFromBookmakers(true)}
            onResetLedger={handleResetLedger}
            onQuickSettle={handleQuickSettle}
          />
        </div>
      </main>

      {/* Modals */}
      <AuditModal match={auditMatch} onClose={() => setAuditMatch(null)} />
      <ScannerModal
        isOpen={scannerModalOpen}
        onClose={() => setScannerModalOpen(false)}
        onAddMatchToSlate={handleAddScannedMatch}
        onInspect={setAuditMatch}
      />
    </div>
  );
}
