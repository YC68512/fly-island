//! Current working set of every running process that can be queried, for the memory monitor.
//! System services and protected processes cannot be opened and are skipped; nothing is written.

use std::mem::size_of;

use windows::Win32::{
    System::{
        Diagnostics::ToolHelp::{
            CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W,
            TH32CS_SNAPPROCESS,
        },
        ProcessStatus::{GetProcessMemoryInfo, PROCESS_MEMORY_COUNTERS},
        Threading::{OpenProcess, PROCESS_QUERY_LIMITED_INFORMATION, PROCESS_VM_READ},
    },
};

use super::process::ProcessHandle;

/// One running process and its current working set, in bytes.
pub(crate) struct ProcessWorkingSet {
    pub(crate) name: String,
    pub(crate) working_set_bytes: u64,
}

fn exe_name(entry: &PROCESSENTRY32W) -> String {
    let length = entry
        .szExeFile
        .iter()
        .position(|unit| *unit == 0)
        .unwrap_or(entry.szExeFile.len());
    String::from_utf16_lossy(&entry.szExeFile[..length])
}

fn working_set_of(process_id: u32) -> Option<u64> {
    // SAFETY: OpenProcess takes no pointers; the returned handle is owned by ProcessHandle,
    // which closes it on drop. Limited query plus VM read is what GetProcessMemoryInfo needs.
    let process = unsafe {
        OpenProcess(
            PROCESS_QUERY_LIMITED_INFORMATION | PROCESS_VM_READ,
            false,
            process_id,
        )
    }
    .ok()
    .map(ProcessHandle)?;
    let mut counters = PROCESS_MEMORY_COUNTERS {
        cb: size_of::<PROCESS_MEMORY_COUNTERS>() as u32,
        ..Default::default()
    };
    // SAFETY: `process` is a live handle with query and VM-read access, `counters` is a writable
    // PROCESS_MEMORY_COUNTERS and `cb` is its size in bytes as the API expects.
    unsafe { GetProcessMemoryInfo(process.0, &mut counters, counters.cb) }.ok()?;
    Some(counters.WorkingSetSize as u64)
}

/// A snapshot of every process whose working set could be read.
pub(crate) fn list() -> Vec<ProcessWorkingSet> {
    // SAFETY: a process snapshot takes no pointers; the returned handle is owned by
    // ProcessHandle, which closes it (CloseHandle closes snapshot handles too).
    let Some(snapshot) = unsafe { CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0) }.ok() else {
        return Vec::new();
    };
    let snapshot = ProcessHandle(snapshot);
    let mut entry = PROCESSENTRY32W {
        dwSize: size_of::<PROCESSENTRY32W>() as u32,
        ..Default::default()
    };
    // SAFETY: the snapshot handle is live and `entry` is a PROCESSENTRY32W with dwSize set.
    let mut more = unsafe { Process32FirstW(snapshot.0, &mut entry) }.is_ok();
    let mut processes = Vec::new();
    while more {
        if let Some(working_set_bytes) = working_set_of(entry.th32ProcessID) {
            processes.push(ProcessWorkingSet {
                name: exe_name(&entry),
                working_set_bytes,
            });
        }
        // SAFETY: as for Process32FirstW.
        more = unsafe { Process32NextW(snapshot.0, &mut entry) }.is_ok();
    }
    processes
}
