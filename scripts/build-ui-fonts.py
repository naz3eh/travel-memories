"""Reproduce OFL UI subsets; pip install fonttools brotli first.

Originals and licenses are preserved in design/reviews/v3/assets/licenses.
Only the approved italic 400/500, SOFT=100, WONK=0 instances are needed.
"""
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

root = Path(__file__).resolve().parents[1] / "public/fonts"
unicodes = subset.parse_unicodes("U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0300-036F,U+2000-206F,U+20AC,U+2122,U+2190-2199,U+2212,U+2215")
for original, output, family, italic in [
    ("fraunces-italic", "fraunces-italic-ui", "Travel Memories Serif UI", True),
    ("manrope", "manrope-latin", "Travel Memories Sans UI", False),
    ("mono", "mono-latin", "Travel Memories Mono UI", False),
]:
    font = TTFont(root / f"{original}.woff2")
    worker = subset.Subsetter()
    worker.populate(unicodes=unicodes)
    worker.subset(font)
    if italic:
        font = instantiateVariableFont(font, {"SOFT":100, "WONK":0, "wght":(400,500)}, inplace=True)
    # Respect reserved names on modified fonts. Keep copyright and OFL records.
    style = "Italic" if italic else "Regular"
    for record in font["name"].names:
        value = {1:family, 2:style, 3:f"{family}-{style}", 4:f"{family} {style}", 6:f"{family.replace(' ','')}-{style}", 16:family, 17:style}.get(record.nameID)
        if value is not None:
            record.string = value.encode(record.getEncoding())
    font.flavor = "woff2"
    font.save(root / f"{output}.woff2")

# The brand always uses this exact text and these fixed, approved axes.
# Do not preload a full variable italic alphabet just to paint the header.
font = TTFont(root / "fraunces-italic.woff2")
worker = subset.Subsetter()
worker.populate(text="Travel Memories")
worker.subset(font)
font = instantiateVariableFont(font, {"SOFT":100, "WONK":0, "wght":500, "opsz":24}, inplace=True)
family = "Travel Memories Wordmark"
for record in font["name"].names:
    value = {1:family, 2:"Italic", 3:"TravelMemoriesWordmark-Italic", 4:f"{family} Italic", 6:"TravelMemoriesWordmark-Italic", 16:family, 17:"Italic"}.get(record.nameID)
    if value is not None:
        record.string = value.encode(record.getEncoding())
font.flavor = "woff2"
font.save(root / "wordmark.woff2")
