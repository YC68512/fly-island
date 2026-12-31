import { useCallback, useEffect, useState } from "react";
import { loadQuickActions, normalizeQuickActions, QUICK_ACTIONS_KEY, saveQuickActions, type QuickAction } from "./storage";

/** User-defined quick actions, kept in step with edits from other windows. */
export function useQuickActions() {
  const [actions, setActions] = useState<QuickAction[]>(loadQuickActions);
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === QUICK_ACTIONS_KEY || event.key === null) setActions(loadQuickActions());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  const update = useCallback((next: QuickAction[]) => {
    if (!saveQuickActions(next)) return false;
    const normalized = normalizeQuickActions(next);
    setActions(normalized);
    try {
      window.dispatchEvent(new StorageEvent("storage", {
        key: QUICK_ACTIONS_KEY, oldValue: null, newValue: JSON.stringify(normalized), storageArea: window.localStorage,
      }));
    } catch {
      // The state above already reflects the write in this window.
    }
    return true;
  }, []);
  return { actions, update };
}
