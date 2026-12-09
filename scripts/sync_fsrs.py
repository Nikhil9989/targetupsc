#!/usr/bin/env python3
"""Copy the shared FSRS scheduler (prototype/shared/fsrs.js) into every screen that schedules hub-deck cards.

Each screen holds the block between /* fsrs:begin and /* fsrs:end */ so it still works as one file.
  python3 scripts/sync_fsrs.py          write the master copy into the screens
  python3 scripts/sync_fsrs.py --check  fail (exit 1) if any screen's copy differs (CI)
"""
import re, sys, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
MASTER = ROOT / "prototype/shared/fsrs.js"
SCREENS = ["today-hub.html", "light-day.html", "revision-deck.html"]
BLOCK = re.compile(r"/\* fsrs:begin.*?/\* fsrs:end \*/", re.S)

def main():
    check = "--check" in sys.argv
    master = MASTER.read_text().strip()
    bad = []
    for name in SCREENS:
        p = ROOT / "prototype/screens" / name
        s = p.read_text()
        found = BLOCK.findall(s)
        if len(found) != 1:
            bad.append(f"{name}: expected one fsrs block, found {len(found)}"); continue
        if found[0] == master: continue
        if check: bad.append(f"{name}: FSRS copy differs from prototype/shared/fsrs.js (run scripts/sync_fsrs.py)")
        else: p.write_text(s.replace(found[0], master)); print("updated", name)
    if bad:
        print("\n".join(bad)); sys.exit(1)
    print(f"FSRS scheduler in sync: {len(SCREENS)} screens")

if __name__ == "__main__":
    main()
