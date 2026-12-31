import { useMemoryAlert } from "../../features/memory-monitor/useMemoryAlert";
import { useMemoryMonitorSettings } from "../../features/memory-monitor/useMemoryMonitorSettings";
import { useNativePlugins } from "../../features/plugins";
import type { IslandMode } from "./types";

/** The collapsed island's high-memory alert state, read from the system monitor settings. */
export function useIslandMemoryAlert({ mode, isTucked, quiet, hasMessagePreview, blocked }: {
  mode: IslandMode;
  isTucked: boolean;
  quiet: boolean;
  hasMessagePreview: boolean;
  blocked: boolean;
}) {
  const monitorSettings = useMemoryMonitorSettings();
  const nativePlugins = useNativePlugins();
  const enabled = nativePlugins.memory && monitorSettings.collect.memory && monitorSettings.alertEnabled;
  const canPopUp = mode === "collapsed" && !isTucked && !quiet && !hasMessagePreview && !blocked;
  return useMemoryAlert(enabled, canPopUp);
}
