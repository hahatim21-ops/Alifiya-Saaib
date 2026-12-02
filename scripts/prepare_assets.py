"""
Asset pipeline for the Alfiya & Saaib invitation.

Reads ../source-images (never modifies it) and writes:
  public/assets/<name>-<w>.{avif,webp,jpg|png}
  src/generated/assets.json   (measurements + which variants exist)

Run:  python scripts/prepare_assets.py
"""
import json, os, sys, glob, re
import numpy as np
import cv2
from PIL import Image, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(os.path.dirname(ROOT), "source-images")
OUT = os.path.join(ROOT, "public", "assets")
GEN = os.path.join(ROOT, "src", "generated")
DEBUG = os.path.join(ROOT, "qa", "plates")
os.makedirs(OUT, exist_ok=True)
os.makedirs(GEN, exist_ok=True)
os.makedirs(DEBUG, exist_ok=True)

warnings = []


# ----------------------------------------------------------------- loading
def find(stem):
    """Find a source file by stem, any extension, tolerant of stray spaces."""
    for f in glob.glob(os.path.join(SRC, "*")):
        base = os.path.splitext(os.path.basename(f))[0].strip().lower()
        if base == stem.lower():
            return f
    return None


def load(stem, mode="RGB"):
    f = find(stem)
    if not f:
        return None
    return np.asarray(Image.open(f).convert(mode))


# ----------------------------------------------------------------- export
def export(arr, name, widths=(1080, 1620), alpha=False, sharpen=True):
    im = Image.fromarray(arr)
    W, H = im.size
    if os.environ.get("PLATES_ONLY"):
        return {"name": name, "w": W, "h": H, "alpha": alpha, "widths": list(widths)}
    files = {}
    for w in widths:
        h = round(H * w / W)
        r = im.resize((w, h), Image.LANCZOS) if w != W else im.copy()
        if sharpen and w > W * 1.15:
            r = r.filter(ImageFilter.UnsharpMask(radius=1.2, percent=45, threshold=2))
        base = os.path.join(OUT, f"{name}-{w}")
        r.save(base + ".webp", "WEBP", quality=82, method=6)
        r.save(base + ".avif", "AVIF", quality=58, speed=4)
        if alpha:
            r.save(base + ".png", "PNG", optimize=True)
        else:
            r.convert("RGB").save(base + ".jpg", "JPEG", quality=84, optimize=True, progressive=True)
        files[w] = [round(w), h]
    return {"name": name, "w": W, "h": H, "alpha": alpha, "widths": list(widths)}


def to_board(arr, w=1080, h=1920):
    """Normalise a ~9:16 image to an exact 9:16 1080x1920 board (cover)."""
    H, W = arr.shape[:2]
    s = max(w / W, h / H)
    r = cv2.resize(arr, (round(W * s), round(H * s)), interpolation=cv2.INTER_LANCZOS4 if s > 1 else cv2.INTER_AREA)
    y0 = (r.shape[0] - h) // 2
    x0 = (r.shape[1] - w) // 2
    return r[y0:y0 + h, x0:x0 + w]


# ----------------------------------------------------------------- text removal
def text_mask(img, boxes, rule, dil=3, exclude=()):
    """Mask of glyph pixels inside boxes, using a per-image colour rule(L, a, b) -> bool array."""
    H, W = img.shape[:2]
    lab = cv2.cvtColor(img, cv2.COLOR_RGB2LAB).astype(np.int16)
    L, A, B = lab[..., 0], lab[..., 1] - 128, lab[..., 2] - 128
    BG = cv2.medianBlur(lab[..., 0].astype(np.uint8), 41).astype(np.int16)
    hit = rule(L, A, B, BG)
    m = np.zeros((H, W), np.uint8)
    for (x0, y0, x1, y1) in boxes:
        m[y0:y1, x0:x1] = np.where(hit[y0:y1, x0:x1], 255, 0)
    for (x0, y0, x1, y1) in exclude:
        m[y0:y1, x0:x1] = 0
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
    if dil:
        m = cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * dil + 1, 2 * dil + 1)))
    return m


