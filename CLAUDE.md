# CLAUDE.md — MarketPulse / SIGINT Dashboard

## Project Overview

Single-file financial intelligence dashboard (`SIGINT-Dashboard.html`) — no build tools, no backend. Everything lives in one HTML file.

## Tech Stack

- **Tailwind CSS** via CDN (`cdn.tailwindcss.com`)
- **Chart.js 4.4.1** via CDN — yield curve + S&P 500 trend charts
- **Google Fonts**: Inter (UI), JetBrains Mono (data/labels)
- Pure vanilla JavaScript — no frameworks

## Architecture

- Fixed 230px sidebar + scrollable main content
- **Dark theme** (slate-900/slate-800 palette, #0f172a body background)
- Cards use `bg-slate-800 border-slate-700`, text is `text-gray-100` / `text-gray-400`
- Badge colors: `bg-{color}-900/30 text-{color}-400` pattern
- Charts: light grid lines (`rgba(255,255,255,0.06)`), gray-400 tick labels

## Data Sources (all CORS-native, no proxy needed)

| Source | Key? | What it provides |
|---|---|---|
| **Finnhub** (`finnhub.io/api/v1/`) | Free API key (localStorage) | Stock/ETF quotes, forex candles (gold/oil), market news, S&P history |
| **CoinGecko** | No key | BTC & ETH prices + 24h change |
| **Alternative.me** | No key | Crypto Fear & Greed Index |
| **Frankfurter** (`api.frankfurter.app`) | No key | Exchange rates → DXY calculation |

- Finnhub API key stored in `localStorage` as `sigint_finnhub_key`
- Amber banner prompts for key when missing; `saveFinnhubKey()` persists it
- Equities use ETF proxies: SPY, DIA, QQQ, IWM, EWJ, INDA, FXI
- Gold/oil via Finnhub forex candle: `OANDA:XAU_USD`, `OANDA:WTICO_USD`
- DXY computed from Frankfurter rates using the actual index formula

## Key Functions

- `refreshAll()` — master refresh, 2 phases: no-key APIs first, then Finnhub
- `fetchFH(symbol)` / `fetchFHForex(symbol)` / `fetchFHNews()` — Finnhub endpoints
- `fetchCrypto()` / `fetchFearGreed()` / `fetchDXY()` — no-key APIs
- `batchFHQuotes()` — batches Finnhub calls (4 at a time, 400ms delay)
- `updateCard(labelKey, valueHTML, opts)` — updates card by label text via `cardMap`
- `updateTicker(data)` / `updateNews(articles)` — ticker strip + news section
- `updateSPChartData(history)` — refreshes S&P 500 chart

## Card Map Pattern

Cards are found by their `.tracking-wide` label text, not IDs:
```js
cardMap['S&P 500']  // finds the card with label "S&P 500"
cardMap['BITCOIN / USD']
cardMap['GOLD / USD']
```

## Dashboard Sections

1. **Fed & Monetary Policy** — rates, CPI, PCE, PPI (hardcoded)
2. **US Treasury Yields** — 2Y/10Y/20Y/30Y cards + yield curve chart
3. **Safe Havens & Crypto** — BTC, gold, oil, DXY (live via APIs)
4. **Volatility** — CBOE VIX, India VIX, BTC Vol (hardcoded)
5. **Global Central Banks** — Japan/India/China tabbed panel (hardcoded)
6. **US Equities** — S&P/Dow/Nasdaq/Russell + 30-day chart (live via Finnhub)
7. **News + Polymarket** — two-column layout (news live, polymarket hardcoded)
8. **Signal Matrix** — macro signal table (hardcoded)

## Commands

No build step. Just open `SIGINT-Dashboard.html` in a browser.

## Conventions

- All colors follow dark theme palette — never use `bg-white` or light backgrounds
- Badges: `bg-{color}-900/30 text-{color}-400` (emerald, red, amber, blue)
- Muted text: `text-gray-400` (labels) / `text-gray-500` (nav inactive)
- Borders: `border-slate-700` (primary) / `border-slate-700/50` (subtle)
- Hover states use `#1e293b` or `/40` opacity variants
- Chart grids: `rgba(255,255,255,0.06)` — subtle white lines on dark
