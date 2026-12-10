"""Find every file the live pages actually use (follows links, assets, JS/CSS refs)."""
import re, os, json, sys
from urllib.parse import urlparse, unquote

D = "/Users/mistrba/MIKODES-BRAIN/DESIGN"
HOME, ML = f"{D}/mikodes-home-2026-12", f"{D}/mega-landings"
PORTS = {9217: HOME, 9231: ML}
STARTS = [(HOME, "final.html")] + [(ML, p) for p in (
    "chain/index.html", "connect/index.html", "agent/index.html",
    "dashboard/index.html", "pricing.html", "start.html")]

EXT = r"(?:html?|css|js|mjs|json|png|jpe?g|webp|avif|gif|svg|ico|glb|gltf|bin|hdr|exr|ktx2|mp4|webm|mov|mp3|wav|ogg|woff2?|ttf|otf|txt|xml|webmanifest|wasm|vtt)"
PATTERNS = [
    re.compile(r"""(?:src|href|poster|data-[\w-]+|srcset|action)\s*=\s*["']([^"']+)["']""", re.I),
    re.compile(r"""url\(\s*["']?([^"')]+)["']?\s*\)""", re.I),
    re.compile(r"""["'`]([^"'`\s<>]+?\.""" + EXT + r""")(?:[?#][^"'`]*)?["'`]""", re.I),
    re.compile(r"""["'`](\.{0,2}/?[\w./-]+/)["'`]"""),  # directory links like "../chain/"
]
TEXT = (".html", ".htm", ".css", ".js", ".mjs", ".json", ".svg", ".webmanifest")
used, missing = {}, set()

def site_root(real):
    for r in (HOME, ML):
        if real.startswith(r + "/"):
            return r
    return None

def resolve(root, cur_dir, ref):
    ref = ref.strip().split(" ")[0]
    if not ref or ref.startswith(("data:", "blob:", "mailto:", "tel:", "javascript:", "#", "{", "$")):
        return None
    u = urlparse(ref)
    if u.scheme or ref.startswith("//"):
        if u.hostname in ("localhost", "127.0.0.1") and u.port in PORTS:
            return os.path.join(PORTS[u.port], unquote(u.path).lstrip("/"))
        return None
    p = unquote(u.path)
    if not p:
        return None
    if p.startswith("/"):
        return os.path.join(root, p.lstrip("/"))
    return os.path.join(cur_dir, p)

def add(path, src):
    path = os.path.normpath(path)
    if os.path.isdir(path):
        path = os.path.join(path, "index.html")
    elif not re.search(r"\." + EXT + "$", path, re.I):
        return
    if not os.path.isfile(path):
        if re.search(r"\." + EXT + "$", path, re.I):
            missing.add((os.path.relpath(path, D), src))
        return
    real = os.path.realpath(path)
    # case-normalise (macOS is case-insensitive): use on-disk name
    root = site_root(real)
    if root is None or real in used:
        return
    used[real] = src
    if real.endswith(TEXT):
        txt = open(real, encoding="utf-8", errors="ignore").read()
        cur_dir = os.path.dirname(path)  # keep symlinked path for relative resolution
        for pat in PATTERNS:
            for m in pat.finditer(txt):
                for part in m.group(1).split(","):
                    r = resolve(root, cur_dir, part)
                    if r:
                        add(r, os.path.relpath(real, D))

def ondisk_case(p):
    """Return path with real on-disk casing."""
    parts, cur = os.path.relpath(p, "/").split("/"), "/"
    for part in parts:
        names = os.listdir(cur)
        match = next((n for n in names if n == part), None) or next((n for n in names if n.lower() == part.lower()), part)
        cur = os.path.join(cur, match)
    return cur

for root, s in STARTS:
    add(os.path.join(root, s), "ROOT")

files = sorted({ondisk_case(f) for f in used})
if __name__ == "__main__":
    json.dump(files, open(sys.argv[1] if len(sys.argv) > 1 else "/dev/stdout", "w"), indent=1)
    tot = sum(os.path.getsize(f) for f in files)
    print("files", len(files), "MB", round(tot / 1e6, 1), file=sys.stderr)
    for m in sorted(missing):
        print("MISSING", m, file=sys.stderr)
