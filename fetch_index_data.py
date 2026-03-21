#!/usr/bin/env python3
"""Fetch historical index data from Yahoo Finance for the SIGINT Dashboard."""

import yfinance as yf
import json
from datetime import datetime, timedelta

indices = {
    "NASDAQ": "^IXIC",
    "SP500": "^GSPC",
    "NIFTY50": "^NSEI"
}

timeframes = {
    "5y": {"days": 365 * 5, "interval": "1mo"},
    "4y": {"days": 365 * 4, "interval": "1mo"},
    "3y": {"days": 365 * 3, "interval": "1mo"},
    "2y": {"days": 365 * 2, "interval": "1mo"},
    "1y": {"days": 365, "interval": "1mo"},
    "6m": {"days": 183, "interval": "1wk"},
    "3m": {"days": 91, "interval": "1wk"},
    "30d": {"days": 30, "interval": "1d"}
}

all_data = {}

for idx_name, symbol in indices.items():
    all_data[idx_name] = {}
    print(f"\nFetching {idx_name} ({symbol})...")
    for tf_name, tf_config in timeframes.items():
        end = datetime.now()
        start = end - timedelta(days=tf_config["days"])
        try:
            ticker = yf.Ticker(symbol)
            hist = ticker.history(start=start, end=end, interval=tf_config["interval"])
            data_points = []
            for date, row in hist.iterrows():
                data_points.append({
                    "date": date.strftime("%Y-%m-%d"),
                    "close": round(row["Close"], 2)
                })
            all_data[idx_name][tf_name] = data_points
            print(f"  {tf_name}: {len(data_points)} points")
        except Exception as e:
            print(f"  {tf_name}: ERROR - {e}")
            all_data[idx_name][tf_name] = []

with open("index_data.json", "w") as f:
    json.dump(all_data, f, indent=2)

print("\nDone! Data saved to index_data.json")
