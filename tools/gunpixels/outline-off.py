# (used once, Nov 29: the pistols in gunart.js lost their ink outline this way; kept to redo it if the owner asks) python3 tools/gunpixels/outline-off.py js/gunart.js
# take a pixel drawing's ink outline off but keep its shape: ink beside the outside AND beside a colored pixel is the
# outline (taken off); other ink is part of the shape (a trigger guard, a hammer) and stays, the color beside it, darker;
# any shape ink left floating is joined back by the outline pixels that held it
import re, sys, collections
p = sys.argv[1]; s = open(p).read()
INKS = {"PK", "INK_DARK"}; SH = 0.72
dark = lambda h: "#%02x%02x%02x" % tuple(round(int(h[k:k+2], 16) * SH) for k in (1, 3, 5))
pat = re.compile(r'pixelsSVG\(\s*\[(.*?)\]\s*,\s*\{(.*?)\}\s*,?\s*\)', re.S)
N4 = ((0, 1), (0, -1), (1, 0), (-1, 0)); N8 = N4 + ((1, 1), (1, -1), (-1, 1), (-1, -1))
def fix(m):
    rows = re.findall(r'"([^"]*)"', m[1]); body = m[2]
    pal = dict(re.findall(r'(\w):\s*("#[0-9a-fA-F]{6}"|PK|INK_DARK)', body))
    ink = {k for k, v in pal.items() if v in INKS}
    if not ink: return m[0]
    H, W = len(rows), len(rows[0]); g = [list(r) for r in rows]
    col = {k: v.strip('"') for k, v in pal.items() if v not in INKS}
    at = lambda j, i: g[j][i] if 0 <= j < H and 0 <= i < W else "."
    def outer(j, i):
        return at(j, i) in ink and "." in [at(j + a, i + b) for a, b in N4]
    def edge(j, i, a, b):  # (outer ink with a colored pixel on side (a, b) and the outside on the other)
        return outer(j, i) and at(j + a, i + b) in col and at(j - a, i - b) == "."
    out, keep = set(), set()
    for j in range(H):
        for i in range(W):
            if g[j][i] not in ink: continue
            hit = False
            for a, b in N4:  # (a straight run of edge, 3 or more long, along a part's side: outline)
                if not edge(j, i, a, b): continue
                da, db = (0, 1) if a else (1, 0)
                n0 = n1 = 0
                while edge(j - (n0 + 1) * da, i - (n0 + 1) * db, a, b): n0 += 1
                while edge(j + (n1 + 1) * da, i + (n1 + 1) * db, a, b): n1 += 1
                if n0 + n1 + 1 >= 3: hit = True
            (out if hit else keep).add((j, i))
    # (an outline's corner left alone, beside no color and no other shape ink: outline too)
    for q in [q for q in keep if outer(*q)]:
        j, i = q
        if not any(at(j + a, i + b) in col or (j + a, i + b) in keep for a, b in N4):
            keep.discard(q); out.add(q)
    used = set(pal); newl = {}
    res = [r[:] for r in g]
    for j, i in out: res[j][i] = "."
    for j, i in keep:
        pick = None
        for rad in (1, 2, 3, 4):
            c = collections.Counter(at(j + a, i + b) for a in range(-rad, rad + 1) for b in range(-rad, rad + 1) if at(j + a, i + b) in col)
            if c:
                pick = min(c.items(), key=lambda kv: (-kv[1], sum(int(col[kv[0]][k:k+2], 16) for k in (1, 3, 5))))[0]; break
        h = dark(col[pick])
        if h not in newl:
            L = next(x for x in "ABCDEFGHIJLMNOPQRTUVXYZabcdefghijlmnpqrtuvxz0123456789" if x not in used); used.add(L); newl[h] = L
        res[j][i] = newl[h]
    rows2 = ",\n".join('    "%s"' % "".join(r) for r in res)
    entries = re.findall(r'(\s*(?://[^\n]*\n\s*)?)(\w):\s*([^,\n]+),?(\s*//[^\n]*)?', body)
    items = [f'    {k}: {v.strip()},{com or ""}' for pre, k, v, com in entries if v.strip() not in INKS]
    items += [f'    {L}: "{h}", // (shape ink: the color beside it, darker)' for h, L in newl.items()]
    return "pixelsSVG(\n  [\n" + rows2 + ",\n  ],\n  {\n" + "\n".join(items) + "\n  },\n)"
open(p, "w").write(pat.sub(fix, s))
