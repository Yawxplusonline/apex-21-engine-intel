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
