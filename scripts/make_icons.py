"""
DarkMosaic app icons — same family as Darklyra / Darkbinary:
white squircle plate, teal planet + cream continents, warm sparkles,
product glyph in the center (2×2 mosaic tiles).
"""
from __future__ import annotations

import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parents[1] / "icons"
OUT.mkdir(parents=True, exist_ok=True)

TEAL = (45, 140, 132, 255)
TEAL_DEEP = (15, 90, 84, 255)
CREAM = (245, 230, 205, 255)
INK = (12, 55, 52, 255)
SPARK_A = (242, 140, 120, 255)
SPARK_B = (248, 176, 90, 255)
WHITE = (255, 255, 255, 255)


def apply_squircle_mask(img: Image.Image, radius_ratio: float = 0.22) -> Image.Image:
    rgba = img.convert("RGBA")
    w, h = rgba.size
    rad = int(min(w, h) * radius_ratio)
    mask = Image.new("L", (w, h), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, w - 1, h - 1], radius=rad, fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(max(0.4, w / 400)))
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    out.paste(rgba, (0, 0), mask)
    return out


def draw_sparkle(d: ImageDraw.ImageDraw, cx: float, cy: float, r: float, fill) -> None:
    pts = []
    for i in range(8):
        ang = -math.pi / 2 + i * math.pi / 4
        rad = r if i % 2 == 0 else r * 0.38
        pts.append((cx + math.cos(ang) * rad, cy + math.sin(ang) * rad))
    d.polygon(pts, fill=fill)
    dot = max(1.2, r * 0.18)
    d.ellipse(
        [cx + r * 0.95, cy - dot, cx + r * 0.95 + dot * 2, cy + dot],
        fill=fill,
    )
    d.ellipse(
        [
            cx - r * 1.15,
            cy + r * 0.35,
            cx - r * 1.15 + dot * 1.6,
            cy + r * 0.35 + dot * 1.6,
        ],
        fill=fill,
    )


def make_mark(size: int = 512) -> Image.Image:
    # Draw planet layer first, then mask to disk, then composite on white
    planet = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(planet)

    cx = cy = size / 2
    R = size * 0.34

    d.ellipse([cx - R, cy - R, cx + R, cy + R], fill=TEAL)

    # Cream continents
    d.ellipse([cx - R * 0.9, cy - R * 0.5, cx - R * 0.02, cy + R * 0.2], fill=CREAM)
    d.ellipse([cx + R * 0.0, cy - R * 0.8, cx + R * 0.82, cy - R * 0.02], fill=CREAM)
    d.ellipse([cx - R * 0.4, cy + R * 0.22, cx + R * 0.58, cy + R * 0.88], fill=CREAM)
    d.ellipse([cx + R * 0.32, cy + R * 0.0, cx + R * 0.92, cy + R * 0.58], fill=CREAM)

    disk = Image.new("L", (size, size), 0)
    ImageDraw.Draw(disk).ellipse([cx - R, cy - R, cx + R, cy + R], fill=255)

    out = Image.new("RGBA", (size, size), WHITE)
    out.paste(planet, (0, 0), disk)
    d = ImageDraw.Draw(out)
    d.ellipse(
        [cx - R, cy - R, cx + R, cy + R],
        outline=TEAL_DEEP,
        width=max(3, size // 48),
    )

    # Center glyph: 2×2 mosaic tiles
    tile = R * 0.28
    gap = R * 0.06
    rad = max(2, int(size * 0.028))
    origin_x = cx - tile - gap / 2
    origin_y = cy - tile - gap / 2
    for row in range(2):
        for col in range(2):
            x0 = origin_x + col * (tile + gap)
            y0 = origin_y + row * (tile + gap)
            if (row + col) % 2:
                x0 += gap * 0.15
                y0 -= gap * 0.1
            d.rounded_rectangle(
                [x0, y0, x0 + tile, y0 + tile],
                radius=rad,
                fill=CREAM,
                outline=INK,
                width=max(2, size // 64),
            )

    # Teal chip on one tile (ecosystem accent, not Victie pink)
    chip = [
        origin_x + (tile + gap) + tile * 0.22,
        origin_y + tile * 0.22,
        origin_x + (tile + gap) + tile * 0.78,
        origin_y + tile * 0.78,
    ]
    d.rounded_rectangle(chip, radius=max(1, rad // 2), fill=TEAL_DEEP)

    # Sparkles — same secondary language as Lyra/Binary
    draw_sparkle(d, cx - R * 1.15, cy - R * 0.95, size * 0.055, SPARK_A)
    draw_sparkle(d, cx + R * 1.12, cy - R * 0.85, size * 0.048, SPARK_B)
    draw_sparkle(d, cx - R * 1.05, cy + R * 1.05, size * 0.042, SPARK_B)
    draw_sparkle(d, cx + R * 1.18, cy + R * 0.95, size * 0.05, SPARK_A)

    return apply_squircle_mask(out, radius_ratio=0.22)


def export() -> None:
    master = make_mark(512)
    master.save(OUT / "icon512.png")
    for s in (16, 48, 128):
        frame = master.resize((s, s), Image.Resampling.LANCZOS)
        path = OUT / f"icon{s}.png"
        frame.save(path)
        print(path)


if __name__ == "__main__":
    export()