def remove_text(img, mask, radius=7):
    """Two-scale inpaint: coarse fill for structure, fine for detail, blended softly."""
    out = cv2.inpaint(img, mask, radius, cv2.INPAINT_TELEA)
    # soften the filled area a touch so strokes don't leave crisp ghosts
    soft = cv2.GaussianBlur(out, (0, 0), 1.6)
    a = cv2.GaussianBlur(mask, (0, 0), 2).astype(np.float32)[..., None] / 255
    return (out * (1 - a) + soft * a).astype(np.uint8)


def save_debug(arr, name):
    Image.fromarray(arr).save(os.path.join(DEBUG, name + ".jpg"), quality=85)


# =================================================================== SCENES
manifest = {"images": {}, "measure": {}, "warnings": warnings}

def add(key, info):
    manifest["images"][key] = info


# ---------------------------------------------------------------- scene 1
s1 = load("1")
s1_clean = load("1-clean")
DISCS = [(296.1, 319.5), (303.1, 283.5), (317.8, 248.9), (339.3, 218.8), (367.2, 193.4), (400.9, 175.4),
         (438.1, 163.3), (476.8, 159.9), (514.5, 163.3), (549.4, 175.9), (580.2, 195.5), (606.2, 220.8),
         (627.8, 249.0), (644.0, 282.9), (651.6, 319.8)]
HUB = (476.3, 318.8)
if s1_clean is None:
    a = s1.astype(np.float32)
    H, W = a.shape[:2]
    ax = HUB[0]
    # 1) erase painted needle by mirroring the right half of the symmetric grille
    mask = np.zeros((H, W), np.uint8)
    poly = np.array([(326, 280), (385, 286), (425, 284), (466, 298), (472, 312), (463, 327), (430, 324),
                     (390, 314), (358, 305), (330, 297), (326, 292)], np.int32)
    cv2.fillPoly(mask, [poly], 255)
    cv2.circle(mask, (476, 319), 17, 0, -1)
    mask = cv2.GaussianBlur(mask, (0, 0), 2.2).astype(np.float32) / 255
    ys, xs = np.mgrid[0:H, 0:W].astype(np.float32)
    mir = cv2.remap(a, (2 * ax - xs), ys, cv2.INTER_LINEAR)
    a = a * (1 - mask[..., None]) + mir * mask[..., None]
    # needle tip near the 02 disc: mirror with the 02/14 disc offset so the ring band lines up
    tip = np.zeros((H, W), np.uint8)
    cv2.fillPoly(tip, [np.array([(316, 279), (330, 279), (330, 295), (316, 293)], np.int32)], 255)
    tip = cv2.GaussianBlur(tip, (0, 0), 1.5).astype(np.float32) / 255
    mir2 = cv2.remap(a, (2 * ax - xs + 5.0), ys, cv2.INTER_LINEAR)
    a = a * (1 - tip[..., None]) + mir2 * tip[..., None]

    # 2) repaint the maroon "02" as a cream disc: disc 03 with its right digit swapped for 12's "2"
    def patch(cx, cy, r=18):
        M = np.float32([[1, 0, cx - r], [0, 1, cy - r]])
        return cv2.warpAffine(a, M, (2 * r, 2 * r), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP)
    r = 18
    p03, p12 = patch(*DISCS[2]), patch(*DISCS[11])
    box = np.zeros((2 * r, 2 * r), np.float32)
    box[r - 8:r + 9, r + 1:r + 10] = 1
    box = cv2.GaussianBlur(box, (0, 0), 0.8)
    disc = p03 * (1 - box[..., None]) + p12 * box[..., None]
    yy, xx = np.mgrid[0:2 * r, 0:2 * r]
    d = np.sqrt((xx - r + .5) ** 2 + (yy - r + .5) ** 2)
    circ = np.clip((16.5 - d) / 1.5, 0, 1)
    cx, cy = DISCS[1]
    x0, y0 = int(round(cx - r)), int(round(cy - r))
    reg = a[y0:y0 + 2 * r, x0:x0 + 2 * r]
    a[y0:y0 + 2 * r, x0:x0 + 2 * r] = reg * (1 - circ[..., None]) + disc * circ[..., None]
    s1_clean = a.clip(0, 255).astype(np.uint8)
    save_debug(s1_clean[120:360, 250:700], "s1-dial-clean")
