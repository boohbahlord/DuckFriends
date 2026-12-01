/* I want one gravity for everything that falls (the owner's, Dec 1 22:18Z: "Anything that falls in the game falls at
   the same rate"; 22:30Z: "Anything that falls should obey the gravity in the game, including the flyer"):
   1. it is a duck's jump's own (8 × its height over its time squared);
   2. a thrown grenade and the launcher's round fall by it, and come down on the spot they were aimed at (close, mid,
      far); one aimed past its reach lands where its reach ends;
   3. a zombie falling off a roof, the Flyer's way down, a zombie the Giant threw and a zombie's jump fall by it.
   Run: node tools/check/run.mjs gravity */
const { chromium } = require("playwright");
const { url, fail, noErrors } = require("./lib.cjs");
(async () => {
  const b = await chromium.launch(),
    p = await b.newPage(),
    errs = [];
  p.on("pageerror", (e) => errs.push(String(e).slice(0, 200)));
  await p.goto(url);
  await p.waitForTimeout(1500);
  const got = await p.evaluate(async () => {
    const D = await import("./js/gamedefaults.js"),
      J = await import("./js/jump.js"),
      WU = await import("./js/weaponuse.js"),
      ZR = await import("./js/zombieroofs.js"),
      { ARMS } = await import("./js/guns.js"),
      DUCK = 64,
      G = D.GRAVITY,
      out = { G: +G.toFixed(1) };
    out.jump = +((8 * J.JUMP.H * DUCK) / J.JUMP.T ** 2).toFixed(1);
    /* 2: where each comes down (its height back to the ground's, under the hand) and how fast it falls */
    const land = (far, v, lob) => {
      const { T, arc } = WU.nadeAim(1, 0, far, v, 0, [1, 1], lob),
        at = WU.nadeAt({ ...arc, x0: 0, y0: 0 }, T);
      return [Math.round(at.x), Math.round(at.z), arc.g];
    };
    out.thrown = [100, 300, 600, 2000].map((d) =>
      land(d, WU.throwSpeed(), true),
    );
    out.launched = [100, 400, ARMS.glauncher.far].map((d) =>
      land(d, ARMS.glauncher.speed, false),
    );
    out.reach = D.NADE.REACH;
    /* 3: a fall's, the Flyer's and a throw's way down: its height's second difference over time */
    out.roof = ZR.FALL.g;
    const accel = (L, v, rise, up) => {
      const [h, p] = ZR.arcOf(L, v, rise, up),
        z = (u) =>
          ZR.jumpZ({ x: u * L, y: 0, j: [0, 0, L, 0, 0, 0, 0, v, h, p] }),
        dt = 0.02,
        du = (dt * v) / L,
        u = 0.97 - du;
      return +(-(z(u + du) - 2 * z(u) + z(u - du)) / dt ** 2).toFixed(0);
    };
    const F = D.SPECIAL_Z.flyer,
      T = D.SPECIAL_Z.giant.toss;
    out.flyer = [120, 300].map((L) => accel(L, F.fly, F.peak, F.up));
    out.toss = [200, 500].map((L) => accel(L, T.fly, 0.5));
    out.zjump = (() => {
      const L = 150,
        v = ZR.JUMP.speed,
        z = (u) => ZR.jumpZ({ x: u * L, y: 0, j: [0, 0, L, 0, 100, 0] }),
        dt = 0.02,
        du = (dt * v) / L;
      return +(-(z(0.5 + du) - 2 * z(0.5) + z(0.5 - du)) / dt ** 2).toFixed(0);
    })();
    return out;
  });
  console.log("gravity:", JSON.stringify(got));
  const g = Math.round(got.G),
    near = (a, b, k = 0.02) => Math.abs(a - b) <= Math.abs(b) * k + 1;
  if (!near(got.jump, got.G))
    fail(`a duck's jump falls by ${got.jump}, not ${got.G}`);
  for (const [k, list, far] of [
    ["thrown", got.thrown, [100, 300, 600, got.reach]],
    ["launched", got.launched, [100, 400, 760]],
  ])
    list.forEach(([x, z, gg], i) => {
      if (gg !== g) fail(`${k}: falls by ${gg}, not ${g}`);
      if (Math.abs(z) > 3 || !near(x, far[i], 0.06))
        fail(
          `${k} at ${far[i]} px: comes down at ${x} px, ${z} px off the ground`,
        );
    });
  if (Math.round(got.roof) !== g)
    fail(`a zombie off a roof falls by ${got.roof}`);
  for (const [k, v] of [
    ["the Flyer", got.flyer],
    ["a thrown zombie", got.toss],
    ["a zombie's jump", [got.zjump]],
  ])
    if (v.some((a) => !near(a, got.G, 0.05)))
      fail(`${k} falls by ${v}, not ${g}`);
  noErrors(errs);
  await b.close();
})();
