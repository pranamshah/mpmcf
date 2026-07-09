"use client";

import { useState } from "react";
import { api, SimStatus } from "@/lib/api";

const SCENARIO_LABELS: Record<string, string> = {
  rush_hour: "Rush hour",
  light_traffic: "Light traffic",
  one_road_backed_up: "One road backed up",
};

export default function SimulationControls({
  scenarios,
  status,
  onChanged,
}: {
  scenarios: string[];
  status: SimStatus | null;
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);

  const start = async (scenario: string) => {
    setBusy(scenario);
    try {
      await api.simStart(scenario, 180);
      onChanged();
    } finally {
      setBusy(null);
    }
  };

  const stop = async () => {
    setBusy("stop");
    try {
      await api.simStop();
      onChanged();
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-4">
      <h3 className="mb-3 text-sm font-semibold text-slate-200">Simulation mode</h3>
      <p className="mb-3 text-xs text-slate-400">
        Injects synthetic vehicle arrivals in real time so the intersection has
        something to react to without waving at IR sensors.
      </p>
      <div className="flex flex-wrap gap-2">
        {scenarios.map((s) => (
          <button
            key={s}
            onClick={() => start(s)}
            disabled={busy !== null}
            className="rounded-md bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-slate-700 disabled:opacity-50"
          >
            {busy === s ? "Starting..." : SCENARIO_LABELS[s] ?? s}
          </button>
        ))}
        <button
          onClick={stop}
          disabled={busy !== null || !status?.running}
          className="rounded-md bg-red-900/60 px-3 py-1.5 text-xs font-medium text-red-100 hover:bg-red-800/60 disabled:opacity-50"
        >
          {busy === "stop" ? "Stopping..." : "Stop"}
        </button>
      </div>
      <div className="mt-3 text-xs text-slate-500">
        {status?.running ? (
          <span className="text-emerald-400">
            Running: {SCENARIO_LABELS[status.scenario ?? ""] ?? status.scenario}
          </span>
        ) : (
          <span>Idle</span>
        )}
      </div>
    </div>
  );
}
