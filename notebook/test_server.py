"""Run: python3 -m unittest -v"""
import http.client
import json
import os
import tempfile
import threading
import unittest
from decimal import Decimal
from pathlib import Path

import server


class ServerTest(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.folder = Path(self.dir.name)
        self.httpd = server.ThreadingHTTPServer(("127.0.0.1", 0), None)
        port = self.httpd.server_address[1]
        self.httpd.RequestHandlerClass = server.make_handler(server.Notes(self.folder), port)
        self.port = port
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()

    def tearDown(self):
        self.httpd.shutdown()
        self.httpd.server_close()
        self.dir.cleanup()

    def call(self, method, path, body=None, host=None, header=True):
        c = http.client.HTTPConnection("127.0.0.1", self.port)
        headers = {"Host": host or f"127.0.0.1:{self.port}", "Content-Type": "application/json"}
        if header:
            headers["X-Notebook"] = "1"
        c.request(method, path, body=None if body is None else json.dumps(body), headers=headers)
        r = c.getresponse()
        raw = r.read()
        c.close()
        try:
            return r.status, json.loads(raw)
        except ValueError:
            return r.status, raw

    def test_create_save_list_delete(self):
        status, data = self.call("POST", "/api/notes", {})
        self.assertEqual(status, 200)
        note_id = data["id"]
        url = "/api/notes/" + note_id.replace(" ", "%20")
        status, data = self.call("PUT", url, {"body": "# かな\nfirst", "base": None})
        self.assertEqual(status, 200)
        version = data["note"]["updated"]
        self.assertEqual((self.folder / f"{note_id}.md").read_text(encoding="utf-8"), "# かな\nfirst")

        status, data = self.call("PUT", url, {"body": "# かな\nsecond", "base": version})
        self.assertEqual(status, 200)
        status, data = self.call("GET", "/api/notes")
        self.assertEqual([n["body"] for n in data["notes"]], ["# かな\nsecond"])

        status, data = self.call("DELETE", url)
        self.assertEqual(status, 200)
        self.assertFalse((self.folder / f"{note_id}.md").exists())
        self.assertTrue((self.folder / ".trash" / f"{note_id}.md").exists())
        self.assertEqual(self.call("GET", "/api/notes")[1]["notes"], [])

    def test_conflict_when_changed_elsewhere(self):
        status, data = self.call("PUT", "/api/notes/a", {"body": "one", "base": None})
        version = data["note"]["updated"]
        import time
        time.sleep(0.01)
        (self.folder / "a.md").write_text("edited in another program", encoding="utf-8")
        os.utime(self.folder / "a.md")
        status, data = self.call("PUT", "/api/notes/a", {"body": "two", "base": version})
        self.assertEqual(status, 409)
        self.assertEqual(data["note"]["body"], "edited in another program")
        self.assertEqual((self.folder / "a.md").read_text(encoding="utf-8"), "edited in another program")
        # Saving a new note over an existing file is a conflict too.
        status, _ = self.call("PUT", "/api/notes/a", {"body": "three", "base": None})
        self.assertEqual(status, 409)

    def test_versions_survive_the_page(self):
        # JavaScript numbers are doubles, printed in their shortest form, as Python's repr does.
        for ns in (1797180298815123456, 1797180298999999999, 1797180300000000001):
            (self.folder / "a.md").write_text("x", encoding="utf-8")
            os.utime(self.folder / "a.md", ns=(ns, ns))
            sent = self.call("GET", "/api/notes")[1]["notes"][0]["updated"]
            back = int(Decimal(repr(float(sent))))
            self.assertEqual(self.call("PUT", "/api/notes/a", {"body": "y", "base": back})[0], 200)

    def test_ids_stay_inside_the_folder(self):
        for bad in ["..%2Fescape", "%2Etrash", "a%2Fb", ".hidden", "..", "x" * 130]:
            status, _ = self.call("PUT", "/api/notes/" + bad, {"body": "x", "base": None})
            self.assertEqual(status, 400, bad)
        self.assertEqual(list(self.folder.parent.glob("escape*")), [])

    def test_refuses_other_hosts_and_plain_writes(self):
        status, _ = self.call("GET", "/api/notes", host="evil.example:80")
        self.assertEqual(status, 403)
        status, _ = self.call("PUT", "/api/notes/a", {"body": "x", "base": None}, header=False)
        self.assertEqual(status, 403)
        self.assertFalse((self.folder / "a.md").exists())

    def test_images(self):
        def send(raw, path="/api/images", method="POST", header=True):
            c = http.client.HTTPConnection("127.0.0.1", self.port)
            c.request(method, path, body=raw, headers={"Host": f"127.0.0.1:{self.port}", **({"X-Notebook": "1"} if header else {})})
            r = c.getresponse()
            out = r.status, r.getheader("Content-Type"), r.read()
            c.close()
            return out
        png = b"\x89PNG\r\n\x1a\n" + b"x" * 50
        ref = json.loads(send(png)[2])["ref"]
        self.assertRegex(ref, r"^images/[0-9a-f]{32}\.png$")
        self.assertEqual(json.loads(send(png)[2])["ref"], ref)
        self.assertEqual((self.folder / ref).read_bytes(), png)
        self.assertEqual(send(None, f"/api/{ref}", "GET"), (200, "image/png", png))
        for bad in [b"<svg onload=alert(1)>", b"", b"GIF"]:
            self.assertEqual(send(bad)[0], 400)
        self.assertEqual(send(png, header=False)[0], 403)
        (self.folder / "secret.md").write_text("x", encoding="utf-8")
        for path in ["../secret.md", "..%2Fsecret.md", "nope.png", ""]:
            self.assertEqual(send(None, f"/api/images/{path}", "GET")[0], 404, path)

    def test_serves_the_page(self):
        status, raw = self.call("GET", "/")
        self.assertEqual(status, 200)
        self.assertIn(b"Notebook", raw)


if __name__ == "__main__":
    unittest.main()
