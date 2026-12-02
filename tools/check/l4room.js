/* I want the checks' zombie games made one way: a TEST room on Downpour (the zombie engine Sandbox plays on) with one
   computer duck, run beat by beat on the faked clock (npc-golden/init.js, in the page first: lib.cjs fakedPage), until
   done(room) holds or 600 beats pass. window.__now is the clock. computers: how many computer ducks (1 unless a check
   needs more); n: how many zombies come in (zombiesIn) */
export async function l4Room(name, done, computers = 1, n = 8) {
  const net = await import("../../js/net.js");
  window.__fake = true;
  window.__now = window.__now || 1.8e12;
  const room = net.createLocalRoom({ name, test: true, computers });
  room.close();
  room.send({
    t: "options",
    options: {
      modePick: "host",
      mapPick: "host",
      mode: "l4dd",
      map: "downpour",
      botWait: 1,
    },
  });
  room.send({ t: "start" });
  for (let k = 0; k < 600; k++) {
    if (n && room.state.hang && room.state.hang.l4)
      n = await zombiesIn(room, n); // (once the game has begun)
    if (!n && done(room)) break;
    window.__now += 200;
    room.send({ t: "tick", id: room.me });
  }
  return room;
}
/* zombies come only from spawns now (Dead Ducks Arcade's rounds went, Dec 2): n of them, each just inside one of the
   map's openings in turn (zombies.js l4Spawn, as Sandbox's spawns make them) */
export async function zombiesIn(room, n) {
  const R = await import("../../js/l4ddrules.js"),
    Z = await import("../../js/zombies.js"),
    L = await import("../../js/hangout/layout.js");
  R.syncMap();
  for (let k = 0; k < n; k++) {
    const o = R.OPENINGS[k % R.OPENINGS.length],
      [x, y] = o.fence // (a fence's in is along its own line: its middle here)
        ? R.byFence(
            o.fence,
            R.FENCE.out - R.FENCE.across,
            o.axis === "y" ? o.y : o.x,
          )
        : o.in;
    Z.l4Spawn(room.state, x / L.W, y / L.H);
  }
  return 0;
}
/* one more zombie, as zombiesIn makes them: the zombie itself (world px), to be moved where a check wants it */
export async function oneZombie(room) {
  const Z = await import("../../js/zombies.js");
  await zombiesIn(room, 1);
  return Z.zombies(room.state).at(-1);
}
