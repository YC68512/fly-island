// 设置页：显示当前快捷键，并提供跳转到浏览器改键页面的入口。
// 浏览器不允许扩展写快捷键（chrome.commands 只有 getAll，没有 set），
// 所以这里只做「显示 + 引导」，真正的改动在浏览器原生的快捷键页面完成。
const COMMAND_ID = "toggle-translate-page";

function showShortcut(shortcut) {
  const element = document.getElementById("current");
  if (!shortcut) {
    element.textContent = "未设置";
    element.classList.add("unset");
    return;
  }
  element.textContent = shortcut;
  element.classList.remove("unset");
}

async function readShortcut() {
  try {
    const commands = await chrome.commands.getAll();
    const command = commands.find((item) => item.name === COMMAND_ID);
    showShortcut(command?.shortcut ?? "");
  } catch {
    document.getElementById("current").textContent = "读取失败";
  }
}

// Edge 用 edge://extensions/shortcuts，Chrome 用 chrome://extensions/shortcuts。
// 浏览器禁止扩展直接打开 chrome:// 链接，所以改用说明 + 复制地址的方式。
function shortcutPageUrl() {
  const isEdge = navigator.userAgent.includes("Edg/");
  return `${isEdge ? "edge" : "chrome"}://extensions/shortcuts`;
}

document.getElementById("open-shortcuts").addEventListener("click", async () => {
  const url = shortcutPageUrl();
  // 尝试直接打开；多数浏览器会拦截 chrome:// 页面的程序化打开，失败就退回复制地址。
  try {
    await chrome.tabs.create({ url });
  } catch {
    // 忽略，走下面的复制路径。
  }
  try {
    await navigator.clipboard.writeText(url);
    const button = document.getElementById("open-shortcuts");
    const original = button.textContent;
    button.textContent = `已复制地址，粘贴到地址栏`;
    setTimeout(() => { button.textContent = original; }, 2600);
  } catch {
    // 剪贴板不可用时保持原样，用户手打也很快。
  }
});

document.getElementById("refresh").addEventListener("click", () => { void readShortcut(); });

// 从浏览器设置页切回来时自动刷新，省得手动点。
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") void readShortcut();
});
window.addEventListener("focus", () => { void readShortcut(); });

void readShortcut();
