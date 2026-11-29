# ---------- every gun as pixels made by math from a real side-on photo (the owner's, Nov 29 06:48Z: "the math route for
# every gun"; his rule since 03:07Z: no pixel placed by eye)
# A gun: its photo (in the project's refs folder, never in the repo: shape only), the box it sits in, how it's cut out of
# its background, and its real length. The cut-out is shrunk to the real length at the guns' one scale (a pistol 0.6 in
# a pixel, a long gun 34.6/32 in: the AK-47 32 pixels, a duck's height). The photo is a reference for the outline and the
# details, never copied (the owner's, Nov 29 08:33Z and 08:35Z): it is turned level by its barrel first, a pixel is the
# gun's if the gun covers at least THR of it, and a straight part (a barrel, a tube, a rail) comes out as a straight
# level row of pixels however the photo leans. Its colors are only the guns' own (gunparts.js GUN_METALS, GUN_WOODS):
# metal by the photo's brightness there, wood on the gun's own brown from WOOD_OF; each part's top row is its light.
# A fix the owner asks for goes in its gun's data (its box, its cut), or, for a pixel the math can't get, in
# patches.json (tools/check/gunpixels.cjs fails if one is lost); never by hand in js/gunpixels.js.
#   python3 -I tools/gunpixels/frompic.py REFS OUT   → js/gunpixels.js, and each gun's pixels and cut-out in OUT to look at
#   (needs numpy, scipy, opencv-python-headless; REFS: the photos, in the project's files, never in the repo)
import json, math, os, re, sys, tempfile
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd

