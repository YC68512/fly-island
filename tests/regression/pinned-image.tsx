import "../../src/styles/tokens.css";
import "../../src/styles/base.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { mockIPC, mockWindows } from "@tauri-apps/api/mocks";
import { I18nProvider } from "../../src/i18n";
import { PinnedImageWindow } from "../../src/windows/pinned-image/PinnedImageWindow";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
Object.defineProperty(window, "devicePixelRatio", { value: 1, configurable: true });
localStorage.setItem("fly-island-locale", "zh-CN");
mockWindows("pinned-image-phase2");

const fixture = document.createElement("canvas");
fixture.width = 200;
fixture.height = 80;
const paint = fixture.getContext("2d")!;
paint.fillStyle = "#fff";
paint.fillRect(0, 0, 200, 80);
paint.fillStyle = "#111";
paint.font = "20px sans-serif";
paint.fillText("Hello 0", 12, 40);

let meta: { text: string | null; opacity: number; topmost: boolean; shadow: boolean; hidden: boolean } =
  { text: null, opacity: 0.8, topmost: true, shadow: false, hidden: false };
let revealed = 0, copiedText = "", replaceCount = 0, lastUpdate: Record<string, unknown> = {};
mockIPC((command, payload) => {
  const args = (payload ?? {}) as Record<string, unknown>;
  if (command === "screenshot_pin_meta") return meta;
  if (command === "screenshot_pinned_src") return "C:/test/pin.png";
  if (command === "screenshot_pin_ocr_rich") {
    return [{ text: "Hello 0", x: 10, y: 14, width: 110, height: 22, charXs: [15, 28, 41, 54, 67, 80, 96] }];
  }
  if (command === "screenshot_pin_ocr_lines") return [["Hello 0", 10, 14, 110, 22]];
  if (command === "screenshot_pin_reveal") { revealed++; return null; }
  if (command === "screenshot_copy_text") { copiedText = String(args.text); return null; }
  if (command === "screenshot_pin_update") { lastUpdate = args; return { ...meta, ...args }; }
  if (command === "screenshot_pin_replace_image") { replaceCount++; return null; }
  if (command === "screenshot_pin_copy_image") return null;
  if (command === "screenshot_pin_menu") return null;
  return null;
}, { shouldMockEvents: true });
(Reflect.get(window, "__TAURI_INTERNALS__") as { convertFileSrc: (path: string) => string }).convertFileSrc =
  () => fixture.toDataURL();
HTMLElement.prototype.setPointerCapture = () => {};

const messages: string[] = [];
const check = (ok: unknown, label: string) => messages.push((ok ? "PASS " : "FAIL ") + label);
const settle = async () => {
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 80)); });
  await act(async () => { await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))); });
};
const press = async (key: string, init: KeyboardEventInit = {}) => {
  await act(async () => { window.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, ...init })); await settle(); });
};

const root = createRoot(document.getElementById("root")!);
await act(async () => root.render(<I18nProvider><PinnedImageWindow /></I18nProvider>));
await settle();
const chars = [...document.querySelectorAll<HTMLElement>(".pin-text-char")];
check(chars.length === 7 && chars[0].textContent === "H" && chars[6].textContent === "0", "pinned image renders per-character OCR spans");
const zero = chars.find((node) => node.textContent === "0");
check(Boolean(zero?.classList.contains("pin-text-char--confusable")), "confusable characters get a dotted marker");
if (zero) {
  await act(async () => {
    zero.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 20, clientY: 20 }));
  });
  const option = document.querySelector<HTMLButtonElement>(".pin-char-menu button");
  check(Boolean(option), "right-clicking a confusable character opens replacement choices");
  const replacement = option?.textContent ?? "";
  await act(async () => { option?.click(); });
  const updated = [...document.querySelectorAll<HTMLElement>(".pin-text-char")].map((node) => node.textContent ?? "").join("");
  check(replacement !== "" && replacement !== "0" && updated.includes(replacement) && !updated.includes("0"),
    "choosing a look-alike replaces the character in place");
}
await press("c", { shiftKey: true });
check(copiedText.includes("Hello O"), "copy text uses the proofread characters");

await press("]");
check(String(lastUpdate.opacity) === "0.9" && (document.querySelector<HTMLElement>(".pin-root")?.style.opacity ?? "") === "0.9",
  "closing bracket raises pin opacity and persists it");

await press("h");
const highlight = document.querySelector<HTMLCanvasElement>(".pin-highlight-layer");
check(Boolean(highlight?.classList.contains("pin-highlight-layer--active")), "H enables the highlight pen on the pin");
if (highlight) {
  await act(async () => {
    highlight.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 0, pointerId: 1, clientX: 30, clientY: 30 }));
    highlight.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, button: 0, pointerId: 1, clientX: 90, clientY: 40 }));
    highlight.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, button: 0, pointerId: 1, clientX: 90, clientY: 40 }));
    await settle();
  });
}
check(replaceCount > 0, "finishing a highlight stroke composites it into the pin PNG");

await act(async () => root.unmount());
meta = { ...meta, text: "剪贴板里的原文" };
const cardRoot = createRoot(document.getElementById("root")!);
await act(async () => cardRoot.render(<I18nProvider><PinnedImageWindow /></I18nProvider>));
await settle();
check(document.querySelector(".pin-text-card")?.textContent === "剪贴板里的原文" && revealed >= 2,
  "text cards render their saved text without an image file");
await press("c", { ctrlKey: true });
check(copiedText === "剪贴板里的原文", "Ctrl+C on a text card copies its original text");

document.getElementById("results")!.textContent = messages.join("\n");
document.documentElement.dataset.testResult = messages.some((line) => line.startsWith("FAIL")) ? "failed" : "passed";
