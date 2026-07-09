"""
Adaptive Traffic Signal -- Backend Decision Engine
----------------------------------------------------
This is the "brain" the firmware defers to. It is a genuinely working
implementation of the density + waiting-time + historical-average scoring
approach described in docs/RESEARCH.md, not a stub -- run it, connect the
ESP32, and the intersection will actually cycle adaptively.

Endpoints:
    POST /api/sensor-data    -- ESP32 posts per-road vehicle counts here
    GET  /api/signal-state   -- ESP32 polls this to know what to display
    GET  /api/pending-counts -- live per-road vehicle counts (used by the dashboard)
    POST /api/emergency      -- triggers emergency override for a road
    GET  /api/history        -- recent decision log (used by the dashboard)
    GET  /api/stats          -- basic aggregates (used by the dashboard)
    GET  /api/scenarios      -- available simulation-mode scenarios
    POST /api/simulate/start -- inject synthetic traffic in real time
    POST /api/simulate/stop  -- stop an in-progress simulation
    GET  /api/simulate/status-- is a simulation currently running
    GET  /api/compare        -- offline adaptive-vs-fixed-baseline comparison
    GET  /api/predict        -- next-cycle vehicle count prediction per road
    GET  /api/heatmap        -- vehicle counts bucketed by road x hour
    GET  /api/report         -- downloadable PDF session report

See CLAUDE_CODE_PROMPT.md for what was built on top of this and why.
"""

import asyncio
import sqlite3
import time
from contextlib import asynccontextmanager
from threading import Lock

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pydantic import BaseModel

import comparison
import predict as predict_mod
import report as report_mod
from scenarios import SCENARIOS, generate_events

DB_PATH = "traffic.db"
NUM_ROADS = 4

MIN_GREEN_SECONDS = 10
MAX_GREEN_SECONDS = 60
YELLOW_SECONDS = 3
EMERGENCY_SECONDS = 15
COUNT_TO_SECONDS_SCALE = 3  # each additional vehicle adds this many seconds of green, up to the cap

SCORE_WEIGHT_COUNT = 0.5
SCORE_WEIGHT_WAITING = 0.3
SCORE_WEIGHT_HISTORY = 0.2

db_lock = Lock()


def get_db():
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    conn = get_db()
    conn.execute("""
        CREATE TABLE IF NOT EXISTS decisions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            timestamp REAL,
            road INTEGER,
            vehicle_count INTEGER,
            score REAL,
            green_duration INTEGER,
            is_emergency INTEGER DEFAULT 0
        )
    """)
    conn.execute("""
        CREATE TABLE IF NOT EXISTS sensor_readings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            timestamp REAL,
            road INTEGER,
            count INTEGER
        )
    """)
    conn.commit()
    conn.close()


# ---- In-memory intersection state ----
roads_state = {
    i: {"pending_count": 0, "last_green_end": time.time()}
    for i in range(NUM_ROADS)
}

signal_state = {
    "active_road": 0,
    "phase": "green",
    "phase_end_time": time.time() + MIN_GREEN_SECONDS,
}

emergency_state = {"active": False, "road": None, "end_time": 0}

sim_task: asyncio.Task | None = None
sim_status = {"running": False, "scenario": None, "started_at": None}


def get_historical_average(road: int, limit: int = 20) -> float:
    with db_lock:
        conn = get_db()
        rows = conn.execute(
            "SELECT vehicle_count FROM decisions WHERE road = ? ORDER BY id DESC LIMIT ?",
            (road, limit),
        ).fetchall()
        conn.close()
    if not rows:
        return 0.0
    return sum(r["vehicle_count"] for r in rows) / len(rows)


def compute_score(road: int) -> float:
    state = roads_state[road]
    count = state["pending_count"]
    waiting = time.time() - state["last_green_end"]
    waiting_normalized = min(waiting / 10, 12)  # roughly caps influence of very long waits
    history_avg = get_historical_average(road)

    return (
        SCORE_WEIGHT_COUNT * count
        + SCORE_WEIGHT_WAITING * waiting_normalized
        + SCORE_WEIGHT_HISTORY * history_avg
    )


def pick_next_road() -> tuple[int, float]:
    scores = {road: compute_score(road) for road in range(NUM_ROADS)}
    best_road = max(scores, key=scores.get)
    return best_road, scores[best_road]


