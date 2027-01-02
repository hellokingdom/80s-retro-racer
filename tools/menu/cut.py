"""Makes the menu art (src/assets/menu) from the source pictures: python3 tools/menu/cut.py <folder they're in>"""
import sys, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(__file__), '../../src/assets/menu')
os.makedirs(OUT, exist_ok=True)
open_ = lambda n: Image.open(os.path.join(SRC, 'Gemini_Generated_Image_%s.jpeg' % n)).convert('RGB')


def car(name, out, width=800):
    """Cut from its green screen. Glass the green shows through becomes see-through."""
    a = np.asarray(open_(name)).astype(np.float32) / 255
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    other = np.maximum(r, b)
    # How much of the green screen shows: all of it where there's nothing else
    screen = np.clip((g - other) / 0.97, 0, 1)
    # (Tinted glass is a little green by itself)
    screen = np.where(screen < 0.13, 0, np.clip((screen - 0.05) / 0.93, 0, 1))
    alpha = 1 - screen
    safe = np.maximum(alpha, 1e-3)[..., None]
    col = np.clip((a - screen[..., None] * np.array([0, 1, 0], np.float32)) / safe, 0, 1)
    # What green's left at the edges goes
    edge = np.asarray(Image.fromarray((alpha < 0.98).astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(7))) > 0
    col[..., 1] = np.where(edge, np.minimum(col[..., 1], np.maximum(col[..., 0], col[..., 2])), col[..., 1])
    alpha[alpha < 0.04] = 0
    im = Image.fromarray((np.dstack([col * alpha[..., None], alpha]) * 255).round().astype(np.uint8), 'RGBA')
    box = Image.fromarray((alpha > 0.1).astype(np.uint8) * 255).getbbox()
    im = im.crop(box)
    im = im.resize((width, round(width * im.height / im.width)), Image.LANCZOS)
    p = np.asarray(im).astype(np.float32)
    p[..., :3] = np.clip(p[..., :3] / np.maximum(p[..., 3:4], 1) * 255, 0, 255)
    im = Image.fromarray(p.round().astype(np.uint8), 'RGBA')
    im.save(os.path.join(OUT, out + '.webp'), quality=90, method=6)
    print(out, im.size, os.path.getsize(os.path.join(OUT, out + '.webp')) // 1024, 'KB')
    return im


def road():
    """The sunset road with nothing on it, from two pictures of it with cars in different places"""
    big, small = (np.asarray(open_(n)).astype(np.float32) for n in ('15105e4359b1eaa7', '67dcd93e92707a3b'))
    h, w = small.shape[:2]
    k = w / 2576

    def soft(x0, y0, x1, y1, blur=12):
        m = Image.new('L', (w, h), 0)
        m.paste(255, tuple(int(v * k) for v in (x0, y0, x1, y1)))
        return np.asarray(m.filter(ImageFilter.GaussianBlur(blur * k)))[..., None] / 255

    out = small
    # The left car and its headlights' pools, then the right car, each from the other side of the road
    for box in ((250, 1060, 720, 1230), (470, 870, 900, 1190)):
        m = soft(*box)
        out = out * (1 - m) + small[:, ::-1] * m
    done = out.copy()
    m = soft(1310, 850, 1760, 1125)
    out = out * (1 - m) + done[:, ::-1] * m
    return Image.fromarray(out.clip(0, 255).astype(np.uint8))


def logo(width=1400):
    """The chrome title, lifted off the night sky behind it"""
    a = np.asarray(open_('32d29baf58a5d829 (1)').crop((700, 30, 2010, 288))).astype(np.float32)
    h, w = a.shape[:2]
    # The sky: each row measured at its two ends and between the words, and blended across
    spots = [(12, slice(0, 24)), (581, slice(572, 591)), (w - 12, slice(-24, None))]
    rows = [np.median(a[:, at], axis=1) for _, at in spots]
    rows = [np.stack([np.convolve(np.pad(r[:, c], 8, 'edge'), np.ones(17) / 17, 'valid') for c in range(3)], 1) for r in rows]
    x = np.arange(w)
    sky = np.zeros_like(a)
    for c in range(3):
        for y in range(h):
            sky[y, :, c] = np.interp(x, [s[0] for s in spots], [r[y, c] for r in rows])
    far = np.abs(a - sky).max(axis=2)
    alpha = np.clip((far - 12) / 18, 0, 1)
    # Not the painted sparkles' dim blue glow, at three corners (the game draws its own sparkles)...
    light = a @ np.array([0.3, 0.59, 0.11], np.float32)
    yy, xx = np.mgrid[0:h, 0:w]
    dim = np.zeros((h, w), bool)
    for sx, sy, size in ((62, 68, 62), (1252, 88, 62), (24, 228, 40)):
        glow = np.hypot(xx - sx, yy - sy) < size
        dim |= glow & (light < 100) & (a[..., 0] <= a[..., 1] + 6)
    # (only where it joins the sky outside, so the letters' own dark blues stay)
    open_sky = Image.fromarray(np.pad(dim | (alpha < 0.05), 1, constant_values=True).astype(np.uint8) * 255)
    ImageDraw.floodfill(open_sky, (0, 0), 128)
    alpha = np.where(dim & (np.asarray(open_sky)[1:-1, 1:-1] == 128), 0, alpha)
    # ...nor faint smudges: only what's near something solid
    core = Image.fromarray((far > 34).astype(np.uint8) * 255).filter(ImageFilter.MinFilter(5)).filter(ImageFilter.MaxFilter(13))
    alpha = alpha * (np.asarray(core) > 0)
    # Dark lines inside the lettering stay solid: close them up
    im = Image.fromarray((alpha * 255).astype(np.uint8))
    closed = np.asarray(im.filter(ImageFilter.MaxFilter(11)).filter(ImageFilter.MinFilter(11))).astype(np.float32) / 255
    solid = np.asarray(im.filter(ImageFilter.BoxBlur(5))).astype(np.float32) / 255 > 0.6
    alpha = np.where(solid, np.maximum(alpha, closed), alpha)
    col = np.clip((a - sky * (1 - alpha[..., None])) / np.maximum(alpha, 0.02)[..., None], 0, 255)
    # Loose stars go: anything faint with nothing solid nearby
    near = np.asarray(Image.fromarray((solid * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(13))) > 0
    alpha = np.where(near, alpha, 0)
    im = Image.fromarray(np.dstack([col, alpha * 255]).round().astype(np.uint8), 'RGBA')
    im = im.resize((width, round(width * h / w)), Image.LANCZOS)
    im.save(os.path.join(OUT, 'logo.webp'), quality=92, method=6)
    print('logo', im.size, os.path.getsize(os.path.join(OUT, 'logo.webp')) // 1024, 'KB')


def rear(sheet, out):
    """The car from straight behind, for the loading screen, out of its sprite sheet (so the lamps keep their marked alpha)"""
    cell, n = (340, 172), 10
    x, y = n % 6 * cell[0], n // 6 * cell[1]
    im = Image.open(os.path.join(OUT, '..', sheet + '.webp')).crop((x, y, x + cell[0], y + cell[1]))
    im.save(os.path.join(OUT, out + '.webp'), lossless=True, quality=100, method=6)
    print(out, os.path.getsize(os.path.join(OUT, out + '.webp')) // 1024, 'KB')


if __name__ == '__main__':
    rear('heroCarSheet', 'gtRear')
    rear('roadsterSheet', 'roadsterRear')
    logo()
    car('5e29b4fafe3e142c', 'gtFront')
    car('d61b60dd5752e06a', 'roadsterFront')
    im = road().resize((1920, 1080), Image.LANCZOS)
    im.save(os.path.join(OUT, 'road.webp'), quality=86, method=6)
    print('road', os.path.getsize(os.path.join(OUT, 'road.webp')) // 1024, 'KB')
