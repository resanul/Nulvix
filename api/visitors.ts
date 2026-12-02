const COUNTER_NAMESPACE = 'zerotrace-peach-vercel-app';
const COUNTER_KEY = 'visitors';
const ABACUS_BASE = 'https://abacus.jasoncameron.dev';

interface AbacusResponse {
  value?: number;
}

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const mode = url.searchParams.get('mode') === 'hit' ? 'hit' : 'get';
  const endpoint = `${ABACUS_BASE}/${mode}/${COUNTER_NAMESPACE}/${COUNTER_KEY}`;

  try {
    const upstream = await fetch(endpoint, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(3500),
    });

    if (upstream.status === 404 && mode === 'get') {
      return Response.json(
        { count: 0, source: 'abacus', initialized: false },
        {
          status: 200,
          headers: { 'Cache-Control': 'no-store, max-age=0' },
        },
      );
    }

    if (!upstream.ok) {
      throw new Error(`Counter upstream responded with HTTP ${upstream.status}`);
    }

    const payload = (await upstream.json()) as AbacusResponse;
    const count =
      typeof payload.value === 'number' && Number.isFinite(payload.value)
        ? payload.value
        : null;

    return Response.json(
      { count, source: 'abacus', initialized: count !== null },
      {
        status: 200,
        headers: { 'Cache-Control': 'no-store, max-age=0' },
      },
    );
  } catch (error) {
    console.error('[api/visitors] Failed to fetch visitor count:', error);
    return Response.json(
      { count: null, source: 'fallback', initialized: false },
      {
        status: 200,
        headers: { 'Cache-Control': 'no-store, max-age=0' },
      },
    );
  }
}
