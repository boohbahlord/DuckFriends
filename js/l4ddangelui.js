/* ---------- Dead Ducks Arcade's Angel machine on every screen (the rules: l4ddangel.js) ----------
   The machine on the stage (Noah's drawing, powerart.js) with its static and its name; E by it opens its page of
   upgrades (l4dd.js, the merchant's page). l4dd.js calls these. */
import { sortY, seenFrom } from "./hangout/layout.js";
import { svgDataURL } from "./hangout/art.js";
import { angelMachineSVG } from "./powerart.js"; // (Noah's drawing)
import { pixelOn, rasterReady } from "./pixel.js";
import { hashText } from "./pxdom.js";
import { ANGEL } from "./l4ddangel.js";
import { powerOn } from "./l4ddpower.js";
import { dp } from "./l4ddrules.js";

/** @type {any} */
let mc = null; // { el, img, fizz, tr, k, thru }

/* its static (the owner's, Nov 17 17:41Z): "a transparent fuzzy grey and white static on the machine at all times". A
   small square of grey and white specks, made once, tiled over the machine and cut to its shape (css: mask), jumping
   about so it fizzes */
let staticURL = "";
function staticTile() {
  if (staticURL) return staticURL;
  const n = 96,
    c = document.createElement("canvas");
  c.width = c.height = n;
  const g = c.getContext("2d"),
    im = g.createImageData(n, n);
  for (let i = 0; i < n * n; i++) {
    const v = 120 + Math.floor(Math.random() * 136), // (grey to white)
      a = Math.random() < 0.55 ? Math.floor(Math.random() * 200) : 0; // (specks, gaps between them)
    im.data.set([v, v, v, a], i * 4);
  }
  g.putImageData(im, 0, 0);
  return (staticURL = c.toDataURL());
}

export function angelMount(ctx, layer) {
  mc = { el: document.createElement("div"), tr: "", k: 0 };
  mc.el.className = "l4-am";
  /* its name on the front of its base, in my book site's lettering (the owner's, Nov 17 17:41Z: "the angel machine now
     says angel machine in the font and lettering of the nous within kenoma site"): the site's terminal letters (VT323,
     css/app.css "NWK VT") in its burnt amber, glowing */
  mc.el.innerHTML =
    '<img alt="" draggable="false"><span class="l4-am-static" aria-hidden="true"></span><span class="l4-am-label">Angel Machine</span>';
  mc.img = mc.el.querySelector("img");
  mc.fizz = mc.el.querySelector(".l4-am-static");
  mc.fizz.style.backgroundImage = `url(${staticTile()})`;
  mc.img.src = amSrc();
  const m = `url("${mc.img.src}")`;
  mc.fizz.style.maskImage = mc.fizz.style.webkitMaskImage = m; // (the static only on the machine itself)
  layer.append(mc.el);
}
export function angelUnmount() {
  mc?.el.remove();
  mc = null;
}
/* its picture, drawn once: its drawing's ids are new each time it's drawn, so drawn anew at each start it was a new
   picture to make into pixels, made mid-game (the owner's, Nov 20 20:46Z: "pop-ins") */
let AM_SRC = "";
const amSrc = () => AM_SRC || (AM_SRC = svgDataURL(angelMachineSVG()));
/* made into pixels at the size it shows, while the game loads (pixel.js holds the loading screen for it, as it makes
   any <img>'s: "i" and its text's hash, at 130 × 150 times the board's scale, css .l4-am img) */
let warmAt = 0;
function warmMachine(sc) {
  if (warmAt === sc || !pixelOn()) return;
  warmAt = sc;
  const src = amSrc();
  rasterReady("i" + hashText(src), src, 130 * sc, 150 * sc);
}
/* every frame: the machine */
export function angelDraw(ctx) {
  if (!mc) return;
  warmMachine(ctx.world.sc);
  const Wd = ctx.world,
    sc = Wd.sc,
    p = Wd.toScreen(ANGEL.X, ANGEL.Y, ANGEL.Z),
    hide =
      !seenFrom(ANGEL.X, ANGEL.Y, Wd.inside) || // (only from inside its building: from outside, its roof stays)
      !Wd.onView(p.left - 80 * sc, p.top - 170 * sc, 160 * sc, 190 * sc);
  if (mc.el.hidden !== hide) mc.el.hidden = hide;
  if (hide) return;
  /* Downpour: see-through, as the walls are, while it hides my duck behind it (the owner's, Nov 17 12:29Z: "when it
     covers your duck"; 17:41Z: never for anyone else) */
  const key = Math.round(sortY(ANGEL.X, ANGEL.Y, ANGEL.Z)) + 10,
    thru =
      dp() &&
      Wd.hides(
        p.left - 60 * sc,
        p.top - 140 * sc,
        p.left + 60 * sc,
        p.top,
        key,
      );
  if (mc.thru !== thru) {
    mc.thru = thru;
    mc.el.classList.toggle("thru", thru);
  }
  const tr = Wd.boxTr(p.left, p.top);
  if (mc.tr !== tr) {
    mc.tr = tr;
    mc.el.style.transform = tr;
    mc.el.style.zIndex = key;
  }
  if (mc.k !== sc) {
    mc.k = sc;
    mc.el.style.setProperty("--k", sc.toFixed(3));
  }
}
/* E by the machine */
export function angelTarget(pos, s, near) {
  const d = Math.hypot(ANGEL.E[0] - pos.x, ANGEL.E[1] - pos.y);
  return d < near && pos.inside !== false ? { kind: "angel", d } : null;
}
/* the button's words by it */
export const angelLabel = (s, open) =>
  open ? "Close" : powerOn(s) ? "Upgrades" : "Angel machine · needs power";
