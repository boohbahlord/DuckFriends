# ---------- new guns as pixels, from their real measurements (the owner's, Nov 29: "asset creation based on the math")
# Each gun is a list of its parts at their real size in inches, side on, pointing right: x from the butt, y down from
# the top of the barrel's line. Nothing is judged by eye but where a part starts and ends, from the gun's own numbers
# (its length, its barrel's, its magazine's). Made into pixels at one scale for every gun of a kind: a long gun at the
# AK-47's (34.6 in long, 32 pixels: the hand size the rifles already have), a pistol-slot gun at the pistols' (0.6 in a
# pixel, as Noah's pistols, Nov 28). A pixel is a part's if most of it is the part's; a part thinner than a pixel is
# still one pixel thick (a barrel, a rail), so nothing small vanishes. Each part's top row is its light, as the guns'
# shine; round it one pixel of the part beside it, darker (no black ink: none of the guns in the hand has one, the owner's,
# Nov 29), so a rifle is as thick as the AK beside it.
#   python3 tools/gunpixels/guns.py [out-folder]   → rows.json (each gun's rows and colors) and a picture of each
import json, math, os, sys
from PIL import Image

RIFLE, PISTOL = 34.6 / 32, 0.6
MAT = {  # (base, light): the pistols' colors (gunart.js, Noah's, Nov 28) and the guns' wood, steel and brass
    "poly": ("#30343d", "#4a4f5c"),
    "dark": ("#363a44", "#535968"),
    "metal": ("#535968", "#7c8292"),
    "black": ("#2a2d36", "#4a4f5c"),
    "wood": ("#8a4b2a", "#b0602a"),
    # (each old rifle's own wood, so they're told apart, the owner's, Nov 29 05:11Z: from their photos)
    "wood14": ("#9a5a32", "#bd7440"),  # (the M14's: light walnut)
    "woodm1": ("#6e3329", "#8e4a3a"),  # (the Garand's: red walnut)
    "woodbar": ("#5c3a26", "#7d5236"),  # (the BAR's: dark walnut)
    "wood470": ("#3f2216", "#6a3a20"),  # (the double rifle's: deep figured walnut)
    "steel": ("#a4a8b4", "#c9ccd4"),
    "smoke": ("#56707e", "#7f97a5"),
    "brass": ("#c9a24a", "#e0a43a"),
    "vent": ("#7c8292", "#7c8292"),  # (a heat shield: holes every other pixel)
    "ribs": ("#30343d", "#4a4f5c"),  # (a pump's grooves: every other pixel)
}
SHADE = 0.72  # (a gun's edge: the part's own color, darker)
NO_EDGE = {"mp7"}  # (no edge row: it made the MP7 heavy, the owner's, Nov 29 05:11Z)
dark = lambda h: "#%02x%02x%02x" % tuple(round(int(h[k : k + 2], 16) * SHADE) for k in (1, 3, 5))
R = lambda x0, y0, x1, y1: [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
GUNS = {
    # M4 Carbine: 33 in (stock out), 14.5 in barrel, 30-round magazine
    "m4": (RIFLE, [
        ("poly", [(0, 0.0), (5.0, 0.4), (5.0, 2.4), (0, 4.6)]),  # (the stock)
        ("black", R(4.5, 0.5, 8.4, 1.5)),  # (its buffer tube, the stock out)
        ("poly", [(8.4, 2.2), (10.2, 2.2), (9.5, 6.0), (7.6, 5.8)]),  # (the grip)
        ("poly", [(12.4, 2.2), (15.2, 2.2), (16.4, 6.6), (13.6, 7.0)]),  # (the magazine: 30 rounds, its real length below the well)
        ("dark", R(8.0, 0.6, 15.9, 2.6)),  # (the lower receiver)
        ("dark", R(8.0, -1.0, 15.9, 0.8)),  # (the upper)
        ("black", R(8.0, -1.6, 15.9, -1.0)),  # (its flat top rail)
        ("poly", R(15.9, -0.9, 22.8, 1.3)),  # (the handguard)
        ("black", [(22.5, -0.5), (23.1, -2.6), (23.9, -2.6), (24.3, -0.5)]),  # (the front sight)
        ("black", R(22.8, -0.3, 31.4, 0.3)),  # (the barrel)
        ("black", R(31.4, -0.45, 33, 0.45)),  # (the flash hider)
    ]),
    # M14: 44.3 in, 22 in barrel, 20-round magazine, a wooden stock
    "m14": (RIFLE, [
        ("wood14", [(0, -0.3), (8.5, 0.4), (11.5, 0.4), (11.5, 1.4), (9.5, 3.6), (8.1, 3.4), (7.7, 2.4), (0, 4.8)]),  # (the butt and the wrist)
        ("wood14", [(11.5, 0.2), (32, 0.2), (32, 1.4), (11.5, 2.2)]),  # (the forend)
        ("black", R(11, -1.2, 20.3, 0.6)),  # (the receiver: its front where the 22 in barrel starts)
        ("metal", [(11.6, 2.0), (15, 2.0), (15, 2.8), (11.6, 2.8)]),  # (the trigger guard)
        ("black", [(16.2, 1.0), (19.5, 1.0), (19.9, 5.4), (16.6, 5.4)]),  # (the magazine: 3.3 in front to back, 3.5 in under the stock)
        ("black", R(18.6, -2.0, 20, -1.2)),  # (the rear sight)
        ("wood14", R(20.3, -0.9, 31, 0.2)),  # (the handguard over the barrel)
        ("metal", R(31, 0.3, 36.5, 1.0)),  # (the gas cylinder)
        ("black", R(20.3, -0.3, 41.5, 0.3)),  # (the barrel)
        ("black", R(41.5, -0.45, 44.3, 0.45)),  # (the flash suppressor)
        ("black", R(43.2, -1.6, 43.8, -0.4)),  # (the front sight)
    ]),
    # M1 Garand: 43.6 in, 24 in barrel, its 8 rounds inside, a wooden stock, the gas cylinder at the muzzle
    "garand": (RIFLE, [
        ("woodm1", [(0, -0.3), (9.4, 0.4), (11.2, 0.4), (11.2, 1.4), (9.6, 3.6), (8.2, 3.4), (7.8, 2.4), (0, 4.8)]),  # (the butt and the wrist)
        ("woodm1", [(11.2, 0.2), (34, 0.2), (34, 1.3), (22.5, 1.6), (11.2, 2.1)]),  # (the stock under the action, the forend)
        ("metal", R(11.2, 1.9, 15, 2.7)),  # (the trigger guard)
        ("black", R(10.6, -1.1, 19.6, 0.5)),  # (the receiver: its front where the 24 in barrel starts)
        ("black", [(16.4, -2.2), (18.4, -2.2), (18.4, -1.1), (16.4, -1.1)]),  # (the rear sight)
        ("woodm1", R(19.6, -0.9, 33.6, 0.2)),  # (the handguard over the barrel)
        ("black", R(19.6, -0.3, 43.6, 0.3)),  # (the barrel)
        ("metal", R(38, 0.3, 42.6, 1.2)),  # (the gas cylinder)
        ("black", R(42.8, -1.5, 43.4, -0.3)),  # (the front sight)
    ]),
    # FN FAL: 43 in, 21 in barrel, 20-round magazine, the carry handle
    "fal": (RIFLE, [
        ("poly", [(0, 0.0), (10, 0.4), (10, 2.0), (2.4, 4.6), (0, 4.6)]),  # (the stock)
        ("poly", [(13.4, 1.3), (15.2, 1.3), (14.5, 5.2), (12.6, 5.0)]),  # (the grip)
        ("black", [(17.2, 1.3), (20.4, 1.3), (20.9, 6.6), (17.8, 6.8)]),  # (the magazine)
        ("dark", R(10, -1.6, 22, 1.4)),  # (the receiver)
        ("metal", [(18, -2.7), (23, -2.7), (23, -2.2), (18, -2.2)]),  # (the carry handle)
        ("poly", R(22, -1.1, 30, 1.2)),  # (the handguard)
        ("black", R(30, -0.3, 39, 0.3)),  # (the barrel)
        ("black", R(36.4, -2.2, 37.2, -0.3)),  # (the front sight)
        ("black", R(39, -0.5, 43, 0.5)),  # (the flash hider)
    ]),
    # BAR (M1918A2): 47.8 in, 24 in barrel, 20-round magazine, the bipod folded under
    "bar": (RIFLE, [
        ("woodbar", [(0, -0.3), (13, 0.2), (13, 2.0), (3, 4.4), (0, 4.8)]),  # (the stock)
        ("woodbar", [(13.6, 1.6), (15.8, 1.6), (15.2, 4.6), (13.2, 4.4)]),  # (the grip)
        ("black", R(13, -1.6, 26, 1.7)),  # (the receiver)
        ("metal", R(15.8, 1.6, 18.4, 2.4)),  # (the trigger guard)
        ("black", R(19.6, 1.7, 23.6, 5.2)),  # (the magazine)
        ("black", R(23, -2.4, 25, -1.6)),  # (the rear sight)
        ("woodbar", R(26, -0.8, 33, 1.5)),  # (the forend)
        ("metal", R(33, 0.4, 38.5, 1.1)),  # (the gas cylinder)
        ("black", R(26, -0.35, 44.4, 0.35)),  # (the barrel)
        ("metal", R(36, 1.1, 44, 1.6)),  # (the bipod's legs, folded)
        ("black", R(44.4, -0.6, 47.8, 0.6)),  # (the flash hider)
        ("black", R(43.6, -1.6, 44.2, -0.35)),  # (the front sight)
    ]),
    # a double rifle (a .470 Nitro Express): 44 in, 26 in barrels side by side (one seen), a rib, a short forend
    "drifle": (RIFLE, [
        ("wood470", [(0, 0.0), (13.4, 0.8), (14.4, 0.8), (14.4, 2.0), (12.6, 3.2), (11.6, 2.6), (0, 4.6)]),  # (the stock)
        ("steel", [(14.4, -0.7), (18, -0.7), (18, 1.9), (14.4, 2.1)]),  # (the action)
        ("metal", R(14.8, 2.0, 17, 2.7)),  # (the trigger guard)
        ("black", R(18, -0.6, 44, 0.0)),  # (the barrel)
        ("dark", R(18, 0.0, 44, 0.6)),  # (the other, under it as seen)
        ("metal", R(18, -0.9, 44, -0.6)),  # (the rib)
        ("wood470", [(18, 0.6), (25.4, 0.6), (26.2, 1.2), (25.4, 1.7), (18, 1.7)]),  # (the forend)
        ("black", R(21, -1.3, 22, -0.9)),  # (the express sight)
        ("brass", R(43.4, -1.2, 44, -0.9)),  # (the bead)
    ]),
    # SPAS-12, as in Left 4 Dead 2: 31 in with its stock folded over the top (its arm up from the back of the receiver, its
    # flat plate with four holes lying over the receiver), 21.5 in barrel, its tube magazine, the long ribbed pump, the
    # flashlight on the barrel
    "spas": (RIFLE, [
        ("poly", [(1.4, 2.2), (3.6, 2.2), (3.4, 6.3), (0.0, 6.6), (0.2, 4.4)]),  # (the pistol grip)
        ("dark", [(1.3, -0.7), (11.1, -0.7), (11.1, 2.2), (1.3, 2.2), (0.8, 0.6)]),  # (the receiver)
        ("metal", R(4.4, 2.2, 6.7, 3.3)),  # (the trigger guard)
        ("black", [(1.0, -0.2), (7.6, -2.4), (8.2, -1.7), (1.6, 0.5)]),  # (the stock's arm, up from the back)
        ("black", R(7.7, -2.6, 16.8, -0.8)),  # (its plate, over the receiver)
        ("hole", R(8.6, -2.1, 9.8, -1.2)),  # (its holes: four on the real one, two at this size)
        ("hole", R(10.8, -2.1, 12.0, -1.2)),
        ("vent", R(11.1, -0.8, 24.1, -0.2)),  # (the heat shield's slots over the pump)
        ("black", [(11.1, -0.2), (24.1, -0.2), (24.1, 2.2), (23.0, 3.2), (12.0, 3.2), (11.1, 2.6)]),  # (the pump)
        ("ribs", R(14.4, -0.2, 21.8, 3.2)),  # (its grooves: only their real length, as in Left 4 Dead 2)
        ("black", R(24.1, -0.1, 31, 0.8)),  # (the barrel)
        ("black", R(24.1, 1.2, 30.6, 2.1)),  # (the magazine tube)
        ("dark", R(24.2, -0.7, 27.8, 0.8)),  # (the flashlight)
        ("black", R(29.1, -0.7, 29.8, -0.1)),  # (the front sight)
    ]),
    # P90: 19.9 in, 8.3 in tall (its sight's top to its bottom), a bullpup: the see-through magazine along the top, the
    # sight over its front half, the big thumbhole behind the grip, the loop for the front hand ahead of it, the muzzle out
    # of the sloped front
    "p90": (RIFLE, [
        ("poly", [(0, -0.8), (19.0, -0.8), (18.6, 2.4), (16.4, 3.8), (15.8, 4.8), (8.0, 4.8), (5.6, 4.1), (0, 4.1)]),  # (the body: its tall butt, its lower middle; its edge row makes up the real 8.3 in)
        ("hole", [(9.0, 1.4), (10.7, 1.4), (11.1, 1.8), (11.1, 3.1), (10.7, 3.5), (9.0, 3.5), (8.6, 3.0), (8.6, 1.8)]),  # (the thumbhole)
        ("hole", R(13.5, 2.0, 15.3, 3.4)),  # (the front hand's loop)
        ("smoke", R(2.0, -0.8, 15.6, 0.0)),  # (the magazine, see-through)
        ("brass", R(2.6, -0.5, 15.0, -0.2)),  # (its rounds)
        ("poly", [(12.4, -2.6), (18.9, -2.6), (19.3, -0.8), (11.9, -0.8)]),  # (the sight, over the front as the real one's)
        ("smoke", R(17.0, -2.2, 17.8, -1.4)),  # (its glass)
        ("black", R(18.6, 0.8, 19.9, 1.5)),  # (the barrel)
    ]),
    # MP7: 16.7 in (its stock in), 7.1 in barrel, its 20-round magazine in the grip, the foregrip folded
    "mp7": (RIFLE, [
        ("black", R(0, -1.2, 0.9, 2.0)),  # (the stock's pad)
        ("metal", R(0.9, -0.2, 2.4, 0.4)),  # (its rods, pushed in)
        ("poly", R(2.2, -1.4, 13, 1.3)),  # (the body)
        ("black", R(3, -1.9, 12.4, -1.4)),  # (the rail)
        ("poly", [(5.0, 1.3), (7.4, 1.3), (7.2, 5.4), (4.8, 5.4)]),  # (the grip, its 20-round magazine inside)
        ("metal", R(7.4, 1.3, 9.6, 2.6)),  # (the trigger guard)
        ("hole", R(7.6, 1.3, 9.3, 2.3)),  # (its hole, the trigger in it)
        ("poly", R(9.8, 1.3, 12.6, 1.9)),  # (the foregrip, folded up)
        ("black", R(13, -0.2, 16.7, 0.5)),  # (the barrel)
    ]),
    # Skorpion vz. 61: 10.6 in (its wire stock folded over the top), 4.5 in barrel, a curved 20-round magazine
    "skorpion": (PISTOL, [
        ("steel", R(0.4, -1.3, 9.2, -0.85)),  # (the folded stock)
        ("steel", R(9.0, -1.3, 10.4, 1.8)),  # (its butt loop, hanging at the muzzle)
        ("hole", R(9.5, -0.7, 9.9, 1.3)),  # (the loop's hole)
        ("black", R(0.0, -0.8, 8.4, 0.9)),  # (the receiver)
        ("wood", [(0.0, 0.9), (2.0, 0.9), (1.9, 4.9), (0.0, 4.9)]),  # (the grip, at the very back)
        ("metal", R(2.0, 0.9, 3.6, 1.5)),  # (the trigger guard)
        ("black", [(4.6, 0.9), (6.0, 0.9), (6.6, 3.8), (5.1, 4.0)]),  # (the magazine, curving forward)
        ("black", R(8.4, -0.15, 10.6, 0.35)),  # (the barrel)
    ]),
}


def inside(px, py, poly):
    c = False
    for i in range(len(poly)):
        (x1, y1), (x2, y2) = poly[i], poly[i - 1]
        if (y1 > py) != (y2 > py) and px < (x2 - x1) * (py - y1) / (y2 - y1) + x1:
            c = not c
    return c


def make(name):
    s, parts = GUNS[name]
    xs = [p[0] for _, q in parts for p in q]
    ys = [p[1] for _, q in parts for p in q]
    x0, y0 = min(xs), min(ys)
    W, H = math.ceil((max(xs) - x0) / s) + 2, math.ceil((max(ys) - y0) / s) + 2
    grid = [[None] * W for _ in range(H)]
    wide = [[False] * W for _ in range(H)]  # (a pixel of a part longer than tall: a barrel, a stock, a receiver)
    N = 6  # (each pixel looked at in N × N spots)
    for mat, q in parts:
        q = [((x - x0) / s + 1, (y - y0) / s + 1) for x, y in q]
        qx, qy = [p[0] for p in q], [p[1] for p in q]
        thin_y, thin_x = max(qy) - min(qy) < 1.2, max(qx) - min(qx) < 1.2
        for j in range(max(0, int(min(qy)) - 1), min(H, int(max(qy)) + 2)):
            for i in range(max(0, int(min(qx)) - 1), min(W, int(max(qx)) + 2)):
                n = sum(inside(i + (a + 0.5) / N, j + (b + 0.5) / N, q) for a in range(N) for b in range(N))
                cov = n / N / N
                # (a part thinner than a pixel: the pixel row or column its middle is in)
                if thin_y and not thin_x:
                    ok = int((min(qy) + max(qy)) / 2) == j and cov > 0 or cov >= 0.5
                elif thin_x and not thin_y:
                    ok = int((min(qx) + max(qx)) / 2) == i and cov > 0 or cov >= 0.5
                else:
                    ok = cov >= 0.5 or (thin_x and thin_y and cov > 0.2)
                if ok:
                    grid[j][i] = mat
                    wide[j][i] = max(qx) - min(qx) >= max(qy) - min(qy)
    rows, letters = [], {}
    N4 = ((0, 1), (0, -1), (1, 0), (-1, 0))
    for j in range(H):
        row = ""
        for i in range(W):
            m = grid[j][i]
            nb = [grid[j + dj][i + di] for dj, di in N4 if 0 <= j + dj < H and 0 <= i + di < W]
            parts = [q for q in nb if q and q != "hole"]
            vert = [grid[j + dj][i] for dj in (1, -1) if 0 <= j + dj < H and grid[j + dj][i] not in (None, "hole") and wide[j + dj][i]]
            # (above and below a long part only: a magazine's or a grip's length and width stay true, the owner's, Nov 29)
            if not m and vert and s == RIFLE and name not in NO_EDGE:
                parts = vert  # (a long gun's edge: the part beside it, darker; a pistol has none, the owner's)
                c = dark(MAT[max(set(parts), key=parts.count)][0])
            elif not m or m == "hole":  # (a hole stays open)
                row += "."
                continue
            elif "hole" in nb and s == RIFLE:
                c = dark(MAT[m][0])
            else:
                top = j == 0 or grid[j - 1][i] != m
                c = MAT[m][1] if top else MAT[m][0]
                if m == "vent" and i % 2:  # (a hole: the dark behind it)
                    c = "#2a2d36"
                elif m == "ribs" and i % 2:
                    c = dark(MAT[m][0])
            if c not in letters:
                letters[c] = "ABCDEFGHIJLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"[len(letters)]
            row += letters[c]
        rows.append(row)
    # (no empty rows or columns round it)
    while rows and set(rows[0]) == {"."}: rows.pop(0)
    while rows and set(rows[-1]) == {"."}: rows.pop()
    while all(r[0] == "." for r in rows): rows = [r[1:] for r in rows]
    while all(r[-1] == "." for r in rows): rows = [r[:-1] for r in rows]
    return rows, {v: k for k, v in letters.items()}


if __name__ == "__main__":
    out = sys.argv[1] if len(sys.argv) > 1 else "."
    os.makedirs(out, exist_ok=True)
    allg = {}
    for name in GUNS:
        rows, pal = make(name)
        allg[name] = {"rows": rows, "colors": pal}
        im = Image.new("RGBA", (len(rows[0]), len(rows)), (0, 0, 0, 0))
        for j, r in enumerate(rows):
            for i, ch in enumerate(r):
                if ch != ".":
                    h = pal[ch]
                    im.putpixel((i, j), (int(h[1:3], 16), int(h[3:5], 16), int(h[5:7], 16), 255))
        im.save(os.path.join(out, name + ".png"))
        print(name, len(rows[0]), "x", len(rows))
    json.dump(allg, open(os.path.join(out, "rows.json"), "w"), indent=1)
