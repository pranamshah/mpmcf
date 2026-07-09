"use client";

import { useCallback, useEffect, useState } from "react";
import { api, Decision, HeatmapCell, Prediction, RoadStats } from "@/lib/api";
import { AvgGreenChart, DecisionsTable, VehicleCountTrend } from "@/components/StatsCharts";
import Heatmap from "@/components/Heatmap";
import ComparisonPanel from "@/components/ComparisonPanel";
import PredictionPanel from "@/components/PredictionPanel";

export default function AnalyticsPage() {
  const [stats, setStats] = useState<RoadStats[]>([]);
  const [history, setHistory] = useState<Decision[]>([]);
  const [heatmap, setHeatmap] = useState<HeatmapCell[]>([]);
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [scenarios, setScenarios] = useState<string[]>([]);

  const refresh = useCallback(async () => {
    try {
      const [s, h, hm, p] = await Promise.all([
        api.stats(),
        api.history(50),
        api.heatmap(),
        api.predict(),
      ]);
      setStats(s.roads);
      setHistory(h);
      setHeatmap(hm.cells);
      setPredictions(p.predictions);
    } catch {
      // backend not reachable yet -- next poll will retry
    }
  }, []);

  useEffect(() => {
    api.scenarios().then((r) => setScenarios(r.scenarios)).catch(() => {});
    const id = setInterval(refresh, 5000);
    const kickoff = setTimeout(refresh, 0);
    return () => {
      clearInterval(id);
      clearTimeout(kickoff);
    };
  }, [refresh]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-100">Analytics</h1>
          <p className="mt-1 text-sm text-slate-400">Refreshes every 5 seconds from logged decisions.</p>
        </div>
        <a
          href={api.reportUrl()}
          className="rounded-md bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-slate-700"
        >
          Download PDF report
        </a>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <AvgGreenChart stats={stats} />
        <VehicleCountTrend history={history} />
      </div>

      <DecisionsTable history={history} />

      <PredictionPanel predictions={predictions} />

      <Heatmap cells={heatmap} />

      <ComparisonPanel scenarios={scenarios} />
    </div>
  );
}
