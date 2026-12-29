"""Run: python3 -m unittest -v"""
import base64
import http.client
import json
import tempfile
import threading
import unittest
from pathlib import Path

import server

PNG = "data:image/png;base64," + base64.b64encode(server.PNG_SIGNATURE + b"rest of a png").decode()


class FolderTest(unittest.TestCase):
    def test_where_users_are_kept(self):
        with tempfile.TemporaryDirectory() as d:
            home = Path(d)
            mac = home / "Library/Application Support/Lobby/Users"
            self.assertEqual(server.default_dir("darwin", home), mac)
            self.assertEqual(server.default_dir("linux", home), home / ".local/share/Lobby/Users")
            self.assertEqual(server.default_dir("linux", home, "/data"), Path("/data/Lobby/Users"))
            mac.mkdir(parents=True)  # from before Linux had a place of its own
            self.assertEqual(server.default_dir("linux", home, "/data"), mac)


class ServerTest(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.folder = Path(self.dir.name)
        self.httpd = server.ThreadingHTTPServer(("127.0.0.1", 0), None)
        self.port = self.httpd.server_address[1]
        self.httpd.RequestHandlerClass = server.make_handler(server.Users(self.folder), self.port)
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()

    def tearDown(self):
        self.httpd.shutdown()
        self.httpd.server_close()
        self.dir.cleanup()

    def call(self, method, path, body=None, host=None, header=True):
        c = http.client.HTTPConnection("127.0.0.1", self.port)
        headers = {"Host": host or f"127.0.0.1:{self.port}", "Content-Type": "application/json"}
        if header:
            headers["X-Faces"] = "1"
        c.request(method, path, body=None if body is None else json.dumps(body), headers=headers)
        r = c.getresponse()
        raw = r.read()
        c.close()
        try:
            return r.status, json.loads(raw)
        except ValueError:
            return r.status, raw

    def test_create_save_list_delete(self):
        status, data = self.call("POST", "/api/users", {})
        self.assertEqual(status, 200)
        uid = data["id"]
        status, _ = self.call("PUT", f"/api/users/{uid}", {"face": {"name": "Kiko", "color": 3}, "icon": PNG})
        self.assertEqual(status, 200)
        self.assertEqual(json.loads((self.folder / f"{uid}.json").read_text())["name"], "Kiko")
        self.assertTrue((self.folder / f"{uid}.png").read_bytes().startswith(server.PNG_SIGNATURE))
        status, data = self.call("GET", "/api/users")
        self.assertEqual([u["face"]["name"] for u in data["users"]], ["Kiko"])
        status, _ = self.call("DELETE", f"/api/users/{uid}")
        self.assertEqual(status, 200)
        self.assertEqual(sorted(p.name for p in (self.folder / ".trash").iterdir()), [f"{uid}.json", f"{uid}.png"])
        self.assertEqual(self.call("GET", "/api/users")[1]["users"], [])

    def test_rejects_bad_input(self):
        cases = [
            ({"face": {"name": ""}, "icon": PNG}, "name"),
            ({"face": {"name": "x" * 31}, "icon": PNG}, "name"),
            ({"face": ["not", "an", "object"], "icon": PNG}, "object"),
            ({"face": {"name": "A"}, "icon": "data:image/png;base64,bm90IGEgcG5n"}, "PNG"),
            ({"face": {"name": "A"}, "icon": "data:image/svg+xml;base64,PHN2Zz4="}, "PNG"),
            ({"face": {"name": "A", "pad": "x" * 30000}, "icon": PNG}, "large"),
        ]
        for body, word in cases:
            status, data = self.call("PUT", "/api/users/0123abcd", body)
            self.assertEqual(status, 400, body)
            self.assertIn(word, data["error"])
        self.assertEqual(list(self.folder.glob("*")), [])

    def test_ids_stay_inside_the_folder(self):
        for bad in ["..%2Fx", "ABCDEF12", "abc", "0123abcd0", "%2E%2E"]:
            status, _ = self.call("PUT", f"/api/users/{bad}", {"face": {"name": "A"}, "icon": PNG})
            self.assertEqual(status, 400, bad)

    def test_refuses_other_hosts_and_plain_writes(self):
        self.assertEqual(self.call("GET", "/api/users", host="evil.example")[0], 403)
        self.assertEqual(self.call("PUT", "/api/users/0123abcd", {"face": {"name": "A"}, "icon": PNG}, header=False)[0], 403)
        self.assertEqual(list(self.folder.glob("*")), [])

    def test_serves_the_page(self):
        status, raw = self.call("GET", "/")
        self.assertEqual(status, 200)
        self.assertIn(b"Faces", raw)


if __name__ == "__main__":
    unittest.main()
