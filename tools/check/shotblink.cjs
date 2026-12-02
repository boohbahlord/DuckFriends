/* I want a duck I shoot to stay on the screen (the owner's, Dec 2 00:52Z: "They shouldn't become invisible or blink out
   whenever you shoot them"). Agree or Disagree, a computer shot with the handgun till it's down: its picture never shows
   the see-through stand-in (pixel.js) while its new wound or its knock-down is made into pixels.
   Run: node tools/check/run.mjs shotblink */
const { chromium } = require("playwright");
const { fail, noErrors, gameOn } = require("./lib.cjs");
(async () => {
  const b = await chromium.launch(),
    errs = [],
    p = await b.newPage({ viewport: { width: 1366, height: 768 } });
  p.on("pageerror", (e) => errs.push(String(e).slice(0, 200)));
  await gameOn(p, "aod", "night", ["handgun", ...Array(9).fill(null)], 1);
  await p.keyboard.press("Digit1");
  const bot = await p.evaluate(() => {
    const s = window._r.state,
      id = s.seat.find((i) => s.players[i].bot);
    window._blank = 0;
    const f = () => {
      const i = document.querySelector(
        `.gduck[data-pid="${id}"] .gduck-body img.px`,
      );
      if (i && i.getAttribute("src").startsWith("data:image/gif"))
        window._blank++;
      if (!window._r.state.players[id].dead) requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
    return id;
  });
  for (let k = 0; k < 10; k++) {
    const at = await p.evaluate((id) => {
      if (window._r.state.players[id].dead) return null;
      const r = document
        .querySelector(`.gduck[data-pid="${id}"] .gduck-body`)
        .getBoundingClientRect();
      return [r.x + r.width / 2, r.y + r.height / 2];
    }, bot);
    if (!at) break;
    await p.mouse.move(...at);
    await p.mouse.down();
    await p.waitForTimeout(60);
    await p.mouse.up();
    await p.waitForTimeout(700);
  }
  const [dead, blank] = await p.evaluate(
    (id) => [window._r.state.players[id].dead, window._blank],
    bot,
  );
  if (!dead) fail("ten shots didn't knock the computer down");
  if (blank) fail(`the shot duck showed nothing for ${blank} frames`);
  noErrors(errs);
  await b.close();
})().catch((e) => {
  fail(e);
  process.exit(1);
});
