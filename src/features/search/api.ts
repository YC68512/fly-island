import { invoke } from "@tauri-apps/api/core";
import { emitTo, listen, type EventCallback } from "@tauri-apps/api/event";
import { LogicalSize } from "@tauri-apps/api/dpi";
import { getCurrentWindow } from "@tauri-apps/api/window";

/** A Start Menu shortcut: `id` is the .lnk path and is validated again before launch. */
export type SearchApp = { id: string; name: string };

// Mirrors SEARCH_WINDOW_OPENED_EVENT in src-tauri/src/search/mod.rs.
export const SEARCH_WINDOW_OPENED_EVENT = "search-window-opened";
// Mirrors the event emitted by the search window for the island to open its todo page.
export const SEARCH_OPEN_TODO_EVENT = "search-open-todo";

export function openSearchWindow() {
  return invoke<void>("open_search_window");
}

export function hideSearchWindow() {
  return invoke<void>("hide_search_window");
}

export function setSearchShortcut(shortcut: string) {
  return invoke<string>("set_search_shortcut", { shortcut });
}

export function listStartMenuApps() {
  return invoke<SearchApp[]>("list_start_menu_apps");
}

export function openStartMenuApp(id: string) {
  return invoke<void>("open_start_menu_app", { id });
}

export function copySearchText(text: string) {
  return invoke<void>("copy_search_text", { text });
}

export function listenSearchWindowOpened(handler: EventCallback<unknown>) {
  return listen(SEARCH_WINDOW_OPENED_EVENT, handler);
}

export function openTodoFromSearch(id: string) {
  return emitTo("main", SEARCH_OPEN_TODO_EVENT, { id });
}

export function listenOpenTodoFromSearch(handler: (id: string) => void) {
  return listen<{ id: string }>(SEARCH_OPEN_TODO_EVENT, (event) => handler(event.payload.id));
}

export function onSearchWindowFocusChanged(handler: (focused: boolean) => void) {
  return getCurrentWindow().onFocusChanged(({ payload }) => handler(payload));
}

/** Sizes the search window to its compact content (the caller clamps the height). */
export function resizeSearchWindow(height: number) {
  return getCurrentWindow().setSize(new LogicalSize(540, height));
}

/** Moves the search window while the pointer is held on a non-interactive part of the card. */
export function dragSearchWindow() {
  return getCurrentWindow().startDragging();
}
