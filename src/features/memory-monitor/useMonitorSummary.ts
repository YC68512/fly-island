import { useEffect, useState } from "react";
import type { MonitorSummary } from "./api";
import { latestMonitorSummary, subscribeMonitorSummary, type MonitorNeeds } from "./summaryStore";

/**
 * A leaf's own view of the shared island readings. It subscribes only while `active` and only
 * asks for the metrics the leaf needs, so updating a slot never re-renders the island window.
 */
export function useMonitorSummary(active: boolean, needs: MonitorNeeds): MonitorSummary | null {
  const { cpu, memory, network } = needs;
  const [summary, setSummary] = useState<MonitorSummary | null>(() => (active ? latestMonitorSummary() : null));
  useEffect(() => {
    if (!active) return;
    return subscribeMonitorSummary({ cpu, memory, network }, setSummary);
  }, [active, cpu, memory, network]);
  return summary;
}
