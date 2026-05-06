const DEFAULT_LIMIT = 60;
const KV_BINDING_NAMES = ["APP_QUOTA_KV", "PLANTNET_QUOTA_KV", "plantnet_quota_kv", "my_kv"];

export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: corsHeaders()
  });
}

export async function onRequestPost(context) {
  const kv = resolveKv(context);
  if (!kv) {
    return json({
      allowed: false,
      error: "KV namespace is not bound. Bind APP_QUOTA_KV or PLANTNET_QUOTA_KV."
    }, 503);
  }

  const url = new URL(context.request.url);
  const limit = Math.max(Number(url.searchParams.get("limit")) || DEFAULT_LIMIT, 1);
  const key = dailyKey();
  const current = Number(await kv.get(key) || "0");

  if (current >= limit) {
    return json({
      allowed: false,
      used: current,
      limit,
      remaining: 0,
      date: key.replace("qa_model_daily_", "")
    }, 429);
  }

  const next = current + 1;
  await kv.put(key, String(next));

  return json({
    allowed: true,
    used: next,
    limit,
    remaining: Math.max(limit - next, 0),
    date: key.replace("qa_model_daily_", "")
  }, 200);
}

function resolveKv(context) {
  for (const name of KV_BINDING_NAMES) {
    if (context?.env?.[name]) return context.env[name];
    if (globalThis[name]) return globalThis[name];
  }
  return null;
}

function dailyKey() {
  const now = new Date();
  const chinaDate = new Date(now.getTime() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10).replace(/-/g, "");
  return `qa_model_daily_${chinaDate}`;
}

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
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
