"""Portable integrity checks for the V3 design package (stdlib only)."""
import json
import re
import struct
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REVIEW = ROOT / 'design/reviews/v3'
classes = json.loads((REVIEW / 'classes.json').read_text())
assert len(classes) == 12
assert sum(c['demoPercent'] for c in classes) == 100
for cls in classes:
    asset = REVIEW / 'assets' / cls['asset']
    assert asset.is_file(), asset
    ET.parse(asset)
metadata = json.loads((REVIEW / 'stamp-metadata.json').read_text())
for path in (REVIEW / 'assets/stamps').glob('*.svg'):
    text = ' '.join(ET.parse(path).getroot().itertext())
    assert 'ILLUSTRATED / TM' not in text
    assert any(e.get('aria-label') == 'ILLUSTRATED' for e in ET.parse(path).getroot().iter()), path
    printed_date = re.search(r'\b\d{2} [A-Z]{3} (20\d{2})\b', text)
    assert printed_date, path
    assert metadata[path.name]['date'] == printed_date.group(0), path
    assert metadata[path.name]['year'] == printed_date.group(1), path
assert len(list((REVIEW / 'assets/stamps').glob('*.svg'))) == 12
for path in (REVIEW / 'assets/fonts').glob('*.woff2'):
    assert path.read_bytes()[:4] == b'wOF2', path
for name, size in [('x-wide', (1600, 900)), ('x-square', (1600, 1600)), ('story', (1080, 1920))]:
    data = (REVIEW / 'exports' / f'travel-memories-{name}.png').read_bytes()
    assert data[:8] == b'\x89PNG\r\n\x1a\n'
    assert struct.unpack('>II', data[16:24]) == size, name
for name in ['nasa-blue-marble-2048.jpg', 'nasa-blue-marble-1024.webp', 'earth-static.webp']:
    assert (REVIEW / 'assets/earth' / name).stat().st_size > 1000
source = (REVIEW / 'app.js').read_text()
assert 'Can you beat' not in source
assert 'Top 9% worldwide' in source
assert 'DEMO RESULT' in source
assert 'illustrative cohort of 2,500' not in source
assert 'NASA' in (REVIEW / 'docs/ASSETS.md').read_text()
print('V3: 12 classes/100% demo distribution; SVGs, WOFF2s, Earth fallbacks and all PNG dimensions valid.')
