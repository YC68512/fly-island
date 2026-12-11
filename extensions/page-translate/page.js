// 整页翻译：只替换「纯文本节点」的内容，不动 DOM 结构，所以页面的事件、样式、
// 布局都不会被破坏；切回时按记录逐条恢复原文。
//
// 这是 content script，依赖 translator.js 先加载（见 manifest 的 js 顺序）。
(() => {
  // 这些标签里的文字不翻译：代码、脚本、可编辑区。
  const SKIP_TAGS = new Set([
    "SCRIPT", "STYLE", "NOSCRIPT", "CODE", "PRE", "KBD", "SAMP", "VAR",
    "TEXTAREA", "INPUT", "SELECT", "OPTION", "IFRAME", "CANVAS", "SVG", "MATH",
  ]);

  // 我们自己的浮层靠这个属性排除在翻译范围外。
  const OWN_ATTRIBUTE = "data-fly-island-translate";

  // 本页的翻译状态；null 表示还没翻译过。
  let translatedRecords = null;
  let busy = false;

  function isVisible(element) {
    if (!element?.isConnected) return false;
    const style = getComputedStyle(element);
    if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") return false;
    const rect = element.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function shouldSkip(element) {
    if (!element || SKIP_TAGS.has(element.tagName)) return true;
    if (element.isContentEditable) return true;
    if (element.closest(`[${OWN_ATTRIBUTE}]`)) return true;
    return !isVisible(element);
  }

  /**
   * 收集值得翻译的文本节点。
   * 只取有实义文字的节点：至少 2 个字母或汉字，纯数字与符号跳过，省配额也省时间。
   */
  function collectNodes() {
    const nodes = [];
    if (!document.body) return nodes;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const text = node.nodeValue;
        if (!text || !text.trim()) return NodeFilter.FILTER_REJECT;
        const meaningful = (text.match(/[A-Za-z\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/g) || []).length;
        if (meaningful < 2) return NodeFilter.FILTER_REJECT;
        if (shouldSkip(node.parentElement)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    while (walker.nextNode()) nodes.push(walker.currentNode);
    return nodes;
  }

  /** 右上角的细条状态提示：不弹窗，只静静显示进度。 */
  let statusBar = null;
  function showStatus(message, tone = "info") {
    if (!statusBar || !statusBar.isConnected) {
      statusBar = document.createElement("div");
      statusBar.setAttribute(OWN_ATTRIBUTE, "status");
      Object.assign(statusBar.style, {
        position: "fixed", top: "12px", right: "12px", zIndex: "2147483647",
        padding: "8px 14px", borderRadius: "18px", fontSize: "13px", lineHeight: "1.4",
        fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif",
        boxShadow: "0 4px 16px rgba(0,0,0,.24)", pointerEvents: "none",
        transition: "opacity .2s ease", maxWidth: "340px",
      });
      document.documentElement.appendChild(statusBar);
    }
    statusBar.textContent = message;
    statusBar.style.background = tone === "error" ? "#d63938" : "#1f2430";
    statusBar.style.color = "#ffffff";
    statusBar.style.opacity = "1";
    return statusBar;
  }

  function fadeStatus(delay) {
    if (!statusBar) return;
    const bar = statusBar;
    setTimeout(() => { if (bar.isConnected) bar.style.opacity = "0"; }, delay);
  }

  function restoreOriginal() {
    if (!translatedRecords) return 0;
    const count = translatedRecords.length;
    for (const { node, original } of translatedRecords) {
      // 页面可能已经把这批节点换掉了，仍在文档里的才恢复。
      if (node.isConnected) node.nodeValue = original;
    }
    translatedRecords = null;
    return count;
  }

  /**
   * 快捷键的落点：第一次翻译整页，第二次切回原文。
   * 返回简短结果，后台据此点亮工具栏角标。
   */
  async function toggle() {
    if (busy) return { state: "busy", count: 0 };
    const api = window.FlyIslandTranslate;
    if (!api) return { state: "failed", count: 0 };

    // 已翻译：切回原文。
    if (translatedRecords) {
      const count = restoreOriginal();
      showStatus(`已切回原文（${count} 处）`);
      fadeStatus(1400);
      return { state: "restored", count };
    }

    busy = true;
    try {
      const nodes = collectNodes();
      if (!nodes.length) {
        showStatus("这一页没有找到可翻译的文字", "error");
        fadeStatus(2000);
        return { state: "empty", count: 0 };
      }

      // 整页只用一个目标语言：按前若干节点的文字判断方向。
      const sample = nodes.slice(0, 200).map((node) => node.nodeValue).join(" ");
      const to = api.targetLanguageFor(sample);
      const label = to === "en" ? "英文" : "中文";

      showStatus(`正在把 ${nodes.length} 处文字翻译为${label}…`);
      const translated = await api.translateTexts(nodes.map((node) => node.nodeValue), to);

      // 只替换真的拿到译文的节点；没翻出来的保留原文，不留空白。
      const records = [];
      nodes.forEach((node, index) => {
        const value = translated[index];
        if (!value || !value.trim()) return;
        const original = node.nodeValue;
        const leading = original.match(/^\s*/)[0];
        const trailing = original.match(/\s*$/)[0];
        records.push({ node, original });
        node.nodeValue = `${leading}${value.trim()}${trailing}`;
      });

      if (!records.length) {
        showStatus("翻译没有返回结果", "error");
        fadeStatus(3000);
        return { state: "failed", count: 0 };
      }

      translatedRecords = records;
      showStatus(`已翻译 ${records.length} 处为${label}，再按一次切回原文`);
      fadeStatus(2400);
      return { state: "translated", count: records.length, to };
    } finally {
      busy = false;
    }
  }

  // 后台通过广播触发；只有当前可见的标签页响应，避免后台一次翻遍所有页面。
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type !== "fly-island-toggle-translate") return;
    if (document.visibilityState !== "visible" || !document.hasFocus()) {
      // 不是用户眼前这一页：什么都不做，也不回报（否则会点亮别的标签页的角标）。
      return;
    }
    void toggle().then((result) => {
      sendResponse(result);
      // 同时告知后台，用于角标反馈（失败不影响主流程）。
      void chrome.runtime.sendMessage({ type: "fly-island-translate-result", ...result }).catch(() => {});
    });
    // 异步回复。
    return true;
  });
})();
