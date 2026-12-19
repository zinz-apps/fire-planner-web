#!/usr/bin/env python3
"""Writes sw.js: the list of files the app keeps on the device so it works offline.

Run it after ANY change to the app's files and before publishing:
    python3 tools/make-offline.py
With --check it changes nothing and only says whether sw.js is up to date (tests/run.sh uses it).
"""
import hashlib, os, sys

root = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
folders = ["css", "js", "icons"]
files = ["index.html", "manifest.webmanifest"]
for folder in folders:
    for base, _, names in os.walk(os.path.join(root, folder)):
        for name in names:
            if not name.startswith("."):
                files.append(os.path.relpath(os.path.join(base, name), root).replace(os.sep, "/"))
files.sort()

# The version is a fingerprint of the contents: any change to any file gives a new one,
# and a new one is what makes devices fetch the app again.
digest = hashlib.sha256()
for name in files:
    digest.update(name.encode())
    digest.update(open(os.path.join(root, name), "rb").read())
version = digest.hexdigest()[:12]

listing = ",\n".join(f"  './{name}'" for name in ["."] + files).replace("'./.'", "'./'")
text = f"""// Made by tools/make-offline.py. Do not edit by hand: run that script again instead.
//
// Keeps a copy of the whole app on the device, so it opens with no connection.
// The copy is replaced as one piece whenever VERSION changes, never file by file.
const VERSION = '{version}';
const CACHE = `fire-planner-${{VERSION}}`;
const FILES = [
{listing},
];

self.addEventListener('install', (event) => {{
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
}});

self.addEventListener('activate', (event) => {{
  // Older copies of the app go; nothing else on the device is touched (the plan lives elsewhere).
  event.waitUntil(caches.keys()
    .then((names) => Promise.all(names.filter((name) => name.startsWith('fire-planner-') && name !== CACHE).map((name) => caches.delete(name))))
    .then(() => self.clients.claim()));
}});

self.addEventListener('fetch', (event) => {{
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  // The device's copy first; the network only for what is not in it.
  event.respondWith(caches.open(CACHE).then(async (cache) => {{
    const kept = await cache.match(request, {{ ignoreSearch: true }});
    if (kept) return kept;
    try {{
      return await fetch(request);
    }} catch (error) {{
      if (request.mode === 'navigate') return (await cache.match('./')) ?? Response.error();
      throw error;
    }}
  }}));
}});
"""

target = os.path.join(root, "sw.js")
current = open(target).read() if os.path.exists(target) else ""
if "--check" in sys.argv:
    if current != text:
        print("sw.js is OUT OF DATE: run  python3 tools/make-offline.py")
        sys.exit(1)
    print(f"sw.js is up to date ({len(files)} files, version {version})")
else:
    open(target, "w").write(text)
    print(f"sw.js written: {len(files)} files, version {version}")
