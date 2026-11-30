#!/usr/bin/env python3
"""Phase 1 design assets, not production UI. Deterministic, original SVG art."""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import random
from html import escape
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "exports"
INKS = {"red": "#984737", "blue": "#294D69", "purple": "#68506F", "green": "#3D6253"}
PAPER, TEXT, MUTED, RULE = "#F3EBDD", "#182F3B", "#685F53", "#CFC4B2"
FONTS = {
    "mono": "/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Regular.ttf",
    "bold": "/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Bold.ttf",
    "serif": "/usr/share/fonts/truetype/freefont/FreeSerif.ttf",
    "italic": "/usr/share/fonts/truetype/freefont/FreeSerifItalic.ttf",
}
FONT_NAMES = {"mono": "JetBrains Mono", "bold": "JetBrains Mono", "serif": "FreeSerif", "italic": "FreeSerif"}
FONT_CACHE = {}

SAMPLES = [
    dict(id="01-japan", country="JAPAN", iso="JP", port="TOKYO HANEDA", code="HND", date="12 APR 2025", direction="entry", shape="circle", ink="red", border="double", rotation=-5),
    dict(id="02-portugal", country="PORTUGAL", iso="PT", port="LISBON", code="LIS", date="26 MAY 2025", direction="exit", shape="rectangle", ink="blue", border="open", rotation=3),
    dict(id="03-nepal", country="NEPAL", iso="NP", port="KATHMANDU", code="KTM", date="08 OCT 2024", direction="entry", shape="triangle", ink="purple", border="double", rotation=-3),
    dict(id="04-morocco", country="MOROCCO", iso="MA", port="MARRAKECH", code="RAK", date="19 FEB 2025", direction="entry", shape="oval", ink="green", border="dashed", rotation=4),
    dict(id="05-iceland", country="ICELAND", iso="IS", port="KEFLAVIK", code="KEF", date="03 MAR 2025", direction="entry", shape="hexagon", ink="blue", border="double", rotation=-4),
    dict(id="06-singapore", country="SINGAPORE", iso="SG", port="CHANGI", code="SIN", date="22 JUN 2025", direction="exit", shape="ticket", ink="red", border="perforated", rotation=3),
    dict(id="07-indonesia", country="INDONESIA", iso="ID", port="DENPASAR", code="DPS", date="14 JUL 2025", direction="entry", shape="circle", ink="green", border="dotted", rotation=4),
    dict(id="08-italy", country="ITALY", iso="IT", port="ROME FIUMICINO", code="FCO", date="06 SEP 2024", direction="entry", shape="rectangle", ink="purple", border="double", rotation=-4),
    dict(id="09-peru", country="PERU", iso="PE", port="CUSCO", code="CUZ", date="21 AUG 2025", direction="exit", shape="triangle", ink="red", border="dashed", rotation=3),
    dict(id="10-norway", country="NORWAY", iso="NO", port="OSLO", code="OSL", date="17 JAN 2025", direction="exit", shape="oval", ink="purple", border="double", rotation=-3),
    dict(id="11-kenya", country="KENYA", iso="KE", port="NAIROBI", code="NBO", date="09 NOV 2024", direction="entry", shape="hexagon", ink="green", border="dashed", rotation=5),
    dict(id="12-turkiye", country="TURKIYE", iso="TR", port="ISTANBUL", code="IST", date="30 MAY 2025", direction="entry", shape="ticket", ink="blue", border="perforated", rotation=-3),
]


def font(kind):
    if kind not in FONT_CACHE:
        f = TTFont(FONTS[kind])
        FONT_CACHE[kind] = (f, f.getGlyphSet(), f.getBestCmap(), f["head"].unitsPerEm)
    return FONT_CACHE[kind]


def text(value, x, y, size, color=TEXT, kind="mono", anchor="middle", tracking=0, editable=False):
    """Use actual font advances; paths avoid missing-font problems in Figma."""
    f, glyphs, cmap, units = font(kind)
    scale = size / units
    width = sum(f["hmtx"][cmap.get(ord(c), ".notdef")][0] * scale for c in value) + max(0, len(value) - 1) * tracking
    start = x - (width / 2 if anchor == "middle" else width if anchor == "end" else 0)
    if editable:
        weight = ' font-weight="700"' if kind == "bold" else ""
        style = ' font-style="italic"' if kind == "italic" else ""
        return f'<text x="{x}" y="{y}" font-family="{FONT_NAMES[kind]}" font-size="{size}" fill="{color}" text-anchor="{anchor}" letter-spacing="{tracking}"{weight}{style}>{escape(value)}</text>'
    parts = [f'<g aria-label="{escape(value)}" fill="{color}">']
    for c in value:
        name = cmap.get(ord(c), ".notdef")
        pen = SVGPathPen(glyphs)
        glyphs[name].draw(pen)
        if pen.getCommands():
            parts.append(f'<path d="{pen.getCommands()}" transform="translate({start:.4f} {y}) scale({scale:.7f} {-scale:.7f})"/>')
        start += f["hmtx"][name][0] * scale + tracking
    return "".join(parts) + "</g>"


