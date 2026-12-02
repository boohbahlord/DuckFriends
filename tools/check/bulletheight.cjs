/* I want a bullet's height known along its line (the owner's, Dec 1 22:30Z: "From its muzzle height and the angle
   down (or up) to what it was aimed at, a bullet's height along its line is known ... So a steep shot down from a roof
   hits the one zombie and goes into the ground, not through every zombie behind it"). In Dead Ducks Arcade on Downpour,
   with the sniper (it goes through three):
   1. on level ground, aimed at the ground far off: it flies level and goes through the zombies in its way, as before;
   2. from the gas station's roof, my mouse on a zombie below: it hits that one and goes into the ground behind it;
   3. from the roof, aimed at the ground far past a near zombie: it passes over the near one and hits one by that spot;
   4. from the ground, my mouse on a zombie up on the roof: angled up, it hits it;
   5. the shotgun's pellets each fly on the same line down;
   6. my mouse on a zombie I see: the shot is aimed at that zombie (game.js myTarget).
   Run: node tools/check/run.mjs bulletheight */
const { chromium } = require("playwright");
const { fail, noErrors, gameOn } = require("./lib.cjs");
(async () => {
  const b = await chromium.launch(),
    errs = [];
  const p = await b.newPage({ viewport: { width: 1100, height: 700 } });
  p.on("pageerror", (e) => errs.push(String(e).slice(0, 200)));
  await gameOn(p, "l4dd", "downpour");
  const got = await p.evaluate(async () => {
    const R = await import("./js/l4ddrules.js"),
      Z = await import("./js/zombies.js"),
      L = await import("./js/hangout/layout.js"),
      LH = await import("./js/hangout/layoutheights.js"),
      GS = await import("./js/hangout/stationmap.js"),
      S = GS.STATION,
      { W, H } = L,
      cy = (S.y0 + S.y1) / 2,
      top = L.floorH((S.x0 + S.x1) / 2, cy, 1e4),
      roofK = GS.DECKS.indexOf(LH.deckAt(S.x0 + 100, cy, top)),
      live = window._r.state,
      me = window._r.me,
      rnd = Math.random;
    Math.random = () => 0.99; // (no miss and no crit)
    /* I fire w from (x, y, z), with a (ai: a zombie's number; to: world px from my feet), at the zombies zs: [x, k]
       (k: on the roof) along y = cy; which were hit, and the shots' rises */
    const shoot = (w, x, z, a, zs) => {
      const s = structuredClone(live),
        now = 1e7;
      s.hang.l4 = { ...s.hang.l4, wait: null, t0: 0, over: 0 };
      s.pos[me] = { ...s.pos[me], x: x / W, y: cy / H, z };
      const m = s.hang.l4a[me];
      s.hang.l4a[me] = {
        ...m,
        sl: [w, ...m.sl.slice(1)],
        am: { ...m.am, [w]: [8, 40] },
        u: {},
        rw: "",
        rl: 0,
      };
      s.shots = [];
      Z.store(
        s,
        zs.map(([zx, k], i) => ({
          i: i + 1,
          x: zx,
          y: cy,
          hp: 1e4,
          st: k ? 7 : 2,
          ...(k ? { k: roofK } : {}),
          l: [1, 1],
          a: -1e6,
          dir: 0,
        })),
      );
      const dx = a.to ? a.to[0] : 1;
      R.l4Use(
        s,
        {
          id: me,
          what: w,
          face: 1,
          ax: Math.sign(dx),
          ay: 0,
          ...(a.ai ? { ai: a.ai } : {}),
          ...(a.to ? { to: [a.to[0] / W, a.to[1] / H] } : {}),
        },
        now,
      );
      const sl = s.shots.map((o) => o.sl);
      for (let t = 0; t <= 2000; t += 16) R.l4Shots(s, now + t);
      return { hit: Z.zombies(s).map((o) => o.hp < 1e4), sl };
    };
    const out = { top };
    out.level = shoot("sniper", S.x0 - 900, 0, { to: [-500, 0] }, [
      [S.x0 - 1150],
      [S.x0 - 1300],
    ]);
    out.down = shoot("sniper", S.x0 + 40, top, { ai: 1, to: [-1, 0] }, [
      [S.x0 - 150],
      [S.x0 - 300],
    ]);
    out.past = shoot("sniper", S.x0 + 40, top, { to: [-640, 0] }, [
      [S.x0 - 150],
      [S.x0 - 580],
    ]);
    out.up = shoot("sniper", S.x0 - 300, 0, { ai: 1, to: [1, 0] }, [
      [S.x0 + 100, 1],
    ]);
    out.pellets = shoot("shotgun", S.x0 + 40, top, { ai: 1, to: [-1, 0] }, [
      [S.x0 - 150],
    ]).sl;
    Math.random = rnd;
    return out;
  });
  /* 6: a zombie drawn under my mouse */
  got.target = await p.evaluate(async () => {
    const G = await import("./js/game.js"),
      Z = await import("./js/zombies.js"),
      L = await import("./js/hangout/layout.js"),
      s = window._r.state;
    G.me.x = 1500 / L.W;
    G.me.y = 1500 / L.H;
    Z.store(s, [
      { i: 77, x: 1750, y: 1500, hp: 1e4, st: 2, l: [1, 1], a: -1e6, dir: 0 },
    ]);
    return true;
  });
  await p.waitForTimeout(1500);
  const box = await p.evaluate(() => {
    const e = [...document.querySelectorAll(".l4z .l4z-body")]
      .map((x) => x.getBoundingClientRect())
      .find((r) => r.width);
    return e && [e.left + e.width / 2, e.top + e.height / 2];
  });
  if (box) {
    await p.mouse.move(box[0], box[1]);
    got.target = await p.evaluate(async () =>
      (await import("./js/game.js")).myTarget(),
    );
  } else got.target = null;
  console.log("bulletheight:", JSON.stringify(got));
  const [l, d, ps, u] = [got.level, got.down, got.past, got.up];
  if (!(l.sl[0] === 0 && l.hit.every(Boolean)))
    fail("bulletheight: on level ground it doesn't fly level through both");
  if (!(d.hit[0] && !d.hit[1]))
    fail(
      "bulletheight: down from the roof it doesn't stop in the ground after the one",
    );
  if (!(!ps.hit[0] && ps.hit[1]))
    fail(
      "bulletheight: aimed far from the roof it doesn't pass over the near one and hit the far one",
    );
  if (!(u.hit[0] && u.sl[0] > 0))
    fail("bulletheight: from below it doesn't hit the one on the roof");
  if (
    !(
      got.pellets.length > 1 &&
      got.pellets.every((v) => v === got.pellets[0] && v < 0)
    )
  )
    fail(
      "bulletheight: the shotgun's pellets don't all fly the same line down",
    );
  if (!got.target || got.target.ai !== 77)
    fail("bulletheight: my mouse on a zombie doesn't aim at it");
  noErrors(errs);
  await b.close();
})().catch((e) => {
  fail(e);
  process.exit(1);
});
