import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { RealtimeMissionEngine } from './realtime.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const PORT = Number(process.env.PORT) || 3000;

const app = express();
app.use(cors());
app.use(express.json());

const realtimeEngine = new RealtimeMissionEngine();
realtimeEngine.start(30000);

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'apex-21-engine-intel',
    realtimeStatus: realtimeEngine.snapshot.status,
    syncCount: realtimeEngine.snapshot.syncCount,
    lastSyncUtc: realtimeEngine.snapshot.lastSyncUtc,
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/realtime/snapshot', (_req, res) => {
  res.json(realtimeEngine.snapshot);
});

app.post('/api/realtime/sync', async (_req, res) => {
  const snapshot = await realtimeEngine.syncNow();
  res.json(snapshot);
});

app.get('/api/realtime/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  realtimeEngine.addClient(res);

  const heartbeat = setInterval(() => {
    try {
      res.write(`event: heartbeat\ndata: ${JSON.stringify({ ts: new Date().toISOString() })}\n\n`);
    } catch {
      clearInterval(heartbeat);
    }
  }, 15000);

  req.on('close', () => {
    clearInterval(heartbeat);
  });
});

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

app.get('/api/sportmonks/fixtures', async (req, res) => {
  const date = String(req.query.date || '').trim();
  const token = String(req.query.token || process.env.SPORTMONKS_API_TOKEN || '').trim();

  if (!token) {
    return res.status(400).json({ error: 'Missing SportMonks API token.' });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return res.status(400).json({ error: 'Invalid date format (expected YYYY-MM-DD).' });
  }

  try {
    const url = `https://api.sportmonks.com/v3/football/fixtures/date/${encodeURIComponent(
      date
    )}?api_token=${encodeURIComponent(token)}&include=league;participants;scores;odds&per_page=100`;

    const upstream = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!upstream.ok) {
      const text = await upstream.text().catch(() => '');
      return res.status(upstream.status).json({
        error: `SportMonks returned HTTP ${upstream.status}`,
        detail: text.slice(0, 240),
      });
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

    return res.json({ date, count: fixtures.length, fixtures });
  } catch (err) {
    return res.status(502).json({
      error: 'Failed to reach SportMonks API v3.',
      detail: err instanceof Error ? err.message : String(err),
    });
  }
});

// Serve production Vite build when dist/ exists
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.use((req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`APEX 21-ENGINE INTEL real-time mission server running at http://localhost:${PORT}`);
});
