/* I want the room's songs in Dead Ducks Arcade's rests (the owner's, Dec 1 22:18Z): on Downpour,
   1. in a rest the music plays, its level gliding up slowly (a time constant of seconds);
   2. once the round starts it stops, gliding down quickly (well under a second);
   3. the next rest brings it back, slowly again; with the music at 0 it never plays.
   Run: node tools/check/run.mjs restmusic */
const { chromium } = require("playwright");
const { fail, noErrors, gameOn } = require("./lib.cjs");
(async () => {
  const b = await chromium.launch({
      args: ["--autoplay-policy=no-user-gesture-required"],
    }),
    errs = [];
  const p = await b.newPage({ viewport: { width: 1100, height: 700 } });
  p.on("pageerror", (e) => errs.push(String(e).slice(0, 200)));
  /* every level glide the page sets: its target and how fast */
  await p.addInitScript(() => {
    window._glides = [];
    const f = AudioParam.prototype.setTargetAtTime;
    AudioParam.prototype.setTargetAtTime = function (v, t, tc) {
      window._glides.push([+v.toFixed(3), tc]);
      return f.call(this, v, t, tc);
    };
  });
  await gameOn(p, "l4dd", "downpour");
  await p.mouse.click(550, 350); // (the browser lets sound start)
  const at = (what) =>
    p.evaluate(async (what) => {
      const { music } = await import("./js/music.js"),
        s = window._r.state,
        L = s.hang.l4;
      if (what === "round")
        s.hang.l4 = { ...L, wait: 0, t0: Date.now() - 1000 };
      if (what === "rest") s.hang.l4 = { ...L, wait: { r: L.r + 1, v: {} } };
      window._glides = [];
      await new Promise((r) => setTimeout(r, 2500));
      return { on: music.playing, g: window._glides };
    }, what);
  const rest0 = await at(""),
    round = await at("round"),
    rest1 = await at("rest");
  console.log("restmusic:", JSON.stringify({ rest0, round, rest1 }));
  const slowUp = (g) => g.some(([v, tc]) => v > 0 && tc >= 2),
    quickDown = (g) => g.some(([v, tc]) => v === 0 && tc <= 0.3);
  if (!rest0.on) fail("restmusic: no music in the first rest");
  if (round.on || !quickDown(round.g))
    fail("restmusic: the music doesn't stop quickly as the round starts");
  if (!rest1.on || !slowUp(rest1.g))
    fail("restmusic: the next rest doesn't bring the music back slowly");
  const off = await p.evaluate(async () => {
    const { music } = await import("./js/music.js"),
      { profile } = await import("./js/store.js");
    profile.settings.music = 0;
    document.dispatchEvent(new Event("settings"));
    await new Promise((r) => setTimeout(r, 1200));
    return music.playing;
  });
  if (off) fail("restmusic: with the music at 0 a rest still plays it");
  noErrors(errs);
  await b.close();
})().catch((e) => {
  fail(e);
  process.exit(1);
});
