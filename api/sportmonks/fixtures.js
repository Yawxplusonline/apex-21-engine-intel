function extractOdds(oddsList = []) {
  let o1 = null;
  let ox = null;
  let o2 = null;
  let o15 = null;

  for (const item of oddsList) {
    const label = String(item.label || item.name || '').toLowerCase();
    const val = parseFloat(item.value);
    if (!Number.isFinite(val) || val <= 1.0) continue;

    if (
      item.market_id === 1 ||
      String(item.market_description || '').toLowerCase().includes('fulltime result')
    ) {
      if ((label === '1' || label === 'home') && !o1) o1 = val;
      if ((label === 'x' || label === 'draw') && !ox) ox = val;
      if ((label === '2' || label === 'away') && !o2) o2 = val;
    }

    if (String(item.total || '').includes('1.5') && label.includes('over') && !o15) {
      o15 = val;
    }
  }

  return { o1, ox, o2, o15 };
}

function extractFullTimeScore(scores = [], homeId, awayId) {
  let h = null;
  let a = null;
  for (const s of scores) {
    const desc = String(s.description || '').toUpperCase();
    if (desc === 'CURRENT' || desc === '2ND_HALF' || desc === 'FT') {
      if (s.participant_id === homeId) h = s.score?.goals;
      if (s.participant_id === awayId) a = s.score?.goals;
    }
  }
  if (h !== null && a !== null && h !== undefined && a !== undefined) {
    return `${h} - ${a}`;
  }
  return null;
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const date = String(searchParams.get('date') || '').trim();
  const token = String(searchParams.get('token') || process.env.SPORTMONKS_API_TOKEN || '').trim();

  if (!token) {
    return Response.json({ error: 'Missing SportMonks API token.' }, { status: 400 });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return Response.json({ error: 'Invalid date format (expected YYYY-MM-DD).' }, { status: 400 });
  }

  try {
    const url = `https://api.sportmonks.com/v3/football/fixtures/date/${encodeURIComponent(
      date
    )}?api_token=${encodeURIComponent(token)}&include=league;participants;scores;odds&per_page=100`;

    const upstream = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!upstream.ok) {
      const text = await upstream.text().catch(() => '');
      return Response.json(
        {
          error: `SportMonks returned HTTP ${upstream.status}`,
          detail: text.slice(0, 240),
        },
        { status: upstream.status }
      );
    }

    const json = await upstream.json();
    const rawFixtures = Array.isArray(json.data) ? json.data : [];

    const fixtures = rawFixtures.map((fx) => {
      const participants = Array.isArray(fx.participants) ? fx.participants : [];
      const home = participants.find((p) => p.meta?.location === 'home') || participants[0];
      const away = participants.find((p) => p.meta?.location === 'away') || participants[1];
      const matchName =
        home && away ? `${home.name} vs ${away.name}` : fx.name || 'Home vs Away';
      const leagueLabel = fx.league?.name || 'Unknown League';

      const kickoffUtc = fx.starting_at
        ? `${fx.starting_at.replace(' ', 'T')}Z`
        : `${date}T18:00:00Z`;
      const time = fx.starting_at ? `${fx.starting_at.slice(11, 16)} GMT` : '18:00 GMT';
      const { o1, ox, o2, o15 } = extractOdds(fx.odds || []);
      const isFinished = [5, 7, 8].includes(Number(fx.state_id));
      const finalScore = isFinished
        ? extractFullTimeScore(fx.scores || [], home?.id, away?.id)
        : null;

      return {
        id: fx.id,
        leagueLabel,
        match: matchName,
        time,
        kickoffUtc,
        o1,
        ox,
        o2,
        o15,
        isFinished,
        finalScore,
        dataSource: 'SportMonks API v3',
      };
    });

    return Response.json({ date, count: fixtures.length, fixtures });
  } catch (err) {
    console.error('[api/sportmonks/fixtures] error:', err);
    return Response.json(
      {
        error: 'Failed to reach SportMonks API v3.',
        detail: err instanceof Error ? err.message : String(err),
      },
      { status: 502 }
    );
  }
}
