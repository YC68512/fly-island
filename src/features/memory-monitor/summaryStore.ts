// One shared 10-second read of the collapsed island monitor metrics: the slots and the
// high-memory alert subscribe here instead of each polling Windows on their own.
import { getMonitorSummary, type MonitorSummary } from "./api";

export type MonitorNeeds = { cpu: boolean; memory: boolean; network: boolean };

type Consumer = { needs: MonitorNeeds; onSummary: (summary: MonitorSummary) => void };

const POLL_INTERVAL_MS = 10_000;
const NO_NEEDS: MonitorNeeds = { cpu: false, memory: false, network: false };
const consumers = new Set<Consumer>();
let latest: MonitorSummary | null = null;
let fetched: MonitorNeeds = { ...NO_NEEDS };
let timer: number | null = null;
let generation = 0;
let inFlight = false;

function mergedNeeds(): MonitorNeeds {
  let cpu = false;
  let memory = false;
  let network = false;
  for (const consumer of consumers) {
    cpu = cpu || consumer.needs.cpu;
    memory = memory || consumer.needs.memory;
    network = network || consumer.needs.network;
  }
  return { cpu, memory, network };
}

function stopTimer() {
  if (timer !== null) {
    window.clearInterval(timer);
    timer = null;
  }
}

function ensureTimer() {
  if (consumers.size === 0) {
    stopTimer();
    return;
  }
  if (timer === null && !document.hidden) {
    timer = window.setInterval(() => {
      if (!document.hidden) void refresh();
    }, POLL_INTERVAL_MS);
  }
}

function isCovered(needs: MonitorNeeds): boolean {
  return (needs.cpu === false || fetched.cpu)
    && (needs.memory === false || fetched.memory)
    && (needs.network === false || fetched.network);
}

async function refresh() {
  if (inFlight || consumers.size === 0 || document.hidden) return;
  const needs = mergedNeeds();
  if (!needs.cpu && !needs.memory && !needs.network) return;
  const version = generation;
  inFlight = true;
  let stale = false;
  try {
    const result = await getMonitorSummary(needs);
    if (version !== generation || consumers.size === 0) {
      stale = true;
      return;
    }
    latest = result;
    fetched = needs;
    for (const consumer of consumers) consumer.onSummary(result);
  } catch {
    // Keep the last reading; the next poll retries quietly.
  } finally {
    inFlight = false;
    if (stale && consumers.size > 0) void refresh();
  }
}

function onVisibility() {
  if (!document.hidden && consumers.size > 0) {
    ensureTimer();
    void refresh();
  }
}

export function latestMonitorSummary(): MonitorSummary | null {
  return latest;
}

/**
 * Subscribes to island CPU/memory readings while `needs` are wanted. Consumers are removed
 * with the returned function; the last removal stops the timer and clears the cache.
 */
export function subscribeMonitorSummary(
  needs: MonitorNeeds,
  onSummary: (summary: MonitorSummary) => void,
): () => void {
  const consumer: Consumer = { needs, onSummary };
  if (consumers.size === 0) document.addEventListener("visibilitychange", onVisibility);
  consumers.add(consumer);
  ensureTimer();
  if (latest !== null && isCovered(needs)) {
    onSummary(latest);
  } else {
    void refresh();
  }
  return () => {
    consumers.delete(consumer);
    if (consumers.size === 0) {
      generation += 1;
      stopTimer();
      document.removeEventListener("visibilitychange", onVisibility);
      latest = null;
      fetched = { ...NO_NEEDS };
    }
  };
}
