import { useCallback, useEffect, useState } from "react";
import {
  loadScenarioData,
  normalizeScenarioData,
  saveScenarioData,
  SCENARIOS_KEY,
  type ScenarioData,
} from "./storage";

/** Scenario list and shortcut, kept in step with edits from other windows of this app. */
export function useScenarioData() {
  const [data, setData] = useState<ScenarioData>(loadScenarioData);
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === SCENARIOS_KEY || event.key === null) setData(loadScenarioData());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  const update = useCallback((next: ScenarioData) => {
    if (!saveScenarioData(next)) return false;
    const normalized = normalizeScenarioData(next);
    setData(normalized);
    try {
      window.dispatchEvent(new StorageEvent("storage", {
        key: SCENARIOS_KEY, oldValue: null, newValue: JSON.stringify(normalized), storageArea: window.localStorage,
      }));
    } catch {
      // The state above already reflects the write in this window.
    }
    return true;
  }, []);
  return { data, update };
}
