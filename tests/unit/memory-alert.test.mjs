import assert from "node:assert/strict";
import test from "node:test";
import {
  createMemoryAlertState,
  MEMORY_ALERT_COOLDOWN_MS,
  takeMemoryAlert,
} from "../../src/features/memory-monitor/alert.ts";

const NOW = 1_000_000;

test("two readings at or above 90 percent are needed before an alert pops", () => {
  const state = createMemoryAlertState();
  assert.equal(takeMemoryAlert(state, 89.9, NOW), false);
  assert.equal(takeMemoryAlert(state, 90, NOW + 10_000), false);
  assert.equal(takeMemoryAlert(state, 90, NOW + 20_000), true);
  assert.equal(takeMemoryAlert(state, 90, NOW + 30_000), false, "after an alert the count restarts");
  assert.equal(takeMemoryAlert(state, 90, NOW + 40_000), false);
  assert.equal(takeMemoryAlert(state, 90, NOW + 50_000), false, "a second alert waits for the cooldown");
});

test("falling below 85 percent resets the consecutive count", () => {
  const state = createMemoryAlertState();
  assert.equal(takeMemoryAlert(state, 91, NOW), false);
  assert.equal(takeMemoryAlert(state, 84, NOW + 10_000), false);
  assert.equal(takeMemoryAlert(state, 91, NOW + 20_000), false);
  assert.equal(takeMemoryAlert(state, 91, NOW + 30_000), true);
});

test("readings between 85 and 90 keep the count but do not add to it", () => {
  const state = createMemoryAlertState();
  assert.equal(takeMemoryAlert(state, 92, NOW), false);
  assert.equal(takeMemoryAlert(state, 88, NOW + 10_000), false);
  assert.equal(takeMemoryAlert(state, 92, NOW + 20_000), true);
});

test("the cooldown ends 30 minutes after the shown alert", () => {
  const state = createMemoryAlertState();
  assert.equal(takeMemoryAlert(state, 95, NOW), false);
  assert.equal(takeMemoryAlert(state, 95, NOW + 10_000), true);
  const afterCooldown = NOW + 10_000 + MEMORY_ALERT_COOLDOWN_MS;
  assert.equal(takeMemoryAlert(state, 95, afterCooldown), false, "still needs two readings again");
  assert.equal(takeMemoryAlert(state, 95, afterCooldown + 10_000), true);
});

test("an alert that cannot show right now waits for the next allowed reading", () => {
  const state = createMemoryAlertState();
  assert.equal(takeMemoryAlert(state, 92, NOW, true), false);
  assert.equal(takeMemoryAlert(state, 92, NOW + 10_000, false), false);
  assert.equal(takeMemoryAlert(state, 92, NOW + 20_000, true), true);
});

test("invalid readings never alert", () => {
  const state = createMemoryAlertState();
  assert.equal(takeMemoryAlert(state, Number.NaN, NOW), false);
  assert.equal(takeMemoryAlert(state, Number.POSITIVE_INFINITY, NOW), false);
  assert.equal(state.aboveCount, 0);
});
