//! Fixed-drive capacity for the system monitor. Read-only; removable and network drives are skipped.

use windows::{
    core::PCWSTR,
    Win32::Storage::FileSystem::{GetDiskFreeSpaceExW, GetDriveTypeW, GetLogicalDriveStringsW},
};

/// One fixed local disk and its capacity in bytes.
pub(crate) struct DiskSpace {
    pub(crate) name: String,
    pub(crate) total_bytes: u64,
    pub(crate) free_bytes: u64,
}

/// `GetDriveTypeW` value for a fixed local disk (DRIVE_FIXED in Windows headers).
const DRIVE_FIXED: u32 = 3;
const MAX_DRIVE_STRING: usize = 512;

fn wide(value: &str) -> Vec<u16> {
    value.encode_utf16().chain(std::iter::once(0)).collect()
}

/// Lists fixed local disks; failures on one drive skip that drive without failing the rest.
pub(crate) fn read() -> Vec<DiskSpace> {
    let mut buffer = [0u16; MAX_DRIVE_STRING];
    // SAFETY: `buffer` is a live writable slice for the length passed; Windows writes
    // NUL-terminated roots into it.
    let length = unsafe { GetLogicalDriveStringsW(Some(&mut buffer)) } as usize;
    if length == 0 {
        return Vec::new();
    }
    let mut disks = Vec::new();
    let mut start = 0usize;
    let end = length.min(buffer.len());
    let mut index = 0usize;
    while index < end {
        if buffer[index] == 0 {
            if index > start {
                let root = String::from_utf16_lossy(&buffer[start..index]);
                add_disk(&root, &mut disks);
            }
            start = index + 1;
        }
        index += 1;
    }
    disks
}

fn add_disk(root: &str, disks: &mut Vec<DiskSpace>) {
    let wide_root = wide(root);
    // SAFETY: the string is NUL-terminated and lives for the call.
    let kind = unsafe { GetDriveTypeW(PCWSTR(wide_root.as_ptr())) };
    if kind != DRIVE_FIXED {
        return;
    }
    let mut total = 0u64;
    let mut free = 0u64;
    // SAFETY: valid NUL-terminated root; `total` and `free` are writable output values.
    if unsafe {
        GetDiskFreeSpaceExW(PCWSTR(wide_root.as_ptr()), None, Some(&mut total), Some(&mut free))
    }
    .is_err()
    {
        return;
    }
    let name = root.trim_end_matches('\\').to_string();
    if name.is_empty() || total == 0 {
        return;
    }
    disks.push(DiskSpace { name, total_bytes: total, free_bytes: free.min(total) });
}
