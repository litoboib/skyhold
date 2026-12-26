#!/usr/bin/env python3
"""Trims the game's three fonts to what the game can show, so the single file carries less.

    pip install fonttools brotli
    python3 scripts/fonts.py

Reads the fonts as they were downloaded (art/fonts/*.woff2, never packed into the game) and
writes the trimmed ones the game uses (assets/fonts/*.woff2; the licence files beside them stay).
Run it again after adding wording with a new letter or sign: tests/rules/fonts.test.js fails
until then.

What is kept:
- the Latin letters, digits and signs of Western European writing (a player may type any name:
  one in another alphabet is drawn in the phone's own font, as it always was);
- every other character of the game's own files (js/, css/, index.html) that the font can draw;
- kerning, ligatures and the placing of accents.
What goes: fractions written small (the game sets none), and characters no screen of the game
can show (loose accents, a few signs). The instructions for sharpening letters on low-resolution
screens stay, for the letters kept: where they are used they also set how wide a letter is.
"""
import glob
import os
import sys

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FULL = os.path.join(ROOT, 'art', 'fonts')
OUT = os.path.join(ROOT, 'assets', 'fonts')

# Always kept, whatever the wording says today (tests/rules/fonts.test.js holds the same list).
ALWAYS = (
    list(range(0x20, 0x7F))  # plain letters, digits and signs
    + list(range(0xA0, 0x100))  # accented letters of Western Europe, × ·
    + [0x131, 0x152, 0x153, 0x2C6, 0x2DA, 0x2DC]  # ı Œ œ ˆ ˚ ˜
    + [0x2013, 0x2014, 0x2018, 0x2019, 0x201A, 0x201C, 0x201D, 0x201E]  # – — ‘ ’ ‚ “ ” „
    + [0x2022, 0x2026, 0x2039, 0x203A, 0x2044, 0x20AC, 0x2122, 0x2212]  # • … ‹ › ⁄ € ™ −
)
FEATURES = ['kern', 'mark', 'mkmk', 'liga', 'calt', 'ccmp', 'locl']


def game_characters():
    """Every character in the game's own files (the packed 3D art has none of its own)."""
    files = glob.glob(os.path.join(ROOT, 'js', '*.js'))
    files += glob.glob(os.path.join(ROOT, 'css', '**', '*.css'), recursive=True)
    files.append(os.path.join(ROOT, 'index.html'))
    chars = set()
    for f in files:
        if os.path.basename(f) == 'assets3d.js':
            continue
        with open(f, encoding='utf8') as fh:
            chars.update(ord(c) for c in fh.read())
    return chars


def main():
    keep = set(ALWAYS) | game_characters()
    fonts = sorted(glob.glob(os.path.join(FULL, '*.woff2')))
    if not fonts:
        sys.exit('No fonts in art/fonts')
    for src in fonts:
        name = os.path.basename(src)
        font = TTFont(src, recalcTimestamp=False)  # the same font in, the same file out
        has = set(font.getBestCmap())
        missing = [c for c in ALWAYS if c not in has]
        if missing:
            sys.exit('%s cannot draw %s' % (name, ' '.join('U+%04X' % c for c in missing)))
        options = subset.Options()
        options.flavor = 'woff2'
        options.layout_features = FEATURES
        # (Kept: without them GitHub's machines, and Windows, set every letter a little wider, and
        # lines that fitted wrapped: a bar before a defense grew a fourth line.)
        options.hinting = True
        options.notdef_outline = True
        sub = subset.Subsetter(options)
        sub.populate(unicodes=sorted(keep & has))
        sub.subset(font)
        out = os.path.join(OUT, name)
        font.save(out)
        print(
            '%s: %d characters, %.1f KB (was %.1f KB)'
            % (name, len(keep & has), os.path.getsize(out) / 1024, os.path.getsize(src) / 1024)
        )


if __name__ == '__main__':
    main()
