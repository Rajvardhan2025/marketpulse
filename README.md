<p align="center">
  <img src="index-fusion.png" alt="IndexFusion Dashboard" width="100%"/>
</p>

<h1 align="center">IndexFusion</h1>

<p align="center">
  <strong>Your investing brain, in one tab.</strong>
  <br/>
  Real-time markets. Portfolio tracking. Investment journal. Stock chat with friends.
  <br/>
  All in a single HTML file. No build tools. No backend. Just open it.
</p>

<p align="center">
  <a href="https://indexfusion.org">indexfusion.org</a>&nbsp;&nbsp;&bull;&nbsp;&nbsp;
  <a href="https://github.com/sauravbehera/marketpulse">GitHub</a>&nbsp;&nbsp;&bull;&nbsp;&nbsp;
  <a href="#quick-start">Get Started in 30 Seconds</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/build-none_needed-brightgreen?style=flat-square" alt="No Build" />
  <img src="https://img.shields.io/badge/dependencies-0-blue?style=flat-square" alt="Zero Dependencies" />
  <img src="https://img.shields.io/badge/file-1_HTML-orange?style=flat-square" alt="Single File" />
  <img src="https://img.shields.io/badge/cost-free-success?style=flat-square" alt="Free" />
  <img src="https://img.shields.io/badge/license-MIT-lightgrey?style=flat-square" alt="MIT License" />
</p>

---

## Why IndexFusion!

Most retail investors live across **10 browser tabs** — Yahoo Finance for quotes, TradingView for charts, Twitter for sentiment, Google for news, a spreadsheet for tracking, WhatsApp for discussing trades with friends.

**IndexFusion collapses all of that into one dashboard.**

Live macro data. Multiple portfolio tracking. An investment journal that remembers what you were thinking. Real-time stock chat with your investing friends. Prediction markets. Earnings history that grows over time. Pre-market quotes before the bell.

And the whole thing is **one HTML file**. No webpack. No npm. No framework. Download it, open it, and you're running institutional-grade market intelligence.

---

## What Makes This Different

```
┌──────────────────────────────────────────────────────────────────┐
│                                                                  │
│   Yahoo Finance    →  Quotes + Charts                            │
│   TradingView      →  Technical Analysis                         │
│   Twitter/X        →  Sentiment & Discussion    ═══╗             │
│   Google News      →  Company News                 ║             │
│   Google Sheets    →  Portfolio Tracking            ║             │
│   WhatsApp         →  Stock Discussions             ╠══► ONE TAB │
│   Polymarket       →  Prediction Markets            ║             │
│   FRED / Treasury  →  Macro Data                    ║             │
│   Your Notebook    →  Investment Thesis           ═══╝             │
│                                                                  │
└──────────────────────────────────────────────────────────────────┘
```

---

## Features at a Glance

