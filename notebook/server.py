"""Notebook: a small local server that keeps each note as a Markdown file in one folder.

Run: python3 server.py   (standard library only)
NOTEBOOK_DIR   folder for the notes, default ./notes next to this file
NOTEBOOK_PORT  port on 127.0.0.1, default 8795

Images are in NOTEBOOK_DIR/images, named by their content, and notes refer to them as images/<name>.
Deleted notes are moved to NOTEBOOK_DIR/.trash, not removed.
"""
import hashlib
import json
import os
import re
import secrets
import sys
import time
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

if sys.platform == "win32":  # Linux and Macs only
    sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(print("\N{REVERSED HAND WITH MIDDLE FINGER EXTENDED}") or 1)

HERE = Path(__file__).resolve().parent
WEB = HERE / "web"
MAX_NOTE = 5 * 1024 * 1024
MAX_IMAGE = 1_000_000
IMAGE_NAME = re.compile(r"^[0-9a-f]{32}\.(jpg|png|webp|gif)$")
IMAGE_TYPES = {"jpg": "image/jpeg", "png": "image/png", "webp": "image/webp", "gif": "image/gif"}
# A note's id is its file name without ".md". No slashes, no leading dot, so it always stays inside the folder.
NOTE_ID = re.compile(r"^[A-Za-z0-9][A-Za-z0-9 ._-]{0,119}$")


def version(p: Path) -> int:
    """When the file last changed, in nanoseconds, but whole microseconds: the page's numbers (doubles) cannot hold more."""
    return p.stat().st_mtime_ns // 1000 * 1000


def image_kind(raw: bytes):
    """The kind of image by its first bytes, whatever the sender calls it; None for anything else."""
    if raw.startswith(b"\xff\xd8\xff"):
        return "jpg"
    if raw.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if raw[:4] == b"RIFF" and raw[8:12] == b"WEBP":
        return "webp"
    return "gif" if raw[:6] in (b"GIF87a", b"GIF89a") else None


class Notes:
    def __init__(self, folder: Path):
        self.folder = folder
        self.folder.mkdir(parents=True, exist_ok=True)

    def path(self, note_id: str) -> Path:
        if not NOTE_ID.match(note_id) or note_id.endswith("."):
            raise KeyError(note_id)
        return self.folder / f"{note_id}.md"

    def list(self):
        out = []
        for p in self.folder.glob("*.md"):
            if p.is_file() and NOTE_ID.match(p.stem):
                out.append({"id": p.stem, "body": p.read_text(encoding="utf-8", errors="replace"), "updated": version(p)})
        return sorted(out, key=lambda n: n["updated"], reverse=True)

    def new_id(self) -> str:
        stamp = time.strftime("%Y-%m-%d %H%M%S")
        return stamp if not self.path(stamp).exists() else f"{stamp} {secrets.token_hex(2)}"

    def save(self, note_id: str, body: str, base):
        """Writes the note. base is the version the editor started from (None for a new note); if the file
        has changed since, nothing is written and the current note is returned with conflict set."""
        p = self.path(note_id)
        current = version(p) if p.exists() else None
        if current != base:
            return {"conflict": True, "note": self.read(note_id) if current else None}
        tmp = p.with_name(f".{note_id}.{secrets.token_hex(4)}.tmp")
        tmp.write_text(body, encoding="utf-8")
        os.replace(tmp, p)
        return {"conflict": False, "note": {"id": note_id, "body": body, "updated": version(p)}}

    def save_image(self, raw: bytes) -> str:
        kind = image_kind(raw)
        if kind is None:
            raise ValueError("not a JPEG, PNG, WebP or GIF image")
        name = f"{hashlib.sha256(raw).hexdigest()[:32]}.{kind}"
        target = self.folder / "images" / name
        if not target.exists():
            target.parent.mkdir(exist_ok=True)
            tmp = target.with_name(f".{name}.{secrets.token_hex(4)}.tmp")
            tmp.write_bytes(raw)
            os.replace(tmp, target)
        return name

    def read(self, note_id: str):
        p = self.path(note_id)
        return {"id": note_id, "body": p.read_text(encoding="utf-8", errors="replace"), "updated": version(p)}

    def delete(self, note_id: str) -> bool:
        p = self.path(note_id)
        if not p.exists():
            return False
        trash = self.folder / ".trash"
        trash.mkdir(exist_ok=True)
        target = trash / p.name
        if target.exists():
            target = trash / f"{p.stem} {secrets.token_hex(2)}.md"
        os.replace(p, target)
        return True


