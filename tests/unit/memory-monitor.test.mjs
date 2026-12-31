import assert from "node:assert/strict";
import test from "node:test";
import { formatMemoryBytes, formatRate, memoryShare, usedPercentOf } from "../../src/features/memory-monitor/format.ts";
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

test("network rates are formatted from bytes per second and missing values stay a dash", () => {
  assert.equal(formatRate(0), "0 B/s");
  assert.equal(formatRate(512), "512 B/s");
  assert.equal(formatRate(1024), "1.0 KB/s");
  assert.equal(formatRate(1024 ** 2), "1.0 MB/s");
  assert.equal(formatRate(1.5 * 1024 ** 3), "1.5 GB/s");
  assert.equal(formatRate(null), "—");
  assert.equal(formatRate(Number.NaN), "—");
  assert.equal(formatRate(-1), "—");
});

test("disk usage percentage comes from the used share and clamps bad numbers", () => {
  assert.equal(usedPercentOf(100, 40), 60);
  assert.equal(usedPercentOf(100, 100), 0);
  assert.equal(usedPercentOf(100, 0), 100);
  assert.equal(usedPercentOf(0, 0), 0);
  assert.equal(usedPercentOf(100, 200), 0);
  assert.equal(usedPercentOf(100, -50), 100);
});

test("the refresh interval only accepts the offered choices and defaults to 5 seconds", () => {
  assert.equal(normalizeMemoryMonitorSettings(undefined).intervalMs, 5000);
  assert.equal(normalizeMemoryMonitorSettings({ intervalMs: 2000 }).intervalMs, 2000);
  assert.equal(normalizeMemoryMonitorSettings({ intervalMs: 5000 }).intervalMs, 5000);
  assert.equal(normalizeMemoryMonitorSettings({ intervalMs: 10000 }).intervalMs, 10000);
  assert.equal(normalizeMemoryMonitorSettings({ intervalMs: 1000 }).intervalMs, DEFAULT_MEMORY_MONITOR_SETTINGS.intervalMs);
  assert.equal(normalizeMemoryMonitorSettings({ intervalMs: "5000" }).intervalMs, DEFAULT_MEMORY_MONITOR_SETTINGS.intervalMs);
});

test("collection, display and alert switches default on and read saved booleans only", () => {
  const defaults = normalizeMemoryMonitorSettings(undefined);
  assert.deepEqual(defaults.collect, { cpu: true, memory: true, network: true, disk: true, processes: true });
  assert.deepEqual(defaults.show, { cpu: true, memory: true, network: true, disk: true, processes: true });
  assert.equal(defaults.alertEnabled, true);

  // Old payloads with only an interval keep every new switch on.
  const old = normalizeMemoryMonitorSettings({ intervalMs: 2000 });
  assert.deepEqual(old.collect, defaults.collect);
  assert.deepEqual(old.show, defaults.show);
  assert.equal(old.alertEnabled, true);

  const partial = normalizeMemoryMonitorSettings({
    collect: { cpu: false, memory: "no", processes: false },
    show: { disk: false },
    alertEnabled: false,
  });
  assert.deepEqual(partial.collect, { cpu: false, memory: true, network: true, disk: true, processes: false });
  assert.deepEqual(partial.show, { cpu: true, memory: true, network: true, disk: false, processes: true });
  assert.equal(partial.alertEnabled, false);
});

test("island slot contents default to memory and CPU and accept only the offered metrics", () => {
  const defaults = normalizeMemoryMonitorSettings(undefined);
  assert.deepEqual(defaults.slotMetrics, { memory: "memory", cpu: "cpu" });
  assert.deepEqual(normalizeMemoryMonitorSettings({ intervalMs: 2000 }).slotMetrics, { memory: "memory", cpu: "cpu" });
  assert.deepEqual(
    normalizeMemoryMonitorSettings({ slotMetrics: { memory: "network", cpu: "bogus" } }).slotMetrics,
    { memory: "network", cpu: "cpu" },
  );
  assert.deepEqual(
    normalizeMemoryMonitorSettings({ slotMetrics: { memory: "cpu", cpu: "memory" } }).slotMetrics,
    { memory: "cpu", cpu: "memory" },
  );
});

test("the chosen settings round-trip through storage and corrupt data falls back", (t) => {
  const values = mockStorage(t, [[MEMORY_MONITOR_KEY, "{broken"]]);
  assert.deepEqual(loadMemoryMonitorSettings(), DEFAULT_MEMORY_MONITOR_SETTINGS);
  assert.equal(saveMemoryMonitorSettings({ ...DEFAULT_MEMORY_MONITOR_SETTINGS, intervalMs: 10000 }), true);
  const saved = loadMemoryMonitorSettings();
  assert.equal(saved.intervalMs, 10000);
  assert.deepEqual(saved.collect, DEFAULT_MEMORY_MONITOR_SETTINGS.collect);
  assert.equal(saved.alertEnabled, true);
  assert.equal(values.has(MEMORY_MONITOR_KEY), true);
});
