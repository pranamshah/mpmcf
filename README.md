# Adaptive Traffic Signal Optimization & Analytics System

An ESP32-based traffic intersection where the hardware is intentionally
"dumb" — four IR vehicle sensors and twelve LEDs — and all of the actual
intelligence (density scoring, adaptive green-time calculation, emergency
override, historical logging) lives in a Python backend. This mirrors how
real research prototypes in this space are structured: the microcontroller
is the edge/data-acquisition device, the software is the decision engine.

On top of that backend sits a Next.js dashboard with live intersection
visualization, historical analytics, a synthetic-traffic simulation mode,
and a reproducible adaptive-vs-fixed-baseline comparison — the software
layer originally scoped in `CLAUDE_CODE_PROMPT.md`.

## What's built and working

- **Firmware** (`firmware/traffic_controller/traffic_controller.ino`):
  reads 4 IR sensors (vehicle-pass counting with debounce), posts counts to
  the backend over WiFi, polls the backend for the current signal state,
  drives 12 LEDs accordingly, and has a physical emergency button.
- **Backend** (`software/backend/`): a FastAPI service that implements the
  adaptive scoring algorithm from the spec —
  `score = 0.5×vehicle_count + 0.3×waiting_time + 0.2×historical_average` —
  cycles the intersection based on that score, handles emergency override,
  and logs every decision to SQLite. Also exposes: a real-time simulation
  mode (`scenarios.py`), an offline adaptive-vs-fixed-30s comparison
  (`comparison.py`), a linear-regression next-cycle predictor
  (`predict.py`), and a PDF session report generator (`report.py`).
- **Frontend** (`software/frontend/`): a Next.js + Tailwind + Recharts
  dashboard with two pages:
  - `/` — live 4-way intersection view (per-road light state, vehicle
    counts, phase countdown), simulation-mode controls, and emergency
    override buttons. Polls the backend every second.
  - `/analytics` — average green time and vehicle-count-trend charts, a
    recent-decisions table, next-cycle predictions, a peak-hour heatmap,
    the adaptive-vs-fixed comparison panel, and a PDF report download.
    Polls every 5 seconds.

## Folder structure

```
mpmc-final/
├── README.md
├── CLAUDE_CODE_PROMPT.md              <- original spec for the software layer built here
├── docs/
│   ├── RESEARCH.md                    <- literature review + references
│   └── HARDWARE.md                    <- parts list, wiring, pin map, assembly
├── firmware/
│   └── traffic_controller/
│       └── traffic_controller.ino     <- flash this to the ESP32 first
└── software/
    ├── backend/
    │   ├── main.py                    <- FastAPI decision engine + API surface
    │   ├── scenarios.py                <- synthetic traffic generator (shared by sim + comparison)
    │   ├── comparison.py               <- offline adaptive-vs-fixed-baseline simulator
    │   ├── predict.py                  <- linear-regression next-cycle predictor
    │   ├── report.py                   <- PDF session report builder
    │   ├── simulate_traffic.py         <- standalone CLI traffic injector
    │   ├── requirements.txt
    │   └── .env.example
    └── frontend/
        ├── app/page.tsx                <- live dashboard
        ├── app/analytics/page.tsx      <- analytics dashboard
        ├── components/                 <- Intersection, charts, heatmap, comparison, etc.
        ├── lib/api.ts                  <- typed fetch client for the backend
        └── .env.example
```

## Running it

1. Read `docs/HARDWARE.md` — wire up 4 IR sensors, 12 LEDs, and one
   emergency button (~₹900–950 in parts, matches the original budget).
2. Edit the WiFi credentials and backend URL at the top of
   `traffic_controller.ino`, then flash it via the Arduino IDE.
3. Backend: `cd software/backend`, `python3 -m venv .venv && source .venv/bin/activate`,
   `pip install -r requirements.txt`, `cp .env.example .env`, then
   `uvicorn main:app --reload --host 0.0.0.0`.
4. Frontend: `cd software/frontend`, `npm install`, `cp .env.example .env.local`
   (defaults to `http://localhost:8000`), then `npm run dev` and open
   `http://localhost:3000`.
5. Power the ESP32 on the same network as your laptop, or use the
   dashboard's simulation-mode buttons / `simulate_traffic.py` to generate
   synthetic traffic without hardware. Watch the backend terminal and the
   `/` dashboard — you should see sensor posts arriving and signal
   decisions being logged.
6. Press the emergency button (or an emergency override button in the
   dashboard) and confirm the override takes effect immediately and
   resumes normal cycling afterward.
7. Visit `/analytics` for charts, the recent-decisions table, next-cycle
   predictions, the peak-hour heatmap, the adaptive-vs-fixed comparison,
   and the PDF report download.

## The adaptive-vs-fixed comparison

`software/backend/comparison.py` replays the *same* synthetic arrival
sequence (from `scenarios.py`) through two independent, offline simulators:
the adaptive scorer (reimplementing `main.py`'s formula on a simulated
clock) and a naive fixed-30-second-per-road round robin. Both consume
identical arrivals, so the only variable is the scheduling policy — a fair,
reproducible, and viva-defensible comparison rather than an assertion that
adaptive is better. (In practice it's a real tradeoff: adaptive tends to
lower average wait time at the cost of some throughput, since it can spend
up to 60s on a busy road while a light road waits — worth discussing in
the report rather than glossing over.)

## Honest scope note

The original spec's "Future Scope" section (YOLO camera detection, Google
Maps API, reinforcement learning, digital twin, mobile app) is exactly
that — future scope, not this semester. What's built here is the
achievable, demoable core plus the analytics/dashboard layer: real
adaptive signal control driven by real (or simulated) sensor data, with a
genuine research-grounded algorithm and a reproducible baseline
comparison, all explainable in a viva without hand-waving.
