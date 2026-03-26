# IndexFusion

https://indexfusion.org/

**A real-time financial intelligence dashboard that puts institutional-grade market data on your screen — for free.**

No build tools. No backend. One HTML file. Open it in a browser and you have live macro data, portfolio tracking, investment journaling, and social stock discussions — all synced across devices via Firebase.

![IndexFusion Dashboard](index-fusion.png)

---

## Why IndexFusion?

Most retail investors piece together their market view from 5-10 tabs — Yahoo Finance for quotes, TradingView for charts, Twitter for sentiment, Google for news, and a spreadsheet for tracking. IndexFusion collapses all of that into one dark-mode dashboard that loads instantly and stays current.

### What you can do with it

**See the macro picture in one glance.** Fed rates, treasury yields, equity indices, crypto, commodities, volatility, and forex — all updating live. The Signal Matrix scores 10 macro indicators and tells you whether the market is in RISK-ON, NEUTRAL, or RISK-OFF regime. You don't need to be a macro strategist to benefit — the signals do the interpretation for you.

**Track your portfolio across US and Indian markets.** Add stocks to your watchlist, record your holdings (shares + cost basis), and see real-time P&L. Create multiple portfolios for different strategies. Everything syncs to the cloud — check your portfolio on your laptop, then pick up on your phone.

**Build conviction with an investment journal.** Hover over any card — any metric, any signal, any stock — and jot down what you're thinking. Tag it, mark your sentiment (bullish/bearish/neutral), and move on. Over time, your journal becomes a record of your decision-making. When a stock moves, you can see exactly what you thought three months ago and learn from it.

**Discuss stocks with your circle.** Add friends, start per-stock discussions, and see who's thinking what about the stocks you both follow. Real-time chat, persistent history, notification bell when someone messages you.

**Track Stock details like earnings beats and misses over time.** See which quarters a company beat or missed analyst estimates. Yahoo Finance only shows 4 quarters — IndexFusion syncs earnings data to Firebase so it accumulates over time. After a year, you'll have 8+ quarters of earnings history for every stock you've ever looked at.

---

## Features

### Market Data (Live)

| Category | What you get | Source |
|----------|-------------|--------|
| **US Equities** | S&P 500, Dow, Nasdaq, Russell 2000 — live quotes + intraday charts | Finnhub / Yahoo |
| **India Equities** | NIFTY 50 + 6,000+ NSE/BSE stocks with search, charts, and news | Yahoo / Screener.in |
| **Global Indices** | Nikkei 225, Shanghai Composite | Finnhub |
| **Crypto** | Bitcoin, Ethereum — price + 24h change + Fear & Greed Index | CoinGecko / Alternative.me |
| **Commodities** | Gold (XAU/USD), Crude Oil (WTI) | Finnhub forex |
| **Treasury Yields** | 2Y, 10Y, 20Y, 30Y yields + interactive yield curve chart | treasury.gov |
| **Forex** | USD/INR, DXY (Dollar Index — computed from real exchange rates) | Frankfurter API |
| **Volatility** | CBOE VIX, India VIX, BTC Volatility (DVOL) | Yahoo / Deribit |
| **Fed Policy** | Current rate, CPI, PCE, PPI | Dashboard reference |

### Signal Matrix

10 macro indicators scored in real-time — each one tells you if it's bullish, bearish, or neutral:

```
  Signal                  Value     Bias        Implication
  ────────────────────────────────────────────────────────────
  10Y-2Y Spread           +0.42%    Bullish     No recession signal
  CBOE VIX                14.2      Calm        Low fear
  WTI Crude               $78.50    Neutral     Stable energy costs
  DXY                     104.3     Bearish     Strong dollar pressures EM
  Gold                    $2,340    Bullish     Flight to safety bid
  Bitcoin Momentum        +12.4%    Bullish     Risk appetite rising
  S&P 500 Momentum        +8.2%    Bullish     Trend intact
  India VIX               12.8      Calm        Low domestic fear
  Global Equities         Mixed     Neutral     Divergent signals
  BTC Volatility          52.3      Elevated    Crypto uncertainty
  ────────────────────────────────────────────────────────────
  REGIME: RISK-ON                   Score: 7/10
```

The composite score gives you a single number: is this a market to lean into or pull back from?

### Portfolio & Watchlist

- Multiple portfolios with custom names
- Per-stock holdings tracking (shares, cost basis, current value, P&L)
- Portfolio summary: total value, gain/loss, cash balance
- US + India market toggle — search 6,000+ Indian stocks by company name
- Real-time price updates with color-coded changes

### Investment Journal

- Click the pencil icon on *any* card to capture your thoughts
- Tag entries, mark sentiment (bullish/bearish/neutral)
- Three views: Timeline, By Symbol, By Tag
- Full-text search across all notes
- Synced to Firebase — your journal follows you across devices

### Charts

- **Yield Curve** — interactive 11-point curve from 1M to 30Y
- **Intraday** — S&P 500, Nasdaq, Nifty 50 (5-minute candles, auto-refresh)
- **Historical** — Nasdaq / S&P / Nifty overlaid with 8 timeframes (30D to 5Y), normalized % view

