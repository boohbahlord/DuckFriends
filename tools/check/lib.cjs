/* I want one check command for the whole game (tools/check/run.mjs). It serves the folder on a free port and hands the
   address to every test through CHECK_URL. A test prints what it likes; it fails the run by calling fail(), and
   run.mjs shows only those lines. */
const url = process.env.CHECK_URL || "http://localhost:8000/";
const fail = (msg) => {
  console.error("FAIL " + String(msg).replace(/\s+/g, " ").slice(0, 300));
  process.exitCode = 1;
};
// page errors a test collected: any at all is a failure
const noErrors = (errs, what = "page errors") => {
  const real = errs.filter(Boolean);
  if (real.length) fail(what + ": " + JSON.stringify(real.slice(0, 3)));
};
/* a page on the game with the clock faked (npc-golden/init.js, as knock.cjs) and its page errors collected; the
   Dead Ducks Arcade checks start their game in it with l4room.js */
const fakedPage = async () => {
  const fs = require("fs"),
    path = require("path"),
    { chromium } = require("playwright");
  const b = await chromium.launch(),
    p = await b.newPage(),
    errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  await p.addInitScript(
    fs.readFileSync(path.resolve(__dirname, "../npc-golden/init.js"), "utf8"),
  );
  await p.goto(url, { waitUntil: "networkidle" });
  return { b, p, errs };
};
/* a game of mode on map with my keys (null: the mode's own) and that many computers, on the screen till its board is up (hand.cjs, ammo.cjs,
   pellets.cjs); the room is window._r */
const gameOn = async (p, mode, map, keys = null, computers = 0) => {
  await p.goto(url);
  await p.waitForTimeout(1500);
  await p.evaluate(
    async ([mode, map, keys, computers]) => {
      const st = await import("./js/store.js");
      if (keys) st.profile.duck.keys = keys;
      const r = await (
        await import("./js/net.js")
      ).createLocalRoom({ name: "T", test: true, computers });
      window._r = r;
      r.send({
        t: "options",
        options: {
          modePick: "host",
          mapPick: "host",
          mode,
          map,
          botWait: 1,
        },
      });
      (await import("./js/router.js")).go("lobby", r);
      r.send({ t: "start" });
      if (mode !== "aod") return;
      for (let i = 0; i < 300 && r.state.phase !== "submit"; i++)
        await new Promise((ok) => setTimeout(ok, 100));
      r.send({ t: "submit", text: "Ducks can fly" }); // (Agree or Disagree: my statement, so its board comes up)
    },
    [mode, map, keys, computers],
  );
  for (let i = 0; i < 200; i++) {
    const up = await p.evaluate(
      async () =>
        document.body.dataset.screen === "game" &&
        (await import("./js/game.js")).onBoardPhase(),
    ); // (the loading veil can stay up on a slow machine: the board is up under it)
    if (up) break;
    await p.waitForTimeout(300);
  }
  /* and the loading veil gone: on a busy machine it's still up then, and a click lands on it (the hand check's "a click
     didn't fire the ppk", Nov 30) */
  for (let i = 0; i < 200; i++) {
    if (!(await p.evaluate(() => !!document.querySelector(".veil[data-on]"))))
      break;
    await p.waitForTimeout(300);
  }
  await p.waitForTimeout(1500);
};
module.exports = { url, fail, noErrors, fakedPage, gameOn };
