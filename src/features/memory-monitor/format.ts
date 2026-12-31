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
