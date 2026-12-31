export type MemoryMonitorText = {
  usageTitle: string;
  processesTitle: string;
  used: string;
  totalHint: (total: string) => string;
  usedValue: (used: string, percent: number) => string;
  available: string;
  usageLabel: string;
  refresh: string;
  refreshing: string;
  interval: string;
  intervalDescription: (seconds: number) => string;
  seconds: (seconds: number) => string;
  loading: string;
  unavailable: string;
  unavailableHint: string;
  noProcesses: string;
  processesHint: string;
  openTaskManager: string;
  openTaskManagerHint: string;
  openTaskManagerFailed: string;
  readOnlyNote: string;
  /** The collapsed island's short readout's accessible name. */
  slotLabel: (percent: number) => string;
};

export const zhCN: MemoryMonitorText = {
  usageTitle: "内存占用",
  processesTitle: "占用最高的进程",
  used: "已用内存",
  totalHint: (total) => `总计 ${total}`,
  usedValue: (used, percent) => `${used} · ${percent}%`,
  available: "可用内存",
  usageLabel: "内存使用率",
  refresh: "刷新",
  refreshing: "刷新中…",
  interval: "自动刷新",
  intervalDescription: (seconds) => `每 ${seconds} 秒刷新一次；页面关闭或设置窗口隐藏时暂停`,
  seconds: (seconds) => `${seconds} 秒`,
  loading: "正在读取内存信息…",
  unavailable: "无法读取内存信息",
  unavailableHint: "系统接口暂时不可用，请稍后重试。",
  noProcesses: "没有可显示的进程",
  processesHint: "按进程名合并后的工作集占用，显示占用最高的 8 项。",
  openTaskManager: "打开任务管理器",
  openTaskManagerHint: "查看全部进程和更多详情。",
  openTaskManagerFailed: "打开任务管理器失败",
  readOnlyNote: "只读监控：不会清理或释放内存，也不会修改任何进程。需要释放内存时请使用任务管理器。",
  slotLabel: (percent) => `内存使用率 ${percent}%`,
};

export const en: MemoryMonitorText = {
  usageTitle: "Memory usage",
  processesTitle: "Top processes by memory",
  used: "Used memory",
  totalHint: (total) => `Total ${total}`,
  usedValue: (used, percent) => `${used} · ${percent}%`,
  available: "Available memory",
  usageLabel: "Memory usage",
  refresh: "Refresh",
  refreshing: "Refreshing…",
  interval: "Auto refresh",
  intervalDescription: (seconds) => `Refresh every ${seconds} seconds; paused while the page is closed or the settings window is hidden`,
  seconds: (seconds) => `${seconds} s`,
  loading: "Reading memory usage…",
  unavailable: "Could not read memory usage",
  unavailableHint: "The system interface is unavailable right now. Try again later.",
  noProcesses: "No processes to show",
  processesHint: "Working sets summed by process name, showing the top 8.",
  openTaskManager: "Open Task Manager",
  openTaskManagerHint: "See all processes and more detail.",
  openTaskManagerFailed: "Could not open Task Manager",
  readOnlyNote: "Read-only monitor: it does not clear or free memory and changes nothing in any process. Use Task Manager when you want to free memory.",
  slotLabel: (percent) => `Memory usage ${percent}%`,
};
