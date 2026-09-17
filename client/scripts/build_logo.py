"""Builds every logo variant from the supplied artwork.

The source is src/assets/image.png — a mockup photograph of the logo on
textured paper. Nothing here redraws the logo: the artwork is lifted off that
background with an alpha channel and then re-laid-out. Only alignment, colour
treatment and output size change between variants.

Run:  python scripts/build_logo.py
"""

from __future__ import annotations

import pathlib

import numpy as np
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
SOURCE = ROOT / "src/assets/image.png"
OUT = ROOT / "public/brand"

# Measured from the source, not guessed. See the band scan in build notes.
BANDS = {
    "mark": (520, 144, 891, 455),
    "name": (371, 480, 1035, 542),
    "sub": (400, 556, 1009, 592),
    "tagline": (423, 603, 983, 626),
}

INK = (14, 31, 56)


def extract() -> Image.Image:
    """Lift the artwork off the paper, as straight RGBA.

    Alpha comes from colourfulness first and darkness only as a fallback: the
    mockup's drop shadow is neutral and light, so it scores near zero on both
    and falls away instead of leaving a grey halo. The knee cuts the JPEG block
    noise the source carries, then restretches so real anti-aliased edges keep
    their softness.
    """
    im = np.asarray(Image.open(SOURCE).convert("RGB")).astype(np.float32)
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    chroma = im.max(2) - im.min(2)
    lum = 0.299 * r + 0.587 * g + 0.114 * b

    alpha = np.clip(np.maximum(chroma / 45.0, (200.0 - lum) / 80.0), 0, 1)
    knee = 0.22
    alpha = np.clip((alpha - knee) / (1 - knee), 0, 1)
    return Image.fromarray(np.dstack([im, alpha * 255]).astype(np.uint8), "RGBA")


def piece(art: Image.Image, name: str) -> Image.Image:
    return art.crop(BANDS[name])


def scaled(img: Image.Image, *, height: int) -> Image.Image:
    w = round(img.width * height / img.height)
    return img.resize((w, height), Image.LANCZOS)


def recolour(img: Image.Image, mode: str) -> Image.Image:
    """Colour treatments. Geometry is never touched.

    `reversed` lifts the navy to near-white so the mark survives a dark
    background — on ink the navy half of the logo is simply invisible. The gold
    already reads there and is left alone. `mono` flattens everything to one
    ink for single-colour output.
    """
    if mode == "normal":
        return img
    a = np.asarray(img).astype(np.float32)
    rgb, alpha = a[..., :3], a[..., 3:]
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]

    if mode == "mono":
        out = np.zeros_like(rgb)
        out[..., 0], out[..., 1], out[..., 2] = INK
        return Image.fromarray(np.dstack([out, alpha]).astype(np.uint8), "RGBA")

    # Bluish pixels are the navy half; warm pixels are the gold and stay put.
    navy = b > r + 12
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    t = np.clip((lum - 30) / 110.0, 0, 1)[..., None]
    light = 236 + 19 * t  # a narrow band near white, so the gradient survives
    rgb = np.where(navy[..., None], np.repeat(light, 3, axis=2), rgb)
    return Image.fromarray(np.dstack([rgb, alpha]).astype(np.uint8), "RGBA")


def canvas(size, parts) -> Image.Image:
    img = Image.new("RGBA", size, (0, 0, 0, 0))
    for part, xy in parts:
        img.alpha_composite(part, xy)
    return img


def stacked(art, mode):
    """The supplied arrangement, cropped tight. This is the logo as given."""
    x0 = min(BANDS[k][0] for k in BANDS)
    x1 = max(BANDS[k][2] for k in BANDS)
    y0, y1 = BANDS["mark"][1], BANDS["tagline"][3]
    return recolour(art.crop((x0, y0, x1, y1)), mode)


def horizontal(art, mode, *, tagline=False):
    """Mark to the left of the type. Same elements, re-aligned."""
    name, sub = piece(art, "name"), piece(art, "sub")
    tag = piece(art, "tagline") if tagline else None

    gap_ns = BANDS["sub"][1] - BANDS["name"][3]
    gap_st = BANDS["tagline"][1] - BANDS["sub"][3]
    text_h = name.height + gap_ns + sub.height + (gap_st + tag.height if tag else 0)
    text_w = max(name.width, sub.width, tag.width if tag else 0)

    mark = scaled(piece(art, "mark"), height=round(text_h * 1.45))
    gap = round(mark.width * 0.22)

    parts = [
        (mark, (0, 0)),
        (name, (mark.width + gap, (mark.height - text_h) // 2)),
        (sub, (mark.width + gap, (mark.height - text_h) // 2 + name.height + gap_ns)),
    ]
    if tag:
        parts.append((tag, (mark.width + gap,
                            (mark.height - text_h) // 2 + name.height + gap_ns + sub.height + gap_st)))
    return recolour(canvas((mark.width + gap + text_w, mark.height), parts), mode)


def icon(art, px, *, pad_ratio=0.0, background=None):
    """Square icon. The mark alone — the type is unreadable at these sizes."""
    mark = piece(art, "mark")
    inner = round(px * (1 - 2 * pad_ratio))
    m = mark.copy()
    m.thumbnail((inner, inner), Image.LANCZOS)
    img = Image.new("RGBA", (px, px), background or (0, 0, 0, 0))
    img.alpha_composite(m, ((px - m.width) // 2, (px - m.height) // 2))
    return img


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    art = extract()
    written = []

    def save(name, img):
        img.save(OUT / name)
        written.append(f"  {name:32s} {img.width}x{img.height}")

    save("logo-stacked.png", stacked(art, "normal"))
    save("logo-stacked-reversed.png", stacked(art, "reversed"))
    save("logo-stacked-mono.png", stacked(art, "mono"))
    save("logo-horizontal.png", horizontal(art, "normal"))
    save("logo-horizontal-reversed.png", horizontal(art, "reversed"))
    save("logo-horizontal-mono.png", horizontal(art, "mono"))
    save("logo-horizontal-tagline.png", horizontal(art, "normal", tagline=True))
    save("logo-mark.png", recolour(piece(art, "mark"), "normal"))
    save("logo-mark-reversed.png", recolour(piece(art, "mark"), "reversed"))
    save("logo-mark-mono.png", recolour(piece(art, "mark"), "mono"))

    for px in (16, 32, 48, 64):
        save(f"favicon-{px}.png", icon(art, px))
    save("apple-touch-icon.png", icon(art, 180, pad_ratio=0.12, background=(255, 255, 255, 255)))
    save("icon-192.png", icon(art, 192, pad_ratio=0.10, background=(255, 255, 255, 255)))
    save("icon-512.png", icon(art, 512, pad_ratio=0.12, background=(255, 255, 255, 255)))

    og = Image.new("RGBA", (1200, 630), (255, 255, 255, 255))
    card = stacked(art, "normal")
    card.thumbnail((760, 420), Image.LANCZOS)
    og.alpha_composite(card, ((1200 - card.width) // 2, (630 - card.height) // 2))
    save("og-image.png", og)

    print("\n".join(written))
    print(f"\n{len(written)} files written to public/brand/")


if __name__ == "__main__":
    main()
