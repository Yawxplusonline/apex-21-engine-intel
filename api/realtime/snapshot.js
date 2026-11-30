import { fetchRealtimeSnapshot } from '../../server/realtime.js';

export async function GET() {
  try {
    const snapshot = await fetchRealtimeSnapshot();
    return Response.json(snapshot, {
      headers: {
        'Cache-Control': 'public, s-maxage=15, stale-while-revalidate=30',
      },
    });
  } catch (err) {
    console.error('[api/realtime/snapshot] error:', err);
    return Response.json(
      { error: 'Failed to fetch real-time snapshot', detail: String(err?.message || err) },
      { status: 502 }
    );
  }
}
