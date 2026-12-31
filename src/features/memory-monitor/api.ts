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

/** Mirrors MemoryUsage in src-tauri/src/memory_monitor/mod.rs. */
export type MemoryUsage = {
  totalBytes: number;
  availableBytes: number;
  usedBytes: number;
  usedPercent: number;
};

/** Mirrors NetworkUsage in src-tauri/src/memory_monitor/mod.rs. Null rates wait for a second reading. */
export type NetworkUsage = {
  downloadBytesPerSec: number | null;
  uploadBytesPerSec: number | null;
};

/** Mirrors DiskUsage in src-tauri/src/memory_monitor/mod.rs. */
export type DiskUsage = {
  name: string;
  totalBytes: number;
  freeBytes: number;
};

/** Mirrors SystemSnapshot in src-tauri/src/memory_monitor/mod.rs. Null means not collected. */
export type SystemSnapshot = {
  cpuPercent: number | null;
  memory: MemoryUsage | null;
  network: NetworkUsage | null;
  disks: DiskUsage[] | null;
  processes: MemoryProcessUsage[] | null;
  sampledAt: number;
};

/** Mirrors MonitorSummary in src-tauri/src/memory_monitor/mod.rs. */
export type MonitorSummary = {
  cpuPercent: number | null;
  memory: MemoryUsage | null;
  network: NetworkUsage | null;
  sampledAt: number;
};

/** Mirrors MonitorRequest in src-tauri/src/memory_monitor/mod.rs. */
export type MonitorRequest = {
  cpu: boolean;
  memory: boolean;
  network: boolean;
  disk: boolean;
  processes: boolean;
};

/** Mirrors SummaryRequest in src-tauri/src/memory_monitor/mod.rs. */
export type SummaryRequest = {
  cpu: boolean;
  memory: boolean;
  network: boolean;
};

export function getMemorySnapshot() {
  return invoke<MemorySnapshot>("get_memory_snapshot");
}

export function getSystemSnapshot(request: MonitorRequest) {
  return invoke<SystemSnapshot>("get_system_snapshot", { request });
}

export function getMonitorSummary(request: SummaryRequest) {
  return invoke<MonitorSummary>("get_monitor_summary", { request });
}

/** Opens Windows Task Manager; the monitor itself never frees memory. */
export function openTaskManager() {
  return invoke<void>("open_task_manager");
}
