/* I want the guns in realistic colors only (the owner's, Nov 29 08:33Z: "No gun should be blue. No gun should be green.
   No gun should be desert camo. There's only an appropriate variety of browns to differentiate other brown guns"):
   1. every gun made from its photo uses only the guns' own grays and browns (gunparts.js GUN_METALS, GUN_WOODS); a
      gun he approved as it is (the Desert Eagle) keeps its own;
   2. two wooden guns that drop from the same loot bag have different browns (their most used one).
   Run: node tools/check/run.mjs gunlooks */
const { fakedPage, fail, noErrors } = require("./lib.cjs");
const APPROVED = ["deagle"]; // (tools/gunpixels/frompic.py APPROVED)
(async () => {
  const { b, p, errs } = await fakedPage();
  const got = await p.evaluate(async () => {
    const { WEAPON_BAGS } = await import("./js/l4ddrules.js"),
      { GUN_PIXELS } = await import("./js/gunpixels.js"),
      { GUN_METALS, GUN_WOODS } = await import("./js/gunparts.js");
    const guns = {};
    for (const [w, [rows, pal]] of Object.entries(GUN_PIXELS)) {
      const n = {};
      for (const r of rows)
        for (const c of r) if (c !== ".") n[pal[c]] = (n[pal[c]] || 0) + 1;
      const woods = Object.keys(n).filter((c) => GUN_WOODS.includes(c));
      guns[w] = {
        off: Object.keys(n).filter(
          (c) => !GUN_METALS.includes(c) && !GUN_WOODS.includes(c),
        ),
        brown: woods.sort((a, c) => n[c] - n[a])[0] || null,
      };
    }
    return { guns, bags: WEAPON_BAGS };
  });
  await b.close();
  noErrors(errs);
  const { guns, bags } = got;
  if (!Object.keys(guns).length) fail("no guns read");
  for (const [w, g] of Object.entries(guns))
    if (g.off.length && !APPROVED.includes(w))
      fail(`${w} has colors that aren't the guns': ${g.off.join(" ")}`);
  for (const [bag, all] of Object.entries(bags)) {
    const by = {};
    for (const w of new Set(all)) {
      const c = guns[w] && guns[w].brown;
      if (!c || APPROVED.includes(w)) continue;
      if (by[c])
        fail(`the ${bag} bag's ${by[c]} and ${w} are the same brown ${c}`);
      by[c] = w;
    }
  }
})().catch((e) => {
  fail(e);
  process.exit(1);
});
