//! Pure difference calculations for CPU and network rates, without calling Windows.

/// One reading of the system CPU time counters.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(super) struct CpuSample {
    pub(super) idle: u64,
    pub(super) kernel: u64,
    pub(super) user: u64,
}

/// One reading of the summed network interface byte counters.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(super) struct NetworkSample {
    pub(super) received: u64,
    pub(super) sent: u64,
}

/// Processor usage between two readings, 0–100. Kernel time includes idle time on Windows.
pub(super) fn cpu_percent(previous: CpuSample, current: CpuSample) -> Option<f64> {
    let idle = current.idle.checked_sub(previous.idle)?;
    let kernel = current.kernel.checked_sub(previous.kernel)?;
    let user = current.user.checked_sub(previous.user)?;
    let total = kernel.checked_add(user)?;
    if total == 0 {
        return None;
    }
    let busy = total.saturating_sub(idle);
    Some(((busy as f64 / total as f64) * 100.0).clamp(0.0, 100.0))
}

/// Received and sent bytes per second between two readings over `elapsed_seconds`.
pub(super) fn network_rates(
    previous: NetworkSample,
    current: NetworkSample,
    elapsed_seconds: f64,
) -> Option<(f64, f64)> {
    if !elapsed_seconds.is_finite() || elapsed_seconds <= 0.0 {
        return None;
    }
    let received = current.received.saturating_sub(previous.received) as f64 / elapsed_seconds;
    let sent = current.sent.saturating_sub(previous.sent) as f64 / elapsed_seconds;
    Some((received, sent))
}

#[cfg(test)]
#[path = "samples_tests.rs"]
mod tests;
