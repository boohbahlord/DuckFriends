/* In a TEST room every computer votes the game mode and the map I vote, every time, and changes with me (the owner's,
   Dec 2 00:54Z). */
const C = require("./lib.cjs");
const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(C.url, { waitUntil: "networkidle" });
  const got = await p.evaluate(async () => {
    const net = await import("./js/net.js"),
      { voteIds } = await import("./js/voterules.js");
    const room = net.createLocalRoom({ name: "T", test: true, computers: 3 });
    const s = () => room.state,
      wait = (ms) => new Promise((ok) => setTimeout(ok, ms)),
      bots = () => s().seat.filter((id) => s().players[id].bot),
      same = (v) => bots().every((id) => (s().vt.votes || {})[id] === v),
      out = [];
    room.send({ t: "start" });
    for (const k of ["mode", "map"]) {
      for (let n = 0; n < 50 && !(s().vt && s().vt.k === k); n++)
        await wait(200);
      if (!s().vt || s().vt.k !== k) {
        out.push(`no ${k} vote came`);
        break;
      }
      const ids = voteIds(s(), k);
      for (const v of [ids[1], ids[2]]) {
        room.send({ t: "vote", v });
        await wait(2500);
        if (!same(v))
          out.push(
            `${k}: the computers voted ${JSON.stringify(s().vt.votes)}, not ${v}`,
          );
      }
      room.send({ t: "vnext" });
      for (const id of bots()) room.send({ t: "vnext", id });
    }
    room.close();
    return out;
  });
  for (const m of got) C.fail(m);
  C.noErrors(errs);
  await b.close();
})().catch((e) => {
  C.fail(e);
  process.exit(1);
});
