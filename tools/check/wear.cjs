/* I want a melee weapon's wear to stick (the owner's, Nov 28 21:10Z: the knife "was at 25% forever ... then went down
   to 23% ... without actually ever seeing 24%"): in Dead Ducks Arcade on Downpour, 10 knife hits on 5 HP zombies each
   take the HP they took off the knife's wear (wearDown), no more and no less, and the bar's percent under the knife
   (l4ddbar.js count) never skips a percent and goes down. Every roll held at 0.5, the clock faked. Run: node tools/check/run.mjs wear */
const { fail, noErrors, fakedPage } = require("./lib.cjs");
(async () => {
  const { b, p, errs } = await fakedPage();
  const got = await p.evaluate(async () => {
    const R = await import("./js/l4ddrules.js"),
      Z = await import("./js/zombies.js"),
      LY = await import("./js/hangout/layout.js"),
      BAR = await import("./js/l4ddbar.js"),
      { l4Room } = await import("./tools/check/l4room.js");
    const room = await l4Room("W", (r) =>
      Z.zombies(r.state).some((z) => z.st !== 3),
    );
    const me = room.me,
      at = [2600, 2000], // (open ground by the road, north of the cars)
      rnd = Math.random,
      hits = [];
    let now = window.__now;
    for (let i = 0; i < 10; i++) {
      const s = room.state;
      s.pos[me] = {
        ...s.pos[me],
        x: at[0] / LY.W,
        y: at[1] / LY.H,
        z: 0,
        w: "knife",
      };
      const zs = Z.zombies(s);
      zs.forEach((z, k) => {
        Object.assign(
          z,
          k
            ? { x: 100 + k * 30, y: 100, st: 3 }
            : { x: at[0] + 40, y: at[1], st: 2, hp: 5 },
        );
        delete z.k;
      });
      Z.store(s, zs, true);
      s.hang.l4k = [];
      s.hang.l4p = { ...s.hang.l4p, [me]: { ...s.hang.l4p[me], hp: 3 } };
      const was = R.durLeft(R.kitOf(s, me), "knife"),
        bar0 = BAR.count("knife", R.kitOf(s, me));
      Math.random = () => 0.5;
      R.l4Use(
        s,
        { id: me, what: "knife", ax: 40 / LY.W, ay: 0 },
        (now += 3000),
      );
      Math.random = rnd;
      const z = Z.zombies(s)[0],
        k = R.kitOf(s, me);
      hits.push({
        took: 5 - Math.max(0, z.hp),
        wore: Math.round((was - R.durLeft(k, "knife")) * 100) / 100,
        bar0,
        bar: BAR.count("knife", k),
        has: k.sl.includes("knife"),
      });
    }
    window.__fake = false;
    return { hits };
  });
  await b.close();
  noErrors(errs);
  const bad = (m) => fail("wear: " + m + " " + JSON.stringify(got));
  if (got.hits.length !== 10 || got.hits.some((h) => !(h.took > 0)))
    return bad("10 hits that land");
  if (got.hits.some((h) => h.wore !== h.took))
    bad("each hit wears the HP it took off");
  if (
    got.hits.some(
      (h) => h.has && Number.parseInt(h.bar0) - Number.parseInt(h.bar) > 1,
    )
  )
    bad("the bar never skips a percent");
  if (Number.parseInt(got.hits[0].bar0) <= Number.parseInt(got.hits.at(-1).bar))
    bad("the bar goes down");
  console.log("wear: " + got.hits.map((h) => h.bar).join(" "));
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
