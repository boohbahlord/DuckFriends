/* I want the computer ducks to keep fighting (Adam, Nov 30: in a 20-minute Dead Ducks Arcade run all three ended with
   an empty PPK and 273 rounds to spare, standing still). A computer duck on Downpour with a zombie in sight:
   1. its PPK empty with rounds to spare, no knife: it reloads (as R does) and shoots again;
   2. its PPK empty with none to spare, no knife: it backs away from the zombie.
   Fixed seed and fake clock (lib.cjs fakedPage). Run: node tools/check/run.mjs botreload */
const { fail, noErrors, fakedPage } = require("./lib.cjs");
async function play(p, spare) {
  return p.evaluate(async (spare) => {
    window.__seed(1);
    window.__now = 1.8e12;
    const { l4Room } = await import("./tools/check/l4room.js"),
      { botActions } = await import("./js/bots.js"),
      L = await import("./js/hangout/layout.js"),
      Z = await import("./js/zombies.js");
    const room = await l4Room(
      "B",
      (r) => r.state.hang && r.state.hang.l4 && r.state.hang.l4.t0,
    );
    for (let k = 0; k < 300 && !Z.zombies(room.state).length; k++) {
      window.__now += 200;
      room.send({ t: "tick", id: room.me });
    }
    (await import("./js/l4ddrules.js")).helperOut(room.state);
    room.state.hang = { ...room.state.hang, l4m: null, l4mx: [] };
    room.state.hidden = { ...room.state.hidden, l4mhx: [] };
    const s = room.state,
      id = s.seat.find((i) => i !== room.me && i.startsWith("b-") && s.pos[i]),
      at = [1545, 977], // (open ground north of the gas station)
      z = { ...Z.zombies(s)[0], x: at[0] + 220, y: at[1], st: 2, hp: 1e4 };
    Z.store(s, [z]);
    s.pos = {
      ...s.pos,
      [id]: { ...s.pos[id], x: at[0] / L.W, y: at[1] / L.H, z: 0 },
      [room.me]: { ...s.pos[room.me], x: 300 / L.W, y: 300 / L.H }, // (my duck far off: the zombie goes for the computer)
    };
    const m = s.hang.l4a[id];
    s.hang.l4a = {
      ...s.hang.l4a,
      [id]: {
        ...m,
        sl: ["", "ppk", "", "", "", ""],
        am: { ppk: [0, spare] },
        rl: 0,
        rw: "",
        u: {},
      },
    };
    let shot = false,
      reloaded = false;
    for (let n = 0; n < 40; n++) {
      window.__now += 200;
      room.send({ t: "tick", id: room.me });
      for (const a of botActions(room.state, window.__now)) room.send(a);
      const k = room.state.hang.l4a[id];
      if (k.am.ppk[0] > 0) reloaded = true;
      if (k.u && k.u.ppk) shot = true;
    }
    const p = room.state.pos[id],
      zz = Z.zombies(room.state)[0];
    return {
      reloaded,
      shot,
      moved: Math.round(Math.hypot(p.x * L.W - at[0], p.y * L.H - at[1])),
      away: Math.round(Math.hypot(p.x * L.W - zz.x, p.y * L.H - zz.y)),
    };
  }, spare);
}
(async () => {
  const { b, p, errs } = await fakedPage();
  const one = await play(p, 30);
  if (!one.reloaded || !one.shot)
    fail(
      "a computer duck with an empty PPK and 30 to spare: " +
        JSON.stringify(one),
    );
  const two = await play(p, 0);
  if (two.moved < 100)
    fail(
      "a computer duck with nothing to shoot or swing: " + JSON.stringify(two),
    );
  console.log(
    `botreload: reloads and shoots ${JSON.stringify(one)}; with nothing, backs away ${JSON.stringify(two)}`,
  );
  await b.close();
  noErrors(errs);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
