// IndexFusion CORS Proxy — Cloudflare Worker
// Proxies Yahoo Finance, Screener.in, and TruthSocial RSS
// to bypass CORS restrictions for the client-side dashboard.

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function corsJson(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

function corsResponse(body: string, contentType: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': contentType },
  });
}

function errorResponse(msg: string, status: number): Response {
  return corsJson({ error: msg }, status);
}

// ─── Yahoo Finance proxy ─────────────────────────────────────────
async function handleYahoo(url: URL): Promise<Response> {
  const symbol = url.searchParams.get('symbol');
  const type = url.searchParams.get('type') || 'intraday';
  if (!symbol) return errorResponse('Missing symbol parameter', 400);

  // Quote summary — returns PE, market cap via crumb-authenticated endpoint
  if (type === 'quote') {
    try {
      // Step 1: Get cookie from Yahoo
      const cookieRes = await fetch('https://fc.yahoo.com/', {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        redirect: 'manual',
      });
      const setCookies = cookieRes.headers.getAll?.('set-cookie') || [];
      const rawHeader = cookieRes.headers.get('set-cookie') || '';
      const cookies = setCookies.length ? setCookies : (rawHeader ? [rawHeader] : []);
      const cookieStr = cookies.map((c: string) => c.split(';')[0]).join('; ');

      // Step 2: Get crumb
      const crumbRes = await fetch('https://query2.finance.yahoo.com/v1/test/getcrumb', {
        headers: { 'User-Agent': 'Mozilla/5.0', 'Cookie': cookieStr },
      });
      if (!crumbRes.ok) return errorResponse(`Yahoo crumb failed: ${crumbRes.status}`, 502);
      const crumb = await crumbRes.text();

      // Step 3: Fetch quote summary with crumb
      const yahooUrl = `https://query2.finance.yahoo.com/v10/finance/quoteSummary/${encodeURIComponent(symbol)}?modules=summaryDetail,price,earningsHistory&crumb=${encodeURIComponent(crumb)}`;
      const res = await fetch(yahooUrl, {
        headers: { 'User-Agent': 'Mozilla/5.0', 'Cookie': cookieStr },
      });
      if (!res.ok) return errorResponse(`Yahoo returned ${res.status}`, res.status);
      const data = await res.json();
      return corsJson(data);
    } catch (e: any) {
      return errorResponse(`Yahoo quote fetch failed: ${e.message}`, 502);
    }
  }

  const params = type === 'daily'
    ? 'range=5d&interval=1d'
    : 'range=1d&interval=5m';

  const yahooUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?${params}`;

  try {
    const res = await fetch(yahooUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
    });
    if (!res.ok) return errorResponse(`Yahoo returned ${res.status}`, res.status);
    const data = await res.json();
    return corsJson(data);
  } catch (e: any) {
    return errorResponse(`Yahoo fetch failed: ${e.message}`, 502);
  }
}

// ─── Screener.in proxy ───────────────────────────────────────────
async function handleScreener(url: URL): Promise<Response> {
  const action = url.searchParams.get('action');

  if (action === 'search') {
    const q = url.searchParams.get('q');
    if (!q) return errorResponse('Missing q parameter', 400);
    const screenerUrl = `https://www.screener.in/api/company/search/?q=${encodeURIComponent(q)}`;
    try {
      const res = await fetch(screenerUrl, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
      });
      if (!res.ok) return errorResponse(`Screener returned ${res.status}`, res.status);
      const data = await res.json();
      return corsJson(data);
    } catch (e: any) {
      return errorResponse(`Screener fetch failed: ${e.message}`, 502);
    }
  }

  if (action === 'chart') {
    const id = url.searchParams.get('id');
    const days = url.searchParams.get('days') || '5';
    if (!id) return errorResponse('Missing id parameter', 400);
    const screenerUrl = `https://www.screener.in/api/company/${encodeURIComponent(id)}/chart/?q=Price&days=${days}`;
    try {
      const res = await fetch(screenerUrl, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
      });
      if (!res.ok) return errorResponse(`Screener returned ${res.status}`, res.status);
      const data = await res.json();
      return corsJson(data);
    } catch (e: any) {
      return errorResponse(`Screener fetch failed: ${e.message}`, 502);
    }
  }

  return errorResponse('Missing or invalid action parameter (search|chart)', 400);
}

// ─── TruthSocial RSS proxy ──────────────────────────────────────
async function handleRss(): Promise<Response> {
  const rssUrl = 'https://www.trumpstruth.org/feed';
  try {
    const res = await fetch(rssUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
    });
    if (!res.ok) return errorResponse(`RSS returned ${res.status}`, res.status);
    const text = await res.text();
    return corsResponse(text, 'application/xml');
  } catch (e: any) {
    return errorResponse(`RSS fetch failed: ${e.message}`, 502);
  }
}

