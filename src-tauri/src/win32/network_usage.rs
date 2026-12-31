//! Traffic counters from usable network interfaces, for upload and download rates.
//! Loopback and tunnel interfaces are skipped so the same traffic is not counted twice.

use windows::Win32::{
    NetworkManagement::{
        IpHelper::{
            FreeMibTable, GetIfTable2, MIB_IF_TABLE2, IF_TYPE_SOFTWARE_LOOPBACK, IF_TYPE_TUNNEL,
        },
        Ndis::IfOperStatusUp,
    },
    Foundation::WIN32_ERROR,
};

/// Received and sent octets summed over the interfaces currently carrying traffic.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) struct NetworkCounters {
    pub(crate) received: u64,
    pub(crate) sent: u64,
}

/// Owns one MIB table returned by `GetIfTable2` and frees it on drop.
struct MibTable(*mut MIB_IF_TABLE2);

impl Drop for MibTable {
    fn drop(&mut self) {
        // SAFETY: the pointer came from a successful GetIfTable2 call and is freed exactly once.
        unsafe { FreeMibTable(self.0 as *const core::ffi::c_void) };
    }
}

/// Sums the received and sent octets of every up, non-loopback, non-tunnel interface.
pub(crate) fn read() -> Option<NetworkCounters> {
    let mut table: *mut MIB_IF_TABLE2 = std::ptr::null_mut();
    // SAFETY: GetIfTable2 writes the allocation pointer into `table`; MibTable frees it once.
    let status = unsafe { GetIfTable2(&mut table) };
    if status != WIN32_ERROR(0) || table.is_null() {
        return None;
    }
    let table = MibTable(table);
    // SAFETY: the MIB table is live, has at least one row, and `NumEntries` rows follow the
    // header's inline first row; `MibTable` keeps the allocation alive for this borrow.
    let rows = unsafe { std::slice::from_raw_parts((*table.0).Table.as_ptr(), (*table.0).NumEntries as usize) };
    let mut received = 0u64;
    let mut sent = 0u64;
    for row in rows {
        if row.OperStatus.0 != IfOperStatusUp.0 {
            continue;
        }
        if row.Type == IF_TYPE_SOFTWARE_LOOPBACK || row.Type == IF_TYPE_TUNNEL {
            continue;
        }
        received = received.saturating_add(row.InOctets);
        sent = sent.saturating_add(row.OutOctets);
    }
    Some(NetworkCounters { received, sent })
}
