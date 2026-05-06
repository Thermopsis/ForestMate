from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse
from urllib.request import Request, urlopen
from urllib.error import URLError, HTTPError
import json
import os
import sys


ROOT = Path(__file__).resolve().parent
HOST = "127.0.0.1"
PORT = int(os.environ.get("PORT", "3000"))


class AppHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def end_cors(self, status=200, content_type="application/json; charset=UTF-8"):
        self.send_response(status)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Content-Type", content_type)
        self.end_headers()

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "POST, GET, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, X-PlantNet-Key")
        self.end_headers()

    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path == "/api/public/app-data":
            self.end_cors()
            self.wfile.write(json.dumps({
                "version": 1,
                "updatedAt": "",
                "config": {
                    "qaMode": "knowledge_only",
                    "qaModelEnabled": False,
                    "qaModelName": "Qwen/Qwen2-7B-Instruct",
                    "qaDailyLimit": 60
                },
                "speciesBank": [],
                "pestBank": [],
                "qaBank": []
            }).encode("utf-8"))
            return

        super().do_GET()

    def do_POST(self):
        parsed = urlparse(self.path)
        if parsed.path != "/api/identify-plant":
            self.end_cors(404)
            self.wfile.write(json.dumps({"error": "Not found"}).encode("utf-8"))
            return

        api_key = self.headers.get("X-PlantNet-Key")
        if not api_key:
            params = parse_qs(parsed.query)
            api_key = (params.get("api-key") or [None])[0]

        if not api_key:
            self.end_cors(400)
            self.wfile.write(json.dumps({"error": "Missing Pl@ntNet API key."}).encode("utf-8"))
            return

        content_length = int(self.headers.get("Content-Length", "0"))
        body = self.rfile.read(content_length)
        params = parse_qs(parsed.query)
        query = {
            "api-key": api_key,
            "lang": (params.get("lang") or ["zh"])[0],
            "include-related-images": (params.get("include-related-images") or ["false"])[0],
            "nb-results": (params.get("nb-results") or ["5"])[0],
        }

        upstream_url = (
            "https://my-api.plantnet.org/v2/identify/all?"
            + "&".join(f"{k}={v}" for k, v in query.items())
        )
        request = Request(
            upstream_url,
            data=body,
            method="POST",
            headers={
                "Content-Type": self.headers.get("Content-Type", "multipart/form-data")
            }
        )

        try:
            with urlopen(request, timeout=30) as response:
                payload = response.read()
                self.end_cors(response.status, response.headers.get_content_type() + "; charset=UTF-8")
                self.wfile.write(payload)
        except HTTPError as error:
            payload = error.read() or json.dumps({"error": f"Pl@ntNet returned {error.code}"}).encode("utf-8")
            self.end_cors(error.code)
            self.wfile.write(payload)
        except URLError as error:
            self.end_cors(502)
            self.wfile.write(json.dumps({"error": f"Failed to reach Pl@ntNet: {error.reason}"}).encode("utf-8"))


def main():
    httpd = ThreadingHTTPServer((HOST, PORT), AppHandler)
    print(f"Local server running at http://{HOST}:{PORT}")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()


if __name__ == "__main__":
    sys.exit(main())
