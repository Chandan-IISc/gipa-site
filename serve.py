#!/usr/bin/env python3
"""Local web server for the GIPA site.

    python3 serve.py                 # http://localhost:8000
    python3 serve.py 8080            # another port
    python3 serve.py --no-refresh    # do not update the Lecture library

Same as `python3 -m http.server`, but it tells the browser not to cache files,
so edits to the pages or data/events.json show up on a normal refresh.

It also keeps the Lecture library (Resources > YouTube Channel) up to date: while the site is being
served, once the library file is more than 20 hours old, it runs tools/lectures/update.sh in the
background (new videos from the GIPA Live Events channel are sorted into the library). If that fails
(no internet, say) it tries again 3 hours later. Progress is written to tools/lectures/out/daily.log.
"""
import functools
import http.server
import os
import subprocess
import sys
import threading
import time

ARGS = [a for a in sys.argv[1:] if not a.startswith("--")]
PORT = int(ARGS[0]) if ARGS else 8000
ROOT = os.path.dirname(os.path.abspath(__file__))
LECTURES = os.path.join(ROOT, "tools", "lectures")
LECTURE_DATA = os.path.join(ROOT, "data", "lectures", "lectures-data.json")
REFRESH_AFTER = 20 * 3600      # seconds: refresh when the library file is older than this
RETRY_AFTER = 3 * 3600         # seconds to wait after a failed attempt


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


def keep_lectures_fresh():
    """Runs in the background for as long as the server runs."""
    last_try = 0.0
    while True:
        try:
            age = time.time() - os.path.getmtime(LECTURE_DATA) if os.path.exists(LECTURE_DATA) else float("inf")
            if age > REFRESH_AFTER and time.time() - last_try > RETRY_AFTER:
                last_try = time.time()
                os.makedirs(os.path.join(LECTURES, "out"), exist_ok=True)
                with open(os.path.join(LECTURES, "out", "daily.log"), "a", encoding="utf-8") as log:
                    log.write("\n=== %s  refresh started\n" % time.strftime("%Y-%m-%d %H:%M:%S"))
                    log.flush()
                    print("Lecture library: refreshing from YouTube in the background (a few minutes)...")
                    rc = subprocess.run(["bash", os.path.join(LECTURES, "update.sh")], cwd=LECTURES,
                                        stdout=log, stderr=subprocess.STDOUT).returncode
                    log.write("=== %s  finished with code %d\n" % (time.strftime("%Y-%m-%d %H:%M:%S"), rc))
                print("Lecture library: refreshed." if rc == 0 else
                      "Lecture library: refresh failed (see tools/lectures/out/daily.log); will try again later.")
        except Exception as exc:                      # never let the refresh take the server down
            print("Lecture library refresh problem:", exc)
        time.sleep(1800)


if __name__ == "__main__":
    if "--no-refresh" not in sys.argv and os.path.isdir(LECTURES):
        threading.Thread(target=keep_lectures_fresh, daemon=True).start()
    handler = functools.partial(NoCacheHandler, directory=ROOT)
    with http.server.ThreadingHTTPServer(("127.0.0.1", PORT), handler) as httpd:
        print(f"GIPA site running at http://localhost:{PORT}  (Ctrl+C to stop)")
        httpd.serve_forever()
