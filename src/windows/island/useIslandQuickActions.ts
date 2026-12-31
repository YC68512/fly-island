import { useEffect, useRef } from "react";
import {
  listenQuickActionOpenPage,
  listenQuickActionOpenSettings,
  listenQuickActionShortcut,
  setQuickActionShortcuts,
} from "../../features/quick-actions/api";
import { runQuickAction } from "../../features/quick-actions/run";
import { loadQuickActions, QUICK_ACTIONS_KEY } from "../../features/quick-actions/storage";
import { openSettingsWindow } from "../settings/api";
import type { SettingsFocusSection } from "../settings/storage";
import type { IslandPage } from "./types";

/** Registers quick action shortcuts and runs quick actions coming from the search window or a shortcut. */
export function useIslandQuickActions(openIslandPage: (page: IslandPage) => void) {
  const openPage = useRef(openIslandPage);
  const actions = useRef(loadQuickActions());
  openPage.current = openIslandPage;

  useEffect(() => {
    let cancelled = false;
    const listeners: Array<() => void> = [];
    const sync = () => {
      actions.current = loadQuickActions();
      const items = actions.current.filter((action) => action.shortcut).map((action) => ({ id: action.id, shortcut: action.shortcut }));
      void setQuickActionShortcuts(items).catch((error: unknown) => console.warn("Quick action shortcuts not registered:", error));
    };
    const run = (actionId: string) => {
      const action = actions.current.find((item) => item.id === actionId);
      if (!action) return;
      void runQuickAction(action, {
        openPage: (page) => openPage.current(page as IslandPage),
        openSettings: (category) => openSettingsWindow(category as SettingsFocusSection),
      }).catch((error: unknown) => console.error("Failed to run quick action", error));
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === QUICK_ACTIONS_KEY || event.key === null) sync();
    };
    sync();
    window.addEventListener("storage", onStorage);
    const attach = (promise: Promise<() => void>) => {
      void promise
        .then((off) => { if (cancelled) off(); else listeners.push(off); })
        .catch((error: unknown) => console.error("Failed to listen for quick actions", error));
    };
    attach(listenQuickActionShortcut((id) => run(id)));
    attach(listenQuickActionOpenPage((page) => openPage.current(page as IslandPage)));
    attach(listenQuickActionOpenSettings((category) => openSettingsWindow(category as SettingsFocusSection)));
    return () => {
      cancelled = true;
      window.removeEventListener("storage", onStorage);
      listeners.forEach((off) => off());
    };
  }, []);
}
