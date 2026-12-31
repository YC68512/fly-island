import { useEffect, useState } from "react";
import { loadMemoryMonitorSettings, MEMORY_MONITOR_KEY, type MemoryMonitorSettings } from "./storage";

/** The system monitor settings, kept in step with edits from the settings window. */
export function useMemoryMonitorSettings(): MemoryMonitorSettings {
  const [settings, setSettings] = useState(loadMemoryMonitorSettings);
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === MEMORY_MONITOR_KEY || event.key === null) setSettings(loadMemoryMonitorSettings());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  return settings;
}
