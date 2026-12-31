//! CPU and network difference rules, tested without touching Windows counters.

use super::*;

fn cpu(idle: u64, kernel: u64, user: u64) -> CpuSample {
    CpuSample { idle, kernel, user }
}

fn net(received: u64, sent: u64) -> NetworkSample {
    NetworkSample { received, sent }
}

#[test]
fn cpu_usage_is_busy_time_over_total_time() {
    // Idle +40, kernel +70 (includes idle), user +30: total +100, busy +60.
    assert_eq!(cpu_percent(cpu(100, 130, 70), cpu(140, 200, 100)), Some(60.0));
    assert_eq!(cpu_percent(cpu(0, 0, 0), cpu(100, 100, 0)), Some(0.0));
    assert_eq!(cpu_percent(cpu(0, 0, 0), cpu(0, 0, 100)), Some(100.0));
}

#[test]
fn cpu_usage_rejects_unchanged_or_decreasing_counters() {
    assert_eq!(cpu_percent(cpu(10, 20, 30), cpu(10, 20, 30)), None);
    assert_eq!(cpu_percent(cpu(10, 20, 30), cpu(9, 20, 30)), None);
    assert_eq!(cpu_percent(cpu(10, 20, 30), cpu(10, 19, 30)), None);
    assert_eq!(cpu_percent(cpu(10, 20, 30), cpu(10, 20, 29)), None);
}

#[test]
fn network_rates_divide_deltas_by_elapsed_seconds() {
    assert_eq!(network_rates(net(1_000, 500), net(3_000, 1_500), 2.0), Some((1_000.0, 500.0)));
    // Counters that go backwards (an adapter reset) count as zero traffic, never negative.
    assert_eq!(network_rates(net(3_000, 1_500), net(1_000, 500), 1.0), Some((0.0, 0.0)));
    assert_eq!(network_rates(net(0, 0), net(100, 100), 0.0), None);
    assert_eq!(network_rates(net(0, 0), net(100, 100), f64::NAN), None);
    assert_eq!(network_rates(net(0, 0), net(100, 100), f64::INFINITY), None);
}
