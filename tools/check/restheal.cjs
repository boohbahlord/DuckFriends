/* I want half an HP back for every duck still standing as each rest starts (the owner's, Nov 28 21:10Z; l4ddrules.js
   restHeal, DIRECTOR.REST_HP): in Dead Ducks Arcade on Downpour, round 1 ends with my duck at 1 HP, another at its
   most and a third down (two computer ducks; Downpour's wild helpers left out); as the rest starts mine has 1.5, the full one stays at its most and the downed one gets none.
   The clock faked. Run: node tools/check/run.mjs restheal */
const { fail, noErrors, fakedPage } = require("./lib.cjs");
(async () => {
  const { b, p, errs } = await fakedPage();
  const got = await p.evaluate(async () => {
    const R = await import("./js/l4ddrules.js"),
      { DIRECTOR } = await import("./js/gamedefaults.js"),
      { l4Room } = await import("./tools/check/l4room.js");
    const room = await l4Room(
      "H",
      (r) => r.state.hang?.l4?.r >= 1 && !r.state.hang.l4.wait,
      2,
    );
    const [me, full, down] = room.state.seat.filter(
      (id) => R.standing(room.state, id) && !R.isWild(room.state, id),
    ); // (ordinary ducks only: Downpour's wild helpers never heal)
    if (!down)
      return { err: "three ducks standing: " + room.state.seat.length };
    const set = () => {
      const s = room.state,
        p4 = s.hang.l4p;
      s.hang.l4p = {
        ...p4,
        [me]: { ...p4[me], hp: 1 },
        [full]: { ...p4[full], hp: R.maxHp(s, full) },
        [down]: { ...p4[down], hp: 0.5, dn: window.__now + R.L4.BLEED },
      };
    };
    set();
    const downed = !R.standing(room.state, down);
    let hp = null,
      still = false;
    for (let k = 0; k < 3000 && !hp; k++) {
      const s = room.state;
      if (k % 25 === 0) {
        s.hang.l4 = { ...s.hang.l4, made: s.hang.l4.n };
        if (!s.hang.l4nk) s.hang.l4nk = { at: window.__now };
      }
      if (!s.hang.l4.wait) set();
      window.__now += 200;
      room.send({ t: "tick", id: room.me });
      const t = room.state;
      if (t.hang.l4.wait) {
        hp = [me, full, down].map((id) => t.hang.l4p[id].hp);
        still = !!t.hang.l4p[down].dn && !t.hang.l4p[down].gh;
      }
    }
    const s = room.state;
    window.__fake = false;
    return { downed, still, hp, most: R.maxHp(s, full), per: DIRECTOR.REST_HP };
  });
  await b.close();
  noErrors(errs);
  const bad = (m) => fail("restheal: " + m + " " + JSON.stringify(got));
  if (got.err) return bad(got.err);
  if (!got.hp) return bad("round 1 never ended");
  if (got.per !== 0.5) bad("half an HP");
  if (got.hp[0] !== 1.5) bad("my duck at 1 HP gets 1.5");
  if (got.hp[1] !== got.most) bad("a full duck stays at its most");
  if (!got.downed || !got.still || got.hp[2] !== 0.5)
    bad("a downed duck (still down as the rest starts) gets none");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
