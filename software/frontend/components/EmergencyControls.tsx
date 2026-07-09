"use client";

import { useState } from "react";
import { api } from "@/lib/api";

const ROAD_LABELS = ["North", "East", "South", "West"];

export default function EmergencyControls({ onTriggered }: { onTriggered: () => void }) {
  const [busy, setBusy] = useState<number | null>(null);

  const trigger = async (road: number) => {
    setBusy(road);
    try {
      await api.emergency(road);
      onTriggered();
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-4">
      <h3 className="mb-3 text-sm font-semibold text-slate-200">Emergency override</h3>
      <div className="flex flex-wrap gap-2">
        {ROAD_LABELS.map((label, road) => (
          <button
            key={road}
            onClick={() => trigger(road)}
            disabled={busy !== null}
            className="rounded-md bg-amber-900/50 px-3 py-1.5 text-xs font-medium text-amber-100 hover:bg-amber-800/60 disabled:opacity-50"
          >
            {busy === road ? "Triggering..." : label}
          </button>
        ))}
      </div>
    </div>
  );
}
