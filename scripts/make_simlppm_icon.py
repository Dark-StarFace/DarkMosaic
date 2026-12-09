"""Prepare SIMLPPM Untan custom icons for DarkMosaic upload (128px)."""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "custom-icons"
OUT.mkdir(parents=True, exist_ok=True)

OFFICIAL = OUT / "simlppm-untan-official.png"
GENERATED = Path(
    r"C:\Users\fikaf\.cursor\projects\d-Tools-from-Cursor-DarkMosaic\assets\simlppm-untan-custom.jpg"
)


def trim_alpha(im: Image.Image) -> Image.Image:
    im = im.convert("RGBA")
    bbox = im.getbbox()
    return im.crop(bbox) if bbox else im


def fit_square(im: Image.Image, size: int, pad_ratio: float = 0.06) -> Image.Image:
    im = trim_alpha(im)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    pad = int(size * pad_ratio)
    box = size - pad * 2
    cw, ch = im.size
    scale = min(box / cw, box / ch)
    nw, nh = max(1, int(cw * scale)), max(1, int(ch * scale))
    resized = im.resize((nw, nh), Image.Resampling.LANCZOS)
    x = (size - nw) // 2
    y = (size - nh) // 2
    canvas.paste(resized, (x, y), resized)
    return canvas


def save_sizes(im: Image.Image, stem: str) -> None:
    for size in (128, 256):
        out = fit_square(im, size)
        path = OUT / f"{stem}-{size}.png"
        out.save(path, "PNG", optimize=True)
        print(f"wrote {path} {out.size}")


def main() -> None:
    if OFFICIAL.exists():
        save_sizes(Image.open(OFFICIAL), "simlppm-untan")
    if GENERATED.exists():
        save_sizes(Image.open(GENERATED), "simlppm-untan-stylized")
        # also copy a primary 128 ready-to-upload name
        primary = fit_square(Image.open(GENERATED), 128)
        primary_path = OUT / "simlppm-untan-custom-128.png"
        primary.save(primary_path, "PNG", optimize=True)
        print(f"wrote {primary_path}")


if __name__ == "__main__":
    main()
