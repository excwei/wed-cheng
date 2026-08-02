const DEFAULT_STATE = {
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

const $ = (selector, root = document) => root.querySelector(selector);
const clone = value => JSON.parse(JSON.stringify(value));
const uid = prefix => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
let state = clone(DEFAULT_STATE);
let activeEngineId = localStorage.getItem("chengwei_engine") || "bing";
let adminPassword = "";
let cloudAvailable = false;
let editorAction = null;
let toastTimer;
let guestMemos = [];
try {
  const savedGuestMemos = JSON.parse(localStorage.getItem("chengwei_guest_memos") || "[]");
  if (Array.isArray(savedGuestMemos)) guestMemos = savedGuestMemos;
} catch (_) {}

function toast(message) {
  const el = $("#toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2400);
}

function validState(value) {
  return value && Array.isArray(value.categories) && Array.isArray(value.engines);
}

function migrateState(value) {
  if ((Number(value.version) || 1) < 2) {
    const additions = DEFAULT_STATE.engines.filter(engine => ["wikipedia", "taobao"].includes(engine.id));
    additions.forEach(engine => {
      if (!value.engines.some(item => item.id === engine.id)) value.engines.push(clone(engine));
    });
    value.version = 2;
  }
  if ((Number(value.version) || 1) < 3) {
    if (!Array.isArray(value.memos)) value.memos = [];
    value.version = 3;
  }
  if (!Array.isArray(value.memos)) value.memos = [];
  if ((Number(value.version) || 1) < 4) {
    value.memos = value.memos.map(memo => ({ ...memo, locked: true }));
    value.version = 4;
  }
  value.memos.forEach(memo => { memo.locked = true; });
  return value;
}

async function loadState() {
  const cached = localStorage.getItem("chengwei_nav_state");
  if (cached) {
    try { const parsed = JSON.parse(cached); if (validState(parsed)) state = migrateState(parsed); } catch (_) {}
  }
  renderAll();
  try {
    const response = await fetch("/api/state", { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error("cloud unavailable");
    const remote = await response.json();
    if (validState(remote)) state = migrateState(remote);
    cloudAvailable = true;
    localStorage.setItem("chengwei_nav_state", JSON.stringify(state));
    setSyncStatus("已连接云端");
    renderAll();
  } catch (_) {
    cloudAvailable = false;
    setSyncStatus("");
  }
}

async function persist() {
  localStorage.setItem("chengwei_nav_state", JSON.stringify(state));
  renderAll();
  if (!adminPassword) return;
  setSyncStatus("正在保存…");
  try {
    const response = await fetch("/api/state", {
      method: "PUT",
      headers: { "Content-Type": "application/json", "X-Admin-Password": adminPassword },
      body: JSON.stringify(state)
    });
    if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || "保存失败");
    cloudAvailable = true;
    setSyncStatus("已保存云端");
    toast("更改已同步到云端");
  } catch (error) {
    cloudAvailable = false;
    setSyncStatus("已保存本机");
    toast(error.message === "密码错误" ? "密码已失效，请重新登录" : "云端暂不可用，已保存在本机");
  }
}

function setSyncStatus(text) { $("#sync-status").textContent = text; }

function renderAll() {
  if (!state.engines.length) state.engines = clone(DEFAULT_STATE.engines);
  if (!state.engines.some(engine => engine.id === activeEngineId)) activeEngineId = state.engines[0].id;
  renderEngines();
  renderMemos();
  renderCategories();
  renderEngineSettings();
}

function renderEngines() {
  const engine = state.engines.find(item => item.id === activeEngineId) || state.engines[0];
  $("#engine-name").textContent = engine.name;
  $("#engine-mark").innerHTML = `<img src="${engineIcon(engine)}" alt="">`;
  $("#search-input").placeholder = `用 ${engine.name} 搜索`;
  $("#engine-menu").innerHTML = state.engines.map(item => `
    <button type="button" data-engine="${escapeHtml(item.id)}">
      <span class="engine-mark"><img src="${engineIcon(item)}" alt=""></span><span>${escapeHtml(item.name)}</span>
    </button>`).join("");
}

function engineIcon(engine) {
  try {
    const url = engine.template.replace("{query}", "");
    const hostname = new URL(url).hostname;
    return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(hostname)}&sz=64`;
  } catch (_) {
    return "";
  }
}

function favicon(url) {
  try { return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(new URL(url).hostname)}&sz=64`; }
  catch (_) { return ""; }
}

function renderMemos() {
  const entries = [
    ...(state.memos || []).map(memo => ({ memo, scope: "cloud" })),
    ...guestMemos.map(memo => ({ memo, scope: "guest" }))
  ];
  const isAdmin = document.body.classList.contains("is-admin");
  $("#memo-count").textContent = `${entries.length} / 50`;
  $("#add-memo").disabled = entries.length >= 50;
  $("#memo-list").innerHTML = entries.length ? entries.map(({ memo, scope }) => {
    const locked = scope === "cloud";
    const canManage = isAdmin || !locked;
    return `<article class="memo-item">
      <button class="memo-open" type="button" data-memo-view="${memo.id}" data-memo-scope="${scope}">
        <span class="memo-name">${escapeHtml(memo.title)}</span>
        ${locked ? `<span class="memo-lock" aria-label="登录备忘" title="登录后创建">🔒</span>` : ""}
      </button>
      ${canManage ? `<div class="memo-actions">
        <button class="mini-button" type="button" data-memo-edit="${memo.id}" data-memo-scope="${scope}" title="编辑备忘">✎</button>
        <button class="mini-button" type="button" data-memo-delete="${memo.id}" data-memo-scope="${scope}" title="删除备忘">×</button>
      </div>` : ""}
    </article>`;
  }).join("") : `<div class="memo-empty">暂无备忘，点击右上角“＋”即可添加。</div>`;
}

function renderCategories() {
  const grid = $("#category-grid");
  if (!state.categories.length) {
    grid.innerHTML = `<div class="category-card empty">还没有分类。进入编辑模式后，新建第一个分类吧。</div>`;
    return;
  }
  grid.innerHTML = state.categories.map((category, categoryIndex) => `
    <article class="category-card" style="--accent:${escapeHtml(category.color || "#1c6950")}">
      <div class="category-top">
        <h3 class="category-title"><span class="category-symbol">${escapeHtml(category.symbol || "•")}</span>${escapeHtml(category.name)}</h3>
        <div class="category-actions admin-only">
          <button class="mini-button" type="button" data-category-up="${category.id}" title="向前移动" ${categoryIndex === 0 ? "disabled" : ""}>←</button>
          <button class="mini-button" type="button" data-category-edit="${category.id}" title="编辑分类">✎</button>
          <button class="mini-button" type="button" data-category-delete="${category.id}" title="删除分类">×</button>
        </div>
      </div>
      <div class="links">
        ${category.links.length ? category.links.map(link => `
          <div class="link-row">
            <a class="link-main" href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer">
              <img class="link-favicon" src="${favicon(link.url)}" alt="" loading="lazy">
              <span class="link-name">${escapeHtml(link.name)}</span>
            </a>
            <span class="link-actions admin-only">
              <button class="mini-button" type="button" data-link-edit="${link.id}" data-category="${category.id}" title="编辑网址">✎</button>
              <button class="mini-button" type="button" data-link-delete="${link.id}" data-category="${category.id}" title="删除网址">×</button>
            </span>
          </div>`).join("") : `<div class="empty">这个分类还是空的</div>`}
      </div>
      <button class="add-link admin-only" type="button" data-link-add="${category.id}">＋ 添加网址</button>
    </article>`).join("");
}

function renderEngineSettings() {
  $("#engine-settings").innerHTML = state.engines.map((engine, index) => `
    <div class="setting-row"><span class="engine-mark"><img src="${engineIcon(engine)}" alt=""></span><strong>${escapeHtml(engine.name)}</strong>
      <button class="mini-button" type="button" data-engine-up="${engine.id}" ${index === 0 ? "disabled" : ""} title="向前移动">↑</button>
      <button class="mini-button" type="button" data-engine-edit="${engine.id}" title="编辑">✎</button>
      <button class="mini-button" type="button" data-engine-delete="${engine.id}" title="删除">×</button>
    </div>`).join("");
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>'"]/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[char]));
}

function renderMarkdown(source = "") {
  const codeBlocks = [];
  let text = String(source).replace(/```([^\n]*)\n([\s\S]*?)```/g, (_, language, code) => {
    const index = codeBlocks.push(`<pre><code class="language-${escapeHtml(language.trim())}">${escapeHtml(code.replace(/\n$/, ""))}</code></pre>`) - 1;
    return `\n%%CODEBLOCK${index}%%\n`;
  });
  text = escapeHtml(text)
    .replace(/`([^`\n]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/__([^_]+)__/g, "<strong>$1</strong>")
    .replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, "<em>$1</em>")
    .replace(/~~([^~\n]+)~~/g, "<del>$1</del>")
    .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_, alt, url) => {
      const decodedUrl = url.replace(/&amp;/g, "&");
      return /^https?:/i.test(decodedUrl) ? `<img src="${escapeHtml(decodedUrl)}" alt="${alt}" loading="lazy">` : "";
    })
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) => {
      const decodedUrl = url.replace(/&amp;/g, "&");
      return /^(https?:|mailto:)/i.test(decodedUrl) ? `<a href="${escapeHtml(decodedUrl)}" target="_blank" rel="noopener noreferrer">${label}</a>` : label;
    });

  const output = [];
  let list = "";
  const closeList = () => { if (list) { output.push(`</${list}>`); list = ""; } };
  text.split("\n").forEach(line => {
    const codeMatch = line.match(/^%%CODEBLOCK(\d+)%%$/);
    if (codeMatch) { closeList(); output.push(codeBlocks[Number(codeMatch[1])]); return; }
    const heading = line.match(/^(#{1,6})\s+(.+)$/);
    if (heading) { closeList(); const level = heading[1].length; output.push(`<h${level}>${heading[2]}</h${level}>`); return; }
    if (/^\s*---+\s*$/.test(line)) { closeList(); output.push("<hr>"); return; }
    const unordered = line.match(/^\s*[-+*]\s+(.+)$/);
    if (unordered) { if (list !== "ul") { closeList(); list = "ul"; output.push("<ul>"); } output.push(`<li>${unordered[1]}</li>`); return; }
    const ordered = line.match(/^\s*\d+\.\s+(.+)$/);
    if (ordered) { if (list !== "ol") { closeList(); list = "ol"; output.push("<ol>"); } output.push(`<li>${ordered[1]}</li>`); return; }
    const quote = line.match(/^&gt;\s?(.*)$/);
    if (quote) { closeList(); output.push(`<blockquote>${quote[1]}</blockquote>`); return; }
    closeList();
    if (line.trim()) output.push(`<p>${line}</p>`);
  });
  closeList();
  return output.join("");
}

function getMemo(scope, id) {
  return (scope === "cloud" ? state.memos : guestMemos).find(item => item.id === id);
}

function openMemoViewer(memo) {
  $("#memo-view-title").textContent = memo.title;
  $("#memo-view-content").innerHTML = renderMarkdown(memo.content);
  $("#memo-view-dialog").showModal();
}

function openEditor({ title, kicker = "EDIT", fields, onSave }) {
  $("#dialog-title").textContent = title;
  $("#dialog-kicker").textContent = kicker;
  $("#editor-fields").innerHTML = fields.map(field => {
    const attributes = `name="${escapeHtml(field.name)}" ${field.required === false ? "" : "required"} ${field.maxlength ? `maxlength="${field.maxlength}"` : ""} ${field.placeholder ? `placeholder="${escapeHtml(field.placeholder)}"` : ""}`;
    const control = field.type === "textarea"
      ? `<textarea ${attributes}>${escapeHtml(field.value || "")}</textarea>`
      : `<input ${attributes} type="${field.type || "text"}" value="${escapeHtml(field.value || "")}">`;
    return `<label class="field"><span>${escapeHtml(field.label)}</span>${control}</label>`;
  }).join("");
  editorAction = onSave;
  $("#editor-dialog").showModal();
  setTimeout(() => $("#editor-fields input, #editor-fields textarea")?.focus(), 30);
}

function utf8Size(value) {
  return new TextEncoder().encode(value).length;
}

function saveGuestMemos() {
  localStorage.setItem("chengwei_guest_memos", JSON.stringify(guestMemos));
  renderAll();
  toast("备忘已保存在本机");
}

function openMemoEditor(memo, scope = document.body.classList.contains("is-admin") ? "cloud" : "guest") {
  if (!memo && state.memos.length + guestMemos.length >= 50) return toast("最多只能保存 50 条备忘");
  openEditor({
    title: memo ? "编辑备忘" : "新建备忘", kicker: "MEMO",
    fields: [
      { name: "title", label: "名称", value: memo?.title, maxlength: 80, placeholder: "备忘名称" },
      { name: "content", label: "内容（最大 5KB）", type: "textarea", value: memo?.content, maxlength: 5120, placeholder: "写下需要记住的事情……" }
    ],
    onSave: values => {
      if (utf8Size(values.content) > 5120) throw new Error("备忘内容不能超过 5KB");
      const data = { title: values.title.trim(), content: values.content, updatedAt: new Date().toISOString(), locked: scope === "cloud" };
      if (memo) Object.assign(memo, data);
      else (scope === "cloud" ? state.memos : guestMemos).unshift({ id: uid("memo"), ...data });
      return scope === "guest" ? "guest" : "cloud";
    }
  });
  const textarea = $('#editor-fields textarea[name="content"]');
  const counter = document.createElement("small");
  counter.className = "byte-counter";
  textarea.closest(".field").append(counter);
  const updateCounter = () => {
    const size = utf8Size(textarea.value);
    counter.textContent = `${size} / 5120 字节`;
    counter.classList.toggle("over-limit", size > 5120);
  };
  textarea.addEventListener("input", updateCounter);
  updateCounter();
}

function openCategoryEditor(category) {
  openEditor({
    title: category ? "编辑分类" : "新建分类", kicker: "CATEGORY",
    fields: [
      { name: "name", label: "分类名称", value: category?.name, placeholder: "例如：工作空间" },
      { name: "symbol", label: "分类符号（一个汉字或图形）", value: category?.symbol || "✦", placeholder: "✦" },
      { name: "color", label: "主题颜色", type: "color", value: category?.color || "#1c6950" }
    ],
    onSave: values => {
      if (category) Object.assign(category, values);
      else state.categories.push({ id: uid("category"), name: values.name, symbol: values.symbol, color: values.color, links: [] });
    }
  });
}

function openLinkEditor(category, link) {
  openEditor({
    title: link ? "编辑网址" : "添加网址", kicker: "WEBSITE",
    fields: [
      { name: "name", label: "网站名称", value: link?.name, placeholder: "例如：个人邮箱" },
      { name: "url", label: "网站地址", type: "url", value: link?.url || "https://", placeholder: "https://example.com" }
    ],
    onSave: values => {
      if (link) Object.assign(link, values);
      else category.links.push({ id: uid("link"), name: values.name, url: values.url });
    }
  });
}

function openEngineEditor(engine) {
  openEditor({
    title: engine ? "编辑搜索引擎" : "添加搜索引擎", kicker: "SEARCH",
    fields: [
      { name: "name", label: "名称", value: engine?.name, placeholder: "例如：Bing" },
      { name: "template", label: "搜索地址（用 {query} 代替关键词）", type: "text", value: engine?.template, placeholder: "https://example.com/search?q={query}" }
    ],
    onSave: values => {
      if (!values.template.includes("{query}")) throw new Error("搜索地址必须包含 {query}");
      if (engine) Object.assign(engine, values);
      else state.engines.push({ id: uid("engine"), ...values });
    }
  });
}

async function login() {
  const password = prompt("请输入编辑密码");
  if (!password) return;
  try {
    const response = await fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
    if (!response.ok) throw new Error("密码错误");
    cloudAvailable = true;
  } catch (_) {
    if (cloudAvailable || password !== "admin888") { toast("密码错误"); return; }
  }
  adminPassword = password;
  document.body.classList.add("is-admin");
  $("#admin-badge").hidden = false;
  renderAll();
  toast("已进入编辑模式");
  $("#settings-dialog").showModal();
}

function logout() {
  adminPassword = "";
  document.body.classList.remove("is-admin");
  $("#admin-badge").hidden = true;
  $("#settings-dialog").close();
  renderAll();
  toast("已退出编辑模式");
}

function updateClock() {
  const now = new Date();
  $("#date").textContent = new Intl.DateTimeFormat("zh-CN", { month: "long", day: "numeric", weekday: "long" }).format(now);
  $("#clock").textContent = new Intl.DateTimeFormat("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false }).format(now);
  $("#year").textContent = now.getFullYear();
}

async function loadWeather() {
  try {
    const location = await resolveLocation();
    const [weatherResponse, airResponse] = await Promise.all([
      fetch(`https://api.open-meteo.com/v1/forecast?latitude=${location.latitude}&longitude=${location.longitude}&current=temperature_2m,weather_code&timezone=auto`),
      fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${location.latitude}&longitude=${location.longitude}&current=us_aqi&timezone=auto`).catch(() => null)
    ]);
    const weather = await weatherResponse.json();
    const code = weather.current.weather_code;
    const info = weatherInfo(code);
    $("#weather-temp").textContent = `${Math.round(weather.current.temperature_2m)}°`;
    $("#weather-text").textContent = location.city;
    $("#weather-icon").textContent = info.icon;
    if (airResponse?.ok) {
      const air = await airResponse.json();
      renderAirQuality(air.current?.us_aqi);
    }
  } catch (_) {
    $("#weather-temp").textContent = "--°";
    $("#weather-text").textContent = "天气暂时不可用";
    $("#weather-icon").textContent = "○";
    $("#air-quality").hidden = true;
  }
}

function renderAirQuality(aqi) {
  if (!Number.isFinite(aqi)) return;
  const el = $("#air-quality");
  const level = aqi <= 50 ? ["优", "air-good"] : aqi <= 100 ? ["良", "air-fair"] : aqi <= 150 ? ["轻度", "air-light"] : aqi <= 200 ? ["中度", "air-medium"] : ["重度", "air-heavy"];
  el.textContent = level[0];
  el.className = `air-quality ${level[1]}`;
  el.hidden = false;
}

async function resolveLocation() {
  const response = await fetch("https://ipwho.is/?lang=zh&fields=success,city,region,latitude,longitude");
  const place = await response.json();
  if (!place.success || !place.latitude || !place.longitude) throw new Error("location unavailable");
  const city = place.city || place.region || "当前位置";
  return { latitude: place.latitude, longitude: place.longitude, city };
}

function weatherInfo(code) {
  if (code === 0) return { text: "晴朗", icon: "☀" };
  if ([1,2,3].includes(code)) return { text: "多云", icon: "☁" };
  if ([45,48].includes(code)) return { text: "有雾", icon: "≋" };
  if ([51,53,55,61,63,65,80,81,82].includes(code)) return { text: "有雨", icon: "☂" };
  if ([71,73,75,77,85,86].includes(code)) return { text: "有雪", icon: "❄" };
  if ([95,96,99].includes(code)) return { text: "雷雨", icon: "ϟ" };
  return { text: "天气多变", icon: "◌" };
}

$("#engine-button").addEventListener("click", event => {
  event.stopPropagation();
  const menu = $("#engine-menu");
  menu.hidden = !menu.hidden;
  $("#engine-button").setAttribute("aria-expanded", String(!menu.hidden));
});
$("#engine-menu").addEventListener("click", event => {
  const button = event.target.closest("[data-engine]");
  if (!button) return;
  activeEngineId = button.dataset.engine;
  localStorage.setItem("chengwei_engine", activeEngineId);
  $("#engine-menu").hidden = true;
  renderEngines();
  $("#search-input").focus();
});
document.addEventListener("click", () => { $("#engine-menu").hidden = true; });
$("#search-form").addEventListener("submit", event => {
  event.preventDefault();
  const query = $("#search-input").value.trim();
  if (!query) return;
  const engine = state.engines.find(item => item.id === activeEngineId) || state.engines[0];
  window.open(engine.template.replace("{query}", encodeURIComponent(query)), "_blank", "noopener,noreferrer");
});

$("#admin-trigger").addEventListener("dblclick", () => document.body.classList.contains("is-admin") ? $("#settings-dialog").showModal() : login());
$("#add-category").addEventListener("click", () => openCategoryEditor());
$("#add-memo").addEventListener("click", () => openMemoEditor());
$("#add-engine").addEventListener("click", () => openEngineEditor());
$("#logout").addEventListener("click", logout);
$("#editor-form").addEventListener("submit", event => {
  event.preventDefault();
  const values = Object.fromEntries(new FormData(event.currentTarget));
  try {
    const saveMode = editorAction(values);
    $("#editor-dialog").close();
    saveMode === "guest" ? saveGuestMemos() : persist();
  }
  catch (error) { toast(error.message); }
});

$("#category-grid").addEventListener("click", event => {
  if (!document.body.classList.contains("is-admin")) return;
  const control = event.target.closest("button");
  if (!control) return;
  event.preventDefault(); event.stopPropagation();
  const categoryId = control.dataset.category || control.dataset.linkAdd || control.dataset.categoryEdit || control.dataset.categoryDelete || control.dataset.categoryUp;
  const category = state.categories.find(item => item.id === categoryId);
  if (!category) return;
  if (control.dataset.linkAdd) openLinkEditor(category);
  if (control.dataset.linkEdit) openLinkEditor(category, category.links.find(item => item.id === control.dataset.linkEdit));
  if (control.dataset.linkDelete && confirm("确定删除这个网址吗？")) { category.links = category.links.filter(item => item.id !== control.dataset.linkDelete); persist(); }
  if (control.dataset.categoryEdit) openCategoryEditor(category);
  if (control.dataset.categoryDelete && confirm(`确定删除“${category.name}”及其中所有网址吗？`)) { state.categories = state.categories.filter(item => item.id !== category.id); persist(); }
  if (control.dataset.categoryUp) { const index = state.categories.findIndex(item => item.id === category.id); if (index > 0) [state.categories[index - 1], state.categories[index]] = [state.categories[index], state.categories[index - 1]]; persist(); }
});

$("#memo-list").addEventListener("click", event => {
  const viewer = event.target.closest("[data-memo-view]");
  if (viewer) {
    const memo = getMemo(viewer.dataset.memoScope, viewer.dataset.memoView);
    if (memo) openMemoViewer(memo);
    return;
  }
  const control = event.target.closest("button");
  if (!control) return;
  const id = control.dataset.memoEdit || control.dataset.memoDelete;
  const scope = control.dataset.memoScope;
  const isAdmin = document.body.classList.contains("is-admin");
  if (scope === "cloud" && !isAdmin) return;
  const memo = getMemo(scope, id);
  if (!memo) return;
  if (control.dataset.memoEdit) openMemoEditor(memo, scope);
  if (control.dataset.memoDelete && confirm(`确定删除“${memo.title}”吗？`)) {
    if (scope === "cloud") {
      state.memos = state.memos.filter(item => item.id !== id);
      persist();
    } else {
      guestMemos = guestMemos.filter(item => item.id !== id);
      saveGuestMemos();
    }
  }
});

$("#engine-settings").addEventListener("click", event => {
  const control = event.target.closest("button");
  if (!control) return;
  const id = control.dataset.engineEdit || control.dataset.engineDelete || control.dataset.engineUp;
  const engine = state.engines.find(item => item.id === id);
  if (!engine) return;
  if (control.dataset.engineEdit) openEngineEditor(engine);
  if (control.dataset.engineDelete) {
    if (state.engines.length === 1) return toast("至少保留一个搜索引擎");
    if (confirm(`确定删除“${engine.name}”吗？`)) { state.engines = state.engines.filter(item => item.id !== id); persist(); }
  }
  if (control.dataset.engineUp) { const index = state.engines.findIndex(item => item.id === id); if (index > 0) [state.engines[index - 1], state.engines[index]] = [state.engines[index], state.engines[index - 1]]; persist(); }
});

$("#password-form").addEventListener("submit", async event => {
  event.preventDefault();
  const newPassword = $("#new-password").value;
  try {
    const response = await fetch("/api/password", { method: "POST", headers: { "Content-Type": "application/json", "X-Admin-Password": adminPassword }, body: JSON.stringify({ newPassword }) });
    if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || "修改失败");
    adminPassword = newPassword;
    event.currentTarget.reset();
    toast("密码已更新");
  } catch (error) { toast(error.message); }
});

$("#delete-all-data").addEventListener("click", async event => {
  if (!document.body.classList.contains("is-admin") || !adminPassword) return;
  const confirmation = prompt("此操作无法撤销。请输入“删除所有数据”继续：");
  if (confirmation !== "删除所有数据") return toast("已取消删除");

  const button = event.currentTarget;
  const originalText = button.textContent;
  button.disabled = true;
  button.textContent = "正在删除…";
  try {
    const response = await fetch("/api/state", {
      method: "DELETE",
      headers: { "X-Admin-Password": adminPassword }
    });
    if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || "删除失败");

    Object.keys(localStorage)
      .filter(key => key.startsWith("chengwei_") || key.startsWith("nav_"))
      .forEach(key => localStorage.removeItem(key));
    state = clone(DEFAULT_STATE);
    guestMemos = [];
    activeEngineId = "bing";
    adminPassword = "";
    cloudAvailable = true;
    document.body.classList.remove("is-admin");
    $("#admin-badge").hidden = true;
    $("#settings-dialog").close();
    renderAll();
    toast("所有数据已删除，密码已恢复为 admin888");
  } catch (error) {
    toast(error.message);
  } finally {
    button.disabled = false;
    button.textContent = originalText;
  }
});

document.querySelectorAll("[data-close]").forEach(button => button.addEventListener("click", () => $("#editor-dialog").close()));
document.querySelectorAll("[data-close-settings]").forEach(button => button.addEventListener("click", () => $("#settings-dialog").close()));
$("#memo-view-close").addEventListener("click", () => $("#memo-view-dialog").close());
[$("#editor-dialog"), $("#settings-dialog"), $("#memo-view-dialog")].forEach(dialog => dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); }));

updateClock();
setInterval(updateClock, 1000);
loadWeather();
loadState();
