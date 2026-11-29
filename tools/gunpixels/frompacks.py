# A gun that a pack has under its own name is that pack's sprite, exactly as its artist drew it (the owner's, Nov 29
# 10:09Z: "if the skin is already that gun because it is labeled as that name, then it becomes that gun"; any color in
# them is fine). deymoon's Pixel Gun Pack: one picture a gun, already pointing right (the game draws every gun that way
# and turns it to the aim), cut to its pixels; no pixel or color changed, and one pack pixel is one of ours. The pack
# never goes in the repo (its license: not on its own); only these sprites do. A gun with no sprite of its own keeps its
# drawing (js/gunart.js) until the new packs come.
# Credit: "Gun sprites: deymoon (deymoon.itch.io)".
#   python3 -I tools/gunpixels/frompacks.py DEYMOON_FOLDER   → js/gunpixels.js
import json, os, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "../../js/gunpixels.js")
PISTOLS = {"deagle", "m29", "revolver"}  # (the pistol slot's picture)
# our gun: its picture in the pack ("folder/name", as he labels it)
GUNS = {
    "ak": "Rifles/AK47",
    "m4": "Rifles/M4A1",
    "smg": "SMG's/MP5",
    "p90": "SMG's/P90",
    "tommy": "SMG's/ThompsonM1",
    "sawedoff": "Shotguns/Sawed off Shotgun",
    "spas": "Shotguns/SPAS 12",
    "sniper": "Sniper Rifles/M82 Barrett",
    "glauncher": "Others/Granade Launcher",
    "deagle": "Pistols/DesertEagle",
    "m29": "Pistols/SmithWesson",
    "revolver": "Pistols/Magnum",  # (our Python)
}


def sprite(at):
    """a gun's sprite, cut to its pixels"""
    im = Image.open(os.path.join(sys.argv[1], "Guns", os.path.dirname(at), "Png", os.path.basename(at) + ".png"))
    im = im.convert("RGBA")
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


if __name__ == "__main__":
    out = ["/* the guns a pack has under their own names: deymoon's sprites, as he drew them (tools/gunpixels/frompacks.py",
           "   writes this; never edited here). [rows, colors, pistol] each, one letter a pixel ('.' none).",
           "   Credit: deymoon (deymoon.itch.io), Pixel Gun Pack */", "export const GUN_PIXELS = {"]
    for key, at in GUNS.items():
        rows, pal = rows_of(sprite(at))
        out.append("  %s: [%s, %s, %s]," % (key, json.dumps(rows), json.dumps(pal), "true" if key in PISTOLS else "false"))
    open(OUT, "w").write("\n".join(out + ["};", ""]))
