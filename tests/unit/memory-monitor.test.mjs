import assert from "node:assert/strict";
import test from "node:test";
import { formatMemoryBytes, memoryShare } from "../../src/features/memory-monitor/format.ts";
import {
  DEFAULT_MEMORY_MONITOR_SETTINGS,
  loadMemoryMonitorSettings,
  MEMORY_MONITOR_KEY,
  normalizeMemoryMonitorSettings,
  saveMemoryMonitorSettings,
} from "../../src/features/memory-monitor/storage.ts";

function mockStorage(t, entries) {
  const values = new Map(entries);
  const previous = globalThis.window;
  globalThis.window = {
    localStorage: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => { values.set(key, value); },
    },
  };
  t.after(() => {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  });
  return values;
}

test("memory amounts read as GB, MB or KB", () => {
  const gib = 1024 ** 3;
  assert.equal(formatMemoryBytes(16 * gib), "16.0 GB");
  assert.equal(formatMemoryBytes(1.5 * gib), "1.5 GB");
  assert.equal(formatMemoryBytes(820 * 1024 ** 2), "820 MB");
  assert.equal(formatMemoryBytes(1536 * 1024), "2 MB");
  assert.equal(formatMemoryBytes(2048), "2 KB");
  assert.equal(formatMemoryBytes(0), "0 MB");
  assert.equal(formatMemoryBytes(Number.NaN), "0 MB");
});

test("process shares are percentages of the total with one decimal", () => {
  assert.equal(memoryShare(2 * 1024 ** 3, 16 * 1024 ** 3), "12.5%");
  assert.equal(memoryShare(0, 16 * 1024 ** 3), "0.0%");
  assert.equal(memoryShare(10, 0), "0%");
  assert.equal(memoryShare(-5, 100), "0.0%");
});

test("the refresh interval only accepts the offered choices and defaults to 5 seconds", () => {
  assert.equal(normalizeMemoryMonitorSettings(undefined).intervalMs, 5000);
  assert.equal(normalizeMemoryMonitorSettings({ intervalMs: 2000 }).intervalMs, 2000);
  assert.equal(normalizeMemoryMonitorSettings({ intervalMs: 5000 }).intervalMs, 5000);
  assert.equal(normalizeMemoryMonitorSettings({ intervalMs: 10000 }).intervalMs, 10000);
  assert.equal(normalizeMemoryMonitorSettings({ intervalMs: 1000 }).intervalMs, DEFAULT_MEMORY_MONITOR_SETTINGS.intervalMs);
  assert.equal(normalizeMemoryMonitorSettings({ intervalMs: "5000" }).intervalMs, DEFAULT_MEMORY_MONITOR_SETTINGS.intervalMs);
});

test("the chosen interval round-trips through storage and corrupt data falls back", (t) => {
  const values = mockStorage(t, [[MEMORY_MONITOR_KEY, "{broken"]]);
  assert.equal(loadMemoryMonitorSettings().intervalMs, 5000);
  assert.equal(saveMemoryMonitorSettings({ intervalMs: 10000 }), true);
  assert.equal(values.get(MEMORY_MONITOR_KEY), '{"intervalMs":10000}');
  assert.equal(loadMemoryMonitorSettings().intervalMs, 10000);
});
