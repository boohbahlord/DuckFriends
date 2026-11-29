# A gun a free pack has under its own name is that pack's sprite, as its artist drew it (the owner's, Nov 29 10:09Z: "if
# the skin is already that gun because it is labeled as that name, then it becomes that gun"; his picks, 10:55Z: option 1
# of every gun on the sheet). Every sprite points right (the game draws every gun that way and turns it to the aim) and
# is cut to its pixels; no color changed. The packs never go in the repo (their licenses); only these sprites do. A gun
# with no sprite keeps its drawing (js/gunart.js) until one is picked.
# Sizes (the owner's, 10:55Z: "the size of the weapons have to be within that rough range ... no need to upscale lower
# quality if it's good enough"): the game draws these at 64 pixels to a duck, an AK about 80 pixels long, mikkepixel's
# own size. A pack whose AK is near that stays as drawn; one twice as big is halved by the standard pixel-art
# downsample (each 2 x 2 block becomes its most common color, the blocks laid where they keep the colors' shares); one
# half as big is doubled by Scale2x (Andrea Mazzoleni's, the emulators' pixel-art scaler, AdvMAME2x: no new colors, no
# judgment); one two thirds as big is made half again as big by his Scale3x and that downsample.
#   python3 -I tools/gunpixels/frompacks.py GUNPACKS_FOLDER   → js/gunpixels.js
# Credits: mikkepixel (itch.io), 30+ Unique Modern Guns; rezokfrostd1 (itch.io), Guns and Ammo Classics; deymoon
# (deymoon.itch.io), Pixel Gun Pack; Cayden Franklin (opengameart.org), Pixel Art 2D Weapons Pack, CC-BY 4.0; jh2assets
# (jimhatama.itch.io), Modern weapons pack, CC-BY.
import json, os, sys
from collections import Counter
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "../../js/gunpixels.js")
PISTOLS = {"handgun", "glock", "beretta", "deagle", "m29", "revolver"}  # (the pistol slot's picture)
# each pack: where its pictures are, and what brings it to our size (its AK's length: 80, 155, 44, 64, 58 px)
PACKS = {
    "mikkepixel": ("labelled/A-mikkepixel-30-modern-guns/Modern gun pack Asset pack Update 1/%s.png", "as drawn"),
    "rezokfrostd1": ("labelled/B-rezok-guns-and-ammo-classics/RezokPixelGuns/%sFullRightFace.png", "halve"),
    "deymoon": ("1-deymoon-pixel-gun-pack/Guns/%s.png", "double"),
    "caydenfranklin": ("4-oga-pixel-art-2d-weapons-pack/%s.png", "as drawn"),
    "jh2assets": ("3-jh2assets-modern-weapons-pack/normal size/%s.png", "half again"),
}
# our gun: its pack, and its picture there (as the pack names it)
GUNS = {
    "handgun": ("mikkepixel", "Handguns/M1911"),  # (the owner's, Nov 29 11:35Z: the pack's, in its own colors)
    "glock": ("mikkepixel", "Handguns/Glock 17"),
    "beretta": ("mikkepixel", "Handguns/Beretta M9"),
    "deagle": ("mikkepixel", "Handguns/Desert Eagle"),
    "m29": ("deymoon", "Pistols/Png/SmithWesson"),
    "revolver": ("deymoon", "Pistols/Png/Magnum"),  # (our Python)
    "smg": ("mikkepixel", "SMG's/MP5"),
    "ump": ("mikkepixel", "SMG's/UMP"),
    "p90": ("mikkepixel", "SMG's/P90"),
    "mp7": ("mikkepixel", "SMG's/MP7"),
    "tommy": ("deymoon", "SMG's/Png/ThompsonM1"),
    "ak": ("mikkepixel", "Assault Rifles/AK47"),
    "m4": ("mikkepixel", "Assault Rifles/M4 Carbine"),
    "burst": ("mikkepixel", "Assault Rifles/AUG"),
    "fal": ("rezokfrostd1", "FAL/FAL"),
    "sniper": ("deymoon", "Sniper Rifles/Png/M82 Barrett"),
    "shotgun": ("mikkepixel", "Shotguns/MP-133"),
    "spas": ("mikkepixel", "Shotguns/SPAS Shotgun"),
    "sawedoff": ("mikkepixel", "Shotguns/Sawed off shotgun"),
    "glauncher": ("deymoon", "Others/Png/Granade Launcher"),
    "garand": ("caydenfranklin", "M14%20Wood"),  # (the owner's pick of the lookalikes, Nov 29 11:07Z)
    "m14": ("caydenfranklin", "M14"),
    "lmg": ("jh2assets", "US_M249"),  # (the M249 SAW)
}


def shares(im):
    """how much of a picture each color is (none counts as one)"""
    c = Counter(p if p[3] else None for p in im.getdata())
    return {k: v / (im.width * im.height) for k, v in c.items()}


def halve(im):
    """the pixel-art downsample, at the one of the 4 ways the 2 x 2 blocks can fall that keeps each color's share
    nearest the original's (so a thin light barrel between two outlines isn't lost to the grid)"""
    o, best = shares(im), None
    for dx in (0, 1):
        for dy in (0, 1):
            p = Image.new("RGBA", (im.width + dx, im.height + dy))
            p.paste(im, (dx, dy))
            h = blocks(p)
            s = shares(h)
            d = sum(abs(o.get(k, 0) - s.get(k, 0)) for k in set(o) | set(s))
            if best is None or d < best[0]:
                best = (d, h)
    return best[1]