PISTOL, RIFLE = 0.6, 34.6 / 32
HERE = os.path.dirname(os.path.abspath(__file__))
# the guns' only colors, read from js/gunparts.js (one list, the game's and this script's)
_PARTS = open(os.path.join(HERE, "../../js/gunparts.js")).read()
METALS, WOODS = (re.findall(r'"(#[0-9a-f]{6})"', re.search(r"GUN_%s = \[([^\]]*)\]" % k, _PARTS)[1]) for k in ("METALS", "WOODS"))
# each wooden gun's brown, by its place in WOODS (dark to light, from 1): its shade and its brown are the browns before
# and at it. Guns in one loot bag get different browns: that's how they're told apart (the owner's,
# Nov 29 08:33Z: "an appropriate variety of browns"); none is bright (the double rifle's "obnoxiously bright" brown)
# guns the owner approved as they are (Nov 29 08:33Z: "I guess I'm fine with the Desert Eagle"): never made again, the
# script keeps what js/gunpixels.js has (and tools/check/gunlooks.cjs lets their colors be)
APPROVED = {"deagle"}
WOOD_OF = {
    "m29": 1, "revolver": 2, "sawedoff": 3, "skorpion": 4,  # (pistol bag)
    "tommy": 2,  # (SMG bag)
    "ak": 3, "m14": 0, "garand": 1,  # (rifle bag)
    "shotgun": 2, "dbarrel": 1,  # (shotgun bag)
    "drifle": 1, "bar": 2, "glauncher": 3,  # (heavy bag)
}  # (a gun not here has no wood: a tan or brown part of its photo is plastic, in the metals' grays)
PATCHES = json.load(open(os.path.join(HERE, "patches.json")))  # (gun: [[x, y, color or null], ...]: tools/check/gunpixels.cjs keeps them)
THR = 0.35  # (a pixel is the gun's if the gun covers this much of it: low, so thin parts like barrels survive)
# gun: (photo, its real length in inches, scale, how: {box (fractions), turn (degrees), flip, cut: "bg"|"grab"|"dark", ...,
# more: its other side-on views in refs/multi/<gun>/ that match it (the same stock and magazine), each with its own how})
GUNS = {
    "glock": ("glock-17-theairguncentre.jpg", 7.95, PISTOL, {"cut": "bg", "more": [("2.jpg", {"cut": "bg"}), ("3.jpg", {"cut": "bg"})]}),
    "beretta": ("beretta-92-academy.jpg", 8.5, PISTOL, {"cut": "bg", "more": [("1.jpg", {"cut": "bg"}), ("3.jpg", {"cut": "bg"})]}),
    "shield": ("mp-shield-sportsmansoutdoorsuperstore.jpg", 6.1, PISTOL, {"cut": "bg", "flip": True, "more": [("1.jpg", {"cut": "bg"}), ("3.jpg", {"cut": "bg"})]}),  # (its photo faces left)
    "m29": ("sw-model-29-midwayusa.jpg", 11.875, PISTOL, {"cut": "bg", "more": [("1.jpg", {"cut": "bg"})]}),
    "handgun": None,  # (the M1911 is drawn in its duck's own colors, gunart.js PISTOL: its photo, m1911-collectorsfirearms.jpg, waits on the owner)
    "sniper": ("multi/sniper/3.jpg", 57, RIFLE, {"cut": "bg", "more": [("1.jpg", {"cut": "bg"}), ("../../barrett-m82-side.jpg", {"cut": "grab", "rect": (0.04, 0.34, 0.94, 0.69), "not": [(0.43, 0.655, 0.62, 0.72), (0.62, 0.515, 0.94, 0.69), (0.67, 0.34, 0.94, 0.452), (0.445, 0.34, 0.67, 0.445)], "shape": True})]}),  # (real photos; the render's blue isn't the Barrett's, so it gives its outline only)
    "smg": ("mp5-armsunlimited.jpg", 26.8, RIFLE, {"cut": "bg", "more": [("1.jpg", {"cut": "bg"}), ("2.jpg", {"cut": "bg"}), ("3.jpg", {"cut": "bg"})]}),
    "tommy": ("thompson-side.jpg", 33.5, RIFLE, {"cut": "bg", "more": [("1.jpg", {"cut": "bg"}), ("2.jpg", {"cut": "bg"})]}),  # (an M1928A1: finned barrel, Cutts compensator)
    "ump": ("ump-45-guncritic.jpg", 27.2, RIFLE, {"cut": "bg", "more": [("1.jpg", {"cut": "bg"}), ("2.jpg", {"cut": "bg"})]}),
    "lmg": ("m249-saw-fnamerica.jpg", 40.75, RIFLE, {"cut": "grab", "rect": (0, 0.08, 1, 0.64), "not": [(0.72, 0.53, 0.82, 0.64)], "more": [("3.jpg", {"cut": "bg"}), ("4.jpg", {"cut": "bg"})]}),
    "burst": ("steyr-aug-midwayusa.jpg", 28, RIFLE, {"cut": "bg", "more": [("2.jpg", {"cut": "bg"})]}),  # (the Steyr AUG)
    "glauncher": ("m79-cgtrader.jpg", 28.78, RIFLE, {"cut": "bg", "more": [("1.jpg", {"cut": "bg"}), ("2.jpg", {"cut": "bg"}), ("3.jpg", {"cut": "bg"}), ("4.jpg", {"cut": "bg"})]}),  # (an M79)
    "flamer": None,  # (no clean side-on photo of the M2's gun alone yet: its drawing stays)
    "deagle": ("desert-eagle-sportsmansoutdoorsuperstore-2.jpg", 10.75, PISTOL, {"cut": "bg"}),
    "revolver": ("colt-python-ammoland.jpg", 9.75, PISTOL, {"cut": "bg"}),
    "ppk": ("walther-ppk-turbosquid.jpg", 6.1, PISTOL, {"cut": "bg", "t": 4, "more": [("1.jpg", {"cut": "bg"}), ("4.jpg", {"cut": "bg"})]}),
    "skorpion": ("skorpion-vz61-loadoutroom.jpg", 10.6, PISTOL, {"cut": "bg", "more": [("1.jpg", {"cut": "bg"}), ("2.jpg", {"cut": "bg"}), ("3.jpg", {"cut": "bg"})]}),
    "p90": ("p90-armsunlimited.jpg", 19.9, RIFLE, {"cut": "bg", "more": [("3.jpg", {"cut": "bg"})]}),
    "mp7": ("mp7-militaryfactory.jpg", 16.3, RIFLE, {"cut": "bg"}),
    "m4": ("m4-mag-side.jpg", 32, RIFLE, {"cut": "grab", "rect": (0.015, 0.06, 0.988, 0.965), "not": [(0.53, 0.45, 0.988, 0.965), (0.17, 0.5, 0.265, 0.965), (0.015, 0.06, 0.29, 0.22), (0.52, 0.06, 0.7, 0.18), (0.77, 0.06, 0.988, 0.26)], "more": [("2.jpg", {"cut": "bg"}), ("3.jpg", {"cut": "bg"})]}),  # (a Colt LE6920, stock in, its 30-round magazine in)
    "shotgun": ("remington-870-stocked-side.jpg", 48.5, RIFLE, {"cut": "bg", "box": (0.014, 0.208, 0.986, 0.791), "more": [("3.jpg", {"cut": "bg"})]}),  # (the pump: a Remington 870 Wingmaster)
    "spas": ("multi/spas/1.jpg", 32.5, RIFLE, {"cut": "bg", "more": [("2.jpg", {"cut": "bg"}), ("4.jpg", {"cut": "bg"})]}),  # (stock folded over the top: its holes and the gap under it show, the owner's, Nov 29 08:33Z; the Left 4 Dead 2 picture had them filled in)
    "fal": ("fn-fal-oldarmsofidaho.jpg", 43, RIFLE, {"cut": "grab", "turn": 8, "rect": (0, 0.18, 0.99, 0.68), "gray": 40, "more": [("1.jpg", {"cut": "bg"}), ("2.jpg", {"cut": "bg"})]}),
    "m14": ("m14-armyhistory.jpg", 44.3, RIFLE, {"cut": "bg", "more": [("1.jpg", {"cut": "bg"}), ("2.jpg", {"cut": "bg"}), ("3.jpg", {"cut": "bg"})]}),
    "garand": ("m1-garand-chelmsfordmilitaria.jpg", 43.6, RIFLE, {"cut": "grab", "turn": 2, "rect": (0, 0.45, 1, 0.75), "more": [("1.jpg", {"cut": "bg"}), ("2.jpg", {"cut": "bg"}), ("3.jpg", {"cut": "bg"})]}),
    "bar": ("bar-m1918-side.jpg", 47, RIFLE, {"cut": "grab", "rect": (0.04, 0.28, 0.99, 0.58), "not": [(0.48, 0.48, 0.9, 0.58), (0.28, 0.5, 0.4, 0.58), (0.04, 0.57, 0.25, 0.6), (0, 0.4, 0.052, 0.6), (0, 0.28, 0.29, 0.36), (0, 0.545, 0.065, 0.6)], "more": [("1.jpg", {"cut": "bg"}), ("2.jpg", {"cut": "bg"}), ("4.jpg", {"cut": "bg"})]}),  # (the M1918; its shadow boxed out)
    "drifle": ("double-rifle-side.jpg", 41, RIFLE, {"cut": "bg", "more": [("1.jpg", {"cut": "bg"}), ("2.jpg", {"cut": "bg"}), ("4.jpg", {"cut": "bg"})]}),
    "ak": ("ak-47-wallpapersafari.jpg", 34.6, RIFLE, {"cut": "bg", "more": [("1.jpg", {"cut": "bg"}), ("2.jpg", {"cut": "bg"}), ("3.jpg", {"cut": "bg"}), ("4.jpg", {"cut": "bg"})]}),
    "saiga": ("saiga-12-airsoftgi.jpg", 33, RIFLE, {"cut": "bg"}),  # (the short-barreled one in its photo, stock out)
    "sawedoff": ("sawed-off-rifleshooter.jpg", 36.5, RIFLE, {"cut": "grab", "rect": (0.02, 0.3, 0.99, 0.75), "more": [("1.jpg", {"cut": "bg"}), ("2.jpg", {"cut": "bg"}), ("3.jpg", {"cut": "bg"}), ("4.jpg", {"cut": "bg"})]}),
    "dbarrel": ("hammer-double-side.jpg", 45.7, RIFLE, {"cut": "grab", "rect": (0.012, 0.123, 0.988, 0.876), "not": [(0.62, 0.27, 0.988, 0.876), (0.36, 0.45, 0.62, 0.876), (0.012, 0.123, 0.2, 0.3)], "more": [("1.jpg", {"cut": "bg"}), ("2.jpg", {"cut": "bg"}), ("4.jpg", {"cut": "bg"})]}),  # (a Colt 1878: its 30 in barrels give its length)
}


