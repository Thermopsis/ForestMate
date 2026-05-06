export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: corsHeaders() });
}

export async function onRequestGet(context) {
  if (!authorized(context.request, context.env)) return json({ error: "Unauthorized" }, 401);
  const kv = resolveKv(context);
  if (!kv) return json({ error: "KV namespace is not bound. Bind APP_CONTENT_KV." }, 503);
  const raw = await kv.get("app_data");
  return json(raw ? JSON.parse(raw) : {}, 200);
}

export async function onRequestPost(context) {
  if (!authorized(context.request, context.env)) return json({ error: "Unauthorized" }, 401);
  const kv = resolveKv(context);
  if (!kv) return json({ error: "KV namespace is not bound. Bind APP_CONTENT_KV." }, 503);

  let payload;
  try {
    payload = await context.request.json();
  } catch {
    return json({ error: "Invalid JSON payload." }, 400);
  }

  const sanitized = {
    version: 1,
    updatedAt: new Date().toISOString(),
    config: {
      qaMode: payload?.config?.qaMode === "knowledge_plus_model" ? "knowledge_plus_model" : "knowledge_only",
      qaModelEnabled: Boolean(payload?.config?.qaModelEnabled),
      qaModelName: payload?.config?.qaModelName || "Qwen/Qwen2-7B-Instruct",
      qaDailyLimit: Number(payload?.config?.qaDailyLimit) > 0 ? Number(payload.config.qaDailyLimit) : 60
    },
    speciesBank: Array.isArray(payload?.speciesBank) ? payload.speciesBank : [],
    pestBank: Array.isArray(payload?.pestBank) ? payload.pestBank : [],
    qaBank: Array.isArray(payload?.qaBank) ? payload.qaBank : []
  };

  await kv.put("app_data", JSON.stringify(sanitized));
  return json({ ok: true, updatedAt: sanitized.updatedAt }, 200);
}

function authorized(request, env = {}) {
  const token = request.headers.get("x-admin-token");
  const expected = env.ADMIN_TOKEN || globalThis.ADMIN_TOKEN;
  return Boolean(expected) && token === expected;
}

function resolveKv(context) {
  return context?.env?.APP_CONTENT_KV || context?.env?.PLANTNET_QUOTA_KV || globalThis.APP_CONTENT_KV || globalThis.PLANTNET_QUOTA_KV || null;
}

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Admin-Token"
  };
}

function json(data, status) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders(),
      "Content-Type": "application/json; charset=UTF-8"
    }
  });
}
