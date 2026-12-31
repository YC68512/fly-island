import { readJson, writeJson } from "../../lib/storage.ts";

export const MEMORY_MONITOR_KEY = "fly-island-memory";
export const MEMORY_INTERVALS = [2000, 5000, 10000] as const;
export type MemoryInterval = (typeof MEMORY_INTERVALS)[number];

/** The system monitor's five items: each can be collected and shown on the settings page separately. */
export const MONITOR_FEATURES = ["cpu", "memory", "network", "disk", "processes"] as const;
export type MonitorFeature = (typeof MONITOR_FEATURES)[number];
export type MonitorFeatureSwitches = Record<MonitorFeature, boolean>;

export type MemoryMonitorSettings = {
  /** How often the page asks Windows for a snapshot while it is visible. */
  intervalMs: MemoryInterval;
  /** Off means the metric is never read from Windows, shown, or used by the alert. */
  collect: MonitorFeatureSwitches;
  /** Off hides the metric on the settings page only; collection keeps running. */
  show: MonitorFeatureSwitches;
  /** High-memory alert on the collapsed island; needs memory collection on. */
  alertEnabled: boolean;
};

const ALL_ON: MonitorFeatureSwitches = { cpu: true, memory: true, network: true, disk: true, processes: true };

export const DEFAULT_MEMORY_MONITOR_SETTINGS: MemoryMonitorSettings = {
  intervalMs: 5000,
  collect: { ...ALL_ON },
  show: { ...ALL_ON },
  alertEnabled: true,
};

function normalizeSwitches(value: unknown): MonitorFeatureSwitches {
  const raw = (value ?? {}) as { [key: string]: unknown };
  const result = { ...ALL_ON };
  for (const feature of MONITOR_FEATURES) {
    const entry = raw[feature];
    result[feature] = typeof entry === "boolean" ? entry : true;
  }
  return result;
}

export function normalizeMemoryMonitorSettings(value: unknown): MemoryMonitorSettings {
  const raw = (value ?? {}) as { intervalMs?: unknown; collect?: unknown; show?: unknown; alertEnabled?: unknown };
  return {
    intervalMs: MEMORY_INTERVALS.includes(raw.intervalMs as MemoryInterval)
      ? (raw.intervalMs as MemoryInterval)
      : DEFAULT_MEMORY_MONITOR_SETTINGS.intervalMs,
    collect: normalizeSwitches(raw.collect),
    show: normalizeSwitches(raw.show),
    alertEnabled: typeof raw.alertEnabled === "boolean" ? raw.alertEnabled : true,
  };
}

export function loadMemoryMonitorSettings(): MemoryMonitorSettings {
  return normalizeMemoryMonitorSettings(readJson(MEMORY_MONITOR_KEY));
}

export function saveMemoryMonitorSettings(settings: MemoryMonitorSettings): boolean {
  return writeJson(MEMORY_MONITOR_KEY, normalizeMemoryMonitorSettings(settings));
}
