import { useEffect, useRef, useState } from "react";
import { getMemorySnapshot, type MemorySnapshot } from "./api";

/** How often the collapsed readout reads memory while it is on screen. */
export const ISLAND_MEMORY_INTERVAL_MS = 10_000;

/**
 * Keeps a memory snapshot fresh while the readout is active; this lives in the readout leaf so a
 * new reading never re-renders the island window. Stops when the readout stops being active.
 */
export function useIslandMemory(active: boolean) {
  const [snapshot, setSnapshot] = useState<MemorySnapshot | null>(null);
  const generation = useRef(0);
  useEffect(() => {
    if (!active) return;
    const version = ++generation.current;
    let cancelled = false;
    let polling = false;
    const refresh = async () => {
      if (cancelled || polling || document.hidden) return;
      polling = true;
      try {
        const next = await getMemorySnapshot();
        if (!cancelled && version === generation.current) setSnapshot(next);
      } catch {
        // Keep the last reading; the next poll retries quietly.
      } finally {
        polling = false;
      }
    };
    void refresh();
    const timer = window.setInterval(() => { void refresh(); }, ISLAND_MEMORY_INTERVAL_MS);
    const onVisibility = () => { if (!document.hidden) void refresh(); };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelled = true;
      generation.current += 1;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [active]);
  return snapshot;
}
