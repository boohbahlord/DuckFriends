/* I want every gun's shots to come out of its muzzle (the owner's, Nov 29 06:49Z: "check for the barrels glowing at the
   tip of the gun and everything"): for every gun in the hand, at a phone's duck and a computer's, aimed right, down and
   left (the picture flipped), the muzzle game.js works out (its _end, gunart.js muzzleAt: the flash, the smoke, the
   barrel's glow, the laser sight and where a bullet shows) must sit within a pixel of the muzzle the browser draws */
const { fakedPage, fail, noErrors } = require("./lib.cjs");
(async () => {
  const { b, p, errs } = await fakedPage();
  const bad = await p.evaluate(async () => {
    const SP = await import("./js/specials.js"),
      { GUNS, muzzleAt } = await import("./js/gunart.js"),
      out = [];
    for (const w of [...Object.keys(GUNS), "handgun", "flamer"]) {
      if (!(GUNS[w] && GUNS[w].tip) && w !== "handgun" && w !== "flamer")
        continue;
      for (const ds of [28, 64])
        for (const rot of [0, 1.1, Math.PI - 0.3]) {
          const left = Math.cos(rot) < 0,
            reach = ds * 0.42,
            [hx, hy] = [300, 300],
            box = document.createElement("div");
          box.innerHTML = SP.heldBoxHTML(w, {}, ds, {
            art: SP.heldHTML(w, {}),
          });
          const h = box.firstChild;
          h.style.cssText += `;position:absolute;left:0;top:0;animation:none;transform:translate(${hx}px, ${hy}px) rotate(${rot}rad) translateX(${reach}px) scaleY(${left ? -1 : 1})`;
          document.body.append(h);
          const svg = h.querySelector("svg"),
            [, , W, H] = svg.getAttribute("viewBox").split(/\s+/).map(Number),
            [tx, ty] = (GUNS[w] && GUNS[w].tip) || [1, 0.5],
            pt = svg.createSVGPoint(),
            /* a gun in pixels: its muzzle read off the drawing itself, the top run of its far right column; a drawn one:
               where gunart.js says */
            px = [...svg.querySelectorAll("rect")].map((r) =>
              ["x", "y", "width"].map((k) => +r.getAttribute(k)),
            ),
            xr = Math.max(...px.map(([x, , wd]) => x + wd)),
            ys = px
              .filter(([x, , wd]) => x < xr && x + wd >= xr)
              .map(([, y]) => y)
              .sort((a, b) => a - b);
          let bot = ys[0];
          while (ys.includes(bot + 1)) bot++;
          [pt.x, pt.y] = svg.getAttribute("shape-rendering")
            ? [xr, (ys[0] + bot + 1) / 2]
            : [tx * W, ty * H];
          const m = pt.matrixTransform(svg.getScreenCTM()),
            [ex, ey] = muzzleAt(w, hx, hy, rot, reach, ds, left),
            off = Math.hypot(m.x - ex, m.y - ey);
          if (off > 1)
            out.push(
              `${w} at ${ds}px, ${rot.toFixed(1)} rad: ${off.toFixed(1)} px off`,
            );
          h.remove();
        }
    }
    return out;
  });
  for (const l of bad.slice(0, 8)) fail(l);
  noErrors(errs);
  await b.close();
})().catch((e) => {
  fail(e);
  process.exit(1);
});
