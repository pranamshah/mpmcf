export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export type SignalState = {
  active_road: number;
  phase: "green" | "yellow" | "red";
  remaining_seconds: number;
  is_emergency: boolean;
};

export type Decision = {
  id: number;
  timestamp: number;
  road: number;
  vehicle_count: number;
  score: number;
  green_duration: number;
  is_emergency: number;
};

export type RoadStats = {
  road: number;
  decisions: number;
  avg_count: number | null;
  avg_green: number | null;
  total_vehicles: number | null;
};

export type Stats = { roads: RoadStats[] };

export type SimStatus = {
  running: boolean;
  scenario: string | null;
  started_at: number | null;
};

export type CompareResult = {
  scenario: string;
  adaptive: ScenarioResult;
  fixed: ScenarioResult;
  avg_wait_improvement_pct: number | null;
};

export type ScenarioResult = {
  duration_seconds: number;
  throughput: number;
  arrivals: number;
  avg_wait_seconds: number;
  per_road: { road: number; served: number; arrivals: number; avg_wait_seconds: number }[];
  num_decisions: number;
};

export type Prediction = { road: number; predicted_next_count: number; sample_size: number };

export type HeatmapCell = { road: number; hour: number; total: number };

async function getJSON<T>(path: string): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`${path} failed: ${res.status}`);
  return res.json();
}

async function postJSON<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`${path} failed: ${res.status}`);
  return res.json();
}

export const api = {
  signalState: () => getJSON<SignalState>("/api/signal-state"),
  pendingCounts: () => getJSON<{ counts: number[] }>("/api/pending-counts"),
  history: (limit = 50) => getJSON<Decision[]>(`/api/history?limit=${limit}`),
  stats: () => getJSON<Stats>("/api/stats"),
  scenarios: () => getJSON<{ scenarios: string[] }>("/api/scenarios"),
  simStatus: () => getJSON<SimStatus>("/api/simulate/status"),
  simStart: (scenario: string, duration_seconds: number) =>
    postJSON<{ status: string }>("/api/simulate/start", { scenario, duration_seconds }),
  simStop: () => postJSON<{ status: string }>("/api/simulate/stop"),
  compare: (scenario: string, duration_seconds = 180) =>
    getJSON<CompareResult>(`/api/compare?scenario=${scenario}&duration_seconds=${duration_seconds}`),
  predict: () => getJSON<{ predictions: Prediction[] }>("/api/predict"),
  heatmap: () => getJSON<{ cells: HeatmapCell[] }>("/api/heatmap"),
  emergency: (road: number) => postJSON<{ status: string }>("/api/emergency", { road }),
  reportUrl: () => `${API_URL}/api/report`,
};
