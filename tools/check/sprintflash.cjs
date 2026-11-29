/* I want a tired sprint try seen (the owner's, Nov 28 03:28Z): stamina.js flashes my sprint bar white on each try while
   it can't sprint, standing still too. (The walk's easing is gone: it starts and stops at once, Nov 28 20:56Z and 21:32Z.)
   Run: node tools/check/run.mjs sprintflash */
const { fakedPage, fail, noErrors } = require("./lib.cjs");
(async () => {
  const { b, p, errs } = await fakedPage();
  const got = await p.evaluate(async () => {
    const S = await import("./js/stamina.js");
    const out = {};
    const bar = document.createElement("span");
    bar.className = "hpm-stam";
    document.body.append(bar);
    S.sprintReset();
    for (let k = 0; k < 400; k++) S.sprintStep(true, 0.05); // (empty: tired)
    S.sprintStep(false, 0.05);
    out.before = bar.getAnimations().length;
    S.sprintStep(true, 0.05);
    out.after = bar.getAnimations().length;
    S.sprintStep(true, 0.05);
    out.held = bar.getAnimations().length;
    S.sprintStep(false, 0.05);
    S.sprintStep(false, 0.05, 1, true); // (asked standing still: it flashes too)
    out.still = bar.getAnimations().length;
    return out;
  });
  await b.close();
  noErrors(errs);
  const bad = (m) => fail("sprintflash: " + m + " " + JSON.stringify(got));
  if (got.before !== 0 || got.after !== 1 || got.held !== 1)
    bad("one flash each tired try");
  if (got.still !== 2) bad("a try standing still flashes");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
