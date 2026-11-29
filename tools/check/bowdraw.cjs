/* I want the bow drawn to shoot checked (js/bowdraw.js; the owner's, Nov 21 18:16Z: up to 40% faster; Nov 28 23:20Z:
   the bow follows the swings' charge rule, full after twice its own wait between shots, a sure crit; a left button
   held shoots again and again; 300 arrows):
   1. a full draw is 800 ms (twice the bow's 400) and a sure crit, one ms short its plain crit; the arrow flies up to
      40% faster;
   2. in Dead Ducks Arcade, a left press with the bow out shoots one undrawn arrow at once, out of 300; the right button
      held fires nothing while held, the white bar under my duck fills, and letting go shoots one arrow carrying its
      draw, a little faster;
   3. one bow rule for every arrow hit: what a zombie, a Sandbox NPC or a gunman takes from a full draw (l4ddrules.js
      zombieTakes) is always a crit.
   Run: node tools/check/run.mjs bowdraw */
const { chromium } = require("playwright");
const { url, fail, noErrors } = require("./lib.cjs");
(async () => {
  const b = await chromium.launch(),
    p = await b.newPage({ viewport: { width: 1366, height: 768 } }),
    errs = [];
  p.on("pageerror", (e) => errs.push(String(e.stack || e).slice(0, 400)));
  await p.goto(url);
  await p.waitForTimeout(2500);
  const t = await p.evaluate(async () => {
    const B = await import("./js/bowdraw.js"),
      G = await import("./js/guns.js");
    return {
      full: B.drawMost("bow"),
      fast: [0, 400, 800].map((ms) => B.drawFast(ms)),
      critOf: [undefined, 0, 799, 800].map((d) => G.critOf("bow", d)),
    };
  });
  const same = (a, c) => JSON.stringify(a) === JSON.stringify(c);
  if (t.full !== 800) fail("a full draw: " + t.full);
  if (!same(t.fast, [1, 1.2, 1.4])) fail("a draw's speed: " + t.fast);
  if (!same(t.critOf, [0.1, 0.1, 0.1, 1]))
    fail("guns.js critOf of the bow: " + t.critOf);
  /* Dead Ducks Arcade */
  await p.evaluate(async () => {
    const r = await (
      await import("./js/net.js")
    ).createLocalRoom({ name: "T", test: true, computers: 1 });
    window._r = r;
    r.send({
      t: "options",
      options: {
        modePick: "host",
        mapPick: "host",
        mode: "l4dd",
        map: "cabin",
        botWait: 1,
        wildJustin: 0,
      },
    });
    (await import("./js/router.js")).go("lobby", r);
    r.send({ t: "start" });
  });
  for (let i = 0; i < 300; i++) {
    const s = await p.evaluate(
      () =>
        document.body.dataset.screen === "game" &&
        !document.querySelector(".veil[data-on]"),
    );
    if (s) break;
    await p.waitForTimeout(300);
  }
  await p.waitForTimeout(1500);
  await p.evaluate(async () => {
    const r = window._r,
      R = await import("./js/l4ddrules.js");
    R.give(r.state, r.me, "bow", "knife");
  });
  await p.keyboard.press("Digit2");
  await p.waitForTimeout(300);
  const arrows = () =>
    p.evaluate(() =>
      (window._r.state.shots || [])
        .filter((s) => s.k === "arrow" && s.by === window._r.me)
        .map((s) => ({ n: s.n, dr: s.dr, v: Math.hypot(s.vx, s.vy) })),
    );
  const left = () =>
    p.evaluate(async () => {
      const R = await import("./js/l4ddrules.js");
      return (R.kitOf(window._r.state, window._r.me).am.bow || [])[0];
    });
  const was = await left(),
    n0 = (await arrows()).length;
  await p.mouse.move(900, 300);
  await p.mouse.down();
  await p.waitForTimeout(60);
  const click = { at: (await arrows()).slice(n0), left: await left() };
  await p.mouse.up();
  await p.waitForTimeout(1500);
  const before = (await arrows()).length;
  await p.mouse.down({ button: "right" });
  await p.waitForTimeout(500);
  const mid = await p.evaluate(() => {
    const el = document.querySelector(".gduck.mine .l4-cool, .l4-cool.draw");
    return {
      draw: !!(el && el.classList.contains("draw")),
      cl: el ? +el.style.getPropertyValue("--cl") : -1,
      shots: (window._r.state.shots || []).filter(
        (s) => s.k === "arrow" && s.by === window._r.me,
      ).length,
    };
  });
  await p.mouse.up({ button: "right" });
  await p.waitForTimeout(150);
  const got = (await arrows()).slice(before);
  const takes = await p.evaluate(async () => {
    const r = window._r,
      R = await import("./js/l4ddrules.js"),
      of = (dr) =>
        Array.from({ length: 40 }, () =>
          R.zombieTakes(r.state, r.me, "bow", dr),
        ).filter(Boolean);
    return { full: of(800) };
  });
  await b.close();
  noErrors(errs);
  if (
    was !== 300 ||
    click.left !== 299 ||
    click.at.length !== 1 ||
    click.at[0].dr
  )
    fail(
      "a click: one undrawn arrow at once, of 300: " +
        JSON.stringify([was, click]),
    );
  if (mid.shots !== before)
    fail("the bow shot while still drawn: " + JSON.stringify(mid));
  if (!mid.draw || !(mid.cl > 0.45 && mid.cl < 0.8))
    fail("the white bar while drawing: " + JSON.stringify(mid));
  if (got.length !== 1 || !(got[0].dr >= 400 && got[0].dr <= 800))
    fail("letting go: " + JSON.stringify(got));
  if (!takes.full.length || takes.full.some((q) => !q.crit))
    fail(
      "a full draw's hit is not always a crit: " +
        JSON.stringify(takes.full.slice(0, 3)),
    );
})();
