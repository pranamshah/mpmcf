"use client";

import { Prediction } from "@/lib/api";

const ROAD_LABELS = ["North", "East", "South", "West"];

export default function PredictionPanel({ predictions }: { predictions: Prediction[] }) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-4">
      <h3 className="mb-1 text-sm font-semibold text-slate-200">Next-cycle count prediction</h3>
      <p className="mb-3 text-xs text-slate-400">
        Simple linear regression over each road&apos;s last 20 logged decisions.
      </p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {predictions.map((p) => (
          <div key={p.road} className="rounded-md bg-slate-800/60 p-3 text-center">
            <div className="text-xs text-slate-400">{ROAD_LABELS[p.road]}</div>
            <div className="text-xl font-bold text-slate-100">{p.predicted_next_count}</div>
            <div className="text-[10px] text-slate-500">n={p.sample_size}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