def photo(refs, name, how):
    im = Image.open(os.path.join(refs, name)).convert("RGB")
    im.thumbnail((1200, 1200))
    if how.get("turn"):
        im = im.rotate(how["turn"], resample=Image.BICUBIC, expand=True, fillcolor=tuple(np.asarray(im)[0, 0].tolist()))
    if how.get("flip"):
        im = im.transpose(Image.FLIP_LEFT_RIGHT)
    if how.get("box"):
        W, H = im.size
        b = how["box"]
        im = im.crop((int(b[0] * W), int(b[1] * H), int(b[2] * W), int(b[3] * H)))
    return np.asarray(im).astype(float)


def biggest(m):
    lab, n = nd.label(m)
    return lab == 1 + int(np.argmax(nd.sum(m, lab, range(1, n + 1)))) if n else m


def cut(a, how):
    if how["cut"] == "dark":  # (a dark gun on a light ground)
        m = a.mean(2) < how["dark"]
    elif how["cut"] == "grab":  # (a busy ground: GrabCut inside the gun's box)
        import cv2

        H, W = a.shape[:2]
        r = how["rect"]
        rect = (int(r[0] * W), int(r[1] * H), int((r[2] - r[0]) * W) - 1, int((r[3] - r[1]) * H) - 1)
        g = np.zeros((H, W), np.uint8)
        g[rect[1] : rect[1] + rect[3], rect[0] : rect[0] + rect[2]] = cv2.GC_PR_FGD
        for b in how.get("not", []):  # (boxes that are surely ground: a shadow, a sling)
            g[int(b[1] * H) : int(b[3] * H), int(b[0] * W) : int(b[2] * W)] = cv2.GC_BGD
        cv2.setRNGSeed(1)  # (GrabCut starts from random guesses: the same seed gives every run the same cut)
        cv2.grabCut(cv2.cvtColor(a.astype(np.uint8), cv2.COLOR_RGB2BGR), g, rect, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
        m = (g == 1) | (g == 3)
    else:  # (a plain ground: the smooth area joined to the border, and smooth patches of its color, are the ground)
        b = np.asarray(Image.fromarray(a.astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))).astype(float)
        grad = np.max([np.hypot(nd.sobel(b[..., c], 0), nd.sobel(b[..., c], 1)) / 8 for c in range(3)], 0)
        lab, n = nd.label(grad < how.get("t", 10))
        edge = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
        ground = np.isin(lab, edge[edge > 0])
        gc = np.median(np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]]), 0)
        far = nd.mean(np.linalg.norm(a - gc, axis=2), lab, np.arange(1, n + 1))
        size = nd.sum(np.ones_like(lab), lab, np.arange(1, n + 1))
        ground |= np.isin(lab, np.arange(1, n + 1)[(far < 40) & (size > 30)])
        m = ~ground
    if how.get("gray"):  # (an all-metal gun: anything colored, like a leather sling, isn't the gun)
        sat = a.max(2) - a.min(2)
        m &= sat < how["gray"]
    m = biggest(nd.binary_opening(m, iterations=1))
    return level(*crop(m, a))


