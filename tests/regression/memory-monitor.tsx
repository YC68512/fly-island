import "../../src/styles/tokens.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { mockIPC } from "@tauri-apps/api/mocks";
import { I18nProvider, LOCALE_STORAGE_KEY, TRANSLATIONS } from "../../src/i18n";
import { MemoryMonitorSettings } from "../../src/features/memory-monitor/MemoryMonitorSettings";
import { CollapsedMemoryButton } from "../../src/features/memory-monitor/CollapsedMemoryButton";
import { MEMORY_MONITOR_KEY } from "../../src/features/memory-monitor/storage";

Object.assign(globalThis, { isTauri: true, IS_REACT_ACT_ENVIRONMENT: true });
localStorage.setItem(LOCALE_STORAGE_KEY, "zh-CN");
localStorage.removeItem(MEMORY_MONITOR_KEY);

const GIB = 1024 ** 3;
const snapshot = {
  totalBytes: 16 * GIB,
  availableBytes: 8 * GIB,
  usedBytes: 8 * GIB,
  usedPercent: 50,
  processes: [
    { name: "chrome.exe", workingSetBytes: 2 * GIB },
    { name: "code.exe", workingSetBytes: 1.5 * GIB },
  ],
  sampledAt: Date.now(),
};
let snapshots = 0;
let taskManagers = 0;
mockIPC((command) => {
  if (command === "get_memory_snapshot") { snapshots += 1; return snapshot; }
  if (command === "open_task_manager") { taskManagers += 1; return null; }
  return null;
}, { shouldMockEvents: true });

const t = TRANSLATIONS["zh-CN"].memoryMonitor;
const results = document.getElementById("results")!;
const check = (condition: unknown, label: string) => {
  if (!condition) throw new Error(label);
  results.textContent += `PASS ${label}\n`;
};
const click = (selector: string) => act(async () => {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`Missing ${selector}`);
  element.click();
});
const settle = (ms = 60) => act(async () => { await new Promise((resolve) => setTimeout(resolve, ms)); });
const buttonNamed = (name: string) =>
  [...document.querySelectorAll<HTMLButtonElement>(".settings-link-button")].find((button) => button.textContent === name);

try {
  const root = createRoot(document.getElementById("fixture")!);
  await act(async () => {
    root.render(<I18nProvider><MemoryMonitorSettings /></I18nProvider>);
  });
  await settle();
  const text = () => document.body.textContent ?? "";
  check(document.querySelector(".memory-monitor__meter")?.getAttribute("aria-valuenow") === "50", "内存使用率进度条显示 50%");
  check(text().includes("8.0 GB · 50%") && text().includes("总计 16.0 GB") && text().includes(t.available), "已用、可用与总内存金额正确");
  check(text().includes("chrome.exe") && text().includes("2.0 GB · 12.5%") && text().includes("code.exe"), "进程排行按名称聚合显示内存和占比");
  check(snapshots >= 1, "打开页面立即读取内存快照");

  const beforeInterval = snapshots;
  const trigger = document.querySelector<HTMLButtonElement>(`button[aria-label="${t.interval}"]`)!;
  await act(async () => trigger.click());
  await click('li[data-value="10000"]');
  await settle();
  check(localStorage.getItem(MEMORY_MONITOR_KEY) === JSON.stringify({ intervalMs: 10000 }), "切换自动刷新间隔会保存");
  check(snapshots > beforeInterval, "更改刷新间隔立即重新读取");
  check(text().includes(t.intervalDescription(10)), "说明文字跟随所选间隔");

  const beforeRefresh = snapshots;
  await act(async () => buttonNamed(t.refresh)!.click());
  await settle(30);
  check(snapshots > beforeRefresh, "手动刷新重新读取");

  await act(async () => buttonNamed(t.openTaskManager)!.click());
  check(taskManagers === 1, "打开任务管理器按钮调用原生命令");

  const collapsed = document.createElement("div");
  document.body.append(collapsed);
  const collapsedRoot = createRoot(collapsed);
  let opened = 0;
  await act(async () => {
    collapsedRoot.render(<I18nProvider><CollapsedMemoryButton active onOpen={() => { opened += 1; }} /></I18nProvider>);
  });
  await settle(30);
  const readout = collapsed.querySelector<HTMLButtonElement>(".island__memory-button");
  check(readout?.textContent?.includes("50%") && readout.getAttribute("aria-label") === t.slotLabel(50),
    "收起岛显示内存使用率百分比");
  await act(async () => readout!.click());
  check(opened === 1, "点击收起岛内存读数打开内存监控");
  document.documentElement.dataset.testResult = "passed";
} catch (error) {
  results.textContent += `FAIL ${String(error)}\n`;
  document.documentElement.dataset.testResult = "failed";
}
