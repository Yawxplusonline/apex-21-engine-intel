import { fetchRealtimeSnapshot } from '../../server/realtime.js';

export async function POST() {
  try {
    const snapshot = await fetchRealtimeSnapshot();
    return Response.json(snapshot, {
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    console.error('[api/realtime/sync] error:', err);
    return Response.json(
      { error: 'Failed to sync real-time fixtures', detail: String(err?.message || err) },
      { status: 502 }
    );
  }
}

export async function GET() {
  return POST();
}