sx1 = 1080 / s1.shape[1]
maroon = np.median(s1[270:298, 290:318].reshape(-1, 3)[(s1[270:298, 290:318].reshape(-1, 3)[:, 1] < 60)], 0)
add("s1", export(to_board(s1_clean), "s1"))
manifest["measure"]["s1"] = {
    "src": [s1.shape[1], s1.shape[0]],
    "discs": [[round(x / s1.shape[1], 5), round(y / s1.shape[0], 5)] for x, y in DISCS],
    "hub": [round(HUB[0] / s1.shape[1], 5), round(HUB[1] / s1.shape[0], 5)],
    "discR": round(14.2 / s1.shape[1], 5),
    "maroon": "#%02x%02x%02x" % tuple(int(v) for v in maroon),
    # pearl buttons (centre, radius) normalised
    "buttons": [[476 / 941, 640 / 1671, 70 / 941], [476 / 941, 1240 / 1671, 70 / 941]],
}

# ---------------------------------------------------------------- scene 2
s2 = load("2")
add("s2", export(to_board(s2), "s2"))
# door leaves in image 2 (px of 941x1672)
L2 = (232, 490, 729, 1431)
seam2 = 481
b2 = to_board(s2)
k2 = 1080 / s2.shape[1]
def bx(v): return int(round(v * k2))
leafL = b2[bx(L2[1]):bx(L2[3]), bx(L2[0]):bx(seam2)]
leafR = b2[bx(L2[1]):bx(L2[3]), bx(seam2):bx(L2[2])]
add("s2-leafL", export(leafL, "s2-leafL", widths=(leafL.shape[1],)))
add("s2-leafR", export(leafR, "s2-leafR", widths=(leafR.shape[1],)))

# ---------------------------------------------------------------- scene 3
s3 = load("3-clean")
s3_is_clean = True
s3_title_boxes = {"caps": (352, 172, 752, 222), "script": (240, 222, 890, 345), "desc": (300, 345, 460, 405), "wm": (1022, 905, 1066, 1262)}
if s3 is None:
    s3 = load("3"); warnings.append("3-clean missing: using 3 with baked text")
m_caps = text_mask(s3, [s3_title_boxes["caps"]], lambda L, A, B, G: L > G + 10, dil=3)
m_scr = text_mask(s3, [s3_title_boxes["script"], s3_title_boxes["desc"]], lambda L, A, B, G: L < G - 7, dil=3)
m_wm = text_mask(s3, [s3_title_boxes["wm"]], lambda L, A, B, G: L > G + 8, dil=3)
m3 = m_caps | m_scr | m_wm
if m3.sum() > 255 * 400:
    s3_plate = remove_text(s3, m3)
    warnings.append("3-clean still contains text -> generated text-free plate")
else:
    s3_plate = s3
