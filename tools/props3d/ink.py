# a 3D render (car.html) finished as the game's drawings are: the game's ink line (artbase.js ln: 2.4 wide, #1c1c28)
# along every edge between two faces and round the outside, found by color (a pixel is on a line if a pixel within half
# the line's width is another solid color or not solid); then what's on the glass laid over it, without ink, as carSVG
# draws it; then cut into strips SW plan units wide, each its own picture (each drawn in front of or behind a duck by
# its own depth: stationmap.js TURNED). python3 ink.py base.png glass.png out-prefix S SW
import sys
import numpy as np
from PIL import Image

src, gl, out, S, SW = sys.argv[1], sys.argv[2], sys.argv[3], float(sys.argv[4]), int(sys.argv[5])
a = np.array(Image.open(src).convert("RGBA")).astype(np.int32)
solid = a[..., 3] == 255
key = np.where(solid, (a[..., 0] << 16) | (a[..., 1] << 8) | a[..., 2], -1)
r = max(1, round(1.2 * S))
edge = np.zeros(solid.shape, bool)
H, W = key.shape
pad = np.pad(key, r, constant_values=-1)
for dy in range(-r, r + 1):
    for dx in range(-r, r + 1):
        if dx * dx + dy * dy > r * r:
            continue
        nb = pad[r + dy : r + dy + H, r + dx : r + dx + W]
        edge |= (nb != key) & (solid | (nb >= 0))
a[edge] = [0x1C, 0x1C, 0x28, 255]
g = np.array(Image.open(gl).convert("RGBA")).astype(np.int32)
on = g[..., 3] > 0
a[on] = g[on]
img = Image.fromarray(a.astype(np.uint8))
step = round(SW * S)
n = 0
for x in range(0, W, step):
    img.crop((x, 0, min(W, x + step), H)).save(f"{out}-{n}.png", optimize=True)
    n += 1
print(n)
