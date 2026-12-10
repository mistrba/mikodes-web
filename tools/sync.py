"""Mirror only the files the live pages use from MIKODES-BRAIN/DESIGN into this repo.

Run:  python3 tools/sync.py        (then git add -A && git commit)
Sources stay in MIKODES-BRAIN/DESIGN (that is where the local servers 9217/9231 serve from).
"""
import os, shutil, sys

sys.path.insert(0, os.path.dirname(__file__))
import crawl  # noqa: E402  (crawls on import)

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAP = {crawl.HOME: "home", crawl.ML: "mega-landings"}
# loaded via JS template strings the crawler cannot expand, plus the scripts that rebuild them
EXTRA_DIRS = [f"{crawl.HOME}/assets/home/cards", f"{crawl.HOME}/assets/work"]
EXTRA_FILES = [f"{crawl.HOME}/tools/capture_cards.py", f"{crawl.HOME}/tools/capture_cards2.py",
               f"{crawl.ML}/_kit/tools/qa.py", f"{crawl.ML}/_kit/tools/screen.py",
               f"{crawl.ML}/_kit/tools/shoot.py"]

files = set(crawl.files) | {f for f in EXTRA_FILES if os.path.isfile(f)}
for d in EXTRA_DIRS:
    files |= {os.path.join(d, n) for n in os.listdir(d) if not n.startswith(".")}

want = {}
for f in files:
    for src, dst in MAP.items():
        if f.startswith(src + "/"):
            want[os.path.join(REPO, dst, os.path.relpath(f, src))] = f

for dst, src in want.items():
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    if not os.path.exists(dst) or os.path.getmtime(src) != os.path.getmtime(dst) or os.path.getsize(src) != os.path.getsize(dst):
        shutil.copy2(src, dst)

removed = 0
for top in MAP.values():
    for dp, _, fns in os.walk(os.path.join(REPO, top)):
        for n in fns:
            p = os.path.join(dp, n)
            if p not in want and not os.path.islink(p):
                os.remove(p); removed += 1

link = os.path.join(REPO, "home", "mega-landings")  # final.html links to mega-landings/...
if not os.path.islink(link):
    os.symlink("../mega-landings", link)

print(f"synced {len(want)} files, removed {removed}")
