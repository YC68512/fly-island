import assert from "node:assert/strict";
import test from "node:test";
import {
  addQuickAction,
  loadQuickActions,
  MAX_QUICK_ACTIONS,
  normalizeQuickActions,
  QUICK_ACTIONS_KEY,
  removeQuickAction,
  saveQuickActions,
} from "../../src/features/quick-actions/storage.ts";

test("quick actions keep valid named local actions and drop unknown kinds or empty targets", () => {
  const actions = normalizeQuickActions([
    { id: "a", name: " Open todo ", kind: "open-page", target: " todo ", shortcut: " Alt+T " },
    { id: "a", name: "Duplicate" },
    { id: "b", name: "Bad kind", kind: "shell", target: "x" },
    { id: "c", name: "No target", kind: "open-path", target: "   " },
    { id: "d", name: "Settings", kind: "open-settings", target: "appearance", shortcut: 3 },
    { id: "e", name: "Scenario", kind: "scenario", target: "sc1" },
    null,
  ]);
  assert.deepEqual(actions, [
    { id: "a", name: "Open todo", kind: "open-page", target: "todo", shortcut: "Alt+T" },
    { id: "d", name: "Settings", kind: "open-settings", target: "appearance", shortcut: "" },
    { id: "e", name: "Scenario", kind: "scenario", target: "sc1", shortcut: "" },
  ]);
  assert.deepEqual(normalizeQuickActions("broken"), []);
});

test("adding and removing quick actions enforces limits and trims names", () => {
  let actions = addQuickAction([], "  Open notes  ", "open-path", " D:\\Notes ", "a1");
  assert.equal(actions.length, 1);
  assert.equal(actions[0].name, "Open notes");
  assert.equal(actions[0].target, "D:\\Notes");
  assert.equal(actions[0].shortcut, "");
  assert.equal(addQuickAction(actions, "   ", "open-path", "x", "a2"), actions);
  assert.equal(addQuickAction(actions, "No target", "open-path", "  ", "a3"), actions);
  for (let index = 1; index < MAX_QUICK_ACTIONS; index += 1) {
    actions = addQuickAction(actions, `Action ${index}`, "open-path", `https://example.test/${index}`, `id${index}`);
  }
  assert.equal(actions.length, MAX_QUICK_ACTIONS);
  assert.equal(addQuickAction(actions, "Overflow", "open-path", "https://example.test", "overflow"), actions);
  assert.deepEqual(removeQuickAction(actions, "a1").map((action) => action.id).includes("a1"), false);
});

test("quick actions round-trip through localStorage and corrupt data falls back", (t) => {
  const values = new Map([[QUICK_ACTIONS_KEY, "{broken"]]);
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
  assert.deepEqual(loadQuickActions(), []);
  assert.equal(saveQuickActions([{ id: "s", name: "Switch", kind: "scenario", target: "sc1", shortcut: "Alt+S" }]), true);
  assert.deepEqual(loadQuickActions(), [
    { id: "s", name: "Switch", kind: "scenario", target: "sc1", shortcut: "Alt+S" },
  ]);
});
