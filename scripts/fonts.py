# /// script
# requires-python = ">=3.10"
# dependencies = ["fonttools[woff]"]
# ///
"""Cut the three open fonts down to the characters the game uses.

    uv run scripts/fonts.py

Reads every character in src/ and index.html, downloads the full fonts once into .cache/fonts, and writes
small woff2 files plus fonts.css to src/assets/fonts. Run it again after adding Chinese text;
`npm test` fails if a character is missing.
"""
import pathlib
import re
import urllib.request

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
CACHE, OUT = ROOT / ".cache" / "fonts", ROOT / "src" / "assets" / "fonts"
GF = "https://raw.githubusercontent.com/google/fonts/main/ofl"
SOURCES = {
    "brush": f"{GF}/mashanzheng/MaShanZheng-Regular.ttf",
    "display": f"{GF}/rakkas/Rakkas-Regular.ttf",
    "text": "https://raw.githubusercontent.com/lxgw/LxgwWenKai/main/fonts/TTF/LXGWWenKai-Medium.ttf",
}
LATIN = "".join(map(chr, range(0x20, 0x7F))) + "·×–—‘’“”…→←↑↓≤≥%°"
CJK = re.compile(r"[\u3000-\u303f\u3400-\u9fff\uff00-\uffef]")


def used() -> tuple[set[str], set[str]]:
    """All CJK characters in the source, and those drawn as single brush marks (always needed, in both languages)."""
    text, marks = "", set()
    for f in [*ROOT.glob("src/**/*.ts"), ROOT / "index.html"]:
        s = f.read_text("utf8")
        text += s
        marks |= set("".join(re.findall(r"(?:glyph|mark): '([^']+)'", s)))
    for f in ROOT.glob("src/**/*.ts"):
        for m in re.findall(r"const (?:GLYPHS|MARKS) = '([^']+)'", f.read_text("utf8")):
            marks |= set(m)
    return set(CJK.findall(text)) | set("·…—“”‘’"), {c for c in marks if CJK.match(c)}


def source(name: str) -> pathlib.Path:
    f = CACHE / f"{name}.ttf"
    if not f.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        print("downloading", SOURCES[name])
        urllib.request.urlretrieve(SOURCES[name], f)
    return f


def cut(name: str, family: str, chars: set[str], out: str) -> str:
    opt = subset.Options(flavor="woff2", layout_features=["kern", "liga", "mark", "mkmk", "ccmp", "locl", "tnum", "lnum"], hinting=False, desubroutinize=True, notdef_outline=True)
    font = TTFont(source(name), recalcTimestamp=False)
    have = set(font.getBestCmap())
    keep = {c for c in chars if ord(c) in have}
    s = subset.Subsetter(opt)
    s.populate(text="".join(sorted(keep)))
    s.subset(font)
    # The licences reserve the original names for the original files, so the cut versions get their own.
    for rec in list(font["name"].names):
        if rec.nameID in (1, 4, 16):
            font["name"].setName(family, rec.nameID, rec.platformID, rec.platEncID, rec.langID)
        elif rec.nameID in (3, 6):
            font["name"].setName(family.replace(" ", ""), rec.nameID, rec.platformID, rec.platEncID, rec.langID)
    font.flavor = "woff2"
    font.save(OUT / out)
    codes = sorted(ord(c) for c in keep)
    ranges, a = [], None
    for i, c in enumerate(codes):
        if a is None:
            a = c
        if i + 1 == len(codes) or codes[i + 1] != c + 1:
            ranges.append(f"U+{a:X}" if a == c else f"U+{a:X}-{c:X}")
            a = None
    print(f"{out}: {len(keep)} characters, {(OUT / out).stat().st_size / 1024:.0f} KB, missing {''.join(sorted(chars - keep))!r}")
    return f"@font-face {{ font-family: '{family}'; src: url('./{out}') format('woff2'); font-display: swap; unicode-range: {', '.join(ranges)}; }}"


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    cjk, marks = used()
    css = [
        cut("display", "Vigil Display", set(LATIN), "display.woff2"),
        cut("brush", "Vigil Brush", marks, "brush-marks.woff2"),
        cut("brush", "Vigil Brush", cjk - marks, "brush.woff2"),
        cut("text", "Vigil Text", set(LATIN), "text-latin.woff2"),
        cut("text", "Vigil Text", cjk, "text.woff2"),
    ]
    (OUT / "fonts.css").write_text("/* Written by scripts/fonts.py */\n" + "\n".join(css) + "\n", "utf8")


main()
