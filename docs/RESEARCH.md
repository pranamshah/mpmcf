# Literature Review — Adaptive Traffic Signal Optimization System

## 1. Background

Fixed-timer traffic signals are still the norm at most intersections, and
a large, long-running body of embedded-systems research addresses this
with the same basic pattern: place a sensor (IR, ultrasonic, or camera) on
each road at an intersection, estimate vehicle density, and let a
microcontroller adjust green-light duration accordingly rather than
running a fixed 30-second cycle regardless of actual traffic.

Representative published systems:

- A PIC-microcontroller system using IR sensors and XBee wireless
  communication to make signal timing directly proportional to measured
  road congestion, framed as a wireless smart-congestion-control system.
- A NodeMCU-based system using two IR sensors per lane to classify traffic
  density and prioritize the lane with the highest count, with an explicit
  design goal of being "self-adaptive" rather than fixed-timer.
- An IR-sensor-plus-Arduino density-based system that also implements
  emergency-vehicle priority and an accident-message display, reporting
  improved results over a fixed-timer baseline.
- An IoT system classifying traffic into low/medium/high density bands via
  IR sensors and adjusting green-light duration proportionally.
- A four-way-intersection Arduino system explicitly designed for modular
  extension — pedestrian buttons, emergency-vehicle prioritization, and
  IoT connectivity are called out as natural next steps.
- A more advanced camera-based system (BeagleBoard, PCA for vehicle
  classification, DCSP for duration calculation) that explicitly notes:
  *"the big data collected for traffic analysis can be used to provide
  predictive analysis and patterns to enable the Traffic Department to
  manage the traffic better"* — named as a direction for future work
  rather than something the paper itself implements.
- A 2025 deep-learning system ("Passable") using camera-based incident
  detection and a centralized dashboard, representative of where
  higher-end research in this space is heading — real-time density
  detection *plus* a management-facing analytics layer.

## 2. The gap this project targets

Reading across this literature, a consistent pattern shows up: papers in
this space almost universally solve the *sensing and immediate control*
problem well (density estimation → proportional green time, often with
emergency-vehicle priority), but rarely build out the *decision-support*
layer around it — historical logging, trend analysis, congestion
prediction, or a management-facing dashboard. Where this is mentioned at
all, it's flagged as future work rather than delivered.

**The argument for your report, in one paragraph**: published IR/microcontroller-based
adaptive signal systems reliably solve real-time density-proportional
timing, including emergency priority — that part of the problem is
solved and well-replicated. What's consistently missing is the layer on
top: logging every decision, surfacing trends (peak hours, per-road
congestion patterns), and using that history to inform future timing
decisions rather than treating every cycle as independent. This project
builds the well-proven sensing/control core, then adds exactly that
missing layer.

## 3. What this project actually does about it

- The density score isn't just "current vehicle count" — it blends
  current count, current waiting time, *and* a rolling historical average
  for that road (pulled from the SQLite log), so the system's decisions
  are informed by the intersection's actual long-term behavior, not just
  the current instant. This is a direct, working instance of the
  "historical patterns" gap named above.
- Every single decision the backend makes is logged with a timestamp,
  giving you a real dataset to build trend charts, peak-hour heatmaps, and
  (as a stretch goal) a simple prediction model from — using your own
  data, not a public dataset, which is a stronger claim for your report.
- Emergency-vehicle priority is implemented as a genuine override path
  with logging, matching the pattern in the literature but with an
  auditable record of when and why it fired.

## 4. References

1. *An adaptive approach: Smart traffic congestion control system* — ScienceDirect.
   https://www.sciencedirect.com/science/article/pii/S1319157818308565
2. *Adaptive Traffic Management System Using IoT and Machine Learning* — Academia.edu.
   https://www.academia.edu/44866408/Adaptive_Traffic_Management_System_Using_IoT_and_Machine_Learning
3. *Vehicle Density Based Traffic Signal Control* — IJNRD, 2024.
   https://www.ijnrd.org/papers/IJNRD2405633.pdf
4. *Traffic Light Control using Sensors and Microcontroller* — IJERT.
   https://www.ijert.org/traffic-light-control-using-sensors-and-microcontroller
5. *An IoT Based Traffic Signal Monitoring and Controlling System Using
   Density Measure of Vehicles* — ResearchGate (source of the "big data...
   predictive analysis" future-work note referenced above).
   https://www.researchgate.net/publication/324537810
6. *Density Based Traffic Control* — Academia.edu (IR + Arduino, emergency
   vehicle priority, accident messaging).
   https://www.academia.edu/28313032/Density_Based_Traffic_Control
7. *IoT based Smart Traffic Control using IR Sensors* — ResearchGate
   (low/medium/high density classification).
   https://www.researchgate.net/publication/363770074
8. *Passable: An Intelligent Traffic Light System with Integrated Incident
   Detection and Vehicle Alerting* — PMC, 2025 (camera + deep learning +
   dashboard, representative of the field's current direction).
   https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12473554/

## 5. Suggested report structure

1. **Introduction** — congestion problem, fixed-timer limitations, one
   sentence citing refs [1]–[4].
2. **Literature survey table** — columns: paper, sensing approach,
   control logic, what's *not* included (mostly: history/analytics/prediction).
3. **Gap statement** — the paragraph in section 2 above.
4. **System design** — sensor layer (firmware) vs. decision layer
   (backend), with the scoring formula spelled out.
5. **Results** — a real chart of your own logged data: average green time
   per road, decisions per hour, at least one emergency-override event
   captured end to end.
6. **Limitations & future work** — cite [8] (camera/deep-learning
   detection) and the original spec's Future Scope section as the honest
   next steps beyond this semester.
