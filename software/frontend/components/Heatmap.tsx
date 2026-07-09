"use client";

import { HeatmapCell } from "@/lib/api";

const ROAD_LABELS = ["North", "East", "South", "West"];

export default function Heatmap({ cells }: { cells: HeatmapCell[] }) {
  const max = Math.max(1, ...cells.map((c) => c.total));
  const grid: Record<string, number> = {};
  cells.forEach((c) => {
    grid[`${c.road}-${c.hour}`] = c.total;
  });

  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-4">
      <h3 className="mb-2 text-sm font-semibold text-slate-200">
        Peak-hour heatmap (vehicles per road x hour of day)
      </h3>
      {cells.length === 0 ? (
        <p className="py-4 text-center text-xs text-slate-500">
          Not enough logged data yet -- run a simulation for a while first.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="border-collapse text-[10px]">
            <thead>
              <tr>
                <th className="p-1 text-slate-400"></th>
                {Array.from({ length: 24 }, (_, h) => (
                  <th key={h} className="p-1 text-slate-500">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[0, 1, 2, 3].map((road) => (
                <tr key={road}>
                  <td className="pr-2 text-slate-400">{ROAD_LABELS[road]}</td>
                  {Array.from({ length: 24 }, (_, h) => {
                    const v = grid[`${road}-${h}`] ?? 0;
                    const intensity = v / max;
                    return (
                      <td key={h} className="p-0.5">
                        <div
                          className="h-4 w-4 rounded-sm"
                          style={{ backgroundColor: `rgba(34,197,94,${0.1 + intensity * 0.9})` }}
                          title={`${v} vehicles`}
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
