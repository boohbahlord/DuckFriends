/* I want a downed duck's order pinned (the owner's, Nov 28 20:30Z; l4ddrules.js downArm): in Dead Ducks Arcade on
   Downpour a downed duck uses its pistol while it has rounds, its own rounds; empty, its knife, nothing else; the
   knife worn down to break, its wing; each by itself. The knife isn't used while the pistol has rounds. Every roll
   held at 0.5, the clock faked. Run: node tools/check/run.mjs downorder */
const { fail, noErrors, fakedPage } = require("./lib.cjs");
(async () => {
  const { b, p, errs } = await fakedPage();
  const got = await p.evaluate(async () => {
    const R = await import("./js/l4ddrules.js"),
      Z = await import("./js/zombies.js"),
      LY = await import("./js/hangout/layout.js"),
      { l4Room } = await import("./tools/check/l4room.js");
    const room = await l4Room(
      "D",
      (r) =>
        r.state.hang?.l4?.r >= 1 &&
        Z.zombies(r.state).some((z) => z.st !== 3 && !z.wk),
    );
    const s = room.state,
      me = room.me,
      at = [2600, 2000], // (open ground by the road, north of the cars)
      rnd = Math.random,
      out = { arms: [] };
    let now = window.__now;
    s.pos[me] = { ...s.pos[me], x: at[0] / LY.W, y: at[1] / LY.H, z: 0 };
    s.hang.l4p = {
      ...s.hang.l4p,
      [me]: { hp: 0, at: now, dn: now + 1e9 },
    }; // (down, bleeding out long after this)
    const kit = R.kitOf(s, me);
    s.hang.l4a = {
      ...s.hang.l4a,
      [me]: {
        ...kit,
        am: { ...kit.am, handgun: [1, 0] },
        du: { knife: 0.5 },
        u: {},
      },
    }; // (one round left; the knife half an HP from breaking)
    const zombie = () => {
      const zs = Z.zombies(s);
      zs.forEach((z, k) => {
        Object.assign(
          z,
          k
            ? { x: 100 + k * 30, y: 100, st: 3 }
            : { x: at[0] + 40, y: at[1], st: 2, hp: 5 },
        );
        delete z.k;
      });
      Z.store(s, zs, true);
      s.hang.l4k = [];
    };
    const use = (what) => {
      zombie();
      Math.random = () => 0.5;
      const ok = R.l4Use(
        s,
        { id: me, what, ax: 40 / LY.W, ay: 0 },
        (now += 3000),
      );
      Math.random = rnd;
      return { what, ok, hp: Z.zombies(s)[0].hp };
    };
    out.arms.push(R.downArm(s, me));
    out.knifeFirst = use("knife").ok; // (the pistol still has a round)
    out.shot = use("handgun");
    out.left = R.kitOf(s, me).am.handgun;
    out.arms.push(R.downArm(s, me));
    out.pistolEmpty = use("handgun").ok;
    out.swing = use("knife");
    out.knife = R.kitOf(s, me).sl[0];
    out.arms.push(R.downArm(s, me));
    out.wing = use("wing");
    out.up = R.standing(s, me);
    window.__fake = false;
    return out;
  });
  await b.close();
  noErrors(errs);
  const bad = (m) => fail("downorder: " + m + " " + JSON.stringify(got));
  if (got.arms.join() !== "handgun,knife,wing")
    bad("pistol, then knife, then wing");
  if (got.knifeFirst) bad("the knife isn't used while the pistol has rounds");
  if (!got.shot.ok || got.left[0] + got.left[1] !== 0)
    bad("the pistol fires its own last round");
  if (got.pistolEmpty) bad("an empty pistol fires nothing");
  if (!got.swing.ok || got.swing.hp !== 4 || got.knife)
    bad("the knife hits, and breaks");
  if (!got.wing.ok || got.wing.hp !== 4.5) bad("the wing swipes for 0.5");
  if (got.up) bad("still down all along");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
