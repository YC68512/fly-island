import "../../src/styles/tokens.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { mockIPC, mockWindows } from "@tauri-apps/api/mocks";
import { I18nProvider, LOCALE_STORAGE_KEY } from "../../src/i18n";
import { SearchWindow } from "../../src/windows/search/SearchWindow";
import { TODOS_STORAGE_KEY } from "../../src/features/todos/storage";

Object.assign(globalThis, { isTauri: true, IS_REACT_ACT_ENVIRONMENT: true });
localStorage.setItem(LOCALE_STORAGE_KEY, "zh-CN");
localStorage.setItem("fly-island-native-plugins", JSON.stringify(["memory"]));
localStorage.setItem(TODOS_STORAGE_KEY, JSON.stringify([{ id: "t1", title: "买牛奶", completed: false, createdAt: 1 }]));
localStorage.setItem("fly-island-scenarios", JSON.stringify({
  scenarioShortcut: "",
  activeId: null,
  scenarios: [{ id: "sc1", name: "工作模式", settings: { material: "liquidGlass" }, extras: {} }],
}));
localStorage.setItem("fly-island-quick-actions", JSON.stringify([
  { id: "qa1", name: "打开待办页面", kind: "open-page", target: "todo", shortcut: "" },
  { id: "qa2", name: "工作区设置", kind: "open-settings", target: "appearance", shortcut: "" },
]));

const calls: { command: string; args: unknown }[] = [];
mockWindows("search");
mockIPC((command, args) => {
  calls.push({ command, args });
  if (command === "list_start_menu_apps") {
    return [
      { id: "C:\\Fake\\Notepad.lnk", name: "Notepad" },
      { id: "C:\\Fake\\Chrome.lnk", name: "Google Chrome" },
    ];
  }
  if (command === "get_clipboard_history") {
    return {
      settings: { enabled: true, captureImages: false, maxItems: 30, shortcut: "Ctrl+Shift+V", shortcutEnabled: true },
      items: [{ id: "c1", kind: "text", hash: "h1", createdAt: 1, copiedAt: 1, preview: "hello search world", text: "hello search world" }],
    };
  }
  if (command === "get_plugins") return { registry: { developerMode: false, indexUrl: "", installed: {} }, live: {} };
  if (command === "set_search_shortcut") return (args as { shortcut: string }).shortcut;
  return null;
}, { shouldMockEvents: true });

const results = document.getElementById("results")!;
const check = (condition: unknown, label: string) => {
  if (!condition) throw new Error(label);
  results.textContent += `PASS ${label}\n`;
};
const settle = (ms = 60) => act(async () => { await new Promise((resolve) => setTimeout(resolve, ms)); });
const text = () => document.getElementById("fixture")?.textContent ?? "";
const countCall = (command: string) => calls.filter((call) => call.command === command).length;

try {
  const root = createRoot(document.getElementById("fixture")!);
  await act(async () => { root.render(<I18nProvider><SearchWindow /></I18nProvider>); });
  await settle();
  const input = document.querySelector<HTMLInputElement>(".search-window__input")!;
  check(Boolean(input), "搜索窗口有输入框");
  check(text().includes("输入关键词开始搜索"), "空输入时显示提示");
  const dragCalls = () => calls.filter((call) => call.command.includes("start_dragging")).length;
  const dragBeforeHint = dragCalls();
  await act(async () => {
    document.querySelector(".search-window__hint")!.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 0 }));
  });
  check(dragCalls() > dragBeforeHint, "提示行按下可拖动窗口");
  const dragBeforeInput = dragCalls();
  await act(async () => { input.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 0 })); });
  check(dragCalls() === dragBeforeInput, "输入框按下不触发拖动");

  const type = async (value: string) => {
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      setter.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await settle(30);
  };
  const press = async (key: string) => {
    await act(async () => { input.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })); });
    await settle(30);
  };

  await type("note");
  check(text().includes("Notepad") && text().includes("应用"), "输入应用名匹配开始菜单应用");
  const opensBefore = countCall("open_start_menu_app");
  await press("Enter");
  check(countCall("open_start_menu_app") === opensBefore + 1
    && calls.some((call) => call.command === "open_start_menu_app" && (call.args as { id?: string }).id === "C:\\Fake\\Notepad.lnk"),
  "回车启动选中的应用");
  check(countCall("hide_search_window") >= 1, "执行结果后隐藏搜索窗口");

  const hidesBefore = countCall("hide_search_window");
  await type("监控");
  check(text().includes("系统监控") && text().includes("设置"), "输入设置名匹配设置页（含已安装插件页）");
  await press("Enter");
  await settle(30);
  const focusRequest = JSON.parse(localStorage.getItem("fly-island-settings-focus") ?? "{}") as { section?: string };
  check(focusRequest.section === "plugin:memory", "回车打开对应设置页");
  check(countCall("hide_search_window") > hidesBefore, "打开设置后隐藏搜索窗口");

  const clipboardBefore = countCall("copy_clipboard_history_item");
  await type("hello");
  check(text().includes("hello search world") && text().includes("剪贴板"), "输入关键词匹配剪贴板历史");
  await press("Enter");
  check(countCall("copy_clipboard_history_item") === clipboardBefore + 1
    && calls.some((call) => call.command === "copy_clipboard_history_item" && (call.args as { id?: string }).id === "c1"),
  "回车复制选中的剪贴板记录");

  await type("牛奶");
  check(text().includes("买牛奶") && text().includes("待办"), "输入关键词匹配待办");

  const copyBefore = countCall("copy_search_text");
  await type("1+2");
  check(text().includes("3") && text().includes("计算"), "输入算式显示计算结果");
  await press("Enter");
  check(countCall("copy_search_text") === copyBefore + 1
    && calls.some((call) => call.command === "copy_search_text" && (call.args as { text?: string }).text === "3"),
  "回车复制算式结果");

  await type("工作");
  check(text().includes("工作模式") && text().includes("场景"), "输入关键词匹配场景");
  await press("Enter");
  check(JSON.parse(localStorage.getItem("fly-island-settings") ?? "{}").material === "liquidGlass", "回车应用场景设置");

  const hidesBeforeQuickAction = countCall("hide_search_window");
  await type("打开待办");
  check(text().includes("打开待办页面") && text().includes("快捷操作"), "输入关键词匹配用户快捷动作");
  await press("Enter");
  check(countCall("hide_search_window") > hidesBeforeQuickAction, "执行快捷动作后隐藏搜索窗口");

  await type("notexistkeyword");
  check(text().includes("没有找到结果"), "无匹配时显示无结果提示");

  await type("note");
  const openBeforeCompose = countCall("open_start_menu_app");
  await act(async () => { input.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true })); });
  await press("Enter");
  check(countCall("open_start_menu_app") === openBeforeCompose, "输入法组词时回车不执行结果");
  await act(async () => { input.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true })); });

  const hidesBeforeEscape = countCall("hide_search_window");
  await press("Escape");
  check(countCall("hide_search_window") > hidesBeforeEscape, "Esc 关闭搜索窗口");

  document.documentElement.dataset.testResult = "passed";
} catch (error) {
  results.textContent += `FAIL ${String(error)}\n`;
  document.documentElement.dataset.testResult = "failed";
}
