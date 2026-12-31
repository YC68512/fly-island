import { readJson, writeJson } from "../../lib/storage.ts";

export const MEMORY_MONITOR_KEY = "fly-island-memory";
export const MEMORY_INTERVALS = [2000, 5000, 10000] as const;
export type MemoryInterval = (typeof MEMORY_INTERVALS)[number];

export type MemoryMonitorSettings = {
  /** How often the page asks Windows for a snapshot while it is visible. */
  intervalMs: MemoryInterval;
};

export const DEFAULT_MEMORY_MONITOR_SETTINGS: MemoryMonitorSettings = { intervalMs: 5000 };

export function normalizeMemoryMonitorSettings(value: unknown): MemoryMonitorSettings {
  const raw = (value as { intervalMs?: unknown } | null | undefined)?.intervalMs;
  return {
    intervalMs: MEMORY_INTERVALS.includes(raw as MemoryInterval)
      ? (raw as MemoryInterval)
      : DEFAULT_MEMORY_MONITOR_SETTINGS.intervalMs,
  };
}

export function loadMemoryMonitorSettings(): MemoryMonitorSettings {
  return normalizeMemoryMonitorSettings(readJson(MEMORY_MONITOR_KEY));
}

export function saveMemoryMonitorSettings(settings: MemoryMonitorSettings): boolean {
  return writeJson(MEMORY_MONITOR_KEY, normalizeMemoryMonitorSettings(settings));
}
