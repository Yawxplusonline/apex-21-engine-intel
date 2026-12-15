// Real-time live football data aggregator & 10-signal quant enricher:
// - ESPN Live Scoreboards + Standings + Match Summaries (real last-5 rest hours, venues, lineups, referees)
// - Live Open-Meteo Weather & Elevation, Haversine Travel km, Google News RSS Off-Pitch/Injury Scanner
// - Optional silent server-side API-Football v3 (all 17 leagues) & The Odds API (Pinnacle sharp benchmark)

import { fetchApiFootballForDate, fetchPinnacleSharpOdds } from './providers.js';
import { enrichMatchWithAllSignals } from './signals.js';
import { VERIFIED_TODAY_SYSTEM_SLATE, VERIFIED_TOMORROW_SYSTEM_SLATE } from '../src/engine/constants.js';

const ALL_VERIFIED_FALLBACK = [...VERIFIED_TODAY_SYSTEM_SLATE, ...VERIFIED_TOMORROW_SYSTEM_SLATE];

const SYSTEM_ESPN_SLUGS = [
  { slug: 'all', defaultLeague: null },
  { slug: 'den.2', defaultLeague: 'denmark2', label: 'Denmark 1st Division' },
  { slug: 'arg.1', defaultLeague: 'argentina', label: 'Argentina Liga Profesional' },
  { slug: 'rsa.1', defaultLeague: 'southafrica', label: 'South African PSL' },
  { slug: 'gha.1', defaultLeague: 'ghana', label: 'Ghana Premier League' },
  { slug: 'caf.confed', defaultLeague: 'cafcc', label: 'CAF Confederation Cup' },
  { slug: 'ita.coppa_italia', defaultLeague: 'verified', label: 'Verified Targets · Coppa Italia' },
];

const STANDINGS_SLUGS = [
  'ger.1', 'ita.1', 'eng.1', 'esp.1', 'fra.1', 'arg.1', 'rsa.1', 'gha.1',
  'eng.2', 'eng.3', 'ned.1', 'por.1', 'jpn.1', 'sco.1', 'tur.1', 'bel.1', 'gre.1',
];

const VERIFIED_TARGET_PATTERNS = [
  'manchester city', 'barcelona', 'real madrid', 'liverpool', 'arsenal',
  'inter milan', 'internazionale', 'bayern munich', 'bayern münchen',
  'bayer leverkusen', 'paris saint-germain', 'psg', 'atlético madrid', 'atletico madrid',
  'juventus', 'atalanta', 'sporting cp', 'benfica', 'porto',
  'psv eindhoven', 'feyenoord', 'borussia dortmund', 'rb leipzig', 'napoli',
  'as roma', 'ac milan', 'aston villa', 'newcastle united', 'chelsea', 'tottenham',
  // Elite Streak Clubs & Goal-Safety Step-Down Clubs
  'lazio', 'galatasaray', 'al-hilal', 'al hilal', 'panathinaikos',
  'vaduz', 'liefering', 'augsburg', 'al sadd', 'maccabi haifa', 'petah tikva',
  'viking', 'kongsvinger', 'hoffenheim', 'fiorentina', 'sassuolo', 'torino',
  'brentford', 'brighton', 'hearts', 'heart of midlothian', 'strasbourg', 'le mans',
  // 2nd-Half Highest Scoring (2H > 1H) Verified 11 Anchor Clubs (Exeter City excluded)
  'gamba osaka', 'milton keynes', 'mk dons', 'leuven', 'oh leuven', 'monaco',
  'union berlin', 'st. pauli', 'st pauli', 'nantes', 'vissel kobe', 'sevilla',
  // African, South American & Asian Verified Clubs
  'al ahly', 'mamelodi sundowns', 'esperance tunis', 'rs berkane', 'pyramids',
  'orlando pirates', 'far rabat', 'raja casablanca', 'wydad', 'usm alger',
  'cr belouizdad', 'mc alger', 'river plate', 'boca juniors', 'racing club',
  'estudiantes', 'velez sarsfield', 'persepolis', 'esteghlal', 'sepahan', 'tractor',
];

const TEAM_CANONICAL_MAP = [
  [/^internazionale$/i, 'Inter Milan'],
  [/^bayern m[uü]nchen$/i, 'FC Bayern Munich'],
  [/^bayern munich$/i, 'FC Bayern Munich'],
  [/^hertha berlin$/i, 'Hertha BSC'],
  [/^douanes$/i, 'AS Douanes Nouakchott'],
];

function canonicalTeamName(name) {
  let clean = String(name || '').trim();
  for (const [re, replacement] of TEAM_CANONICAL_MAP) {
    if (re.test(clean)) return replacement;
  }
  return clean;
}

