/* I want a gun's heat checked (K2, heat.js; the owner's, Nov 21 17:25Z and 17:48Z, the plan in plain English in
   /mnt/project-files/adam/calibers.md, Spread):
   1. the pistol's first shot goes exactly where it's aimed; each shot adds 0.1 and the heat drains between shots too
      (e^(-t/0.8 s), Nov 28 21:23Z), so held at its top rate the M1911 settles at about 45%, the Barrett 16%, the MP5 full;
   2. a shot flies off its aim by up to its widest cone times the heat it found (15 degrees a point of its recoil score,
      the owner's pick Nov 22 13:02Z: the M1911's 0.49 is 7.35 degrees at full);
   3. three seconds after it stops, it has drained to almost nothing;
   4. the dagger and the grenade never spread and keep no heat; the bow spreads but doesn't shake;
   5. a hot gun kicks and shakes up to 30% more;
   6. the crosshair has its ticks at 5 heat levels, each its own picture;
   7. every gun's recoil score and word as in the table (K14 + K18, /mnt/project-files/solomon/k14-recoil-scores.md),
      "none" for what has no recoil; the grenade launcher has its score but never spreads.
   Run: node tools/check/run.mjs heat */
const C = require("./lib.cjs");
const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch(),
    p = await b.newPage({ viewport: { width: 1366, height: 768 } }),
    errs = [];
  p.on("pageerror", (e) => errs.push(String(e)));
  await p.goto(C.url);
  await p.waitForTimeout(1500);
  const got = await p.evaluate(async () => {
    const H = await import("./js/heat.js"),
      deg = (v) => +((Math.atan2(v[1], v[0]) * 180) / Math.PI).toFixed(2),
      s = {},
      out = { shots: [] };
    Math.random = () => 1; // (every roll at the cone's edge)
    const settle = (w, ms) => {
      const q = {};
      for (let k = 0; k < 60; k++) H.spreadAim(q, "a", w, [1, 0], k * ms);
      return q.heat["a " + w][0];
    };
    out.first = deg(H.spreadAim(s, "a", "handgun", [1, 0], 0));
    out.second = deg(H.spreadAim(s, "a", "handgun", [1, 0], 200));
    out.settled = [
      settle("handgun", 200),
      settle("sniper", 750),
      settle("smg", 80),
    ];
    const hot = { heat: { "a handgun": [1, 0] } };
    out.shake = [
      H.heatShake(hot, "a", "handgun", 0),
      H.heatShake({}, "a", "handgun", 1000),
    ];
    out.cool = H.heatShake(hot, "a", "handgun", 3000);
    const t = {};
    out.dagger = H.spreadAim(t, "a", "dagger", [1, 0], 0);
    H.spreadAim(t, "a", "grenade", [1, 0], 0);
    out.kept = Object.keys(t.heat || {});
    for (const ms of [0, 400])
      out.bow = deg(H.spreadAim(t, "a", "bow", [1, 0], ms));
    out.bowShake = H.heatShake(t, "a", "bow", 400);
    const G = await import("./js/guns.js");
    out.scores = Object.fromEntries(
      Object.keys(G.ARMS)
        .filter((w) => ["ranged", "grenade"].includes(G.ARMS[w].kind))
        .map((w) => [w, [G.recoilOf(w), G.recoilWord(G.recoilOf(w))]]),
    );
    out.gl = H.spreadAim(t, "a", "glauncher", [1, 0], 0);
    out.gl2 = H.spreadAim(t, "a", "glauncher", [1, 0], 100);
    const css = getComputedStyle(document.documentElement);
    out.ticks = [0, 1, 2, 3, 4].map((n) =>
      css.getPropertyValue("--cur-tick" + n),
    );
    return out;
  });
  const [m1911, barrett, mp5] = got.settled;
  if (
    got.first !== 0 ||
    !(got.second > 0) ||
    Math.abs(m1911 - 0.452) > 0.01 ||
    Math.abs(barrett - 0.164) > 0.01 ||
    mp5 !== 1
  )
    C.fail("the heat's leaky bucket: " + JSON.stringify(got));
  if (got.shake[0] !== 1.3 || got.shake[1] !== 1)
    C.fail("a hot gun's shake: " + got.shake);
  if (!(got.cool < 1.01))
    C.fail("not drained three seconds after: " + got.cool);
  if (JSON.stringify(got.dagger) !== "[1,0]" || got.kept.length)
    C.fail("the dagger or grenade spread: " + JSON.stringify(got));
  if (!(got.bow > 0) || got.bowShake !== 1)
    C.fail("the bow: spread " + got.bow + ", shake " + got.bowShake);
  const table = {
    handgun: [0.49, "heavy"],
    bow: [0, "none"],
    dagger: [0, "none"],
    shotgun: [0.47, "heavy"],
    grenade: [0, "none"],
    sniper: [0.71, "a lot"],
    smg: [0.32, "medium"],
    tommy: [0.35, "medium"], // (a submachine gun, medium weight: the owner, Nov 29 23:08Z)
    ump: [0.34, "medium"],
    ak: [0.32, "medium"],
    revolver: [0.51, "heavy"], // (it fires faster, Nov 29: its rate counts)
    glauncher: [0.45, "heavy"],
    lmg: [0.15, "small"],
    dbarrel: [0.5, "heavy"],
    flamer: [0, "none"],
    burst: [0.17, "small"],
    laser: [0, "none"],
    // (the newer guns, weighed in Nov 29 20:04Z: before it they had no kick at all)
    saiga: [0.5, "heavy"],
    p90: [0.25, "small"],
    mp7: [0.35, "medium"],
    m4: [0.34, "medium"],
    garand: [0.39, "medium"],
    fal: [0.41, "medium"],
    drifle: [0.74, "a lot"],
  };
  for (const [w, v] of Object.entries(table))
    if (JSON.stringify(got.scores[w]) !== JSON.stringify(v))
      C.fail(w + "'s recoil: " + JSON.stringify(got.scores[w]) + ", want " + v);
  if (JSON.stringify([got.gl, got.gl2]) !== "[[1,0],[1,0]]")
    C.fail("the grenade launcher spread: " + JSON.stringify([got.gl, got.gl2]));
  if (got.ticks.some((v) => !v) || new Set(got.ticks).size !== 5)
    C.fail("the crosshair's 5 heat levels");
  C.noErrors(errs);
  await b.close();
})();
