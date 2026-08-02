import { authorized, getStore, hash, json } from "./_shared.js";

export async function onRequestPost({ request, env }) {
  try {
    getStore(env);
    if (!await authorized(request, env)) return json({ error: "密码错误" }, 401);
    const { newPassword = "" } = await request.json();
    if (typeof newPassword !== "string" || newPassword.length < 6 || newPassword.length > 128) return json({ error: "新密码需为 6–128 位" }, 400);
    await env.NAV_DATA.put("password-hash", await hash(newPassword));
    return json({ ok: true });
  } catch (error) {
    return json({ error: error.message }, 500);
  }
}
