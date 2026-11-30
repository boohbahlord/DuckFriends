/* I want adrenaline's strength checked (the owner's, Nov 29 20:05Z; gamedefaults.js ADRENALINE_STRENGTH 0.25): while a
   duck's adrenaline shot lasts,
   1. the push its melee deals is 1.25 times (a wing swipe and the hammer alike), and its weight stays as it was;
   2. its gun spreads and kicks 1/1.25 (0.8) times as much, at the same heat (the owner's, 23:08Z: strength holds it steadier);
   3. once it wears off, both are as before.
   Run: node tools/check/run.mjs strength */
const C = require("./lib.cjs");
const { chromium } = require("playwright");
const near = (a, b) => Math.abs(a - b) < 1e-9;
(async () => {
  const b = await chromium.launch(),
    p = await b.newPage(),
    errs = [];
  p.on("pageerror", (e) => errs.push(String(e)));
  await p.goto(C.url);
  await p.waitForTimeout(1000);
  const got = await p.evaluate(async () => {
    const P = await import("./js/push.js"),
      H = await import("./js/heat.js");
    const at = 1000,
      s = {
        options: { mode: "l4dd" },
        players: { a: {}, b: {} },
        pos: { a: { x: 0.5, y: 0.5, w: "ak" }, b: { x: 0.5, y: 0.5, w: "ak" } },
        hang: { l4ad: { a: at + 20000 } }, // (a on adrenaline, b not)
        heat: { "a ak": [0.6, at], "b ak": [0.6, at] },
      };
    const r0 = Math.random;
    Math.random = () => 0.999999; // (the widest roll its cone allows)
    const turn = (id, t) => {
      const h = { ...s.heat };
      const v = H.spreadAim(s, id, "ak", [1, 0], t, 1);
      s.heat = h;
      return Math.atan2(v[1], v[0]);
    };
    const out = {
      wing: [P.meleePush(s, "a", "wing", at), P.meleePush(s, "b", "wing", at)],
      hammer: [
        P.meleePush(s, "a", "hammer", at),
        P.meleePush(s, "b", "hammer", at),
      ],
      weight: [P.weightOf(s, "a"), P.weightOf(s, "b")],
      spread: [turn("a", at), turn("b", at)],
      shake: [H.heatShake(s, "a", "ak", at), H.heatShake(s, "b", "ak", at)],
      after: [
        P.meleePush(s, "a", "hammer", at + 20001),
        P.meleePush(s, "b", "hammer", at + 20001),
        H.heatShake(s, "a", "ak", at + 20001),
        H.heatShake(s, "b", "ak", at + 20001),
      ],
    };
    Math.random = r0;
    return out;
  });
  console.log(JSON.stringify(got));
  const k = (pair, x) => pair[1] > 0 && near(pair[0], pair[1] * x);
  if (!k(got.wing, 1.25) || !k(got.hammer, 1.25))
    C.fail(
      "a melee push on adrenaline isn't 1.25 times: " + JSON.stringify(got),
    );
  if (!near(got.weight[0], got.weight[1]))
    C.fail("adrenaline changed a duck's weight: " + got.weight);
  if (!k(got.spread, 0.8)) C.fail("its spread isn't 0.8 times: " + got.spread);
  if (!k(got.shake, 0.8)) C.fail("its kick isn't 0.8 times: " + got.shake);
  const [pa, pb, sa, sb] = got.after;
  if (!(near(pa, pb) && near(sa, sb)))
    C.fail("still stronger once it wore off: " + got.after);
  C.noErrors(errs);
  await b.close();
})().catch((e) => {
  C.fail("strength check crashed: " + e);
  process.exit(1);
});
