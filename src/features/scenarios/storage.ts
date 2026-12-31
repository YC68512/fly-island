import { readJson, readString, writeJson, writeString } from "../../lib/storage.ts";
import { normalizeSettings } from "../appearance/settings.ts";
import { loadSettings, saveSettings } from "../appearance/storage.ts";
import type { IslandSettings, LegacyIslandSettings } from "../appearance/types.ts";

export const SCENARIOS_KEY = "fly-island-scenarios";
export const MAX_SCENARIOS = 8;
export const SCENARIO_NAME_LIMIT = 20;

/** Preference stores a scenario carries besides fly-island-settings (never personal content or credentials). */
export const SCENARIO_EXTRA_KEYS = [
  "fly-island-memory",
  "fly-island-native-plugins",
  "fly-island-native-plugins-disabled",
  "fly-island-translation-settings",
  "fly-island-music-shortcuts",
  "fly-island-screenshot-settings",
  "fly-island-window-topmost",
] as const;

export type Scenario = {
  id: string;
  name: string;
  /** Island settings when the scenario was saved; missing fields keep the current value when applied. */
  settings: Partial<IslandSettings>;
  /** Raw strings of the preference stores above. */
  extras: Record<string, string>;
};

export type ScenarioData = {
  /** Global shortcut that cycles scenarios; empty means none. Never part of a scenario snapshot. */
  scenarioShortcut: string;
  activeId: string | null;
  scenarios: Scenario[];
};

export const EMPTY_SCENARIO_DATA: ScenarioData = { scenarioShortcut: "", activeId: null, scenarios: [] };

function normalizeExtras(value: unknown): Record<string, string> {
  const source = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const extras: Record<string, string> = {};
  for (const key of SCENARIO_EXTRA_KEYS) {
    const entry = source[key];
    if (typeof entry === "string") extras[key] = entry;
  }
  return extras;
}

export function normalizeScenarioData(value: unknown): ScenarioData {
  const raw = (value && typeof value === "object" ? value : {}) as {
    scenarioShortcut?: unknown;
    activeId?: unknown;
    scenarios?: unknown;
  };
  const scenarios: Scenario[] = [];
  if (Array.isArray(raw.scenarios)) {
    for (const item of raw.scenarios) {
      if (!item || typeof item !== "object") continue;
      const record = item as Record<string, unknown>;
      const { id, name, settings, extras } = record;
      if (typeof id !== "string" || !id.trim() || typeof name !== "string" || !name.trim()) continue;
      if (scenarios.some((scenario) => scenario.id === id)) continue;
      scenarios.push({
        id,
        name: name.trim().slice(0, SCENARIO_NAME_LIMIT),
        settings: settings && typeof settings === "object" ? settings as Partial<IslandSettings> : {},
        extras: normalizeExtras(extras),
      });
      if (scenarios.length === MAX_SCENARIOS) break;
    }
  }
  const activeId = typeof raw.activeId === "string" && scenarios.some((scenario) => scenario.id === raw.activeId)
    ? raw.activeId
    : null;
  return {
    scenarioShortcut: typeof raw.scenarioShortcut === "string" ? raw.scenarioShortcut.trim() : "",
    activeId,
    scenarios,
  };
}

export function loadScenarioData(): ScenarioData {
  return normalizeScenarioData(readJson(SCENARIOS_KEY));
}

export function saveScenarioData(data: ScenarioData): boolean {
  return writeJson(SCENARIOS_KEY, normalizeScenarioData(data));
}

function snapshotExtras(): Record<string, string> {
  const extras: Record<string, string> = {};
  for (const key of SCENARIO_EXTRA_KEYS) {
    const value = readString(key);
    if (value !== null) extras[key] = value;
  }
  return extras;
}

export function addScenario(data: ScenarioData, name: string, settings: IslandSettings, id: string): ScenarioData {
  const trimmed = name.trim();
  if (!trimmed || !id.trim() || data.scenarios.length >= MAX_SCENARIOS) return data;
  return {
    ...data,
    scenarios: [...data.scenarios, {
      id,
      name: trimmed.slice(0, SCENARIO_NAME_LIMIT),
      settings: { ...settings },
      extras: snapshotExtras(),
    }],
  };
}

export function removeScenario(data: ScenarioData, id: string): ScenarioData {
  return {
    ...data,
    activeId: data.activeId === id ? null : data.activeId,
    scenarios: data.scenarios.filter((scenario) => scenario.id !== id),
  };
}

/** Applies a scenario over the current settings; fields the snapshot lacks keep their current value. */
export function applyScenarioToSettings(current: IslandSettings, scenario: Scenario): IslandSettings {
  return normalizeSettings({ ...current, ...scenario.settings } as LegacyIslandSettings);
}

export function notifyStorageChange(key: string, value: string | null) {
  try {
    window.dispatchEvent(new StorageEvent("storage", { key, oldValue: null, newValue: value, storageArea: window.localStorage }));
  } catch {
    // A window without StorageEvent still gets cross-window events from localStorage writes.
  }
}

/** Writes the scenario's extra preference stores and tells this window; other windows get the real event. */
export function applyScenarioExtras(scenario: Scenario): void {
  for (const key of SCENARIO_EXTRA_KEYS) {
    const value = scenario.extras[key];
    if (value === undefined) continue;
    if (writeString(key, value)) notifyStorageChange(key, value);
  }
}

export function markScenarioActive(id: string): void {
  const data = loadScenarioData();
  saveScenarioData({ ...data, activeId: data.scenarios.some((scenario) => scenario.id === id) ? id : null });
}

/** Applies a scenario from any window: settings, extra stores, then the active marker. */
export function applyScenarioEverywhere(scenario: Scenario): IslandSettings {
  const next = applyScenarioToSettings(loadSettings(), scenario);
  saveSettings(next);
  applyScenarioExtras(scenario);
  markScenarioActive(scenario.id);
  return next;
}

export function nextScenario(data: ScenarioData): Scenario | null {
  if (data.scenarios.length === 0) return null;
  const index = data.scenarios.findIndex((scenario) => scenario.id === data.activeId);
  return data.scenarios[(index + 1) % data.scenarios.length];
}
