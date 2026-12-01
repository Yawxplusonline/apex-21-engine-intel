// Optional Server-Side Pro Providers (100% Automatic via Environment Variables — Zero UI Setup)
// - API_FOOTBALL_KEY (api-sports.io v3): Full 17-league African/Middle-Eastern coverage + lineups + referees
// - THE_ODDS_API_KEY (the-odds-api.com v4): Pinnacle sharp benchmark vs soft bookmakers

const API_FOOTBALL_LEAGUE_MAP = {
  // Official API-Football league IDs for your 17 system leagues
  120: { id: 'denmark2', label: 'Denmark 1st Division' },
  200: { id: 'morocco', label: 'Morocco Botola Pro' },
  186: { id: 'algeria', label: 'Algeria Ligue 1' },
  233: { id: 'egypt', label: 'Egypt Premier League' },
  290: { id: 'iran', label: 'Iran Persian Gulf Pro League' },
  288: { id: 'southafrica', label: 'South African PSL' },
  570: { id: 'ghana', label: 'Ghana Premier League' },
  363: { id: 'ethiopia', label: 'Ethiopian Premier League' },
  128: { id: 'argentina', label: 'Argentina Liga Profesional' },
  129: { id: 'argentina_nac', label: 'Argentina Primera Nacional' },
  20: { id: 'cafcc', label: 'CAF Confederation Cup' },
  6: { id: 'afcon', label: 'AFCON 2027' },
  18: { id: 'afc2', label: 'AFC Champions League Two' },
  404: { id: 'senegal', label: 'Senegal Ligue 1' },
  276: { id: 'kenya', label: 'Kenya Premier League' },
};

export async function fetchApiFootballForDate(isoDate, displayDate) {
  const apiKey = process.env.API_FOOTBALL_KEY;
  if (!apiKey) return { active: false, fixtures: [] };

  try {
    const res = await fetch(
      `https://v3.football.api-sports.io/fixtures?date=${encodeURIComponent(isoDate)}`,
      {
        headers: { 'x-apisports-key': apiKey },
        signal: AbortSignal.timeout(9000),
      }
    );
    if (!res.ok) return { active: true, error: `HTTP ${res.status}`, fixtures: [] };
    const json = await res.json();
    const list = Array.isArray(json.response) ? json.response : [];

    const fixtures = [];
    for (const item of list) {
      const lgId = item.league?.id;
      const mapped = API_FOOTBALL_LEAGUE_MAP[lgId];
      if (!mapped) continue;

      const homeName = item.teams?.home?.name || 'Home';
      const awayName = item.teams?.away?.name || 'Away';
      const kickoffIso = item.fixture?.date
        ? new Date(item.fixture.date).toISOString()
        : `${isoDate}T18:00:00Z`;
      const shortStatus = String(item.fixture?.status?.short || 'NS').toUpperCase();
      const isFinished = ['FT', 'AET', 'PEN'].includes(shortStatus);
      const isLive = ['1H', '2H', 'HT', 'ET', 'P', 'LIVE'].includes(shortStatus);
      const hGoals = item.goals?.home;
      const aGoals = item.goals?.away;
      const scoreStr =
        hGoals !== null && aGoals !== null && hGoals !== undefined && aGoals !== undefined
          ? `${hGoals} - ${aGoals}`
          : undefined;

      fixtures.push({
        id: `apifb-${item.fixture?.id}`,
        league: mapped.id,
        leagueLabel: mapped.label,
        match: `${homeName} vs ${awayName}`,
        date: displayDate,
        isoDate,
        time: `${kickoffIso.slice(11, 16)} GMT`,
        kickoffUtc: kickoffIso,
        homeLogo: item.teams?.home?.logo || '',
        awayLogo: item.teams?.away?.logo || '',
        venueName: item.fixture?.venue?.name || '',
        venueCity: item.fixture?.venue?.city || '',
        refereeName: item.fixture?.referee || '',
        isFinished,
        isLive,
        liveClock: item.fixture?.status?.elapsed ? `${item.fixture.status.elapsed}'` : '',
        liveScore: isLive ? scoreStr : undefined,
        finalScore: isFinished ? scoreStr : undefined,
        context: 'OPTIMAL',
        dataSource: 'API-Football Live v3',
      });
    }

    return { active: true, fixtures };
  } catch (err) {
    return { active: true, error: String(err?.message || err), fixtures: [] };
  }
}

export async function fetchPinnacleSharpOdds() {
  const apiKey = process.env.THE_ODDS_API_KEY;
  if (!apiKey) return { active: false, byMatch: new Map() };

  try {
    const url = `https://api.the-odds-api.com/v4/sports/soccer/odds/?apiKey=${encodeURIComponent(
      apiKey
    )}&regions=eu&markets=h2h&bookmakers=pinnacle&oddsFormat=decimal`;
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return { active: true, error: `HTTP ${res.status}`, byMatch: new Map() };

    const events = await res.json();
    const byMatch = new Map();
    if (!Array.isArray(events)) return { active: true, byMatch };

    for (const ev of events) {
      const pinnacle = (ev.bookmakers || []).find((b) => b.key === 'pinnacle');
      const h2h = pinnacle?.markets?.find((m) => m.key === 'h2h');
      if (!h2h || !Array.isArray(h2h.outcomes)) continue;

      const homeOut = h2h.outcomes.find((o) => o.name === ev.home_team);
      const awayOut = h2h.outcomes.find((o) => o.name === ev.away_team);
      const drawOut = h2h.outcomes.find((o) => o.name === 'Draw');
      if (!homeOut || !awayOut || !drawOut) continue;

      const p1 = Number(homeOut.price);
      const px = Number(drawOut.price);
      const p2 = Number(awayOut.price);
      const p1x = Number((1 / (1 / p1 + 1 / px)).toFixed(2));
      const px2 = Number((1 / (1 / p2 + 1 / px)).toFixed(2));

      const key = `${ev.home_team} vs ${ev.away_team}`.toLowerCase();
      byMatch.set(key, { o1: p1, ox: px, o2: p2, o1x: p1x, ox2: px2 });
    }

    return { active: true, byMatch };
  } catch (err) {
    return { active: true, error: String(err?.message || err), byMatch: new Map() };
  }
}
