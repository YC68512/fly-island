import assert from "node:assert/strict";
import test from "node:test";
import { rankMatches } from "../../src/features/search/ranking.ts";
import { calculate } from "../../src/features/search/calculator.ts";

const items = [
  { title: "Clipboard" },
  { title: "Clipboard & files" },
  { title: "Music" },
  { title: "System Monitor", keywords: "memory monitor 内存" },
];

test("titles are matched case-insensitively with exact, prefix and substring order", () => {
  assert.deepEqual(rankMatches("clipboard", items).map((item) => item.title), ["Clipboard", "Clipboard & files"]);
  assert.deepEqual(rankMatches("CLIP", items).map((item) => item.title), ["Clipboard", "Clipboard & files"]);
  assert.deepEqual(rankMatches("music", items).map((item) => item.title), ["Music"]);
  assert.deepEqual(rankMatches("  music  ", items).map((item) => item.title), ["Music"]);
  assert.deepEqual(rankMatches("", items), []);
});

test("keywords are matched after titles and the limit keeps the best matches", () => {
  assert.deepEqual(rankMatches("memory", items).map((item) => item.title), ["System Monitor"]);
  assert.deepEqual(rankMatches("内存", items).map((item) => item.title), ["System Monitor"]);
  assert.deepEqual(rankMatches("i", items, 1).map((item) => item.title), ["Music"]);
  assert.deepEqual(rankMatches("i", items, 0), []);
});

test("equal matches keep their source order and shorter titles win", () => {
  assert.deepEqual(rankMatches("a", [{ title: "a" }, { title: "a" }]).map((item) => item.title), ["a", "a"]);
  assert.deepEqual(rankMatches("set", [{ title: "Settings page" }, { title: "Set" }]).map((item) => item.title), ["Set", "Settings page"]);
});

test("arithmetic expressions are evaluated without eval and with precedence", () => {
  assert.equal(calculate("1 + 2 * 3")?.display, "7");
  assert.equal(calculate("(1 + 2) * 3")?.display, "9");
  assert.equal(calculate("10 / 4")?.display, "2.5");
  assert.equal(calculate("0.1 + 0.2")?.display, "0.3");
  assert.equal(calculate(" 8 ÷ 2 ")?.display, "4");
  assert.equal(calculate("2 × 3 + 4")?.display, "10");
  assert.equal(calculate("-5 + 8")?.display, "3");
  assert.equal(calculate("2 * (3 + (4 - 1))")?.display, "12");
  assert.equal(calculate("（1＋2）×3")?.display, "9");
});

test("non-calculations and invalid expressions return null", () => {
  assert.equal(calculate(""), null);
  assert.equal(calculate("chrome"), null);
  assert.equal(calculate("12"), null);
  assert.equal(calculate("1 / 0"), null);
  assert.equal(calculate("1 +"), null);
  assert.equal(calculate("(1 + 2"), null);
  assert.equal(calculate("1 + 2)"), null);
  assert.equal(calculate("2 ^ 3"), null);
  assert.equal(calculate("1e3 + 1"), null);
  assert.equal(calculate("1".repeat(90) + "+1"), null);
});