def line(x1, y1, x2, y2, color, width=1, dash=None):
    d = f' stroke-dasharray="{dash}"' if dash else ""
    return f'<path d="M{x1} {y1} L{x2} {y2}" fill="none" stroke="{color}" stroke-width="{width}"{d}/>'


def shape(name, inset, color, width=2, dash=None):
    d = f' stroke-dasharray="{dash}"' if dash else ""
    attrs = f'fill="none" stroke="{color}" stroke-width="{width}" stroke-linejoin="round" stroke-linecap="round"{d}'
    if name == "circle":
        return f'<circle cx="180" cy="150" r="{128-inset}" {attrs}/>'
    if name == "oval":
        return f'<ellipse cx="180" cy="150" rx="{164-inset}" ry="{112-inset}" {attrs}/>'
    if name == "rectangle":
        return f'<rect x="{20+inset}" y="{41+inset}" width="{320-2*inset}" height="{218-2*inset}" rx="{3+inset/4}" {attrs}/>'
    if name == "triangle":
        # Flattened apex and generous lower half: not any official stamp outline.
        return f'<path d="M180 {15+inset} L{343-inset} {277-inset} H{17+inset} Z" {attrs}/>'
    if name == "hexagon":
        return f'<path d="M{100+inset/2} {23+inset} H{260-inset/2} L{338-inset} 150 L{260-inset/2} {277-inset} H{100+inset/2} L{22+inset} 150 Z" {attrs}/>'
    if name == "ticket":
        return f'<path d="M{40+inset} {35+inset} H{320-inset} L{340-inset} {55+inset} V{245-inset} L{320-inset} {265-inset} H{40+inset} L{20+inset} {245-inset} V{55+inset} Z" {attrs}/>'
    raise ValueError(name)


def direction_mark(direction, x, y, color):
    """Opposite arrows and written labels; never rely on ink color."""
    if direction == "entry":
        path = f'M{x-15} {y} h29 m-7 -6 l7 6 -7 6 M{x+19} {y-10} v20'
    else:
        path = f'M{x+15} {y} h-29 m7 -6 l-7 6 7 6 M{x+19} {y-10} v20'
    return f'<path d="{path}" fill="none" stroke="{color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'


def route(x, y, color, width=80):
    return f'<g fill="none" stroke="{color}" stroke-width="1.4"><path d="M{x-width/2} {y} Q{x} {y-26} {x+width/2} {y}" stroke-dasharray="2 4"/><circle cx="{x-width/2}" cy="{y}" r="2.8"/><circle cx="{x+width/2}" cy="{y}" r="2.8"/></g>'


def stamp(s, editable=False, worn=True):
    c = INKS[s["ink"]]
    sid = s["id"]
    e = lambda v, x, y, z, **kw: text(v, x, y, z, c, editable=editable, **kw)
    name, border = s["shape"], s["border"]
    dash = "6 4" if border == "dashed" else "0.1 5" if border == "dotted" else None
    parts = [f'<g id="stamp-{sid}" aria-label="Illustrated travel memory: {s["country"]}, {s["port"]}, {s["date"]}, {s["direction"]}">']
    parts.append(f'<g id="border-{sid}">')
    parts.append(shape(name, 0, c, 2.8, dash))
    parts.append(shape(name, 7, c, 0.85, "2 3" if border == "perforated" else None))
    if border == "open":
        # Interior corner brackets, not a visa boundary.
        for x, y, sign in [(34,55,1),(326,55,-1)]:
            parts.append(f'<path d="M{x} {y+18} V{y} h{22*sign}" fill="none" stroke="{c}" stroke-width="2"/>')
    if worn:
        # Sparse explicit gaps along edges only; no filter, mask or raster texture.
        seed = int(hashlib.sha256(sid.encode()).hexdigest()[:8], 16)
        rng = random.Random(seed)
        for _ in range(13):
            angle = rng.random() * math.tau
            # Tiny light grain marks sit beside ink; text always stays intact.
            x, y = 180 + math.cos(angle) * 134, 150 + math.sin(angle) * 112
            parts.append(f'<path d="M{x:.2f} {y:.2f} l{rng.uniform(1,3):.2f} {rng.uniform(-1,1):.2f}" stroke="{c}" opacity="0.32" stroke-width="0.7"/>')
    parts.append('</g><g id="lettering-' + sid + '">')
    if name == "triangle":
        parts += [route(180, 68, c, 25), e(s["country"],180,116,17,kind="bold",tracking=1.1), e(s["code"],180,158,35,kind="bold",tracking=2), e(s["port"],180,179,10,tracking=.65)]
        parts.append(line(99,191,261,191,c,.8))
        parts += [e(s["date"],180,211,13,kind="bold",tracking=.5),direction_mark(s["direction"],147,232,c),e(s["direction"].upper(),200,236,10,tracking=.8),e("ILLUSTRATED / TM",180,258,8.5,tracking=.7)]
    else:
        top = 65 if name in ("circle", "hexagon") else 75
        country_size = min(20, 180 / (len(s["country"]) * .62))
        parts += [e("TRAVEL MEMORIES",180,top,8.5,tracking=1.25), e(s["country"],180,top+27,country_size,kind="bold",tracking=1.6)]
        parts.append(e(s["code"],180,top+76,43 if name != "oval" else 40,kind="bold",tracking=3))
        parts.append(e(s["port"],180,top+96,10,tracking=.9))
        parts += [line(100,top+107,260,top+107,c,.9), e(s["date"],180,top+128,14,kind="bold",tracking=.6)]
        parts += [direction_mark(s["direction"],146,top+147,c),e(s["direction"].upper(),200,top+151,10,tracking=.8)]
        parts += [e("ILLUSTRATED / TM",180,top+174,8,tracking=.7)]
        if name == "hexagon":
            for x in (76,284):
                parts.append(f'<circle cx="{x}" cy="150" r="3" fill="{c}"/>')
        if name == "ticket":
            parts += [line(46,119,46,217,c,1,"2 4"),line(314,119,314,217,c,1,"2 4")]
        if name == "rectangle":
            parts += [e(s["iso"],47,177,10,tracking=1),e("TM",313,177,10,tracking=1)]
    parts.append('</g></g>')
    return ''.join(parts)


