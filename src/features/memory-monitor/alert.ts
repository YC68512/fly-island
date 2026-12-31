// When memory usage is high enough to warn on the collapsed island. Pure.
import type { MemoryUsage } from "./api";

/** Two readings at or above this percentage in a row, separated by at least one sample. */
export const MEMORY_ALERT_PERCENT = 90;
/** Readings below this reset the consecutive count (hysteresis against fluttering usage). */
export const MEMORY_RESET_PERCENT = 85;
export const MEMORY_ALERT_CONSECUTIVE = 2;
/** At most one alert per this window, even when memory stays high. */
export const MEMORY_ALERT_COOLDOWN_MS = 30 * 60 * 1000;
/** How long the collapsed island shows the alert line when the pointer is not on it. */
export const MEMORY_ALERT_MS = 10_000;

export type MemoryAlert = {
  usedPercent: number;
  usedBytes: number;
  totalBytes: number;
};

export type MemoryAlertState = {
  /** Readings at or above the threshold since the last reset. */
  aboveCount: number;
  /** Time of the last shown alert, or null; kept across recovery for the cooldown. */
  alertedAt: number | null;
};

export function createMemoryAlertState(): MemoryAlertState {
  return { aboveCount: 0, alertedAt: null };
}

/** The island's memory readout turns into a warning colour at or above this percentage. */
export function isMemoryHigh(percent: number | null | undefined): boolean {
  return typeof percent === "number" && Number.isFinite(percent) && percent >= MEMORY_ALERT_PERCENT;
}

/**
 * Feeds one memory reading to the alert state and says whether to pop a new alert now.
 * `allow` false (the island cannot show an alert right now) keeps the state, so the next
 * allowed reading still warns instead of losing the alert for the whole cooldown.
 */
export function takeMemoryAlert(
  state: MemoryAlertState,
  percent: number,
  now: number,
  allow = true,
): boolean {
  if (!Number.isFinite(percent)) return false;
  if (percent < MEMORY_RESET_PERCENT) {
    state.aboveCount = 0;
    return false;
  }
  if (percent < MEMORY_ALERT_PERCENT) return false;
  state.aboveCount += 1;
  if (state.aboveCount < MEMORY_ALERT_CONSECUTIVE) return false;
  if (state.alertedAt !== null && now - state.alertedAt < MEMORY_ALERT_COOLDOWN_MS) return false;
  if (!allow) return false;
  state.aboveCount = 0;
  state.alertedAt = now;
  return true;
}

export function memoryAlertFrom(usage: MemoryUsage): MemoryAlert {
  return {
    usedPercent: Math.min(100, Math.max(0, Math.round(usage.usedPercent))),
    usedBytes: usage.usedBytes,
    totalBytes: usage.totalBytes,
  };
}
