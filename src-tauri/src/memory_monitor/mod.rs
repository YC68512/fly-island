//! Read-only system monitor behind the built-in System Monitor plugin: physical memory, CPU,
//! network rates, fixed disks and the processes with the largest working sets. Nothing here
//! frees memory or needs elevation, and nothing is sampled without a frontend request.

mod monitor;
mod samples;
mod snapshot;

use serde::{Deserialize, Serialize};

/// Mirrors MemoryProcessUsage in src/features/memory-monitor/api.ts.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProcessUsage {
    pub(super) name: String,
    pub(super) working_set_bytes: u64,
}

/// Mirrors MemorySnapshot in src/features/memory-monitor/api.ts.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MemorySnapshot {
    total_bytes: u64,
    available_bytes: u64,
    used_bytes: u64,
    used_percent: u32,
    processes: Vec<ProcessUsage>,
    sampled_at: i64,
}

/// Mirrors MemoryUsage in src/features/memory-monitor/api.ts.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MemoryUsage {
    total_bytes: u64,
    available_bytes: u64,
    used_bytes: u64,
    used_percent: u32,
}

/// Mirrors NetworkUsage in src/features/memory-monitor/api.ts. A rate is null until two readings
/// have been taken at least 500 ms apart.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NetworkUsage {
    download_bytes_per_sec: Option<f64>,
    upload_bytes_per_sec: Option<f64>,
}

/// Mirrors DiskUsage in src/features/memory-monitor/api.ts.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DiskUsage {
    name: String,
    total_bytes: u64,
    free_bytes: u64,
}

/// Mirrors SystemSnapshot in src/features/memory-monitor/api.ts; null means not collected.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemSnapshot {
    cpu_percent: Option<f64>,
    memory: Option<MemoryUsage>,
    network: Option<NetworkUsage>,
    disks: Option<Vec<DiskUsage>>,
    processes: Option<Vec<ProcessUsage>>,
    sampled_at: i64,
}

/// Mirrors MonitorSummary in src/features/memory-monitor/api.ts.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MonitorSummary {
    cpu_percent: Option<f64>,
    memory: Option<MemoryUsage>,
    network: Option<NetworkUsage>,
    sampled_at: i64,
}

/// Which metrics the settings page asks to collect. A false field does no Windows call.
#[derive(Clone, Copy, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MonitorRequest {
    pub(super) cpu: bool,
    pub(super) memory: bool,
    pub(super) network: bool,
    pub(super) disk: bool,
    pub(super) processes: bool,
}

/// The collapsed island's light read: CPU, memory and network only, never processes or disks.
#[derive(Clone, Copy, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SummaryRequest {
    pub(super) cpu: bool,
    pub(super) memory: bool,
    #[serde(default)]
    pub(super) network: bool,
}

#[tauri::command]
pub async fn get_memory_snapshot() -> Result<MemorySnapshot, String> {
    tauri::async_runtime::spawn_blocking(snapshot::read)
        .await
        .map_err(|error| format!("Failed to read memory usage: {error}"))?
}

#[tauri::command]
pub async fn get_system_snapshot(request: MonitorRequest) -> Result<SystemSnapshot, String> {
    tauri::async_runtime::spawn_blocking(move || monitor::read_system(request))
        .await
        .map_err(|error| format!("Failed to read system monitor data: {error}"))
}

#[tauri::command]
pub async fn get_monitor_summary(request: SummaryRequest) -> Result<MonitorSummary, String> {
    tauri::async_runtime::spawn_blocking(move || monitor::read_summary(request))
        .await
        .map_err(|error| format!("Failed to read monitor summary: {error}"))
}

#[tauri::command]
pub fn open_task_manager() -> Result<(), String> {
    use std::{path::PathBuf, process::Command};

    let executable = std::env::var_os("SystemRoot")
        .map(PathBuf::from)
        .map(|root| root.join("System32").join("taskmgr.exe"))
        .filter(|path| path.is_file())
        .unwrap_or_else(|| PathBuf::from("taskmgr.exe"));
    Command::new(executable)
        .spawn()
        .map(|_| ())
        .map_err(|error| format!("Could not open Task Manager: {error}"))
}

macro_rules! tauri_commands {
    ($next:ident [$($done:tt)*] $($rest:tt)*) => {
        $next!([$($done)*
            crate::memory_monitor::get_memory_snapshot,
            crate::memory_monitor::get_system_snapshot,
            crate::memory_monitor::get_monitor_summary,
            crate::memory_monitor::open_task_manager,
        ] $($rest)*)
    };
}
pub(crate) use tauri_commands;
