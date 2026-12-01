import { readPersistentLedger, upsertPersistentLedger } from '../server/ledger.js';

export async function GET() {
  try {
    const data = await readPersistentLedger();
    return Response.json(data, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (err) {
    console.error('[api/ledger GET] error:', err);
    return Response.json({ error: 'Failed to read ledger' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}));
    const entries = Array.isArray(body.entries) ? body.entries : [];
    const reset = Boolean(body.reset);
    const data = await upsertPersistentLedger(entries, { reset });
    return Response.json(data, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (err) {
    console.error('[api/ledger POST] error:', err);
    return Response.json({ error: 'Failed to update ledger' }, { status: 500 });
  }
}
