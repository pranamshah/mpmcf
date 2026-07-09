"""
Synthetic traffic scenario generator, shared by the live simulation-mode
injector (main.py) and the offline adaptive-vs-fixed comparison
(comparison.py). Keeping generation in one place means "the same synthetic
traffic sequence" claim in CLAUDE_CODE_PROMPT.md is literally true -- both
consumers replay the exact same event list for a given scenario/seed.
"""
import random

NUM_ROADS = 4

# Vehicles/minute per scenario, per road (index = road number).
SCENARIO_RATES = {
    "rush_hour": [14, 14, 14, 14],
    "light_traffic": [3, 3, 3, 3],
    "one_road_backed_up": [20, 4, 4, 4],
}

SCENARIOS = list(SCENARIO_RATES.keys())


def generate_events(scenario: str, duration_seconds: int = 180, seed: int = 42) -> list[dict]:
    """Deterministic list of vehicle-arrival events for a scenario.

    Each event is {"t": seconds_from_start, "road": int}. Arrivals per road
    follow a Poisson process (exponential inter-arrival times), the
    standard model for uncorrelated vehicle arrivals at an intersection.
    """
    if scenario not in SCENARIO_RATES:
        raise ValueError(f"Unknown scenario '{scenario}', choose from {SCENARIOS}")

    rng = random.Random(seed)
    rates = SCENARIO_RATES[scenario]
    events = []
    for road, rate_per_min in enumerate(rates):
        if rate_per_min <= 0:
            continue
        mean_gap = 60.0 / rate_per_min
        t = 0.0
        while True:
            t += rng.expovariate(1 / mean_gap)
            if t >= duration_seconds:
                break
            events.append({"t": t, "road": road})

    events.sort(key=lambda e: e["t"])
    return events
