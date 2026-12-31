import { useCallback, useEffect, useRef } from "react";
import {
  listenOpenTodoFromSearch,
  listenSearchWindowOpened,
  openSearchWindow,
  setSearchShortcut,
} from "../../features/search/api";
import type { IslandModeReason } from "./diagnosticMode";
import type { IslandMode } from "./types";

/**
 * Registers the saved search shortcut with the native side, opens the search window from the
 * island header, and folds the expanded island when a search (from the icon or the shortcut) opens.
 * The search window can also ask the island to show its todo page.
 */
export function useIslandSearch({
  shortcut,
  mode,
  collapseIsland,
  openTodo,
}: {
  shortcut: string;
  mode: IslandMode;
  collapseIsland: (reason?: IslandModeReason) => void;
  openTodo: () => void;
}) {
  useEffect(() => {
    void setSearchShortcut(shortcut).catch((error: unknown) => console.warn("Search shortcut not registered:", error));
  }, [shortcut]);

  const latest = useRef({ mode, collapseIsland, openTodo });
  useEffect(() => {
    latest.current = { mode, collapseIsland, openTodo };
  });

  useEffect(() => {
    let cancelled = false;
    let offOpened: (() => void) | undefined;
    let offTodo: (() => void) | undefined;
    void listenSearchWindowOpened(() => {
      if (latest.current.mode === "expanded") latest.current.collapseIsland("click");
    }).then((fn) => { if (cancelled) fn(); else offOpened = fn; })
      .catch((failure: unknown) => console.error("Failed to listen for search opened", failure));
    void listenOpenTodoFromSearch(() => {
      latest.current.openTodo();
    }).then((fn) => { if (cancelled) fn(); else offTodo = fn; })
      .catch((failure: unknown) => console.error("Failed to listen for search todo request", failure));
    return () => {
      cancelled = true;
      offOpened?.();
      offTodo?.();
    };
  }, []);

  const openSearch = useCallback(() => {
    void openSearchWindow().catch((error: unknown) => console.error("Failed to open search", error));
  }, []);
  return { openSearch };
}
