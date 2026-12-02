/* I want a duck that's hit to stagger as Dead Ducks Arcade's zombies do, in a mode that turns it on (the owner's, Dec 2
   08:50Z: "add the stagger and hide it after testing for future modes"; push.js STAGGER, modes.js stagger: no mode yet).
   Agree or Disagree with its row's stagger turned on here: my shot on the computer starts its stagger (0.3 s), and my
   duck, staggered, walks at 30% of its speed till it ends, then at its whole speed. With it off (as every mode is), a
   shot starts none.
   Run: node tools/check/run.mjs stagger */
const { chromium } = require("playwright");
const { fail, noErrors, gameOn } = require("./lib.cjs");
/* my shot at the computer: when its stagger ends, from the hit (null: none) */
const shoot = async (p, on) => {
  await p.evaluate(async (on) => {
    (await import("./js/modes.js")).modeOf("aod").stagger = on;
  }, on);
  for (let k = 0; k < 8; k++) {
    const at = await p.evaluate(() => {
      const s = window._r.state,
        id = s.seat.find((i) => s.players[i].bot),
        r = document
          .querySelector(`.gduck[data-pid="${id}"] .gduck-body`)
          .getBoundingClientRect();
      window._was = JSON.stringify((s.php || {})[id]);
      return [r.x + r.width / 2, r.y + r.height / 2];
    });
    await p.mouse.move(at[0], at[1]);
    await p.mouse.down();
    await p.waitForTimeout(40);
    await p.mouse.up();
    await p.waitForTimeout(400);
    const got = await p.evaluate(() => {
      const s = window._r.state,
        id = s.seat.find((i) => s.players[i].bot),
        h = (s.php || {})[id];
      return JSON.stringify(h) !== window._was && h
        ? [(s.sg || {})[id] ?? null, h.t]
        : null;
    });
    if (got) return got[0] == null ? null : got[0] - got[1];
    await p.waitForTimeout(400);
  }
  fail("eight shots never hit the computer");
  return null;
};
(async () => {
  const b = await chromium.launch(),
    errs = [],
    p = await b.newPage({ viewport: { width: 1366, height: 768 } });
  p.on("pageerror", (e) => errs.push(String(e).slice(0, 200)));
  await gameOn(p, "aod", "night", ["handgun", ...Array(9).fill(null)], 1);
  await p.keyboard.press("Digit1");
  const off = await shoot(p, false);
  if (off != null)
    fail(`with no stagger in the mode, a hit staggered for ${off} ms`);
  await p.waitForTimeout(800);
  const on = await shoot(p, true);
  if (on !== 300) fail(`a hit staggered for ${on} ms, not 300`);
  /* my duck walking right, staggered at once (as a hit does it, push.js stagger): its speed in each 100 ms */
  const sp = await p.evaluate(async () => {
    const G = await import("./js/game.js"),
      { stagger } = await import("./js/push.js"),
      { now: clockNow } = await import("./js/clock.js"),
      out = [];
    G.me.x = 0.2;
    window.dispatchEvent(
      new KeyboardEvent("keydown", { code: "KeyD", key: "d" }),
    );
    await new Promise((ok) => setTimeout(ok, 300));
    /* (each state from the host is a new one: the stagger is held on whichever is current, as a hit would carry it) */
    stagger(window._r.state, window._r.me, clockNow());
    const sg = window._r.state.sg,
      hold = setInterval(() => (window._r.state.sg = sg), 5);
    setTimeout(() => clearInterval(hold), 400);
    let x = G.me.x;
    for (let k = 0; k < 6; k++) {
      await new Promise((ok) => setTimeout(ok, 100));
      out.push(G.me.x - x);
      x = G.me.x;
    }
    window.dispatchEvent(
      new KeyboardEvent("keyup", { code: "KeyD", key: "d" }),
    );
    return out;
  });
  const slow = (sp[0] + sp[1]) / 2,
    full = (sp[4] + sp[5]) / 2,
    k = slow / full;
  if (!(full > 0) || Math.abs(k - 0.3) > 0.08)
    fail(
      `staggered, my duck walked ${(k * 100).toFixed(0)}% of its speed, not 30% (${sp.map((v) => v.toFixed(4)).join(" ")})`,
    );
  console.log(`stagger: ${on} ms; my walk staggered ${(k * 100).toFixed(0)}%`);
  noErrors(errs);
  await b.close();
})().catch((e) => {
  fail(e);
  process.exit(1);
});
