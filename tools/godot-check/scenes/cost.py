"""How many dots the 3D views paint for one picture, in whole screens (cost.gd says where and of what). The same every time.
From the repository's root, on Linux without a graphics chip (Mesa draws, and counts):
    python3 tools/godot-check/scenes/cost.py [at=fields,wood,goblins,street] [spots=n] [parts=1] [game=godot]
GODOT=/path/to/godot if it is not called godot."""

import os
import subprocess
import sys
import tempfile

SCREEN = 933 * 704

said = [a for a in sys.argv[1:] if not a.startswith("game=")]
game = ([a[5:] for a in sys.argv[1:] if a.startswith("game=")] or ["godot"])[0]
with tempfile.TemporaryDirectory() as hud:
    names = {"GALLIUM_HUD": "ps-invocations", "GALLIUM_HUD_PERIOD": "0", "GALLIUM_HUD_VISIBLE": "false"}
    log = subprocess.run(
        ["xvfb-run", "-a", "-s", "-screen 0 1000x720x24", os.environ.get("GODOT", "godot"), "--path", game]
        + ["-s", "../tools/godot-check/scenes/cost.gd", "--resolution", "933x704", "--audio-driver", "Dummy"]
        + ["--rendering-driver", "opengl3", "--", "size=933x704", "dots=1", *said],
        env={**os.environ, **names, "GALLIUM_HUD_DUMP_DIR": hud},
        capture_output=True,
        text=True,
    ).stdout
    counts = [int(n) for n in open(os.path.join(hud, "ps_invocations")).read().split()]

# Each part of a place was drawn as pictures of nothing, then of itself; a long run of nothing ends a place.
places, now, run = [], [], 0
for i, n in enumerate(counts):
    run += 1
    if i + 1 == len(counts) or counts[i + 1] != n:
        if run > 500:
            places.append(now)
            now = []
        elif run >= 2:
            now.append(n / SCREEN)
        run = 0

parts = {}
for line in log.splitlines():
    if line.startswith("DOTS "):
        place, part = line[5:].split("],", 1)
        parts.setdefault(place + "]", []).append(part)
if not parts:
    sys.exit(log)
for (place, names), found in zip(parts.items(), places):
    found = found[: len(found) - len(found) % 2][-2 * len(names) :]
    if len(found) < 2 * len(names):
        sys.exit("%s: %d counts for %d parts" % (place, len(found), len(names)))
    whole = found[1]
    print("%s: %.2f screens" % (place, whole))
    for i, part in enumerate(names[1:], 1):
        print("    %-40s %+.2f" % (part, whole - found[2 * i + 1]))
