import { invoke } from "@tauri-apps/api/core";

/** Mirrors ProcessUsage in src-tauri/src/memory_monitor/mod.rs. */
export type MemoryProcessUsage = {
  name: string;
  workingSetBytes: number;
};

/** Mirrors MemorySnapshot in src-tauri/src/memory_monitor/mod.rs. */
export type MemorySnapshot = {
  totalBytes: number;
  availableBytes: number;
  usedBytes: number;
  usedPercent: number;
  processes: MemoryProcessUsage[];
  sampledAt: number;
};

export function getMemorySnapshot() {
  return invoke<MemorySnapshot>("get_memory_snapshot");
}

/** Opens Windows Task Manager; the monitor itself never frees memory. */
export function openTaskManager() {
  return invoke<void>("open_task_manager");
}
