/* every line an NPC can say, as JSON on stdout, for tools/voices/build.py: Justin's (js/hangout/justin.js SAYS; the
   merchants went with Dead Ducks Arcade, Dec 2). They're read in a browser, as the game reads them.
   Run: node tools/voices/lines.cjs http://localhost:8124/   (the game's folder served there) */
const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch(),
    p = await b.newPage();
  await p.goto(process.argv[2] || "http://localhost:8124/");
  const got = await p.evaluate(async () => {
    const J = await import("./js/hangout/justin.js");
    return { justin: J.SAYS };
  });
  process.stdout.write(JSON.stringify(got));
  await b.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