### News & Predictions

- **Company News** — Finnhub for US, Google News for India
- **Global Macro News** — aggregated from multiple queries
- **Polymarket** — live prediction market odds sorted by 24h volume
- **Trump / Truth Social** — RSS feed

### Social — My Investing Circle

- Search and invite friends on IndexFusion
- Real-time notification bell with pending invite count
- Per-stock 1:1 chat with circle members
- Persistent chat history synced via Firestore

### Earnings Tracker

- PE ratio and market cap in stock detail popup
- Last 4+ quarters: EPS actual vs estimate, beat/miss percentage
- **Firebase sync** — earnings data accumulates over time beyond Yahoo's 4-quarter limit
- Color-coded: green for beats, red for misses

---

## Architecture

```
                           IndexFusion
  ┌──────────────────────────────────────────────────────┐
  │                   index.html                          │
  │              (single file, ~580 KB)                   │
  │                                                       │
  │   Tailwind CSS (CDN)  ·  Chart.js  ·  Vanilla JS     │
  │                                                       │
  │   ┌─────────────┐  ┌──────────────┐  ┌────────────┐  │
  │   │  Dashboard   │  │  Portfolio   │  │  Journal    │  │
  │   │  (macro,     │  │  (watchlist, │  │  (notes,    │  │
  │   │   signals,   │  │   holdings,  │  │   tags,     │  │
  │   │   charts)    │  │   P&L)       │  │   sentiment)│  │
  │   └──────┬───────┘  └──────┬───────┘  └──────┬──────┘  │
  │          │                 │                  │         │
  │          └─────────────────┼──────────────────┘         │
  │                            │                            │
  └────────────────────────────┼────────────────────────────┘
                               │
                ┌──────────────┼──────────────┐
                │              │              │
                ▼              ▼              ▼
  ┌──────────────────┐  ┌───────────┐  ┌──────────────────┐
  │  Direct APIs      │  │  Firebase  │  │  CORS Proxy      │
  │  (no proxy)       │  │           │  │  (Cloudflare      │
  │                   │  │  Auth     │  │   Worker)         │
  │  · Finnhub        │  │  Firestore│  │                   │
  │  · CoinGecko      │  │  Offline  │  │  · Yahoo Finance  │
  │  · Alternative.me │  │  Sync     │  │  · Screener.in    │
  │  · Frankfurter    │  │           │  │  · Google News    │
  │  · treasury.gov   │  │           │  │  · Polymarket     │
  └──────────────────┘  └───────────┘  │  · TruthSocial    │
                                        │  · Deribit         │
                                        └──────────────────┘
```

**Zero build step.** No webpack, no npm scripts, no compilation. Open `index.html` in a browser.

---

## Quick Start

### 1. Clone and open

```bash
git clone https://github.com/sauravbehera/marketpulse.git
cd marketpulse
open index.html
```

The dashboard loads immediately with crypto, forex, treasury yields, and news. No API key needed for these.

### 2. Add a Finnhub API key (free)

To unlock US equity quotes, company news, and earnings dates:

