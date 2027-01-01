import { openPath, openUrl } from "@tauri-apps/plugin-opener";
import { openScreenshotOverlay, pinFromClipboard } from "../screenshot/api";
import { startCaptureTask } from "../screenshot/api";
import { applyScenarioEverywhere, loadScenarioData } from "../scenarios/index.ts";
import { emitQuickActionOpenPage, emitQuickActionOpenSettings } from "./api";
import type { QuickAction } from "./storage";

export type QuickActionHandlers = {
  openPage?: (page: string) => void;
  openSettings?: (category: string) => void;
};

/**
 * Runs one user-defined action. Windows without direct island/settings access emit events for the
 * island window; the main window passes its own handlers to avoid a round trip through events.
 */
export async function runQuickAction(action: QuickAction, handlers?: QuickActionHandlers): Promise<void> {
  const target = action.target.trim();
  if (!target) return;
  switch (action.kind) {
    case "open-path":
      if (/^[a-z][a-z0-9+.-]+:/i.test(target)) await openUrl(target);
      else await openPath(target);
      return;
    case "open-page":
      if (handlers?.openPage) handlers.openPage(target);
      else await emitQuickActionOpenPage(target);
      return;
    case "open-settings":
      if (handlers?.openSettings) handlers.openSettings(target);
      else await emitQuickActionOpenSettings(target);
      return;
    case "scenario": {
      const scenario = loadScenarioData().scenarios.find((item) => item.id === target);
      if (scenario) applyScenarioEverywhere(scenario);
      return;
    }
    case "screenshot": {
      if (target === "clipboard-pin") await pinFromClipboard();
      else if (target === "recording") await startCaptureTask("recording");
      else await openScreenshotOverlay();
      return;
    }
  }
}
