"use client";

import { SignalState } from "@/lib/api";

const ROAD_LABELS = ["North", "East", "South", "West"];

const ROAD_POSITIONS: Record<number, { box: string; label: string }> = {
  0: { box: "top-2 left-1/2 -translate-x-1/2", label: "North" },
  1: { box: "right-2 top-1/2 -translate-y-1/2", label: "East" },
  2: { box: "bottom-2 left-1/2 -translate-x-1/2", label: "South" },
  3: { box: "left-2 top-1/2 -translate-y-1/2", label: "West" },
};

function lightColor(road: number, state: SignalState | null) {
  if (!state) return "red";
  if (state.active_road !== road) return "red";
  if (state.is_emergency) return "green";
  return state.phase;
}

function LightPole({ road, state, count }: { road: number; state: SignalState | null; count: number }) {
  const active = lightColor(road, state);
  const pos = ROAD_POSITIONS[road];

  return (
    <div className={`absolute ${pos.box} flex flex-col items-center gap-1`}>
      <span className="text-xs font-medium text-slate-300">{pos.label}</span>
      <div className="flex flex-col gap-1 rounded-md bg-slate-800 p-1.5 shadow-lg">
        {(["red", "yellow", "green"] as const).map((c) => (
          <div
            key={c}
            className="h-4 w-4 rounded-full transition-colors"
            style={{
              backgroundColor:
                active === c
                  ? c === "red"
                    ? "#ef4444"
                    : c === "yellow"
                    ? "#eab308"
                    : "#22c55e"
                  : "#1e293b",
              boxShadow: active === c ? `0 0 8px 2px ${c === "red" ? "#ef4444" : c === "yellow" ? "#eab308" : "#22c55e"}` : "none",
            }}
          />
        ))}
      </div>
      <span className="rounded bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
        {count} waiting
      </span>
    </div>
  );
}

export default function Intersection({
  state,
  pendingCounts,
}: {
  state: SignalState | null;
  pendingCounts: number[];
}) {
  return (
    <div className="relative mx-auto h-80 w-80 rounded-lg bg-slate-900 sm:h-96 sm:w-96">
      {/* Roads */}
      <div className="absolute left-1/2 top-0 h-full w-16 -translate-x-1/2 bg-slate-700" />
      <div className="absolute left-0 top-1/2 h-16 w-full -translate-y-1/2 bg-slate-700" />
      {/* Lane markings */}
      <div className="absolute left-1/2 top-0 h-full w-0.5 -translate-x-1/2 bg-slate-500/40" />
      <div className="absolute left-0 top-1/2 h-0.5 w-full -translate-y-1/2 bg-slate-500/40" />

      {[0, 1, 2, 3].map((road) => (
        <LightPole key={road} road={road} state={state} count={pendingCounts[road] ?? 0} />
      ))}

      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded bg-slate-900/80 px-3 py-2 text-center">
        {state ? (
          <>
            <div className="text-sm font-semibold text-slate-100">
              {ROAD_LABELS[state.active_road]} {state.is_emergency ? "(emergency)" : state.phase}
            </div>
            <div className="text-2xl font-bold text-slate-50">{state.remaining_seconds}s</div>
          </>
        ) : (
          <div className="text-sm text-slate-400">Connecting...</div>
        )}
      </div>
    </div>
  );
}
