export const DEFAULT_STATE = {
  version: 4,
  engines: [
    { id: "bing", name: "Bing", mark: "B", template: "https://www.bing.com/search?q={query}" },
    { id: "google", name: "Google", mark: "G", template: "https://www.google.com/search?q={query}" },
    { id: "metaso", name: "秘塔搜索", mark: "秘", template: "https://metaso.cn/?q={query}" },
    { id: "yandex", name: "Yandex", mark: "Y", template: "https://yandex.com/search/?text={query}" },
    { id: "douyin", name: "抖音搜索", mark: "抖", template: "https://www.douyin.com/search/{query}" },
    { id: "wikipedia", name: "维基百科", mark: "W", template: "https://zh.wikipedia.org/w/index.php?search={query}" },
    { id: "taobao", name: "淘宝搜索", mark: "淘", template: "https://s.taobao.com/search?q={query}" }
  ],
  memos: [],
  categories: [
    { id: "daily", name: "日常常用", symbol: "⌂", color: "#1c6950", links: [
      { id: "mail", name: "QQ 邮箱", url: "https://mail.qq.com" },
      { id: "map", name: "高德地图", url: "https://www.amap.com" },
      { id: "cloud", name: "百度网盘", url: "https://pan.baidu.com" },
      { id: "docs", name: "腾讯文档", url: "https://docs.qq.com" }
    ]},
    { id: "ai", name: "AI 助手", symbol: "✦", color: "#7a5ba7", links: [
      { id: "chatgpt", name: "ChatGPT", url: "https://chatgpt.com" },
      { id: "deepseek", name: "DeepSeek", url: "https://chat.deepseek.com" },
      { id: "kimi", name: "Kimi", url: "https://kimi.moonshot.cn" },
      { id: "doubao", name: "豆包", url: "https://www.doubao.com" }
    ]},
    { id: "reading", name: "阅读与灵感", symbol: "◫", color: "#c25d36", links: [
      { id: "bilibili", name: "哔哩哔哩", url: "https://www.bilibili.com" },
      { id: "zhihu", name: "知乎", url: "https://www.zhihu.com" },
      { id: "douban", name: "豆瓣", url: "https://www.douban.com" },
      { id: "weread", name: "微信读书", url: "https://weread.qq.com" }
    ]}
  ]
};

export const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
});

export async function hash(value) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function authorized(request, env) {
  const supplied = request.headers.get("X-Admin-Password") || "";
  if (!supplied) return false;
  const stored = await env.NAV_DATA.get("password-hash");
  return (await hash(supplied)) === (stored || await hash("admin888"));
}

export function getStore(env) {
  if (!env.NAV_DATA) throw new Error("NAV_DATA KV binding is missing");
  return env.NAV_DATA;
}
