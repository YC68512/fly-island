import { useCallback, useEffect, useRef, useState } from "react";
import { getSystemSnapshot, type SystemSnapshot } from "./api";
import type { MemoryMonitorSettings } from "./storage";

function requestFor(settings: MemoryMonitorSettings) {
  const { collect } = settings;
  return {
    cpu: collect.cpu,
    memory: collect.memory,
    network: collect.network,
    disk: collect.disk,
    processes: collect.processes,
  };
}

/**
 * Keeps a system snapshot fresh while the page is open and the window is visible. Only the
 * metrics whose collection is on are requested; nothing is polled while hidden or unmounted.
 */
export function useSystemSnapshot(settings: MemoryMonitorSettings) {
  const [snapshot, setSnapshot] = useState<SystemSnapshot | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const generation = useRef(0);
  const settingsRef = useRef(settings);
  useEffect(() => {
    settingsRef.current = settings;
  });

  const refresh = useCallback(async () => {
    const version = generation.current;
    setLoading(true);
    try {
      const next = await getSystemSnapshot(requestFor(settingsRef.current));
      if (version === generation.current) {
        setSnapshot(next);
        setError("");
      }
    } catch (failure) {
      if (version === generation.current) setError(String(failure));
    } finally {
      if (version === generation.current) setLoading(false);
    }
  }, []);

  const { intervalMs, collect } = settings;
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
  }, [intervalMs, collect.cpu, collect.memory, collect.network, collect.disk, collect.processes, refresh]);

  return { snapshot, error, loading, refresh };
}
