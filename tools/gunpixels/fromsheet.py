# Every gun's picture is its sprite from Jestan's Ultimate Weapons Pack, exactly as he drew it (the owner's pick, Nov
# 29 09:58Z and 10:00Z): his sheet is 48 x 24 pixel cells, a column for each kind (1 handguns, 2 SMGs, 3 shotguns,
# 4 assault rifles, 5 single-shot rifles, 6 machine guns, 7 heavy, 8 misc.), each pointing left. A gun takes its cell,
# turned to point right (the game draws every gun that way and turns it to the aim), cut to its pixels; no pixel or
# color changed. The pack itself never goes in the repo (its license: only as part of a game); only these cells do.
# Credit: "Weapon sprites: Jestan (jestan.itch.io), The Ultimate Weapons Pack".
#   python3 -I tools/gunpixels/fromsheet.py SHEET.png   → js/gunpixels.js
import json, os, re, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "../../js/gunpixels.js")
CW, CH = 48, 24
PISTOLS = {"glock", "beretta", "shield", "ppk", "deagle", "m29", "revolver", "skorpion"}  # (the pistol slot's picture)
# our gun: its cell, (column, row), matched by sight
GUNS = {
    "ak": (4, 13),  # AK-47
    "burst": (4, 6),  # Steyr AUG
    "p90": (2, 7),
    "m4": (4, 9),
    "sawedoff": (3, 0),
    "shotgun": (3, 3),  # the pump
    "lmg": (6, 1),  # M249 SAW
    "smg": (2, 6),  # MP5
    "glauncher": (7, 0),  # a revolving grenade launcher, as ours
}
# no exact match in the pack: the closest cells, in the order the owner's pick sheet numbers them (his answer "M14: 2"
# moves m14's second cell up into GUNS). Until he picks, a gun keeps the picture js/gunpixels.js already has.
CHOICES = {
    "sniper": [(5, 10), (5, 7), (5, 12), (5, 11)],  # Barrett
    "dbarrel": [(3, 1), (3, 2), (3, 4)],  # the slug double barrel
    "drifle": [(3, 2), (3, 1), (5, 13)],  # the double rifle
    "spas": [(3, 7), (3, 6), (3, 5)],
    "saiga": [(3, 10), (3, 9), (3, 8)],
    "fal": [(4, 1), (4, 0), (4, 4), (4, 5)],
    "m14": [(4, 2), (5, 13), (5, 4), (4, 12)],
    "garand": [(5, 0), (5, 1), (5, 13), (4, 2)],
    "bar": [(6, 3), (6, 5), (6, 6), (6, 4)],
    "ump": [(2, 8), (2, 9), (2, 3), (2, 0)],
    "mp7": [(2, 3), (2, 4), (2, 1), (2, 0)],
    "tommy": [(2, 13), (4, 3), (2, 12)],
    "skorpion": [(1, 12), (2, 3), (2, 1)],
    "glock": [(1, 1), (1, 8), (1, 4)],
    "beretta": [(1, 4), (1, 2), (1, 1)],
    "shield": [(1, 8), (1, 1), (1, 0)],
    "ppk": [(1, 0), (1, 1), (1, 8)],
    "deagle": [(1, 5), (1, 3), (1, 2)],
    "m29": [(1, 7), (1, 6)],
    "revolver": [(1, 6), (1, 7)],  # the Python
}


def cell(sheet, c, r):
    im = sheet.crop((c * CW, r * CH, (c + 1) * CW, (r + 1) * CH)).transpose(Image.FLIP_LEFT_RIGHT)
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
                pal[c] = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"[len(pal)]
            line += pal[c]
        rows.append(line)
    return rows, {v: k for k, v in pal.items()}


def kept(old, key):
    """a gun's entry as js/gunpixels.js has it (as written here, or formatted)"""
    f = re.search(r"\n  %s: (?:\[([^\n]*)\]|\[(.*?)\n  \]),?\n" % key, old, re.S)
    b = f[1] or f[2]
    rows, pal, _ = json.loads("[" + re.sub(r",(\s*[\]}])", r"\1", re.sub(r"(\b[A-Za-z]): ", r'"\1": ', b.rstrip().rstrip(","))) + "]")
    return rows, pal


if __name__ == "__main__":
    sheet = Image.open(sys.argv[1]).convert("RGBA")
    old = open(OUT).read()
    out = ["/* every gun's picture: its sprite from Jestan's Ultimate Weapons Pack, as he drew it, turned to point right",
           "   (tools/gunpixels/fromsheet.py writes this; never edited here; a gun still waiting for the owner's pick keeps",
           "   its picture). [rows, colors, pistol] each, one letter a pixel ('.' none).",
           "   Credit: Jestan (jestan.itch.io), The Ultimate Weapons Pack */", "export const GUN_PIXELS = {"]
    for key in list(GUNS) + list(CHOICES):
        rows, pal = rows_of(cell(sheet, *GUNS[key])) if key in GUNS else kept(old, key)
        out.append("  %s: [%s, %s, %s]," % (key, json.dumps(rows), json.dumps(pal), "true" if key in PISTOLS else "false"))
    open(OUT, "w").write("\n".join(out + ["};", ""]))
