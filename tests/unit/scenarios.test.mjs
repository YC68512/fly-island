import assert from "node:assert/strict";
import test from "node:test";
import { normalizeSettings } from "../../src/features/appearance/settings.ts";
import {
  addScenario,
  applyScenarioExtras,
  applyScenarioToSettings,
  EMPTY_SCENARIO_DATA,
  MAX_SCENARIOS,
  nextScenario,
  normalizeScenarioData,
  removeScenario,
  SCENARIO_EXTRA_KEYS,
  SCENARIOS_KEY,
} from "../../src/features/scenarios/storage.ts";

function mockLocalStorage(t, entries = []) {
  const values = new Map(entries);
  const previous = globalThis.window;
  globalThis.window = {
    localStorage: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => { values.set(key, value); },
      removeItem: (key) => { values.delete(key); },
    },
    dispatchEvent: () => true,
  };
  t.after(() => {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  });
  return values;
}

test("scenario data keeps valid named entries, ignores extras outside the allowed keys and caps the list", () => {
  const raw = {
    scenarioShortcut: " Alt+S ",
    activeId: "missing",
    scenarios: [
      { id: "a", name: " Work ", extras: { "fly-island-memory": "{}", "fly-island-todos": "secret" } },
      { id: "a", name: "Duplicate" },
      { id: "b", name: "Night", settings: { material: "liquidGlass" } },
      { id: "", name: "Bad" },
      null,
    ],
  };
  const data = normalizeScenarioData(raw);
  assert.equal(data.scenarioShortcut, "Alt+S");
  assert.equal(data.activeId, null);
  assert.deepEqual(data.scenarios.map((scenario) => [scenario.id, scenario.name]), [["a", "Work"], ["b", "Night"]]);
  assert.deepEqual(Object.keys(data.scenarios[0].extras), ["fly-island-memory"]);
  assert.equal(normalizeScenarioData(undefined).scenarios.length, 0);
  assert.equal(normalizeScenarioData({ scenarioShortcut: 3 }).scenarioShortcut, "");
  const many = Array.from({ length: 12 }, (_, index) => ({ id: String(index), name: `S${index}` }));
  assert.equal(normalizeScenarioData({ scenarios: many }).scenarios.length, MAX_SCENARIOS);
});

test("adding a scenario snapshots the current settings and allowed preference stores", (t) => {
  const values = mockLocalStorage(t, [
    ["fly-island-memory", "{\"intervalMs\":5000}"],
    ["fly-island-music-shortcuts", "{\"playPause\":\"Alt+P\"}"],
    ["fly-island-todos", "[{\"title\":\"private\"}]"],
  ]);
  const settings = normalizeSettings({ material: "liquidGlass", autoTuck: false });
  const next = addScenario(EMPTY_SCENARIO_DATA, " Work ", settings, "s1");
  assert.equal(next.scenarios[0].name, "Work");
  assert.equal(next.scenarios[0].settings.material, "liquidGlass");
  assert.equal(next.scenarios[0].settings.autoTuck, false);
  assert.deepEqual(next.scenarios[0].extras, {
    "fly-island-memory": "{\"intervalMs\":5000}",
    "fly-island-music-shortcuts": "{\"playPause\":\"Alt+P\"}",
  });
  assert.ok(!Object.keys(next.scenarios[0].extras).includes("fly-island-todos"));
  // Name trimming, empty names and the cap do not add entries.
  assert.equal(addScenario(EMPTY_SCENARIO_DATA, "   ", settings, "s2"), EMPTY_SCENARIO_DATA);
  let full = EMPTY_SCENARIO_DATA;
  for (let index = 0; index < MAX_SCENARIOS; index += 1) full = addScenario(full, `S${index}`, settings, `id${index}`);
  assert.equal(full.scenarios.length, MAX_SCENARIOS);
  assert.equal(addScenario(full, "Overflow", settings, "overflow"), full);
  assert.equal(values.get(SCENARIOS_KEY), undefined, "addScenario does not write by itself");
});

test("applying a scenario overlays its settings and keeps fields the snapshot lacks", () => {
  const current = normalizeSettings({ material: "classic", autoTuck: true, todoEnabled: true });
  const scenario = { id: "s", name: "Night", settings: { material: "frostedGlass", autoTuck: false }, extras: {} };
  const next = applyScenarioToSettings(current, scenario);
  assert.equal(next.material, "frostedGlass");
  assert.equal(next.autoTuck, false);
  assert.equal(next.todoEnabled, true);
  assert.equal(current.material, "classic", "the input settings are not mutated");
});

test("applying extras writes only the allowed preference stores and never touches personal data", (t) => {
  const values = mockLocalStorage(t, [["fly-island-todos", "keep"], ["fly-island-memory", "old"]]);
  applyScenarioExtras({
    id: "s", name: "Work", settings: {},
    extras: {
      "fly-island-memory": "{\"intervalMs\":2000}",
      "fly-island-native-plugins": "[\"memory\"]",
      "fly-island-todos": "cleared",
      "not-allowed": "x",
    },
  });
  assert.equal(values.get("fly-island-memory"), "{\"intervalMs\":2000}");
  assert.equal(values.get("fly-island-native-plugins"), "[\"memory\"]");
  assert.equal(values.get("fly-island-todos"), "keep");
  assert.equal(values.has("not-allowed"), false);
  assert.ok(SCENARIO_EXTRA_KEYS.includes("fly-island-memory"));
});

test("removing and cycling scenarios updates the active marker", () => {
  const data = {
    scenarioShortcut: "",
    activeId: "b",
    scenarios: [
      { id: "a", name: "A", settings: {}, extras: {} },
      { id: "b", name: "B", settings: {}, extras: {} },
      { id: "c", name: "C", settings: {}, extras: {} },
    ],
  };
  assert.equal(nextScenario(data)?.id, "c");
  assert.equal(nextScenario({ ...data, activeId: "c" })?.id, "a");
  assert.equal(nextScenario({ ...data, activeId: null })?.id, "a");
  assert.equal(nextScenario(EMPTY_SCENARIO_DATA), null);
  const removed = removeScenario(data, "b");
  assert.equal(removed.activeId, null);
  assert.deepEqual(removed.scenarios.map((scenario) => scenario.id), ["a", "c"]);
});
