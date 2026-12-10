"""Tileable material textures for the maquette.

Run with the system Python (needs numpy + Pillow):

    python scripts/maquette/textures.py

Every texture is seamless, neutral-bright, and multiplied by the material's
base colour — in Blender and in the browser — so one file serves both, and a
colour change never means regenerating an image.
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

OUT = Path(__file__).resolve().parents[2] / "public" / "maquette"
N = 512
rng = np.random.default_rng(7)


def noise(fx: int, fy: int, n: int = N) -> np.ndarray:
    """Periodic value noise: fx by fy lattice cells, smoothly interpolated."""
    grid = rng.random((fy, fx))
    y = np.arange(n) / n * fy
    x = np.arange(n) / n * fx
    y0, x0 = y.astype(int), x.astype(int)
    ty, tx = y - y0, x - x0
    ty = (ty * ty * (3 - 2 * ty))[:, None]
    tx = (tx * tx * (3 - 2 * tx))[None, :]
    a = grid[y0 % fy][:, x0 % fx]
    b = grid[y0 % fy][:, (x0 + 1) % fx]
    c = grid[(y0 + 1) % fy][:, x0 % fx]
    d = grid[(y0 + 1) % fy][:, (x0 + 1) % fx]
    return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty


def fbm(fx: int, fy: int, octaves: int = 5, gain: float = 0.55) -> np.ndarray:
    total, amp, norm = np.zeros((N, N)), 1.0, 0.0
    for _ in range(octaves):
        total += noise(fx, fy) * amp
        norm += amp
        amp *= gain
        fx, fy = min(fx * 2, N), min(fy * 2, N)
    total /= norm
    return (total - total.min()) / (total.max() - total.min())


def save(name: str, rgb: np.ndarray, quality: int = 90) -> None:
    image = Image.fromarray((np.clip(rgb, 0, 1) * 255).astype(np.uint8), "RGB")
    image.save(OUT / f"{name}.webp", quality=quality, method=6)
    print(name, (OUT / f"{name}.webp").stat().st_size // 1024, "KB")


def tint(value: np.ndarray, colour=(1.0, 1.0, 1.0)) -> np.ndarray:
    return value[..., None] * np.array(colour)[None, None, :]


def concrete() -> None:
    """Cast plaster / fair-faced concrete: broad clouding, a few blowholes."""
    v = 0.90 + 0.10 * fbm(3, 3) - 0.05 * fbm(24, 24, 3)
    holes = rng.random((N, N)) > 0.99965
    pit = np.array(
        Image.fromarray((holes * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3))
    ) / 255
    v -= 0.16 * pit
    save("concrete", tint(v, (1.0, 0.995, 0.985)))


def timber() -> None:
    """Straight-grained walnut/teak boards, grain along U, eight boards per tile."""
    boards = 8
    h = N // boards
    out = np.zeros((N, N, 3))
    for i in range(boards):
        grain = fbm(2, 48, 4, 0.7)
        fine = noise(6, 256)
        v = 0.74 + 0.20 * grain + 0.07 * fine + rng.uniform(-0.07, 0.07)
        warm = rng.uniform(0.95, 1.0)
        out[i * h : (i + 1) * h] = tint(v, (1.0, 0.965 * warm, 0.91 * warm))[i * h : (i + 1) * h]
        out[i * h : i * h + 2] *= 0.55
    save("timber", out, 90)


def brick() -> None:
    """Hand-made sandstone brick, running bond, flush lime joint."""
    cols, rows = 4, 12
    bw, bh = N / cols, N / rows
    joint = 3.0
    rough = fbm(16, 16, 4)
    yy, xx = np.mgrid[0:N, 0:N].astype(float)
    row = np.floor(yy / bh).astype(int)
    shift = (row % 2) * bw / 2
    col = np.floor(((xx + shift) % N) / bw).astype(int)
    fx = ((xx + shift) % N) % bw
    fy = yy % bh
    edge = np.minimum(np.minimum(fx, bw - fx), np.minimum(fy, bh - fy))
    tone = rng.uniform(0.80, 1.0, (rows, cols))[row, col]
    warm = rng.uniform(0.90, 1.0, (rows, cols))[row, col]
    face = np.stack([tone, tone * (0.5 + 0.5 * warm), tone * warm], -1) * (0.88 + 0.14 * rough)[..., None]
    mortar = np.ones((N, N, 3)) * np.array([1.0, 0.99, 0.96]) * 0.80
    k = np.clip((edge - joint + 1.2) / 1.6, 0, 1)[..., None]
    save("brick", mortar * (1 - k) + face * k, 90)


def stone() -> None:
    """Honed limestone pavers, stack-bonded, hairline joints."""
    v = 0.90 + 0.08 * fbm(4, 14, 5) + 0.03 * fbm(40, 40, 2)
    cells = 2
    size = N // cells
    for r in range(cells):
        for c in range(cells):
            v[r * size : (r + 1) * size, c * size : (c + 1) * size] *= rng.uniform(0.955, 1.0)
    for k in range(cells):
        v[k * size : k * size + 2, :] *= 0.80
        v[:, k * size : k * size + 2] *= 0.80
    save("stone", tint(v, (1.0, 0.985, 0.955)))


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    concrete()
    timber()
    brick()
    stone()
