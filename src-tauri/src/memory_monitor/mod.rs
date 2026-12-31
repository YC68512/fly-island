//! Read-only memory monitor behind the built-in Memory plugin: physical memory totals and the
//! processes with the largest working sets. Nothing here frees memory or needs elevation.

mod snapshot;

use serde::Serialize;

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

#[tauri::command]
pub async fn get_memory_snapshot() -> Result<MemorySnapshot, String> {
    tauri::async_runtime::spawn_blocking(snapshot::read)
        .await
        .map_err(|error| format!("Failed to read memory usage: {error}"))?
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
            crate::memory_monitor::open_task_manager,
        ] $($rest)*)
    };
}
pub(crate) use tauri_commands;