def make_handler(notes: Notes, port: int):
    hosts = {f"127.0.0.1:{port}", f"localhost:{port}"}

    class Handler(SimpleHTTPRequestHandler):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=str(WEB), **kwargs)

        def log_message(self, fmt, *args):  # quieter log: method, path and status only
            sys.stderr.write(f"{self.command} {urlsplit(self.path).path} {args[1] if len(args) > 1 else ''}\n")

        def end_headers(self):
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'")
            super().end_headers()

        def allowed(self, writing: bool) -> bool:
            # The Host check stops other websites reaching this server by DNS rebinding. Writes also need a
            # custom header, which a page on another origin cannot send without a CORS preflight this server refuses.
            if self.headers.get("Host") not in hosts:
                self.reply(HTTPStatus.FORBIDDEN, {"error": "wrong host"})
                return False
            if writing and self.headers.get("X-Notebook") != "1":
                self.reply(HTTPStatus.FORBIDDEN, {"error": "missing X-Notebook header"})
                return False
            return True

        def reply(self, status, data):
            raw = json.dumps(data).encode()
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)

        def send_image(self, name):
            try:
                raw = (notes.folder / "images" / name).read_bytes() if IMAGE_NAME.match(name) else None
            except OSError:
                raw = None
            if raw is None:
                return self.reply(HTTPStatus.NOT_FOUND, {"error": "not found"})
            self.send_response(HTTPStatus.OK)
            self.send_header("Content-Type", IMAGE_TYPES[name.rsplit(".", 1)[1]])
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)

        def note_id(self):
            path = urlsplit(self.path).path
            return unquote(path[len("/api/notes/"):]) if path.startswith("/api/notes/") else None

        def do_GET(self):
            if not self.allowed(False):
                return
            path = urlsplit(self.path).path
            if path == "/api/notes":
                return self.reply(HTTPStatus.OK, {"notes": notes.list(), "folder": str(notes.folder)})
            if path.startswith("/api/images/"):
                return self.send_image(path[len("/api/images/"):])
            if path.startswith("/api/"):
                return self.reply(HTTPStatus.NOT_FOUND, {"error": "not found"})
            return super().do_GET()

        def do_HEAD(self):
            if self.allowed(False):
                super().do_HEAD()

        def do_POST(self):
            # A new note's id, made by the server so names stay readable and unique.
            if not self.allowed(True):
                return
            if urlsplit(self.path).path == "/api/images":
                length = int(self.headers.get("Content-Length") or 0)
                if length > MAX_IMAGE:
                    return self.reply(HTTPStatus.REQUEST_ENTITY_TOO_LARGE, {"error": "that image is too large"})
                try:
                    return self.reply(HTTPStatus.OK, {"ref": f"images/{notes.save_image(self.rfile.read(length))}"})
                except ValueError as e:
                    return self.reply(HTTPStatus.BAD_REQUEST, {"error": str(e)})
            if urlsplit(self.path).path != "/api/notes":
                return self.reply(HTTPStatus.NOT_FOUND, {"error": "not found"})
            self.reply(HTTPStatus.OK, {"id": notes.new_id()})

        def do_PUT(self):
            if not self.allowed(True):
                return
            note_id = self.note_id()
            length = int(self.headers.get("Content-Length") or 0)
            if note_id is None:
                return self.reply(HTTPStatus.NOT_FOUND, {"error": "not found"})
            if length > MAX_NOTE:
                return self.reply(HTTPStatus.REQUEST_ENTITY_TOO_LARGE, {"error": "note too large"})
            try:
                data = json.loads(self.rfile.read(length) or b"{}")
                body, base = data["body"], data.get("base")
                if not isinstance(body, str) or not (base is None or isinstance(base, int)):
                    raise ValueError
                result = notes.save(note_id, body, base)
            except KeyError:
                return self.reply(HTTPStatus.BAD_REQUEST, {"error": "bad note id"})
            except (ValueError, TypeError):
                return self.reply(HTTPStatus.BAD_REQUEST, {"error": "bad request"})
            self.reply(HTTPStatus.CONFLICT if result["conflict"] else HTTPStatus.OK, result)

        def do_DELETE(self):
            if not self.allowed(True):
                return
            note_id = self.note_id()
            try:
                found = note_id is not None and notes.delete(note_id)
            except KeyError:
                return self.reply(HTTPStatus.BAD_REQUEST, {"error": "bad note id"})
            self.reply(HTTPStatus.OK if found else HTTPStatus.NOT_FOUND, {"deleted": found})

    return Handler


def serve(folder: Path, port: int):
    server = ThreadingHTTPServer(("127.0.0.1", port), make_handler(Notes(folder), port))
    return server


def main():
    folder = Path(os.path.expanduser(os.environ.get("NOTEBOOK_DIR", str(HERE / "notes"))))
    port = int(os.environ.get("NOTEBOOK_PORT", "8795"))
    server = serve(folder, port)
    print(f"Notebook on http://127.0.0.1:{port}/, notes in {folder}", file=sys.stderr, flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