def blocks(im):
    """each 2 x 2 block its most common color (none counts as one); a tie goes to a color over none, then the darker"""
    W, H = (im.width + 1) // 2, (im.height + 1) // 2
    out = Image.new("RGBA", (W, H))
    px = im.load()
    for y in range(H):
        for x in range(W):
            c = Counter(px[i, j] if px[i, j][3] else None for i in (2 * x, 2 * x + 1) for j in (2 * y, 2 * y + 1)
                        if i < im.width and j < im.height)
            best = max(c.items(), key=lambda kv: (kv[1], kv[0] is not None, -sum(kv[0][:3]) if kv[0] else 0))[0]
            out.putpixel((x, y), best or (0, 0, 0, 0))
    return out


def scale2x(im):
    """Scale2x (AdvMAME2x): each pixel P becomes 4, each taking a neighbor's color where two neighbors agree and the
    other two don't (A above, B right, C left, D below; the edges repeat)"""
    px, W, H = im.load(), im.width, im.height
    at = lambda x, y: px[min(max(x, 0), W - 1), min(max(y, 0), H - 1)]
    out = Image.new("RGBA", (W * 2, H * 2))
    for y in range(H):
        for x in range(W):
            P, A, B, C, D = at(x, y), at(x, y - 1), at(x + 1, y), at(x - 1, y), at(x, y + 1)
            e = [P] * 4
            if C != B and A != D:
                e = [A if C == A else P, B if A == B else P, C if D == C else P, D if B == D else P]
            for k, c in enumerate(e):
                out.putpixel((2 * x + k % 2, 2 * y + k // 2), c)
    return out


def scale3x(im):
    """Scale3x (AdvMAME3x): each pixel E becomes 9, its corners and sides taking a neighbor's color by the same rule
    (A B C over D E F over G H I; the edges repeat)"""
    px, W, H = im.load(), im.width, im.height
    at = lambda x, y: px[min(max(x, 0), W - 1), min(max(y, 0), H - 1)]
    out = Image.new("RGBA", (W * 3, H * 3))
    for y in range(H):
        for x in range(W):
            A, B, C, D, E, F, G, H_, I = (at(x + i, y + j) for j in (-1, 0, 1) for i in (-1, 0, 1))
            e = [E] * 9
            if B != H_ and D != F:
                e = [D if D == B else E,
                     B if (D == B and E != C) or (B == F and E != A) else E,
                     F if B == F else E,
                     D if (D == B and E != G) or (D == H_ and E != A) else E,
                     E,
                     F if (B == F and E != I) or (H_ == F and E != C) else E,
                     D if D == H_ else E,
                     H_ if (D == H_ and E != I) or (H_ == F and E != G) else E,
                     F if H_ == F else E]
            for k, c in enumerate(e):
                out.putpixel((3 * x + k % 3, 3 * y + k // 3), c)
    return out


SCALE = {"as drawn": lambda im: im, "halve": lambda im: halve(im), "double": lambda im: scale2x(im),
         "half again": lambda im: halve(scale3x(im))}


def sprite(pack, name):
    """a gun's picture, cut to its pixels, at our size"""
    path, how = PACKS[pack]
    im = Image.open(os.path.join(sys.argv[1], path % name)).convert("RGBA")
    im = SCALE[how](im.crop(im.getbbox()))
    return im.crop(im.getbbox())


def rows_of(im):
    """its pixels, one letter each ('.' none), and the letters' colors"""
    pal, rows = {}, []
    for y in range(im.height):
        line = ""
        for x in range(im.width):
            r, g, b, a = im.getpixel((x, y))
            if not a:
                line += "."
                continue
            c = "#%02x%02x%02x" % (r, g, b)
            if c not in pal:
                pal[c] = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"[len(pal)]
            line += pal[c]
        rows.append(line)
    return rows, {v: k for k, v in pal.items()}


if __name__ == "__main__":
    out = ["/* the guns a free pack has under their own names: its sprites, as drawn, at 64 pixels to a duck",
           "   (tools/gunpixels/frompacks.py writes this; never edited here). Each its picture, one letter a pixel ('.' none),",
           "   and the letters' colors, read into [rows, colors, pistol]. Credits: mikkepixel (itch.io), 30+ Unique Modern",
           "   Guns; rezokfrostd1 (itch.io), Guns and Ammo Classics; deymoon (deymoon.itch.io), Pixel Gun Pack; Cayden",
           "   Franklin (opengameart.org), Pixel Art 2D Weapons Pack, CC-BY 4.0; jh2assets (jimhatama.itch.io), Modern",
           "   weapons pack, CC-BY */",
           "const gun = (pic, colors, pistol = false) => [",
           '  pic.trim().split("\\n"),',
           "  Object.fromEntries(colors.split(\" \").map((c) => [c[0], c.slice(1)])),",
           "  pistol,",
           "];",
           "export const GUN_PIXELS = {"]
    for key, (pack, name) in GUNS.items():
        rows, pal = rows_of(sprite(pack, name))
        out.append("  %s: gun(\n    `\n%s\n`,\n    \"%s\",%s\n  )," % (key, "\n".join(rows), " ".join(k + v for k, v in pal.items()),
                                                                 "\n    true," if key in PISTOLS else ""))
    open(OUT, "w").write("\n".join(out + ["};", ""]))
