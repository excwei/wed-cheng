import { authorized, getStore, json } from "./_shared.js";

export async function onRequestPost({ request, env }) {
  try {
    getStore(env);
    const { password = "" } = await request.json();
    const proxy = new Request(request.url, { headers: { "X-Admin-Password": password } });
    return await authorized(proxy, env) ? json({ ok: true }) : json({ error: "密码错误" }, 401);
  } catch (error) {
    return json({ error: error.message }, 503);
  }
}
