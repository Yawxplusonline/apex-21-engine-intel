export async function GET() {
  return Response.json({
    status: 'ok',
    service: 'apex-21-engine-intel',
    runtime: 'vercel-function',
    timestamp: new Date().toISOString(),
  });
}
