"use client";

import { useCallback, useEffect, useState } from "react";
import { api, SignalState, SimStatus } from "@/lib/api";
import Intersection from "@/components/Intersection";
import SimulationControls from "@/components/SimulationControls";
import EmergencyControls from "@/components/EmergencyControls";

export default function LiveDashboard() {
  const [state, setState] = useState<SignalState | null>(null);
  const [counts, setCounts] = useState<number[]>([0, 0, 0, 0]);
  const [scenarios, setScenarios] = useState<string[]>([]);
  const [simStatus, setSimStatus] = useState<SimStatus | null>(null);
  const [connected, setConnected] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const [s, c, sim] = await Promise.all([
        api.signalState(),
        api.pendingCounts(),
        api.simStatus(),
      ]);
      setState(s);
      setCounts(c.counts);
      setSimStatus(sim);
      setConnected(true);
    } catch {
      setConnected(false);
    }
  }, []);

  useEffect(() => {
    api.scenarios().then((r) => setScenarios(r.scenarios)).catch(() => {});
    const id = setInterval(refresh, 1000);
    const kickoff = setTimeout(refresh, 0);
    return () => {
      clearInterval(id);
      clearTimeout(kickoff);
    };
  }, [refresh]);

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-xl font-semibold text-slate-100">Live intersection</h1>
        <p className="mt-1 text-sm text-slate-400">
          Polls the FastAPI backend every second for signal state and per-road counts.
        </p>
        {!connected && (
          <p className="mt-2 rounded bg-red-950 px-3 py-1.5 text-sm text-red-300">
            Can&apos;t reach the backend at{" "}
            {process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"}. Is it running?
          </p>
        )}
      </div>

      <Intersection state={state} pendingCounts={counts} />

      <div className="grid gap-4 sm:grid-cols-2">
        <SimulationControls scenarios={scenarios} status={simStatus} onChanged={refresh} />
        <EmergencyControls onTriggered={refresh} />
      </div>
    </div>
  );
}
