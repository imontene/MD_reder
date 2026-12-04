#!/usr/bin/env python3
"""Build the Inter fonts mdrender ships, without their private-use code points.

Inter 4 maps 745 alternate glyphs (tabular figures, the `ss`/`cv` variants and others) to the
Unicode Private Use Area, U+E000–U+F8FF. When Chromium prints a PDF it writes, for each glyph,
the code point the font's cmap gives it, so a tabular "1" is written as U+E072 and only an
/ActualText span says it is "1". pdf.js (Firefox and many viewers) ignores /ActualText and
drops the private-use characters: the digits of every table came out as empty text.

Without those cmap entries Chromium writes the characters of the text instead, and the PDF says
"1". Nothing else changes: the glyphs and the OpenType features that reach them stay, so the
fonts look the same. Nobody types Inter's private-use code points; they are only a way to reach
the alternates, which `font-variant-numeric` and `font-feature-settings` reach anyway.

The sources are the files of the inter-ui npm package (a development dependency), checked
against the SHA-256 below; when inter-ui is updated, check the new release and update the
hashes on purpose. The fonts are written as woff2 to src/assets/fonts/inter/, next to the
licence (Inter has no Reserved Font Name, so the modified fonts keep the name).

Run by hand from the repository root, after `npm install`, when the fonts need rebuilding; the
build does not run it. It needs Python 3 with fontTools and brotli (`pip install fonttools
brotli`):

    python3 scripts/fonts/inter.py
"""

import hashlib
import sys
from pathlib import Path

from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "node_modules" / "inter-ui"
OUT = ROOT / "src" / "assets" / "fonts" / "inter"

SOURCES = {
    # inter-ui 4.1.1
    "web/Inter-Regular.woff2": "e06f6b1bc553aaea4e4668023ed0ab0a147129c3107f511bc7d03d361b0ae085",
    "web/Inter-Italic.woff2": "2d078cb3bc8f934740d53b39dd23b0678f2f97477e49ec785dd9d8acd8b96bfc",
    "web/Inter-SemiBold.woff2": "5cb7103e4e605989afebc03d989c79201e54b21b5183db33981f70db9178a301",
    "web/Inter-SemiBoldItalic.woff2": "5e2a2bc3b5b9af0644f005693b10499dab18065d6aedbf46c8b74ccede27daeb",
    "web/Inter-Bold.woff2": "fa888127b6da015b65569f0351f3b5c391ad928904951f1c20e9f8462a8d95ea",
    "web/Inter-BoldItalic.woff2": "4a10532d76c90c4597c0ad4bfc9284600e597d3012dd1ec16c1d44e0ad0058ab",
    "web/Inter-Light.woff2": "e111a1e2ad914ccda9179b95e83fb10234dd52a1932e0b93c480476227983fd9",
    "web/Inter-ExtraBold.woff2": "6f75025856f8db1b2186e9cb89be9de9894932c8b7b20f4df5e65916ff714e34",
    "LICENSE.txt": "cc36dd53b88f8c7f138b9708e0c4b598816e4e52c7e252859e67e1e7edbcf117",
}


def private_use(code_point: int) -> bool:
    return (
        0xE000 <= code_point <= 0xF8FF
        or 0xF0000 <= code_point <= 0xFFFFD
        or 0x100000 <= code_point <= 0x10FFFD
    )


def checked(name: str) -> Path:
    path = SOURCE / name
    if not path.exists():
        sys.exit(f"{path} is missing: run `npm install` first")
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    if digest != SOURCES[name]:
        sys.exit(f"{name}: SHA-256 {digest} does not match the expected {SOURCES[name]}")
    return path


def build(source: Path, out: Path) -> int:
    font = TTFont(source, recalcTimestamp=False)
    removed = 0
    for table in font["cmap"].tables:
        if not table.isUnicode():
            continue
        kept = {cp: glyph for cp, glyph in table.cmap.items() if not private_use(cp)}
        removed = max(removed, len(table.cmap) - len(kept))
        table.cmap = kept
    font.flavor = "woff2"
    font.save(out, reorderTables=False)
    return removed


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "OFL.txt").write_bytes(checked("LICENSE.txt").read_bytes())
    for name in SOURCES:
        if not name.endswith(".woff2"):
            continue
        out = OUT / Path(name).name
        removed = build(checked(name), out)
        print(f"{out.relative_to(ROOT)}  {out.stat().st_size:>7} bytes, {removed} code points removed")


if __name__ == "__main__":
    main()
