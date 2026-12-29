"""Faces: a small local server that keeps lobby users, each a face (JSON) and its icon (PNG).

Run: python3 server.py   (standard library only)
FACES_DIR   folder for the users, default ~/Library/Application Support/Lobby/Users, which the lobby reads;
            on Linux ~/.local/share/Lobby/Users, unless the other is already there
FACES_PORT  port on 127.0.0.1, default 8800

A user is <id>.json, holding the face and "name", and <id>.png, a square icon. Deleted users go to FACES_DIR/.trash.
"""
import base64
import json
import os
import re
import secrets
import sys
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

if sys.platform == "win32":  # Linux and Macs only
    sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(print("\N{REVERSED HAND WITH MIDDLE FINGER EXTENDED}") or 1)

HERE = Path(__file__).resolve().parent
WEB = HERE / "web"


def default_dir(platform: str, home: Path, data: str = "") -> Path:
    mac = home / "Library" / "Application Support" / "Lobby" / "Users"
    return mac if platform == "darwin" or mac.is_dir() else (Path(data) if data else home / ".local" / "share") / "Lobby" / "Users"


DEFAULT_DIR = default_dir(sys.platform, Path.home(), os.environ.get("XDG_DATA_HOME", ""))
USER_ID = re.compile(r"^[a-f0-9]{8}$")
MAX_FACE = 20_000          # bytes of JSON
MAX_ICON = 1_000_000       # bytes of PNG
MAX_NAME = 30
PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"


class Users:
    def __init__(self, folder: Path):
        self.folder = folder
        self.folder.mkdir(parents=True, exist_ok=True)

    def paths(self, user_id: str):
        if not USER_ID.match(user_id):
            raise KeyError(user_id)
        return self.folder / f"{user_id}.json", self.folder / f"{user_id}.png"

    def list(self):
        out = []
        for p in self.folder.glob("*.json"):
            if not USER_ID.match(p.stem):
                continue
            try:
                face = json.loads(p.read_text(encoding="utf-8"))
            except (OSError, ValueError):
                continue
            if isinstance(face, dict):
                out.append({"id": p.stem, "face": face, "updated": p.stat().st_mtime_ns})
        return sorted(out, key=lambda u: str(u["face"].get("name", "")).lower())

    def new_id(self) -> str:
        while True:
            user_id = secrets.token_hex(4)
            if not self.paths(user_id)[0].exists():
                return user_id

    def save(self, user_id: str, face: dict, icon: bytes):
        data, png = self.paths(user_id)
        # The icon first, so a user file never points at a missing or older icon for long.
        for target, raw in ((png, icon), (data, json.dumps(face, ensure_ascii=False, indent=1).encode())):
            tmp = target.with_name(f".{target.name}.{secrets.token_hex(4)}.tmp")
            tmp.write_bytes(raw)
            os.replace(tmp, target)

    def delete(self, user_id: str) -> bool:
        data, png = self.paths(user_id)
        if not data.exists():
            return False
        trash = self.folder / ".trash"
        trash.mkdir(exist_ok=True)
        for p in (data, png):
            if p.exists():
                os.replace(p, trash / p.name)
        return True


def check_face(face):
    """The face must be a small JSON object with a name. Its other fields are checked by the page that draws it."""
    if not isinstance(face, dict):
        raise ValueError("the face must be an object")
    name = face.get("name")
    if not isinstance(name, str) or not name.strip() or len(name) > MAX_NAME:
        raise ValueError(f"the name must be 1 to {MAX_NAME} characters")
    if len(json.dumps(face)) > MAX_FACE:
        raise ValueError("the face is too large")


def check_icon(text):
    prefix = "data:image/png;base64,"
    if not isinstance(text, str) or not text.startswith(prefix):
        raise ValueError("the icon must be a PNG data URL")
    try:
        raw = base64.b64decode(text[len(prefix):], validate=True)
    except ValueError:
        raise ValueError("the icon is not valid base64")
    if not raw.startswith(PNG_SIGNATURE) or len(raw) > MAX_ICON:
        raise ValueError("the icon is not a PNG, or too large")
    return raw


