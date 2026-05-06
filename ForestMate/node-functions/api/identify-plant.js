export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, X-PlantNet-Key"
    }
  });
}

export async function onRequestPost({ request }) {
  const url = new URL(request.url);
  const quota = await reserveDailyQuota(url.origin);
  if (!quota.allowed && !quota.bypass) {
    return json({
      error: quota.error || "Daily Cloud Function request limit reached.",
      used: quota.used,
      limit: quota.limit,
      remaining: quota.remaining
    }, quota.status || 429);
  }

  const apiKey = request.headers.get("x-plantnet-key") || url.searchParams.get("api-key");

  if (!apiKey) {
    return json({ error: "Missing Pl@ntNet API key." }, 400);
  }

  const search = new URLSearchParams({
    "api-key": apiKey,
    lang: url.searchParams.get("lang") || "zh",
    "include-related-images": url.searchParams.get("include-related-images") || "false",
    "nb-results": url.searchParams.get("nb-results") || "5"
  });

  const contentType = request.headers.get("content-type");
  const response = await fetch(`https://my-api.plantnet.org/v2/identify/all?${search.toString()}`, {
    method: "POST",
    headers: contentType ? { "content-type": contentType } : undefined,
    body: await request.arrayBuffer()
  });

  return new Response(await response.text(), {
    status: response.status,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Content-Type": response.headers.get("content-type") || "application/json"
    }
  });
}

async function reserveDailyQuota(origin) {
  try {
    const response = await fetch(`${origin}/api/quota/plantnet`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}"
    });

    if (response.status === 404 || response.status === 405) {
      return {
        allowed: true,
        bypass: true,
        error: "Quota API is not mounted. Bypassing quota check."
      };
    }

    const data = await response.json().catch(() => ({}));

    if (response.status >= 500) {
      return {
        allowed: true,
        bypass: true,
        error: data.error || `Quota API unavailable: ${response.status}`
      };
    }

    return {
      ...data,
      allowed: response.ok && data.allowed !== false,
      status: response.status
    };
  } catch (error) {
    return {
      allowed: true,
      bypass: true,
      status: 200,
      error: `Quota check failed: ${error.message}; bypassed.`
    };
  }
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
