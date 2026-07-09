/*
  Adaptive Traffic Signal — ESP32 Firmware
  -------------------------------------------------
  This is deliberately a "dumb edge device": it counts vehicles per road,
  reports counts to the backend, asks the backend what the signal should
  currently show, and drives the LEDs accordingly. All scoring/decision
  logic lives in software/backend/main.py -- see that file and
  docs/RESEARCH.md for why it's split this way.

  BEFORE FLASHING: fill in WIFI_SSID, WIFI_PASSWORD, and BACKEND_URL below.

  See docs/HARDWARE.md for the full pin map and wiring guide.
*/

#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>

// ---- Fill these in ----
const char* WIFI_SSID     = "YOUR_WIFI_SSID";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";
const char* BACKEND_URL   = "http://192.168.1.100:8000"; // your laptop's IP on the same WiFi

// ---- Pin map (see docs/HARDWARE.md) ----
const int IR_PINS[4]  = {34, 35, 32, 33};
const int LED_PINS[4][3] = {
  {4, 5, 18},    // Road 0: Red, Yellow, Green
  {19, 21, 22},  // Road 1
  {23, 25, 26},  // Road 2
  {27, 14, 13}   // Road 3
};
const int EMERGENCY_BUTTON_PIN = 16;
const int EMERGENCY_ROAD = 0; // which road the button prioritizes -- keep simple for the demo

// ---- Timing ----
const unsigned long SENSOR_POST_INTERVAL_MS = 2000;
const unsigned long STATE_POLL_INTERVAL_MS  = 500;
const unsigned long DEBOUNCE_MS             = 200;

// ---- State ----
int vehicleCounts[4] = {0, 0, 0, 0};
bool irLastState[4]  = {false, false, false, false};
unsigned long lastIrTrigger[4] = {0, 0, 0, 0};
unsigned long lastSensorPost = 0;
unsigned long lastStatePoll  = 0;
bool lastButtonState = HIGH;

void setup() {
  Serial.begin(115200);

  for (int i = 0; i < 4; i++) {
    pinMode(IR_PINS[i], INPUT);
    for (int j = 0; j < 3; j++) {
      pinMode(LED_PINS[i][j], OUTPUT);
      digitalWrite(LED_PINS[i][j], LOW);
    }
  }
  pinMode(EMERGENCY_BUTTON_PIN, INPUT_PULLUP);

  connectWiFi();
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) {
    connectWiFi();
  }

  readIrSensors();
  checkEmergencyButton();

  unsigned long now = millis();

  if (now - lastSensorPost > SENSOR_POST_INTERVAL_MS) {
    postSensorData();
    lastSensorPost = now;
  }

  if (now - lastStatePoll > STATE_POLL_INTERVAL_MS) {
    pollSignalState();
    lastStatePoll = now;
  }
}

void connectWiFi() {
  Serial.print("Connecting to WiFi");
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 20) {
    delay(500);
    Serial.print(".");
    attempts++;
  }
  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("\nConnected. IP: " + WiFi.localIP().toString());
  } else {
    Serial.println("\nWiFi connection failed -- will retry in main loop.");
  }
}

void readIrSensors() {
  unsigned long now = millis();
  for (int i = 0; i < 4; i++) {
    bool triggered = (digitalRead(IR_PINS[i]) == LOW); // most IR modules pull LOW on detection -- flip if yours is active-HIGH
    if (triggered && !irLastState[i] && (now - lastIrTrigger[i] > DEBOUNCE_MS)) {
      vehicleCounts[i]++;
      lastIrTrigger[i] = now;
      Serial.printf("Road %d: vehicle detected (count this cycle: %d)\n", i, vehicleCounts[i]);
    }
    irLastState[i] = triggered;
  }
}

void checkEmergencyButton() {
  bool buttonState = digitalRead(EMERGENCY_BUTTON_PIN);
  if (buttonState == LOW && lastButtonState == HIGH) {
    Serial.println("Emergency button pressed -- notifying backend");
    triggerEmergency();
  }
  lastButtonState = buttonState;
}

void postSensorData() {
  if (WiFi.status() != WL_CONNECTED) return;

  HTTPClient http;
  http.begin(String(BACKEND_URL) + "/api/sensor-data");
  http.addHeader("Content-Type", "application/json");

  StaticJsonDocument<256> doc;
  JsonArray roads = doc.createNestedArray("roads");
  for (int i = 0; i < 4; i++) {
    JsonObject r = roads.createNestedObject();
    r["road"] = i;
    r["count"] = vehicleCounts[i];
  }
  String payload;
  serializeJson(doc, payload);

  int httpCode = http.POST(payload);
  if (httpCode == 200) {
    // Backend has recorded these -- reset local counters for the next window
    for (int i = 0; i < 4; i++) vehicleCounts[i] = 0;
  } else {
    Serial.printf("Sensor post failed, HTTP code: %d\n", httpCode);
  }
  http.end();
}

void pollSignalState() {
  if (WiFi.status() != WL_CONNECTED) return;

  HTTPClient http;
  http.begin(String(BACKEND_URL) + "/api/signal-state");
  int httpCode = http.GET();

  if (httpCode == 200) {
    String response = http.getString();
    StaticJsonDocument<256> doc;
    DeserializationError err = deserializeJson(doc, response);
    if (!err) {
      int activeRoad = doc["active_road"];
      const char* phase = doc["phase"]; // "green", "yellow", or "red"
      applySignalState(activeRoad, phase);
    }
  } else {
    Serial.printf("State poll failed, HTTP code: %d\n", httpCode);
  }
  http.end();
}

void applySignalState(int activeRoad, const char* phase) {
  for (int i = 0; i < 4; i++) {
    // Default: everything red
    digitalWrite(LED_PINS[i][0], HIGH); // Red
    digitalWrite(LED_PINS[i][1], LOW);  // Yellow
    digitalWrite(LED_PINS[i][2], LOW);  // Green

    if (i == activeRoad) {
      if (strcmp(phase, "green") == 0) {
        digitalWrite(LED_PINS[i][0], LOW);
        digitalWrite(LED_PINS[i][2], HIGH);
      } else if (strcmp(phase, "yellow") == 0) {
        digitalWrite(LED_PINS[i][0], LOW);
        digitalWrite(LED_PINS[i][1], HIGH);
      }
      // "red" phase for the active road just leaves it on the default red set above
    }
  }
}

void triggerEmergency() {
  if (WiFi.status() != WL_CONNECTED) return;

  HTTPClient http;
  http.begin(String(BACKEND_URL) + "/api/emergency");
  http.addHeader("Content-Type", "application/json");

  StaticJsonDocument<64> doc;
  doc["road"] = EMERGENCY_ROAD;
  String payload;
  serializeJson(doc, payload);

  http.POST(payload);
  http.end();
}
