"""Encodes the Cycles renders for the page.

    python scripts/maquette/pack_stills.py <folder of PNGs>
"""
import sys
from pathlib import Path

from PIL import Image

OUT = Path(__file__).resolve().parents[2] / "public" / "maquette"
for png in sorted(Path(sys.argv[1]).glob("*.png")):
    image = Image.open(png)
    target = OUT / f"{png.stem}.webp"
    image.save(target, quality=82, method=6, alpha_quality=80)
    if png.stem in ("hero", "district"):  # phones get their own; see srcSet in MaquetteStage
        small = image.resize((1080, 630), Image.LANCZOS)
        small.save(OUT / f"{png.stem}-sm.webp", quality=78, method=6, alpha_quality=75)
    print(target.name, image.size, target.stat().st_size // 1024, "KB")