def crop(m, a):
    ys, xs = np.nonzero(m)
    return m[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1], a[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]


def level(m, a):
    """the gun turned so its barrel lies flat: the slope of the top edge of its front quarter, from the median of the
    slopes between columns a twentieth of its length apart (a front sight or a muzzle brake moves only a few of them)"""
    H, W = m.shape
    xs = [x for x in range(int(W * 0.75), W) if m[:, x].any()]
    top = {x: int(np.argmax(m[:, x])) for x in xs}
    d = max(2, W // 20)
    k = [(top[x + d] - top[x]) / d for x in xs if x + d in top]
    deg = math.degrees(math.atan(float(np.median(k)))) if k else 0
    if abs(deg) < 0.2:
        return m, a
    mi = Image.fromarray((m * 255).astype(np.uint8)).rotate(deg, Image.BILINEAR, expand=True)
    ai = Image.fromarray(a.astype(np.uint8)).rotate(deg, Image.BICUBIC, expand=True)
    return crop(np.asarray(mi) > 127, np.asarray(ai).astype(float))


def hexs(c):
    return "#%02x%02x%02x" % tuple(int(max(0, min(255, v))) for v in c)


def straight(rows):
    """a straight part leaning in its pixels made level (the owner's, Nov 29 08:35Z: "if we were to make a barrel, it
    would never be diagonalized"): a thin run (3 pixels tall at most) followed column to column, that keeps its height
    but steps one row up or down and stays there 3 columns or more on both sides, is a lean, not a shape: each stretch
    moves back onto the row of its longest stretch. A part that steps every column or two (a bipod leg, a curved
    magazine) is really slanted and stays. tools/check/gunpixels.cjs fails if a lean is left"""
    H, W = len(rows), len(rows[0])

    def runs(i):
        out, j = [], 0
        while j < H:
            if rows[j][i]:
                k = j
                while k + 1 < H and rows[k + 1][i]:
                    k += 1
                out.append((j, k))
                j = k + 1
            j += 1
        return out

    seen = set()
    for i0 in range(W):
        for r0 in runs(i0):
            if (i0, r0) in seen or r0[1] - r0[0] > 2:
                continue
            chain, i, r = [(i0, r0)], i0, r0  # (the run, column by column to the right, while it's the one run there)
            while i + 1 < W:
                nxt = [q for q in runs(i + 1) if q[0] <= r[1] + 1 and q[1] >= r[0] - 1]
                if len(nxt) != 1 or nxt[0][1] - nxt[0][0] != r[1] - r[0] or abs(nxt[0][0] - r[0]) > 1:
                    break
                i, r = i + 1, nxt[0]
                chain.append((i, r))
            seen.update(chain)
            parts = [[chain[0]]]
            for c in chain[1:]:
                (parts[-1].append(c) if c[1][0] == parts[-1][-1][1][0] else parts.append([c]))
            if len(parts) < 2 or min(len(p) for p in parts) < 3:
                continue
            row = max(parts, key=len)[0][1][0]
            for p in parts:
                for i, (a, b) in p:
                    if a != row:
                        cells = [rows[j][i] for j in range(a, b + 1)]
                        for j in range(a, b + 1):
                            rows[j][i] = None
                        for n, cell in enumerate(cells):
                            rows[row + n][i] = cell


def make(refs, key, thr=THR):
    name, inches, s, how = GUNS[key]
    W = round(inches / s)
    # (its views: its photo, and the more side-on views of it in refs/multi/<gun>/: each cut out, turned level, shrunk to
    # the real length and lined up by the top of its barrel at the muzzle, on a pixel's edge; a pixel is the gun's where
    # most views say so, so one photo turned a little or with an odd part can't squash or add one)
    # (a view marked "shape" gives its outline only, not its colors: a render's made-up colors stay out)
    views = [cut(photo(refs, name, how), how) + (how.get("shape"),)]
    for f, h in how.get("more", []):
        views.append(cut(photo(os.path.join(refs, "multi", key), f, h), h) + (h.get("shape"),))
    big = []
    for vm, va, shape in views:
        h8 = max(8, round(vm.shape[0] * W / vm.shape[1]) * 8)
        bm = np.asarray(Image.fromarray((vm * 255).astype(np.uint8)).resize((W * 8, h8), Image.BILINEAR)) / 255
        bc = np.stack([np.asarray(Image.fromarray(va[..., c].astype(np.uint8)).resize((W * 8, h8), Image.BILINEAR)) for c in range(3)], 2).astype(float)
        front = bm[:, int(W * 8 * 0.9) :] > 0.5
        top = int(np.median([np.argmax(front[:, x]) for x in range(front.shape[1]) if front[:, x].any()]))
        big.append((bm, bc, top, shape))
    T = -(-max(b[2] for b in big) // 8) * 8
    H8 = -(-max(T - b[2] + b[0].shape[0] for b in big) // 8) * 8
    H = H8 // 8
    covs, wsum, wcov = [], np.zeros((H, W, 3)), np.zeros((H, W))
    for bm, bc, t, shape in big:
        cm = np.zeros((H8, W * 8))
        cc = np.zeros((H8, W * 8, 3))
        cm[T - t : T - t + bm.shape[0]] = bm
        cc[T - t : T - t + bm.shape[0]] = bc * bm[..., None]
        covs.append(cm.reshape(H, 8, W, 8).mean((1, 3)))
        if not shape:
            wsum += cc.reshape(H, 8, W, 8, 3).mean((1, 3))
            wcov += covs[-1]
    cov = np.median(covs, 0)
    col = wsum / np.maximum(wcov[..., None], 1e-3)
    m = views[0][0]
    fill = cov >= thr
    # (a thin part a little off the pixel grid, like a long barrel, splits into dashes: a pixel the gun touches between
    # two of its pixels in a row joins them)
    fill[:, 1:-1] |= (cov[:, 1:-1] > 0.1) & fill[:, :-2] & fill[:, 2:]
    r, g, b = col[..., 0], col[..., 1], col[..., 2]
    lum = col.mean(2)
    wood = fill & (r > b + 18) & (r > g + 8) & (key in WOOD_OF)
    # (flat faces, one tone each, as the guns before them: its metal one dark gray, the one nearest the photo's own
    # darkness, a part clearly darker in the photo (a polymer stock, a grip) the next darker, a bright steel part steel;
    # its wood its one brown; a lone pixel takes its neighbors' tone; each part's top row is its light, a tone up)
    ml = np.array([sum(int(c[k : k + 2], 16) for k in (1, 3, 5)) / 3 for c in METALS])
    steel = fill & ~wood & (lum >= 115)
    darkm = fill & ~wood & ~steel
    med = float(np.median(lum[darkm])) if darkm.any() else 50
    base = int(np.argmin(abs(ml[:4] - med)))
    tone = np.full((H, W), -1)
    tone[darkm] = base
    tone[darkm & (lum < med - 15)] = max(0, base - 1)
    tone[steel] = 4
    tone[wood] = 100 + WOOD_OF.get(key, 1)
    t2 = tone.copy()
    for j in range(H):
        for i in range(W):
            if tone[j, i] >= 0 and tone[j, i] < 4:
                nb = tone[max(0, j - 1) : j + 2, max(0, i - 1) : i + 2]
                nb = nb[(nb >= 0) & (nb < 4)]
                v, n = np.unique(nb, return_counts=True)
                if n.max() > (nb == tone[j, i]).sum():
                    t2[j, i] = v[np.argmax(n)]
    rows = [[None if t2[j, i] < 0 else (["wood", int(t2[j, i]) - 100] if t2[j, i] >= 100 else ["metal", int(t2[j, i])]) for i in range(W)] for j in range(H)]
    straight(rows)
    for j in range(H):
        for i in range(W):
            p = rows[j][i]
            if p and (j == 0 or not rows[j - 1][i] or rows[j - 1][i][0] != p[0]):
                p[1] = min(p[1] + 1, 3 if p[0] == "metal" and p[1] < 4 else len(METALS) - 1) if p[0] == "metal" else min(p[1] + 1, len(WOODS) - 1)
    out, pal = [], {}  # (pal: color → letter, turned round at the end)
    for row in rows:
        line = ""
        for p in row:
            if not p:
                line += "."
                continue
            k, t = p
            c = METALS[t] if k == "metal" else WOODS[t]
            if c not in pal:
                pal[c] = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"[len(pal)]
            line += pal[c]
        out.append(line)
    while out and set(out[0]) == {"."}:
        out.pop(0)
    while out and set(out[-1]) == {"."}:
        out.pop()
    while all(r[-1] == "." for r in out):  # (its right edge is its muzzle: game.js puts the shot's flash there)
        out = [r[:-1] for r in out]
    while all(r[0] == "." for r in out):
        out = [r[1:] for r in out]
    pal = {v: k for k, v in pal.items()}
    for x, y, c in PATCHES.get(key, []):  # (the owner's fixes, on top of the math)
        if c and c not in pal.values():
            pal["ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"[len(pal)]] = c
        ch = next((k for k, v in pal.items() if v == c), ".")
        out[y] = out[y][:x] + ch + out[y][x + 1 :]
    return out, pal, m


def js(res):
    """the game's module of them: every gun with a photo, its rows, colors, and whether it's a pistol (its slot picture)"""
    lines = ["/* every gun with a photo, made into pixels by math (tools/gunpixels/frompic.py, the owner's, Nov 29 06:48Z):",
             "   never edited here; a fix goes in the script's data (a cut, or tools/gunpixels/patches.json) and the script is",
             "   run again. [rows, colors, pistol] each, one letter a pixel ('.' none) */", "export const GUN_PIXELS = {"]
    for key, (rows, pal) in res.items():
        lines.append("  %s: [%s, %s, %s]," % (key, json.dumps(rows), json.dumps(pal), "true" if GUNS[key][2] == PISTOL else "false"))
    return "\n".join(lines + ["};", ""])


if __name__ == "__main__":
    refs, outd = (os.path.realpath(a) for a in sys.argv[1:3])
    for d in (refs, outd):  # (only folders I work in: the project's files, the temp folder or this checkout)
        if not d.startswith(tuple(os.path.realpath(r) + "/" for r in ("/mnt/project-files", tempfile.gettempdir(), os.getcwd()))):
            sys.exit("frompic: %s isn't under the project's files, the temp folder or here" % d)
    keys = [k for k, v in GUNS.items() if v]
    os.makedirs(outd, exist_ok=True)
    res = {}
    old = open(os.path.join(HERE, "../../js/gunpixels.js")).read()
    for key in keys:
        if key in APPROVED:  # (kept as it is in js/gunpixels.js)
            f = re.search(r"\n  %s: (?:\[([^\n]*)\]|\[(.*?)\n  \]),?\n" % key, old, re.S)  # (as written here, or formatted)
            b = f[1] or f[2]
            rows, pal, _ = json.loads("[" + re.sub(r",(\s*[\]}])", r"\1", re.sub(r"(\b[A-Za-z]): ", r'"\1": ', b.rstrip().rstrip(","))) + "]")
            m = None
        else:
            rows, pal, m = make(refs, key)
        res[key] = (rows, pal)
        im = Image.new("RGBA", (len(rows[0]), len(rows)))
        for j, r in enumerate(rows):
            for i, ch in enumerate(r):
                if ch != ".":
                    h = pal[ch]
                    im.putpixel((i, j), (int(h[1:3], 16), int(h[3:5], 16), int(h[5:7], 16), 255))
        im.save(os.path.join(outd, "%s-%s.png" % (key, THR)))
        if m is not None:
            Image.fromarray((m * 255).astype(np.uint8)).save(os.path.join(outd, key + "-mask.png"))
        print(key, len(rows[0]), "x", len(rows))
    open(os.path.join(HERE, "../../js/gunpixels.js"), "w").write(js(res))
