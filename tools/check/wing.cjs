/* I want every duck's wing pinned (guns.js ARMS.wing; the owner's, Nov 28 20:30Z): with nothing in hand a duck swipes
   it, 0.5 a hit, one every 0.75 s, it never breaks, as far as a zombie's claw. In Dead Ducks Arcade on Downpour: a
   swipe at a zombie in reach takes 0.5, another at once does nothing, one 750 ms on hits again, nothing wears; one a
   claw's reach and a bit off is missed. On the board: the wing is a melee that hits a duck right by me.
   Run: node tools/check/run.mjs wing */
const { fakedPage, fail, noErrors } = require("./lib.cjs");
(async () => {
  const { b, p, errs } = await fakedPage();
  const got = await p.evaluate(async () => {
    const net = await import("./js/net.js"),
      R = await import("./js/l4ddrules.js"),
      Z = await import("./js/zombies.js"),
      Lay = await import("./js/hangout/layout.js"),
      { ARMS } = await import("./js/guns.js"),
      G = await import("./js/gamedefaults.js"),
      BF = await import("./js/boardfire.js");
    Lay.useMode("l4dd", "downpour");
    window.__fake = true;
    window.__now = 1.8e12;
    const room = net.createLocalRoom({ name: "P", test: true, computers: 0 });
    room.send({
      t: "options",
      options: {
        modePick: "host",
        mapPick: "host",
        mode: "l4dd",
        map: "downpour",
        botWait: 1,
        wildJustin: 0,
      },
    });
    room.send({ t: "start" });
    const tick = () => {
      window.__now += 100;
      room.send({ t: "tick", id: room.me });
    };
    for (let k = 0; k < 600; k++) {
      const L = room.state.hang && room.state.hang.l4,
        w = L && L.wait;
      if (w)
        for (const id of room.state.seat)
          if (!(w.v || {})[id])
            room.send({ t: "hang", k: "l4", do: "endturn", on: true, id });
      if (L && !L.wait && room.state.hang.zp) break;
      tick();
    }
    const s = () => room.state,
      me = room.me,
      X = 2000,
      Y = 2600;
    s().pos[me] = { ...s().pos[me], x: X / Lay.W, y: Y / Lay.H, j: 0 };
    const reach = G.ZOMBIE_ROOM.RX * G.ZOMBIE_ROOM.CLAW,
      plain = (dx) =>
        Object.assign(Z.newZombie(s(), s().hang.l4, 0, []), {
          x: X + dx,
          y: Y,
          st: 2,
          hp: 3,
        });
    s().hang.l4 = { ...s().hang.l4, n: 999 };
    const near = plain(reach - 6),
      far = plain(-(reach + 12));
    Z.store(s(), [near, far], false);
    const wear = () => {
        const k = R.kitOf(s(), me);
        return JSON.stringify([k.sl, k.du, k.am]);
      },
      kit0 = wear();
    const swipe = (ax) => {
      const rnd = Math.random;
      Math.random = () => 0.99; // (no crit)
      const ok = R.l4Use(
        s(),
        { id: me, what: "wing", ax, ay: 0 },
        window.__now,
      );
      Math.random = rnd;
      return ok;
    };
    const hp = (z) => Z.zombies(s()).find((q) => q.i === z.i).hp;
    const out = { arm: ARMS.wing };
    out.first = swipe(1);
    out.hp1 = hp(near);
    window.__now += 300;
    out.soon = swipe(1);
    window.__now += 460;
    out.again = swipe(1);
    out.hp2 = hp(near);
    window.__now += 800;
    swipe(-1);
    out.farHp = hp(far);
    out.kitSame = wear() === kit0;
    out.board = BF.MELEE.includes("wing");
    return out;
  });
  await b.close();
  noErrors(errs);
  const bad = (m) => fail("wing: " + m + " " + JSON.stringify(got));
  const A = got.arm || {};
  if (A.dmg !== 0.5 || A.cool !== 750 || A.dur || A.kind !== "melee")
    bad("the wing is a melee of 0.5 a hit, every 750 ms, that never breaks");
  if (!got.first || got.hp1 !== 2.5) bad("a swipe in reach takes 0.5");
  if (got.soon) bad("a second swipe within 750 ms does nothing");
  if (!got.again || got.hp2 !== 2) bad("750 ms on it hits again");
  if (got.farHp !== 3) bad("past a claw's reach it misses");
  if (!got.kitSame) bad("it never wears and is never in a slot");
  if (!got.board) bad("the board swings it too");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
