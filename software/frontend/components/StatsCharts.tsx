"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Decision, RoadStats } from "@/lib/api";

const ROAD_LABELS = ["North", "East", "South", "West"];

export function AvgGreenChart({ stats }: { stats: RoadStats[] }) {
  const data = stats.map((s) => ({
    road: ROAD_LABELS[s.road],
    avg_green: Math.round((s.avg_green ?? 0) * 10) / 10,
  }));

  return (
    <div className="h-64 rounded-lg border border-slate-800 bg-slate-900/50 p-4">
      <h3 className="mb-2 text-sm font-semibold text-slate-200">Average green time per road (s)</h3>
      <ResponsiveContainer width="100%" height="85%">
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
          <XAxis dataKey="road" stroke="#94a3b8" fontSize={12} />
          <YAxis stroke="#94a3b8" fontSize={12} />
          <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid #334155" }} />
          <Bar dataKey="avg_green" fill="#22c55e" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function VehicleCountTrend({ history }: { history: Decision[] }) {
  const data = [...history]
    .reverse()
    .map((d, i) => ({ idx: i, [`road_${d.road}`]: d.vehicle_count }));

  return (
    <div className="h-64 rounded-lg border border-slate-800 bg-slate-900/50 p-4">
      <h3 className="mb-2 text-sm font-semibold text-slate-200">Vehicle count per decision (session)</h3>
      <ResponsiveContainer width="100%" height="85%">
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
          <XAxis dataKey="idx" stroke="#94a3b8" fontSize={12} />
          <YAxis stroke="#94a3b8" fontSize={12} />
          <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid #334155" }} />
          <Legend />
          {[0, 1, 2, 3].map((road, i) => (
            <Line
              key={road}
              type="monotone"
              dataKey={`road_${road}`}
              name={ROAD_LABELS[road]}
              stroke={["#22c55e", "#3b82f6", "#eab308", "#ef4444"][i]}
              dot={false}
              connectNulls
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function DecisionsTable({ history }: { history: Decision[] }) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-4">
      <h3 className="mb-2 text-sm font-semibold text-slate-200">Recent decisions</h3>
      <div className="max-h-80 overflow-y-auto">
        <table className="w-full text-left text-xs">
          <thead className="sticky top-0 bg-slate-900 text-slate-400">
            <tr>
              <th className="py-1.5 pr-3">Time</th>
              <th className="py-1.5 pr-3">Road</th>
              <th className="py-1.5 pr-3">Count</th>
              <th className="py-1.5 pr-3">Score</th>
              <th className="py-1.5 pr-3">Green (s)</th>
              <th className="py-1.5">Emergency</th>
            </tr>
          </thead>
          <tbody>
            {history.map((d) => (
              <tr key={d.id} className="border-t border-slate-800 text-slate-300">
                <td className="py-1.5 pr-3">{new Date(d.timestamp * 1000).toLocaleTimeString()}</td>
                <td className="py-1.5 pr-3">{ROAD_LABELS[d.road]}</td>
                <td className="py-1.5 pr-3">{d.vehicle_count}</td>
                <td className="py-1.5 pr-3">{d.score.toFixed(2)}</td>
                <td className="py-1.5 pr-3">{d.green_duration}</td>
                <td className="py-1.5">{d.is_emergency ? "yes" : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {history.length === 0 && (
          <p className="py-4 text-center text-xs text-slate-500">No decisions logged yet.</p>
        )}
      </div>
    </div>
  );
}