def log_decision(road: int, count: int, score: float, green_duration: int, is_emergency: bool = False):
    with db_lock:
        conn = get_db()
        conn.execute(
            "INSERT INTO decisions (timestamp, road, vehicle_count, score, green_duration, is_emergency) "
            "VALUES (?, ?, ?, ?, ?, ?)",
            (time.time(), road, count, score, green_duration, int(is_emergency)),
        )
        conn.commit()
        conn.close()


async def signal_cycle_loop():
    """Runs forever, advancing the intersection's phase and picking the
    next road to serve whenever the current phase ends."""
    while True:
        await asyncio.sleep(1)
        now = time.time()

        # Emergency override takes priority over everything
        if emergency_state["active"]:
            if now >= emergency_state["end_time"]:
                # Emergency window over -- treat it like a normal green just ended, resume cycling
                road = emergency_state["road"]
                roads_state[road]["last_green_end"] = now
                roads_state[road]["pending_count"] = 0
                emergency_state["active"] = False
                next_road, score = pick_next_road()
                signal_state["active_road"] = next_road
                signal_state["phase"] = "green"
                duration = clamp_green(roads_state[next_road]["pending_count"])
                signal_state["phase_end_time"] = now + duration
                log_decision(next_road, roads_state[next_road]["pending_count"], score, duration)
            continue

        if now < signal_state["phase_end_time"]:
            continue  # current phase still running

        road = signal_state["active_road"]
        if signal_state["phase"] == "green":
            signal_state["phase"] = "yellow"
            signal_state["phase_end_time"] = now + YELLOW_SECONDS
        elif signal_state["phase"] == "yellow":
            roads_state[road]["last_green_end"] = now
            roads_state[road]["pending_count"] = 0
            next_road, score = pick_next_road()
            duration = clamp_green(roads_state[next_road]["pending_count"])
            signal_state["active_road"] = next_road
            signal_state["phase"] = "green"
            signal_state["phase_end_time"] = now + duration
            log_decision(next_road, roads_state[next_road]["pending_count"], score, duration)


def clamp_green(count: int) -> int:
    duration = MIN_GREEN_SECONDS + count * COUNT_TO_SECONDS_SCALE
    return max(MIN_GREEN_SECONDS, min(MAX_GREEN_SECONDS, duration))


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    task = asyncio.create_task(signal_cycle_loop())
    yield
    task.cancel()


app = FastAPI(title="Adaptive Traffic Signal Backend", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # tighten this once you have a real frontend origin
    allow_methods=["*"],
    allow_headers=["*"],
)


class RoadCount(BaseModel):
    road: int
    count: int


class SensorPayload(BaseModel):
    roads: list[RoadCount]


class EmergencyPayload(BaseModel):
    road: int


@app.post("/api/sensor-data")
def post_sensor_data(payload: SensorPayload):
    with db_lock:
        conn = get_db()
        for r in payload.roads:
            roads_state[r.road]["pending_count"] += r.count
            conn.execute(
                "INSERT INTO sensor_readings (timestamp, road, count) VALUES (?, ?, ?)",
                (time.time(), r.road, r.count),
            )
        conn.commit()
        conn.close()
    return {"status": "ok"}


@app.get("/api/signal-state")
def get_signal_state():
    remaining = max(0, int(signal_state["phase_end_time"] - time.time()))
    if emergency_state["active"]:
        remaining = max(0, int(emergency_state["end_time"] - time.time()))
    return {
        "active_road": emergency_state["road"] if emergency_state["active"] else signal_state["active_road"],
        "phase": "green" if emergency_state["active"] else signal_state["phase"],
        "remaining_seconds": remaining,
        "is_emergency": emergency_state["active"],
    }


@app.get("/api/pending-counts")
def get_pending_counts():
    """Live, not-yet-served vehicle count per road -- for the dashboard's
    per-road counters between decisions."""
    return {"counts": [roads_state[road]["pending_count"] for road in range(NUM_ROADS)]}


@app.post("/api/emergency")
def trigger_emergency(payload: EmergencyPayload):
    now = time.time()
    emergency_state["active"] = True
    emergency_state["road"] = payload.road
    emergency_state["end_time"] = now + EMERGENCY_SECONDS
    log_decision(payload.road, roads_state[payload.road]["pending_count"], score=0, green_duration=EMERGENCY_SECONDS, is_emergency=True)
    return {"status": "emergency activated", "road": payload.road, "duration": EMERGENCY_SECONDS}


