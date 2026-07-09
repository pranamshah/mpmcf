"use client";

import { useState } from "react";
import { api, CompareResult } from "@/lib/api";

const SCENARIO_LABELS: Record<string, string> = {
  rush_hour: "Rush hour",
  light_traffic: "Light traffic",
  one_road_backed_up: "One road backed up",
};

export default function ComparisonPanel({ scenarios }: { scenarios: string[] }) {
  const [scenario, setScenario] = useState(scenarios[0] ?? "rush_hour");
  const [result, setResult] = useState<CompareResult | null>(null);
  const [loading, setLoading] = useState(false);

  const run = async () => {
    setLoading(true);
    try {
      setResult(await api.compare(scenario, 180));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-4">
      <h3 className="mb-1 text-sm font-semibold text-slate-200">
        Adaptive vs. fixed-30s baseline
      </h3>
      <p className="mb-3 text-xs text-slate-400">
        Replays the same synthetic 3-minute arrival sequence through the adaptive scorer and a
        naive fixed-duration round robin, offline, and compares average wait time and throughput.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={scenario}
          onChange={(e) => setScenario(e.target.value)}
          className="rounded-md border border-slate-700 bg-slate-800 px-2 py-1.5 text-xs text-slate-100"
        >
          {scenarios.map((s) => (
            <option key={s} value={s}>
              {SCENARIO_LABELS[s] ?? s}
            </option>
          ))}
        </select>
        <button
          onClick={run}
          disabled={loading}
          className="rounded-md bg-blue-900/60 px-3 py-1.5 text-xs font-medium text-blue-100 hover:bg-blue-800/60 disabled:opacity-50"
        >
          {loading ? "Running..." : "Run comparison"}
        </button>
      </div>

      {result && (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="rounded-md bg-slate-800/60 p-3">
            <div className="text-xs font-semibold text-emerald-400">Adaptive</div>
            <div className="mt-1 text-2xl font-bold text-slate-100">
              {result.adaptive.avg_wait_seconds}s
            </div>
            <div className="text-xs text-slate-400">avg wait &middot; throughput {result.adaptive.throughput}</div>
          </div>
          <div className="rounded-md bg-slate-800/60 p-3">
            <div className="text-xs font-semibold text-slate-400">Fixed 30s baseline</div>
            <div className="mt-1 text-2xl font-bold text-slate-100">
              {result.fixed.avg_wait_seconds}s
            </div>
            <div className="text-xs text-slate-400">avg wait &middot; throughput {result.fixed.throughput}</div>
          </div>
          <div className="sm:col-span-2 text-xs text-slate-300">
            {result.avg_wait_improvement_pct !== null && (
              <>
                Adaptive reduced average wait by{" "}
                <span className="font-semibold text-emerald-400">
                  {result.avg_wait_improvement_pct}%
                </span>{" "}
                vs. the fixed baseline for this scenario.
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
