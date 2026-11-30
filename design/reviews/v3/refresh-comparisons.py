"""Refresh V3 comparison panels without changing a pixel of preserved V2."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageOps

exports = Path(__file__).resolve().parent / 'exports'
sources = {'hero': 'v3-hero.png', 'globe': 'v3-globe.png',
           'share-card': 'travel-memories-x-wide.png'}
for key, source in sources.items():
    path = exports / f'comparison-{key}.png'
    board = Image.open(path).convert('RGB')
    x, y, width, height = 1264, 126, 1168, board.height - 226
    ImageDraw.Draw(board).rectangle((x, y, x+width-1, y+height-1), fill='#FCF8F2')
    panel = ImageOps.contain(Image.open(exports / source).convert('RGB'),
                             (width, height), Image.Resampling.LANCZOS)
    board.paste(panel, (x+(width-panel.width)//2, y+(height-panel.height)//2))
    board.save(path)
