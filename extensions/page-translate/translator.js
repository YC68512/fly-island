// 微软翻译的公开 Edge 接口：免密钥、国内可直连，和岛上「微软翻译」用的是同一个端点。
// 端点返回 Access-Control-Allow-Origin: *，所以扩展可以直接调用，不需要本地服务。
//
// 这是 content script，不能用 import/export（浏览器会当作普通脚本执行），
// 所以统一挂在 window.FlyIslandTranslate 上，按 manifest 里的顺序先后加载。
(() => {
  const ENDPOINT = "https://edge.microsoft.com/translate/translatetext";
  // 这个公开端点会拒绝非浏览器客户端，必须带 Edge 的 UA。
  const USER_AGENT =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/153.0.0.0 Safari/537.36 Edg/153.0.0.0";

  // 微软用 zh-Hans / zh-Hant 命名中文，其它语言代码和应用里一致。
  function microsoftLanguage(code) {
    if (code === "zh-CN" || code === "zh") return "zh-Hans";
    if (code === "zh-TW") return "zh-Hant";
    return code;
  }

  // 一次请求别塞太多，既避免被限流，也让失败时可以只重试一小段。
  const MAX_CHARS_PER_REQUEST = 4000;

  const HAN = /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/g;
  const LATIN_WORD = /[A-Za-z]+/g;

  /**
   * 判断该翻成什么语言：中文占比够高就翻成英文，否则翻成中文。
   * 只用中文与英文词的比例判断，和岛上翻译的方向逻辑一致。
   */
  function targetLanguageFor(text) {
    const han = (text.match(HAN) || []).length;
    const words = (text.match(LATIN_WORD) || []).length;
    // 中文一个字的信息量约等于 1.5 个英文词，达到这个比例才算中文。
    return han > 0 && han >= words * 1.5 ? "en" : "zh-CN";
  }

  function splitIntoChunks(items, limit) {
    const chunks = [];
    let current = [];
    let used = 0;
    for (const item of items) {
      const size = item.text.length;
      if (current.length && used + size > limit) {
        chunks.push(current);
        current = [];
        used = 0;
      }
      current.push(item);
      used += size;
    }
    if (current.length) chunks.push(current);
    return chunks;
  }

  async function requestChunk(texts, to) {
    const url = `${ENDPOINT}?to=${encodeURIComponent(microsoftLanguage(to))}&isEnterpriseClient=false`;
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "User-Agent": USER_AGENT },
      body: JSON.stringify(texts),
    });
    if (!response.ok) {
      if (response.status === 429) throw new Error("请求过于频繁，请稍后再试");
      throw new Error(`微软翻译返回 HTTP ${response.status}`);
    }
    const result = await response.json();
    if (!Array.isArray(result) || result.length !== texts.length) {
      throw new Error("微软翻译返回的条目数量不符");
    }
    return result.map((entry) => entry?.translations?.[0]?.text ?? "");
  }

  /**
   * 把一组文本翻成 `to`，返回与输入等长的数组。
   * 整批失败时逐条重试：长页面里常有一两段让整批超限，不该因此整页失败。
   * 翻不出来的位置给空字符串，调用方据此保留原文。
   */
  async function translateTexts(texts, to) {
    if (!texts.length) return [];
    const output = new Array(texts.length).fill("");
    const chunks = splitIntoChunks(texts.map((text, index) => ({ text, index })), MAX_CHARS_PER_REQUEST);

    for (const chunk of chunks) {
      try {
        const translated = await requestChunk(chunk.map((item) => item.text), to);
        chunk.forEach((item, at) => { output[item.index] = translated[at]; });
        continue;
      } catch {
        // 落到下面的逐条重试。
      }
      for (const item of chunk) {
        try {
          const [translated] = await requestChunk([item.text], to);
          output[item.index] = translated;
        } catch {
          // 保留空字符串，界面显示原文。
        }
      }
    }
    return output;
  }

  window.FlyIslandTranslate = { targetLanguageFor, translateTexts };
})();
