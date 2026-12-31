import "../../src/styles/tokens.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { mockIPC } from "@tauri-apps/api/mocks";
import { I18nProvider, LOCALE_STORAGE_KEY, TRANSLATIONS } from "../../src/i18n";
import { MemoryMonitorSettings } from "../../src/features/memory-monitor/MemoryMonitorSettings";
import { CollapsedMemoryButton } from "../../src/features/memory-monitor/CollapsedMemoryButton";
import { CollapsedCpuButton } from "../../src/features/memory-monitor/CollapsedCpuButton";
import { MemoryAlertPopup } from "../../src/features/memory-monitor/MemoryAlertPopup";
import { MEMORY_MONITOR_KEY } from "../../src/features/memory-monitor/storage";

Object.assign(globalThis, { isTauri: true, IS_REACT_ACT_ENVIRONMENT: true });
localStorage.setItem(LOCALE_STORAGE_KEY, "zh-CN");
localStorage.removeItem(MEMORY_MONITOR_KEY);

const GIB = 1024 ** 3;
const memory = { totalBytes: 16 * GIB, availableBytes: 8 * GIB, usedBytes: 8 * GIB, usedPercent: 50 };
const snapshot = {
  cpuPercent: 30,
  memory,
  network: { downloadBytesPerSec: 1048576, uploadBytesPerSec: 2048 },
  disks: [{ name: "C:", totalBytes: 100 * GIB, freeBytes: 40 * GIB }],
  processes: [
    { name: "chrome.exe", workingSetBytes: 2 * GIB },
    { name: "code.exe", workingSetBytes: 1.5 * GIB },
  ],
  sampledAt: Date.now(),
};
let currentMemory = memory;
const summary = () => ({
  cpuPercent: 30,
  memory: currentMemory,
  network: { downloadBytesPerSec: 1048576, uploadBytesPerSec: 2048 },
  sampledAt: Date.now(),
});
let snapshots = 0;
let summaries = 0;
let taskManagers = 0;
const lastRequest: { current: Record<string, boolean> | null } = { current: null };
mockIPC((command, args) => {
  if (command === "get_system_snapshot") {
    snapshots += 1;
    lastRequest.current = (args as { request: Record<string, boolean> }).request;
    return snapshot;
  }
  if (command === "get_monitor_summary") { summaries += 1; return summary(); }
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
  const fixtureText = () => document.getElementById("fixture")?.textContent ?? "";
  check(document.querySelector(".memory-monitor__meter")?.getAttribute("aria-valuenow") === "31"
    || document.querySelector(".memory-monitor__meter")?.getAttribute("aria-valuenow") === "30",
  "CPU 使用率进度条显示 30%");
  check(lastRequest.current?.cpu === true && lastRequest.current.memory && lastRequest.current.network && lastRequest.current.disk && lastRequest.current.processes,
    "默认请求全部采集项目");
  check(text().includes("8.0 GB · 50%") && text().includes("总计 16.0 GB") && text().includes(t.available), "已用、可用与总内存金额正确");
  check(text().includes("chrome.exe") && text().includes("2.0 GB · 12.5%") && text().includes("code.exe"), "进程排行按名称聚合显示内存和占比");
  check(text().includes("1.0 MB/s") && text().includes("2.0 KB/s"), "网速显示下载和上传速率");
  check(text().includes("剩余 40.0 GB / 共 100.0 GB · 已用 60%"), "磁盘显示剩余、容量和占用百分比");
  check(snapshots >= 1, "打开页面立即读取系统快照");

  const beforeInterval = snapshots;
  const trigger = document.querySelector<HTMLButtonElement>(`button[aria-label="${t.interval}"]`)!;
  await act(async () => { trigger.scrollIntoView({ block: "center" }); trigger.click(); });
  await click('li[data-value="10000"]');
  await settle();
  const savedInterval = JSON.parse(localStorage.getItem(MEMORY_MONITOR_KEY) ?? "{}");
  check(savedInterval.intervalMs === 10000 && savedInterval.collect?.cpu === true && savedInterval.show?.cpu === true,
    "切换自动刷新间隔会保存");
  check(snapshots > beforeInterval, "更改刷新间隔立即重新读取");
  check(text().includes(t.intervalDescription(10)), "说明文字跟随所选间隔");

  const beforeRefresh = snapshots;
  await act(async () => buttonNamed(t.refresh)!.click());
  await settle(30);
  check(snapshots > beforeRefresh, "手动刷新重新读取");

  const slotButton = document.querySelector<HTMLButtonElement>(`button[aria-label="${t.slotCpu}"]`)!;
  await act(async () => { slotButton.scrollIntoView({ block: "center" }); slotButton.click(); });
  await click('li[data-value="network"]');
  await settle();
  const savedSlots = JSON.parse(localStorage.getItem(MEMORY_MONITOR_KEY) ?? "{}");
  check(savedSlots.slotMetrics?.memory === "memory" && savedSlots.slotMetrics?.cpu === "network",
    "岛上槽位可选择显示内容并保存");

  await act(async () => buttonNamed(t.openTaskManager)!.click());
  check(taskManagers === 1, "打开任务管理器按钮调用原生命令");

  // Show off hides the CPU card while CPU is still collected.
  const toggles = () => [...document.querySelectorAll<HTMLInputElement>(".memory-monitor__toggle input")];
  await act(async () => toggles()[1].click());
  await settle();
  check(!fixtureText().includes("CPU 使用率") && lastRequest.current?.cpu === true, "关闭「显示」只隐藏卡片，仍继续采集");
  const savedShow = JSON.parse(localStorage.getItem(MEMORY_MONITOR_KEY) ?? "{}");
  check(savedShow.show?.cpu === false, "显示开关已保存");

  // Collect off stops requesting that metric and disables its show switch.
  const beforeCollectOff = snapshots;
  await act(async () => toggles()[0].click());
  await settle();
  check(lastRequest.current?.cpu === false && snapshots > beforeCollectOff, "关闭「采集」后不再请求该指标");
  check(toggles()[1].disabled, "采集关闭后该项目的显示开关不可用");

  // Memory collection off disables the high-memory alert switch.
  await act(async () => toggles()[2].click());
  await settle();
  const alertRow = [...document.querySelectorAll<HTMLElement>(".settings-row")].find((row) => row.textContent?.includes(t.alertToggle));
  check(alertRow?.querySelector<HTMLInputElement>('input[type="checkbox"]')?.disabled === true,
    "关闭内存采集后内存过高提示不可用");
  await act(async () => toggles()[2].click());
  await settle();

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
  check(!readout?.classList.contains("island__memory-button--high"), "内存正常时内存读数不使用警示色");
  await act(async () => readout!.click());
  check(opened === 1, "点击收起岛内存读数打开系统监控");

  // Re-mount with a high reading: warning colour while the card is hidden.
  await act(async () => collapsedRoot.unmount());
  currentMemory = { ...memory, usedPercent: 92, usedBytes: 12 * GIB, availableBytes: 4 * GIB };
  const highRoot = createRoot(collapsed);
  await act(async () => {
    highRoot.render(<I18nProvider><CollapsedMemoryButton active onOpen={() => { opened += 1; }} /></I18nProvider>);
  });
  await settle(30);
  check(collapsed.querySelector(".island__memory-button--high")?.textContent?.includes("92%"),
    "内存过高时收起岛内存读数显示警示色");
  await act(async () => highRoot.unmount());

  const cpuRoot = createRoot(collapsed);
  let cpuOpened = 0;
  await act(async () => {
    cpuRoot.render(<I18nProvider><CollapsedCpuButton active onOpen={() => { cpuOpened += 1; }} /></I18nProvider>);
  });
  await settle(30);
  const cpuButton = collapsed.querySelector<HTMLButtonElement>(".island__cpu-button");
  check(cpuButton?.textContent?.includes("30%") && cpuButton.getAttribute("aria-label") === t.cpuSlotLabel(30),
    "收起岛显示 CPU 使用率百分比");
  await act(async () => cpuButton!.click());
  check(cpuOpened === 1, "点击收起岛 CPU 读数打开系统监控");
  await act(async () => cpuRoot.unmount());
  check(summaries >= 1, "收起岛读数通过监控摘要命令读取");

  const networkRoot = createRoot(collapsed);
  await act(async () => {
    networkRoot.render(<I18nProvider><CollapsedCpuButton active metric="network" onOpen={() => { cpuOpened += 1; }} /></I18nProvider>);
  });
  await settle(30);
  const networkButton = collapsed.querySelector<HTMLButtonElement>(".island__cpu-button");
  check(networkButton?.textContent?.includes("↓1.0 MB/s") && networkButton.getAttribute("aria-label") === t.networkSlotLabel("1.0 MB/s"),
    "监控位切换为网速后显示下载速率");
  await act(async () => networkRoot.unmount());

  const alertRoot = createRoot(collapsed);
  await act(async () => {
    alertRoot.render(<I18nProvider><MemoryAlertPopup alert={{ usedPercent: 92, usedBytes: 12 * GIB, totalBytes: 16 * GIB }} onDismiss={() => undefined} /></I18nProvider>);
  });
  await settle(30);
  check(collapsed.querySelector(".memory-alert")?.textContent?.includes(t.alertText(92)), "内存过高提示卡片显示百分比");
  check(collapsed.querySelector(".memory-alert")?.getAttribute("data-tip") === t.alertLabel("12.0 GB", "16.0 GB", 92),
    "内存过高提示卡片带有详细信息");
  await act(async () => alertRoot.unmount());

  document.documentElement.dataset.testResult = "passed";
} catch (error) {
  results.textContent += `FAIL ${String(error)}\n`;
  document.documentElement.dataset.testResult = "failed";
}
