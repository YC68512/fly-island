import { invoke } from "@tauri-apps/api/core";
import { listen, type EventCallback } from "@tauri-apps/api/event";

// Mirrored by scenario_hotkey.rs.
export const SCENARIO_NEXT_EVENT = "scenario-next";
// Mirrored by tray.rs.
export const TRAY_NEXT_SCENARIO_EVENT = "tray-next-scenario";

export function setScenarioShortcut(shortcut: string) {
  return invoke<string>("set_scenario_shortcut", { shortcut });
}

export function listenScenarioNext(handler: EventCallback<unknown>) {
  return listen(SCENARIO_NEXT_EVENT, handler);
}

export function listenTrayNextScenario(handler: EventCallback<unknown>) {
  return listen(TRAY_NEXT_SCENARIO_EVENT, handler);
}