@app.get("/api/history")
def get_history(limit: int = 100):
    with db_lock:
        conn = get_db()
        rows = conn.execute(
            "SELECT * FROM decisions ORDER BY id DESC LIMIT ?", (limit,)
        ).fetchall()
        conn.close()
    return [dict(r) for r in rows]


@app.get("/api/stats")
def get_stats():
    with db_lock:
        conn = get_db()
        stats = []
        for road in range(NUM_ROADS):
            row = conn.execute(
                "SELECT COUNT(*) as decisions, AVG(vehicle_count) as avg_count, "
                "AVG(green_duration) as avg_green, SUM(vehicle_count) as total_vehicles "
                "FROM decisions WHERE road = ?",
                (road,),
            ).fetchone()
            stats.append({"road": road, **dict(row)})
        conn.close()
    return {"roads": stats}


async def _run_simulation(scenario: str, duration_seconds: int):
    """Replays generate_events() in real (wall-clock) time, feeding each
    arrival through the same pending-count/sensor_readings path that a real
    ESP32 sensor post uses -- so the live signal_cycle_loop reacts to
    simulated traffic exactly as it would to real traffic."""
    events = generate_events(scenario, duration_seconds=duration_seconds)
    start = time.time()
    sim_status.update({"running": True, "scenario": scenario, "started_at": start})
    try:
        for event in events:
            target = start + event["t"]
            delay = target - time.time()
            if delay > 0:
                await asyncio.sleep(delay)
            road = event["road"]
            with db_lock:
                conn = get_db()
                roads_state[road]["pending_count"] += 1
                conn.execute(
                    "INSERT INTO sensor_readings (timestamp, road, count) VALUES (?, ?, ?)",
                    (time.time(), road, 1),
                )
                conn.commit()
                conn.close()
    finally:
        sim_status["running"] = False


class SimulatePayload(BaseModel):
    scenario: str
    duration_seconds: int = 180


@app.get("/api/scenarios")
def list_scenarios():
    return {"scenarios": SCENARIOS}


@app.post("/api/simulate/start")
async def start_simulation(payload: SimulatePayload):
    global sim_task
    if payload.scenario not in SCENARIOS:
        return {"status": "error", "message": f"unknown scenario, choose from {SCENARIOS}"}
    if sim_task and not sim_task.done():
        sim_task.cancel()
    sim_task = asyncio.create_task(_run_simulation(payload.scenario, payload.duration_seconds))
    return {"status": "started", "scenario": payload.scenario, "duration_seconds": payload.duration_seconds}


@app.post("/api/simulate/stop")
async def stop_simulation():
    global sim_task
    if sim_task and not sim_task.done():
        sim_task.cancel()
    sim_status["running"] = False
    return {"status": "stopped"}


@app.get("/api/simulate/status")
def simulate_status():
    return sim_status


@app.get("/api/compare")
def compare_scenario(scenario: str = "rush_hour", duration_seconds: int = 180):
    if scenario not in SCENARIOS:
        return {"status": "error", "message": f"unknown scenario, choose from {SCENARIOS}"}
    return comparison.compare(scenario, duration_seconds)


@app.get("/api/predict")
def predict_next():
    predictions = []
    with db_lock:
        conn = get_db()
        for road in range(NUM_ROADS):
            rows = conn.execute(
                "SELECT vehicle_count FROM decisions WHERE road = ? ORDER BY id DESC LIMIT 20",
                (road,),
            ).fetchall()
            counts = [r["vehicle_count"] for r in reversed(rows)]
            predictions.append({
                "road": road,
                "predicted_next_count": round(predict_mod.linear_regression_predict(counts), 1),
                "sample_size": len(counts),
            })
        conn.close()
    return {"predictions": predictions}


@app.get("/api/heatmap")
def get_heatmap():
    with db_lock:
        conn = get_db()
        rows = conn.execute(
            "SELECT road, CAST(strftime('%H', timestamp, 'unixepoch', 'localtime') AS INTEGER) as hour, "
            "SUM(count) as total FROM sensor_readings GROUP BY road, hour"
        ).fetchall()
        conn.close()
    return {"cells": [dict(r) for r in rows]}


@app.get("/api/report")
def get_report():
    pdf_bytes = report_mod.build_report_pdf(get_stats(), get_history(limit=25))
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=traffic_report.pdf"},
    )


@app.get("/")
def root():
    return {"status": "running", "message": "Adaptive Traffic Signal backend is up"}
