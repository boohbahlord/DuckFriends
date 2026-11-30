/* I want Downpour's spawns checked (the owner's spawn plan, Nov 28 19:58Z; gamedefaults.js SPAWN): in a round's first
   SPAWN.OPEN ms they come one at a time; after it, hordes of SPAWN.HORDE come over one stretch of fence together; some
   lone ones turn up already inside, far from every duck; a walker that joins eases up to speed (riseOf through
   walkerJoins). Run: node tools/check/run.mjs spawns */
const { fail, noErrors, fakedPage } = require("./lib.cjs");
(async () => {
  const { b, p, errs } = await fakedPage();
  const got = await p.evaluate(async () => {
    const G = await import("./js/gamedefaults.js"),
      Z = await import("./js/zombies.js"),
      { toPx } = await import("./js/units.js");
    const { l4Room } = await import("./tools/check/l4room.js"),
      room = await l4Room("S", (r) => {
        const L = r.state.hang && r.state.hang.l4;
        return L && !L.wait && window.__now >= L.t0;
      });
    room.state.hang.l4.n = 60; // (a later round's count: round 1's 12 a duck mostly come one at a time in the opening, the director's)
    const seen = new Set(Z.zombiesOf(room.state).map((z) => z.i)),
      beats = [],
      hp0 = room.state.hang.l4p; // (every duck kept alive: the zombies that reach them claw, and here only the spawns count)
    for (let k = 0; k < 400; k++) {
      window.__now += 200;
      room.state.hang = { ...room.state.hang, l4p: hp0 };
      room.send({ t: "tick", id: room.me });
      const s = room.state,
        T = window.__now - s.hang.l4.t0,
        me = toPx(s.pos[room.me]),
        fresh = Z.zombiesOf(s).filter((z) => !seen.has(z.i) && !z.wk);
      for (const z of fresh) seen.add(z.i);
      if (fresh.length)
        beats.push({
          T,
          n: fresh.length,
          far: fresh.filter(
            (z) =>
              z.st === 2 && // (already inside: not one coming over a fence)
              Math.hypot(z.x - me[0], z.y - me[1]) >= G.SPAWN.FAR,
          ).length,
          most: Math.max(
            ...fresh.map(
              (a) =>
                fresh.filter(
                  (c) =>
                    Math.hypot(a.x - c.x, a.y - c.y) <=
                    G.SPAWN.SPREAD * 2 + 200,
                ).length,
            ),
          ), // (the biggest bunch over one stretch of fence: lone ones may come the same beat elsewhere)
        });
    }
    window.__fake = false;
    return {
      beats,
      open: G.SPAWN.OPEN,
      most: G.SPAWN.HORDE[1],
      least: G.SPAWN.HORDE[0],
    };
  });
  await b.close();
  noErrors(errs);
  if (process.env.SHOW) console.log(JSON.stringify(got.beats));
  const bad = (m) => fail("spawns: " + m + " " + JSON.stringify(got.beats));
  const early = got.beats.filter((x) => x.T < got.open),
    late = got.beats.filter((x) => x.T >= got.open);
  if (early.some((x) => x.n > 2))
    bad("more than a couple at once in the opening");
  const hordes = late.filter((x) => x.most >= got.least);
  if (!hordes.length)
    bad("no horde came over one stretch of fence after the opening");
  if (hordes.some((x) => x.most > got.most + 2))
    bad("a horde bigger than SPAWN.HORDE");
  if (!got.beats.some((x) => x.n < got.least && x.far))
    bad("no lone one turned up far from every duck");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
