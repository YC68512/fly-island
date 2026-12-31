//! Active system monitor reads: CPU and network rates are differences between two reads, kept in
//! module state so the settings page and the collapsed island can ask for different subsets.

use std::{
    sync::{Mutex, OnceLock},
    time::{Duration, Instant},
};

use super::{
    samples::{self, CpuSample, NetworkSample},
    snapshot, DiskUsage, MemoryUsage, MonitorRequest, MonitorSummary, NetworkUsage, SummaryRequest,
    SystemSnapshot,
};
use crate::win32::{cpu_usage, disk_usage, network_usage, process_usage, system_memory};

/// Closer reads reuse the last rate instead of measuring over a few milliseconds.
const MIN_SAMPLE_GAP: Duration = Duration::from_millis(500);

struct CpuReading {
    previous: CpuSample,
    percent: Option<f64>,
    at: Instant,
}

struct NetworkReading {
    previous: NetworkSample,
    rates: Option<(f64, f64)>,
    at: Instant,
}

#[derive(Default)]
struct SampleState {
    cpu: Option<CpuReading>,
    network: Option<NetworkReading>,
}

fn state() -> &'static Mutex<SampleState> {
    static STATE: OnceLock<Mutex<SampleState>> = OnceLock::new();
    STATE.get_or_init(|| Mutex::new(SampleState::default()))
}

fn lock_state() -> std::sync::MutexGuard<'static, SampleState> {
    state().lock().unwrap_or_else(std::sync::PoisonError::into_inner)
}

fn round_percent(value: f64) -> f64 {
    ((value.clamp(0.0, 100.0)) * 10.0).round() / 10.0
}

fn read_cpu(state: &mut SampleState) -> Option<f64> {
    let current = cpu_usage::read()?;
    let sample = CpuSample { idle: current.idle, kernel: current.kernel, user: current.user };
    let now = Instant::now();
    let Some(reading) = state.cpu.as_mut() else {
        state.cpu = Some(CpuReading { previous: sample, percent: None, at: now });
        return None;
    };
    if now.saturating_duration_since(reading.at) < MIN_SAMPLE_GAP {
        return reading.percent;
    }
    let percent = samples::cpu_percent(reading.previous, sample).map(round_percent);
    *reading = CpuReading { previous: sample, percent, at: now };
    percent
}

fn read_network(state: &mut SampleState) -> Option<NetworkUsage> {
    let current = network_usage::read()?;
    let sample = NetworkSample { received: current.received, sent: current.sent };
    let now = Instant::now();
    let Some(reading) = state.network.as_mut() else {
        state.network = Some(NetworkReading { previous: sample, rates: None, at: now });
        return Some(NetworkUsage { download_bytes_per_sec: None, upload_bytes_per_sec: None });
    };
    if now.saturating_duration_since(reading.at) < MIN_SAMPLE_GAP {
        let (download, upload) = reading.rates.unwrap_or((f64::NAN, f64::NAN));
        let value = |bytes: f64| bytes.is_finite().then_some(bytes.round());
        return Some(NetworkUsage { download_bytes_per_sec: value(download), upload_bytes_per_sec: value(upload) });
    }
    let elapsed = now.saturating_duration_since(reading.at).as_secs_f64();
    let rates = samples::network_rates(reading.previous, sample, elapsed);
    *reading = NetworkReading { previous: sample, rates, at: now };
    let (download, upload) = rates.unwrap_or((f64::NAN, f64::NAN));
    let value = |bytes: f64| bytes.is_finite().then_some(bytes.round());
    Some(NetworkUsage { download_bytes_per_sec: value(download), upload_bytes_per_sec: value(upload) })
}

fn read_memory() -> Option<MemoryUsage> {
    let memory = system_memory::read()?;
    let total = memory.total_bytes;
    let available = memory.available_bytes.min(total);
    let (used, used_percent) = snapshot::used_and_percent(total, available);
    Some(MemoryUsage { total_bytes: total, available_bytes: available, used_bytes: used, used_percent })
}

fn read_disks() -> Vec<DiskUsage> {
    disk_usage::read()
        .into_iter()
        .map(|disk| DiskUsage { name: disk.name, total_bytes: disk.total_bytes, free_bytes: disk.free_bytes })
        .collect()
}

/// A full snapshot for the settings page; only the requested metrics touch Windows.
pub(super) fn read_system(request: MonitorRequest) -> SystemSnapshot {
    let mut guard = lock_state();
    let cpu_percent = request.cpu.then(|| read_cpu(&mut guard)).flatten();
    let network = if request.network { read_network(&mut guard) } else { None };
    drop(guard);
    let memory = if request.memory { read_memory() } else { None };
    let disks = request.disk.then(read_disks);
    let processes = request.processes.then(|| {
        snapshot::aggregate(
            process_usage::list()
                .into_iter()
                .map(|process| (process.name, process.working_set_bytes)),
        )
    });
    SystemSnapshot { cpu_percent, memory, network, disks, processes, sampled_at: snapshot::current_unix_millis() }
}

/// The collapsed island's light read: CPU, memory and network only, never processes or disks.
pub(super) fn read_summary(request: SummaryRequest) -> MonitorSummary {
    let (cpu_percent, network) = {
        let mut guard = lock_state();
        (
            if request.cpu { read_cpu(&mut guard) } else { None },
            if request.network { read_network(&mut guard) } else { None },
        )
    };
    let memory = if request.memory { read_memory() } else { None };
    MonitorSummary { cpu_percent, memory, network, sampled_at: snapshot::current_unix_millis() }
}
