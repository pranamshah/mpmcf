# Prompt for Claude Code

Paste everything below this line into Claude Code once you've opened this
folder and confirmed the hardware + backend MVP works end to end (sensors
trigger → backend logs a decision → LEDs respond, and the emergency button
works).

---

I have a working adaptive traffic signal system: an ESP32
(`firmware/traffic_controller/traffic_controller.ino`) reads 4 IR sensors
and drives 12 LEDs at a simulated 4-way intersection, and a FastAPI
backend (`software/backend/main.py`) implements a real density + waiting-time
+ historical-average scoring algorithm that decides which road gets green
and for how long, including emergency-vehicle override. Every decision is
logged to SQLite (`software/backend/traffic.db`). Please read `README.md`
and `docs/RESEARCH.md` first for full context on the research this is
based on and why it's structured this way.

I'd like you to build the software layer on top of this working backend,
in this priority order:

1. **Live dashboard** (Next.js or plain React + the existing FastAPI
   endpoints): a visual 4-way intersection where each road's light
   changes color in real time (poll `/api/signal-state` every second or
   add a WebSocket to the backend if you think that's cleaner), plus a
   live vehicle count per road and a countdown timer for the current
   phase.

2. **Historical analytics view**: charts (Chart.js or Plotly) built from
   `/api/history` and `/api/stats` — average green time per road, vehicle
   count trends over the session, and a simple table of recent decisions
   including any emergency events.

3. **Simulation mode**: since a real demo won't generate much traffic on
   its own, add a way to inject synthetic sensor data (either a script
   that posts fake `/api/sensor-data` at variable rates, or a toggle in
   the dashboard) so we can demonstrate "rush hour," "light traffic," and
   "one road backed up" scenarios live in front of the teacher without
   needing 4 people constantly waving at IR sensors.

4. **Performance comparison**: using the simulation from step 3, run the
   same synthetic traffic sequence through (a) the adaptive backend and
   (b) a simple fixed-30-second-per-road baseline you implement
   separately, and compare average waiting time and throughput between
   the two. This is the "research contribution" section of the original
   spec — a real, reproducible comparison, not just an assertion that
   adaptive is better.

5. **Nice-to-haves if time allows** (roughly in order of effort-to-value):
   a peak-hour heatmap once there's enough logged data, a PDF report
   generator summarizing a session, and a basic congestion prediction
   using simple regression on the logged history (skip anything
   requiring a large historical dataset we don't have, like LSTM — not
   realistic on this timeline, and not necessary to make the point).

Constraints:
- Don't change the firmware's serial/HTTP protocol or the backend's
  scoring formula unless there's a good reason — both are tested against
  real hardware.
- Keep the whole stack something I can explain clearly in a viva. I'd
  rather have a simulation mode I fully understand than an LSTM model I
  can't defend under questioning.
- I'm comfortable with Next.js/React, Python, and FastAPI.

Start with #1 and #2 so I have something demoable, then #3 and #4 before
the deadline if there's time, and treat #5 as a stretch.