function teamKey(name) {
  return canonicalTeamName(name)
    .toLowerCase()
    .replace(/\b(fc|sc|ac|cf|cd|as|cr|ir|usm|js|mc|bsc|ik|if)\b/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function normalizeMatchKey(matchStr, isoDate) {
  const norm = String(matchStr || '')
    .toLowerCase()
    .replace(/\binternazionale\b/g, 'inter milan')
    .replace(/\bbayern m[uü]nchen\b/g, 'bayern munich')
    .replace(/\bhertha berlin\b/g, 'hertha')
    .replace(/\bhertha bsc\b/g, 'hertha')
    .replace(/\b(fc|sc|ac|cf|cd|as|cr|ir|usm|js|mc|bsc|ik|if|nouakchott)\b/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  return `${isoDate}::${norm}`;
}

function americanToDecimal(rawOdds) {
  if (rawOdds === null || rawOdds === undefined) return null;
  const n = Number(String(rawOdds).replace(/[^0-9.+-]/g, ''));
  if (!Number.isFinite(n) || n === 0) return null;
  if (n > 0 && n < 50 && String(rawOdds).includes('.')) {
    return Number(n.toFixed(2));
  }
  if (n > 0) return Number((1 + n / 100).toFixed(2));
  return Number((1 + 100 / Math.abs(n)).toFixed(2));
}

function formToPpg(formStr) {
  const chars = String(formStr || '').toUpperCase().replace(/[^WDL]/g, '').split('');
  if (!chars.length) return null;
  const pts = chars.reduce((acc, c) => acc + (c === 'W' ? 3 : c === 'D' ? 1 : 0), 0);
  return Number((pts / chars.length).toFixed(2));
}

function isTargetClub(name) {
  const lower = String(name || '').toLowerCase();
  if (/\b(u17|u18|u19|u20|u21|u23|women|femenino|femminile)\b/i.test(lower)) return false;
  return VERIFIED_TARGET_PATTERNS.some((p) => lower.includes(p));
}

function detectSystemLeague(slugHint, leagueName, homeName, awayName) {
  const hay = `${slugHint || ''} ${leagueName || ''}`.toLowerCase();
  if (hay.includes('den.2') || hay.includes('danish 1. division') || hay.includes('denmark 1st') || hay.includes('first division')) return { id: 'denmark2', label: 'Denmark 1st Division' };
  if (hay.includes('arg.1') || hay.includes('liga profesional')) return { id: 'argentina', label: 'Argentina Liga Profesional' };
  if (hay.includes('primera nacional')) return { id: 'argentina_nac', label: 'Argentina Primera Nacional' };
  if (hay.includes('rsa.1') || hay.includes('south african') || hay.includes('betway premiership')) return { id: 'southafrica', label: 'South African PSL' };
  if (hay.includes('gha.1') || hay.includes('ghana')) return { id: 'ghana', label: 'Ghana Premier League' };
  if (hay.includes('caf.confed') || hay.includes('confederation cup')) return { id: 'cafcc', label: 'CAF Confederation Cup' };
  if (hay.includes('afcon') || hay.includes('africa cup of nations')) return { id: 'afcon', label: 'AFCON 2027' };
  if (hay.includes('morocco') || hay.includes('botola')) return { id: 'morocco', label: 'Morocco Botola Pro' };
  if (hay.includes('ethiopia')) return { id: 'ethiopia', label: 'Ethiopian Premier League' };
  if (hay.includes('iran') || hay.includes('persian gulf')) return { id: 'iran', label: 'Iran Persian Gulf Pro League' };
  if (hay.includes('afc champions league two') || hay.includes('afc.cup')) return { id: 'afc2', label: 'AFC Champions League Two' };
  if (hay.includes('egypt')) return { id: 'egypt', label: 'Egypt Premier League' };
  if (hay.includes('algeria')) return { id: 'algeria', label: 'Algeria Ligue 1' };
  if (hay.includes('senegal')) return { id: 'senegal', label: 'Senegal Ligue 1' };
  if (hay.includes('mali')) return { id: 'mali', label: 'Mali Première Division' };
  if (hay.includes('kenya')) return { id: 'kenya', label: 'Kenya Premier League' };

  if (isTargetClub(homeName) || isTargetClub(awayName)) {
    const compTag = leagueName ? `Verified 1X & X2 Targets · ${leagueName}` : 'Verified 1X & X2 Targets';
    return { id: 'verified', label: compTag };
  }
  return null;
}

function getUtcDateParts(dayOffset = 0, nowMs = Date.now()) {
  const d = new Date(nowMs + dayOffset * 86400000);
  const isoDate = d.toISOString().slice(0, 10);
  const compactDate = isoDate.replace(/-/g, '');
  const displayDate = d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  });
  return { isoDate, compactDate, displayDate };
}

// --- Standings Cache (15 min TTL) ---
let standingsCache = { fetchedAt: 0, byTeam: new Map() };

async function getTeamStandingsMap() {
  if (Date.now() - standingsCache.fetchedAt < 15 * 60000 && standingsCache.byTeam.size > 0) {
    return standingsCache.byTeam;
  }

  const byTeam = new Map();
  await Promise.allSettled(
    STANDINGS_SLUGS.map(async (slug) => {
      const res = await fetch(
        `https://site.api.espn.com/apis/v2/sports/soccer/${slug}/standings`,
        { signal: AbortSignal.timeout(6000) }
      );
      if (!res.ok) return;
      const json = await res.json();
      const entries = json.children?.[0]?.standings?.entries || [];
      for (const entry of entries) {
        const name = entry.team?.displayName || entry.team?.name;
        if (!name) continue;
        const statMap = {};
        for (const st of entry.stats || []) {
          statMap[st.abbreviation || st.name] = Number(st.value);
        }
        const gp = statMap.GP || statMap.gamesPlayed || 0;
        const gf = statMap.F ?? statMap.pointsFor ?? 0;
        const ga = statMap.A ?? statMap.pointsAgainst ?? 0;
        const pts = statMap.P ?? statMap.points ?? 0;
        const wins = statMap.W ?? statMap.wins ?? 0;
        const draws = statMap.D ?? statMap.T ?? statMap.ties ?? 0;
        const losses = statMap.L ?? statMap.losses ?? 0;
        const rank = statMap.R ?? statMap.rank ?? null;
        if (gp > 0) {
          byTeam.set(teamKey(name), {
            gp,
            wins,
            draws,
            losses,
            rank: Number.isFinite(rank) ? rank : null,
            leagueLossRate: Number((losses / gp).toFixed(3)),
            points: pts,
            gfPerGame: Number((gf / gp).toFixed(2)),
            gaPerGame: Number((ga / gp).toFixed(2)),
            ppg: Number((pts / gp).toFixed(2)),
          });
        }
      }
    })
  );

  if (byTeam.size > 0) {
    standingsCache = { fetchedAt: Date.now(), byTeam };
  }
  return standingsCache.byTeam;
}

// --- Match Summary Cache (5 min TTL) for Rest Hours, Last-5 GF/GA, Venue, Referee, Lineups ---
const summaryCache = new Map();

function parseLastFiveStats(events = [], kickoffIso) {
  if (!Array.isArray(events) || events.length === 0) return {};
  const koMs = Date.parse(kickoffIso);
  let latestMs = 0;
  let totalGf = 0;
  let totalGa = 0;
  let counted = 0;
  let wins = 0;
  let draws = 0;
  let losses = 0;
  const formLetters = [];

  for (const ev of events.slice(0, 5)) {
    const dtMs = Date.parse(ev.gameDate || '');
    if (!Number.isNaN(dtMs) && dtMs < koMs && dtMs > latestMs) {
      latestMs = dtMs;
    }
    const res = String(ev.gameResult || '').toUpperCase();
    if (res === 'W' || res === 'D' || res === 'L') {
      formLetters.push(res);
      if (res === 'W') wins += 1;
      else if (res === 'D') draws += 1;
      else losses += 1;
    }
    const m = String(ev.score || '').match(/(\d+)\s*[-:]\s*(\d+)/);
    if (m) {
      const a = parseInt(m[1], 10);
      const b = parseInt(m[2], 10);
      let gf = a;
      let ga = b;
      if (res === 'W' && a < b) {
        gf = b;
        ga = a;
      } else if (res === 'L' && a > b) {
        gf = b;
        ga = a;
      }
      totalGf += gf;
      totalGa += ga;
      counted += 1;
    }
  }

  const restHours =
    latestMs > 0 && !Number.isNaN(koMs)
      ? Math.max(24, Math.min(360, Math.round((koMs - latestMs) / 3600000)))
      : null;

  const formCount = wins + draws + losses;
  const recentPpg = formCount > 0 ? Number(((wins * 3 + draws) / formCount).toFixed(2)) : null;

  return {
    restHours,
    l5GfPerGame: counted > 0 ? Number((totalGf / counted).toFixed(2)) : null,
    l5GaPerGame: counted > 0 ? Number((totalGa / counted).toFixed(2)) : null,
    recentForm: formLetters.join(''),
    recentPpg,
    recentWins: wins,
    recentDraws: draws,
    recentLosses: losses,
  };
}

function parseSeasonSeriesH2H(seasonseries = [], homeName = '', awayName = '') {
  if (!Array.isArray(seasonseries) || seasonseries.length === 0) return null;
  const h2hEntry =
    seasonseries.find((x) => /head-to-head/i.test(String(x?.type || x?.seriesLabel || ''))) ||
    seasonseries[0];
  if (!h2hEntry) return null;

  const hKey = teamKey(homeName);
  const aKey = teamKey(awayName);
  let homeWins = 0;
  let awayWins = 0;
  let draws = 0;
  let total = 0;

  const events = Array.isArray(h2hEntry.events) ? h2hEntry.events : [];
  for (const ev of events.slice(0, 5)) {
    const comps = Array.isArray(ev?.competitors) ? ev.competitors : [];
    if (comps.length < 2) continue;
    const hComp = comps.find((c) => teamKey(c.team?.displayName || c.team?.name) === hKey);
    const aComp = comps.find((c) => teamKey(c.team?.displayName || c.team?.name) === aKey);
    if (!hComp && !aComp) continue;
    total += 1;
    if (hComp?.winner) homeWins += 1;
    else if (aComp?.winner) awayWins += 1;
    else draws += 1;
  }

  // Fallback to ESPN summary string (e.g., "SUN leads series 3-1-1") if events had no competitor match
  const summaryText = String(h2hEntry.summary || '').trim();
  if (total === 0 && summaryText) {
    const m = summaryText.match(/(\d+)\s*-\s*(\d+)\s*-\s*(\d+)/);
    if (m) {
      const leadWins = parseInt(m[1], 10);
      const trailWins = parseInt(m[2], 10);
      const tied = parseInt(m[3], 10);
      total = leadWins + trailWins + tied;
      draws = tied;
      const awayLead =
        awayName &&
        (summaryText.toLowerCase().includes(awayName.slice(0, 3).toLowerCase()) ||
          summaryText.toLowerCase().includes(awayName.split(' ')[0].toLowerCase()));
      if (awayLead) {
        awayWins = leadWins;
        homeWins = trailWins;
      } else {
        homeWins = leadWins;
        awayWins = trailWins;
      }
    }
  }

  if (total === 0) return null;
  return {
    homeWins,
    draws,
    awayWins,
    total,
    summary: summaryText || `H2H Last ${total}: ${homeWins}W-${draws}D-${awayWins}L`,
    // Bogey-team detector: opponent won >= 2 of last 5 H2H meetings AND leads the H2H series
    bogeyAgainstHome: awayWins >= 2 && awayWins > homeWins,
    bogeyAgainstAway: homeWins >= 2 && homeWins > awayWins,
  };
}

function scanEspnNewsForSpineInjuries(newsObj, homeName = '', awayName = '') {
  const articles = Array.isArray(newsObj?.articles) ? newsObj.articles : [];
  if (articles.length === 0) return null;
  const injuryRe = /\b(injur(?:y|ed)|ruled out|suspended|suspension|sidelined|misses|miss(?:es|ing)|hamstring|acl|red card|ban(?:ned)?|out for|doubtful)\b/i;
  const homeToken = String(homeName || '').split(/\s+/).find((w) => w.length >= 4) || homeName;
  const awayToken = String(awayName || '').split(/\s+/).find((w) => w.length >= 4) || awayName;
  const homeRe = homeToken ? new RegExp(homeToken.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') : null;
  const awayRe = awayToken ? new RegExp(awayToken.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') : null;

  const homeAlerts = [];
  const awayAlerts = [];
  for (const a of articles.slice(0, 10)) {
    const text = `${a?.headline || ''} ${a?.description || ''}`;
    if (!injuryRe.test(text)) continue;
    if (homeRe && homeRe.test(text)) homeAlerts.push(a.headline);
    if (awayRe && awayRe.test(text)) awayAlerts.push(a.headline);
  }
  if (homeAlerts.length === 0 && awayAlerts.length === 0) return null;
  return {
    homeAlerts,
    awayAlerts,
    missingSpineCount: Math.max(homeAlerts.length, awayAlerts.length),
    rssInjuryFlag: homeAlerts.length > 0 || awayAlerts.length > 0,
    rssHeadline: homeAlerts[0] || awayAlerts[0] || '',
    headline: homeAlerts[0] || awayAlerts[0] || '',
  };
}

async function enrichMatchFromEspnSummary(matchItem) {
  if (!matchItem?.espnEventId || !matchItem?.espnSummarySlug) return matchItem;
  const cacheKey = `${matchItem.espnSummarySlug}:${matchItem.espnEventId}`;
  const cached = summaryCache.get(cacheKey);
  if (cached && Date.now() - cached.fetchedAt < 5 * 60000) {
    return { ...matchItem, ...cached.data };
  }

  try {
    const url = `https://site.api.espn.com/apis/site/v2/sports/soccer/${matchItem.espnSummarySlug}/summary?event=${matchItem.espnEventId}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(5500) });
    if (!res.ok) return matchItem;
    const s = await res.json();

    const venueName = s.gameInfo?.venue?.fullName || '';
    const venueCity = s.gameInfo?.venue?.address?.city || '';
    const refereeName = s.gameInfo?.officials?.[0]?.displayName || '';
    // Strictly require real confirmed 11v11 starters (not squad lists)
    const lineupsConfirmed =
      Array.isArray(s.rosters) &&
      s.rosters.length >= 2 &&
      s.rosters.every(
        (r) =>
          Array.isArray(r.roster) &&
          r.roster.filter((p) => p?.starter === true).length >= 11
      );

    const [homeName = '', awayName = ''] = String(matchItem.match || '').split(/\s+vs\s+/i);
    const l5List = Array.isArray(s.lastFiveGames) ? s.lastFiveGames : [];
    const homeL5 = l5List.find((t) => teamKey(t.team?.displayName) === teamKey(homeName)) || l5List[0];
    const awayL5 = l5List.find((t) => teamKey(t.team?.displayName) === teamKey(awayName)) || l5List[1];

    const hStats = parseLastFiveStats(homeL5?.events, matchItem.kickoffUtc);
    const aStats = parseLastFiveStats(awayL5?.events, matchItem.kickoffUtc);
    const h2h = parseSeasonSeriesH2H(s.seasonseries, homeName, awayName);
    const espnSpine = scanEspnNewsForSpineInjuries(s.news, homeName, awayName);

    // Pull real Over/Under total line from pickcenter/odds if scoreboard omitted it
    let marketTotalLine = matchItem.marketTotalLine ?? null;
    let marketOverOdd = matchItem.marketOverOdd ?? null;
    let marketUnderOdd = matchItem.marketUnderOdd ?? null;
    const pc = Array.isArray(s.pickcenter) && s.pickcenter.length > 0 ? s.pickcenter[0] : Array.isArray(s.odds) ? s.odds[0] : null;
    if (!marketTotalLine && pc && Number.isFinite(Number(pc.overUnder)) && Number(pc.overUnder) > 0) {
      marketTotalLine = Number(pc.overUnder);
      marketOverOdd = americanToDecimal(pc.overOdds) || marketOverOdd;
      marketUnderOdd = americanToDecimal(pc.underOdds) || marketUnderOdd;
    }

    // Blend standings (60%) + last 5 games (40%) if both exist
    const blend = (st, l5) => {
      if (Number.isFinite(st) && Number.isFinite(l5)) return Number((0.6 * st + 0.4 * l5).toFixed(2));
      return Number.isFinite(st) ? st : Number.isFinite(l5) ? l5 : undefined;
    };

    const data = {
      venueName: venueName || matchItem.venueName,
      venueCity: venueCity || matchItem.venueCity,
      refereeName: refereeName || matchItem.refereeName,
      lineupsConfirmed: Boolean(lineupsConfirmed),
      restHoursHome: hStats.restHours ?? matchItem.restHoursHome,
      restHoursAway: aStats.restHours ?? matchItem.restHoursAway,
      gfPerGameH: blend(matchItem.gfPerGameH, hStats.l5GfPerGame),
      gaPerGameH: blend(matchItem.gaPerGameH, hStats.l5GaPerGame),
      gfPerGameA: blend(matchItem.gfPerGameA, aStats.l5GfPerGame),
      gaPerGameA: blend(matchItem.gaPerGameA, aStats.l5GaPerGame),
      recentFormHome: hStats.recentForm || matchItem.homeForm || '',
      recentFormAway: aStats.recentForm || matchItem.awayForm || '',
      recentPpgH: hStats.recentPpg ?? null,
      recentPpgA: aStats.recentPpg ?? null,
      recentLossesH: hStats.recentLosses ?? null,
      recentLossesA: aStats.recentLosses ?? null,
      h2h: h2h || matchItem.h2h || null,
      spineStatus: espnSpine || matchItem.spineStatus || null,
      marketTotalLine,
      marketOverOdd,
      marketUnderOdd,
    };

    summaryCache.set(cacheKey, { fetchedAt: Date.now(), data });
    return { ...matchItem, ...data };
  } catch {
    return matchItem;
  }
}

function parseEspnEvent(ev, slugInfo, dateInfo, standingsMap) {
  const comp = ev.competitions?.[0];
  if (!comp || !Array.isArray(comp.competitors) || comp.competitors.length < 2) return null;

  const homeComp = comp.competitors.find((c) => c.homeAway === 'home') || comp.competitors[0];
  const awayComp = comp.competitors.find((c) => c.homeAway === 'away') || comp.competitors[1];
  const homeName = canonicalTeamName(homeComp.team?.displayName || homeComp.team?.name);
  const awayName = canonicalTeamName(awayComp.team?.displayName || awayComp.team?.name);

  const leagueTagFromOdds =
    comp.odds?.[0]?.moneyline?.home?.close?.link?.tracking?.tags?.league || '';
  const leagueSlugFromLinks =
    (Array.isArray(ev.links)
      ? ev.links
          .map((l) => String(l?.href || '').match(/\/league\/([a-z0-9._-]+)/i)?.[1] || '')
          .find(Boolean)
      : '') || '';
  const effectiveLeagueSlug = leagueTagFromOdds || leagueSlugFromLinks || '';
  const summarySlug =
    slugInfo.slug !== 'all' ? slugInfo.slug : effectiveLeagueSlug || '';

  // Reject Women's Champions League (~l:19483), FA Youth / PL2 (~l:23390), Youth, Reserve, Primavera & Amateur matches
  if (
    /~(l:19483|l:23390)(~|$)/.test(String(ev.uid || '')) ||
    /\b(u17|u18|u19|u20|u21|u23|women|femenin|femminil|ladies|youth|primavera|reserve|amateur|wchampions|fawsl)\b/i.test(
      `${homeName} ${awayName} ${slugInfo.slug || ''} ${slugInfo.label || ''} ${effectiveLeagueSlug} ${ev.name || ''} ${ev.shortName || ''} ${ev.season?.slug || ''}`
    )
  ) {
    return null;
  }

  // Permanently exclude DFB-Pokal (Domestic Cup — ESPN slug ger.dfb_pokal / league uid l:3954) from the entire system
  if (
    /~l:3954(~|$)/.test(String(ev.uid || '')) ||
    /dfb[\s_-]*pokal/i.test(
      `${slugInfo.slug || ''} ${slugInfo.label || ''} ${effectiveLeagueSlug} ${ev.name || ''} ${ev.shortName || ''} ${ev.season?.slug || ''}`
    )
  ) {
    return null;
  }

  const leagueNameFromEvent =
    slugInfo.label ||
    (effectiveLeagueSlug === 'ita.coppa_italia'
      ? 'Coppa Italia R16'
      : effectiveLeagueSlug === 'ita.1'
      ? 'Serie A'
      : effectiveLeagueSlug === 'eng.1'
      ? 'Premier League'
      : effectiveLeagueSlug === 'esp.1'
      ? 'La Liga'
      : effectiveLeagueSlug === 'ger.1'
      ? 'Bundesliga'
      : effectiveLeagueSlug === 'fra.1'
      ? 'Ligue 1'
      : effectiveLeagueSlug === 'uefa.champions'
      ? 'UEFA Champions League'
      : effectiveLeagueSlug === 'caf.confed'
      ? 'CAF Confederation Cup'
      : '');

  const detected = detectSystemLeague(
    slugInfo.defaultLeague || effectiveLeagueSlug || slugInfo.slug,
    leagueNameFromEvent,
    homeName,
    awayName
  );
  if (!detected) return null;

  const odds = comp.odds?.[0];
  const o1 = americanToDecimal(odds?.moneyline?.home?.close?.odds ?? odds?.homeTeamOdds?.moneyLine);
  const ox = americanToDecimal(odds?.moneyline?.draw?.close?.odds ?? odds?.drawOdds?.moneyLine);
  const o2 = americanToDecimal(odds?.moneyline?.away?.close?.odds ?? odds?.awayTeamOdds?.moneyLine);

  const marketTotalLine = Number.isFinite(Number(odds?.overUnder)) ? Number(odds.overUnder) : null;
  const marketOverOdd = americanToDecimal(odds?.total?.over?.close?.odds ?? odds?.overOdds);
  const marketUnderOdd = americanToDecimal(odds?.total?.under?.close?.odds ?? odds?.underOdds);

  const openO1 = americanToDecimal(odds?.moneyline?.home?.open?.odds);
  const openOx = americanToDecimal(odds?.moneyline?.draw?.open?.odds);
  const openO2 = americanToDecimal(odds?.moneyline?.away?.open?.odds);

  let openPickOdd = null;
  if (openO1 && openOx && (!o2 || o1 <= o2)) {
    openPickOdd = Number((1 / (1 / openO1 + 1 / openOx)).toFixed(2));
  } else if (openO2 && openOx && o1 && o2 < o1) {
    openPickOdd = Number((1 / (1 / openO2 + 1 / openOx)).toFixed(2));
  }

  const kickoffIso = ev.date ? new Date(ev.date).toISOString() : `${dateInfo.isoDate}T18:00:00Z`;
  const kickoffHHMM = kickoffIso.slice(11, 16);

  const stType = comp.status?.type || {};
  const state = stType.state || 'pre';
  const isFinished = state === 'post' || Boolean(stType.completed);
  const isLive = state === 'in';
  const liveClock = comp.status?.displayClock || stType.shortDetail || '';
  const homeScore = homeComp.score ?? '0';
  const awayScore = awayComp.score ?? '0';
  const scoreStr = isFinished || isLive ? `${homeScore} - ${awayScore}` : undefined;

  const isCup =
    (/~(l:3920|l:3951|l:3956|l:3919|l:3955)(~|$)/.test(String(ev.uid || '')) ||
      /\b(pokal|coppa|cup|copa|beker|coupe|taca|taça|trophy|shield|intercontinental)\b/i.test(
        `${leagueTagFromOdds} ${effectiveLeagueSlug} ${detected.label}`
      )) &&
    detected.id === 'verified';

  const homeIsTarget = isTargetClub(homeName);
  const awayIsTarget = isTargetClub(awayName);
  const hasRealOdds = Boolean(o1 && ox && o2);
  const defaultO1 = !hasRealOdds && awayIsTarget && !homeIsTarget ? 3.85 : 1.95;
  const defaultOx = !hasRealOdds && awayIsTarget && !homeIsTarget ? 3.40 : 3.30;
  const defaultO2 = !hasRealOdds && awayIsTarget && !homeIsTarget ? 1.88 : 3.70;

  const homeStanding = standingsMap.get(teamKey(homeName));
  const awayStanding = standingsMap.get(teamKey(awayName));

  const ppgH = homeStanding?.ppg ?? formToPpg(homeComp.form) ?? 1.75;
  const ppgA = awayStanding?.ppg ?? formToPpg(awayComp.form) ?? 1.25;

  return {
    id: `espn-${ev.id}`,
    espnEventId: ev.id,
    espnSummarySlug: summarySlug,
    league: detected.id,
    leagueLabel: detected.label,
    match: `${homeName} vs ${awayName}`,
    date: dateInfo.displayDate,
    isoDate: dateInfo.isoDate,
    time: `${kickoffHHMM} GMT`,
    kickoffUtc: kickoffIso,
    o1: o1 || defaultO1,
    ox: ox || defaultOx,
    o2: o2 || defaultO2,
    hasRealOdds: Boolean(o1 && ox && o2),
    marketTotalLine,
    marketOverOdd,
    marketUnderOdd,
    openPickOdd: openPickOdd || undefined,
    ppgH,
    ppgA,
    homePoints: homeStanding?.points,
    awayPoints: awayStanding?.points,
    homeLeagueGp: homeStanding?.gp ?? null,
    homeLeagueLosses: homeStanding?.losses ?? null,
    homeLeagueLossRate: homeStanding?.leagueLossRate ?? null,
    awayLeagueGp: awayStanding?.gp ?? null,
    awayLeagueLosses: awayStanding?.losses ?? null,
    awayLeagueLossRate: awayStanding?.leagueLossRate ?? null,
    gfPerGameH: homeStanding?.gfPerGame,
    gaPerGameH: homeStanding?.gaPerGame,
    gfPerGameA: awayStanding?.gfPerGame,
    gaPerGameA: awayStanding?.gaPerGame,
    homeForm: homeComp.form || '',
    awayForm: awayComp.form || '',
    homeLogo: homeComp.team?.logo || '',
    awayLogo: awayComp.team?.logo || '',
    xgDiffH: Number(((ppgH - ppgA) * 0.6).toFixed(2)),
    context: isCup ? 'CUP_VARIANCE' : 'OPTIMAL',
    isFinished,
    isLive,
    liveClock,
    liveScore: isLive ? scoreStr : undefined,
    finalScore: isFinished ? scoreStr : undefined,
    dataSource: odds?.provider?.name ? `ESPN Live · ${odds.provider.name}` : 'ESPN Live Feed',
  };
}

async function fetchEspnForDate(dateInfo, standingsMap, pinnacleMap) {
  const results = await Promise.allSettled(
    SYSTEM_ESPN_SLUGS.map(async (slugInfo) => {
      const url = `https://site.api.espn.com/apis/site/v2/sports/soccer/${slugInfo.slug}/scoreboard?dates=${dateInfo.compactDate}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
      if (!res.ok) return [];
      const data = await res.json();
      const events = Array.isArray(data.events) ? data.events : [];
      return events
        .map((ev) => parseEspnEvent(ev, slugInfo, dateInfo, standingsMap))
        .filter(Boolean);
    })
  );

  const byKey = new Map();
  for (const r of results) {
    if (r.status !== 'fulfilled') continue;
    for (const item of r.value) {
      const key = normalizeMatchKey(item.match, item.isoDate);
      const prev = byKey.get(key);
      if (
        !prev ||
        (!prev.espnSummarySlug && item.espnSummarySlug) ||
        (!prev.homeLogo && item.homeLogo) ||
        (prev.dataSource === 'ESPN Live Feed' && item.dataSource.includes('·'))
      ) {
        byKey.set(key, item);
      }
    }
  }

  // Enrich ALL active/upcoming matches with ESPN Summary in fast batches of 8 (real H2H, rest hours, last-5 form, lineups, injuries, O/U lines)
  const list = Array.from(byKey.values());
  const combined = [];
  for (let i = 0; i < list.length; i += 8) {
    const batch = list.slice(i, i + 8);
    const resBatch = await Promise.all(batch.map((item) => enrichMatchFromEspnSummary(item)));
    combined.push(...resBatch);
  }

  // Attach Pinnacle sharp benchmark if The Odds API is active
  if (pinnacleMap && pinnacleMap.size > 0) {
    for (const item of combined) {
      const pin = pinnacleMap.get(String(item.match || '').toLowerCase());
      if (pin) {
        item.pinnaclePickOdd = item.o2 < item.o1 ? pin.ox2 : pin.o1x;
      }
    }
  }

  return combined;
}

// --- Live 5–20 Minute Timestamped Odds Velocity Ring Buffer (Engine 5 Steam Forensics) ---
const oddsHistoryMap = new Map();

function attachSteamTelemetry(fixtures, isoDate, nowMs) {
  // Prune stale velocity & summary cache entries to keep long-running daemon memory flat
  if (oddsHistoryMap.size > 250) {
    const cutoff36h = nowMs - 36 * 3600000;
    for (const [k, h] of oddsHistoryMap.entries()) {
      const latestTs = h.ticks?.[h.ticks.length - 1]?.ts || 0;
      if (latestTs < cutoff36h) oddsHistoryMap.delete(k);
    }
  }
  if (summaryCache.size > 250) {
    const cutoff2h = nowMs - 2 * 3600000;
    for (const [k, v] of summaryCache.entries()) {
      if ((v?.fetchedAt || 0) < cutoff2h) summaryCache.delete(k);
    }
  }

  return fixtures.map((m) => {
    const o1 = Number(m.o1);
    const ox = Number(m.ox);
    const o2 = Number(m.o2);
    if (!Number.isFinite(o1) || !Number.isFinite(o2) || o1 <= 1 || o2 <= 1) return m;

    const key = normalizeMatchKey(m.match, m.isoDate || isoDate);
    const o1xNum = Number.isFinite(Number(m.o1x)) && Number(m.o1x) > 1 ? Number(m.o1x) : null;
    const ox2Num = Number.isFinite(Number(m.ox2)) && Number(m.ox2) > 1 ? Number(m.ox2) : null;
    let hist = oddsHistoryMap.get(key);
    if (!hist || (m.isFootballComExact && !hist.isFootballComExact)) {
      hist = {
        isFootballComExact: Boolean(m.isFootballComExact),
        openO1: o1,
        openOx: Number.isFinite(ox) ? ox : 3.2,
        openO2: o2,
        openO1x: o1xNum,
        openOx2: ox2Num,
        ticks: [],
      };
      oddsHistoryMap.set(key, hist);
    } else {
      if (hist.openO1x == null && o1xNum != null) hist.openO1x = o1xNum;
      if (hist.openOx2 == null && ox2Num != null) hist.openOx2 = ox2Num;
    }

    const lastTick = hist.ticks[hist.ticks.length - 1];
    if (!lastTick || nowMs - lastTick.ts >= 25000 || lastTick.o1 !== o1 || lastTick.o2 !== o2) {
      hist.ticks.push({ ts: nowMs, o1, ox: Number.isFinite(ox) ? ox : 3.2, o2 });
      if (hist.ticks.length > 48) hist.ticks.shift();
    }

    // Evaluate favored side velocity over the last 20 minutes
    const favIsHome = o1 <= o2;
    const curFav = favIsHome ? o1 : o2;
    const openFav = favIsHome ? hist.openO1 : hist.openO2;

    const cutoff20m = nowMs - 20 * 60000;
    const ref20m = hist.ticks.find((t) => t.ts >= cutoff20m) || hist.ticks[0];
    const refFav20m = favIsHome ? ref20m.o1 : ref20m.o2;
    const velocity20mDropPct = Number((((refFav20m - curFav) / Math.max(1.01, refFav20m)) * 100).toFixed(1));
    const velocityWindowMin = Math.max(1, Math.round((nowMs - ref20m.ts) / 60000));
    const sessionFavDropPct = Number((((openFav - curFav) / Math.max(1.01, openFav)) * 100).toFixed(1));

    // Detect abrupt single-interval bookmaker lock-and-reopen jumps (>= 5.0% within <= 5 mins)
    let marketLockedDetected = false;
    for (let i = Math.max(1, hist.ticks.length - 10); i < hist.ticks.length; i++) {
      const prevT = hist.ticks[i - 1];
      const currT = hist.ticks[i];
      if (currT.ts - prevT.ts <= 5 * 60000) {
        const pF = favIsHome ? prevT.o1 : prevT.o2;
        const cF = favIsHome ? currT.o1 : currT.o2;
        const jumpPct = ((pF - cF) / Math.max(1.01, pF)) * 100;
        if (jumpPct >= 5.0) {
          marketLockedDetected = true;
          break;
        }
      }
    }

    const fbOpenDc = favIsHome ? hist.openO1x : hist.openOx2;

    return {
      ...m,
      openPickOdd: m.isFootballComExact && fbOpenDc ? fbOpenDc : m.openPickOdd,
      steamTelemetry: {
        openO1: hist.openO1,
        openOx: hist.openOx,
        openO2: hist.openO2,
        favSide: favIsHome ? 'HOME' : 'AWAY',
        sessionFavDropPct,
        velocity20mDropPct,
        velocityWindowMin,
        tickCount: hist.ticks.length,
        marketLockedDetected,
        updatedAt: new Date(nowMs).toISOString(),
      },
    };
  });
}

// --- Exact Live Football.com Ghana Odds Feed (Market 1=1X2, 10=Double Chance, 18=O/U 1.5 & 2.5, 90=2H Over 0.5) ---
let footballComCache = { fetchedAt: 0, events: [] };

function normFbTeam(name = '') {
  return String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\b(fc|sc|ac|ca|cd|cf|csd|sfc|fk|bk|sk|ik|if|afc|club|deportivo|calcio|avellaneda|montevideo|united|city|real|sporting|atletico|athletic|inter|de|la|el|al|as|cr|usm|mc|js|cs|rs|ss|sv|vfl|vfb|tsg|rb|rc|rcd|ud|sd|cp)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function fbTeamsMatch(espnName = '', fbName = '') {
  const aRaw = String(espnName || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const bRaw = String(fbName || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  if (!aRaw || !bRaw) return false;
  if (aRaw === bRaw || aRaw.includes(bRaw) || bRaw.includes(aRaw)) return true;

  const aCore = normFbTeam(espnName);
  const bCore = normFbTeam(fbName);
  if (!aCore || !bCore) return false;
  if (aCore === bCore || aCore.includes(bCore) || bCore.includes(aCore)) return true;

  const aToks = aCore.split(' ').filter((w) => w.length >= 3);
  const bToks = bCore.split(' ').filter((w) => w.length >= 3);
  if (aToks.length === 0 || bToks.length === 0) return false;
  const overlap = aToks.filter((w) => bToks.some((bw) => bw === w || bw.startsWith(w) || w.startsWith(bw)));
  return overlap.length > 0 && overlap.length >= Math.min(aToks.length, bToks.length);
}

function parseFootballComTournaments(tournaments = []) {
  const out = [];
  if (!Array.isArray(tournaments)) return out;
  const excludedTourRe =
    /\bsrl\b|simulated|esoccer|e-football|cyber|virtual|\bwomen\b|femenin|femminil|ladies|\bu1[789]\b|\bu2[0123]\b|youth|primavera|reserve|amateur/i;

  for (const tour of tournaments) {
    const categoryName = String(tour?.categoryName || '');
    const tourName = String(tour?.name || '');
    if (excludedTourRe.test(`${categoryName} ${tourName}`)) continue;
    for (const ev of tour?.events || []) {
      const home = String(ev?.homeTeamName || '').trim();
      const away = String(ev?.awayTeamName || '').trim();
      if (!home || !away || excludedTourRe.test(`${home} ${away}`)) continue;

      const markets = Array.isArray(ev.markets) ? ev.markets : [];
      const m1 = markets.find((m) => String(m.id) === '1');
      const m10 = markets.find((m) => String(m.id) === '10');
      const m18_15 = markets.find((m) => String(m.id) === '18' && m.specifier === 'total=1.5');
      const m18_25 = markets.find((m) => String(m.id) === '18' && m.specifier === 'total=2.5');
      const m18_35 = markets.find((m) => String(m.id) === '18' && m.specifier === 'total=3.5');
      const m37_15 = markets.find((m) => String(m.id) === '37' && m.specifier === 'total=1.5');
      const m37_25 = markets.find((m) => String(m.id) === '37' && m.specifier === 'total=2.5');
      const m37_35 = markets.find((m) => String(m.id) === '37' && m.specifier === 'total=3.5');
      const m90_05 = markets.find((m) => String(m.id) === '90' && m.specifier === 'total=0.5');

      const getOdd = (market, pred) => {
        const o = market?.outcomes?.find(pred);
        const n = Number(o?.odds);
        return Number.isFinite(n) && n > 1.005 ? Number(n.toFixed(2)) : null;
      };

      const o1 = getOdd(m1, (o) => /home|^1$/i.test(String(o?.desc || '')));
      const ox = getOdd(m1, (o) => /draw|^x$/i.test(String(o?.desc || '')));
      const o2 = getOdd(m1, (o) => /away|^2$/i.test(String(o?.desc || '')));
      const o1x = getOdd(m10, (o) => /home or draw|^1x$/i.test(String(o?.desc || '')));
      const ox2 = getOdd(m10, (o) => /draw or away|^x2$/i.test(String(o?.desc || '')));
      const o15 = getOdd(m18_15, (o) => /over/i.test(String(o?.desc || '')));
      const o25Over = getOdd(m18_25, (o) => /over/i.test(String(o?.desc || '')));
      const o25Under = getOdd(m18_25, (o) => /under/i.test(String(o?.desc || '')));
      const o35 = getOdd(m18_35, (o) => /over/i.test(String(o?.desc || '')));
      const oHomeO15 = getOdd(m37_15, (o) => /home\s*&\s*over/i.test(String(o?.desc || '')));
      const oAwayO15 = getOdd(m37_15, (o) => /away\s*&\s*over/i.test(String(o?.desc || '')));
      const oHomeO25 = getOdd(m37_25, (o) => /home\s*&\s*over/i.test(String(o?.desc || '')));
      const oAwayO25 = getOdd(m37_25, (o) => /away\s*&\s*over/i.test(String(o?.desc || '')));
      const oHomeO35 = getOdd(m37_35, (o) => /home\s*&\s*over/i.test(String(o?.desc || '')));
      const oAwayO35 = getOdd(m37_35, (o) => /away\s*&\s*over/i.test(String(o?.desc || '')));
      const o2h = getOdd(m90_05, (o) => /over/i.test(String(o?.desc || '')));

      if (!o1 && !o1x && !o15) continue;

      out.push({
        eventId: ev.eventId || '',
        gameId: ev.gameId || '',
        home,
        away,
        categoryName,
        tournament: tourName,
        koMs: Number(ev.estimateStartTime) || 0,
        o1,
        ox,
        o2,
        o1x,
        ox2,
        o15,
        o25: o25Over,
        o35,
        oHomeO15,
        oAwayO15,
        oHomeO25,
        oAwayO25,
        oHomeO35,
        oAwayO35,
        o2h,
        marketTotalLine: o25Over && o25Under ? 2.5 : null,
        marketOverOdd: o25Over,
        marketUnderOdd: o25Under,
      });
    }
  }
  return out;
}

async function fetchFootballComLiveOdds() {
  if (footballComCache.events.length > 0 && Date.now() - footballComCache.fetchedAt < 25000) {
    return footballComCache.events;
  }

  const urls = [
    'https://www.football.com/api/gh/factsCenter/pcUpcomingEvents?sportId=sr%3Asport%3A1&marketId=1,10,18,37,90&timeline=48&pageSize=100&pageNum=1',
    'https://www.football.com/api/gh/factsCenter/pcUpcomingEvents?sportId=sr%3Asport%3A1&marketId=1,10,18,37,90&timeline=48&pageSize=100&pageNum=2',
    'https://www.football.com/api/gh/factsCenter/pcUpcomingEvents?sportId=sr%3Asport%3A1&marketId=1,10,18,37,90&timeline=48&pageSize=100&pageNum=3',
    'https://www.football.com/api/gh/factsCenter/liveOrPrematchEvents?sportId=sr%3Asport%3A1&marketId=1,10,18,37,90&pageSize=100&pageNum=1',
  ];

  const results = await Promise.allSettled(
    urls.map((u) =>
      fetch(u, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(7000),
      }).then((r) => (r.ok ? r.json() : null))
    )
  );

  const byId = new Map();
  for (const r of results) {
    if (r.status !== 'fulfilled' || !r.value?.data) continue;
    const tours = Array.isArray(r.value.data) ? r.value.data : r.value.data.tournaments || [];
    for (const item of parseFootballComTournaments(tours)) {
      const k = item.eventId || `${item.home}::${item.away}::${item.koMs}`;
      if (!byId.has(k)) byId.set(k, item);
    }
  }

  const events = Array.from(byId.values());
  if (events.length > 0) {
    footballComCache = { fetchedAt: Date.now(), events };
  }
  return footballComCache.events;
}

function overlayFootballComOdds(fixtures = [], fbEvents = []) {
  if (!Array.isArray(fbEvents) || fbEvents.length === 0) return { fixtures, matchedCount: 0 };
  let matchedCount = 0;
  const knockoutCupRe =
    /(\befl cup\b|\bfa cup\b|\bleague cup\b|\bcopa del rey\b|\bcoppa italia\b|\bknvb beker\b|\bcoupe de france\b|\btaca de portugal\b|\btaça de portugal\b|\bsuper\s*cup\b|\bsupercopa\b|\bsupercoppa\b|\bintercontinental cup\b|\btrophy\b|\bshield\b|\bcopa dimayor\b|\bcopa argentina\b|\bnedbank cup\b|\bcarling knockout\b|\bmtn8\b)/i;

  const updated = fixtures.map((m) => {
    if (!m || m.isFinished) return m;
    const [homeName = '', awayName = ''] = String(m.match || '').split(/\s+vs\s+/i);
    if (!homeName || !awayName) return m;
    const mKoMs = m.kickoffUtc ? Date.parse(m.kickoffUtc) : NaN;

    const fb = fbEvents.find((ev) => {
      if (!fbTeamsMatch(homeName, ev.home) || !fbTeamsMatch(awayName, ev.away)) return false;
      if (!Number.isNaN(mKoMs) && ev.koMs > 0) {
        return Math.abs(mKoMs - ev.koMs) <= 6 * 3600000;
      }
      return true;
    });

    if (!fb) return m;
    matchedCount += 1;

    const fbTourHay = `${fb.categoryName || ''} ${fb.tournament || ''}`.trim();
    const isKnockoutCup = m.league !== 'cafcc' && knockoutCupRe.test(fbTourHay);
    const footballComTournament = fb.tournament
      ? `${fb.categoryName ? `${fb.categoryName} · ` : ''}${fb.tournament}`
      : m.footballComTournament;

    return {
      ...m,
      o1: fb.o1 ?? m.o1,
      ox: fb.ox ?? m.ox,
      o2: fb.o2 ?? m.o2,
      o1x: fb.o1x ?? m.o1x,
      ox2: fb.ox2 ?? m.ox2,
      o15: fb.o15 ?? m.o15,
      o25: fb.o25 ?? m.o25,
      o35: fb.o35 ?? m.o35,
      oHomeO15: fb.oHomeO15 ?? m.oHomeO15,
      oAwayO15: fb.oAwayO15 ?? m.oAwayO15,
      oHomeO25: fb.oHomeO25 ?? m.oHomeO25,
      oAwayO25: fb.oAwayO25 ?? m.oAwayO25,
      oHomeO35: fb.oHomeO35 ?? m.oHomeO35,
      oAwayO35: fb.oAwayO35 ?? m.oAwayO35,
      o2h: fb.o2h ?? m.o2h,
      // Reset cross-bookmaker ESPN openPickOdd so attachSteamTelemetry tracks real Football.com opening DC odds (prevents fake -10% RLM drift)
      openPickOdd: undefined,
      context: isKnockoutCup ? 'CUP_VARIANCE' : m.context,
      footballComTournament,
      hasRealOdds: Boolean((fb.o1 && fb.ox && fb.o2) || m.hasRealOdds),
      hasRealO15: Boolean(fb.o15),
      hasReal2H: Boolean(fb.o2h),
      isFootballComExact: true,
      footballComGameId: fb.gameId || undefined,
      marketTotalLine: fb.marketTotalLine ?? m.marketTotalLine,
      marketOverOdd: fb.marketOverOdd ?? m.marketOverOdd,
      marketUnderOdd: fb.marketUnderOdd ?? m.marketUnderOdd,
      dataSource: 'Football.com Live · Exact Odds',
    };
  });

  return { fixtures: updated, matchedCount };
}

export async function fetchRealtimeSnapshot(nowMs = Date.now()) {
  const todayInfo = getUtcDateParts(0, nowMs);
  const tomorrowInfo = getUtcDateParts(1, nowMs);

  const [standingsMap, pinnacleRes, fbEvents, apiFbToday, apiFbTomorrow] = await Promise.all([
    getTeamStandingsMap(),
    fetchPinnacleSharpOdds(),
    fetchFootballComLiveOdds().catch(() => []),
    fetchApiFootballForDate(todayInfo.isoDate, todayInfo.displayDate),
    fetchApiFootballForDate(tomorrowInfo.isoDate, tomorrowInfo.displayDate),
  ]);

  const [espnToday, espnTomorrow] = await Promise.all([
    fetchEspnForDate(todayInfo, standingsMap, pinnacleRes.byMatch),
    fetchEspnForDate(tomorrowInfo, standingsMap, pinnacleRes.byMatch),
  ]);

  // Combine live ESPN + API-Football + verified daily Football.com/FootyMetrics fixtures so ALL fixtures get 10-signal enrichment
  const mergeByDate = (espnList, apiFbList, dateInfo) => {
    const map = new Map();
    const verifiedForDay = ALL_VERIFIED_FALLBACK.filter((m) => m.isoDate === dateInfo.isoDate);
    for (const v of verifiedForDay) {
      map.set(normalizeMatchKey(v.match, dateInfo.isoDate), { ...v, date: dateInfo.displayDate });
    }
    for (const item of [...espnList, ...apiFbList]) {
      const k = normalizeMatchKey(item.match, dateInfo.isoDate);
      const prev = map.get(k);
      if (prev) {
        map.set(k, {
          ...prev,
          ...item,
          o1: item.dataSource?.includes('·') && item.o1 ? item.o1 : prev.o1,
          ox: item.dataSource?.includes('·') && item.ox ? item.ox : prev.ox,
          o2: item.dataSource?.includes('·') && item.o2 ? item.o2 : prev.o2,
          o1x: prev.o1x,
          ox2: prev.ox2,
          openPickOdd: item.openPickOdd || prev.openPickOdd,
        });
      } else {
        map.set(k, item);
      }
    }
    return Array.from(map.values());
  };

  const rawTodayBase = mergeByDate(espnToday, apiFbToday.fixtures, todayInfo);
  const rawTomorrowBase = mergeByDate(espnTomorrow, apiFbTomorrow.fixtures, tomorrowInfo);

  // Overlay 100% EXACT live Football.com Ghana odds (1X2, 1X, X2, Over 1.5, O/U 2.5, 2H Over 0.5)
  const fbTodayOverlay = overlayFootballComOdds(rawTodayBase, fbEvents);
  const fbTomorrowOverlay = overlayFootballComOdds(rawTomorrowBase, fbEvents);
  const rawToday = fbTodayOverlay.fixtures;
  const rawTomorrow = fbTomorrowOverlay.fixtures;
  const fbExactTotal = fbTodayOverlay.matchedCount + fbTomorrowOverlay.matchedCount;

  // Enrich all active fixtures with Open-Meteo Weather/Elevation, Haversine Travel km, Google News RSS, Venue/Fortress, Set-Piece & Bench Depth
  const [enrichedToday, enrichedTomorrow] = await Promise.all([
    Promise.all(rawToday.slice(0, 14).map((m) => enrichMatchWithAllSignals(m))),
    Promise.all(rawTomorrow.slice(0, 14).map((m) => enrichMatchWithAllSignals(m))),
  ]);

  const todayWithVelocity = attachSteamTelemetry([...enrichedToday, ...rawToday.slice(14)], todayInfo.isoDate, nowMs);
  const tomorrowWithVelocity = attachSteamTelemetry([...enrichedTomorrow, ...rawTomorrow.slice(14)], tomorrowInfo.isoDate, nowMs);

  return {
    syncCount: 1,
    lastSyncUtc: new Date(nowMs).toISOString(),
    status: 'LIVE',
    todayIso: todayInfo.isoDate,
    tomorrowIso: tomorrowInfo.isoDate,
    todayLiveFixtures: todayWithVelocity,
    tomorrowLiveFixtures: tomorrowWithVelocity,
    feeds: {
      espn: 'ONLINE',
      standings: standingsMap.size > 0 ? `${standingsMap.size} CLUBS` : 'SYNCING',
      weather: 'OPEN-METEO LIVE',
      newsRss: 'GOOGLE RSS LIVE',
      footballCom: fbExactTotal > 0 ? `LIVE (${fbExactTotal} EXACT)` : 'VERIFIED_SYNC',
      footyMetrics: 'VERIFIED_SYNC',
      apiFootball: apiFbToday.active ? 'ONLINE' : 'STANDBY',
      pinnacleSharp: pinnacleRes.active ? 'ONLINE' : 'STANDBY',
    },
    error: null,
  };
}

export class RealtimeMissionEngine {
  constructor() {
    this.snapshot = {
      syncCount: 0,
      lastSyncUtc: null,
      status: 'INITIALIZING',
      todayIso: getUtcDateParts(0).isoDate,
      tomorrowIso: getUtcDateParts(1).isoDate,
      todayLiveFixtures: [],
      tomorrowLiveFixtures: [],
      feeds: {
        espn: 'CONNECTING',
        standings: 'SYNCING',
        footballCom: 'VERIFIED_SYNC',
        footyMetrics: 'VERIFIED_SYNC',
        apiFootball: 'STANDBY',
        pinnacleSharp: 'STANDBY',
      },
      error: null,
    };
    this.clients = new Set();
    this.timer = null;
    this.isSyncing = false;
  }

  start(intervalMs = 30000) {
    this.syncNow().catch(() => {});
    this.timer = setInterval(() => {
      this.syncNow().catch(() => {});
    }, intervalMs);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
  }

  addClient(res) {
    this.clients.add(res);
    res.write(`event: snapshot\ndata: ${JSON.stringify(this.snapshot)}\n\n`);
    res.on('close', () => {
      this.clients.delete(res);
    });
  }

  broadcast(eventName, payload) {
    const msg = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const client of this.clients) {
      try {
        client.write(msg);
      } catch {
        this.clients.delete(client);
      }
    }
  }

  async syncNow() {
    if (this.isSyncing) return this.snapshot;
    this.isSyncing = true;
    const nowMs = Date.now();

    try {
      const fresh = await fetchRealtimeSnapshot(nowMs);
      this.snapshot = {
        ...fresh,
        syncCount: this.snapshot.syncCount + 1,
      };
      this.broadcast('snapshot', this.snapshot);
    } catch (err) {
      this.snapshot = {
        ...this.snapshot,
        lastSyncUtc: new Date(nowMs).toISOString(),
        status: 'DEGRADED',
        feeds: {
          ...this.snapshot.feeds,
          espn: 'RETRYING',
        },
        error: err instanceof Error ? err.message : String(err),
      };
      this.broadcast('snapshot', this.snapshot);
    } finally {
      this.isSyncing = false;
    }

    return this.snapshot;
  }
}
