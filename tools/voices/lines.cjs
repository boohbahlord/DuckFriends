/* every line an NPC can say, as JSON on stdout, for tools/voices/build.py: Justin's (js/hangout/justin.js SAYS) and
   the merchants' (js/merchantlines.js ALL_LINES). They're read in a browser, as the game reads them.
   Run: node tools/voices/lines.cjs http://localhost:8124/   (the game's folder served there) */
const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch(),
    p = await b.newPage();
  await p.goto(process.argv[2] || "http://localhost:8124/");
  const got = await p.evaluate(async () => {
    const J = await import("./js/hangout/justin.js"),
      M = await import("./js/merchantlines.js");
    return { justin: J.SAYS, merchants: M.ALL_LINES };
  });
  process.stdout.write(JSON.stringify(got));
  await b.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
