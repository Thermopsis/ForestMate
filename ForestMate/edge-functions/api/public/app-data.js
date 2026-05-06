const DEFAULT_DATA = {
  version: 1,
  updatedAt: "",
  config: {
    qaMode: "knowledge_only",
    qaModelEnabled: false,
    qaModelName: "Qwen/Qwen2-7B-Instruct",
    qaDailyLimit: 60
  },
  speciesBank: [],
  pestBank: [],
  qaBank: []
};

export async function onRequestGet(context) {
  const kv = resolveKv(context);
  if (!kv) return json(DEFAULT_DATA, 200);

  const raw = await kv.get("app_data");
  if (!raw) return json(DEFAULT_DATA, 200);

  try {
    const parsed = JSON.parse(raw);
    return json({ ...DEFAULT_DATA, ...parsed }, 200);
  } catch {
    return json(DEFAULT_DATA, 200);
  }
}

function resolveKv(context) {
  return context?.env?.APP_CONTENT_KV || context?.env?.PLANTNET_QUOTA_KV || globalThis.APP_CONTENT_KV || globalThis.PLANTNET_QUOTA_KV || null;
}

function json(data, status) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Content-Type": "application/json; charset=UTF-8"
    }
  });
}
