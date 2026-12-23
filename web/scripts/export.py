"""Saves the Mac lobby's trainer progress and notes to one file, to import on the website's home page.

Run: python3 scripts/export.py [output file, default ~/lobby-export.json]     (standard library only, changes nothing)
"""
import base64
import json
import os
import shutil
import sqlite3
import sys
import tempfile
from pathlib import Path

KEYS = {"math-trainer.v1", "math-trainer.tables.v1", "kana-trainer.v1", "kanji-trainer.v1"}
WEBKIT = Path.home() / "Library/WebKit/local.lobby/WebsiteData"


def progress(root: Path):
    out, newest = {}, {}
    for db in root.rglob("localstorage.sqlite3"):
        with tempfile.TemporaryDirectory() as tmp:
            # A copy, with its write-ahead log, so a running lobby is not disturbed.
            for p in db.parent.glob("localstorage.sqlite3*"):
                shutil.copy2(p, tmp)
            con = sqlite3.connect(Path(tmp) / db.name)
            try:
                rows = con.execute("SELECT key, value FROM ItemTable").fetchall()
            finally:
                con.close()
        changed = max(p.stat().st_mtime for p in db.parent.glob("localstorage.sqlite3*"))
        for key, value in rows:
            if key in KEYS and changed > newest.get(key, 0):
                out[key] = json.loads(value.decode("utf-16-le") if isinstance(value, bytes) else value)
                newest[key] = changed
    return out


def notes(folder: Path):
    return [{"id": p.stem, "body": p.read_text(encoding="utf-8", errors="replace")} for p in sorted(folder.glob("*.md"))]


def images(folder: Path):
    return [base64.b64encode(p.read_bytes()).decode() for p in sorted((folder / "images").glob("[0-9a-f]*.*"))]


def main():
    target = Path(sys.argv[1] if len(sys.argv) > 1 else "~/lobby-export.json").expanduser()
    folder = Path.home() / "Documents/Notebook"
    data = {"format": "lobby-export-1", "progress": progress(WEBKIT), "notes": notes(folder), "images": images(folder)}
    fd = os.open(target, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False)
    print(f"{target}: {len(data['progress'])} trainer stores, {len(data['notes'])} notes")


if __name__ == "__main__":
    main()
