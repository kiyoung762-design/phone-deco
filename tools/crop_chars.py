"""Turn the three character sticker sheets into transparent character images.

Segmentation by connected blobs (not a blind grid split) so that a prop or a
cable that spills past the cell boundary stays with its character.
"""
from PIL import Image, ImageFilter
import numpy as np
from scipy import ndimage
import os

OUT = "phone-deco/assets/chars"
SIZE = 512
SHEETS = [
    ("phone-deco/assets/sheet-cute.png", 4, 2,
     ["bunny", "kitty", "bear", "penguin", "chick", "shiba", "cloud", None]),
    ("phone-deco/assets/sheet-dark.png", 4, 2,
     ["reaper", "ghost", "skeleton", "dokkaebi", "witchcat", "pumpkin", "bat", None]),
    ("phone-deco/assets/sheet-weird.png", 3, 2,
     ["banana", "potato", "frog", "alien", "bungeeoppang", "duck"]),
    ("phone-deco/assets/sheet-comic.png", 2, 2,
     ["gagman", "raccoon", "clown", "sweatcat"]),
]

os.makedirs(OUT, exist_ok=True)

for path, cols, rows, names in SHEETS:
    sheet = Image.open(path).convert("RGB")
    arr = np.asarray(sheet).astype(np.int16)
    H, W = arr.shape[:2]

    # background = white regions connected to the sheet border
    near_white = (arr.min(axis=2) >= 244) & ((arr.max(axis=2) - arr.min(axis=2)) <= 8)
    lbl, _ = ndimage.label(near_white)
    border = set()
    for edge in (lbl[0, :], lbl[-1, :], lbl[:, 0], lbl[:, -1]):
        border.update(edge.tolist())
    border.discard(0)
    fg = ~np.isin(lbl, list(border))

    # group nearby parts (a star beside a dog, a plug on a cable) by dilation
    grown = ndimage.binary_dilation(fg, iterations=6)
    glabels, gn = ndimage.label(grown)

    cw, ch = W // cols, H // rows
    idx_of = {}
    for g in range(1, gn + 1):
        area = int((glabels[g == glabels].size))
        ys, xs = np.where(glabels == g)
        if len(xs) < 400:
            continue
        idx_of[g] = (xs.mean(), ys.mean(), len(xs))

    used = set()
    for idx, name in enumerate(names):
        if not name:
            continue
        r, c = divmod(idx, cols)
        x0, x1 = c * cw, (c + 1) * cw
        y0, y1 = r * ch, (r + 1) * ch
        # the character whose mass sits in this cell
        best, best_area = None, 0
        for g, (gx, gy, area) in idx_of.items():
            if g in used:
                continue
            if x0 <= gx < x1 and y0 <= gy < y1 and area > best_area:
                best, best_area = g, area
        if best is None:
            print("MISSING", name)
            continue
        used.add(best)

        keep = (glabels == best) & fg
        # pull in two pixels so the sticker's pale edge does not survive as a rim
        keep = ndimage.binary_erosion(keep, iterations=2)
        alpha = np.where(keep, 255, 0).astype(np.uint8)
        alpha_img = Image.fromarray(alpha).filter(ImageFilter.GaussianBlur(0.9))
        alpha_img = alpha_img.point(lambda v: 0 if v < 60 else (255 if v > 150 else int((v - 60) / 90 * 255)))

        cell = Image.fromarray(arr.astype(np.uint8)).convert("RGBA")
        cell.putalpha(alpha_img)
        bbox = cell.getbbox()
        cell = cell.crop(bbox)
        w2, h2 = cell.size
        side = max(w2, h2)
        pad = int(side * 0.05)
        canvas = Image.new("RGBA", (side + pad * 2, side + pad * 2), (0, 0, 0, 0))
        canvas.paste(cell, ((side + pad * 2 - w2) // 2, (side + pad * 2 - h2) // 2), cell)
        canvas = canvas.resize((SIZE, SIZE), Image.LANCZOS)
        dst = f"{OUT}/{name}.webp"
        canvas.save(dst, "WEBP", quality=86, method=6)
        print(f"{name:14s} {w2}x{h2} -> {SIZE}px  {os.path.getsize(dst)//1024}KB")
