"""
Standalone CLI for injecting synthetic traffic into a running backend over
HTTP, for demos where you'd rather not use the dashboard's simulation
toggle (or want to script a sequence of scenarios back to back).

Usage:
    python simulate_traffic.py rush_hour --duration 180
    python simulate_traffic.py one_road_backed_up --duration 120 --url http://localhost:8000
"""
import argparse
import time

import requests

from scenarios import SCENARIOS, generate_events


def run(scenario: str, duration_seconds: int, base_url: str):
    events = generate_events(scenario, duration_seconds=duration_seconds)
    print(f"Replaying {len(events)} arrivals for scenario '{scenario}' over {duration_seconds}s against {base_url}")

    start = time.time()
    for event in events:
        target = start + event["t"]
        delay = target - time.time()
        if delay > 0:
            time.sleep(delay)
        payload = {"roads": [{"road": event["road"], "count": 1}]}
        try:
            requests.post(f"{base_url}/api/sensor-data", json=payload, timeout=2)
        except requests.RequestException as exc:
            print(f"  post failed: {exc}")

    print("Done.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Inject synthetic traffic into the backend over HTTP")
    parser.add_argument("scenario", choices=SCENARIOS)
    parser.add_argument("--duration", type=int, default=180, help="simulation length in seconds")
    parser.add_argument("--url", default="http://localhost:8000", help="backend base URL")
    args = parser.parse_args()

    run(args.scenario, args.duration, args.url)
