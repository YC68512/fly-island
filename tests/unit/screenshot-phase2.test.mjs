import assert from "node:assert/strict";
import test from "node:test";
import { confusablesFor, hasConfusables } from "../../src/features/screenshot/confusables.ts";
import { buildTable } from "../../src/features/screenshot/ocrTable.ts";
import { barcodeMarks } from "../../src/features/screenshot/barcodeMarks.ts";
import { DEFAULT_SCREENSHOT_SETTINGS, normalizeScreenshotSettings } from "../../src/features/screenshot/storage.ts";
import { normalizeQuickActions } from "../../src/features/quick-actions/storage.ts";

test("confusable characters expose look-alike replacements", () => {
  assert.deepEqual(confusablesFor("I").sort(), ["1", "l", "|"].sort());
  assert.ok(confusablesFor("0").includes("O") && confusablesFor("O").includes("0"));
  assert.ok(confusablesFor(",").includes("，"));
  assert.deepEqual(confusablesFor("中"), []);
  assert.equal(hasConfusables("1"), true);
  assert.equal(hasConfusables("Z"), true);
});

test("table reconstruction yields TSV and escaped HTML that preserves leading zeros", () => {
  const lines = [
    { text: "编号", x: 10, y: 10, width: 40, height: 16 },
    { text: "名称", x: 110, y: 10, width: 40, height: 16 },
    { text: "00123", x: 10, y: 40, width: 60, height: 16 },
    { text: "A<B", x: 110, y: 40, width: 50, height: 16 },
    { text: "00456", x: 10, y: 70, width: 60, height: 16 },
    { text: "合计", x: 110, y: 70, width: 50, height: 16 },
  ];
  const table = buildTable(lines);
  assert.ok(table);
  assert.deepEqual(table.rows[1], ["00123", "A<B"]);
  assert.equal(table.tsv.split("\n")[1], "00123\tA<B");
  assert.ok(table.html.includes("mso-number-format:'\\@'"));
  assert.ok(table.html.includes("A&lt;B"));
  assert.ok(table.html.includes("<td"));
  // Single column or too few lines is not treated as a table.
  assert.equal(buildTable(lines.filter((line) => line.x === 10)), null);
  assert.equal(buildTable(lines.slice(0, 3)), null);
});

test("barcode hit centers map from crop pixels into overlay coordinates and validate scale", () => {
  const hits = [{ text: "https://example.com", format: "QR Code", centerX: 200, centerY: 100, width: 80, height: 80 }];
  const marks = barcodeMarks(hits, 2, 4, { x: 50, y: 30, width: 400, height: 300 });
  assert.equal(marks.length, 1);
  assert.deepEqual({ x: marks[0].x, y: marks[0].y, text: marks[0].text }, { x: 150, y: 55, text: "https://example.com" });
  assert.deepEqual(barcodeMarks(hits, 0, 1, { x: 0, y: 0, width: 1, height: 1 }), []);
});

test("phase-2 screenshot settings and quick actions normalize safely", () => {
  assert.equal(DEFAULT_SCREENSHOT_SETTINGS.hidePinsOnCapture, true);
  assert.equal(DEFAULT_SCREENSHOT_SETTINGS.screenshotCopyToShelf, false);
  const custom = normalizeScreenshotSettings({ hidePinsOnCapture: false, screenshotCopyToShelf: true, captureDelaySeconds: 5 });
  assert.equal(custom.hidePinsOnCapture, false);
  assert.equal(custom.screenshotCopyToShelf, true);
  assert.equal(normalizeScreenshotSettings({ hidePinsOnCapture: "no" }).hidePinsOnCapture, true);
  const actions = normalizeQuickActions([
    { id: "a", name: "截图", kind: "screenshot", target: "capture", shortcut: "Alt+F1" },
    { id: "b", name: "钉图", kind: "screenshot", target: "clipboard-pin", shortcut: "" },
    { id: "c", name: "未知", kind: "other", target: "x", shortcut: "" },
  ]);
  assert.equal(actions.length, 2);
  assert.equal(actions[0].kind, "screenshot");
  assert.equal(actions[1].target, "clipboard-pin");
});