// ─── Google News RSS proxy (for Indian stock news) ──────────────
async function handleGoogleNews(url: URL): Promise<Response> {
  const query = url.searchParams.get('q');
  const count = parseInt(url.searchParams.get('count') || '5', 10);
  if (!query) return errorResponse('Missing q parameter', 400);

  const googleUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-IN&gl=IN&ceid=IN:en`;

  try {
    const res = await fetch(googleUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
    });
    if (!res.ok) return errorResponse(`Google News returned ${res.status}`, res.status);
    const xml = await res.text();

    // Parse RSS XML to extract items
    const items: Array<{title: string; link: string; source: string; pubDate: string}> = [];
    const itemRegex = /<item>([\s\S]*?)<\/item>/g;
    let match;
    while ((match = itemRegex.exec(xml)) !== null && items.length < count) {
      const block = match[1];
      const title = (block.match(/<title>([\s\S]*?)<\/title>/)?.[1] || '').replace(/<!\[CDATA\[|\]\]>/g, '').trim();
      const link = block.match(/<link>([\s\S]*?)<\/link>/)?.[1]?.trim() || '';
      const source = (block.match(/<source[^>]*>([\s\S]*?)<\/source>/)?.[1] || '').replace(/<!\[CDATA\[|\]\]>/g, '').trim();
      const pubDate = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1]?.trim() || '';
      if (title) items.push({ title, link, source, pubDate });
    }

    return corsJson({ articles: items });
  } catch (e: any) {
    return errorResponse(`Google News fetch failed: ${e.message}`, 502);
  }
}

// ─── Deribit proxy (BTC DVOL — cached 5 min to avoid rate limits) ─
let _deribitCache: { data: unknown; ts: number } | null = null;
const DERIBIT_CACHE_TTL = 300000; // 5 minutes

async function handleDeribit(): Promise<Response> {
  // Serve from cache if fresh
  if (_deribitCache && Date.now() - _deribitCache.ts < DERIBIT_CACHE_TTL) {
    return corsJson(_deribitCache.data);
  }
  const now = Date.now();
  const start = now - 7200000; // last 2 hours
  const params = `currency=BTC&resolution=3600&start_timestamp=${start}&end_timestamp=${now}`;
  const urls = [
    `https://www.deribit.com/api/v2/public/get_volatility_index_data?${params}`,
    `https://deribit.com/api/v2/public/get_volatility_index_data?${params}`,
  ];
  for (const deribitUrl of urls) {
    try {
      const res = await fetch(deribitUrl, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        redirect: 'follow',
      });
      if (res.status === 429) continue;
      if (!res.ok) continue;
      const json: any = await res.json();
      const data = json?.result?.data;
      if (!data || !data.length) continue;
      const latest = data[data.length - 1];
      const result = { result: { index_price: latest[4] } };
      _deribitCache = { data: result, ts: Date.now() };
      return corsJson(result);
    } catch {
      continue;
    }
  }
  // Serve stale cache if available
  if (_deribitCache) return corsJson(_deribitCache.data);
  return errorResponse('Deribit rate limited or unavailable', 429);
}

// ─── Bonds proxy (Japan, India, China 10Y yields — cached 5 min) ─
let _bondsCache: { data: unknown; ts: number } | null = null;
const BONDS_CACHE_TTL = 300000; // 5 minutes

async function handleBonds(): Promise<Response> {
  if (_bondsCache && Date.now() - _bondsCache.ts < BONDS_CACHE_TTL) {
    return corsJson(_bondsCache.data);
  }
  const symbols = 'JP10Y-JP|IN10Y-IN|CN10Y-CN';
  const cnbcUrl = `https://quote.cnbc.com/quote-html-webservice/restQuote/symbolType/symbol?symbols=${symbols}&output=json`;
  try {
    const res = await fetch(cnbcUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0', 'Accept': 'application/json' },
    });
    if (!res.ok) return errorResponse(`CNBC returned ${res.status}`, res.status);
    const data = await res.json();
    _bondsCache = { data, ts: Date.now() };
    return corsJson(data);
  } catch (e: any) {
    if (_bondsCache) return corsJson(_bondsCache.data);
    return errorResponse(`Bonds fetch failed: ${e.message}`, 502);
  }
}

// ─── Polymarket proxy ────────────────────────────────────────────
async function handlePolymarket(url: URL): Promise<Response> {
  const limit = url.searchParams.get('limit') || '100';
  const polyUrl = `https://gamma-api.polymarket.com/markets?closed=false&limit=${encodeURIComponent(limit)}&order=volume24hr&ascending=false`;
  try {
    const res = await fetch(polyUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
    });
    if (!res.ok) return errorResponse(`Polymarket returned ${res.status}`, res.status);
    const data = await res.json();
    return corsJson(data);
  } catch (e: any) {
    return errorResponse(`Polymarket fetch failed: ${e.message}`, 502);
  }
}

// ─── Router ──────────────────────────────────────────────────────
export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }
    if (request.method !== 'GET') {
      return errorResponse('Method not allowed', 405);
    }

    const url = new URL(request.url);
    const path = url.pathname;

    if (path === '/yahoo') return handleYahoo(url);
    if (path === '/google-news') return handleGoogleNews(url);
    if (path === '/screener') return handleScreener(url);
    if (path === '/rss') return handleRss();
    if (path === '/deribit') return handleDeribit();
    if (path === '/polymarket') return handlePolymarket(url);
    if (path === '/bonds') return handleBonds();
    if (path === '/health') return corsJson({ status: 'ok', routes: ['/yahoo', '/google-news', '/screener', '/rss', '/deribit', '/polymarket', '/bonds'] });

    return errorResponse('Not found. Routes: /yahoo, /google-news, /screener, /rss, /deribit, /polymarket, /bonds, /health', 404);
  },
};
