/* I want every gun's picture to be a sprite from Jestan's or deymoon's pack, as drawn (tools/gunpixels/frompacks.py, the
   owner's, Nov 29 10:00Z). This fails if a gun's picture doesn't end at its muzzle (game.js puts the shot's flash at the
   picture's far right: an empty column there would put it in the air); or if a straight part leans (the owner's, Nov 29
   08:35Z: "if we were to make a barrel, it would never be diagonalized"): a thin run, 3 pixels tall at most, followed
   column to column at the same height, that steps one row up or down and stays there 3 columns or more on both sides */
const path = require("path"),
  { pathToFileURL } = require("url");
const { fail } = require("./lib.cjs");
/* the first column where a thin straight run steps a row and stays (0: none) */
function leans(rows) {
  const H = rows.length,
    W = rows[0].length,
    runs = (i) => {
      const out = [];
      for (let j = 0; j < H; j++)
        if (rows[j][i] !== ".") {
          let k = j;
          while (k + 1 < H && rows[k + 1][i] !== ".") k++;
          out.push([j, k]);
          j = k;
        }
      return out;
    },
    seen = new Set();
  for (let i0 = 0; i0 < W; i0++)
    for (const r0 of runs(i0)) {
      if (seen.has(i0 + ":" + r0[0]) || r0[1] - r0[0] > 2) continue;
      const tops = [r0[0]];
      let r = r0;
      for (let i = i0 + 1; i < W; i++) {
        const nx = runs(i).filter((q) => q[0] <= r[1] + 1 && q[1] >= r[0] - 1);
        if (
          nx.length !== 1 ||
          nx[0][1] - nx[0][0] !== r[1] - r[0] ||
          Math.abs(nx[0][0] - r[0]) > 1
        )
          break;
        r = nx[0];
        seen.add(i + ":" + r[0]);
        tops.push(r[0]);
      }
      const parts = [1];
      for (let k = 1; k < tops.length; k++)
        if (tops[k] === tops[k - 1]) parts[parts.length - 1]++;
        else parts.push(1);
      if (parts.length > 1 && Math.min(...parts) >= 3) return i0 + parts[0];
    }
  return 0;
}
(async () => {
  const root = path.resolve(__dirname, "../.."),
    { GUN_PIXELS } = await import(
      pathToFileURL(path.join(root, "js/gunpixels.js")).href
    );
  for (const [gun, [rows]] of Object.entries(GUN_PIXELS)) {
    const lean = leans(rows);
    if (lean) fail(`${gun}: a straight part leans at column ${lean}`);
    const W = rows[0].length;
    if (rows.some((r) => r.length !== W))
      fail(`${gun}: rows of different lengths`);
    if (rows.every((r) => r[W - 1] === "."))
      fail(`${gun}: its far right column is empty`);
    if (rows.every((r) => r[0] === "."))
      fail(`${gun}: its far left column is empty`);
  }
})().catch((e) => {
  fail(e);
  process.exit(1);
});
