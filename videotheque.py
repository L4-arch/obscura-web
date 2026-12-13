#!/usr/bin/env python3
"""Lanceur Python pour la Vidéothèque (serveur local + interface web)."""

from __future__ import annotations

import json
import mimetypes
import os
import sys
import threading
import webbrowser
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

HOST = "127.0.0.1"
PORT = 8765
BASE_DIR = Path(__file__).resolve().parent
DATA_FILE = BASE_DIR / "data.json"
STATIC_FILES = {"index.html", "styles.css", "app.js"}

DEFAULT_DATA = {"items": [], "categories": [], "stars": []}


def load_data() -> dict:
    if not DATA_FILE.exists():
        return DEFAULT_DATA.copy()
    try:
        with DATA_FILE.open("r", encoding="utf-8") as f:
            data = json.load(f)
        if not isinstance(data, dict):
            return DEFAULT_DATA.copy()
        return {
            "items": data.get("items", []) if isinstance(data.get("items"), list) else [],
            "categories": data.get("categories", []) if isinstance(data.get("categories"), list) else [],
            "stars": data.get("stars", []) if isinstance(data.get("stars"), list) else [],
        }
    except Exception:
        return DEFAULT_DATA.copy()


def save_data(data: dict) -> None:
    safe = {
        "items": data.get("items", []) if isinstance(data.get("items"), list) else [],
        "categories": data.get("categories", []) if isinstance(data.get("categories"), list) else [],
        "stars": data.get("stars", []) if isinstance(data.get("stars"), list) else [],
    }
    tmp = DATA_FILE.with_suffix(".json.tmp")
    with tmp.open("w", encoding="utf-8") as f:
        json.dump(safe, f, ensure_ascii=False, indent=2)
    tmp.replace(DATA_FILE)


class Handler(BaseHTTPRequestHandler):
    server_version = "VideothequePython/1.0"

    def log_message(self, fmt: str, *args) -> None:  # quieter
        sys.stdout.write(f"[videotheque] {self.address_string()} - {fmt % args}\n")

    def _send_json(self, status: int, payload: dict) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _send_bytes(self, status: int, body: bytes, content_type: str) -> None:
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _serve_static(self, path: str) -> None:
        name = "index.html" if path == "/" else path.lstrip("/")
        if name not in STATIC_FILES:
            self._send_json(HTTPStatus.NOT_FOUND, {"error": "Not found"})
            return
        file_path = (BASE_DIR / name).resolve()
        if BASE_DIR not in file_path.parents and file_path != BASE_DIR:
            self._send_json(HTTPStatus.FORBIDDEN, {"error": "Forbidden"})
            return
        if not file_path.exists() or not file_path.is_file():
            self._send_json(HTTPStatus.NOT_FOUND, {"error": "Not found"})
            return
        ctype, _ = mimetypes.guess_type(str(file_path))
        if name.endswith(".js"):
            ctype = "application/javascript; charset=utf-8"
        elif name.endswith(".css"):
            ctype = "text/css; charset=utf-8"
        elif name.endswith(".html"):
            ctype = "text/html; charset=utf-8"
        body = file_path.read_bytes()
        self._send_bytes(HTTPStatus.OK, body, ctype or "application/octet-stream")

    def do_GET(self) -> None:  # noqa: N802
        parsed = urlparse(self.path)
        if parsed.path == "/api/data":
            self._send_json(HTTPStatus.OK, load_data())
            return
        if parsed.path == "/api/health":
            self._send_json(HTTPStatus.OK, {"ok": True})
            return
        self._serve_static(parsed.path)

    def do_POST(self) -> None:  # noqa: N802
        parsed = urlparse(self.path)
        if parsed.path != "/api/data":
            self._send_json(HTTPStatus.NOT_FOUND, {"error": "Not found"})
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            length = 0
        raw = self.rfile.read(max(0, length))
        try:
            data = json.loads(raw.decode("utf-8") or "{}")
        except Exception:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Invalid JSON"})
            return
        if not isinstance(data, dict):
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Invalid payload"})
            return
        save_data(data)
        self._send_json(HTTPStatus.OK, {"ok": True})


def main() -> int:
    os.chdir(BASE_DIR)
    server = ThreadingHTTPServer((HOST, PORT), Handler)
    url = f"http://{HOST}:{PORT}/"
    print(f"Vidéothèque Python démarrée sur {url}")
    print(f"Données sauvegardées dans: {DATA_FILE}")
    print("Appuyez sur Ctrl+C pour arrêter.")

    threading.Timer(0.6, lambda: webbrowser.open(url)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nArrêt...")
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
