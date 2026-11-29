# ---------- every gun as pixels made by math from a real side-on photo (the owner's, Nov 29 06:48Z: "the math route for
# every gun"; his rule since 03:07Z: no pixel placed by eye)
# A gun: its photo (in the project's refs folder, never in the repo: shape only), the box it sits in, how it's cut out of
# its background, and its real length. The cut-out is shrunk to the real length at the guns' one scale (a pistol 0.6 in
# a pixel, a long gun 34.6/32 in: the AK-47 32 pixels, a duck's height). A pixel is the gun's if the gun covers at least THR of it. Its color is
# the photo's own color there, put on the game's tones: metal by brightness in fixed steps, wood on the gun's own brown
# (from its photo, so the woods differ), each part's top row is its light.
# A fix the owner asks for goes in its gun's data (its box, its cut), or, for a pixel the math can't get, in
# patches.json (tools/check/gunpixels.cjs fails if one is lost); never by hand in js/gunpixels.js.
#   python3 -I tools/gunpixels/frompic.py REFS OUT   → js/gunpixels.js, and each gun's pixels and cut-out in OUT to look at
#   (needs numpy, scipy, opencv-python-headless; REFS: the photos, in the project's files, never in the repo)
import json, os, sys, tempfile
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd

PISTOL, RIFLE = 0.6, 34.6 / 32
# each gun's metal finish (the owner's, Nov 29 07:27Z: color is how a player tells guns apart, so no two in one loot bag
# look alike): a real finish the gun is made in; a gun not here keeps its photo's own color. Its five tones: the finish
# times these, the photo's darkest fifth of the metal the first ... its brightest the last
FINISH = {
    "glock": "#4e5a3c",  # (OD green frame)
    "beretta": "#2b2d33",  # (Bruniton black)
    "shield": "#80868f",  # (light grey)
    "m29": "#27324c",  # (blued)
    "revolver": "#2c4f96",  # (Colt's Royal Blue)
    "sawedoff": "#9aa1ab",  # (case-hardened steel)
    "smg": "#2b2d33",  # (MP5: black)
    "ump": "#8a7a58",  # (flat dark earth)
    "p90": "#55613f",  # (OD green)
    "mp7": "#7b8089",  # (light grey)
    "tommy": "#55524a",  # (Parkerized)
    "m4": "#6a6d72",  # (tungsten grey Cerakote)
    "fal": "#4e5a3c",  # (OD green furniture)
    "m14": "#4d4c47",  # (Parkerized)
    "garand": "#6a6f60",  # (Parkerized, grey-green)
    "ak": "#2e3340",  # (blued)
    "burst": "#25272b",  # (black receiver and barrel on a mud-tan stock)
    "spas": "#2b2d33",  # (black)
    "shotgun": "#26304a",  # (high-polish blued, a Wingmaster)
    "dbarrel": "#8d939c",  # (bright steel)
    "skorpion": "#2e3340",  # (blued)
    "saiga": "#8a7a58",  # (flat dark earth)
    "sniper": "#8f7f5c",  # (flat dark earth Cerakote)
    "lmg": "#2b2d33",  # (black)
    "glauncher": "#4e5a3c",  # (olive drab)
    "bar": "#4d4c47",  # (Parkerized)
    "drifle": "#2a3650",  # (blued)
}
LADDER = [0.5, 0.72, 1.0, 1.3, 1.65]
METAL_AT = [15, 45, 80, 95]  # (the percentiles of its metal's brightness where each tone starts)
HERE = os.path.dirname(os.path.abspath(__file__))
PATCHES = json.load(open(os.path.join(HERE, "patches.json")))  # (gun: [[x, y, color or null], ...]: tools/check/gunpixels.cjs keeps them)
THR = 0.35  # (a pixel is the gun's if the gun covers this much of it: low, so thin parts like barrels survive)
# gun: (photo, its real length in inches, scale, how: {box (fractions), turn (degrees), flip, cut: "bg"|"grab"|"dark", ...})
GUNS = {
    "glock": ("glock-17-theairguncentre.jpg", 7.95, PISTOL, {"cut": "bg"}),
    "beretta": ("beretta-92-academy.jpg", 8.5, PISTOL, {"cut": "bg"}),
    "shield": ("mp-shield-sportsmansoutdoorsuperstore.jpg", 6.1, PISTOL, {"cut": "bg", "flip": True}),  # (its photo faces left)
    "m29": ("sw-model-29-midwayusa.jpg", 11.875, PISTOL, {"cut": "bg"}),
    "handgun": None,  # (the M1911 is drawn in its duck's own colors, gunart.js PISTOL: its photo, m1911-collectorsfirearms.jpg, waits on the owner)
    "sniper": ("barrett-m82-side.jpg", 57, RIFLE, {"cut": "grab", "rect": (0.04, 0.34, 0.94, 0.69), "not": [(0.43, 0.655, 0.62, 0.72), (0.62, 0.515, 0.94, 0.69), (0.67, 0.34, 0.94, 0.452), (0.445, 0.34, 0.67, 0.445)]}),
    "smg": ("mp5-armsunlimited.jpg", 26.8, RIFLE, {"cut": "bg"}),
    "tommy": ("thompson-side.jpg", 33.5, RIFLE, {"cut": "bg"}),  # (an M1928A1: finned barrel, Cutts compensator)
    "ump": ("ump-45-guncritic.jpg", 27.2, RIFLE, {"cut": "bg"}),
    "lmg": ("m249-saw-fnamerica.jpg", 40.75, RIFLE, {"cut": "grab", "rect": (0, 0.08, 1, 0.64), "not": [(0.72, 0.53, 0.82, 0.64)]}),
    "burst": ("steyr-aug-midwayusa.jpg", 28, RIFLE, {"cut": "bg"}),  # (the Steyr AUG)
    "glauncher": ("m79-cgtrader.jpg", 28.78, RIFLE, {"cut": "bg"}),  # (an M79)
    "flamer": None,  # (no clean side-on photo of the M2's gun alone yet: its drawing stays)
    "deagle": ("desert-eagle-sportsmansoutdoorsuperstore-2.jpg", 10.75, PISTOL, {"cut": "bg"}),
    "revolver": ("colt-python-ammoland.jpg", 9.75, PISTOL, {"cut": "bg"}),
    "ppk": ("walther-ppk-turbosquid.jpg", 6.1, PISTOL, {"cut": "bg", "t": 4}),
    "skorpion": ("skorpion-vz61-loadoutroom.jpg", 10.6, PISTOL, {"cut": "bg"}),
    "p90": ("p90-armsunlimited.jpg", 19.9, RIFLE, {"cut": "bg"}),
    "mp7": ("mp7-militaryfactory.jpg", 16.3, RIFLE, {"cut": "bg"}),
    "m4": ("m4-mag-side.jpg", 32, RIFLE, {"cut": "grab", "rect": (0.015, 0.06, 0.988, 0.965), "not": [(0.53, 0.45, 0.988, 0.965), (0.17, 0.5, 0.265, 0.965), (0.015, 0.06, 0.29, 0.22), (0.52, 0.06, 0.7, 0.18), (0.77, 0.06, 0.988, 0.26)]}),  # (a Colt LE6920, stock in, its 30-round magazine in)
    "shotgun": ("remington-870-stocked-side.jpg", 48.5, RIFLE, {"cut": "bg", "box": (0.014, 0.208, 0.986, 0.791)}),  # (the pump: a Remington 870 Wingmaster)
    "spas": (  # (from its Left 4 Dead 2 picture, the owner's, Nov 29 06:37Z)
        "spas-12-l4d2-storage.jpg", 31, RIFLE, {"cut": "grab", "rect": (0.01, 0.2, 0.99, 0.82)}),
    "fal": ("fn-fal-oldarmsofidaho.jpg", 43, RIFLE, {"cut": "grab", "turn": 8, "rect": (0, 0.18, 0.99, 0.68), "gray": 40}),
    "m14": ("m14-armyhistory.jpg", 44.3, RIFLE, {"cut": "bg"}),
    "garand": ("m1-garand-chelmsfordmilitaria.jpg", 43.6, RIFLE, {"cut": "grab", "turn": 2, "rect": (0, 0.45, 1, 0.75)}),
    "bar": ("bar-m1918-side.jpg", 47, RIFLE, {"cut": "grab", "rect": (0.04, 0.28, 0.99, 0.58), "not": [(0.48, 0.48, 0.9, 0.58), (0.28, 0.5, 0.4, 0.58), (0.04, 0.57, 0.25, 0.6), (0, 0.4, 0.052, 0.6), (0, 0.28, 0.29, 0.36), (0, 0.545, 0.065, 0.6)]}),  # (the M1918; its shadow boxed out)
    "drifle": ("double-rifle-side.jpg", 41, RIFLE, {"cut": "bg"}),
    "ak": ("ak-47-wallpapersafari.jpg", 34.6, RIFLE, {"cut": "bg"}),
    "saiga": ("saiga-12-airsoftgi.jpg", 33, RIFLE, {"cut": "bg"}),  # (the short-barreled one in its photo, stock out)
    "sawedoff": ("sawed-off-rifleshooter.jpg", 36.5, RIFLE, {"cut": "grab", "rect": (0.02, 0.3, 0.99, 0.75)}),
    "dbarrel": ("hammer-double-side.jpg", 45.7, RIFLE, {"cut": "grab", "rect": (0.012, 0.123, 0.988, 0.876), "not": [(0.62, 0.27, 0.988, 0.876), (0.36, 0.45, 0.62, 0.876), (0.012, 0.123, 0.2, 0.3)]}),  # (a Colt 1878: its 30 in barrels give its length)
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
    ys, xs = np.nonzero(m)
    return m[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1], a[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]


def hexs(c):
    return "#%02x%02x%02x" % tuple(int(max(0, min(255, v))) for v in c)


def make(refs, key, thr=THR):
    name, inches, s, how = GUNS[key]
    m, a = cut(photo(refs, name, how), how)
    W = round(inches / s)
    H = max(1, round(m.shape[0] * W / m.shape[1]))
    # (each pixel: how much of it the gun covers, and the gun's mean color there)
    big = (W * 8, H * 8)
    cov = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).resize(big, Image.BILINEAR).resize((W, H), Image.BOX)) / 255
    wsum = np.zeros((H, W, 3))
    for c in range(3):
        ch = Image.fromarray((a[..., c] * m).astype(np.uint8)).resize(big, Image.BILINEAR).resize((W, H), Image.BOX)
        wsum[..., c] = np.asarray(ch) / 255 * 255
    col = wsum / np.maximum(cov[..., None], 1e-3)
    fill = cov >= thr
    # (a thin part a little off the pixel grid, like a long barrel, splits into dashes: a pixel the gun touches between
    # two of its pixels in a row joins them)
    fill[:, 1:-1] |= (cov[:, 1:-1] > 0.1) & fill[:, :-2] & fill[:, 2:]
    r, g, b = col[..., 0], col[..., 1], col[..., 2]
    lum = col.mean(2)
    wood = fill & (r > b + 18) & (r > g + 8)
    # (the gun's own brown: its wood's mean color, in a dark, a middle and a light)
    if wood.any():
        wc = col[wood].mean(0)
        WOOD = [hexs(wc * 0.62), hexs(wc * 0.85), hexs(wc * 1.12)]
        wl = np.percentile(lum[wood], [35, 75])
    metal = fill & ~wood
    mc = np.array([int(FINISH[key][k : k + 2], 16) for k in (1, 3, 5)]) if key in FINISH else col[metal].mean(0)
    METAL = [hexs(mc * f) for f in LADDER]
    ml = np.percentile(lum[metal], METAL_AT) if metal.any() else [0, 0, 0, 0]
    rows = []
    for j in range(H):
        row = []
        for i in range(W):
            if not fill[j, i]:
                row.append(None)
                continue
            if wood[j, i]:
                k, t = "wood", int(np.searchsorted(wl, lum[j, i]))
            else:
                k, t = "metal", int(np.searchsorted(ml, lum[j, i]))
            row.append([k, t])
        rows.append(row)
    for j in range(H):  # (each part's top row: its light, the next tone up)
        for i in range(W):
            p = rows[j][i]
            if p and (j == 0 or not rows[j - 1][i] or rows[j - 1][i][0] != p[0]):
                p[1] += 1
    out, pal = [], {}  # (pal: color → letter, turned round at the end)
    for row in rows:
        line = ""
        for p in row:
            if not p:
                line += "."
                continue
            k, t = p
            c = METAL[min(t, 4)] if k == "metal" else WOOD[min(t, 2)]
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
    for key in keys:
        rows, pal, m = make(refs, key)
        res[key] = (rows, pal)
        im = Image.new("RGBA", (len(rows[0]), len(rows)))
        for j, r in enumerate(rows):
            for i, ch in enumerate(r):
                if ch != ".":
                    h = pal[ch]
                    im.putpixel((i, j), (int(h[1:3], 16), int(h[3:5], 16), int(h[5:7], 16), 255))
        im.save(os.path.join(outd, "%s-%s.png" % (key, THR)))
        Image.fromarray((m * 255).astype(np.uint8)).save(os.path.join(outd, key + "-mask.png"))
        print(key, len(rows[0]), "x", len(rows))
    open(os.path.join(HERE, "../../js/gunpixels.js"), "w").write(js(res))
