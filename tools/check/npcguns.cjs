/* I want the merchants' and the criminals' guns seen as the players' are (the owner's, Dec 1 22:18Z: "Whenever they
   have guns, they are used like the players use their guns ... you should be able to see their guns, where they're
   pointing ... They don't need laser sights ... you only see them whenever they're provoked or attacked. Criminals
   will show their guns outwards that they're carrying regardless"). In Dead Ducks Arcade on Downpour:
   1. a criminal strolling with no foe has his handgun in hand, drawn by the players' own code (game.js .held);
   2. a merchant selling, never provoked, has none; provoked, he has his out;
   3. a criminal fighting me points his at me, and his shots fly out of its muzzle as bullets I see.
   Run: node tools/check/run.mjs npcguns */
const { chromium } = require("playwright");
const { fail, noErrors, gameOn } = require("./lib.cjs");
/* put one of them (st, foe) east of me, the only one here */
const put = (p, o) =>
  p.evaluate((o) => {
    const s = window._r.state,
      me = s.seat.find((id) => !s.players[id].bot);
    s.hang = {
      ...s.hang,
      l4m: null,
      l4mx: [
        {
          v: 99,
          id: "brah",
          roll: 1,
          x: 2150,
          y: 1500,
          hp: 9,
          max: 9,
          f: -1,
          ...o,
          ...(o.foe ? { foe: me } : {}),
        },
      ],
    };
  }, o);
const held = (p) =>
  p.evaluate(() => {
    const h = document.querySelector('.held[data-pid^="npc"]'),
      me = document.querySelector(".gduck.mine .gduck-body"),
      r = me && me.getBoundingClientRect(),
      b = [...document.querySelectorAll(".bullet")]
        .filter((e) => e.style.opacity !== "0") // (still behind its muzzle: not shown yet, game.js)
        .map((e) => {
          const q = e.getBoundingClientRect();
          return [q.left + q.width / 2, q.top + q.height / 2];
        });
    return h
      ? {
          w: h.dataset.w,
          rot: h._rot,
          end: h._end,
          me: [r.left + r.width / 2, r.top + r.height / 2],
          b,
        }
      : null;
  });
(async () => {
  const b = await chromium.launch(),
    errs = [];
  const p = await b.newPage({ viewport: { width: 1100, height: 700 } });
  p.on("pageerror", (e) => errs.push(String(e).slice(0, 200)));
  await gameOn(p, "l4dd", "downpour");
  await p.evaluate(async () => {
    const G = await import("./js/game.js"),
      L = await import("./js/hangout/layout.js");
    G.me.x = 1850 / L.W;
    G.me.y = 1500 / L.H;
  });
  await p.waitForTimeout(1200); // (the view caught up with my duck)
  await put(p, { st: "by", g: 98 });
  await p.waitForTimeout(400);
  const by = await held(p);
  if (!by || by.w !== "handgun")
    fail("npcguns: a criminal strolling has no handgun drawn in hand");
  await put(p, { st: "here" });
  await p.waitForTimeout(400);
  if (await held(p))
    fail("npcguns: a merchant selling, never provoked, has a weapon out");
  await put(p, { st: "fight", foe: 1 });
  await p.waitForTimeout(400);
  const mad = await held(p);
  if (!mad || mad.w !== "handgun")
    fail("npcguns: a merchant provoked has no handgun drawn in hand");
  await put(p, { st: "fight", g: 98, foe: 1 });
  let seen = null;
  for (let k = 0; k < 150 && !seen; k++) {
    await p.waitForTimeout(25);
    const h = await held(p);
    if (h && h.b.length) seen = h;
  }
  if (!seen) fail("npcguns: a criminal fighting me: no bullet seen in 4 s");
  else {
    const [ex, ey] = seen.end,
      [mx, my] = seen.me,
      to = Math.atan2(my - ey, mx - ex),
      off = Math.abs(
        Math.atan2(Math.sin(to - seen.rot), Math.cos(to - seen.rot)),
      );
    if (off > 0.35)
      fail(
        `npcguns: his gun points ${((seen.rot * 180) / Math.PI).toFixed(0)}°, I'm at ${((to * 180) / Math.PI).toFixed(0)}°`,
      );
    const [bx, by2] = seen.b[0],
      along = (bx - ex) * Math.cos(seen.rot) + (by2 - ey) * Math.sin(seen.rot),
      aside = Math.abs(
        -(bx - ex) * Math.sin(seen.rot) + (by2 - ey) * Math.cos(seen.rot),
      );
    if (along < -8 || aside > 12)
      fail(
        `npcguns: his bullet is ${along.toFixed(0)} px along his barrel and ${aside.toFixed(0)} px off it`,
      );
  }
  noErrors(errs);
  await b.close();
})().catch((e) => {
  fail(e);
  process.exit(1);
});
