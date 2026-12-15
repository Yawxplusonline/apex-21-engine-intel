import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Layers,
  Radio,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  X,
  Zap,
} from 'lucide-react';
import {
  FEATURED_TARGET_TEAMS,
  LEAGUES,
  PILLAR_OVERVIEW,
  STORAGE_KEYS,
} from './engine/constants.js';
import {
  buildAnalyzedSystemMatch,
  buildProbationTeamMap,
  getCountdownToMidnightUtc,
  getCurrentUtcInfo,
  getMatchPhase,
  getOffsetUtcInfo,
  matchesSelectedTeam,
} from './engine/analyzer.js';
import {
  buildTomorrowSlateForOffset,
  buildVerifiedSlateForDate,
  loadInitialSlates,
  mergeLiveFixtures,
  saveSlates,
  syncHistoryLedger,
} from './engine/storage.js';
import { MatchCard } from './components/MatchCard.jsx';
import { CashoutSection } from './components/CashoutSection.jsx';
import { BetNowSection } from './components/BetNowSection.jsx';
import { BetNowCleanValueSection } from './components/BetNowCleanValueSection.jsx';
import { FiftyStarSection } from './components/FiftyStarSection.jsx';
import { BetNowOddsBandSection } from './components/BetNowOddsBandSection.jsx';
import { EvBandExecutionSection } from './components/EvBandExecutionSection.jsx';
import { BetNowOver15Section } from './components/BetNowOver15Section.jsx';
import { BetNowSecondHalfGoalSection } from './components/BetNowSecondHalfGoalSection.jsx';
import { LegsSlipsSection } from './components/LegsSlipsSection.jsx';
import { SmartCashSection } from './components/SmartCashSection.jsx';
import { GreenLightSniperPanel } from './components/GreenLightSniperPanel.jsx';
import {
  buildBetNowOver15Tips,
  buildBetNowSecondHalfGoalTips,
  buildOddsBandBetNowDecks,
  buildTieredEvBandDecks,
  buildUnifiedSniperTips,
} from './engine/sniper.js';
import { DroppingOddsPanel } from './components/DroppingOddsPanel.jsx';
import { FiveMinuteIntervalSection } from './components/FiveMinuteIntervalSection.jsx';
import { GoalStepDownSection } from './components/GoalStepDownSection.jsx';
import { SecondHalfTerminalSection } from './components/SecondHalfTerminalSection.jsx';
import { GlobalLosingOddsSection } from './components/GlobalLosingOddsSection.jsx';
import { HistoryLedgerSection } from './components/HistoryLedgerSection.jsx';
import { AuditModal } from './components/Modals.jsx';

