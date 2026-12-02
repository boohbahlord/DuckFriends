/* I want the duck pictures beside the board to stay put while ducks move (the owner's recording, Dec 2 23:18Z: the
   Results cards blinked each time my duck moved). Agree or Disagree's Results cards, drawn again
   with nothing changed but where the ducks stand, are not redrawn (ui.js setHTML), and a real change still is.
   Run: node tools/check/run.mjs cardblink */
const { chromium } = require("playwright");
const { fail, noErrors, gameOn } = require("./lib.cjs");
(async () => {
  const b = await chromium.launch(),
    errs = [],
    p = await b.newPage({ viewport: { width: 1366, height: 768 } });
  p.on("pageerror", (e) => errs.push(String(e).slice(0, 200)));
  await gameOn(p, "aod", "night", null, 3);
  const r = await p.evaluate(async () => {
    const { setHTML } = await import("./js/ui.js"),
      { statsHTML } = await import("./js/gameround.js"),
      s = { ...window._r.state, phase: "results" },
      box = document.createElement("div"),
      moved = { ...s, pos: { ...s.pos } };
    for (const id of Object.keys(moved.pos))
      moved.pos[id] = { ...moved.pos[id], x: 0.5 };
    const named = {
      ...s,
      players: {
        ...s.players,
        [s.seat[0]]: { ...s.players[s.seat[0]], name: "Renamed" },
      },
    };
    /* redrawn: its first duck picture is a new one */
    const drew = (st) => {
      const was = box.querySelector("svg");
      setHTML(box, statsHTML(st));
      return box.querySelector("svg") !== was;
    };
    return [drew(s), drew(moved), drew(s), drew(named)];
  });
  if (r.join() !== "true,false,false,true")
    fail(
      `Results cards: drawn, moved, again, renamed redrew ${r.join()} (want true,false,false,true)`,
    );
  console.log("cardblink: the cards are redrawn only when they change");
  noErrors(errs);
  await b.close();
})().catch((e) => {
  fail(e);
  process.exit(1);
});
