"""Original seamless crumpled-paper relief. No photos, AI, or paid assets."""
from PIL import Image
import numpy as np

rng = np.random.default_rng(41)
size = 1024
# Periodic, isotropic fields have no square noise cells or straight tile seams.
freq = np.fft.fftfreq(size)
radius = np.hypot(freq[:, None], freq[None, :])
def field(wavelength):
    spectrum = np.fft.fft2(rng.normal(size=(size, size)))
    smooth = np.fft.ifft2(spectrum * np.exp(-2 * (np.pi * wavelength * radius) ** 2)).real
    return smooth / smooth.std()

# Folded facets meet along irregular ridges; directional illumination supplies
# paired highlights/shadows rather than drawing a grid onto the paper.
height = np.zeros((size, size))
for scale, weight in [(48, 18), (23, 9), (9, 2.5)]:
    height += np.abs(field(scale)) * weight
dx = (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) / 2
dy = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) / 2
relief = (dx * .7 + dy) * 16
fibres = field(.7) * 1.4
values = np.uint8(np.clip(128 + relief + fibres, 55, 205))
Image.fromarray(values).convert('RGB').save('assets/crinkle.webp', quality=86, method=6)
print('Original 1024px seamless crumpled-paper relief generated (seed 41).')
