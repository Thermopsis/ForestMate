export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: corsHeaders()
  });
}

export async function onRequestPost({ request, env }) {
  const origin = new URL(request.url).origin;
  const appData = await fetch(`${origin}/api/public/app-data`).then((res) => res.json()).catch(() => ({}));
  const config = appData.config || {};

  if (!config.qaModelEnabled || config.qaMode !== "knowledge_plus_model") {
    return json({ error: "QA model is disabled." }, 403);
  }

  const quota = await reserveQuota(origin, config.qaDailyLimit || 60);
  if (!quota.allowed) {
    return json({
      error: quota.error || "Daily QA model limit reached.",
      used: quota.used,
      limit: quota.limit,
      remaining: quota.remaining
    }, quota.status || 429);
  }

  let payload;
  try {
    payload = await request.json();
  } catch {
    return json({ error: "Invalid JSON payload." }, 400);
  }

  const apiKey = env?.SILICONFLOW_API_KEY || globalThis.SILICONFLOW_API_KEY || "";
  if (!apiKey) {
    return json({ error: "SILICONFLOW_API_KEY is not configured." }, 503);
  }

  const question = String(payload?.question || "").trim();
  const contextText = String(payload?.context || "").trim();
  if (!question) {
    return json({ error: "Question is required." }, 400);
  }

  const response = await fetch("https://api.siliconflow.cn/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: config.qaModelName || "Qwen/Qwen2-7B-Instruct",
      temperature: 0.3,
      max_tokens: 500,
      messages: [
        {
          role: "system",
          content: "你是林学实践教学辅助问答。优先依据提供的课程知识库回答；若知识库不足，只做简洁补充，不要编造未验证事实。"
        },
        {
          role: "user",
          content: `课程知识库参考：\n${contextText || "暂无可用知识库片段。"}\n\n学生问题：${question}`
        }
      ]
    })
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    return json({ error: data?.error?.message || `SiliconFlow returned ${response.status}` }, response.status);
  }

  const answer = data?.choices?.[0]?.message?.content || "当前未返回有效回答。";
  return json({ answer }, 200);
}

async function reserveQuota(origin, limit) {
  try {
    const response = await fetch(`${origin}/api/quota/qa-model?limit=${encodeURIComponent(limit)}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}"
    });
    const data = await response.json().catch(() => ({}));
    return {
      ...data,
      allowed: response.ok && data.allowed !== false,
      status: response.status
    };
  } catch (error) {
    return {
      allowed: false,
      status: 503,
      error: `Quota check failed: ${error.message}`
    };
  }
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
