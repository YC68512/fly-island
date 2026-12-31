//! One read of memory usage: system physical memory totals plus the processes using the most.

use std::{
    collections::HashMap,
    time::{SystemTime, UNIX_EPOCH},
};

use super::{MemorySnapshot, ProcessUsage};
use crate::win32::{process_usage, system_memory};

/// How many processes the page shows; enough to recognise the heavy ones without becoming a list.
pub(super) const TOP_PROCESSES: usize = 8;

/// Used bytes and rounded percentage of the installed physical memory.
pub(super) fn used_and_percent(total: u64, available: u64) -> (u64, u32) {
    let used = total.saturating_sub(available);
    let percent = if total == 0 {
        0
    } else {
        ((used as f64 * 100.0 / total as f64).round() as u32).min(100)
    };
    (used, percent)
}

/// Sums the working sets of processes sharing a name (case-insensitively), newest name first seen
/// is kept for display, sorted biggest first and limited to the top few.
pub(super) fn aggregate(entries: impl IntoIterator<Item = (String, u64)>) -> Vec<ProcessUsage> {
    let mut grouped: HashMap<String, ProcessUsage> = HashMap::new();
    for (name, working_set_bytes) in entries {
        let key = name.to_ascii_lowercase();
        grouped
            .entry(key)
            .and_modify(|usage| usage.working_set_bytes = usage.working_set_bytes.saturating_add(working_set_bytes))
            .or_insert(ProcessUsage { name, working_set_bytes });
    }
    let mut processes: Vec<_> = grouped.into_values().collect();
    processes.sort_unstable_by(|left, right| {
        right
            .working_set_bytes
            .cmp(&left.working_set_bytes)
            .then_with(|| left.name.cmp(&right.name))
    });
    processes.truncate(TOP_PROCESSES);
    processes
}

pub(super) fn current_unix_millis() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_millis() as i64)
        .unwrap_or_default()
}

pub(super) fn read() -> Result<MemorySnapshot, String> {
    let memory = system_memory::read()
        .ok_or_else(|| "Could not read system memory usage.".to_string())?;
    let total = memory.total_bytes;
    let available = memory.available_bytes.min(total);
    let (used, used_percent) = used_and_percent(total, available);
    let processes = aggregate(
        process_usage::list()
            .into_iter()
            .map(|process| (process.name, process.working_set_bytes)),
    );
    Ok(MemorySnapshot {
        total_bytes: total,
        available_bytes: available,
        used_bytes: used,
        used_percent,
        processes,
        sampled_at: current_unix_millis(),
    })
}

#[cfg(test)]
#[path = "tests.rs"]
mod tests;
