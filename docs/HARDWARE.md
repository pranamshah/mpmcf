# Hardware Build Guide

## Parts list (~₹900–950, matches the original spec's budget)

| Part | Qty | Approx cost (₹) |
|---|---|---|
| ESP32 dev board | 1 | 450 |
| IR obstacle/proximity sensor module | 4 | 240 (60 each) |
| LEDs (mixed red/yellow/green) | 12 | 60 |
| 220Ω resistors (one per LED) | 12 | ~30 |
| Push button (emergency trigger) | 1 | 10 |
| Breadboard(s) | 1–2 | 120 |
| Jumper wires | 1 pack | 80 |

## Layout concept

Think of a 4-way intersection laid out on your breadboard: four "roads,"
each with one IR sensor (detects a vehicle/hand passing) and a 3-LED
signal (Red/Yellow/Green), plus one shared emergency button.

## Pin map

| Function | ESP32 GPIO |
|---|---|
| IR sensor — Road 0 | 34 |
| IR sensor — Road 1 | 35 |
| IR sensor — Road 2 | 32 |
| IR sensor — Road 3 | 33 |
| Road 0 — Red / Yellow / Green | 4 / 5 / 18 |
| Road 1 — Red / Yellow / Green | 19 / 21 / 22 |
| Road 2 — Red / Yellow / Green | 23 / 25 / 26 |
| Road 3 — Red / Yellow / Green | 27 / 14 / 13 |
| Emergency button | 16 |

Notes:
- GPIO 34/35/32/33 are used for the IR sensors because IR obstacle sensor
  modules output a clean digital HIGH/LOW from their own onboard
  comparator — no internal pull-up needed, so the input-only limitation of
  pins 34/35 doesn't matter here.
- Every LED needs its own 220Ω resistor in series to protect it — don't
  skip this per-LED, even though it's 12 resistors.
- The emergency button uses the ESP32's internal pull-up (`INPUT_PULLUP`
  in firmware), so it just needs one leg on GPIO 16 and the other on GND.

## Assembly steps

1. Place all four IR sensor modules and wire VCC → 3.3V/5V (check your
   module's rating), GND → GND, and OUT → the GPIO pins above.
2. For each of the 12 LEDs: long leg (anode) → 220Ω resistor → GPIO pin,
   short leg (cathode) → GND.
3. Wire the emergency button: one leg → GPIO 16, other leg → GND.
4. Double-check every GND is tied to the ESP32's common GND rail — this is
   the single most common source of "nothing works" on a breadboard this
   size.
5. Power the ESP32 via USB from your laptop (also gives you the Serial
   Monitor for debugging).

## Testing before you touch the backend

1. Flash the firmware (see main `README.md`).
2. Open the Arduino IDE Serial Monitor at 115200 baud.
3. Wave your hand in front of each IR sensor in turn — confirm you see a
   count increment printed for the correct road. Fix wiring before moving
   on if a sensor doesn't trigger reliably (IR modules usually have a
   small onboard potentiometer to adjust sensitivity/range).
4. Confirm all 12 LEDs light up correctly by temporarily forcing each one
   HIGH in a throwaway test sketch, if you're unsure about a connection.

Only once sensors and LEDs are both confirmed working standalone should
you connect WiFi and point the firmware at the backend — this isolates
hardware problems from software problems, which will save you real
debugging time.

## Known limitations (good material for your report)

- A single IR beam-break sensor counts *passes*, not simultaneous queue
  length — it's a proxy for density, not a direct measurement, same
  simplification used in the cited literature.
- No persistence on the ESP32 side — if it loses WiFi, counts since the
  last successful post are lost. Fine for a demo; worth naming as a
  limitation.
- All "intelligence" depends on the backend being reachable — a real
  deployment would need the ESP32 to fail safe (e.g., revert to a fixed
  timer) if it loses connectivity. A good, easy "future work" line.
