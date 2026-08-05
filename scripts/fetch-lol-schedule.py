#!/usr/bin/env python3
"""
Fetch upcoming LOL matches from Pandascore API and save as static JSON
for GitHub Pages deployment. Run this before `npm run build`.
"""
import json
import os
import sys
import urllib.request
import ssl

API_KEY = os.environ.get("PANDA_API_KEY", "P-uIB26HrCDdiZZUtTorxZoRRC9AeskxtplRV083QwHXZRdDWmE")
API_URL = "https://api.pandascore.co/lol/matches/upcoming?page=1&per_page=50"
OUTPUT_PATH = os.path.join(os.path.dirname(__file__), "..", "public", "lol-schedule.json")

def fetch():
    ctx = ssl.create_default_context()
    req = urllib.request.Request(
        API_URL,
        headers={
            "Authorization": f"Bearer {API_KEY}",
            "Accept": "application/json",
            "User-Agent": "react_all/1.0",
        }
    )
    try:
        with urllib.request.urlopen(req, context=ctx, timeout=30) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        if not isinstance(data, list):
            print("ERROR: API returned non-list data", file=sys.stderr)
            sys.exit(1)

        # Filter future matches
        from datetime import datetime, timezone
        now = datetime.now(timezone.utc)
        filtered = []
        for m in data:
            begin = m.get("begin_at")
            if begin:
                try:
                    dt = datetime.fromisoformat(begin.replace("Z", "+00:00"))
                    if dt >= now:
                        filtered.append(m)
                except ValueError:
                    pass

        # Ensure output directory exists
        os.makedirs(os.path.dirname(OUTPUT_PATH), exist_ok=True)
        with open(OUTPUT_PATH, "w", encoding="utf-8") as f:
            json.dump(filtered, f, ensure_ascii=False, indent=2)

        leagues = sorted(set(m.get("league", {}).get("name", "Unknown") for m in filtered))
        print(f"OK: {len(filtered)} matches saved to public/lol-schedule.json")
        print(f"Leagues: {', '.join(leagues)}")
    except Exception as e:
        print(f"ERROR: {e}", file=sys.stderr)
        sys.exit(1)

if __name__ == "__main__":
    fetch()
