/** Formats a byte count as GB (one decimal) or MB (rounded); small values stay readable. */
export function formatMemoryBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 MB";
  const gib = bytes / 1024 ** 3;
  if (gib >= 1) return `${gib.toFixed(1)} GB`;
  const mib = bytes / 1024 ** 2;
  if (mib >= 1) return `${Math.round(mib)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** Share of a total as a percentage with one decimal; zero when the total is unknown. */
export function memoryShare(bytes: number, total: number): string {
  if (!Number.isFinite(bytes) || !Number.isFinite(total) || total <= 0) return "0%";
  const value = Math.min(100, Math.max(0, (bytes / total) * 100));
  return `${value.toFixed(1)}%`;
}

/** A whole percentage for meters; 0 when the total is unknown. */
export function usedPercentOf(total: number, free: number): number {
  if (!Number.isFinite(total) || !Number.isFinite(free) || total <= 0) return 0;
  const used = Math.min(100, Math.max(0, ((total - free) / total) * 100));
  return Math.round(used);
}

/** A per-second byte rate as B/s, KB/s, MB/s or GB/s; a missing reading is a dash. */
export function formatRate(bytesPerSecond: number | null): string {
  if (bytesPerSecond === null || !Number.isFinite(bytesPerSecond) || bytesPerSecond < 0) return "—";
  if (bytesPerSecond < 1024) return `${Math.round(bytesPerSecond)} B/s`;
  const kib = bytesPerSecond / 1024;
  if (kib < 1024) return `${kib.toFixed(1)} KB/s`;
  const mib = kib / 1024;
  if (mib < 1024) return `${mib.toFixed(1)} MB/s`;
  return `${(mib / 1024).toFixed(1)} GB/s`;
}
