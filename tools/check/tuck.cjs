/* I want the gun tuck checked (guntuck.js; the owner's, Nov 29 and Nov 30 06:52Z to 07:00Z): never tipped up, it
   1. slides back along its aim as far as a wall (or a body) is in the way, up to its limit by its weight group (a
      pistol's half its length, a rifle's a quarter), and out again once it's clear;
   2. pressed past that, it turns aside, a flow and never a snap: by the vectors, the signed angle between its aim and
      the wall's normal (the aim clockwise of it: clockwise; else the other way). Not while firing (the trigger held);
   3. a tie (within 0.01 degrees of dead on) is a coin; 0.1 degrees off dead on is not a tie;
   4. dead weight: the LMG slides back slower than the pistol, quicker for a stronger duck (adrenaline's 1.25);
   5. clear again, it turns back; a melee weapon never moves.
   Run: node tools/check/run.mjs tuck */
const C = require("./lib.cjs");
const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch(),
    p = await b.newPage(),
    errs = [];
  p.on("pageerror", (e) => errs.push(String(e)));
  await p.goto(C.url);
  await p.waitForTimeout(1000);
  const got = await p.evaluate(async () => {
    const T = await import("./js/guntuck.js");
    const r3 = (v) => Math.round(v * 1000) / 1000;
    const run = (id, w, ms, o, from = 0) => {
      let a = 0;
      for (let t = from; t <= from + ms; t += 16)
        a = T.tuckFrame(id, w, {
          now: t,
          ang: 0,
          len: 60,
          unit: 50,
          coin: 0.3,
          bodies: [],
          wall: null,
          ...o,
        });
      return [r3(a), r3(T.tuckBack(id))]; // (turned aside, rad; slid back, px)
    };
    const at =
      (k, x0 = 40) =>
      (x, y) =>
        x > x0 + k * y; // (a wall's face x0 px out, leaning k: + its top end farther)
    const out = {};
    /* 1: the barrel 60 px, its reach 60 (only what really touches it: the owner's, Dec 1 22:26Z) */
    out.pistol = run("p", "glock", 1000, { wall: at(0, 50) }); // (10 px in the way, its limit 30)
    out.rifle = run("r", "m4", 1000, { wall: at(0.2, 30) }, 0); // (30 px in the way, its limit 15: it turns too)
    out.clear = run("r", "m4", 1500, {}, 1016);
    /* 2: the face leaning one way, then the other */
    out.cw = run("cw", "m4", 600, { wall: at(0.2) })[0];
    out.ccw = run("ccw", "m4", 600, { wall: at(-0.2) })[0];
    out.firing = run("f", "m4", 600, { wall: at(0.2), held: true });
    out.early = run("e", "m4", 48, { wall: at(0.2) })[0]; // (three frames in: only begun)
    /* 3 */
    out.tie = [
      run("t1", "m4", 600, { wall: at(0), coin: 0.3 })[0],
      run("t2", "m4", 600, { wall: at(0), coin: 0.7 })[0],
      run("t3", "m4", 600, { wall: at(0.0001), coin: 0.3 })[0], // (0.006 degrees: a tie still)
    ];
    out.near = [
      run("n1", "m4", 600, { wall: at(0.002), coin: 0.3 })[0], // (0.11 degrees: clockwise, whatever the coin)
      run("n2", "m4", 600, { wall: at(-0.002), coin: 0.7 })[0],
    ];
    /* 4: ms to slide all the way back */
    const backIn = (id, w, str) => {
      for (let t = 0; t < 3000; t += 16) {
        T.tuckFrame(id, w, {
          now: t,
          ang: 0,
          len: 60,
          unit: 50,
          bodies: [],
          wall: at(0, 10),
          held: true,
          str,
        });
        if (T.tuckBack(id) >= 60 * (w === "lmg" ? 0.2 : 0.5) - 1e-6) return t;
      }
      return 1e9;
    };
    out.pistolBack = backIn("pb", "glock");
    out.lmgBack = backIn("lb", "lmg");
    out.lmgStrong = backIn("ls", "lmg", 1.25);
    /* 5 */
    out.home = run("cw", "m4", 1500, {}, 616)[0];
    out.duck = run("d", "m4", 600, { bodies: [56, 0, 16, 0] })[1]; // (a duck's body at the barrel: slid back too)
    out.melee = run("m", "knife", 1000, { wall: at(0) });
    return out;
  });
  console.log(JSON.stringify(got));
  const f = (ok, m) => ok || C.fail(m + ": " + JSON.stringify(got));
  f(
    got.pistol[1] === 10 && got.pistol[0] === 0,
    "the pistol didn't slide back just out of the wall, unturned",
  );
  f(
    got.rifle[1] === 15 && got.rifle[0] > 0,
    "the rifle didn't slide back to its limit, then turn",
  );
  f(
    got.clear[1] === 0 && got.clear[0] === 0,
    "clear, it didn't come out and turn back",
  );
  f(got.cw > 0.05 && got.ccw < -0.05, "it didn't turn by the vectors");
  f(
    got.firing[0] === 0 && got.firing[1] === 15,
    "while firing it didn't slide back only",
  );
  f(
    got.early > 0 && got.early < got.cw / 4,
    "it snapped instead of turning bit by bit",
  );
  f(
    got.tie[0] < 0 && got.tie[1] > 0 && got.tie[2] < 0,
    "a tie isn't the coin's",
  );
  f(
    got.near[0] > 0 && got.near[1] < 0,
    "0.1 degrees off dead on counted as a tie",
  );
  f(got.lmgBack > got.pistolBack * 1.5, "the LMG doesn't slide back slower");
  const k = got.lmgStrong / got.lmgBack,
    kw = (1 + (18 * 0.15) / 1.25) / (1 + 18 * 0.15);
  f(
    Math.abs(k - kw) < 0.08,
    "a stronger duck's LMG isn't quicker by its strength",
  );
  f(Math.abs(got.home) < 0.01, "it didn't turn back once clear");
  f(got.duck > 0, "a duck at the barrel didn't slide it back");
  f(got.melee.join() === "0,0", "a knife moved");
  C.noErrors(errs);
  await b.close();
})().catch((e) => {
  C.fail("tuck check crashed: " + e);
  process.exit(1);
});
