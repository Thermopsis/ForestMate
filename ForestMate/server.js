const fs = require("fs");
const path = require("path");
const http = require("http");
const https = require("https");
const { URL } = require("url");

const HOST = "127.0.0.1";
const PORT = Number(process.env.PORT || 3000);
const ROOT = __dirname;

const MIME_TYPES = {
  ".html": "text/html; charset=UTF-8",
  ".js": "application/javascript; charset=UTF-8",
  ".json": "application/json; charset=UTF-8",
  ".css": "text/css; charset=UTF-8",
  ".md": "text/markdown; charset=UTF-8",
  ".txt": "text/plain; charset=UTF-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".zip": "application/zip",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation"
};

function sendJson(res, status, data) {
  res.writeHead(status, {
    "Access-Control-Allow-Origin": "*",
    "Content-Type": "application/json; charset=UTF-8"
  });
  res.end(JSON.stringify(data));
}

function serveStatic(req, res, url) {
  const pathname = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
  const safePath = path.normalize(path.join(ROOT, pathname));

  if (!safePath.startsWith(ROOT)) {
    sendJson(res, 403, { error: "Forbidden" });
    return;
  }

  fs.stat(safePath, (statErr, stats) => {
    if (statErr || !stats.isFile()) {
      sendJson(res, 404, { error: "Not found" });
      return;
    }

    const ext = path.extname(safePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || "application/octet-stream";
    res.writeHead(200, { "Content-Type": contentType });
    fs.createReadStream(safePath).pipe(res);
  });
}

function collectBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

async function handleIdentifyPlant(req, res, url) {
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, X-PlantNet-Key"
    });
    res.end();
    return;
  }

  if (req.method !== "POST") {
    sendJson(res, 405, { error: "Only POST requests are supported." });
    return;
  }

  const apiKey = req.headers["x-plantnet-key"] || url.searchParams.get("api-key");
  if (!apiKey) {
    sendJson(res, 400, { error: "Missing Pl@ntNet API key." });
    return;
  }

  const body = await collectBody(req);
  const search = new URLSearchParams({
    "api-key": apiKey,
    lang: url.searchParams.get("lang") || "zh",
    "include-related-images": url.searchParams.get("include-related-images") || "false",
    "nb-results": url.searchParams.get("nb-results") || "5"
  });

  const upstream = https.request(
    `https://my-api.plantnet.org/v2/identify/all?${search.toString()}`,
    {
      method: "POST",
      headers: req.headers["content-type"]
        ? { "content-type": req.headers["content-type"] }
        : undefined
    },
    (upstreamRes) => {
      const responseChunks = [];
      upstreamRes.on("data", (chunk) => responseChunks.push(chunk));
      upstreamRes.on("end", () => {
        const responseBody = Buffer.concat(responseChunks);
        res.writeHead(upstreamRes.statusCode || 502, {
          "Access-Control-Allow-Origin": "*",
          "Content-Type": upstreamRes.headers["content-type"] || "application/json; charset=UTF-8"
        });
        res.end(responseBody);
      });
    }
  );

  upstream.on("error", (error) => {
    sendJson(res, 502, { error: `Failed to reach Pl@ntNet: ${error.message}` });
  });

  upstream.write(body);
  upstream.end();
}

function handleAppData(req, res) {
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    });
    res.end();
    return;
  }

  sendJson(res, 200, {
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
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || `${HOST}:${PORT}`}`);

  try {
    if (url.pathname === "/api/identify-plant") {
      await handleIdentifyPlant(req, res, url);
      return;
    }

    if (url.pathname === "/api/public/app-data") {
      handleAppData(req, res);
      return;
    }

    serveStatic(req, res, url);
  } catch (error) {
    sendJson(res, 500, { error: error.message || "Server error" });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Local server running at http://${HOST}:${PORT}`);
});
