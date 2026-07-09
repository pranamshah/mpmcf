"""
Adaptive vs. fixed-cycle baseline comparison.

Runs the *same* synthetic arrival sequence (from scenarios.py) through two
independent, offline, non-realtime simulators:

  - simulate_adaptive: reimplements the density + waiting-time +
    historical-average scoring formula from main.py's compute_score(), but
    on a simulated clock instead of the live backend/DB, so a full session
    can be evaluated in milliseconds.
  - simulate_fixed: a naive fixed-duration round robin (30s/road), the
    traditional baseline adaptive-signal papers compare against.

Both simulators consume identical arrival events, so the only difference
in the output is the scheduling policy -- that's what makes this a fair,
reproducible comparison instead of just an assertion that adaptive wins.
"""
from dataclasses import dataclass

from scenarios import NUM_ROADS, generate_events

MIN_GREEN_SECONDS = 10
MAX_GREEN_SECONDS = 60
YELLOW_SECONDS = 3
COUNT_TO_SECONDS_SCALE = 3

SCORE_WEIGHT_COUNT = 0.5
SCORE_WEIGHT_WAITING = 0.3
SCORE_WEIGHT_HISTORY = 0.2

FIXED_GREEN_SECONDS = 30


def clamp_green(count: int) -> int:
    duration = MIN_GREEN_SECONDS + count * COUNT_TO_SECONDS_SCALE
    return max(MIN_GREEN_SECONDS, min(MAX_GREEN_SECONDS, duration))


@dataclass
class RoadMetrics:
    served: int = 0
    total_wait: float = 0.0
    arrivals: int = 0


def _apply_arrivals(events: list[dict], start_idx: int, until_t: float, pending: list[int], metrics: list[RoadMetrics]) -> int:
    """Advance through events up to `until_t`, incrementing pending counts
    and arrival tallies. Returns the new index into `events`."""
    i = start_idx
    while i < len(events) and events[i]["t"] <= until_t:
        road = events[i]["road"]
        pending[road] += 1
        metrics[road].arrivals += 1
        i += 1
    return i


def simulate_adaptive(events: list[dict], duration_seconds: int) -> dict:
    pending = [0] * NUM_ROADS
    last_green_end = [0.0] * NUM_ROADS
    history: list[list[int]] = [[] for _ in range(NUM_ROADS)]
    metrics = [RoadMetrics() for _ in range(NUM_ROADS)]

    t = 0.0
    idx = _apply_arrivals(events, 0, t, pending, metrics)
    decisions = []

    while t < duration_seconds:
        scores = {}
        for road in range(NUM_ROADS):
            waiting = min((t - last_green_end[road]) / 10, 12)
            recent = history[road][-20:]
            hist_avg = sum(recent) / len(recent) if recent else 0.0
            scores[road] = (
                SCORE_WEIGHT_COUNT * pending[road]
                + SCORE_WEIGHT_WAITING * waiting
                + SCORE_WEIGHT_HISTORY * hist_avg
            )
        road = max(scores, key=scores.get)
        duration = clamp_green(pending[road])

        served = pending[road]
        metrics[road].served += served
        metrics[road].total_wait += served * (t - last_green_end[road])

        history[road].append(served)
        pending[road] = 0
        decisions.append({"t": round(t, 1), "road": road, "count": served, "duration": duration})

        green_end = t + duration
        idx = _apply_arrivals(events, idx, green_end, pending, metrics)
        t = green_end + YELLOW_SECONDS
        idx = _apply_arrivals(events, idx, t, pending, metrics)
        last_green_end[road] = t

    return _summarize(metrics, decisions, duration_seconds)


def simulate_fixed(events: list[dict], duration_seconds: int, green_seconds: int = FIXED_GREEN_SECONDS) -> dict:
    pending = [0] * NUM_ROADS
    last_green_end = [0.0] * NUM_ROADS
    metrics = [RoadMetrics() for _ in range(NUM_ROADS)]

    t = 0.0
    idx = _apply_arrivals(events, 0, t, pending, metrics)
    decisions = []
    road = 0

    while t < duration_seconds:
        served = pending[road]
        metrics[road].served += served
        metrics[road].total_wait += served * (t - last_green_end[road])
        pending[road] = 0
        decisions.append({"t": round(t, 1), "road": road, "count": served, "duration": green_seconds})

        green_end = t + green_seconds
        idx = _apply_arrivals(events, idx, green_end, pending, metrics)
        t = green_end + YELLOW_SECONDS
        idx = _apply_arrivals(events, idx, t, pending, metrics)
        last_green_end[road] = t
        road = (road + 1) % NUM_ROADS

    return _summarize(metrics, decisions, duration_seconds)


def _summarize(metrics: list[RoadMetrics], decisions: list[dict], duration_seconds: int) -> dict:
    per_road = []
    wait_num = 0.0
    wait_den = 0
    for road, m in enumerate(metrics):
        avg_wait = m.total_wait / m.served if m.served else 0.0
        per_road.append({
            "road": road,
            "served": m.served,
            "arrivals": m.arrivals,
            "avg_wait_seconds": round(avg_wait, 2),
        })
        wait_num += m.total_wait
        wait_den += m.served

    return {
        "duration_seconds": duration_seconds,
        "throughput": sum(m.served for m in metrics),
        "arrivals": sum(m.arrivals for m in metrics),
        "avg_wait_seconds": round(wait_num / wait_den, 2) if wait_den else 0.0,
        "per_road": per_road,
        "num_decisions": len(decisions),
    }


def compare(scenario: str, duration_seconds: int = 180) -> dict:
    events = generate_events(scenario, duration_seconds=duration_seconds)
    adaptive = simulate_adaptive(events, duration_seconds)
    fixed = simulate_fixed(events, duration_seconds)

    improvement_pct = None
    if fixed["avg_wait_seconds"]:
        improvement_pct = round(
            100 * (fixed["avg_wait_seconds"] - adaptive["avg_wait_seconds"]) / fixed["avg_wait_seconds"], 1
        )

    return {
        "scenario": scenario,
        "adaptive": adaptive,
        "fixed": fixed,
        "avg_wait_improvement_pct": improvement_pct,
    }