save_debug(s3_plate[120:420, 200:920], "s3-title-plate")
save_debug(s3[120:420, 200:920], "s3-title-orig")
add("s3", export(s3_plate, "s3"))
add("s3-orig", export(s3, "s3-orig", widths=(1080,)))
OPEN3 = (250, 630, 840, 1690)   # door opening in image 3 (1080x1920)
# mapping image 2 board -> image 3 board, normalised (u3 = sx*u2 + tx)
u2 = (L2[0] / 941, L2[2] / 941); v2 = (L2[1] / 1672, L2[3] / 1672)
u3 = (OPEN3[0] / 1080, OPEN3[2] / 1080); v3 = (OPEN3[1] / 1920, OPEN3[3] / 1920)
sx = (u3[1] - u3[0]) / (u2[1] - u2[0]); sy = (v3[1] - v3[0]) / (v2[1] - v2[0])
tx = u3[0] - sx * u2[0]; ty = v3[0] - sy * v2[0]
manifest["measure"]["s2to3"] = {"sx": round(sx, 5), "sy": round(sy, 5), "tx": round(tx, 5), "ty": round(ty, 5)}
manifest["measure"]["s3"] = {
    "opening": [OPEN3[0] / 1080, OPEN3[1] / 1920, OPEN3[2] / 1080, OPEN3[3] / 1920],
    "seam": (seam2 / 941) * sx + tx,
    "crest": [540 / 1080, 425 / 1920],
    "spots": [[423 / 1080, 677 / 1920], [657 / 1080, 677 / 1920]],
    "title": {"caps": [555 / 1080, 197 / 1920, 44 / 1080], "script": [555 / 1080, 300 / 1920, 128 / 1080]},
    "bride": {"cx": 610 / 1080, "hem": 1640 / 1920, "rx": 260 / 1080, "ry": 55 / 1920, "hand": [560 / 1080, 830 / 1920]},
}

# The sparkle orbit hides its back half inside a hand-measured skirt polygon (no cutout layer is
# needed, so there can be no ghosting). Polygon in 1080x1920 board px.
manifest["measure"]["s3"]["skirt"] = [[x / 1080, y / 1920] for x, y in [
    (505, 1110), (690, 1110), (735, 1290), (785, 1470), (815, 1610), (808, 1688), (322, 1690), (312, 1650),
    (372, 1480), (438, 1300)]]

# ---------------------------------------------------------------- scene 4
s4 = load("4")
b4 = to_board(s4)
k4 = 1080 / s4.shape[1]
D4 = dict(x0=71, x1=474, seam=272.5, apex=446, bottom=1314)
# arch: semicircle spanning the doors
cxA = (D4["x0"] + D4["x1"]) / 2; rA = (D4["x1"] - D4["x0"]) / 2; cyA = D4["apex"] + rA
def door4_poly(scale):
    pts = []
    for t in np.linspace(np.pi, 2 * np.pi, 64):
        pts.append((cxA + rA * np.cos(t), cyA + rA * np.sin(t)))
    pts = [(D4["x0"], D4["bottom"])] + pts + [(D4["x1"], D4["bottom"])]
    return np.array([(x * scale, y * scale) for x, y in pts], np.float32)