def make_handler(users: Users, port: int):
    hosts = {f"127.0.0.1:{port}", f"localhost:{port}"}

    class Handler(SimpleHTTPRequestHandler):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=str(WEB), **kwargs)

        def log_message(self, fmt, *args):
            sys.stderr.write(f"{self.command} {urlsplit(self.path).path} {args[1] if len(args) > 1 else ''}\n")

        def end_headers(self):
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-ancestors 'none'")
            super().end_headers()

        def allowed(self, writing: bool) -> bool:
            # The Host check stops other websites reaching this server by DNS rebinding. Writes also need a
            # custom header, which a page on another origin cannot send without a CORS preflight this server refuses.
            if self.headers.get("Host") not in hosts:
                self.reply(HTTPStatus.FORBIDDEN, {"error": "wrong host"})
                return False
            if writing and self.headers.get("X-Faces") != "1":
                self.reply(HTTPStatus.FORBIDDEN, {"error": "missing X-Faces header"})
                return False
            return True

        def reply(self, status, data):
            raw = json.dumps(data).encode()
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)

        def user_id(self):
            path = urlsplit(self.path).path
            return unquote(path[len("/api/users/"):]) if path.startswith("/api/users/") else None

        def do_GET(self):
            if not self.allowed(False):
                return
            path = urlsplit(self.path).path
            if path == "/api/users":
                return self.reply(HTTPStatus.OK, {"users": users.list(), "folder": str(users.folder)})
            if path.startswith("/api/"):
                return self.reply(HTTPStatus.NOT_FOUND, {"error": "not found"})
            return super().do_GET()

        def do_HEAD(self):
            if self.allowed(False):
                super().do_HEAD()

        def do_POST(self):
            if not self.allowed(True):
                return
            if urlsplit(self.path).path != "/api/users":
                return self.reply(HTTPStatus.NOT_FOUND, {"error": "not found"})
            self.reply(HTTPStatus.OK, {"id": users.new_id()})

        def do_PUT(self):
            if not self.allowed(True):
                return
            user_id = self.user_id()
            length = int(self.headers.get("Content-Length") or 0)
            if user_id is None:
                return self.reply(HTTPStatus.NOT_FOUND, {"error": "not found"})
            if length > MAX_ICON * 2:
                return self.reply(HTTPStatus.REQUEST_ENTITY_TOO_LARGE, {"error": "too large"})
            try:
                data = json.loads(self.rfile.read(length) or b"{}")
                if not isinstance(data, dict):
                    raise ValueError("bad request")
                check_face(data.get("face"))
                icon = check_icon(data.get("icon"))
                users.save(user_id, data["face"], icon)
            except KeyError:
                return self.reply(HTTPStatus.BAD_REQUEST, {"error": "bad user id"})
            except ValueError as e:
                return self.reply(HTTPStatus.BAD_REQUEST, {"error": str(e)})
            self.reply(HTTPStatus.OK, {"saved": user_id})

        def do_DELETE(self):
            if not self.allowed(True):
                return
            user_id = self.user_id()
            try:
                found = user_id is not None and users.delete(user_id)
            except KeyError:
                return self.reply(HTTPStatus.BAD_REQUEST, {"error": "bad user id"})
            self.reply(HTTPStatus.OK if found else HTTPStatus.NOT_FOUND, {"deleted": found})

    return Handler


def main():
    folder = Path(os.path.expanduser(os.environ.get("FACES_DIR", str(DEFAULT_DIR))))
    port = int(os.environ.get("FACES_PORT", "8800"))
    server = ThreadingHTTPServer(("127.0.0.1", port), make_handler(Users(folder), port))
    print(f"Faces on http://127.0.0.1:{port}/, users in {folder}", file=sys.stderr, flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
