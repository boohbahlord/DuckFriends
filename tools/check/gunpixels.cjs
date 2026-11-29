/* I want every gun made from its photo by math (tools/gunpixels/frompic.py, the owner's, Nov 29 06:48Z), and a fix
   of mine that the math can't make kept as data (tools/gunpixels/patches.json: gun → [x, y, color or null]). This fails
   if a run of the script, or a hand edit of js/gunpixels.js, lost one; or if a gun's picture doesn't end at its muzzle
   (game.js puts the shot's flash at the picture's far right: an empty column there would put it in the air) */
const fs = require("fs"),
  path = require("path"),
  { pathToFileURL } = require("url");
const { fail } = require("./lib.cjs");
(async () => {
  const root = path.resolve(__dirname, "../.."),
    { GUN_PIXELS } = await import(
      pathToFileURL(path.join(root, "js/gunpixels.js")).href
    ),
    patches = JSON.parse(
      fs.readFileSync(path.join(root, "tools/gunpixels/patches.json"), "utf8"),
    );
  for (const [gun, fixes] of Object.entries(patches)) {
    const [rows, pal] = GUN_PIXELS[gun] || [];
    if (!rows) {
      fail(`${gun}: patched, but it has no pixels`);
      continue;
    }
    for (const [x, y, c] of fixes) {
      const ch = (rows[y] || "")[x],
        got = ch === "." ? null : pal[ch];
      if (got !== c)
        fail(`${gun}: the owner's pixel at ${x},${y} is ${got}, not ${c}`);
    }
  }
  for (const [gun, [rows]] of Object.entries(GUN_PIXELS)) {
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
