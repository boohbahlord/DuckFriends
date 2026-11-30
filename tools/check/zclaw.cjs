/* I want a duck that stands still with zombies round it hurt (Adam, Nov 30, from a 20-minute Dead Ducks Arcade run on
   the computers: three zombies stood in reach of my duck the whole time and never clawed it). Three zombies come at my
   duck standing still on open ground on Downpour, from the east, south-east and south-west (the attack spots they
   took then); my duck kept alive. It must be clawed within CLAW_BY heartbeats and then at least every GAP. Walking on
   in from their spots, the ones on the spots beside each other met by my duck and the push between them threw one
   out of reach every 800 ms, before its wind-up was done (crowd.js surround). Fixed seed and fake clock
   (tools/npc-golden/init.js). Run: node tools/check/run.mjs zclaw */
const { fail, noErrors, fakedPage } = require("./lib.cjs");
const BEATS = 75, // (15 seconds at 200 ms)
  CLAW_BY = 25, // (heartbeats: 5 seconds to walk in and swing)
  GAP = 10; // (heartbeats: 2 seconds; one zombie alone swipes every 1.2 s)
(async () => {
  const { b, p, errs } = await fakedPage();
  const got = await p.evaluate(
    async ({ BEATS }) => {
      const net = await import("./js/net.js"),
        L = await import("./js/hangout/layout.js"),
        Z = await import("./js/zombies.js"),
        { RX, RY } = await import("./js/l4ddrules.js");
      window.__fake = true;
      window.__now = 1.8e12;
      window.__seed(1);
      const room = net.createLocalRoom({ name: "Z", test: true, computers: 0 });
      room.close();
      const beat = () => {
        window.__now += 200;
        room.send({ t: "tick", id: room.me });
      };
      room.send({
        t: "options",
        options: { modePick: "", mapPick: "", botWait: 1, mode: "l4dd" },
      });
      room.send({ t: "start" });
      for (let k = 0; k < 600 && room.state.phase !== "hang"; k++) beat();
      (await import("./js/l4ddrules.js")).helperOut(room.state);
      room.state.hang = { ...room.state.hang, l4m: null, l4mx: [] }; // (no merchants or criminals: only my duck counts)
      room.state.hidden = { ...room.state.hidden, l4mhx: [] };
      for (let k = 0; k < 600 && Z.zombies(room.state).length < 3; k++) beat();
      const spot = [1545, 977], // (where my duck stood in that run: open ground north of the gas station)
        from = [0, 1, 2].map((k) => {
          const a = (k / 6) * 2 * Math.PI;
          return [
            spot[0] + Math.cos(a) * 3 * RX,
            spot[1] + Math.sin(a) * 3 * RY,
          ];
        }),
        zs = Z.zombies(room.state).slice(0, 3);
      zs.forEach((z, k) => {
        [z.x, z.y] = from[k];
        z.st = 2;
      });
      Z.store(room.state, zs); // (only these three)
      let hp0 = null,
        at = []; // (the heartbeats it was clawed at)
      for (let n = 0; n < BEATS; n++) {
        const s = room.state,
          me = s.pos[room.me];
        s.pos = {
          ...s.pos,
          [room.me]: { ...me, x: spot[0] / L.W, y: spot[1] / L.H, z: 0 },
        };
        const hp = s.hang.l4p && s.hang.l4p[room.me];
        if (hp) {
          if (hp0 === null) hp0 = JSON.stringify(hp);
          else if (JSON.stringify(hp) !== hp0) {
            at.push(n);
          }
          s.hang = {
            ...s.hang,
            l4p: { ...s.hang.l4p, [room.me]: JSON.parse(hp0) },
          };
        }
        if (s.hang.l4 && s.hang.l4.wait && !(s.hang.l4.wait.v || {})[room.me])
          room.send({
            t: "hang",
            k: "l4",
            do: "endturn",
            on: true,
            id: room.me,
          });
        beat();
      }
      window.__fake = false;
      const left = Z.zombies(room.state).filter((z) => z.st !== 3).length;
      return { at, left };
    },
    { BEATS },
  );
  /* clawed by CLAW_BY, then never GAP heartbeats without a claw: one zombie swipes every 1.2 s at it */
  const first = got.at.length ? got.at[0] : -1,
    gaps = got.at.concat(BEATS).map((n, k, a) => (k ? n - a[k - 1] : n)),
    gap = Math.max(...gaps.slice(1));
  if (got.left < 3) fail("zclaw: only " + got.left + " of the 3 zombies left");
  if (first < 0 || first > CLAW_BY || gap > GAP)
    fail(
      `a still duck with 3 zombies round it: clawed at heartbeats ${got.at} (first by ${CLAW_BY}, then never ${GAP} without)`,
    );
  console.log(`zclaw: clawed at heartbeats ${got.at}`);
  await b.close();
  noErrors(errs);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
