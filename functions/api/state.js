import { DEFAULT_STATE, authorized, getStore, json } from "./_shared.js";

export async function onRequestGet({ env }) {
  try {
    const saved = await getStore(env).get("navigation-state", "json");
    return json(saved || DEFAULT_STATE);
  } catch (error) {
    return json({ error: error.message }, 503);
  }
}

export async function onRequestPut({ request, env }) {
  try {
    getStore(env);
    if (!await authorized(request, env)) return json({ error: "密码错误" }, 401);
    const state = await request.json();
    if (!state || !Array.isArray(state.categories) || !Array.isArray(state.engines)) return json({ error: "数据格式不正确" }, 400);
    if (state.engines.length > 30 || state.categories.length > 100) return json({ error: "数据量超出限制" }, 413);
    const memos = Array.isArray(state.memos) ? state.memos : [];
    if (memos.length > 50) return json({ error: "备忘录最多保存 50 条" }, 413);
    const encoder = new TextEncoder();
    if (memos.some(memo => memo?.locked !== true || typeof memo?.title !== "string" || memo.title.length > 80 || typeof memo?.content !== "string" || encoder.encode(memo.content).length > 5120)) {
      return json({ error: "备忘录内容超出限制" }, 413);
    }
    const serialized = JSON.stringify(state);
    if (serialized.length > 500000) return json({ error: "数据量超出限制" }, 413);
    await env.NAV_DATA.put("navigation-state", serialized);
    return json({ ok: true });
  } catch (error) {
    return json({ error: error.message }, 500);
  }
}

export async function onRequestDelete({ request, env }) {
  try {
    const store = getStore(env);
    if (!await authorized(request, env)) return json({ error: "密码错误" }, 401);
    const keys = ["navigation-state", "password-hash", "config", "links", "nav-config", "nav-links"];
    await Promise.all(keys.map(key => store.delete(key)));
    return json({ ok: true });
  } catch (error) {
    return json({ error: error.message }, 500);
  }
}