1. Register at [finnhub.io](https://finnhub.io/) — the free tier (60 calls/min) is plenty
2. Copy your API key
3. Paste it in the **Settings** section of the dashboard (sidebar > Settings)

The key is stored in `localStorage` and optionally synced to Firebase.

### 3. Deploy the CORS proxy (optional but recommended)

Some APIs (Yahoo Finance, Screener.in, Google News) block direct browser requests. The included Cloudflare Worker handles this.

```bash
cd workers/cors-proxy
npm install
npx wrangler deploy
```

This gives you a URL like `https://your-worker.workers.dev`. Paste it in Settings > Proxy URL.

> **Without the proxy:** Portfolio charts, India stock data, PE/earnings, Polymarket, and some news feeds won't load. Everything else works fine.

### 4. Sign in with Google (optional)

Click **Sign In** in the header to unlock:
- Cloud sync of portfolios, journal, and settings across devices
- My Investing Circle (friends + stock chat)
- Earnings history accumulation in Firebase

Firebase is pre-configured — just sign in and go.

---

## Data Sources

All data sources are free. No premium APIs required.

| Source | Key? | What it powers |
|--------|------|----------------|
| [Finnhub](https://finnhub.io/) | Free key | US equity quotes, forex candles (gold, oil), company news, earnings calendar |
| [Yahoo Finance](https://finance.yahoo.com/) | None (via proxy) | Intraday/daily charts, PE ratio, market cap, earnings history, India indices |
| [CoinGecko](https://www.coingecko.com/) | None | Bitcoin & Ethereum prices |
| [Alternative.me](https://alternative.me/crypto/fear-and-greed-index/) | None | Crypto Fear & Greed Index |
| [Frankfurter](https://www.frankfurter.app/) | None | Exchange rates for DXY calculation |
| [treasury.gov](https://home.treasury.gov/) | None | US Treasury yield curve data |
| [Screener.in](https://www.screener.in/) | None (via proxy) | Indian company search & charts |
| [Polymarket](https://polymarket.com/) | None (via proxy) | Prediction market odds |
| [Deribit](https://www.deribit.com/) | None (via proxy) | BTC volatility index (DVOL) |

---

## Firebase Setup (for your own instance)

If you want to run your own Firebase backend:

1. Create a project at [console.firebase.google.com](https://console.firebase.google.com/)
2. Enable **Authentication** (Google sign-in provider)
3. Enable **Cloud Firestore**
4. Replace the Firebase config in `index.html` (~line 12108):

```javascript
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};
```

5. Deploy security rules:

```bash
npx firebase-tools deploy --only firestore:rules
```

The `firestore.rules` file in the repo covers users, invitations, stock chats, and earnings history.

---

## CORS Proxy

The Cloudflare Worker at `workers/cors-proxy/` proxies APIs that block browser CORS requests.

| Route | Upstream | Purpose |
|-------|----------|---------|
| `GET /yahoo?symbol=X&type=quote` | Yahoo Finance v10 | PE, market cap, earnings (crumb auth) |
| `GET /yahoo?symbol=X&type=intraday` | Yahoo Finance v8 | 5-minute candle data |
| `GET /yahoo?symbol=X&type=daily` | Yahoo Finance v8 | 5-day daily candles |
| `GET /screener?action=search&q=X` | Screener.in | Indian company search |
| `GET /screener?action=chart&id=X&days=5` | Screener.in | Indian stock price chart |
| `GET /google-news?q=X&count=N` | Google News RSS | News articles (parsed to JSON) |
| `GET /polymarket?limit=N` | Polymarket Gamma API | Prediction markets |
| `GET /deribit` | Deribit API | BTC DVOL (cached 5 min) |
| `GET /rss` | TruthSocial | Trump posts RSS feed |
| `GET /health` | — | Status check |

Deploy your own:

```bash
cd workers/cors-proxy
npm install
npx wrangler deploy
```

---

## How to Extract Maximum Value

### Daily morning routine (2 minutes)

1. Open IndexFusion
2. Scan the **Signal Matrix** — check the regime badge (RISK-ON / NEUTRAL / RISK-OFF)
3. Glance at **Treasury Yields** — is the yield curve inverting? (recession signal)
4. Check **VIX** — is fear spiking? Below 15 = calm, above 25 = markets are nervous
5. Check your **Portfolio P&L** — how did overnight moves affect your holdings?
6. Skim **Macro News** — anything market-moving?

You now have the same market context that institutional analysts spend an hour building.

### Before buying or selling a stock

1. Click the stock in your watchlist to open the detail popup
2. Check **PE ratio** — is it expensive relative to history?
3. Check **Earnings History** — has the company been beating or missing estimates?
4. Read **Recent News** — any catalysts or red flags?
5. Click the **pencil icon** and write your thesis: *why* you're buying/selling, *what* would change your mind
6. Come back in 3 months — your journal entry is waiting. Did your thesis play out?

### Weekly review (5 minutes)

1. Go to **My Journal** and filter by this week
2. Review what you were bullish/bearish on
3. Check if those calls were right — this feedback loop is how you improve
4. Look at the **Signal Matrix** trend — is the macro environment shifting?

### For India-focused investors

- Toggle the watchlist to **India mode** to search 6,000+ NSE/BSE stocks
- NIFTY 50 tracks live with an intraday chart
- India VIX is in the Signal Matrix — see domestic fear alongside global
- Stock news pulls from Google News with India-specific filtering

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Vanilla JavaScript — no frameworks |
| Styling | Tailwind CSS via CDN |
| Charts | Chart.js 4.4.1 |
| Fonts | Inter (UI), JetBrains Mono (data) |
| Auth & Sync | Firebase Auth + Cloud Firestore |
| Proxy | Cloudflare Workers (TypeScript) |
| Build tools | None |

---

## Project Structure

```
marketpulse/
├── index.html                 # The entire dashboard (~580 KB)
├── firestore.rules            # Firestore security rules
├── firebase.json              # Firebase deployment config
├── .firebaserc                # Firebase project binding
├── India-equity-clean.csv     # 6,000+ NSE/BSE stock tickers
├── CLAUDE.md                  # AI assistant project conventions
├── TODOS.md                   # Feature roadmap
└── workers/
    └── cors-proxy/
        ├── src/index.ts       # Cloudflare Worker source
        ├── wrangler.toml      # Worker deployment config
        └── package.json
```

---

## Contributing

Contributions are welcome. The codebase is one HTML file — large, but `Ctrl+F` is your best friend.

**Areas where help is appreciated:**

- Chart annotations — overlay journal entries on price charts
- Light theme toggle
- Journal export to CSV/PDF
- Push notifications for circle messages
- Additional macro signal indicators
- Mobile PWA support

**To contribute:**

1. Fork the repo
2. Make changes to `index.html` (or the CORS proxy worker)
3. Test by opening `index.html` in a browser
4. Submit a PR

No build step. No CI to break. No dependency hell.

---

## License

MIT — see [LICENSE](LICENSE) for details.

---

*Built by [Saurav Behera](https://github.com/sauravbehera)*
