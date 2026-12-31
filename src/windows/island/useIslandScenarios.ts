import { useEffect, useRef } from "react";
import { listenScenarioNext, listenTrayNextScenario, setScenarioShortcut } from "../../features/scenarios/api";
import {
  applyScenarioEverywhere,
  loadScenarioData,
  nextScenario,
  SCENARIOS_KEY,
} from "../../features/scenarios/storage";

/**
 * Keeps the optional "next scenario" shortcut registered and cycles scenarios when the shortcut or
 * the tray item asks for it. Scenario switches apply the stored settings, extra preference stores
 * and the active marker; other windows pick the changes up through storage events.
 */
export function useIslandScenarios() {
  const current = useRef(loadScenarioData());

  useEffect(() => {
    let cancelled = false;
    const listeners: Array<() => void> = [];
    const register = (shortcut: string) => {
      void setScenarioShortcut(shortcut).catch((error: unknown) => console.warn("Scenario shortcut not registered:", error));
    };
    register(current.current.scenarioShortcut);
    const cycle = () => {
      const data = loadScenarioData();
      current.current = data;
      const next = nextScenario(data);
      if (next) applyScenarioEverywhere(next);
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key !== SCENARIOS_KEY && event.key !== null) return;
      const data = loadScenarioData();
      const shortcutChanged = data.scenarioShortcut !== current.current.scenarioShortcut;
      current.current = data;
      if (shortcutChanged) register(data.scenarioShortcut);
    };
    window.addEventListener("storage", onStorage);
    const listen = (subscribe: typeof listenScenarioNext) => {
      void subscribe(cycle)
        .then((off) => { if (cancelled) off(); else listeners.push(off); })
        .catch((error: unknown) => console.error("Failed to listen for scenario switch", error));
    };
    listen(listenScenarioNext);
    listen(listenTrayNextScenario);
    return () => {
      cancelled = true;
      window.removeEventListener("storage", onStorage);
      listeners.forEach((off) => off());
    };
  }, []);
}
