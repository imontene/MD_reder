#!/usr/bin/env python3
"""Build the static Literata fonts of the popular_science theme.

Literata ships as two variable fonts (upright and italic, axes opsz and wght). Chromium embeds
variable fonts in PDFs as Type 3 fonts, so the theme uses static instances instead. They are
taken from the Google Fonts originals, which keep the small caps (smcp, c2sc) and old-style
figures (onum) that the Fontsource packages drop.

Each instance is cut at one optical size and weight, renamed so that the PDF lists it by its
role (e.g. "LiterataText-SemiBold"), subset to Latin, Greek and common symbols with every
OpenType layout feature kept, and written as woff2 to src/assets/fonts/literata/, next to the
license (Literata has no Reserved Font Name, so the modified fonts may keep the name).

Run by hand from the repository root when the fonts need rebuilding; the build does not run
it. It needs Python 3 with fontTools and brotli (`pip install fonttools brotli`):

    python3 scripts/fonts/literata.py

The downloads are checked against the SHA-256 below; when Google Fonts updates Literata, check
the new release and update the hashes on purpose.
"""

import hashlib
import sys
import tempfile
import urllib.request
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

BASE = "https://raw.githubusercontent.com/google/fonts/main/ofl/literata/"
SOURCES = {
    # Literata 3.103
    "Literata[opsz,wght].ttf": "b41138c9373112f32abb589cc22e8674b06ed4048b0c513be922bdd26f274440",
    "Literata-Italic[opsz,wght].ttf": "d483dfaeba9cbf4ce71d32a52ee65df82f7e35b15fff8d1011cdb242d1fcd465",
    "OFL.txt": "8742963604cd89dc81437811a850018fc03b2bfad686d7422c8235967c87614e",
}

# (output file, source, optical size, weight, family, style)
INSTANCES = [
    ("literata-text-400", "Literata[opsz,wght].ttf", 12, 400, "Literata Text", "Regular"),
    ("literata-text-400i", "Literata-Italic[opsz,wght].ttf", 12, 400, "Literata Text", "Italic"),
    ("literata-text-600", "Literata[opsz,wght].ttf", 12, 600, "Literata Text", "SemiBold"),
    ("literata-text-600i", "Literata-Italic[opsz,wght].ttf", 12, 600, "Literata Text", "SemiBold Italic"),
    ("literata-small-400", "Literata[opsz,wght].ttf", 9, 400, "Literata Small", "Regular"),
    ("literata-small-400i", "Literata-Italic[opsz,wght].ttf", 9, 400, "Literata Small", "Italic"),
    ("literata-display-600", "Literata[opsz,wght].ttf", 72, 600, "Literata Display", "SemiBold"),
    ("literata-display-400i", "Literata-Italic[opsz,wght].ttf", 30, 400, "Literata Display", "Italic"),
]

# Basic Latin to Latin Extended-B, combining marks, Greek, Latin Extended Additional, general
# punctuation, super- and subscripts, currency, letterlike symbols, number forms, arrows,
# mathematical operators and geometric shapes.
UNICODES = (
    "U+0000-024F,U+0300-036F,U+0370-03FF,U+1E00-1EFF,U+2000-206F,U+2070-209F,U+20A0-20CF,"
    "U+2100-214F,U+2150-218F,U+2190-21FF,U+2200-22FF,U+25A0-25FF"
)

OUT = Path(__file__).resolve().parents[2] / "src" / "assets" / "fonts" / "literata"


def download(name: str, folder: Path) -> Path:
    target = folder / name
    url = BASE + urllib.request.quote(name)
    with urllib.request.urlopen(url, timeout=120) as response:
        target.write_bytes(response.read())
    digest = hashlib.sha256(target.read_bytes()).hexdigest()
    if digest != SOURCES[name]:
        sys.exit(f"{name}: SHA-256 {digest} does not match the expected {SOURCES[name]}")
    return target


def rename(font: TTFont, family: str, style: str) -> None:
    """Family "Literata Text", style "SemiBold" → PostScript name "LiterataText-SemiBold"."""
    name = font["name"]
    full = f"{family} {style}"
    postscript = f"{family.replace(' ', '')}-{style.replace(' ', '')}"
    for record_id in (1, 2, 3, 4, 6, 16, 17):
        name.removeNames(nameID=record_id)
    version = name.getDebugName(5) or ""
    for record_id, value in (
        (1, family),
        (2, style),
        (3, f"{version};{postscript}"),
        (4, full),
        (6, postscript),
    ):
        name.setName(value, record_id, 3, 1, 0x409)
    # The instancer keeps the variable font's REGULAR bit, wrong for the other styles.
    os2 = font["OS/2"]
    os2.fsSelection = os2.fsSelection | 0x40 if style == "Regular" else os2.fsSelection & ~0x40


def build(source: Path, out: Path, opsz: int, wght: int, family: str, style: str) -> None:
    font = TTFont(source, recalcTimestamp=False)
    font = instancer.instantiateVariableFont(font, {"opsz": opsz, "wght": wght})
    rename(font, family, style)
    options = subset.Options()
    options.layout_features = ["*"]
    options.flavor = "woff2"
    options.name_IDs = ["*"]
    options.notdef_outline = True
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=subset.parse_unicodes(UNICODES))
    subsetter.subset(font)
    font.flavor = "woff2"
    font.save(out, reorderTables=False)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        folder = Path(tmp)
        sources = {name: download(name, folder) for name in SOURCES}
        (OUT / "OFL.txt").write_bytes(sources["OFL.txt"].read_bytes())
        for file, source, opsz, wght, family, style in INSTANCES:
            out = OUT / f"{file}.woff2"
            build(sources[source], out, opsz, wght, family, style)
            print(f"{out.relative_to(OUT.parents[3])}  {out.stat().st_size:>7} bytes")


if __name__ == "__main__":
    main()
