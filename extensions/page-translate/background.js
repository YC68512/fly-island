// 后台只做转发：把快捷键和工具栏点击变成给当前页面的一条消息。
// 翻译逻辑全在页面里，后台不碰 DOM，因此不需要持有页面引用。
//
// 注意：这里不调用 chrome.tabs.*。那需要 tabs 权限或 activeTab 已被授予，
// 而快捷键触发时 activeTab 不一定生效；改成向所有已打开的标签页广播，由页面
// 自己判断是不是当前可见的那个来响应，就不依赖额外权限。
const MESSAGE = { type: "fly-island-toggle-translate" };

/** 工具栏角标显示简短状态，比弹窗安静。 */
async function badge(tabId, text, color) {
  if (!tabId) return;
  try {
    await chrome.action.setBadgeText({ tabId, text });
    await chrome.action.setBadgeBackgroundColor({ tabId, color });
    setTimeout(() => { void chrome.action.setBadgeText({ tabId, text: "" }); }, 2000);
  } catch {
    // 标签页可能已关闭，角标失败不用处理。
  }
}

/** 只发给当前窗口的活动标签页：用户按快捷键时盯着的那一个。 */
async function sendToActive() {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (!tab?.id) return;
  if (!/^https?:/i.test(tab.url ?? "")) {
    await badge(tab.id, "✕", "#d63938");
    return;
  }
  try {
    await chrome.tabs.sendMessage(tab.id, MESSAGE);
  } catch {
    // 页面没有我们的脚本（扩展安装前打开、或刚跳转过），提示刷新一次。
    await badge(tab.id, "↻", "#6b6e78");
  }
}

chrome.commands.onCommand.addListener((command) => {
  if (command === "toggle-translate-page") void sendToActive();
});

chrome.action.onClicked.addListener(() => { void sendToActive(); });

// 页面回报结果时点亮角标。
chrome.runtime.onMessage.addListener((message, sender) => {
  if (message?.type !== "fly-island-translate-result") return;
  const tabId = sender.tab?.id;
  if (!tabId) return;
  if (message.state === "translated") void badge(tabId, String(message.count ?? ""), "#2f6fd0");
  else if (message.state === "restored") void badge(tabId, "↺", "#6b6e78");
  else if (message.state === "snoozed") void badge(tabId, "·", "#6b6e78");
  else void badge(tabId, "✕", "#d63938");
});
