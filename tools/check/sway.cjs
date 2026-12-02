/* I want my aim's sway checked (game.js swayNow and gunAim, heat.js crossTicks; the owner's, Nov 30 04:07Z: the sway
   moves the gun, the laser sight comes out of its barrel, and the cursor grows walking and sprinting):
   1. my crosshair's ticks come from the same number that turns my gun: standing still with a cool gun they sit in;
      walking (gamedefaults.js SWAY.walk) they move out; sprinting (SWAY.sprint, and the sprint's own spread) further,
      for every gun that spreads (the double rifle and the sawed-off spread so wide that a walk's sway is under half a
      tick: theirs move out only sprinting);
   2. a weapon with no cone (the knife, the grenade launcher) keeps them in;
   3. my shots go along my gun as it's drawn (gunAim) and my laser sight out of its barrel along it (laserline.cjs
      checks the angles), and the old laser-only and tuck-only turns are gone.
   Run: node tools/check/run.mjs sway */
const C = require("./lib.cjs");
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch(),
    p = await b.newPage(),
    errs = [];
  p.on("pageerror", (e) => errs.push(String(e)));
  await p.goto(C.url);
  await p.waitForTimeout(1000);
  const got = await p.evaluate(async () => {
    const H = await import("./js/heat.js"),
      G = await import("./js/guns.js"),
      { SWAY } = await import("./js/gamedefaults.js"),
      deg = Math.PI / 180,
      still = { pos: { a: {} } },
      run = { pos: { a: { sp: 1 } } },
      bad = [],
      calm = [];
    for (const w of Object.keys(G.ARMS)) {
      if (G.ARMS[w].kind !== "ranged" || !G.recoilOf(w) || w === "glauncher")
        continue;
      const t = [
        H.crossTicks(still, "a", w, 0, 0),
        H.crossTicks(still, "a", w, 0, SWAY.walk * deg),
        H.crossTicks(run, "a", w, 0, SWAY.sprint * deg),
      ];
      if (!(t[0] === 0 && t[1] >= 0 && t[2] > t[1])) bad.push(w + " " + t);
      if (!t[1]) calm.push(w);
    }
    return {
      bad,
      calm,
      m4: [0, SWAY.walk, SWAY.sprint].map((a, i) =>
        H.crossTicks(i === 2 ? run : still, "a", "m4", 0, a * deg),
      ),
      none: ["knife", "glauncher"].map((w) =>
        H.crossTicks(run, "a", w, 0, SWAY.sprint * deg),
      ),
    };
  });
  await b.close();
  const src = (f) =>
      fs.readFileSync(path.join(__dirname, "../../js", f), "utf8"),
    game = src("game.js"),
    hand = src("gamehand.js"),
    one =
      /laserEnd\(id, e, hd\._rot\)/.test(game) &&
      /tucks\(id\) \? gunAim\(\) : myAim\(\)/.test(hand) &&
      !/tuckAim|function swayed/.test(game + hand);
  const ok =
    !got.bad.length &&
    got.calm.join() === "drifle,sawedoff" &&
    got.m4.join() === "0,1,4" &&
    got.none.join() === "0,0" &&
    one &&
    !errs.length;
  console.log(JSON.stringify({ ...got, one, errs }));
  if (!ok) C.fail("sway");
  console.log("sway: ok");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
