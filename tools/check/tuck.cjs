/* I want the gun tuck checked (guntuck.js; the owner's, Nov 29 11:16Z to 19:14Z):
   1. a wall at the barrel while firing: it stays down; a second after the last shot it goes up; the trigger held, with
      gaps between shots, counts as firing; a shot counts from when it was fired, never from when it reached my screen;
   2. up, it can fire and stays up while the wall's there; the wall gone, it comes down at once;
   3. dead weight: the LMG comes down slower than the pistol, and quicker for a stronger duck (adrenaline's 1.25: its
      dead weight's drag over 1.25, push.js strengthOf);
   4. a duck at the barrel only knocks it aside, away from its side, and it springs back; a zombie there raises it;
   5. a melee weapon never tucks; a wall in a doorway (one side) turns it toward the open side.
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
    const out = {};
    const run = (id, w, ms, o, from = 0) => {
      let a = 0;
      for (let t = from; t <= from + ms; t += 16)
        a = T.tuckFrame(id, w, {
          now: t,
          ang: 0,
          len: 60,
          unit: 50,
          left: false,
          bodies: [],
          wall: null,
          ...o,
        });
      return [a, T.tuckU(id)]; // (its angle, how far up)
    };
    const wallAt = (x) => x > 50; // (a wall 50 px out, the barrel 60 long)
    /* 1 */
    T.tuckFired("a", 0);
    out.firing = run("a", "m4", 900, { wall: wallAt })[1];
    out.later = run("a", "m4", 800, { wall: wallAt }, 916)[1];
    out.held = run("b", "m4", 3000, { wall: wallAt, held: true })[1];
    /* 2 */
    T.tuckFired("a", 1800);
    out.firesUp = run("a", "m4", 300, { wall: wallAt }, 1732)[1];
    out.cleared = run("a", "m4", 600, {}, 2048)[1];
    /* 1b: a shot that reached my screen late counts from when it was fired, and an older one never undoes it */
    run("late", "m4", 0, {}, 0);
    T.tuckFired("late", 600);
    T.tuckFired("late", 200); // (an older shot, seen after)
    out.lateAt = [
      run("late", "m4", 1300, { wall: wallAt }, 16)[1], // (to 1316: under a second since 600, though past one since 200)
      run("late", "m4", 800, { wall: wallAt }, 1332)[1], // (on to 2132: a second since 600 is long past)
    ];
    /* 3 */
    const downIn = (id, w, str) => {
      run(id, w, 2000, { wall: wallAt }, 0);
      for (let t = 2016; t < 5000; t += 16)
        if (
          (T.tuckFrame(id, w, {
            now: t,
            ang: 0,
            len: 60,
            unit: 50,
            bodies: [],
            str,
          }),
          T.tuckU(id) === 0)
        )
          return t - 2016;
      return 1e9;
    };
    out.pistolDown = downIn("p", "glock");
    out.lmgDown = downIn("l", "lmg");
    out.lmgStrong = downIn("ls", "lmg", 1.25);
    /* 4: a duck just under the barrel's line (screen y down: on its right) */
    const duck = { bodies: [40, 10, 16, 0], held: true }; // (firing: knocked, not tucked)
    out.knock = run("k", "m4", 150, duck)[0];
    out.back = run("k", "m4", 1500, {}, 166)[0];
    out.duckOnly = run("k2", "m4", 2000, { bodies: [40, 10, 16, 0] })[1];
    out.zombie = run("z", "m4", 2000, { bodies: [40, 10, 16, 1] })[1];
    out.duckAndWall = run("dw", "m4", 2000, {
      bodies: [20, 2, 16, 0],
      wall: wallAt,
    })[1]; // (a duck at the barrel never hides the wall behind it)
    /* 5 */
    out.melee = run("m", "knife", 3000, { wall: wallAt })[0];
    out.door = run("d", "m4", 200, {
      held: true,
      wall: (x, y) => x > 40 && y < 2, // (the frame up the screen from it, at its line)
    })[0];
    return out;
  });
  console.log(JSON.stringify(got));
  if (got.firing !== 0) C.fail("tucked while firing: " + got.firing);
  if (got.later !== 1) C.fail("not tucked a second after firing: " + got.later);
  if (got.held !== 0) C.fail("tucked with the trigger held: " + got.held);
  if (got.lateAt.join() !== "0,1")
    C.fail("a late shot doesn't count from its own time: " + got.lateAt);
  if (got.firesUp !== 1)
    C.fail("came down when fired while up: " + got.firesUp);
  if (got.cleared !== 0) C.fail("didn't come down with room: " + got.cleared);
  if (!(got.lmgDown > got.pistolDown * 1.5))
    C.fail(
      "the LMG isn't slower down: " + got.lmgDown + " vs " + got.pistolDown,
    );
  const k = got.lmgStrong / got.lmgDown, // (110 ms times 1 + 18 x 0.15 / 1.25, over 1 + 18 x 0.15: 0.854)
    kw = (1 + (18 * 0.15) / 1.25) / (1 + 18 * 0.15);
  if (!(Math.abs(k - kw) < 0.05))
    C.fail(
      "a stronger duck's LMG doesn't come down quicker by its strength: " +
        [got.lmgStrong, got.lmgDown],
    );
  if (!(got.knock < -0.02 && got.knock > -0.7))
    C.fail("a duck at the barrel didn't knock it up and away: " + got.knock);
  if (!(Math.abs(got.back) < 0.01)) C.fail("didn't spring back: " + got.back);
  if (got.duckOnly !== 0)
    C.fail("a duck at the barrel raised it: " + got.duckOnly);
  if (got.zombie !== 1)
    C.fail("a zombie at the barrel didn't raise it: " + got.zombie);
  if (got.duckAndWall !== 1)
    C.fail("a duck at the barrel hid the wall: " + got.duckAndWall);
  if (got.melee !== 0) C.fail("a knife tucked: " + got.melee);
  if (!(got.door > 0.02))
    C.fail("not turned toward the open side in a doorway: " + got.door);
  C.noErrors(errs);
  await b.close();
})().catch((e) => {
  C.fail("tuck check crashed: " + e);
  process.exit(1);
});
