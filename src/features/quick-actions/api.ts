import { invoke } from "@tauri-apps/api/core";
import { emitTo, listen, type EventCallback } from "@tauri-apps/api/event";
import type { QuickAction } from "./storage";

// Mirrored by quick_action_hotkey.rs.
export const QUICK_ACTION_SHORTCUT_EVENT = "quick-action-shortcut";
// Emitted by the search window (or another window) for the island to open a page or settings page.
export const QUICK_ACTION_OPEN_PAGE_EVENT = "quick-action-open-page";
export const QUICK_ACTION_OPEN_SETTINGS_EVENT = "quick-action-open-settings";

export function setQuickActionShortcuts(items: Pick<QuickAction, "id" | "shortcut">[]) {
  return invoke<void>("set_quick_action_shortcuts", { items });
}

export function listenQuickActionShortcut(handler: (id: string) => void) {
  return listen<string>(QUICK_ACTION_SHORTCUT_EVENT, (event) => handler(event.payload));
}

export function emitQuickActionOpenPage(page: string) {
  return emitTo("main", QUICK_ACTION_OPEN_PAGE_EVENT, { page });
}

export function emitQuickActionOpenSettings(category: string) {
  return emitTo("main", QUICK_ACTION_OPEN_SETTINGS_EVENT, { category });
}

export function listenQuickActionOpenPage(handler: (page: string) => void) {
  return listen<{ page: string }>(QUICK_ACTION_OPEN_PAGE_EVENT, (event) => handler(event.payload.page));
}

export function listenQuickActionOpenSettings(handler: (category: string) => void) {
  return listen<{ category: string }>(QUICK_ACTION_OPEN_SETTINGS_EVENT, (event) => handler(event.payload.category));
}

export function listenQuickActionShortcutEvent(handler: EventCallback<unknown>) {
  return listen(QUICK_ACTION_SHORTCUT_EVENT, handler);
}
