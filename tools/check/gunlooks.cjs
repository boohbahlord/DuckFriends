/* I want the guns that drop from the same loot bag told apart by color (the owner's, Nov 29 07:27Z: "color is the
   ultimate way to tell better difference for the player"). Each gun's finish is data in tools/gunpixels/frompic.py
   (FINISH); this fails if two guns of one bag look alike: each pixel's color (CIE Lab) to the other gun's nearest
   color, averaged both ways, under 9 apart.
   Run: node tools/check/run.mjs gunlooks */
const { fakedPage, fail, noErrors } = require("./lib.cjs");
const MIN = 9;
(async () => {
  const { b, p, errs } = await fakedPage();
  const near = await p.evaluate(async () => {
    const { WEAPON_BAGS } = await import("./js/l4ddrules.js"),
      { GUN_PIXELS } = await import("./js/gunpixels.js");
    const lab = (h) => {
      const [r, g, b] = [1, 3, 5]
        .map((k) => Number.parseInt(h.slice(k, k + 2), 16) / 255)
        .map((c) => (c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92));
      const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116),
        x = f((r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047),
        y = f(r * 0.2126 + g * 0.7152 + b * 0.0722),
        z = f((r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883);
      return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
    };
    const look = (w) => {
      const [rows, pal] = GUN_PIXELS[w],
        n = {};
      for (const r of rows)
        for (const c of r) if (c !== ".") n[c] = (n[c] || 0) + 1;
      const tot = Object.values(n).reduce((a, k) => a + k, 0);
      return Object.entries(n).map(([c, k]) => [lab(pal[c]), k / tot]);
    };
    const one = (A, B) =>
      A.reduce(
        (s, [c, k]) =>
          s +
          k *
            Math.min(
              ...B.map(([d]) => Math.hypot(...c.map((v, i) => v - d[i]))),
            ),
        0,
      );
    const out = [];
    for (const [bag, all] of Object.entries(WEAPON_BAGS)) {
      const ws = [...new Set(all)].filter((w) => GUN_PIXELS[w]);
      for (let i = 0; i < ws.length; i++)
        for (let j = i + 1; j < ws.length; j++) {
          const A = look(ws[i]),
            B = look(ws[j]);
          out.push([bag, ws[i], ws[j], (one(A, B) + one(B, A)) / 2]);
        }
    }
    return out;
  });
  await b.close();
  noErrors(errs);
  if (!near.length) fail("no bags read");
  for (const [bag, a, c, d] of near)
    if (d < MIN)
      fail(
        `the ${bag} bag's ${a} and ${c} look alike (${d.toFixed(1)} apart, under ${MIN})`,
      );
  const low = near.sort((x, y) => x[3] - y[3])[0];
  console.log(`gunlooks: closest ${low[1]}/${low[2]} ${low[3].toFixed(1)}`);
})().catch((e) => {
  fail(e);
  process.exit(1);
});