| | Feature | What It Does |
|---|---|---|
| **1** | [My Investing Circle](#-my-investing-circle) | Find friends, build your investing circle, discuss stocks together |
| **2** | [Per-Stock Chat](#-per-stock-chat) | 1:1 real-time chat about any stock with circle members |
| **3** | [Investment Journal](#-investment-journal) | Capture your thesis on any metric, stock, or signal with sentiment tags |
| **4** | [Multiple Portfolios](#-portfolio--watchlist) | Create portfolios, track holdings, see live P&L across US + India |
| **5** | [Watchlist News & Events](#-watchlist-news--earnings) | Fresh news + upcoming earnings for YOUR stocks, not generic headlines |
| **6** | [Polymarket & Predictions](#-polymarket--predictions) | Live prediction market odds sorted by volume |
| **7** | [Signal Matrix](#-signal-matrix) | 10 macro signals scored in real-time: RISK-ON / NEUTRAL / RISK-OFF |
| **8** | [Live Market Data](#-live-market-data) | Equities, crypto, forex, bonds, commodities, VIX — all updating |
| **9** | [Pre-Market & After-Hours](#-pre-market--after-hours) | Extended hours prices on watchlist cards and index cards |
| **10** | [Earnings Accumulator](#-earnings-accumulator) | Earnings data syncs to Firebase and grows over time — beyond Yahoo's 4Q limit |

---

## The Social Layer

### <img width="20" src="https://api.iconify.design/mdi:account-group.svg?color=%2334d399" /> My Investing Circle

Investing is better with people you trust. IndexFusion has a lightweight social graph built on Firebase:

**Find friends** — Search by name. Send an invitation. They get a real-time notification bell (no page refresh needed). One click to accept.

**Build your circle** — Your circle is your inner ring. The people whose stock opinions you actually care about. Not Twitter randos — your friends, your colleagues, the people who text you "are you seeing NVDA right now?"

**It's simple:**
```
  You                                        Your Friend
  ────                                       ───────────
  Search → "Priya"                           🔔 Bell lights up
  Click [Invite]                             Sees: "Saurav wants to connect"
  Toast: "Invitation sent"                   Clicks [Accept]
                                             ↓
  Your Circle: [Priya ✓]                     Their Circle: [Saurav ✓]
```

Everything syncs in real-time via Firestore. No refresh. No polling. It just works.

### <img width="20" src="https://api.iconify.design/mdi:chat.svg?color=%2360a5fa" /> Per-Stock Chat

This is where it gets good.

Click any stock in your watchlist. The detail popup opens — price, PE, earnings, news. And at the bottom: **a chat section scoped to that stock.**

Pick a friend from your circle. Start discussing. Every message is attached to that stock symbol, forever. Come back in 3 months and the conversation is still there — *"remember when we were debating AAPL at $180?"*

```
  ┌─────────────────────────────────────────────┐
  │  AAPL — Stock Detail                        │
  │  $213.45  ▲ +1.32%                          │
  │  PE: 33.2  |  MCap: $3.28T                  │
  ├─────────────────────────────────────────────┤
  │  📰 Recent News                              │
  │  📊 Earnings History (6 quarters)            │
  ├─────────────────────────────────────────────┤
  │  💬 Chat: Priya | Raj                        │
  │  ┌─────────────────────────────────────┐    │
  │  │ Priya: PE is stretched but the AI   │    │
  │  │        revenue story is real         │    │
  │  │ You:   Agreed. Adding on any dip    │    │
  │  │        below $200                    │    │
  │  │ Priya: Services margins are the     │    │
  │  │        hidden gem nobody talks about │    │
  │  └─────────────────────────────────────┘    │
  │  [Type a message...]            [Send]      │
  └─────────────────────────────────────────────┘
```

Add a new friend to the conversation later? They see the full history. No messages lost.

---

## The Thinking Layer

### <img width="20" src="https://api.iconify.design/mdi:pencil.svg?color=%23fbbf24" /> Investment Journal

Every card on the dashboard — every stock price, every macro signal, every news headline, every chart — has a tiny pencil icon. Click it. Write what you're thinking. Tag it. Mark your sentiment (bullish / bearish / neutral). Done.

**Why this matters:** Three months from now, when that stock has moved 40%, you can go back and read exactly what you were thinking. Were you right? Were you wrong? *What did you miss?*

This is how professional investors build edge — by creating a feedback loop on their own decision-making.

```
  ┌─────────────────────────────────────────────┐
  │  📝 Journal Entry                            │
  │                                              │
  │  "VIX at 14 while yield curve steepens.      │
  │   This is the setup for a melt-up. Adding    │
  │   to QQQ position. Will cut if VIX > 22."   │
  │                                              │
  │  Sentiment: [🟢 Bullish]                     │
  │  Tags: [macro] [volatility] [thesis]         │
  │  Attached to: CBOE VIX card                  │
  │  Date: March 26, 2026                        │
  └─────────────────────────────────────────────┘
```

**Journal views:**
- **Timeline** — everything in chronological order
- **By Symbol** — filter to see all notes on a specific stock
- **Search** — full-text search across all entries

Syncs to Firebase. Write on your laptop, review on your phone.

---

## The Portfolio Layer

### <img width="20" src="https://api.iconify.design/mdi:briefcase.svg?color=%23a78bfa" /> Portfolio & Watchlist

Create multiple portfolios for different strategies:

```
  ┌──────────────────────────────────────────────┐
  │  [Long-Term]  [Swing Trades]  [India]  [+]   │
  ├──────────────────────────────────────────────┤
  │                                              │
  │  AAPL     $213.45  ▲ +1.32%   10 shares     │
  │           Cost: $1,890   Value: $2,134       │
  │           P&L: +$244 (+12.9%)                │
  │                                              │
  │  GOOG     $178.20  ▼ -0.45%    5 shares     │
  │           Cost: $850    Value: $891          │
  │           P&L: +$41 (+4.8%)                  │
  │                                              │
  │  TCS.NS   ₹3,842   ▲ +0.78%   20 shares    │
  │           Cost: ₹72,000  Value: ₹76,840     │
  │           P&L: +₹4,840 (+6.7%)              │
  │                                              │
  ├──────────────────────────────────────────────┤
  │  Total Value: $5,025  |  P&L: +$285 (+6.0%) │
  └──────────────────────────────────────────────┘
```

- **US + India markets** — search 6,000+ NSE/BSE stocks by company name
- **Per-stock holdings** — shares, average cost, real-time P&L
- **Portfolio summary** — total value, total gain/loss
- **Cloud sync** — sign in with Google, your portfolios follow you

---

## The Intelligence Layer

### <img width="20" src="https://api.iconify.design/mdi:newspaper.svg?color=%2338bdf8" /> Watchlist News & Earnings

Not generic market news. **News for YOUR stocks.**

IndexFusion fetches fresh articles for every symbol in your watchlist — Finnhub for US stocks, Google News for Indian stocks. Toggle between US and India with one click.

**Upcoming earnings** are pulled automatically for your watchlist. See the date, quarter, EPS estimate, and revenue estimate — so you never get blindsided by an earnings report.

### <img width="20" src="https://api.iconify.design/mdi:chart-timeline-variant.svg?color=%23f472b6" /> Polymarket & Predictions

Live prediction market odds from Polymarket, sorted by 24-hour trading volume. See what the crowd thinks about elections, Fed decisions, geopolitical events — and trade accordingly.

### <img width="20" src="https://api.iconify.design/mdi:pulse.svg?color=%2334d399" /> Signal Matrix

10 macro indicators. Scored in real-time. One regime badge.

```
  Signal                  Value     Bias        Implication
  ────────────────────────────────────────────────────────────
  10Y-2Y Spread           +0.42%    Bullish     No recession signal
  CBOE VIX                14.2      Calm        Low fear
  WTI Crude               $78.50    Neutral     Stable energy costs
  DXY                     104.3     Bearish     Strong dollar pressures EM
  Gold                    $2,340    Bullish     Flight to safety bid
  BTC Fear & Greed        72        Greed       Risk appetite rising
  S&P 500 Trend           +0.8%     Bullish     Trend intact
  India VIX               12.8      Calm        Low domestic fear
  Global Equities         Mixed     Neutral     Divergent signals
  BTC Volatility          52.3      Elevated    Crypto uncertainty
  ────────────────────────────────────────────────────────────
  REGIME: RISK-ON                   Score: 7/10
```

You don't need to be a macro strategist. The signals do the interpretation. Glance at the badge: **RISK-ON** (green), **NEUTRAL** (amber), or **RISK-OFF** (red). That's your two-second macro read.

### <img width="20" src="https://api.iconify.design/mdi:chart-line.svg?color=%236366f1" /> Live Market Data

| Category | What You Get |
|---|---|
| **US Equities** | S&P 500, Dow, Nasdaq, Russell 2000 — live quotes + 5-min intraday charts |
| **India Equities** | NIFTY 50 + 6,000+ NSE/BSE stocks with search, charts, and news |
| **Global Indices** | Nikkei 225, Shanghai Composite — live via Finnhub |
| **Crypto** | Bitcoin, Ethereum — price, 24h change, Fear & Greed Index |
| **Commodities** | Gold (XAU/USD), Crude Oil (WTI) |
| **Treasury Yields** | 2Y, 10Y, 20Y, 30Y + interactive 11-point yield curve |
| **Forex** | USD/INR, DXY (computed from real exchange rates) |
| **Volatility** | CBOE VIX, India VIX, BTC Volatility (DVOL from Deribit) |
| **Global Bonds** | Japan 10Y, India 10Y, China 10Y — live yields via CNBC |
| **Fed Policy** | Current rate, CPI, PCE, PPI |

### <img width="20" src="https://api.iconify.design/mdi:weather-sunset-up.svg?color=%23fb923c" /> Pre-Market & After-Hours

Before the bell rings, IndexFusion shows pre-market prices on:
- Every US stock in your watchlist
- S&P 500, Dow, Nasdaq, Russell 2000 index cards
- Stock detail popups

Color-coded: amber for pre-market, blue for after-hours. Auto-refreshes every 60 seconds during extended hours. When the market opens, it seamlessly switches to live quotes.

### <img width="20" src="https://api.iconify.design/mdi:calendar-check.svg?color=%2334d399" /> Earnings Accumulator

Yahoo Finance shows 4 quarters of earnings history. IndexFusion syncs every quarter it sees to Firebase. After a year, you'll have **8+ quarters** for every stock you've ever looked at.

```
  AAPL Earnings History
  ─────────────────────────────────────────────
  Q1 2026    EPS: $2.35 vs $2.18 est    BEAT ✓
  Q4 2025    EPS: $2.10 vs $2.05 est    BEAT ✓
  Q3 2025    EPS: $1.64 vs $1.60 est    BEAT ✓
  Q2 2025    EPS: $1.40 vs $1.35 est    BEAT ✓
  Q1 2025    EPS: $1.52 vs $1.50 est    BEAT ✓  ← Yahoo
  Q4 2024    EPS: $2.18 vs $2.11 est    BEAT ✓  ← wouldn't
  Q3 2024    EPS: $1.64 vs $1.60 est    BEAT ✓  ← show
  Q2 2024    EPS: $1.40 vs $1.35 est    BEAT ✓  ← these
  ─────────────────────────────────────────────
```

It just grows. Automatically. Every time anyone on IndexFusion looks at a stock, the data gets richer for everyone.

---

## Architecture

The whole thing is one HTML file. Here's how:

```
                            IndexFusion
  ┌───────────────────────────────────────────────────────┐
  │                     index.html                         │
  │                  (single file, ~600 KB)                │
  │                                                        │
  │   Tailwind CSS (CDN)  ·  Chart.js  ·  Vanilla JS      │
  │                                                        │
  │   ┌────────────┐  ┌────────────┐  ┌────────────────┐  │
  │   │  Dashboard  │  │ Portfolio  │  │    Social       │  │
  │   │  signals,   │  │ watchlist, │  │  circle, chat,  │  │
  │   │  charts,    │  │ holdings,  │  │  notifications, │  │
  │   │  news       │  │ P&L       │  │  journal         │  │
  │   └──────┬──────┘  └──────┬────┘  └───────┬─────────┘  │
  │          └────────────────┼───────────────┘            │
  └───────────────────────────┼────────────────────────────┘
                              │
               ┌──────────────┼──────────────┐
               │              │              │
               ▼              ▼              ▼
  ┌─────────────────┐  ┌───────────┐  ┌──────────────────┐
  │  Direct APIs     │  │  Firebase  │  │  CORS Proxy      │
  │  (no proxy)      │  │           │  │  (Cloudflare      │
  │                  │  │  Auth     │  │   Worker)         │
  │  · Finnhub       │  │  Firestore│  │                   │
  │  · CoinGecko     │  │           │  │  · Yahoo Finance  │
  │  · Alternative.me│  │  Realtime │  │  · Screener.in    │
  │  · Frankfurter   │  │  Sync     │  │  · Google News    │
  │  · treasury.gov  │  │           │  │  · Polymarket     │
  └─────────────────┘  └───────────┘  │  · CNBC Bonds     │
                                       │  · Deribit DVOL   │
                                       │  · TruthSocial    │
                                       └──────────────────┘
```

**Zero build step.** No webpack. No npm scripts. No compilation. Open `index.html` in a browser and everything works.

| Layer | Technology |
|---|---|
| Frontend | Vanilla JavaScript — no frameworks |
| Styling | Tailwind CSS via CDN |
| Charts | Chart.js 4.4.1 |
| Fonts | Inter (UI), JetBrains Mono (data) |
| Auth & Sync | Firebase Auth + Cloud Firestore |
| Proxy | Cloudflare Workers (TypeScript) |
| Build tools | **None** |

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

To unlock US equity quotes, company news, and earnings:

1. Register at [finnhub.io](https://finnhub.io/) — the free tier (60 calls/min) is plenty
2. Copy your API key
3. Paste it in **Settings** (sidebar)

### 3. Deploy the CORS proxy (optional but recommended)

Some APIs block direct browser requests. The included Cloudflare Worker handles this:

```bash
cd workers/cors-proxy
npm install
npx wrangler deploy
```

Paste the Worker URL in Settings > Proxy URL.

> **Without the proxy:** Charts, India stock data, PE/earnings, Polymarket, bond yields, and some news won't load. Everything else works fine.

### 4. Sign in with Google (optional)

Click **Sign In** in the header to unlock:
- Cloud sync of portfolios, journal, and settings across devices
- My Investing Circle (friends + stock chat)
- Earnings accumulation in Firebase

Firebase is pre-configured — just sign in and go.

---

## How to Use It

### Morning routine (2 minutes)

1. Open IndexFusion
2. **Signal Matrix** — check the regime badge. RISK-ON? RISK-OFF? That's your macro read.
3. **Treasury Yields** — yield curve inverting? That's a recession signal.
4. **VIX** — below 15 is calm. Above 25, markets are nervous.
5. **Portfolio P&L** — how did overnight moves affect your holdings?
6. **Watchlist News** — anything market-moving for your stocks?

You now have the same market context institutional analysts spend an hour building.

### Before buying or selling

1. Click the stock to open the detail popup
2. Check **PE ratio** and **market cap**
3. Check **Earnings History** — beating or missing estimates?
4. Read **Recent News** — catalysts or red flags?
5. **Chat with your circle** — what does Priya think? What's Raj's take?
6. Click the **pencil icon** and write your thesis: *why* you're buying, *what* would change your mind
7. Come back in 3 months. Your journal entry is waiting. Did your thesis play out?

### Weekly review (5 minutes)

1. Go to **My Journal** and filter by this week
2. Review your bullish/bearish calls — were you right?
3. Check the **Signal Matrix** trend — is the macro environment shifting?

This feedback loop is how you get better at investing.

---

## Data Sources

All free. No premium APIs required.

| Source | Key? | What It Powers |
|---|---|---|
| [Finnhub](https://finnhub.io/) | Free key | US equity quotes, forex (gold, oil), company news, earnings |
| [Yahoo Finance](https://finance.yahoo.com/) | None (via proxy) | Charts, PE ratio, market cap, earnings history, pre-market |
| [CoinGecko](https://www.coingecko.com/) | None | Bitcoin & Ethereum prices |
| [Alternative.me](https://alternative.me/crypto/fear-and-greed-index/) | None | Crypto Fear & Greed Index |
| [Frankfurter](https://www.frankfurter.app/) | None | Exchange rates for DXY computation |
| [treasury.gov](https://home.treasury.gov/) | None | US Treasury yield curve (11 maturities) |
| [CNBC](https://www.cnbc.com/) | None (via proxy) | Japan, India, China 10Y bond yields |
| [Screener.in](https://www.screener.in/) | None (via proxy) | Indian company search (6,000+ stocks) |
| [Polymarket](https://polymarket.com/) | None (via proxy) | Prediction market odds |
| [Deribit](https://www.deribit.com/) | None (via proxy) | BTC volatility index (DVOL) |

---

## CORS Proxy

The Cloudflare Worker at `workers/cors-proxy/` proxies APIs that block browser CORS requests.

| Route | Upstream | Purpose |
|---|---|---|
| `/yahoo?symbol=X&type=quote` | Yahoo Finance v10 | PE, market cap, earnings, pre-market (crumb auth) |
| `/yahoo?symbol=X&type=intraday` | Yahoo Finance v8 | 5-minute candle data |
| `/yahoo?symbol=X&type=daily` | Yahoo Finance v8 | 5-day daily candles |
| `/screener?action=search&q=X` | Screener.in | Indian company search |
| `/screener?action=chart&id=X&days=5` | Screener.in | Indian stock price chart |
| `/google-news?q=X&count=N` | Google News RSS | News articles (parsed to JSON) |
| `/polymarket?limit=N` | Polymarket Gamma API | Prediction markets |
| `/bonds` | CNBC | Japan, India, China 10Y yields (cached 5 min) |
| `/deribit` | Deribit API | BTC DVOL (cached 5 min) |
| `/rss` | TruthSocial | RSS feed |
| `/health` | — | Status check |

```bash
cd workers/cors-proxy && npm install && npx wrangler deploy
```

---

## Firebase Setup (for your own instance)

If you want to run your own Firebase backend:

1. Create a project at [console.firebase.google.com](https://console.firebase.google.com/)
2. Enable **Authentication** (Google sign-in provider)
3. Enable **Cloud Firestore**
4. Replace the Firebase config in `index.html`:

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

The `firestore.rules` file covers users, invitations, stock chats, and earnings history.

---

## Project Structure

```
marketpulse/
├── index.html                 # The entire dashboard (~600 KB)
├── js/
│   ├── core/
│   │   ├── app-state.js       # Centralized app/runtime state + storage keys
│   │   ├── data-service.js    # Shared network/data helper layer
│   │   └── config-data.js     # Market/data integration services
│   └── features/
│       ├── ui/                # Layout + charts + shell interactions
│       ├── portfolio/         # Portfolios, watchlist, stock detail
│       ├── social/            # Circle, stock chat, watchlist social feeds
│       ├── journal/           # Journal + cloud sync
│       └── signals/           # Signal matrix and social signals
├── firestore.rules            # Firestore security rules
├── firebase.json              # Firebase deployment config
├── .firebaserc                # Firebase project binding
├── data/india-equity.json     # 8,000+ NSE/BSE stock tickers (lazy-loaded JSON)
└── workers/
    └── cors-proxy/
        ├── src/index.ts       # Cloudflare Worker source
        ├── wrangler.toml      # Worker deployment config
        └── package.json
```

---

## Contributing

Contributions welcome. The codebase is one HTML file — big, but `Ctrl+F` is your best friend.

**Areas where help is appreciated:**

- Chart annotations — overlay journal entries on price charts
- Light theme toggle
- Journal export to CSV/PDF
- Push notifications for circle messages and stock chats
- Additional macro signal indicators
- Mobile PWA support
- Circle member removal and privacy controls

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

<p align="center">
  Built by <a href="https://github.com/sauravbehera">Saurav Behera</a>
</p>