poly4 = door4_poly(k4)
hole = np.zeros(b4.shape[:2], np.uint8)
cv2.fillPoly(hole, [poly4.astype(np.int32)], 255)
hole = cv2.GaussianBlur(hole, (0, 0), 0.8)
s4_cut = np.dstack([b4, 255 - hole])
add("s4", export(b4, "s4"))
add("s4-cut", export(s4_cut, "s4-cut", alpha=True))
# leaves (with alpha = arch shape)
seam = int(round(D4["seam"] * k4)); X0 = int(round(D4["x0"] * k4)); X1 = int(round(D4["x1"] * k4))
Y0 = int(round(D4["apex"] * k4)); Y1 = int(round(D4["bottom"] * k4))
leaf = np.dstack([b4, hole])
l4L = leaf[Y0:Y1, X0:seam]; l4R = leaf[Y0:Y1, seam:X1]
add("s4-leafL", export(l4L, "s4-leafL", widths=(l4L.shape[1],), alpha=True))
add("s4-leafR", export(l4R, "s4-leafR", widths=(l4R.shape[1],), alpha=True))
manifest["measure"]["s4"] = {
    "door": [X0 / 1080, Y0 / 1920, X1 / 1080, Y1 / 1920], "seam": seam / 1080,
    "arch": {"cx": cxA * k4 / 1080, "cy": cyA * k4 / 1920, "r": rA * k4 / 1080},
    "flames": [[665 * k4 / 1080, 527 * k4 / 1920], [710 * k4 / 1080, 517 * k4 / 1920], [757 * k4 / 1080, 527 * k4 / 1920]],
    "handles": [[258 * k4 / 1080, 1010 * k4 / 1920], [288 * k4 / 1080, 1010 * k4 / 1920]],
    "floorBand": 1440 / 1672,
}
# garland flowers for the parallax foreground: crop the top-left floral cluster of image 4
fl = to_board(s4)[0:236, 120:430]
lab = cv2.cvtColor(fl, cv2.COLOR_RGB2LAB).astype(np.float32)
ref = cv2.cvtColor(to_board(s4)[250:300, 560:640], cv2.COLOR_RGB2LAB).reshape(-1, 3).astype(np.float32).mean(0)  # sage wall
d = np.sqrt((((lab - ref) * np.array([0.5, 1.5, 1.5])) ** 2).sum(-1))
fa = (np.clip((d - 14) / 14, 0, 1) * 255).astype(np.uint8)
fa = cv2.morphologyEx(fa, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
n, lab_, st, _ = cv2.connectedComponentsWithStats((fa > 128).astype(np.uint8))
keep = np.zeros_like(fa)
for i in range(1, n):
    if st[i, 4] > 120: keep[lab_ == i] = 255
fa = cv2.GaussianBlur(np.minimum(fa, cv2.dilate(keep, np.ones((5, 5), np.uint8))), (0, 0), 0.8).astype(np.float32)
ex = np.minimum(np.arange(fl.shape[1]), fl.shape[1] - 1 - np.arange(fl.shape[1])) / 18.0
ey = np.minimum(np.arange(fl.shape[0]), fl.shape[0] - 1 - np.arange(fl.shape[0])) / 18.0
fl_mask = (fa * np.clip(np.minimum(ex[None, :], ey[:, None]), 0, 1)).astype(np.uint8)
add("garland", export(np.dstack([fl, fl_mask]), "garland", widths=(fl.shape[1],), alpha=True, sharpen=False))

# ---------------------------------------------------------------- scene 5
s5 = load("5-clean")
boxes5 = [(50, 380, 1035, 860), (60, 925, 600, 1175), (470, 1110, 1015, 1430), (600, 1425, 990, 1545),
          (620, 1855, 990, 1905)]
boxes5.append((440, 1480, 640, 1550))   # heart flourish (redrawn live as SVG)
m5 = text_mask(s5, boxes5, lambda L, A, B, G: (L < 182) | (L < G - 12), dil=4)
s5_plate = remove_text(s5, m5, radius=6)
save_debug(s5_plate, "s5-plate")
add("s5", export(s5_plate, "s5"))

# ---------------------------------------------------------------- scene 6 (curtain)
s6p = find("6-portrait")
s6 = load("6")
if s6p:
    c6 = np.asarray(Image.open(s6p).convert("RGB"))
    seam6 = c6.shape[1] // 2
    halfL, halfR = c6[:, :seam6], c6[:, seam6:]
else:
    # split the landscape curtain at its centre seam; each half is a full drape (tassel on the outer edge)
    seam6 = 836
    halfL, halfR = s6[:, :seam6], s6[:, seam6:]
    warnings.append("6-portrait missing: split landscape curtain into two drapes (Lanczos + sharpen upscale)")
for nm, half in (("s6-left", halfL), ("s6-right", halfR)):
    H = half.shape[0]
    t = 1920 / H
    up = Image.fromarray(half).resize((round(half.shape[1] * t), 1920), Image.LANCZOS)
    up = up.filter(ImageFilter.UnsharpMask(radius=1.6, percent=60, threshold=2))
    arr = np.asarray(up)
    info = export(arr, nm, widths=(arr.shape[1] // 2, arr.shape[1]), sharpen=False)
    add(nm, info)
manifest["measure"]["s6"] = {"halfW": halfL.shape[1] / halfL.shape[0]}  # width / height of a drape

# ---------------------------------------------------------------- scene 7
s7 = load("7-clean")
k7 = s7.shape[1] / 1449
boxes7 = [tuple(int(v * k7) for v in b) for b in [
    (310, 600, 1130, 750), (225, 830, 600, 1075), (940, 990, 1125, 1070), (430, 1020, 1180, 1240),
    (335, 1290, 1115, 1372), (225, 1430, 1275, 1600), (50, 2450, 530, 2510)]]
m7 = text_mask(s7, boxes7, lambda L, A, B, G: (L < 152) | (L < G - 18), dil=4)
s7_plate = remove_text(s7, m7, radius=8)
s7b = to_board(s7_plate)
save_debug(s7b, "s7-plate")
add("s7", export(s7b, "s7"))

# ---------------------------------------------------------------- scene 8
s8 = load("8-clean")
boxes8 = [(450, 780, 770, 845), (360, 870, 820, 1240), (330, 1645, 710, 1692)]
sage8 = cv2.cvtColor(s8[1300:1340, 450:520], cv2.COLOR_RGB2LAB).reshape(-1, 3).astype(int).mean(0)
sageAB = (sage8[1] - 128) - (sage8[2] - 128)
m8 = text_mask(s8, boxes8[:2], lambda L, A, B, G: (L < 100) | (((A - B) > sageAB + 7) & (L < 178)) | ((L < G - 10) & ((A - B) > sageAB + 2)), dil=4,
               exclude=[(593, 860, 601, 1240)])
m8[1650:1690, 336:706] = 255          # watermark band on the plain marble sill: fill entirely
s8_plate = remove_text(s8, m8, radius=7)


def retile_column(img, plate, cx, half, ya, yb, y0, feather=10):
    """Rebuild a periodic vertical bead column over rows ya..yb by tiling a clean period starting at y0."""
    Lc = cv2.cvtColor(img, cv2.COLOR_RGB2LAB)[..., 0].astype(np.float32)
    col = Lc[y0:y0 + 280, cx - 2:cx + 3].mean(1)
    col = col - col.mean()
    best, P = -1e9, 8.0
    for p in np.arange(6.0, 22.0, 0.02):                  # sub-pixel period by resampled autocorrelation
        xs = np.arange(0, 280 - p)
        sh = np.interp(xs + p, np.arange(280), col)
        c = float(np.dot(col[:len(xs)], sh) / len(xs))
        if c > best:
            best, P = c, p
    rows = np.arange(ya, yb, dtype=np.float32)
    src_y = y0 + np.mod(rows - y0, P)
    xs = np.arange(cx - half, cx + half + 1, dtype=np.float32)
    mx, my = np.meshgrid(xs, src_y)
    mx = mx.astype(np.float32); my = my.astype(np.float32)
    strip = cv2.remap(img.astype(np.float32), mx, my, cv2.INTER_LINEAR)
    h, w = strip.shape[:2]
    wy = np.clip(np.minimum(np.arange(h), h - 1 - np.arange(h)) / feather, 0, 1)
    wx = np.clip(np.minimum(np.arange(w), w - 1 - np.arange(w)) / 3.0, 0, 1)
    wgt = (wy[:, None] * wx[None, :])[..., None]
    reg = plate[ya:yb, cx - half:cx + half + 1].astype(np.float32)
    plate[ya:yb, cx - half:cx + half + 1] = (reg * (1 - wgt) + strip * wgt).astype(np.uint8)
    return P


# flat sage door panels: refill masked pixels with each column's clean colour (rows below the text)
ref = np.median(s8[1262:1340, :].astype(np.float32), axis=0)            # (W, 3)
soft = cv2.GaussianBlur(cv2.dilate(m8, np.ones((5, 5), np.uint8)), (0, 0), 2).astype(np.float32)[..., None] / 255
ya, yb = 760, 1255
grad = (s8[ya:yb].astype(np.float32).mean(axis=(1, 2)) * 0)              # keep shape helper
# per-row brightness offset measured on unmasked sage pixels, so the door's vertical gradient is kept
cols = np.r_[400:540, 650:790]
fill = np.empty((yb - ya,) + ref.shape, np.float32)
for i, y in enumerate(range(ya, yb)):
    row = s8[y, cols].astype(np.float32)
    ok = m8[y, cols] == 0
    off = (row[ok] - ref[cols][ok]).mean(0) if ok.sum() > 20 else np.zeros(3, np.float32)
    fill[i] = ref + off
fill = cv2.GaussianBlur(fill, (1, 0), sigmaX=0.1, sigmaY=6) if False else cv2.blur(fill, (1, 15))
region = s8_plate[ya:yb].astype(np.float32)
s8_plate[ya:yb] = (region * (1 - soft[ya:yb]) + fill * soft[ya:yb]).astype(np.uint8)

for cx, half in ((375, 10), (561, 10), (630, 10), (815, 10), (598, 9)):
    retile_column(s8, s8_plate, cx, half, 760, 1255, 1262)
save_debug(s8_plate, "s8-plate")
D8 = dict(x0=328, x1=866, seam=597, y0=531, y1=1621)
hole8 = np.zeros(s8.shape[:2], np.uint8)
cv2.rectangle(hole8, (D8["x0"], D8["y0"]), (D8["x1"], D8["y1"]), 255, -1)
add("s8-cut", export(np.dstack([s8_plate, 255 - hole8]), "s8-cut", alpha=True))
add("s8", export(s8_plate, "s8", widths=(1080,)))
l8L = s8_plate[D8["y0"]:D8["y1"], D8["x0"]:D8["seam"]]
l8R = s8_plate[D8["y0"]:D8["y1"], D8["seam"]:D8["x1"]]
add("s8-leafL", export(l8L, "s8-leafL", widths=(l8L.shape[1],)))
add("s8-leafR", export(l8R, "s8-leafR", widths=(l8R.shape[1],)))
manifest["measure"]["s8"] = {
    "door": [D8["x0"] / 1080, D8["y0"] / 1920, D8["x1"] / 1080, D8["y1"] / 1920], "seam": D8["seam"] / 1080,
    "panel": [60 / 1080, 735 / 1920, 212 / 1080, 1250 / 1920],
    "buttons": [[136 / 1080, 868 / 1920, 26 / 1080], [136 / 1080, 1130 / 1920, 26 / 1080]],
}

# ---------------------------------------------------------------- OG image + debug originals
og = Image.fromarray(s3).crop((0, 140, 1080, 140 + 567)).resize((1200, 630), Image.LANCZOS)
og.save(os.path.join(ROOT, "public", "og.jpg"), "JPEG", quality=84, optimize=True)
for key, arr in (("o1", to_board(s1)), ("o2", to_board(s2)), ("o3", s3), ("o4", b4), ("o5", s5), ("o7", to_board(s7)), ("o8", s8)):
    Image.fromarray(arr).resize((540, 960), Image.LANCZOS).save(os.path.join(OUT, f"debug-{key}.jpg"), quality=70)

missing = [n for n in ("1-clean", "6-portrait", "couple") if not find(n)]
if missing:
    warnings.append("optional extras not supplied (generated instead): " + ", ".join(missing))
if not os.path.exists(os.path.join(os.path.dirname(ROOT), "source-audio", "music.mp3")):
    warnings.append("source-audio/music.mp3 not found -> using generated placeholder music")

with open(os.path.join(GEN, "assets.json"), "w") as f:
    json.dump(manifest, f, indent=1)
print("\n".join("WARNING: " + w for w in warnings))
print("done:", len(manifest["images"]), "images")
