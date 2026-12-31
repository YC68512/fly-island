import { useCallback, useEffect, useRef, useState } from "react";
import { createMemoryAlertState, memoryAlertFrom, takeMemoryAlert, type MemoryAlert } from "./alert";
import { subscribeMonitorSummary } from "./summaryStore";

/**
 * The high-memory alert the collapsed island shows now, or null. It keeps reading memory while
 * `enabled` (the plugin, memory collection and the alert switch are on) even when the page is
 * closed; an alert that cannot pop up right now is kept for the next reading.
 */
export function useMemoryAlert(enabled: boolean, canPopUp: boolean): { alert: MemoryAlert | null; dismiss: () => void } {
  const [alert, setAlert] = useState<MemoryAlert | null>(null);
  const state = useRef(createMemoryAlertState());
  const canShow = useRef(canPopUp);
  useEffect(() => {
    canShow.current = canPopUp;
    if (!canPopUp) setAlert(null);
  }, [canPopUp]);

  useEffect(() => {
    if (!enabled) {
      state.current = createMemoryAlertState();
      setAlert(null);
      return;
    }
    return subscribeMonitorSummary({ cpu: false, memory: true, network: false }, (summary) => {
      const memory = summary.memory;
      if (!memory) return;
      const now = summary.sampledAt || Date.now();
      if (takeMemoryAlert(state.current, memory.usedPercent, now, canShow.current)) {
        setAlert(memoryAlertFrom(memory));
      }
    });
  }, [enabled]);

  const dismiss = useCallback(() => setAlert(null), []);
  return { alert, dismiss };
}
