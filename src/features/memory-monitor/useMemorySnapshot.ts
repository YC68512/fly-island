import { useCallback, useEffect, useRef, useState } from "react";
import { getMemorySnapshot, type MemorySnapshot } from "./api";

/**
 * Keeps a memory snapshot fresh while the page is open and the window is visible. Nothing is
 * polled while hidden or after the page unmounts; a manual refresh can be asked for at any time.
 */
export function useMemorySnapshot(intervalMs: number) {
  const [snapshot, setSnapshot] = useState<MemorySnapshot | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const generation = useRef(0);
  const pending = useRef(false);

  const refresh = useCallback(async () => {
    if (pending.current) return;
    pending.current = true;
    const version = generation.current;
    setLoading(true);
    try {
      const next = await getMemorySnapshot();
      if (version === generation.current) {
        setSnapshot(next);
        setError("");
      }
    } catch (failure) {
      if (version === generation.current) setError(String(failure));
    } finally {
      pending.current = false;
      if (version === generation.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const version = ++generation.current;
    void refresh();
    const timer = window.setInterval(() => {
      if (!document.hidden) void refresh();
    }, intervalMs);
    const onVisibility = () => {
      if (!document.hidden) void refresh();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      generation.current = version + 1;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [intervalMs, refresh]);

  return { snapshot, error, loading, refresh };
}
