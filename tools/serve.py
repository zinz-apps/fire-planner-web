#!/usr/bin/env python3
"""A small server for trying the app on this computer:  python3 tools/serve.py [port] [--wifi]

Unlike the plain one, it tells the browser never to keep old copies of the files,
so every change shows at the next reload. With --wifi other devices on the same
Wi-Fi (a phone) can open it too; without it, only this computer can.
"""
import http.server, os, sys

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
port = next((int(a) for a in sys.argv[1:] if a.isdigit()), 8123)
host = "0.0.0.0" if "--wifi" in sys.argv else "127.0.0.1"


class Fresh(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


print(f"FIRE Planner Web on http://{'<this computer>' if host == '0.0.0.0' else 'localhost'}:{port}/")
http.server.ThreadingHTTPServer((host, port), Fresh).serve_forever()
