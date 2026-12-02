/* I want the laser sight fixed to the barrel (the owner's, Nov 30 07:23Z and 07:25Z: "The laser sight never moves by
   itself or apart from the barrel. It is fixed in path out from it"). In Dead Ducks Arcade on Downpour, with the PPK,
   aimed freely, walking along a wall north, east, south and west of my duck (the gun pressed and turned aside: guntuck.js)
   and just after a shot (it stays put: recoil never moves the gun), and on Agree or Disagree's board with the handgun (its laser sight turned on):
   1. my laser sight starts at the drawn gun's muzzle (within 1 px), and a shot never moves the gun (within 0.5 degree);
   2. it runs the way the drawn barrel points (within 1 degree);
   3. my shots go that way too (game.js gunAim, within 1 degree).
   Run: node tools/check/run.mjs laserline */
const { chromium } = require("playwright");
const { fail, noErrors, gameOn } = require("./lib.cjs");
const D = 180 / Math.PI;
/* my gun as drawn, my laser sight and my shot's way, now */
const look = (p) =>
  p.evaluate(async () => {
    const { fxLasersNow } = await import("./js/fx.js"),
      G = await import("./js/game.js"),
      h = [...document.querySelectorAll("[style*='translateX']")].find(
        (e) => e._end && e._rot !== undefined,
      ),
      z = fxLasersNow()[0],
      [ax, ay] = G.toScreen(...G.gunAim());
    return h && z
      ? { rot: h._rot, end: h._end, z, shot: Math.atan2(ay, ax) }
      : null;
  });
const off = (a, b) =>
  Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) * D;
function judge(name, got) {
  if (!got) return fail(`${name}: no gun or no laser sight drawn`);
  const { rot, end, z, shot } = got,
    len = Math.hypot(z[2] - z[0], z[3] - z[1]),
    from = Math.hypot(z[0] - end[0], z[1] - end[1]),
    way = len < 0.5 ? 0 : off(Math.atan2(z[3] - z[1], z[2] - z[0]), rot);
  if (from > 1)
    fail(`${name}: the laser starts ${from.toFixed(1)} px from the muzzle`);
  if (way > 1)
    fail(
      `${name}: the barrel points ${(rot * D).toFixed(1)}°, the laser ${(rot * D + way).toFixed(1)}° (${way.toFixed(1)}° apart)`,
    );
  if (off(shot, rot) > 1)
    fail(
      `${name}: the barrel points ${(rot * D).toFixed(1)}°, my shot ${(shot * D).toFixed(1)}°`,
    );
  return [+(rot * D).toFixed(1), +way.toFixed(2), Math.round(len)];
}
const me = (p) =>
  p.evaluate(() => {
    const r = document
      .querySelector(".gduck.mine .gduck-body")
      .getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  });
async function aim(p, deg) {
  const [x, y] = await me(p),
    a = deg / D;
  await p.mouse.move(x + Math.cos(a) * 200, y + Math.sin(a) * 200);
}
const put = (p, xy) =>
  p.evaluate(async (xy) => {
    const G = await import("./js/game.js"),
      L = await import("./js/hangout/layout.js");
    G.me.x = xy[0] / L.W;
    G.me.y = xy[1] / L.H;
  }, xy);
(async () => {
  const b = await chromium.launch(),
    errs = [],
    out = {};
  let p = await b.newPage({ viewport: { width: 1100, height: 700 } });
  p.on("pageerror", (e) => errs.push(String(e).slice(0, 200)));
  await gameOn(p, "l4dd", "downpour");
  await p.keyboard.press("Digit2"); // (the PPK)
  /* in the station's shop: between its shelves, and by its east and west walls (world px), walking along each */
  for (const [name, at, deg, key] of [
    ["free", [1850, 860], 45, null],
    ["free, up and left", [1850, 860], -150, null],
    ["wall north", [1300, 580], -70, "KeyA"],
    ["wall east", [2047, 780], 20, "KeyS"],
    ["wall south", [1300, 640], 70, "KeyA"],
    ["wall west", [713, 650], 200, "KeyW"],
  ]) {
    await put(p, at);
    await aim(p, deg + 180); // (away from the wall while the view catches up with my duck, then turned to it)
    await p.waitForTimeout(500);
    await aim(p, deg);
    if (key) await p.keyboard.down(key);
    const seen = [];
    for (let k = 0; k < 4; k++) {
      await p.waitForTimeout(150);
      await aim(p, deg);
      seen.push(judge(`${name} (${k})`, await look(p)));
    }
    if (key) await p.keyboard.up(key);
    out[name] = seen;
  }
  /* just after a shot: the gun and its laser sight where they were */
  await put(p, [1850, 860]);
  await p.waitForTimeout(800); // (the view caught up with my duck)
  await aim(p, 30);
  await p.waitForTimeout(300);
  const was = await look(p);
  await p.mouse.down();
  out.shot = [];
  for (const ms of [40, 80, 160]) {
    await p.waitForTimeout(ms === 40 ? 40 : ms / 2);
    const now = await look(p);
    out.shot.push(judge(`${ms} ms after a shot`, now));
    if (was && now && off(now.rot, was.rot) > 0.5)
      fail(
        `the gun moved ${off(now.rot, was.rot).toFixed(1)}° ${ms} ms after a shot (recoil only spreads the shots)`,
      );
  }
  await p.mouse.up();
  await p.close();
  /* the board's laser sight: to the board's edge, out of the handgun's barrel */
  p = await b.newPage({ viewport: { width: 1100, height: 700 } });
  p.on("pageerror", (e) => errs.push(String(e).slice(0, 200)));
  await gameOn(p, "aod", "night", [
    "handgun",
    null,
    "knife",
    ...Array(7).fill(null),
  ]);
  await p.keyboard.press("Digit1");
  await aim(p, 30);
  await p.waitForTimeout(300);
  if (
    !(await p.evaluate(
      async () => (await import("./js/fx.js")).fxLasersNow().length,
    ))
  )
    await p.keyboard.press("KeyL"); // (the board's laser sight starts off: L turns it on)
  for (const deg of [30, 160]) {
    await aim(p, deg);
    await p.waitForTimeout(300);
    out["board " + deg] = [judge(`the board, aimed ${deg}°`, await look(p))];
  }
  noErrors(errs);
  console.log("laserline: barrel°, laser off°, laser px:", JSON.stringify(out));
  await b.close();
})().catch((e) => {
  fail(e);
  process.exit(1);
});
