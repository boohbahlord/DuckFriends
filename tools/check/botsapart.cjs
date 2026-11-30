/* I want the computer ducks never standing in each other (the owner's, Nov 30 04:12Z: only the zombies stand in each
   other; Adam, Nov 30: in a 20-minute Dead Ducks Arcade run all three computers stood on one pixel the whole game). A
   round on Downpour with 3 computers, 400 heartbeats: after each heartbeat no two of them on one floor are nearer than
   touching (crowd.js body). Fixed seed and fake clock (lib.cjs fakedPage). Run: node tools/check/run.mjs botsapart */
const { fail, noErrors, fakedPage } = require("./lib.cjs");
const BEATS = 400,
  NEAR = 0.95; // (room, duck lengths: 1 is touching; a little under for the rounding)
(async () => {
  const { b, p, errs } = await fakedPage();
  const got = await p.evaluate(
    async ({ BEATS, NEAR }) => {
      window.__seed(1);
      const { l4Room } = await import("./tools/check/l4room.js"),
        { botActions } = await import("./js/bots.js"),
        L = await import("./js/hangout/layout.js"),
        { RX, RY } = await import("./js/l4ddrules.js");
      const room = await l4Room(
        "A",
        (r) => r.state.hang && r.state.hang.l4 && r.state.hang.l4.t0,
        3,
      );
      const s0 = room.state,
        bots = s0.seat.filter(
          (id) => s0.players[id].bot && !/justin|ethan/.test(id),
        );
      let least = Infinity,
        when = -1,
        over = 0;
      for (let n = 0; n < BEATS; n++) {
        window.__now += 200;
        room.send({ t: "tick", id: room.me });
        const s = room.state;
        for (let i = 0; i < bots.length; i++)
          for (let j = i + 1; j < bots.length; j++) {
            const a = s.pos[bots[i]],
              c = s.pos[bots[j]];
            if (!a || !c || Math.abs((a.z || 0) - (c.z || 0)) > 20) continue;
            const d = Math.hypot(
              ((a.x - c.x) * L.W) / RX,
              ((a.y - c.y) * L.H) / RY,
            );
            if (d < least) [least, when] = [d, n];
            if (d < NEAR) over++;
          }
        for (const a of botActions(s, window.__now)) room.send(a);
      }
      return { bots: bots.length, least: +least.toFixed(2), when, over };
    },
    { BEATS, NEAR },
  );
  if (got.bots < 3) fail("botsapart: only " + got.bots + " computers");
  if (got.least < NEAR)
    fail(
      `computer ducks in each other: ${JSON.stringify(got)} (nearest, at heartbeat, times under ${NEAR})`,
    );
  console.log(
    `botsapart: the computers' nearest ${got.least} duck lengths apart`,
  );
  await b.close();
  noErrors(errs);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
