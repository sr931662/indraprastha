"""Shrinks the baked occlusion atlas for the web.

    python scripts/maquette/pack_ao.py

Occlusion is soft by nature, so a 2048 bake survives being halved. Unused atlas
space is flood-filled from its neighbours first: the bake leaves it black, which
both bleeds into islands at lower mip levels and costs bytes to encode.
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

DIR = Path(__file__).resolve().parents[2] / "public" / "maquette"

def blur(x, r):
    """Box blur by summed area; Pillow's does not take float images."""
    p = np.pad(x, ((r + 1, r), (r + 1, r)), mode="edge").cumsum(0).cumsum(1)
    k = 2 * r + 1
    return (p[k:, k:] - p[:-k, k:] - p[k:, :-k] + p[:-k, :-k]) / (k * k)


for raw in sorted(DIR.glob("*.ao.raw.png")):
    target = DIR / raw.name.replace(".raw.png", ".webp")
    image = Image.open(raw).convert("L")
    a = np.asarray(image).astype(np.float32)
    mask = (a > 2).astype(np.float32)
    filled, known = (a * mask).astype(np.float64), mask.astype(np.float64)
    for radius in (4, 12, 40, 160):
        f, w = blur(filled, radius), blur(known, radius)
        reach = (known == 0) & (w > 1e-4)
        filled[reach] = f[reach] / w[reach]
        known[reach] = 1
    filled[known == 0] = 255

    out = Image.fromarray(np.clip(filled, 0, 255).astype(np.uint8))
    out = out.filter(ImageFilter.MedianFilter(5)).resize((1024, 1024), Image.LANCZOS)
    out.save(target, quality=78, method=6)
    raw.unlink()
    print(target.name, (target).stat().st_size // 1024, "KB")
