/* I want every shot I fire seen on the screen (the owner's, Nov 30 04:25Z: "I shoot the shells, and they don't show
   all of the bullets that come out when they spread"). In Dead Ducks Arcade on Downpour, each shotgun and a gun or two
   that fire one bullet: fired once, then watched frame by frame for 300 ms. Every pellet must show at once (as many as
   its pellets, guns.js), and none of them as a blank pixel picture (pxdom.js made a bullet's picture as it looked when
   it first came, and one hidden behind the muzzle then was made empty: game.js keeps it unseen by its see-through now).
   Run: node tools/check/run.mjs pellets */
const { chromium } = require("playwright");
const { fail, noErrors, gameOn } = require("./lib.cjs");
const GUNS = [
  ["shotgun", 5],
  ["spas", 5],
  ["saiga", 5],
  ["ak", 1],
];
(async () => {
  const b = await chromium.launch(),
    errs = [],
    p = await b.newPage({ viewport: { width: 1366, height: 768 } });
  p.on("pageerror", (e) => errs.push(String(e).slice(0, 200)));
  await gameOn(p, "l4dd", "downpour");
  for (const [w, n] of GUNS) {
    const got = await p.evaluate(async (w) => {
      const r = window._r,
        me = r.me,
        m = r.state.hang.l4a[me];
      r.state.hang.l4a = {
        ...r.state.hang.l4a,
        [me]: {
          ...m,
          sl: [w, ...m.sl.slice(1)],
          am: { ...m.am, [w]: [8, 72] },
          u: {},
        },
      };
      r.send({ t: "use", what: w, face: 1, ax: 0.3, ay: -0.05 });
      const t0 = performance.now(),
        pics = new Set();
      let most = 0;
      while (performance.now() - t0 < 300) {
        await new Promise((ok) => requestAnimationFrame(ok));
        /* shown: not hidden, and painting something, its pixel picture or else its drawing (pxdom.js hides the
           drawing's shapes while a picture is being made) */
        const shown = [...document.querySelectorAll(".fxl > .bullet")].filter(
          (e) => {
            const cs = getComputedStyle(e);
            return (
              cs.visibility !== "hidden" &&
              cs.opacity === "1" &&
              (e.querySelector(":scope > svg > image.pxi") ||
                [...e.querySelectorAll(":scope > svg > :not(image.pxi)")].some(
                  (c) => getComputedStyle(c).opacity !== "0",
                ))
            );
          },
        );
        most = Math.max(most, shown.length);
        for (const e of shown) {
          const im = e.querySelector(":scope > svg > image.pxi");
          if (im) pics.add(im.getAttribute("href"));
        }
      }
      let blank = 0;
      for (const h of pics) {
        const bm = await createImageBitmap(await (await fetch(h)).blob()),
          c = new OffscreenCanvas(bm.width, bm.height),
          x = c.getContext("2d");
        x.drawImage(bm, 0, 0);
        const d = x.getImageData(0, 0, bm.width, bm.height).data;
        if (!d.some((v, i) => i % 4 === 3 && v)) blank++;
      }
      return { most, blank };
    }, w);
    if (got.most < n)
      fail(`the ${w} fired ${n}, only ${got.most} showed at once`);
    if (got.blank)
      fail(`the ${w}'s shots showed as ${got.blank} blank picture(s)`);
    await p.waitForTimeout(1200);
  }
  noErrors(errs);
  await b.close();
})().catch((e) => {
  fail(e);
  process.exit(1);
});
