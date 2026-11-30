/* I want every shot I fire seen on the screen (the owner's, Nov 30 04:25Z: "I shoot the shells, and they don't show
   all of the bullets that come out when they spread"). In Dead Ducks Arcade on Downpour, each shotgun and a gun or two
   that fire one bullet: fired once, then watched frame by frame for 300 ms. Every pellet must show at once (as many as
   its pellets, guns.js), and none of them as a blank pixel picture (pxdom.js made a bullet's picture as it looked when
   it first came, and one hidden behind the muzzle then was made empty: game.js keeps it unseen by its see-through now).
   Run: node tools/check/run.mjs pellets */
const { chromium } = require("playwright");
const { url, fail, noErrors } = require("./lib.cjs");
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
  await p.goto(url);
  await p.waitForTimeout(1500);
  await p.evaluate(async () => {
    const r = await (
      await import("./js/net.js")
    ).createLocalRoom({ name: "T", test: true, computers: 0 });
    window._r = r;
    r.send({
      t: "options",
      options: {
        modePick: "host",
        mapPick: "host",
        mode: "l4dd",
        map: "downpour",
        botWait: 1,
        wildJustin: 0,
      },
    });
    (await import("./js/router.js")).go("lobby", r);
    r.send({ t: "start" });
  });
  for (let i = 0; i < 200; i++) {
    const up = await p.evaluate(
      async () =>
        document.body.dataset.screen === "game" &&
        (await import("./js/game.js")).onBoardPhase(),
    );
    if (up) break;
    await p.waitForTimeout(300);
  }
  await p.waitForTimeout(1500);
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
        const shown = [...document.querySelectorAll(".fxl > .bullet")].filter(
          (e) => {
            const cs = getComputedStyle(e);
            return cs.visibility !== "hidden" && cs.opacity === "1";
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
})();