def svg(body, w, h, title, desc):
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" role="img"><title>{escape(title)}</title><desc>{escape(desc)}</desc>{body}</svg>'


def sheet():
    w,h=1800,2160
    p=[f'<rect width="{w}" height="{h}" fill="{PAPER}"/>']
    p += [text("TRAVEL MEMORIES",96,80,17,kind="bold",anchor="start",tracking=3),text("DESIGN STUDY  /  01",1704,80,13,anchor="end",tracking=1.3),line(96,106,1704,106,RULE)]
    p += [text("A little ink. A whole world.",90,211,78,kind="serif",anchor="start"), text("THE ILLUSTRATED COLLECTION",98,265,13,anchor="start",tracking=2),text("12 PLACES  /  06 FORMS  /  04 INKS",1704,265,13,anchor="end",tracking=1)]
    for i,s in enumerate(SAMPLES):
        col,row=i%3,i//3
        x,y=96+col*548,310+row*400
        p.append(f'<g id="sample-{s["id"]}" transform="translate({x} {y})">')
        p.append(f'<g transform="translate(54 3) scale(1.13) rotate({s["rotation"]} 180 150)">{stamp(s)}</g>')
        p.append(text(f'{i+1:02} / {s["shape"].upper()}',10,365,11,anchor="start",tracking=.8))
        p.append(text(f'{s["iso"]}  ·  {s["ink"].upper()} INK',505,365,11,MUTED,anchor="end",tracking=.5))
        p.append(line(10,382,505,382,RULE,.7))
        p.append('</g>')
    p += [text("For the places your passport didn’t keep.",96,1990,33,kind="italic",anchor="start"),text("Original travel illustrations. Not official records.",96,2026,15,MUTED,anchor="start"),text("FICTIONAL VISIT DATA",1704,1990,11,MUTED,anchor="end",tracking=1),text("PHASE 1  /  REVIEW ONLY",1704,2026,11,MUTED,anchor="end",tracking=1),line(96,2070,1704,2070,RULE),text("ILLUSTRATED, NEVER IMITATED.",96,2110,11,anchor="start",tracking=1.6),text("TM / STAMP ATLAS",1704,2110,11,anchor="end",tracking=1.6)]
    return svg(''.join(p),w,h,"Travel Memories — illustrated stamp collection","Twelve original generated stamp samples in six shapes and four ink colors. All visits are fictional; these illustrations are not official travel documents.")


