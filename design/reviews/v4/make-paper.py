"""Seeded original tiled paper material. No photos, AI, or paid assets."""
from PIL import Image, ImageFilter
import numpy as np

rng = np.random.default_rng(41)
size = 380
y, x = np.mgrid[:size, :size]
paper = np.zeros((size, size))
for scale, strength in [(6, 2.5), (16, 1.7), (48, 1), (190, .8)]:
    noise = Image.fromarray(np.uint8(rng.random((scale, scale)) * 255)).resize((size, size), Image.Resampling.BICUBIC)
    paper += (np.asarray(noise).astype(float) / 255 - .5) * strength
for _ in range(15):
    angle = rng.uniform(0, np.pi * 2)
    phase = rng.uniform(0, np.pi * 2)
    # Periodic small-scale fibres and longer folded-paper ridges.
    kx, ky = rng.integers(-5, 6, 2)
    if kx == 0 and ky == 0:
        ky = 2
    wave = np.sin(2*np.pi*(x*kx + y*ky)/size + phase)
    ridge = np.exp(-((wave / rng.uniform(.04, .11)) ** 2))
    paper += ridge * rng.uniform(-3.8, 3.8)
paper += rng.normal(0, .65, paper.shape)
values = np.uint8(np.clip(245 + paper * 1.7, 225, 254))
Image.fromarray(values).convert('RGB').save('assets/crinkle.webp', quality=83, method=6)
print('Original 380px tiled crinkle texture generated.')
