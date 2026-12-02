/* I want Justin and Ethan rolled each round on Downpour (the owner's, Dec 1 22:30Z: "Justin isn't guaranteed to spawn
   every round on Downpour. It's only a 25% chance ... And Ethan is only a 5% chance"; l4ddrules.js WILD_BREEDS round,
   wildsRound): over 4000 round starts, Justin is out for about 25% of them and Ethan about 5%, each a true random roll,
   and one who isn't rolled in is gone for that round.
   Run: node tools/check/run.mjs wildround */
const { fail, noErrors, fakedPage } = require("./lib.cjs");
(async () => {
  const { b, p, errs } = await fakedPage();
  const got = await p.evaluate(async () => {
    const R = await import("./js/l4ddrules.js"),
      { l4Room } = await import("./tools/check/l4room.js"),
      room = await l4Room("W", (r) => !!(r.state.hang && r.state.hang.l4)),
      s = room.state,
      n = { j: 0, e: 0 },
      N = 4000;
    let gone = true;
    for (let r = 1; r <= N; r++) {
      R.newRound(s, r, window.__now, 0);
      const j = !!s.players["b-justin"],
        e = !!s.players["b-ethan"];
      n.j += j;
      n.e += e;
      if (!j && (s.seat.includes("b-justin") || (s.pos && s.pos["b-justin"])))
        gone = false;
    }
    return { j: n.j / N, e: n.e / N, gone };
  });
  noErrors(errs);
  if (Math.abs(got.j - 0.25) > 0.03)
    fail(`Justin was out ${got.j} of the rounds, not 25%`);
  if (Math.abs(got.e - 0.05) > 0.015)
    fail(`Ethan was out ${got.e} of the rounds, not 5%`);
  if (!got.gone)
    fail("Justin stayed on the map in a round he wasn't rolled in");
  console.log("wildround:", JSON.stringify(got));
  await b.close();
})().catch((e) => {
  fail(e);
  process.exit(1);
});
