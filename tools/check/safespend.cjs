/* I want Safe Keeping gone from the hotbar once it's used (the owner's, Nov 28 23:55Z; l4ddrules.js spendSafe): in Dead
   Ducks Arcade on Downpour my duck holds it in slot 5 and goes down with nobody else standing, so it gets up by itself;
   then the slot is empty and it has no Safe Keeping left. Again, with another duck standing, my duck bleeds out: it keeps
   its stuff and Safe Keeping is gone the same way. A medkit used up still stays in its slot (the Nov 18 rule).
   The clock faked. Run: node tools/check/run.mjs safespend */
const { fail, noErrors, fakedPage } = require("./lib.cjs");
(async () => {
  const { b, p, errs } = await fakedPage();
  const got = await p.evaluate(async () => {
    const R = await import("./js/l4ddrules.js"),
      { l4Room } = await import("./tools/check/l4room.js");
    const room = await l4Room(
      "K",
      (r) => r.state.hang?.l4?.r >= 1 && !r.state.hang.l4.wait,
    );
    const me = room.me,
      bot = room.state.seat.find(
        (id) => id !== me && !R.isWild(room.state, id),
      );
    const give = () => {
      const s = room.state,
        k = R.kitOf(s, me);
      s.hang.l4a = {
        ...s.hang.l4a,
        [me]: {
          ...k,
          sl: k.sl.map((w, i) =>
            i === 4 ? "safekeep" : i === 5 ? "medkit" : w,
          ),
          am: { ...k.am, safekeep: [1, 0], medkit: [0, 0] },
        },
      };
    };
    const down = (alone) => {
      const s = room.state,
        p4 = { ...s.hang.l4p };
      if (alone)
        for (const id of Object.keys(p4))
          if (id !== me) p4[id] = { hp: 0, at: window.__now, gh: 1 }; // (nobody else standing, the wild helpers too)
      p4[me] = {
        hp: 0,
        at: window.__now,
        dn: window.__now + R.L4.BLEED,
        sk: 1,
      }; // (down holding Safe Keeping: sk, as l4ddrules.js marks it)
      s.hang.l4p = p4;
    };
    const look = () => {
      const k = R.kitOf(room.state, me);
      return {
        sl: k.sl,
        safe: (k.am || {}).safekeep || null,
        up: R.standing(room.state, me),
      };
    };
    const run = (ms, until) => {
      for (let t = 0; t < ms && !until(); t += 200) {
        room.state.hang.l4 = {
          ...room.state.hang.l4,
          made: room.state.hang.l4.n,
        };
        window.__now += 200;
        room.send({ t: "tick", id: me });
      }
    };
    give();
    down(true);
    run(10000, () => R.standing(room.state, me));
    const up = look();
    give();
    const p4 = room.state.hang.l4p;
    room.state.hang.l4p = { ...p4, [bot]: { hp: 3, at: window.__now } };
    down(false);
    run(R.L4.BLEED + 4000, () => !!(room.state.hang.l4p[me] || {}).gh);
    const died = { ...look(), gh: !!(room.state.hang.l4p[me] || {}).gh };
    window.__fake = false;
    return { up, died };
  });
  await b.close();
  noErrors(errs);
  const bad = (m) => fail("safespend: " + m + " " + JSON.stringify(got));
  const gone = (k) => !k.sl.includes("safekeep") && !k.safe && k.sl[4] === "";
  if (!got.up.up) return bad("Safe Keeping did not get my duck up");
  if (!gone(got.up)) bad("used to get up, it stayed in the hotbar");
  if (got.up.sl[5] !== "medkit") bad("a used-up medkit left its slot");
  if (!got.died.gh) return bad("my duck never bled out");
  if (!gone(got.died)) bad("used to keep my stuff, it stayed in the hotbar");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
