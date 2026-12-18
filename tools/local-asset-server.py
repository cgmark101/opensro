#!/usr/bin/env python3
"""Serve a Godot opensro-v1 asset store on loopback for PWA import.

Read-only. Binds 127.0.0.1 only. Usage:
  python3 tools/local-asset-server.py [store-dir] [port]
Default store: /data/data/com.orinocolabs.opensroespejo/files/opensro-v1
"""
import json, os, re, sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

STORE = sys.argv[1] if len(sys.argv) > 1 else "/data/data/com.orinocolabs.opensroespejo/files/opensro-v1"
PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 8791
DIGEST = re.compile(r"^[0-9a-f]{64}$")

class Handler(BaseHTTPRequestHandler):
    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, OPTIONS")
    def do_OPTIONS(self):
        self.send_response(204); self._cors(); self.end_headers()
    def do_GET(self):
        path = self.path.split("?", 1)[0].strip("/")
        if path == "index.json":
            items = [{"digest": n, "size": os.path.getsize(os.path.join(STORE, n))}
                     for n in sorted(os.listdir(STORE)) if DIGEST.match(n)
                     and os.path.isfile(os.path.join(STORE, n))]
            body = json.dumps(items).encode()
            self.send_response(200); self._cors()
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body))); self.end_headers()
            self.wfile.write(body); return
        if DIGEST.match(path):
            full = os.path.join(STORE, path)
            if os.path.isfile(full):
                self.send_response(200); self._cors()
                self.send_header("Content-Type", "application/octet-stream")
                self.send_header("Content-Length", str(os.path.getsize(full))); self.end_headers()
                with open(full, "rb") as f:
                    while chunk := f.read(1 << 20):
                        self.wfile.write(chunk)
                return
        self.send_response(404); self._cors(); self.end_headers()
    def log_message(self, *args):
        pass

if __name__ == "__main__":
    print(f"Serving {STORE} on http://127.0.0.1:{PORT} (Ctrl+C to stop)")
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
