//! Physical memory totals reported by Windows.

use std::mem::size_of;

use windows::Win32::System::SystemInformation::{GlobalMemoryStatusEx, MEMORYSTATUSEX};

/// Installed physical memory and how much of it Windows currently reports as available, in bytes.
pub(crate) struct SystemMemory {
    pub(crate) total_bytes: u64,
    pub(crate) available_bytes: u64,
}

pub(crate) fn read() -> Option<SystemMemory> {
    let mut status = MEMORYSTATUSEX {
        dwLength: size_of::<MEMORYSTATUSEX>() as u32,
        ..Default::default()
    };
    // SAFETY: GlobalMemoryStatusEx only writes into `status`, a valid MEMORYSTATUSEX whose
    // dwLength field is set to its own size as the API requires.
    unsafe { GlobalMemoryStatusEx(&mut status) }.ok()?;
    if status.ullTotalPhys == 0 {
        return None;
    }
    Some(SystemMemory {
        total_bytes: status.ullTotalPhys,
        available_bytes: status.ullAvailPhys.min(status.ullTotalPhys),
    })
}
