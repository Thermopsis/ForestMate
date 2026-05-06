module.exports = async function handler(req, res) {
  if (req.method === "OPTIONS") {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-PlantNet-Key");
    res.status(204).end();
    return;
  }

  if (req.method !== "POST") {
    res.status(405).json({ error: "Only POST requests are supported." });
    return;
  }

  const apiKey = req.headers["x-plantnet-key"] || req.query["api-key"];
  if (!apiKey) {
    res.status(400).json({ error: "Missing Pl@ntNet API key." });
    return;
  }

  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }

  const search = new URLSearchParams({
    "api-key": apiKey,
    lang: req.query.lang || "zh",
    "include-related-images": req.query["include-related-images"] || "false",
    "nb-results": req.query["nb-results"] || "5"
  });

  const contentType = req.headers["content-type"];
  const response = await fetch(`https://my-api.plantnet.org/v2/identify/all?${search.toString()}`, {
    method: "POST",
    headers: contentType ? { "content-type": contentType } : undefined,
    body: Buffer.concat(chunks)
  });

  const body = await response.text();
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Content-Type", response.headers.get("content-type") || "application/json");
  res.status(response.status).send(body);
};
