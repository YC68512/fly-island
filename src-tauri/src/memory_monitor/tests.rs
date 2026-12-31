//! The memory monitor's pure aggregation rules, without calling Windows.

use super::*;

fn usage(name: &str, bytes: u64) -> (String, u64) {
    (name.to_string(), bytes)
}

#[test]
fn processes_with_the_same_name_are_summed_case_insensitively() {
    let result = aggregate([
        usage("chrome.exe", 100),
        usage("code.exe", 80),
        usage("Chrome.exe", 25),
        usage("chrome.exe", 50),
    ]);
    assert_eq!(result.len(), 2);
    assert_eq!(result[0], ProcessUsage { name: "chrome.exe".into(), working_set_bytes: 175 });
    assert_eq!(result[1], ProcessUsage { name: "code.exe".into(), working_set_bytes: 80 });
}

#[test]
fn the_biggest_processes_come_first_and_ties_break_by_name() {
    let names = ["alpha.exe", "bravo.exe", "charlie.exe", "delta.exe", "echo.exe",
        "foxtrot.exe", "golf.exe", "hotel.exe", "india.exe", "juliet.exe"];
    let entries: Vec<_> = names
        .iter()
        .enumerate()
        .map(|(index, name)| usage(name, (index as u64 + 1) * 10))
        .collect();
    let result = aggregate(entries);
    assert_eq!(result.len(), TOP_PROCESSES);
    assert_eq!(result.first().map(|item| item.name.as_str()), Some("juliet.exe"));
    assert_eq!(result.last().map(|item| item.name.as_str()), Some("charlie.exe"));
    let ties = aggregate([usage("bravo.exe", 10), usage("alpha.exe", 10)]);
    assert_eq!(ties.iter().map(|item| item.name.as_str()).collect::<Vec<_>>(), ["alpha.exe", "bravo.exe"]);
}

#[test]
fn an_empty_snapshot_has_no_processes() {
    assert!(aggregate(Vec::<(String, u64)>::new()).is_empty());
}

#[test]
fn used_bytes_and_percent_derive_from_total_and_available() {
    assert_eq!(used_and_percent(1000, 600), (400, 40));
    assert_eq!(used_and_percent(1000, 0), (1000, 100));
    assert_eq!(used_and_percent(1000, 1250), (0, 0));
    assert_eq!(used_and_percent(0, 0), (0, 0));
    // Half a percent rounds to nearest, and available never pushes the percentage past 100.
    assert_eq!(used_and_percent(1000, 499), (501, 50));
}

#[test]
fn a_real_read_reports_memory_and_can_see_this_process() {
    let snapshot = read().expect("memory snapshot");
    assert!(snapshot.total_bytes > 0);
    assert!(snapshot.available_bytes <= snapshot.total_bytes);
    assert_eq!(snapshot.used_bytes, snapshot.total_bytes - snapshot.available_bytes);
    assert!(snapshot.used_percent <= 100);
    let current = std::env::current_exe()
        .ok()
        .and_then(|path| path.file_name().map(|name| name.to_string_lossy().to_ascii_lowercase()))
        .expect("current executable name");
    let processes = crate::win32::process_usage::list();
    assert!(
        processes.iter().any(|process| process.name.to_ascii_lowercase() == current && process.working_set_bytes > 0),
        "the current test process is readable"
    );
}