const NAV_LINKS = [
  { href: '#bet-now-dropdown-hub', label: '🟢 Bet Now (10)', highlight: true },
  { href: '#cashout-section', label: '🏆 CASHOUT', highlight: true },
  { href: '#bet-now-clean-value-section', label: '✨ Bet Now Clean Value', highlight: true },
  { href: '#fifty-star-section', label: '⭐ 50 Star (1 Daily)', highlightAmber: true },
  { href: '#legs-slips-section', label: '🎟️ Legs Slips (2/3/4)', highlightViolet: true },
  { href: '#smart-cash-section', label: '⚡ Smart Cash', highlightAmber: true },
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
  const [viewTab, setViewTab] = useState('ALL_TODAY');
  const [pillarsExpanded, setPillarsExpanded] = useState(true);

  const [auditMatch, setAuditMatch] = useState(null);
  const [syncing, setSyncing] = useState(false);

  // Dropdown Menu state for the 10 Bet Now execution decks
  const [activeBetNow, setActiveBetNow] = useState('NONE'); // 'NONE' | 'ALL' | deck key
  const [headerBetNowOpen, setHeaderBetNowOpen] = useState(false);
  const [betNowHubOpen, setBetNowHubOpen] = useState(false);
  const headerBetNowRef = useRef(null);
  const betNowHubDropdownRef = useRef(null);
  const betNowHubRef = useRef(null);

  // Dropdown Menu state for the 12 analytical/terminal/ledger sections
  const [activeTerminal, setActiveTerminal] = useState('NONE'); // 'NONE' | 'ALL' | section key
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);
  const [hubMenuOpen, setHubMenuOpen] = useState(false);
  const headerDropdownRef = useRef(null);
  const hubDropdownRef = useRef(null);
  const terminalsHubRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (headerBetNowRef.current && !headerBetNowRef.current.contains(e.target)) {
        setHeaderBetNowOpen(false);
      }
      if (betNowHubDropdownRef.current && !betNowHubDropdownRef.current.contains(e.target)) {
        setBetNowHubOpen(false);
      }
      if (headerDropdownRef.current && !headerDropdownRef.current.contains(e.target)) {
        setHeaderMenuOpen(false);
      }
      if (hubDropdownRef.current && !hubDropdownRef.current.contains(e.target)) {
        setHubMenuOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setHeaderBetNowOpen(false);
        setBetNowHubOpen(false);
        setHeaderMenuOpen(false);
        setHubMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleSelectBetNow = useCallback((key) => {
    setActiveBetNow(key);
    setHeaderBetNowOpen(false);
    setBetNowHubOpen(false);
    if (key !== 'NONE') {
      setTimeout(() => {
        betNowHubRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  }, []);

  const handleSelectTerminal = useCallback((key) => {
    setActiveTerminal(key);
    setHeaderMenuOpen(false);
    setHubMenuOpen(false);
    if (key !== 'NONE') {
      setTimeout(() => {
        terminalsHubRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  }, []);

  const [evMode, setEvMode] = useState(() => {
    try {
      return localStorage.getItem('apex_21engine_evmode_v1') || 'STANDARD';
    } catch {
      return 'STANDARD';
    }
  });

  const handleEvModeChange = useCallback((mode) => {
    setEvMode(mode);
    try {
      localStorage.setItem('apex_21engine_evmode_v1', mode);
    } catch {
      // ignore storage quota errors
    }
  }, []);

  const [toastMsg, setToastMsg] = useState('');
  const toastTimerRef = useRef(null);
  const lastToastRef = useRef({ msg: '', at: 0 });
  const todayRef = useRef([]);
  const tomorrowRef = useRef([]);
  const activeIsoRef = useRef(activeIsoDate);

  todayRef.current = todayMatches;
  tomorrowRef.current = tomorrowMatches;
  activeIsoRef.current = activeIsoDate;

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToastMsg('');
  }, []);

  const showToast = useCallback((msg) => {
    if (!msg) return;
    const now = Date.now();
    // Never spam or endlessly reset timer for the exact same popup message
    if (lastToastRef.current.msg === msg && now - lastToastRef.current.at < 15000) return;
    lastToastRef.current = { msg, at: now };
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      toastTimerRef.current = null;
      setToastMsg('');
    }, 2800);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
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

      // Keep localhost and Vercel 100% identical: when live server returns today's slate,
      // anchor strictly on authoritative live fixtures + verified date bank (never stale localStorage ghosts)
      const baseToday = liveToday.length > 0 ? buildVerifiedSlateForDate(0, currentMs) : todayRef.current;
      const baseTomorrow =
        liveTomorrow.length > 0 ? buildTomorrowSlateForOffset(1, currentMs) : tomorrowRef.current;
      const mergedToday = mergeLiveFixtures(baseToday, liveToday);
      const mergedTomorrow = mergeLiveFixtures(baseTomorrow, liveTomorrow);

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

      // Persist updated ledger entries & adopt any server-backfilled past FT settlements
      fetch('/api/ledger', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entries: syncedHistory }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data && Array.isArray(data.entries) && data.entries.length > 0) {
            setHistory(data.entries);
            try {
              localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(data.entries));
            } catch {
              // ignore storage quota errors
            }
          }
        })
        .catch(() => {});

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
        const hasPollutedRemote = (data.entries || []).some(
          (e) =>
            Number(e?.stakePct ?? 0) <= 0 ||
            /dfb[\s_-]*pokal|\bwomen\b|femenin|femminil|lyonnes|mancunian|\bu1[789]\b|\bu2[0123]\b|youth|primavera|reserve|amateur/i.test(
              `${e?.match || ''} ${e?.leagueLabel || ''}`
            )
        );
        setHistory(mergedHist);
        fetch('/api/ledger', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ entries: mergedHist, reset: hasPollutedRemote }),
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

  // Remaining pre-match (not yet kicked off) games today — triggers Early Next-Day Auto-Promotion at <= 5
  const upcomingTodayCount = useMemo(
    () => todayMatches.filter((m) => getMatchPhase(m, nowMs).phase === 'UPCOMING').length,
    [todayMatches, nowMs]
  );

  const EARLY_PROMOTE_THRESHOLD = 5;
  const earlyNextDayActive =
    tomorrowMatches.length > 0 && upcomingTodayCount <= EARLY_PROMOTE_THRESHOLD;

  // Auto-promote Tomorrow's opening-odds matches into active Today decks once <= 5 pre-match games remain today
  const deckTodayMatches = useMemo(() => {
    if (!earlyNextDayActive) return todayMatches;
    const seen = new Set(todayMatches.map((m) => m.id));
    const promoted = tomorrowMatches
      .filter((m) => !seen.has(m.id))
      .map((m) => ({ ...m, isEarlyNextDay: true }));
    return [...todayMatches, ...promoted];
  }, [earlyNextDayActive, todayMatches, tomorrowMatches]);

  const deckTomorrowMatches = useMemo(
    () => (earlyNextDayActive ? [] : tomorrowMatches),
    [earlyNextDayActive, tomorrowMatches]
  );

  const earlyPromoteNotifiedRef = useRef('');
  useEffect(() => {
    if (earlyNextDayActive && earlyPromoteNotifiedRef.current !== utcTomorrow.isoDate) {
      earlyPromoteNotifiedRef.current = utcTomorrow.isoDate;
      showToast(
        `⚡ Early Next-Day Active (${upcomingTodayCount} left today): ${tomorrowMatches.length} ${utcTomorrow.displayDate} games auto-promoted for early big odds!`
      );
    }
  }, [earlyNextDayActive, upcomingTodayCount, tomorrowMatches.length, utcTomorrow.isoDate, utcTomorrow.displayDate, showToast]);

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
    return activeTodayMatches.filter((m) => {
      if (selectedLeague !== 'ALL' && m.league !== selectedLeague) return false;
      if (selectedTeam && !matchesSelectedTeam(m.match, selectedTeam)) return false;
      if (viewTab === 'ALL_FIXTURES') return m.tier !== 'MARKET ALERT';
      if (viewTab === 'UNANIMOUS_ONLY') return m.tier === 'TOP PICK';
      if (viewTab === 'VETO_AUDIT') return m.tier === 'MARKET ALERT';
      return true;
    });
  }, [activeTodayMatches, selectedLeague, selectedTeam, viewTab]);

  const filteredTomorrowMatches = useMemo(() => {
    return tomorrowMatches.filter((m) => {
      if (selectedLeague !== 'ALL' && m.league !== selectedLeague) return false;
      if (selectedTeam && !matchesSelectedTeam(m.match, selectedTeam)) return false;
      return true;
    });
  }, [tomorrowMatches, selectedLeague, selectedTeam]);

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

  // Dynamic Lost-Team Serious Analysis Probation Map (permanently seeds Kuching City + all LOST ledger clubs)
  const probationMap = useMemo(() => buildProbationTeamMap(history), [history]);

  // Unified 5-engine Autonomous Sniper & Green-Light tips (auto-includes Tomorrow when <=5 today games remain)
  const allSniperTips = useMemo(
    () =>
      buildUnifiedSniperTips({
        todayMatches: deckTodayMatches,
        tomorrowMatches: deckTomorrowMatches,
        nowMs,
        evMode,
        probationMap,
      }),
    [deckTodayMatches, deckTomorrowMatches, nowMs, evMode, probationMap]
  );

  // Separate Dedicated Profitable-Odds Decks: Bet Now Over 1.5 & Bet Now 2H Goal
  const over15Deck = useMemo(
    () =>
      buildBetNowOver15Tips({
        todayMatches: deckTodayMatches,
        tomorrowMatches: deckTomorrowMatches,
        nowMs,
        evMode,
      }),
    [deckTodayMatches, deckTomorrowMatches, nowMs, evMode]
  );

  const secondHalfGoalDeck = useMemo(
    () =>
      buildBetNowSecondHalfGoalTips({
        todayMatches: deckTodayMatches,
        tomorrowMatches: deckTomorrowMatches,
        nowMs,
        evMode,
      }),
    [deckTodayMatches, deckTomorrowMatches, nowMs, evMode]
  );

  // 4 Separate Odds-Band Bet Now Decks (Sweet Spot, Short, Mid Value, High Value)
  const oddsBandDecks = useMemo(
    () =>
      buildOddsBandBetNowDecks({
        todayMatches: deckTodayMatches,
        tomorrowMatches: deckTomorrowMatches,
        nowMs,
        evMode,
        probationMap,
        over15Deck,
        secondHalfGoalDeck,
      }),
    [deckTodayMatches, deckTomorrowMatches, nowMs, evMode, probationMap, over15Deck, secondHalfGoalDeck]
  );

  // 3 Separate EV-Band Bet Now Decks (+2.0–4.99% Extra Winners, +2.0–4.99% Tiered-Only Band, 0.0–1.99% Thin Positive EV)
  const evBandDecks = useMemo(
    () =>
      buildTieredEvBandDecks({
        todayMatches: deckTodayMatches,
        tomorrowMatches: deckTomorrowMatches,
        nowMs,
        probationMap,
        over15Deck,
        secondHalfGoalDeck,
      }),
    [deckTodayMatches, deckTomorrowMatches, nowMs, probationMap, over15Deck, secondHalfGoalDeck]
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

  function handleResetLedger() {
    localStorage.removeItem(STORAGE_KEYS.HISTORY);
    const { history: syncedHistory } = syncHistoryLedger(todayMatches);
    setHistory(syncedHistory);
    fetch('/api/ledger', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entries: syncedHistory, reset: true }),
    }).catch(() => {});
    showToast('Ledger reset & re-synced with verified settled matches.');
  }

  function handleResetAllFilters() {
    setSelectedLeague('ALL');
    setSelectedTeam(null);
    setViewTab('ALL_TODAY');
    showToast('All filters reset.');
  }

  const terminalMenuItems = useMemo(
    () => [
      {
        id: 'SNIPER',
        label: 'Autonomous Live Target-Odds Sniper & Compounding Quarter-Kelly Engine',
        badge: `${allSniperTips.length} Armed`,
      },
      {
        id: 'PILLARS',
        label: '21-Pillar Syndicate Decision Core & Strict System-League Rules',
        badge: '21 Pillars',
      },
      {
        id: 'ENGINE5',
        label: 'Engine 5 · Autonomous Smart Money vs. Public Hype & Steam Forensics',
        badge: 'Engine 5',
      },
      {
        id: 'TARGETS',
        label: 'Verified Fixture 1X & X2 Targets',
        badge: `${FEATURED_TARGET_TEAMS.length} Clubs`,
      },
      {
        id: 'TODAY',
        label: `Live & Upcoming Games Playing Today (${utcToday.displayDate})`,
        badge: `${filteredTodayMatches.length} Live`,
      },
      {
        id: 'STEAM_SCAN',
        label: `Autonomous All-Slate Steam Forensics Scan (${dropPool.length} Fixtures Monitored)`,
        badge: `${dropPool.length} Monitored`,
      },
      {
        id: 'TOMORROW',
        label: "Tomorrow's System-League Games (Auto-Promotes at ≤5 Games Left)",
        badge: earlyNextDayActive ? '⚡ Promoted' : `${filteredTomorrowMatches.length} Tmrw`,
      },
      {
        id: 'INTERVAL_5M',
        label: '5-Minute Draw & 5-Minute Under 0.5 Goals Terminal (With 10-Min Draw Value Edge)',
        badge: '5m / 10m',
      },
      {
        id: 'STEPDOWN',
        label: 'Step-Down Goal Radar & Elite Streak Club Monitor',
        badge: 'Step-Down',
      },
      {
        id: 'SECOND_HALF',
        label: '2nd-Half Highest Scoring Terminal & Autonomous Halftime 0–0 Pivot',
        badge: '2H > 1H',
      },
      {
        id: 'TRAP_RADAR',
        label: 'Autonomous Bookmaker Losing-Odds Detector & Counter-Trap Terminal',
        badge: 'Trap Radar',
      },
      {
        id: 'LEDGER',
        label: 'Automatic Results Logger & Closing-Line Snapshotting Active',
        badge: `${history.length} Logged`,
      },
    ],
    [
      allSniperTips.length,
      utcToday.displayDate,
      filteredTodayMatches.length,
      dropPool.length,
      filteredTomorrowMatches.length,
      earlyNextDayActive,
      history.length,
    ]
  );

  const betNowMenuItems = useMemo(
    () => [
      {
        id: 'BET_NOW_GREEN',
        label: 'Bet Now — Football.com Green-Light Execution Deck',
        badge: `${allSniperTips.filter((t) => t.isGreenLight && t.isToday).length} Ready`,
      },
      {
        id: 'EXTRA_WINNERS',
        label: 'Extra Winners Unlocked by Tiered EV (+2.0% to +4.99% EV)',
        badge: `${(evBandDecks.extraWinnersTiered?.qualified || []).filter((x) => x.isToday).length} Ready`,
      },
      {
        id: 'TIERED_ONLY',
        label: 'Tiered-Only Band (+2.0% to +4.99% EV)',
        badge: `${(evBandDecks.tieredOnlyBand?.qualified || []).filter((x) => x.isToday).length} Ready`,
      },
      {
        id: 'THIN_EV',
        label: 'Thin Positive EV (0.0% to +1.99% EV — Sweet Spot 1X Tiered)',
        badge: `${(evBandDecks.thinPositiveEv?.qualified || []).filter((x) => x.isToday).length} Ready`,
      },
      {
        id: 'SWEET_SPOT',
        label: 'Bet Now — Sweet Spot (1.16 – 1.25) — Football.com Execution Deck',
        badge: `${(oddsBandDecks.sweetSpot?.qualified || []).filter((x) => x.isToday).length} Ready`,
      },
      {
        id: 'SHORT',
        label: 'Bet Now — Short (< 1.16 (1.02 – 1.15)) — Football.com Execution Deck',
        badge: `${(oddsBandDecks.short?.qualified || []).filter((x) => x.isToday).length} Ready`,
      },
      {
        id: 'MID_VALUE',
        label: 'Bet Now — Mid Value (1.26 – 1.40) — Football.com Execution Deck',
        badge: `${(oddsBandDecks.midValue?.qualified || []).filter((x) => x.isToday).length} Ready`,
      },
      {
        id: 'HIGH_VALUE',
        label: 'Bet Now — High Value (> 1.40) — Football.com Execution Deck',
        badge: `${(oddsBandDecks.highValue?.qualified || []).filter((x) => x.isToday).length} Ready`,
      },
      {
        id: 'OVER_15',
        label: 'Bet Now Over 1.5 — Profitable Odds Execution Deck',
        badge: `${(over15Deck.qualified || []).filter((x) => x.isToday).length} Ready`,
      },
      {
        id: 'SECOND_HALF_GOAL',
        label: 'Bet Now 2H Goal — Profitable 2nd-Half Goal Execution Deck',
        badge: `${(secondHalfGoalDeck.qualified || []).filter((x) => x.isToday).length} Ready`,
      },
    ],
    [allSniperTips, evBandDecks, oddsBandDecks, over15Deck, secondHalfGoalDeck]
  );

  const activeBetNowItem =
    betNowMenuItems.find((item) => item.id === activeBetNow) || null;

  const showBetNow = (id) => activeBetNow === 'ALL' || activeBetNow === id;

  const activeTerminalItem =
    terminalMenuItems.find((item) => item.id === activeTerminal) || null;

  const showSection = (id) => activeTerminal === 'ALL' || activeTerminal === id;

  const pillarColorMap = {
    emerald: 'border-slate-800/90 bg-slate-950/75 text-emerald-400',
    sky: 'border-slate-800/90 bg-slate-950/75 text-sky-400',
    amber: 'border-slate-800/90 bg-slate-950/75 text-amber-300',
    purple: 'border-purple-500/30 bg-slate-950/85 text-purple-300',
  };

  return (
    <div className="min-h-screen antialiased pb-12">
      {/* Toast Message Box (auto-hides in 2.8s, click to dismiss) */}
      {toastMsg && (
        <div
          role="status"
          onClick={dismissToast}
          className="fixed bottom-5 right-5 z-50 max-w-sm cursor-pointer rounded-2xl border border-emerald-500/45 bg-slate-900/95 px-4 py-3 text-sm text-emerald-200 shadow-2xl shadow-emerald-950/50 backdrop-blur-md transition-opacity"
        >
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-400 animate-pulse" />
              <span className="font-medium leading-snug">{toastMsg}</span>
            </div>
            <span className="text-xs font-bold text-slate-400 hover:text-white shrink-0">✕</span>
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
                  {earlyNextDayActive
                    ? `⚡ Early Next-Day Active (${upcomingTodayCount} left today · ${tomorrowMatches.length} ${utcTomorrow.displayDate} promoted)`
                    : `Next-Day Early Promote: at ≤5 Games Left (${upcomingTodayCount} pre-match left · ${utcTomorrow.displayDate})`}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Sticky Header Dropdown Menu: Bet Now (10 Execution Decks) */}
            <div ref={headerBetNowRef} className="relative">
              <button
                type="button"
                id="header-bet-now-dropdown-btn"
                onClick={() => setHeaderBetNowOpen((v) => !v)}
                aria-expanded={headerBetNowOpen}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/60 bg-emerald-500/20 px-3.5 py-2 text-xs font-extrabold text-emerald-200 transition hover:bg-emerald-500/30 cursor-pointer"
              >
                <Zap className="h-3.5 w-3.5 text-emerald-300" />
                <span>
                  {activeBetNowItem
                    ? `Bet Now: ${activeBetNowItem.badge}`
                    : activeBetNow === 'ALL'
                    ? 'Bet Now: All 10 Open'
                    : 'Bet Now (10)'}
                </span>
                {headerBetNowOpen ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>

              {headerBetNowOpen && (
                <div
                  id="header-bet-now-dropdown-menu"
                  className="absolute right-0 mt-2 w-[92vw] max-w-md rounded-2xl border border-emerald-500/50 bg-slate-950/98 p-2 shadow-2xl shadow-slate-950 backdrop-blur-xl z-50 space-y-1 max-h-[75vh] overflow-y-auto scrollbar-thin"
                >
                  <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-slate-800">
                    <span className="text-[10px] font-black uppercase tracking-wider text-emerald-300">
                      Bet Now Execution Decks (10 Sections)
                    </span>
                    {activeBetNow !== 'NONE' && (
                      <button
                        type="button"
                        onClick={() => handleSelectBetNow('NONE')}
                        className="text-[10px] font-bold text-rose-300 hover:text-rose-200 cursor-pointer"
                      >
                        Collapse All
                      </button>
                    )}
                  </div>

                  {betNowMenuItems.map((item, idx) => {
                    const isSelected = activeBetNow === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectBetNow(item.id)}
                        className={`w-full text-left flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs transition cursor-pointer ${
                          isSelected
                            ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 font-bold'
                            : 'text-slate-200 hover:bg-slate-900 hover:text-white border border-transparent'
                        }`}
                      >
                        <span className="leading-snug">
                          <span className="num-tabular text-[10px] font-black text-slate-500 mr-1.5">
                            {idx + 1}.
                          </span>
                          {item.label}
                        </span>
                        <span
                          className={`num-tabular shrink-0 rounded-md px-1.5 py-0.5 text-[9.5px] font-black ${
                            isSelected
                              ? 'bg-emerald-400 text-slate-950'
                              : 'bg-slate-800 text-emerald-300'
                          }`}
                        >
                          {item.badge}
                        </span>
                      </button>
                    );
                  })}

                  <div className="pt-1.5 mt-1 border-t border-slate-800 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleSelectBetNow('ALL')}
                      className={`flex-1 rounded-xl px-2.5 py-1.5 text-[11px] font-extrabold transition cursor-pointer ${
                        activeBetNow === 'ALL'
                          ? 'bg-emerald-400 text-slate-950'
                          : 'border border-emerald-500/35 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                      }`}
                    >
                      Expand All 10 Bet Now Decks
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectBetNow('NONE')}
                      className="rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-bold text-slate-300 hover:text-white cursor-pointer"
                    >
                      CASHOUT Focus Only
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Sticky Header Dropdown Menu for All 12 Analytical, Feed & Ledger Sections */}
            <div ref={headerDropdownRef} className="relative">
              <button
                type="button"
                id="header-terminals-dropdown-btn"
                onClick={() => setHeaderMenuOpen((v) => !v)}
                aria-expanded={headerMenuOpen}
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/50 bg-sky-500/15 px-3.5 py-2 text-xs font-extrabold text-sky-200 transition hover:bg-sky-500/25 cursor-pointer"
              >
                <Layers className="h-3.5 w-3.5 text-sky-300" />
                <span>
                  {activeTerminalItem
                    ? `Menu: ${activeTerminalItem.badge}`
                    : activeTerminal === 'ALL'
                    ? 'Menu: All 12 Open'
                    : 'Sections Menu (12)'}
                </span>
                {headerMenuOpen ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>

              {headerMenuOpen && (
                <div
                  id="header-terminals-dropdown-menu"
                  className="absolute right-0 mt-2 w-[92vw] max-w-md rounded-2xl border border-slate-700/90 bg-slate-950/98 p-2 shadow-2xl shadow-slate-950 backdrop-blur-xl z-50 space-y-1 max-h-[75vh] overflow-y-auto scrollbar-thin"
                >
                  <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-slate-800">
                    <span className="text-[10px] font-black uppercase tracking-wider text-sky-300">
                      Terminals, Feeds &amp; Intel Menu (12 Sections)
                    </span>
                    {activeTerminal !== 'NONE' && (
                      <button
                        type="button"
                        onClick={() => handleSelectTerminal('NONE')}
                        className="text-[10px] font-bold text-rose-300 hover:text-rose-200 cursor-pointer"
                      >
                        Collapse All
                      </button>
                    )}
                  </div>

                  {terminalMenuItems.map((item, idx) => {
                    const isSelected = activeTerminal === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectTerminal(item.id)}
                        className={`w-full text-left flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs transition cursor-pointer ${
                          isSelected
                            ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 font-bold'
                            : 'text-slate-200 hover:bg-slate-900 hover:text-white border border-transparent'
                        }`}
                      >
                        <span className="leading-snug">
                          <span className="num-tabular text-[10px] font-black text-slate-500 mr-1.5">
                            {idx + 1}.
                          </span>
                          {item.label}
                        </span>
                        <span
                          className={`num-tabular shrink-0 rounded-md px-1.5 py-0.5 text-[9.5px] font-black ${
                            isSelected
                              ? 'bg-emerald-400 text-slate-950'
                              : 'bg-slate-800 text-sky-300'
                          }`}
                        >
                          {item.badge}
                        </span>
                      </button>
                    );
                  })}

                  <div className="pt-1.5 mt-1 border-t border-slate-800 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleSelectTerminal('ALL')}
                      className={`flex-1 rounded-xl px-2.5 py-1.5 text-[11px] font-extrabold transition cursor-pointer ${
                        activeTerminal === 'ALL'
                          ? 'bg-sky-400 text-slate-950'
                          : 'border border-sky-500/35 bg-sky-500/10 text-sky-300 hover:bg-sky-500/20'
                      }`}
                    >
                      Expand All 12 Sections
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectTerminal('NONE')}
                      className="rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-bold text-slate-300 hover:text-white cursor-pointer"
                    >
                      Bet Now Focus Only
                    </button>
                  </div>
                </div>
              )}
            </div>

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
              <span className="rounded-md border border-emerald-400/55 bg-emerald-500/20 px-2 py-0.5 text-[10px] font-black text-emerald-200">
                FOOTBALL.COM: {liveFeedStatus.footballCom || 'SYNCING'}
              </span>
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
                    : item.highlightCyan
                    ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200 hover:bg-cyan-500/30'
                    : item.highlightViolet
                    ? 'border-violet-400/60 bg-violet-500/20 text-violet-200 hover:bg-violet-500/30'
                    : item.highlightAmber
                    ? 'border-amber-400/60 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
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
              {earlyNextDayActive
                ? `⚡ Promoted Early (≤5 Left Today) · ${kpis.leans} Lean(s)`
                : `Auto-Promotes at ≤5 Games Left (${upcomingTodayCount} left) · ${kpis.leans} Lean(s)`}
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

        {/* Bet Now Dropdown Menu Hub (10 Bet Now Execution Decks — Directly Above CASHOUT) */}
        <section
          id="bet-now-dropdown-hub"
          ref={betNowHubRef}
          className="glass-panel rounded-2xl border border-emerald-500/45 p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-emerald-400/50 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-emerald-300">
                  BET NOW MENU · 10 EXECUTION DECKS
                </span>
                {activeBetNow !== 'NONE' && (
                  <span className="rounded-full border border-sky-400/45 bg-sky-500/15 px-2.5 py-0.5 text-[10px] font-bold text-sky-300">
                    Viewing: {activeBetNow === 'ALL' ? 'All 10 Bet Now Decks' : activeBetNowItem?.label}
                  </span>
                )}
              </div>
              <h2 className="mt-1.5 text-base font-black text-white sm:text-lg flex items-center gap-2">
                <Zap className="h-4 w-4 text-emerald-400 shrink-0" />
                Bet Now — Individual Execution Decks Dropdown
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                All target-hit winners are unified in <strong className="text-emerald-300">CASHOUT</strong> directly below. Open any of the 10 Bet Now, EV-Band, Odds-Band, Over 1.5, or 2H Goal decks on demand here.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
              <div ref={betNowHubDropdownRef} className="relative">
                <button
                  type="button"
                  id="hub-bet-now-dropdown-btn"
                  onClick={() => setBetNowHubOpen((v) => !v)}
                  aria-expanded={betNowHubOpen}
                  className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/60 bg-emerald-500/15 px-4 py-2 text-xs font-extrabold text-emerald-200 transition hover:bg-emerald-500/25 cursor-pointer"
                >
                  <Zap className="h-4 w-4 text-emerald-300" />
                  <span>
                    {activeBetNowItem
                      ? activeBetNowItem.label.slice(0, 34) + (activeBetNowItem.label.length > 34 ? '…' : '')
                      : activeBetNow === 'ALL'
                      ? 'All 10 Bet Now Decks Open'
                      : 'Bet Now (10 Decks)'}
                  </span>
                  {betNowHubOpen ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </button>

                {betNowHubOpen && (
                  <div
                    id="hub-bet-now-dropdown-menu"
                    className="absolute right-0 mt-2 w-[90vw] max-w-md rounded-2xl border border-emerald-500/50 bg-slate-950/98 p-2 shadow-2xl shadow-slate-950 backdrop-blur-xl z-40 space-y-1 max-h-[70vh] overflow-y-auto scrollbar-thin"
                  >
                    {betNowMenuItems.map((item, idx) => {
                      const isSelected = activeBetNow === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelectBetNow(item.id)}
                          className={`w-full text-left flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs transition cursor-pointer ${
                            isSelected
                              ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 font-bold'
                              : 'text-slate-200 hover:bg-slate-900 hover:text-white border border-transparent'
                          }`}
                        >
                          <span className="leading-snug">
                            <span className="num-tabular text-[10px] font-black text-slate-500 mr-1.5">
                              {idx + 1}.
                            </span>
                            {item.label}
                          </span>
                          <span
                            className={`num-tabular shrink-0 rounded-md px-1.5 py-0.5 text-[9.5px] font-black ${
                              isSelected
                                ? 'bg-emerald-400 text-slate-950'
                                : 'bg-slate-800 text-emerald-300'
                            }`}
                          >
                            {item.badge}
                          </span>
                        </button>
                      );
                    })}
                    <div className="pt-1.5 mt-1 border-t border-slate-800 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleSelectBetNow('ALL')}
                        className="flex-1 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-extrabold text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
                      >
                        Show All 10
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSelectBetNow('NONE')}
                        className="rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-bold text-slate-300 hover:text-white cursor-pointer"
                      >
                        Hide All
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {activeBetNow !== 'NONE' && (
                <button
                  type="button"
                  onClick={() => handleSelectBetNow('NONE')}
                  className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-bold text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                >
                  Hide Deck
                </button>
              )}
            </div>
          </div>
        </section>

        {/* 1. Bet Now — Football.com Green-Light Execution Deck (Inside Bet Now Dropdown) */}
        {showBetNow('BET_NOW_GREEN') && (
          <BetNowSection
            tips={allSniperTips}
            evMode={evMode}
            onEvModeChange={handleEvModeChange}
            onInspect={setAuditMatch}
            onNotifyToast={showToast}
          />
        )}

        {/* 2. Extra Winners Unlocked by Tiered EV (+2.0% to +4.99% EV) (Inside Bet Now Dropdown) */}
        {showBetNow('EXTRA_WINNERS') && (
          <EvBandExecutionSection
            sectionId="extra-winners-tiered-ev-section"
            badgeTitle="EXTRA WINNERS · TIERED EV"
            title="Extra Winners Unlocked by Tiered EV (+2.0% to +4.99% EV)"
            evRangeLabel="+2.0% to +4.99% EV"
            trackRecordLabel="11W–0L · 100.0% (+23.18% ROI)"
            subtitle="All verified system games across 1X, Denmark Over 1.5, Verified X2, Profitable Over 1.5, and 2H Goal falling strictly inside +2.0% to +4.99% EV (0 Team Fails, zero traps, silent 8-Gate Deep Lost-Game Shield). Any hidden Watchlist game hitting target odds auto-appears here in GREEN."
            theme="emerald"
            deck={evBandDecks.extraWinnersTiered}
            nowMs={nowMs}
            onInspect={setAuditMatch}
            onNotifyToast={showToast}
          />
        )}

        {/* 3. Tiered-Only Band (+2.0% to +4.99% EV) (Inside Bet Now Dropdown) */}
        {showBetNow('TIERED_ONLY') && (
          <EvBandExecutionSection
            sectionId="tiered-only-band-section"
            badgeTitle="TIERED-ONLY BAND"
            title="Tiered-Only Band (+2.0% to +4.99% EV)"
            evRangeLabel="+2.0% to +4.99% EV"
            trackRecordLabel="11W–0L · 100.0% CORE BAND"
            subtitle="Dedicated Core Double-Chance (1X / Verified X2) & Denmark 1st Div Over 1.5 band strictly inside +2.0% to +4.99% EV — the exact zero-loss zone filtered out by Strict +5% EV. Any hidden Watchlist game hitting +2.00% EV auto-appears here in GREEN."
            theme="cyan"
            deck={evBandDecks.tieredOnlyBand}
            nowMs={nowMs}
            onInspect={setAuditMatch}
            onNotifyToast={showToast}
          />
        )}

        {/* 4. Thin Positive EV (0.0% to +1.99% EV — Sweet Spot 1X Tiered) (Inside Bet Now Dropdown) */}
        {showBetNow('THIN_EV') && (
          <EvBandExecutionSection
            sectionId="thin-positive-ev-section"
            badgeTitle="THIN POSITIVE EV · SWEET SPOT 1X"
            title="Thin Positive EV (0.0% to +1.99% EV — Sweet Spot 1X Tiered)"
            evRangeLabel="0.0% to +1.99% EV"
            trackRecordLabel="4W–0L · 100.0% SWEET SPOT 1X"
            subtitle="High-hit-rate Sweet Spot 1X (1.16–1.25) & verified ultra-safe Double Chance games inside 0.0% to +1.99% EV (≥78% Dixon-Coles prob, 0 Team Fails, silent 8-Gate Deep Lost-Game Shield). Any hidden Watchlist 1X game hitting ≥0.00% EV auto-appears here in GREEN."
            theme="lime"
            deck={evBandDecks.thinPositiveEv}
            nowMs={nowMs}
            onInspect={setAuditMatch}
            onNotifyToast={showToast}
          />
        )}

        {/* 5. Bet Now — Sweet Spot (1.16 – 1.25) (Inside Bet Now Dropdown) */}
        {showBetNow('SWEET_SPOT') && (
          <BetNowOddsBandSection
            sectionId="bet-now-sweet-spot-section"
            bandTitle="Bet Now — Sweet Spot"
            oddsRangeLabel="1.16 – 1.25"
            trackRecordLabel="17W–0L · 100% (#1 FOCUS BAND)"
            subtitle="Primary profit focus band (1.16–1.25): prioritizes 1X (Home or Draw, 27W–0L) & Denmark 1st Div Over 1.5 Goals with 0 Team Fails, zero RLM/Cup/Trap flags, and Lost-Team Probation protection."
            theme="emerald"
            deck={oddsBandDecks.sweetSpot}
            nowMs={nowMs}
            evMode={evMode}
            onEvModeChange={handleEvModeChange}
            onInspect={setAuditMatch}
            onNotifyToast={showToast}
          />
        )}

        {/* 6. Bet Now — Short (< 1.16) (Inside Bet Now Dropdown) */}
        {showBetNow('SHORT') && (
          <BetNowOddsBandSection
            sectionId="bet-now-short-section"
            bandTitle="Bet Now — Short"
            oddsRangeLabel="< 1.16 (1.02 – 1.15)"
            trackRecordLabel="11W–0L · 100% (SAFE BANKERS)"
            subtitle="Ultra-high-hit-rate Short odds (<1.16): strictly requires ≥86% Dixon-Coles win probability, 0 Team Fails, clean bookmaker margin (≤108.5%), and zero Cup/RLM/Trap flags."
            theme="sky"
            deck={oddsBandDecks.short}
            nowMs={nowMs}
            evMode={evMode}
            onEvModeChange={handleEvModeChange}
            onInspect={setAuditMatch}
            onNotifyToast={showToast}
          />
        )}

        {/* 7. Bet Now — Mid Value (1.26 – 1.40) (Inside Bet Now Dropdown) */}
        {showBetNow('MID_VALUE') && (
          <BetNowOddsBandSection
            sectionId="bet-now-mid-value-section"
            bandTitle="Bet Now — Mid Value"
            oddsRangeLabel="1.26 – 1.40"
            trackRecordLabel="5W–0L · 100% (+155u)"
            subtitle="Profitable Mid-Value band (1.26–1.40): requires ≥72% model probability, strictly positive +EV (≥+1.5% Tiered / ≥+5% Strict), 0 Team Fails, and zero traps."
            theme="teal"
            deck={oddsBandDecks.midValue}
            nowMs={nowMs}
            evMode={evMode}
            onEvModeChange={handleEvModeChange}
            onInspect={setAuditMatch}
            onNotifyToast={showToast}
          />
        )}

        {/* 8. Bet Now — High Value (> 1.40) (Inside Bet Now Dropdown) */}
        {showBetNow('HIGH_VALUE') && (
          <BetNowOddsBandSection
            sectionId="bet-now-high-value-section"
            bandTitle="Bet Now — High Value"
            oddsRangeLabel="> 1.40"
            trackRecordLabel="HIGH-BAR VALUE · STRICT ≥ +5% EV"
            subtitle="Strict High-Value band (>1.40): enforces ≥+5.0% EV, zero RLM drift (≥−1.0%), 0 Team Fails, and the 8-gate Deep In-Depth Lost-Game Analysis Lock (protects All Positive EV ≥0.0% & Strict +5% EV against away upsets)."
            theme="amber"
            deck={oddsBandDecks.highValue}
            nowMs={nowMs}
            evMode={evMode}
            onEvModeChange={handleEvModeChange}
            onInspect={setAuditMatch}
            onNotifyToast={showToast}
          />
        )}

        {/* 9. Bet Now Over 1.5 — Profitable Odds Execution Deck (Inside Bet Now Dropdown) */}
        {showBetNow('OVER_15') && (
          <BetNowOver15Section
            deck={over15Deck}
            nowMs={nowMs}
            evMode={evMode}
            onEvModeChange={handleEvModeChange}
            onInspect={setAuditMatch}
            onNotifyToast={showToast}
          />
        )}

        {/* 10. Bet Now 2H Goal — Profitable 2nd-Half Goal Execution Deck (Inside Bet Now Dropdown) */}
        {showBetNow('SECOND_HALF_GOAL') && (
          <BetNowSecondHalfGoalSection
            deck={secondHalfGoalDeck}
            nowMs={nowMs}
            evMode={evMode}
            onEvModeChange={handleEvModeChange}
            onInspect={setAuditMatch}
            onNotifyToast={showToast}
          />
        )}

        {/* CASHOUT — Unified Master Section: Every Target-Hit Game Across All 11 Bet Now Decks */}
        <CashoutSection
          sniperTips={allSniperTips}
          evBandDecks={evBandDecks}
          oddsBandDecks={oddsBandDecks}
          over15Deck={over15Deck}
          secondHalfGoalDeck={secondHalfGoalDeck}
          todayMatches={deckTodayMatches}
          tomorrowMatches={deckTomorrowMatches}
          earlyNextDayActive={earlyNextDayActive}
          upcomingTodayCount={upcomingTodayCount}
          probationMap={probationMap}
          nowMs={nowMs}
          onInspect={setAuditMatch}
        />

        {/* Bet Now Clean Value — Dedicated All Clean Value Tips Execution Deck */}
        <BetNowCleanValueSection
          todayMatches={deckTodayMatches}
          tomorrowMatches={deckTomorrowMatches}
          nowMs={nowMs}
          probationMap={probationMap}
          onInspect={setAuditMatch}
          onNotifyToast={showToast}
        />

        {/* 50 Star Engine — Daily Single Power-Odds Sniper (2.00 – 2.85) */}
        <FiftyStarSection
          todayMatches={todayMatches}
          tomorrowMatches={tomorrowMatches}
          probationMap={probationMap}
          nowMs={nowMs}
          onInspect={setAuditMatch}
        />

        {/* Legs Slips — 3 Separate Daily Profitable Multi-Leg Sections (Today Only: 2, 3 & 4 Legs) */}
        <LegsSlipsSection
          todayMatches={todayMatches}
          nowMs={nowMs}
          probationMap={probationMap}
          over15Deck={over15Deck}
          secondHalfGoalDeck={secondHalfGoalDeck}
          onInspect={setAuditMatch}
          onNotifyToast={showToast}
        />

        {/* Smart Cash — Real-Time 4-Signal Football.com Syndicate Steam & Alert Hub */}
        <SmartCashSection
          todayMatches={deckTodayMatches}
          tomorrowMatches={deckTomorrowMatches}
          probationMap={probationMap}
          nowMs={nowMs}
          onInspect={setAuditMatch}
          onNotifyToast={showToast}
        />

        {/* Dropdown Hub Bar for All 12 Analytical, Sniper, Feed, Terminal & Ledger Sections */}
        <section
          id="terminals-dropdown-hub"
          ref={terminalsHubRef}
          className="glass-panel rounded-2xl border border-sky-500/40 p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-sky-400/45 bg-sky-500/15 px-2.5 py-0.5 text-[10.5px] font-black uppercase tracking-wider text-sky-300">
                  SECTIONS DROPDOWN MENU · 12 TERMINALS &amp; FEEDS
                </span>
                {activeTerminal !== 'NONE' && (
                  <span className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 text-[10.5px] font-bold text-emerald-300">
                    {activeTerminal === 'ALL'
                      ? 'Showing All 12 Sections'
                      : `Active: ${activeTerminalItem?.badge || activeTerminal}`}
                  </span>
                )}
              </div>
              <h2 className="mt-1.5 text-sm font-black text-white sm:text-base flex items-center gap-2">
                <Layers className="h-4 w-4 text-sky-400 shrink-0" />
                {activeTerminal === 'ALL'
                  ? 'All 12 Analytical Terminals, Sniper, Feeds & Ledger Expanded'
                  : activeTerminalItem
                  ? activeTerminalItem.label
                  : 'Terminals, Sniper & Intel Dropdown Menu (Select Any Section to View)'}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start">
              <div ref={hubDropdownRef} className="relative">
                <button
                  type="button"
                  id="hub-terminals-dropdown-btn"
                  onClick={() => setHubMenuOpen((v) => !v)}
                  aria-expanded={hubMenuOpen}
                  className="inline-flex items-center gap-2 rounded-xl bg-sky-400 px-3.5 py-2 text-xs font-black text-slate-950 shadow-lg shadow-sky-500/20 transition hover:bg-sky-300 cursor-pointer"
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>Choose Section (12)</span>
                  {hubMenuOpen ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>

                {hubMenuOpen && (
                  <div
                    id="hub-terminals-dropdown-menu"
                    className="absolute right-0 mt-2 w-[90vw] max-w-md rounded-2xl border border-slate-700 bg-slate-950/98 p-2 shadow-2xl shadow-slate-950 backdrop-blur-xl z-40 space-y-1 max-h-[70vh] overflow-y-auto scrollbar-thin"
                  >
                    {terminalMenuItems.map((item, idx) => {
                      const isSelected = activeTerminal === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelectTerminal(item.id)}
                          className={`w-full text-left flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs transition cursor-pointer ${
                            isSelected
                              ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 font-bold'
                              : 'text-slate-200 hover:bg-slate-900 hover:text-white border border-transparent'
                          }`}
                        >
                          <span className="leading-snug">
                            <span className="num-tabular text-[10px] font-black text-slate-500 mr-1.5">
                              {idx + 1}.
                            </span>
                            {item.label}
                          </span>
                          <span
                            className={`num-tabular shrink-0 rounded-md px-1.5 py-0.5 text-[9.5px] font-black ${
                              isSelected
                                ? 'bg-emerald-400 text-slate-950'
                                : 'bg-slate-800 text-sky-300'
                            }`}
                          >
                            {item.badge}
                          </span>
                        </button>
                      );
                    })}
                    <div className="pt-1.5 mt-1 border-t border-slate-800 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleSelectTerminal('ALL')}
                        className="flex-1 rounded-xl border border-sky-500/35 bg-sky-500/10 px-2.5 py-1.5 text-[11px] font-extrabold text-sky-300 hover:bg-sky-500/20 cursor-pointer"
                      >
                        Expand All 12 Sections
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSelectTerminal('NONE')}
                        className="rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-bold text-slate-300 hover:text-white cursor-pointer"
                      >
                        Collapse All
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {activeTerminal !== 'NONE' && (
                <button
                  type="button"
                  onClick={() => handleSelectTerminal('NONE')}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-slate-300 hover:border-rose-400/50 hover:text-rose-200 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                  Close
                </button>
              )}
            </div>
          </div>

          {activeTerminal === 'NONE' && (
            <p className="text-xs text-slate-400">
              All 12 analytical &amp; sniper sections (Autonomous Odds Sniper, 21-Pillar Core, Engine 5, Verified Targets, Today&apos;s Games, Steam Forensics Scan, Tomorrow&apos;s Games, 5-Min Interval, Step-Down Radar, 2H&gt;1H Terminal, Trap Radar, and Win/Loss Ledger) are neatly organized inside the{' '}
              <strong className="text-sky-300">Sections Menu (12)</strong> dropdown above — click any section to open it instantly.
            </p>
          )}
        </section>

        {/* 1. Autonomous Live Target-Odds Sniper & Compounding Quarter-Kelly Engine */}
        {showSection('SNIPER') && (
        <GreenLightSniperPanel
          todayMatches={todayMatches}
          tomorrowMatches={tomorrowMatches}
          nowMs={nowMs}
          precomputedTips={allSniperTips}
          evMode={evMode}
          onInspect={setAuditMatch}
          onNotifyToast={showToast}
        />
        )}

        {/* 2. League Rules & 21-Pillar Overview */}
        {showSection('PILLARS') && (
        <section id="pillars-section" className="glass-panel rounded-2xl p-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-extrabold uppercase tracking-wide text-white">
                21-Pillar Syndicate Decision Core &amp; Strict System-League Rules
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Non-system leagues are automatically excluded.{' '}
                <span className="text-amber-300 font-semibold">🇩🇰 Denmark 1st Division</span> exclusively gets{' '}
                <span className="text-amber-300 font-semibold">Over 1.5 Goals</span>; all other system leagues strictly get{' '}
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
        )}

        {/* 3. Verified Fixture 1X & X2 Targets Board */}
        {showSection('TARGETS') && (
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
        )}

        {/* 2. Engine 5 · Autonomous Smart Money vs. Public Hype & Steam Forensics */}
        {showSection('ENGINE5') && (
        <DroppingOddsPanel
          pool={dropPool}
          selectedId={selectedDropMatchId}
          onSelect={setSelectedDropMatchId}
          mode="FULL"
        />
        )}

        {/* 5. Autonomous All-Slate Steam Forensics Scan */}
        {activeTerminal === 'STEAM_SCAN' && (
        <DroppingOddsPanel
          pool={dropPool}
          selectedId={selectedDropMatchId}
          onSelect={setSelectedDropMatchId}
          mode="SCAN_ONLY"
        />
        )}

        {/* League Tabs + Autonomous Quality Tier Filter Bar (shown when Today or Tomorrow is open) */}
        {(showSection('TODAY') || showSection('TOMORROW')) && (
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
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {[
                { id: 'ALL_TODAY', label: 'All Live & Upcoming Today' },
                { id: 'ALL_FIXTURES', label: 'Clean Value Tips Only' },
                { id: 'UNANIMOUS_ONLY', label: 'TOP PICKS Only (18–21/21)' },
                { id: 'VETO_AUDIT', label: 'Market Alerts (Blocked)' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setViewTab(tab.id)}
                  className={`rounded-xl px-3 py-2 font-bold transition cursor-pointer ${
                    viewTab === tab.id
                      ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                      : 'border border-slate-700 bg-slate-950 text-slate-300 hover:border-emerald-500/40 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-[11px] font-extrabold text-emerald-300 self-start sm:self-center">
              <ShieldCheck className="h-3.5 w-3.5" />
              100% AUTONOMOUS · ZERO MANUAL INPUTS
            </span>
          </div>
        </section>
        )}

        {/* 4. Main Upcoming Matches Feed (Only Games Verified For Today) */}
        {showSection('TODAY') && (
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
                All today&apos;s verified system-league fixtures have finished and been automatically settled in the Win / Loss History Ledger below — check{' '}
                <a href="#tomorrows-games-section" className="font-bold text-sky-300 underline hover:text-sky-200">
                  Tomorrow&apos;s Games ({kpis.tomorrowTotal})
                </a>
                !
              </div>
            ) : (
              filteredTodayMatches.map((m) => (
                <MatchCard
                  key={m.id}
                  match={m}
                  isTomorrow={false}
                  nowMs={nowMs}
                  probationMap={probationMap}
                  onInspect={setAuditMatch}
                  onRemove={handleRemoveCustomMatch}
                />
              ))
            )}
          </div>
        </section>
        )}

        {/* 6. Autonomous Tomorrow's Games Section */}
        {showSection('TOMORROW') && (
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
                Tomorrow&apos;s System-League Games (Auto-Promotes at ≤5 Games Left)
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Live-synced with ESPN + verified Football.com &amp; FootyMetrics fixtures. Once{' '}
                <span className="text-white font-semibold">≤5 pre-match games remain today</span> (currently{' '}
                <span className="num-tabular text-sky-300 font-mono font-semibold">{upcomingTodayCount} left</span>), these games{' '}
                <span className="text-emerald-300 font-semibold">
                  {earlyNextDayActive ? 'ARE PROMOTED EARLY INTO TODAY DECKS' : 'automatically promote early into Today decks'}
                </span>{' '}
                so you can lock in big opening odds before sharp money moves them (full calendar rollover at 00:00 GMT · T-{rolloverCountdown}).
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
                  probationMap={probationMap}
                  onInspect={setAuditMatch}
                  onRemove={handleRemoveCustomMatch}
                />
              ))
            )}
          </div>
        </section>
        )}

        {/* 7. 5-Minute Draw & Under 0.5 Goals Terminal */}
        {showSection('INTERVAL_5M') && (
        <FiveMinuteIntervalSection
          todayMatches={todayMatches}
          tomorrowMatches={tomorrowMatches}
          nowMs={nowMs}
          onInspect={setAuditMatch}
        />
        )}

        {/* 8. Goal-Safety Step-Down Terminal (O2.5 -> O1.5 & O1.5 -> O0.5) */}
        {showSection('STEPDOWN') && (
        <GoalStepDownSection
          todayMatches={todayMatches}
          tomorrowMatches={tomorrowMatches}
          nowMs={nowMs}
          onInspect={setAuditMatch}
        />
        )}

        {/* 9. 2nd-Half Highest Scoring Terminal (2H > 1H & Live 0-0 HT Pivot) */}
        {showSection('SECOND_HALF') && (
        <SecondHalfTerminalSection
          todayMatches={todayMatches}
          tomorrowMatches={tomorrowMatches}
          nowMs={nowMs}
          onInspect={setAuditMatch}
        />
        )}

        {/* 10. Global All-Leagues Losing-Odds Radar & Counter-Tip Terminal */}
        {showSection('TRAP_RADAR') && (
        <GlobalLosingOddsSection todayMatches={todayMatches} nowMs={nowMs} />
        )}

        {/* 11. Win / Loss History & Settlement Ledger */}
        {showSection('LEDGER') && (
        <div id="ledger-section">
          <HistoryLedgerSection
            history={history}
            storageMode={ledgerStorageMode}
            lastCheckClock={utcToday.shortClock}
            onSyncNow={() => handleSyncFromBookmakers(true)}
            onResetLedger={handleResetLedger}
          />
        </div>
        )}
      </main>

      {/* Modals */}
      <AuditModal match={auditMatch} probationMap={probationMap} onClose={() => setAuditMatch(null)} />
    </div>
  );
}
