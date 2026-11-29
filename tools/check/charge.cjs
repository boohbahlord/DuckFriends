/* I want a swinging melee's charge pinned (the owner's, Nov 28 20:30Z, 20:38Z and 23:20Z; bowdraw.js charges): the
   hammer, the fire axe, the short sword, the pan and the wing charge, and the bow on the same rule (bowdraw.cjs),
   never the knife, the daggers or a gun; each is full after
   twice its own wait between swings (1,760, 1,760, 334, 1,760 and 1,500 ms) and let go full it is a sure crit, one
   ms short it is not (guns.js critOf, every mode's). In Dead Ducks Arcade on Downpour, through the room (the draw, then
   the use): a full charge hits a zombie for twice a plain swing, one let go early for the same as a plain swing, and a
   click (a use that isn't a held one let go: no rel) after a draw that was never let go for a plain swing too.
   Every roll held at 0.99 (no crit of its own, no miss), the clock faked. Run: node tools/check/run.mjs charge */
const { fail, noErrors, fakedPage } = require("./lib.cjs");
(async () => {
  const { b, p, errs } = await fakedPage();
  const got = await p.evaluate(async () => {
    const R = await import("./js/l4ddrules.js"),
      Z = await import("./js/zombies.js"),
      LY = await import("./js/hangout/layout.js"),
      BD = await import("./js/bowdraw.js"),
      { critOf } = await import("./js/guns.js"),
      { l4Room } = await import("./tools/check/l4room.js");
    const SW = ["hammer", "axe", "sword", "pan", "wing"],
      out = {
        not: ["knife", "dagger", "grenade", "handgun"].filter((w) =>
          BD.charges(w),
        ),
        bow: [BD.charges("bow"), BD.drawMost("bow")],
        full: SW.map((w) => [w, BD.drawMost(w)]),
        crit: SW.map((w) => [
          critOf(w, BD.drawMost(w)),
          critOf(w, BD.drawMost(w) - 1) < 1,
        ]),
        hits: {},
      };
    const room = await l4Room(
      "C",
      (r) =>
        r.state.hang?.l4?.r >= 1 &&
        Z.zombies(r.state).some((z) => z.st !== 3 && !z.wk),
    );
    const me = room.me,
      at = [2600, 2000], // (open ground by the road, north of the cars)
      rnd = Math.random;
    const swing = (w, dr, rel = true) => {
      const s = room.state;
      s.pos[me] = {
        ...s.pos[me],
        x: at[0] / LY.W,
        y: at[1] / LY.H,
        z: 0,
        w: w === "wing" ? "" : w,
      };
      const zs = Z.zombies(s);
      zs.forEach((z, k) => {
        Object.assign(
          z,
          k
            ? { x: 100 + k * 30, y: 100, st: 3 }
            : { x: at[0] + 40, y: at[1], st: 2, hp: 50 },
        );
        delete z.k;
      });
      Z.store(s, zs, true);
      const kit = R.kitOf(s, me);
      s.hang.l4a = {
        ...s.hang.l4a,
        [me]: {
          ...kit,
          sl: [w === "wing" ? "" : w, ...kit.sl.slice(1)],
          du: {},
          u: {},
        },
      };
      s.hang.l4k = [];
      s.hang.l4p = { ...s.hang.l4p, [me]: { ...s.hang.l4p[me], hp: 3 } };
      Math.random = () => 0.99;
      window.__now += 5000;
      if (dr != null) {
        room.send({ t: "draw", id: me, w });
        window.__now += dr;
      }
      room.send({
        t: "use",
        id: me,
        what: w,
        ax: 40 / LY.W,
        ay: 0,
        face: 1,
        ...(dr != null && rel ? { rel: 1 } : null),
      });
      Math.random = rnd;
      return 50 - Z.zombies(room.state)[0].hp;
    };
    for (const w of SW)
      out.hits[w] = [
        swing(w),
        swing(w, BD.drawMost(w)),
        swing(w, BD.drawMost(w) - 50),
        swing(w, BD.drawMost(w), false),
      ];
    window.__fake = false;
    return out;
  });
  await b.close();
  noErrors(errs);
  const bad = (m) => fail("charge: " + m + " " + JSON.stringify(got));
  if (got.not.length)
    bad("the knife, the daggers, the bow and grenades never charge");
  if (
    JSON.stringify(got.full) !==
    JSON.stringify([
      ["hammer", 1760],
      ["axe", 1760],
      ["sword", 334],
      ["pan", 1760],
      ["wing", 1500],
    ])
  )
    bad("full after twice its own wait");
  if (got.crit.some(([c, short]) => c !== 1 || !short))
    bad("full a sure crit, a ms short not");
  for (const [w, [plain, full, early, kept]] of Object.entries(got.hits)) {
    if (!(plain > 0) || full !== plain * 2)
      bad(w + ": a full charge hits twice as hard");
    if (early !== plain) bad(w + ": let go early, a plain swing");
    if (kept !== plain)
      bad(w + ": a click after a draw never let go, a plain swing");
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
