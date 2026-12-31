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
  featuresTitle: string;
  collect: string;
  show: string;
  featuresHint: string;
  featureCpu: string;
  featureMemory: string;
  featureNetwork: string;
  featureDisk: string;
  featureProcesses: string;
  alertTitle: string;
  alertToggle: string;
  alertHint: string;
  alertDisabledHint: string;
  dataTitle: string;
  noVisibleMetrics: string;
  noDisks: string;
  cpuTitle: string;
  cpuUsageLabel: string;
  networkTitle: string;
  download: string;
  upload: string;
  disksTitle: string;
  diskUsage: (free: string, total: string, percent: number) => string;
  notAvailable: string;
  metricUnavailable: string;
  cpuSlotLabel: (percent: number) => string;
  networkSlotLabel: (rate: string) => string;
  slotsTitle: string;
  slotsHint: string;
  slotMemory: string;
  slotCpu: string;
  alertText: (percent: number) => string;
  alertLabel: (used: string, total: string, percent: number) => string;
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
  loading: "正在读取系统监控信息…",
  unavailable: "无法读取系统监控信息",
  unavailableHint: "系统接口暂时不可用，请稍后重试。",
  noProcesses: "没有可显示的进程",
  processesHint: "按进程名合并后的工作集占用，显示占用最高的 8 项。",
  openTaskManager: "打开任务管理器",
  openTaskManagerHint: "查看全部进程和更多详情。",
  openTaskManagerFailed: "打开任务管理器失败",
  readOnlyNote: "只读监控：不会清理或释放内存，也不会修改任何进程。需要释放内存时请使用任务管理器。",
  slotLabel: (percent) => `内存使用率 ${percent}%`,
  featuresTitle: "监控项目",
  collect: "采集",
  show: "显示",
  featuresHint: "关闭「采集」后完全不读取该项；关闭「显示」只在设置页隐藏，仍继续采集（可供岛上显示或内存过高提示使用）。",
  featureCpu: "CPU",
  featureMemory: "内存",
  featureNetwork: "网速",
  featureDisk: "磁盘",
  featureProcesses: "进程列表",
  alertTitle: "内存过高提示",
  alertToggle: "内存过高提示",
  alertHint: "内存占用连续两次超过 90% 时在收起岛提示；回落到 85% 以下重置，30 分钟内最多提示一次。",
  alertDisabledHint: "需要先开启内存的「采集」。",
  dataTitle: "数据与刷新",
  noVisibleMetrics: "打开「采集」和「显示」后，这里会列出对应的监控项目。",
  noDisks: "没有可显示的磁盘",
  cpuTitle: "CPU 使用率",
  cpuUsageLabel: "CPU 使用率",
  networkTitle: "网络速度",
  download: "下载",
  upload: "上传",
  disksTitle: "磁盘空间",
  diskUsage: (free, total, percent) => `剩余 ${free} / 共 ${total} · 已用 ${percent}%`,
  notAvailable: "—",
  metricUnavailable: "暂不可读",
  cpuSlotLabel: (percent) => `CPU 使用率 ${percent}%`,
  networkSlotLabel: (rate) => `网速 下载 ${rate}`,
  slotsTitle: "岛上槽位",
  slotsHint: "选择收起岛两个监控位各自显示的内容。对应项目的「采集」关闭时该位暂不显示，位置仍保留；可在「外观 → 岛上的排列」拖动或隐藏。",
  slotMemory: "监控位 1",
  slotCpu: "监控位 2",
  alertText: (percent) => `内存占用过高 · ${percent}%`,
  alertLabel: (used, total, percent) => `内存占用过高：已用 ${used}，共 ${total}（${percent}%）。点击打开系统监控`,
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
  loading: "Reading system monitor data…",
  unavailable: "Could not read system monitor data",
  unavailableHint: "The system interface is unavailable right now. Try again later.",
  noProcesses: "No processes to show",
  processesHint: "Working sets summed by process name, showing the top 8.",
  openTaskManager: "Open Task Manager",
  openTaskManagerHint: "See all processes and more detail.",
  openTaskManagerFailed: "Could not open Task Manager",
  readOnlyNote: "Read-only monitor: it does not clear or free memory and changes nothing in any process. Use Task Manager when you want to free memory.",
  slotLabel: (percent) => `Memory usage ${percent}%`,
  featuresTitle: "Monitor items",
  collect: "Collect",
  show: "Show",
  featuresHint: "With Collect off, that metric is not read at all. With Show off, it is hidden on this page but still collected (for the island or the high-memory alert).",
  featureCpu: "CPU",
  featureMemory: "Memory",
  featureNetwork: "Network",
  featureDisk: "Disk",
  featureProcesses: "Process list",
  alertTitle: "High memory alert",
  alertToggle: "High memory alert",
  alertHint: "Shows on the collapsed island when memory usage stays above 90% for two readings in a row; resets below 85% and alerts at most once every 30 minutes.",
  alertDisabledHint: "Turn on memory collection first.",
  dataTitle: "Data & refresh",
  noVisibleMetrics: "Turn on Collect and Show for a monitor item to see it here.",
  noDisks: "No disks to show",
  cpuTitle: "CPU usage",
  cpuUsageLabel: "CPU usage",
  networkTitle: "Network speed",
  download: "Download",
  upload: "Upload",
  disksTitle: "Disk space",
  diskUsage: (free, total, percent) => `${free} free of ${total} · ${percent}% used`,
  notAvailable: "—",
  metricUnavailable: "Not available",
  cpuSlotLabel: (percent) => `CPU usage ${percent}%`,
  networkSlotLabel: (rate) => `Network download ${rate}`,
  slotsTitle: "Island slots",
  slotsHint: "Choose what each of the two collapsed-island monitor slots shows. A slot hides while that metric's Collect switch is off but keeps its layout place; drag or hide the slots under Appearance → Island arrangement.",
  slotMemory: "Monitor slot 1",
  slotCpu: "Monitor slot 2",
  alertText: (percent) => `High memory · ${percent}%`,
  alertLabel: (used, total, percent) => `High memory usage: ${used} used of ${total} (${percent}%). Press to open System Monitor`,
};