def system_board():
    p=[f'<rect width="1800" height="1420" fill="{PAPER}"/>',text("TRAVEL MEMORIES / STAMP SYSTEM",90,76,15,kind="bold",anchor="start",tracking=2),text("01 / ILLUSTRATED INK",1710,76,12,anchor="end"),line(90,107,1710,107,RULE),text("Collected by you. Drawn by us.",87,205,69,kind="serif",anchor="start"),text("A quiet companion to real passport stamps — not a replacement for them.",90,252,19,MUTED,anchor="start")]
    p += [text("01   ANATOMY",90,334,12,anchor="start",tracking=1.5),text("02   THE INK CABINET",1035,334,12,anchor="start",tracking=1.5)]
    p.append(f'<g transform="translate(116 370) scale(1.5)">{stamp(SAMPLES[0])}</g>')
    labels=[("Country",502,493,690,483),("Port / airport code",490,563,690,554),("Visit date",492,642,690,639),("Direction + word",485,690,690,696),("Always illustrated",480,733,690,749)]
    for label,x,y,tx,ty in labels:
        p += [line(x,y,tx-18,ty-5,RULE),text(label,tx,ty,13,anchor="start")]
    p += [text("360 × 300 master canvas",142,852,12,MUTED,anchor="start"),text("2.8 outer / 0.85 inner / 7 inset",142,880,12,MUTED,anchor="start")]
    for i,(name,c) in enumerate(INKS.items()):
        x,y=1035+(i%2)*340,385+(i//2)*172
        p += [f'<rect x="{x}" y="{y}" width="285" height="90" fill="{c}"/>',text(name.upper()+" INK",x,y+120,12,anchor="start",tracking=1),text(c,x+285,y+120,12,MUTED,anchor="end")]
    p += [text("PAPER",1035,799,11,anchor="start",tracking=1),text(PAPER,1710,799,11,MUTED,anchor="end"),line(1035,816,1710,816,RULE),text("NO COLOR-ONLY MEANING",1035,857,11,anchor="start",tracking=1),text("Both arrows and words distinguish entry / exit.",1035,886,14,MUTED,anchor="start"),line(90,939,1710,939,RULE)]
    cols=[(90,"03   ONE FAMILY, SIX FORMS",["Circle · Rectangle · Triangle", "Oval · Hexagon · Clipped ticket", "Double / dashed / dotted / perforated", "Country never implies an official shape."]),(665,"04   SAME STORY, TWO DIRECTIONS",["Entry → toward the boundary", "Exit ← away from the boundary", "Keep the label beside the arrow.", "Unknown direction: VISIT, no arrow."]),(1240,"05   MOTION, WITH RESTRAINT",["440 ms stamp-slam, once on creation", "Ink: 0 → 100%; scale: 1.12 → 1", "Tiny settle, never a looping wobble", "Reduced motion: immediate, no sound"])]
    for x,title,rows in cols:
        p.append(text(title,x,1000,11,anchor="start",tracking=.6))
        for i,row in enumerate(rows):
            p.append(text(row,x,1043+i*31,13,MUTED,anchor="start"))
    p += [line(90,1208,1710,1208,RULE),text("Keep the romance. Keep the distinction.",90,1275,36,kind="italic",anchor="start"),text("Every export carries ILLUSTRATED / TM. Original geometry only; no seals, crests or government marks.",90,1318,14,MUTED,anchor="start"),text("FIGMA: DRAG IN OUTLINED SVG  /  TEXT SOURCE ALSO INCLUDED  /  ZERO PAID GENERATIONS",90,1375,11,anchor="start",tracking=.8)]
    return svg(''.join(p),1800,1420,"Travel Memories — illustrated stamp design system","Anatomy, ink palette, six shapes, direction language, motion and provenance rules for the illustrated stamp family.")


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--render", action="store_true", help="Render reference PNG/PDF with CairoSVG")
    args=parser.parse_args()
    for sub in ("stamps", "text-source", "previews"):
        (OUT/sub).mkdir(parents=True, exist_ok=True)
    (OUT/"stamp-sheet.svg").write_text(sheet())
    (OUT/"stamp-system.svg").write_text(system_board())
    for s in SAMPLES:
        desc=f'Original illustrated travel memory. Fictional visit: {s["port"]}, {s["date"]}, {s["direction"]}. Not an official record.'
        for editable,sub in ((False,"stamps"),(True,"text-source")):
            (OUT/sub/f'{s["id"]}.svg').write_text(svg(stamp(s,editable),360,300,s["country"]+" — illustrated travel memory",desc))
    manifest={"version":"phase-1-review-1", "canvas":[360,300], "provenance":"illustrated", "visitData":"fictional", "inks":INKS, "samples":SAMPLES}
    (OUT/"samples.json").write_text(json.dumps(manifest,indent=2)+"\n")
    if args.render:
        import cairosvg
        for name in ("stamp-sheet","stamp-system"):
            source=OUT/f"{name}.svg"
            cairosvg.svg2png(url=str(source),write_to=str(OUT/f"{name}.png"))
            cairosvg.svg2pdf(url=str(source),write_to=str(OUT/f"{name}.pdf"))
        for s in SAMPLES:
            source=OUT/"stamps"/f'{s["id"]}.svg'
            cairosvg.svg2png(url=str(source),write_to=str(OUT/"previews"/f'{s["id"]}.png'),scale=2)
    print(f"Exported 12 original stamps, sheet and system board to {OUT}")


if __name__ == "__main__":
    main()
