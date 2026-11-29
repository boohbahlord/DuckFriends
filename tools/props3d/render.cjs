/* ---------- props drawn from 3D (the owner's, Nov 29: "this asset creation based on the math") ----------
   A turned car (car.html: built from carSVG's own numbers, seen by box3's camera) for each look in LOOKS, inked and
   cut into strips (ink.py), written to tools/pixel-src/props/. Its picture's box (plan numbers from its middle) is
   printed: stationmap.js TURNED keeps it. tools/pixel-world.cjs then makes them into the game's pixels.
     npm i --prefix /tmp/three three@0.160.0
     THREE=/tmp/three/node_modules/three node tools/props3d/render.cjs
   Needs Playwright's Chromium (its software WebGL) and Python's Pillow and numpy */
const http = require("http");
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { chromium } = require("playwright");

const HERE = __dirname,
  OUT = path.join(HERE, "..", "pixel-src", "props"),
  THREE = path.join(
    process.env.THREE || path.dirname(require.resolve("three/package.json")),
    "build",
  ),
  S = 2, // (pixels a plan unit: the game's pixel is 3⅓ of them)
  SW = 60; // (a strip's width, plan units: 36 world px, 18 of the game's pixels)
/* the looks: name, turn (degrees), colors (stationcars.js CAR_COLORS), its windows smashed in */
const LOOKS = [
  ["car30", 30, "565d77,353636", ""],
  ["car30smashed", 30, "565d77,353636", "both"],
];

/* the page and the one three.js file it loads, nothing else */
const FILES = {
  "/car.html": path.join(HERE, "car.html"),
  "/three/three.module.js": path.join(THREE, "three.module.js"),
};
const srv = http.createServer((req, res) => {
  const f = FILES[new URL(req.url, "http://x").pathname];
  if (!f) return res.writeHead(404).end();
  res.writeHead(200, {
    "content-type": f.endsWith(".html") ? "text/html" : "text/javascript",
  });
  fs.createReadStream(f).pipe(res);
});
srv.listen(0, "127.0.0.1", async () => {
  const port = srv.address().port,
    b = await chromium.launch({
      args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
    }),
    tmp = fs.mkdtempSync("/tmp/props3d-");
  fs.mkdirSync(OUT, { recursive: true });
  for (const [name, a, c, smash] of LOOKS) {
    let box = null;
    for (const pass of ["base", "glass"]) {
      const p = await b.newPage();
      await p.goto(
        `http://127.0.0.1:${port}/car.html?a=${a}&c=${c}&smash=${smash}&s=${S}&pass=${pass}`,
      );
      await p.waitForFunction(() => window.done, null, { timeout: 30000 });
      box = await p.evaluate(() => window.done);
      await p.locator("canvas").screenshot({
        path: path.join(tmp, pass + ".png"),
        omitBackground: true,
      });
      await p.close();
    }
    for (const f of fs.readdirSync(OUT))
      if (f.startsWith(name + "-")) fs.unlinkSync(path.join(OUT, f));
    const n = execFileSync("python3", [
      path.join(HERE, "ink.py"),
      path.join(tmp, "base.png"),
      path.join(tmp, "glass.png"),
      path.join(OUT, name),
      S,
      SW,
    ])
      .toString()
      .trim();
    console.log(name, JSON.stringify({ ...box, n }));
  }
  await b.close();
  srv.close();
});
