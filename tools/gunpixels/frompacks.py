# Every gun's picture is a sprite from one of two packs, exactly as its artist drew it (the owner's picks, Nov 29 09:58Z,
# 10:00Z and 10:09Z: a gun a pack has under its own name, or matched by sight, takes that sprite; any color in them is
# fine). Jestan's Ultimate Weapons Pack is one sheet of 48 x 24 pixel cells, a column for each kind (1 handguns, 2 SMGs,
# 3 shotguns, 4 assault rifles, 5 single-shot rifles, 6 machine guns, 7 heavy, 8 misc.), each pointing left, so a gun
# takes its cell turned to point right (the game draws every gun that way and turns it to the aim). deymoon's Pixel Gun
# Pack is one picture a gun, already pointing right. Each is cut to its pixels; no pixel or color changed, and one pack
# pixel is one of ours. The packs never go in the repo (their licenses: only as part of a game); only these sprites do.
# Credits: "Weapon sprites: Jestan (jestan.itch.io), The Ultimate Weapons Pack"; "Gun sprites: deymoon (deymoon.itch.io)".
#   python3 -I tools/gunpixels/frompacks.py JESTAN_SHEET.png DEYMOON_FOLDER   → js/gunpixels.js
import json, os, re, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "../../js/gunpixels.js")
CW, CH = 48, 24
PISTOLS = {"glock", "beretta", "shield", "ppk", "deagle", "m29", "revolver", "skorpion"}  # (the pistol slot's picture)
# our gun: its Jestan cell (column, row), or its deymoon picture ("folder/name")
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
    "sniper": "Sniper Rifles/M82 Barrett",
    "spas": "Shotguns/SPAS 12",
    "deagle": "Pistols/DesertEagle",
    "m29": "Pistols/SmithWesson",
    "revolver": "Pistols/Magnum",  # (our Python)
    "tommy": "SMG's/ThompsonM1",
}
# in neither pack: the closest sprites, in the order the owner's pick sheet numbers them (his answer "M14: 2" moves m14's
# second one up into GUNS). Until he picks, a gun keeps the picture js/gunpixels.js already has.
CHOICES = {
    "glock": [(1, 1), (1, 8), (1, 4)],
    "beretta": [(1, 4), (1, 2), (1, 1), "Pistols/Luger"],
    "shield": [(1, 8), (1, 1), (1, 0)],
    "ppk": [(1, 0), (1, 1), (1, 8), "Pistols/Luger"],
    "skorpion": [(1, 12), (2, 3), "SMG's/Uzi", "Pistols/C96"],
    "mp7": [(2, 3), (2, 4), (2, 1), "SMG's/Uzi"],
    "ump": [(2, 8), (2, 9), "SMG's/Kriss Vector", (2, 3)],
    "fal": [(4, 1), (4, 0), (4, 4), "Rifles/IMI Galil"],
    "m14": [(4, 2), (5, 13), (5, 4), "Sniper Rifles/Dragunov"],
    "garand": [(5, 0), (5, 1), (5, 13), "Rifles/Winchester"],
    "bar": [(6, 3), (6, 5), (6, 6), (6, 4)],
    "drifle": [(3, 2), (3, 1), (5, 13), "Sniper Rifles/Martini Henry"],  # the double rifle
    "saiga": [(3, 10), (3, 9), "Shotguns/AA-12", "Shotguns/Benelli M4 Super 90"],
    "dbarrel": [(3, 1), (3, 2), (3, 4)],  # the slug double barrel
}


def sprite(at):
    """a gun's sprite, pointing right, cut to its pixels"""
    if isinstance(at, str):
        im = Image.open(os.path.join(sys.argv[2], "Guns", os.path.dirname(at), "Png", os.path.basename(at) + ".png"))
        im = im.convert("RGBA")
    else:
        c, r = at
        im = SHEET.crop((c * CW, r * CH, (c + 1) * CW, (r + 1) * CH)).transpose(Image.FLIP_LEFT_RIGHT)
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
    SHEET = Image.open(sys.argv[1]).convert("RGBA")
    old = open(OUT).read()
    out = ["/* every gun's picture: its sprite from Jestan's or deymoon's pack, as drawn, pointing right (tools/gunpixels/",
           "   frompacks.py writes this; never edited here; a gun still waiting for the owner's pick keeps its picture).",
           "   [rows, colors, pistol] each, one letter a pixel ('.' none). Credits: Jestan (jestan.itch.io), The Ultimate",
           "   Weapons Pack; deymoon (deymoon.itch.io), Pixel Gun Pack */", "export const GUN_PIXELS = {"]
    for key in list(GUNS) + list(CHOICES):
        rows, pal = rows_of(sprite(GUNS[key])) if key in GUNS else kept(old, key)
        out.append("  %s: [%s, %s, %s]," % (key, json.dumps(rows), json.dumps(pal), "true" if key in PISTOLS else "false"))
    open(OUT, "w").write("\n".join(out + ["};", ""]))
