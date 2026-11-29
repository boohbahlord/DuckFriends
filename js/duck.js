/* ---------- the rubber duck avatar ----------
   One SVG, drawn from a look: a body color with a pattern over it, or a metal (which replaces the color and the pattern),
   or a square picture the player uploaded. The duck has a full round head on a boat-shaped body with its tail up. It is
   lit from the top left: a soft gradient, a darker belly, the head's shadow on the body, and bright highlights, so it reads
   as a little 3D toy. Metals use banded reflections (a bright sky, a dark horizon, a lighter floor) and a shine that
   sweeps across them now and then. A hat (hats.js) adds headroom above the duck's box. A style (styles.js) dresses the
   same body as a mallard, a call duck, a raptor, an eagle or a pelican, or builds it of blocks or flat shapes. */
import { rbGrad, rbShade, rbFlat } from "./rainbowskin.js";
import { hatLayers, HAT_TOP } from "./hats.js";
import { applyPalette } from "./pixelpalette.js";
import { datboiSVG, onHead } from "./datboi.js";
import { faceLayer, hidesBeak } from "./faces.js";
import { beakSVG } from "./beaks.js";
import { eyesSVG } from "./eyes.js";
import {
  styleById,
  styleColor,
  styleName,
  styleLayers,
  blocksBody,
  blocksCloth,
  geoBody,
  geoWing,
  GEO_BODY,
  jackSVG,
} from "./styles.js";
import { outfitLayers } from "./outfits.js";

export const DUCK_PATTERNS = [
  ["none", "Plain"],
  ["dots", "Polka dots"],
  ["stripes", "Stripes"],
  ["stars", "Stars"],
  ["hearts", "Hearts"],
  ["checks", "Checks"],
  ["waves", "Waves"],
];
/* the metals, coolest first (the owner's order) */
export const DUCK_METALS = [
  ["none", "No metal"],
  ["rose", "Rose gold"],
  ["gold", "Gold"],
  ["chrome", "Chrome"],
  ["silver", "Silver"],
  ["bronze", "Bronze"],
];
/* the human skins (the owner's, Nov 21 15:28Z: under the colors, a drop-down arrow opens a scrolling list of human skin
   colors, drawn flat without the shine), fair to deep. Swatches with their hex on hover, no names: the owner names
   things himself. On a duck's body a skin picked from this list draws flat (matte, below); on clothes it is just its color */
export const SKIN_TONES = [
  "#f7dccb",
  "#f3d2bc",
  "#efc4a4",
  "#e8b892",
  "#e2a983",
  "#d69c74",
  "#c68f64",
  "#b97d52",
  "#a86c43",
  "#93593a",
  "#7c4a30",
  "#653b26",
  "#4e2d1e",
  "#3b2219",
];
/* the rainbow skin (rainbowskin.js): picked where the metals are (metal "rainbow"), locked until its jumps (unlocks.js);
   never a hat's metal */
export const RAINBOW_SKIN = ["rainbow", "Rainbow"];
/* each metal: sky (top reflection), light, mid, horizon (the dark band), floor (the lower reflection), edge */
export const METAL = {
  gold: ["#fffdf0", "#ffe47a", "#e8a91c", "#5e3a00", "#ffd24a", "#4a2c00"],
  silver: ["#fdfcf9", "#ebe8e2", "#bdb9b1", "#77736c", "#dcd8d0", "#3e3b37"], // polished silver: softer and warmer than chrome, a satin horizon, not a black one
  bronze: ["#fff0dc", "#f6b97c", "#b8672a", "#3f1d06", "#eb9d55", "#331604"],
  rose: ["#fff6f4", "#ffd3cb", "#d98b80", "#5a2a24", "#f7b8ae", "#40201b"],
  chrome: ["#ffffff", "#f3f8ff", "#8fa2ba", "#0c121a", "#d3deec", "#070b10"],
};
export const DUCK_DEFAULT = {
  color: "#ffd23f",
  pattern: "none",
  patternColor: "#ffffff",
  metal: "none",
  image: null,
  hat: null,
  face: null,
  eyes: "default",
  beak: "default",
  beakColor: "#ff9a1f",
  beakColor2: "#c45f00",
  build: 0,
  size: 0,
  special: null,
  keys: null,
  spc: null,
  style: "rubber",
  outfit: null,
}; // keys: the specials on 1 … 9, 0; spc: their colors
/* the body: build -1 (skinny) … 1 (fat), size -1 … 1 (a little smaller or bigger, ±10%) */
export const BUILDS = [
  [-1, "Skinny"],
  [-0.5, "Slim"],
  [0, "Normal"],
  [0.5, "Fat"],
  [1, "Chubby"],
]; // Chubby is the fattest
export const SIZES = [
  [-1, "Small"],
  [-0.5, "A bit small"],
  [0, "Normal"],
  [0.5, "A bit big"],
  [1, "Big"],
];
const clamp1 = (v) => Math.max(-1, Math.min(1, +v || 0));
/* how much room a duck takes on the board, width and depth (1 = a normal duck). The owner: every duck's hitbox is the
   default duck's, whatever its outfit, hat, size, build or style, in every mode (the rules' hits never looked at them) */
export function duckRoom() {
  return { x: 1, y: 1 };
}
/* a duck's own size, the Size row in Customize (the owner's, Nov 19 15:52Z): its look's scale, in percent, "only be
   50% size at the smallest and 500% size at the biggest". As a share: 0.5 … 5 */
/* a player's Size, in percent: Mad God Justin's height at most (the owner's, Nov 19 16:50Z: "change max size for players
   to the size of mad god justin"; his drawing is 152/120 of a duck's height, as sandboxrules.js' NPC Size) */
export const DUCK_SCALE = { MIN: 50, MAX: 152 };
export const scaleOf = (look) =>
  Math.min(
    DUCK_SCALE.MAX,
    Math.max(DUCK_SCALE.MIN, +(look && look.scale) || 100),
  ) / 100;
/* … and its hitbox: "the hitbox stays the same for smaller ones but becomes bigger for bigger ducks" */
const hitScaleOf = (look) => Math.max(1, scaleOf(look));
/* how much bigger a cut-out picture is drawn and hit than a duck's square (picrop.js growOf): 1 to 2.5 */
export const picGrow = (L) =>
  L && L.cut && +L.z > 1 ? Math.min(2.5, +L.z) : 1;
/* … its box in the duck's 120 units, grown round it (its bottom kept at 102, its middle at 60): { x, y, w, h, z } (x 0 or less, as far left as it reaches; y up
   to its top; w and h at least 120), or null when it isn't grown */
export function picFrame(L) {
  const z = picGrow(L);
  if (z <= 1) return null;
  const x = Math.min(0, Math.floor(60 - 46 * z)),
    y = Math.min(0, Math.floor(102 - 92 * z));
  return { x, y, w: 120 - 2 * x, h: 120 - y, z };
}
/* player id's, in room state s (the rules' hits: rules.js, l4ddrules.js, sbarms.js) */
export const duckBig = (s, id) =>
  hitScaleOf(((s && s.players && s.players[id]) || {}).duck);

let uid = 0;
export const mix = (hex, to, t) => {
  // blend a color toward white (to = 255) or black (to = 0)
  const n = parseInt(String(hex).slice(1), 16) || 0,
    c = [n >> 16, (n >> 8) & 255, n & 255].map((v) =>
      Math.round(v + (to - v) * t),
    );
  return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
};
/* a metal's banded reflection (a bright sky, a hard dark horizon, a lighter floor), as a gradient; at: where it runs
   (the body's box by default; a crown gives its own, in its own units) */
export const metalBands = (gid, M, at = 'x1=".15" y1="0" x2=".42" y2="1"') =>
  `<linearGradient id="${gid}" ${at}><stop offset="0" stop-color="${M[0]}"/><stop offset=".2" stop-color="${M[0]}"/><stop offset=".34" stop-color="${M[1]}"/><stop offset=".46" stop-color="${M[2]}"/><stop offset=".5" stop-color="${M[3]}"/><stop offset=".57" stop-color="${M[3]}"/><stop offset=".61" stop-color="${M[2]}"/><stop offset=".72" stop-color="${M[4]}"/><stop offset=".84" stop-color="${M[1]}"/><stop offset="1" stop-color="${M[5]}"/></linearGradient>`;
/* what a metal mirrors over its bands: the shine that sweeps across (id + 's'), the room's streaks (id + 'env') and soft
   spots of light (id + 'spec') */
export const metalGlints = (
  id,
) => `<linearGradient id="${id}s" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<linearGradient id="${id}env" x1="0" y1="0" x2="1" y2="0"><stop offset=".08" stop-color="#fff" stop-opacity="0"/><stop offset=".14" stop-color="#fff" stop-opacity=".55"/><stop offset=".2" stop-color="#fff" stop-opacity="0"/><stop offset=".58" stop-color="#000" stop-opacity="0"/><stop offset=".66" stop-color="#000" stop-opacity=".28"/><stop offset=".74" stop-color="#000" stop-opacity="0"/><stop offset=".86" stop-color="#fff" stop-opacity="0"/><stop offset=".9" stop-color="#fff" stop-opacity=".4"/><stop offset=".95" stop-color="#fff" stop-opacity="0"/></linearGradient>
<radialGradient id="${id}spec" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff" stop-opacity="1"/><stop offset=".35" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`;
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );

/* the shapes (120 × 120, facing right, standing on y ≈ 106) */
const BODY =
  "M30 62C24 60 18 56 12 49C11 60 13 72 18 81C23 98 40 106 60 106C82 106 98 98 100 82C101 72 96 64 88 60L60 60C48 60 38 62 30 62Z";
const HEAD = { cx: 76, cy: 40, r: 23 };
const WING = "M40 77C50 70 68 71 76 79C69 90 52 93 41 87C38 84 38 80 40 77Z";
/* the wing lifted (the owner's, Nov 28 21:24Z: the duck's own wing, its shape and colors, only lifted; drawn in the
   duck's own units, so it scales with every duck, a Giant's or anyone's): turned round the shoulder, where it meets
   the body at its front, then moved. "up": raised over the back; "swipe": swung down past the front */
const SHOULDER = [72, 79];
const POSES = { up: [62, -15, -3.75], swipe: [196, 18.75, 3.75] }; // (degrees, then x and y in duck units)
const turned = (pose) => {
  const [deg, mx, my] = POSES[pose],
    [cx, cy] = SHOULDER;
  return `translate(${mx} ${my}) rotate(${deg} ${cx} ${cy})`;
};
const posedWing = (pose) => {
  const [deg, mx, my] = POSES[pose],
    a = (deg * Math.PI) / 180,
    [cx, cy] = SHOULDER;
  return WING.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => {
    const X = x - cx,
      Y = y - cy;
    return `${(cx + X * Math.cos(a) - Y * Math.sin(a) + mx).toFixed(2)} ${(cy + X * Math.sin(a) + Y * Math.cos(a) + my).toFixed(2)}`;
  });
};

/* patterns: big, bold tiles with a thin dark edge so they read on any color */
function patternDef(id, kind, col) {
  const e = 'stroke="#00000033" stroke-width=".8"';
  const P = {
    dots: `<circle cx="9" cy="9" r="4.2" fill="${col}" ${e}/>`,
    stripes: `<rect y="0" width="18" height="6.5" fill="${col}" ${e}/>`,
    stars: `<path d="M9 1.8l2.1 4.5 4.9.6-3.6 3.4 1 4.9L9 12.8l-4.4 2.4 1-4.9L2 6.9l4.9-.6z" fill="${col}" ${e}/>`,
    hearts: `<path d="M9 15.4C3.4 11.6 1.8 8.6 2.8 6c1-2.6 4.6-3 6.2-.4 1.6-2.6 5.2-2.2 6.2.4 1 2.6-.6 5.6-6.2 9.4z" fill="${col}" ${e}/>`,
    checks: `<rect width="9" height="9" fill="${col}"/><rect x="9" y="9" width="9" height="9" fill="${col}"/>`,
    waves: `<path d="M0 11c4.5-6 9 6 18 0" stroke="${col}" stroke-width="3.4" fill="none" stroke-linecap="round"/>`,
  }[kind];
  return P
    ? `<pattern id="${id}p" width="18" height="18" patternUnits="userSpaceOnUse"${kind === "stripes" ? ' patternTransform="rotate(-28)"' : ""}>${P}</pattern>`
    : "";
}

/* the duck, facing right; o.shadow draws its ground shadow; o.dead draws X eyes; look.hat puts a hat on it */
/* a look from another player is drawn straight into the page: keep only plain words, colors and numbers (no quotes or
   brackets), and the picture (escaped where it is used) */
const PLAIN = /^[#\w .,()%-]{0,60}$/;
function plainLook(o) {
  const out = {};
  for (const [k, v] of Object.entries(o)) {
    if (typeof v === "string") {
      if (k === "image" || PLAIN.test(v) || /^m:[a-z]+$/.test(v)) out[k] = v; // (a metal color place: "m:gold")
    } else if (typeof v === "number") {
      if (isFinite(v)) out[k] = v;
    } else if (typeof v === "boolean" || v === null) out[k] = v;
    else if (
      typeof v === "object" &&
      (k === "hat" || k === "face" || k === "outfit")
    )
      out[k] = plainLook(v);
  }
  return out;
}
/* a jersey's name and number (outfits.js' class jm) would only be a smudge on a small duck: left out under 48 px */
const marks = (OF, size) => {
  if (OF && size < 48)
    OF.cloth = OF.cloth.replace(/<g class="jm">.*?<\/g>/s, "");
  return OF;
};
/* skin: marks painted on a rubber duck, { body, head, out } (svg in the 120 box): the body's under its clothes and the
   wing, the head's over the head and under the beak and the eyes, both inside the duck's outline; out is over it all
   and may stick out of it (an arrow). gone: what a rubber duck has lost, { head, beak, holes: [[x, y, r]] } (a chunk
   torn out is a hole through it), and (the owner's, Nov 16) eyes (blown out), hat and face (knocked off: 0, or 0.5
   coming back on, half see-through), rips: [[x, y, r]] (its clothes torn where it was hit, the body seen through). Quacky Zombies' scars and wounds: l4ddart.js */
/* one layer alone, in the frame every layer shares (room for a hat above): the part sheets, duckparts.js */
const layerSVG = (s, defs = "") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 ${-HAT_TOP} 120 ${120 + HAT_TOP}" width="120" height="${120 + HAT_TOP}">${defs}${s}</svg>`;
export function duckSVG(look = DUCK_DEFAULT, o = {}) {
  const was = rbFlat((look && look.rbFlat) || null); // (the part sheets' plain rainbow: rainbowskin.js)
  try {
    const s = drawDuck(look, o),
      top = s.slice(0, s.indexOf(">"));
    /* a shell (Customize's tiles with the pixel look on): only its first tag, which says all the sheets need (data-dk),
       so a page of tiles has no hidden shapes to read and style. Its shapes are drawn only when it must be read or shown
       as a drawing after all (duckWhole). Never a moving rainbow (pxdom.js shows its steps from the drawing) */
    if (
      !o.shell ||
      !top.includes(" data-dk=") ||
      /gradientTransform="[^"]*translate\(/.test(s)
    )
      return s;
    const key = String(++shellN);
    SHELLS.set(key, [look, { ...o, shell: false }]);
    if (SHELLS.size > SHELL_MOST) SHELLS.delete(SHELLS.keys().next().value); // (the oldest: a page's tiles are far fewer)
    return top + ` data-shell="${key}"></svg>`;
  } finally {
    rbFlat(was);
  }
}
/* a shell's shapes (duckSVG's shell), drawn again from what it was drawn with, kept here by its key (never from the
   page's own attributes: text read back from the page never goes into markup); it's no longer one the sheets make
   (pxdom.js) */
const SHELLS = new Map(),
  SHELL_MOST = 4000;
let shellN = 0;
export function duckWhole(svg) {
  if (!svg.hasAttribute("data-shell")) return;
  const kept = SHELLS.get(svg.getAttribute("data-shell"));
  if (!kept) return; // (long gone: it stays a shell, its sheets still show it)
  const s = duckSVG(...kept);
  svg.removeAttribute("data-shell");
  svg.removeAttribute("data-dk");
  svg.innerHTML = s.slice(s.indexOf(">") + 1, s.lastIndexOf("</svg>"));
}
function drawDuck(
  look = DUCK_DEFAULT,
  {
    size = 64,
    shadow = true,
    title = "",
    dead = false,
    extra = "",
    skin = null,
    gone = null,
    layer = null, // (one layer alone: duckparts.js)
    wing: lift = null, // (its wing lifted: "up" or "swipe", POSES)
    grow = false, // (a cut-out picture as big a target as a duck: on the board and the maps, game.js)
  } = {},
) {
  const L = { ...DUCK_DEFAULT, ...plainLook(look || {}) },
    id = "dk" + ++uid,
    /* its skin, each part a list of marks (the part sheets make each mark on its own: duckparts.js) */
    SK = skin && {
      body: [].concat(skin.body || []).filter(Boolean),
      head: [].concat(skin.head || []).filter(Boolean),
      out: [].concat(skin.out || []).filter(Boolean),
    };
  /* a hat or a face item knocked off (gone), or coming back on (half see-through): on every kind of duck, Dat Boi and
     the flat ones too (the owner saw a hat fly off and stay on at once) */
  const worn = (svg, g) =>
    !gone || g === undefined ? svg : g ? `<g opacity="${g}">${svg}</g>` : "";
  if (L.style === "jack") {
    // Jack (or Jill) in a Box: not a duck; only the eyes and the colors draw on him, the rest stays stored
    /* its layers (the part sheets: duckparts.js): its shadow, and him, his eyes on him */
    const J = {
      shadow: shadow
        ? `<ellipse cx="64" cy="109" rx="38" ry="6.4" fill="#000" opacity=".22"/>`
        : "",
      fill: jackSVG(L, styleById("jack"), id, eyesSVG(L, dead), dead),
    };
    if (layer) return J[layer] ? layerSVG(J[layer]) : "";
    return `<svg class="duck jack" viewBox="0 0 120 120" width="${size}" height="${size}" role="img" aria-label="${esc(title || styleName(L))}"${partsOK(L, { extra, gone }) ? ` data-dk="${esc(JSON.stringify({ L, dead, shadow }))}"` : ""}>
${J.shadow}${J.fill}${extra}</svg>`;
  }
  if (L.style === "datboi") {
    // here come dat boi: the frog on his unicycle; hats and face items move onto his head (datboi.js), no beak, no outfit
    const hat = hatLayers(L.hat, L, dead),
      face = faceLayer(L.face, { ...L, beak: "frog" }, dead),
      top = hat.front || face ? HAT_TOP : 0,
      k = 1 + 0.1 * clamp1(L.size);
    /* its layers (the part sheets: duckparts.js) */
    const DB = {
      shadow: shadow
        ? `<ellipse cx="55" cy="106.4" rx="26" ry="4.8" fill="#000" opacity=".22"/>`
        : "",
      hatBack: onHead(worn(hat.back, gone && gone.hat)),
      fill: `<g class="dbr">${datboiSVG(L, id, dead)}</g>`,
      face: onHead(worn(face, gone && gone.face)),
      hatFront: onHead(worn(hat.front, gone && gone.hat)),
    };
    if (layer) return DB[layer] ? layerSVG(DB[layer]) : "";
    return `<svg class="duck datboi${L.rank === "rainbow" ? " rainbow" : ""}${top ? " hatted" : ""}" viewBox="0 ${-top} 120 ${120 + top}" width="${size}" height="${((size * (120 + top)) / 120).toFixed(1)}" role="img" aria-label="${esc(title || styleName(L))}"${partsOK(L, { extra, gone }) ? ` data-dk="${esc(JSON.stringify({ L, dead, shadow, gone }))}"` : ""}>
${k !== 1 ? `<g transform="translate(56 106) scale(${k.toFixed(3)}) translate(-56 -106)">` : ""}
${DB.shadow}${DB.hatBack}${DB.fill}${DB.face}${DB.hatFront}${k !== 1 ? "</g>" : ""}${extra}</svg>`;
  }
  if (L.image && L.cut) {
    /* a cut-out picture (cropped in Customize, or erased before it was uploaded: the owner's, Nov 20, "cropped images
       can also be used for players' custom avatars"): only what's left of it, standing on the same little shadow, no
       card round it; its pixels square (it is made as pixels). It's hit as a duck, its room times its Size (the owner's, Nov 21 19:07Z: "only the duck does. Same with the images players upload"). On the
       board and the maps (grow) a thin or sparse one is drawn bigger, standing where it stood, by picGrow, so it's as big a target
       as a duck: its box grows round it (picFrame); everywhere else (menus, chips) it keeps the duck's square */
    const F = grow ? picFrame(L) : null,
      z = F ? F.z : 1,
      vb = F ? `${F.x} ${F.y} ${F.w} ${F.h}` : "0 0 120 120";
    return `<svg class="duck cutout" viewBox="${vb}" width="${F ? +((size * F.w) / 120).toFixed(1) : size}" height="${F ? +((size * F.h) / 120).toFixed(1) : size}" role="img" aria-label="${esc(title || "Avatar")}">
${shadow ? `<ellipse cx="60" cy="110" rx="30" ry="6" fill="#000" opacity=".22"/>` : ""}
<image href="${esc(L.image)}" x="${+(60 - 46 * z).toFixed(1)}" y="${+(102 - 92 * z).toFixed(1)}" width="${+(92 * z).toFixed(1)}" height="${+(92 * z).toFixed(1)}" preserveAspectRatio="xMidYMax meet" style="image-rendering:pixelated"/>
${dead ? '<path d="M30 30L90 90M90 30L30 90" stroke="#e01b1b" stroke-width="10" stroke-linecap="round" opacity=".9"/>' : ""}${extra}</svg>`;
  }
  if (L.image) {
    // an uploaded square picture, standing like a card, with the same little shadow
    return `<svg class="duck" viewBox="0 0 120 120" width="${size}" height="${size}" role="img" aria-label="${esc(title || "Avatar")}">
${shadow ? `<ellipse cx="60" cy="110" rx="40" ry="7" fill="#000" opacity=".22"/>` : ""}
<defs><clipPath id="${id}c"><rect x="14" y="10" width="92" height="92" rx="16"/></clipPath>
<linearGradient id="${id}gl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
<image href="${esc(L.image)}" x="14" y="10" width="92" height="92" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id}c)"/>
<rect x="14" y="10" width="92" height="92" rx="16" fill="url(#${id}gl)"/>
<rect x="14" y="10" width="92" height="92" rx="16" fill="none" stroke="#00000055" stroke-width="2.4"/>
${dead ? '<path d="M24 20L96 92M96 20L24 92" stroke="#e01b1b" stroke-width="10" stroke-linecap="round" opacity=".9"/>' : ""}${extra}</svg>`;
  }
  /* the beak, unless it's been shot off, or a helmet or a mask over the whole face hides it (on fully: knocked off or
     coming back on, the beak shows) */
  const beak =
    (gone && gone.beak) ||
    (hidesBeak(L.face) && !(gone && gone.face !== undefined))
      ? ""
      : beakSVG(L);
  const st = styleById(L.style),
    hat = hatLayers(L.hat, L, dead),
    face = faceLayer(L.face, L, dead),
    top = hat.front || face ? HAT_TOP : 0;
  const fat = clamp1(L.build),
    k = 1 + 0.1 * clamp1(L.size),
    eyes = eyesSVG(L, dead),
    zap = L.eyes === "lightning" && !dead; // (I want the lightning eyes drawn over any face apparel, his glasses too)
  const bt = fat
    ? ` transform="translate(60 106) scale(${(1 + 0.16 * fat).toFixed(3)} ${(1 + 0.08 * fat).toFixed(3)}) translate(-60 -106)"`
    : "";
  if (st.flat) {
    // Blocks and 2D shapes: no rubber, no shading, no pattern or metal; an outfit lies flat on the body
    const OF = marks(
        outfitLayers(L.outfit, { base: L.color, edge: mix(L.color, 0, 0.45) }),
        size,
      ),
      blocks = st.id === "blocks";
    /* on Blocks the clothes take the blocks' own outline (the head's blocks stay out of it, so no mask), with the same
       thin seams; on 2D shapes, the half disc's, under the head */
    const cloth =
      OF && OF.cloth
        ? `<defs><clipPath id="${id}fc"><path d="${blocks ? blocksCloth() : GEO_BODY}"/></clipPath><mask id="${id}nh"><rect width="120" height="120" fill="#fff"/><circle cx="${HEAD.cx}" cy="${HEAD.cy}" r="${HEAD.r}" fill="#000"/></mask></defs>
<g${blocks ? "" : ` mask="url(#${id}nh)"`}><g${bt}><g clip-path="url(#${id}fc)">${OF.cloth}${blocks ? `<path d="${Array.from({ length: 20 }, (_, i) => `M0 ${i * 6}H120M${i * 6} 0V120`).join("")}" stroke="#00000038" stroke-width=".3"/>` : ""}</g></g></g>`
        : "";
    /* its layers, back to front, named as a rubber duck's (the part sheets: duckparts.js) */
    const F = {
      shadow: shadow
        ? `<ellipse cx="58" cy="109" rx="${(44 * (1 + 0.16 * fat)).toFixed(1)}" ry="7" fill="#000" opacity=".22"/>`
        : "",
      hatBack: worn(hat.back, gone && gone.hat),
      ofBack: OF ? OF.back : "",
      fill: `<g${bt}>${blocks ? blocksBody(L.color) : geoBody(L.color)}</g>`,
      cloth,
      wingBare:
        OF && OF.bare
          ? `<g${bt}>${blocks ? blocksBody(L.color, "w") : geoWing(L.color)}</g>`
          : "",
      sleeve: OF && OF.sleeve ? `<g${bt}>${OF.sleeve}</g>` : "",
      ofOver: OF && OF.over ? `<g${bt}>${OF.over}</g>` : "",
      beak,
      eyes: zap || (gone && gone.eyes) ? "" : eyes,
      face: worn(face, gone && gone.face),
      eyesZap: zap && !(gone && gone.eyes) ? eyes : "",
      hatFront: worn(hat.front, gone && gone.hat),
    };
    if (layer) return F[layer] ? layerSVG(F[layer]) : "";
    return `<svg class="duck flat${top ? " hatted" : ""}" viewBox="0 ${-top} 120 ${120 + top}" width="${size}" height="${((size * (120 + top)) / 120).toFixed(1)}" role="img" aria-label="${esc(title || "Duck")}"${partsOK(L, { extra, gone }) ? ` data-dk="${esc(JSON.stringify({ L, dead, shadow, gone }))}"` : ""}>${metalDefs(L) && `<defs>${metalDefs(L)}</defs>`}
${k !== 1 ? `<g transform="translate(60 108) scale(${k.toFixed(3)}) translate(-60 -108)">` : ""}
${F.shadow}
${F.hatBack}${F.ofBack}${F.fill}${F.cloth}
${F.wingBare}
${F.sleeve}${F.ofOver}
${F.beak}${F.eyes}${F.face}${F.eyesZap}${F.hatFront}${k !== 1 ? "</g>" : ""}${extra}</svg>`;
  }
  const noHead = !!(gone && gone.head),
    holes =
      gone && gone.holes && gone.holes.length
        ? gone.holes
            .map(
              ([x, y, r]) =>
                `<circle cx="${x}" cy="${y}" r="${r}" fill="#000"/>`,
            )
            .join("")
        : "";
  /* its clothes torn where it was hit: a hole in them (the body under it shows), a dark frayed edge round it on the
     cloth only */
  const rips =
      gone && gone.rips && gone.rips.length
        ? gone.rips
            .map(
              ([x, y, r]) =>
                `<circle cx="${x}" cy="${y}" r="${r}" fill="#000"/>`,
            )
            .join("")
        : "",
    ripped = (svg) => (rips && svg ? `<g mask="url(#${id}r)">${svg}</g>` : svg), // (only clothes: OF)
    frays = rips
      ? gone.rips
          .map(
            ([x, y, r]) =>
              `<circle cx="${x}" cy="${y}" r="${r + 0.6}" fill="none" stroke="#1c1c28" stroke-opacity=".7" stroke-width="2.6" stroke-dasharray="2.2 1.4"/>`,
          )
          .join("")
      : "";
  const own = !st.fixed,
    M = own && L.metal !== "none" && METAL[L.metal],
    RB = own && L.metal === "rainbow", // (the rainbow skin: rainbowskin.js. Not a metal: no reflections, its own shading)
    /* a human skin: the color drawn flat, no shine and no brightness (the owner's, Nov 21 15:28Z: "draws the colors
       onto it without all of the shiny effects and brightness") */
    MT = own && !M && !RB && !!L.matte;
  /* the body's and the head's colors (most styles: one color; a mallard or an eagle: a head of its own) */
  const bodyC = st.fixed ? L.tint || st.body : styleColor(L, st, "color"),
    headC = st.fixed
      ? st.id === "call" && L.tint
        ? L.tint
        : st.head
      : st.head2
        ? styleColor(L, st, "color2")
        : bodyC; // (Vote colors, looks.js: L.tint recolors the mallard's body and all of the call duck)
  const tone = (c) =>
    RB
      ? {
          base: `url(#${id}rb)`,
          light: `url(#${id}rl)`,
          lit: `url(#${id}rl)`,
          dark: `url(#${id}rd)`,
          edge: `url(#${id}re)`,
        }
      : M
        ? { base: M[2], light: M[1], lit: M[1], dark: M[5], edge: M[5] }
        : {
            base: c,
            light: mix(c, 255, MT ? 0.1 : 0.5),
            lit: mix(c, 255, MT ? 0.08 : 0.22), // (a lifted wing's lit edge)
            dark: mix(c, 0, MT ? 0.14 : 0.32),
            edge: mix(c, 0, 0.45),
          };
  const TB = tone(bodyC),
    TH = tone(headC),
    dark = TB.dark,
    edge = TB.edge;
  const pat =
    own && !M && !RB && L.pattern !== "none"
      ? patternDef(id, L.pattern, L.patternColor || "#ffffff")
      : "";
  /* fills: a soft ball of light for colors; banded reflections for metals */
  /* a metal mirrors the room: a bright sky, a hard dark horizon, a lighter floor, and dark edges */
  const fill = (gid, cx, cy, T) =>
    RB
      ? rbGrad(gid) + rbShade(gid + "s", cx, cy)
      : M
        ? metalBands(gid, M)
        : `<radialGradient id="${gid}" cx="${cx}" cy="${cy}" r=".8"><stop offset="0" stop-color="${T.light}"/><stop offset=".5" stop-color="${T.base}"/><stop offset="1" stop-color="${T.dark}"/></radialGradient>`;
  /* the body: wider and a little taller when fat (it grows from the ground up), narrower when skinny; the whole duck a
     little bigger or smaller */
  const SL = styleLayers(L, st, id, BODY, bt),
    OF = marks(outfitLayers(L.outfit, TB), size);
  const bare =
    SL.wing ||
    `<path d="${WING}" fill="${M ? M[2] : dark}" opacity="${M ? ".5" : MT ? ".5" : ".32"}"${bt}/>${
      MT
        ? ""
        : `
  <path d="M42 77C51 71 67 72 74 79" stroke="#fff" stroke-width="1.6" fill="none" opacity=".45"${bt}/>`
    }`;
  /* an outfit: its sleeve takes the wing's place (a tank top's trim goes over the bare wing); a bare arm I paint solid in
     the body's own color first, so the see-through shade doesn't turn grey over the shirt */
  const solid = SL.wing ? "" : `<path d="${WING}" fill="url(#${id}b)"${bt}/>`;
  const wing =
    OF && OF.sleeve !== null
      ? (OF.bare ? solid + bare : "") + ripped(`<g${bt}>${OF.sleeve}</g>`)
      : bare;
  /* cloth gets no white shine spots: the body's highlights stay only where it is bare (no cloth, or jeans alone), and a
     metal mirrors the room only off the cloth (a mask: everything but the cloth, the head and a bare arm) */
  const clothed = !!(OF && OF.cloth),
    spots = !clothed || OF.low;
  const offCloth =
    M && clothed
      ? `<filter id="${id}blk"><feColorMatrix type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0"/></filter>
<mask id="${id}nc" maskUnits="userSpaceOnUse" x="-20" y="-40" width="160" height="180"><rect x="-20" y="-40" width="160" height="180" fill="#fff"/><g filter="url(#${id}blk)"><g${bt}>${OF.cloth}</g></g><circle cx="${HEAD.cx}" cy="${HEAD.cy}" r="${HEAD.r}" fill="#fff"/>${OF.sleeve === null || OF.bare ? `<path d="${WING}" fill="#fff"${bt}/>` : ""}</mask>`
      : "";
  /* the drawing's defs, each on its own (a layer alone takes only the ones it uses: its text then changes only with
     what it shows, duckparts.js) */
  const DEFS = [
    fill(id + "b", ".36", ".28", TB),
    fill(id + "h", ".34", ".28", TH),
    `<linearGradient id="${id}ao" x1="0" y1="0" x2="0" y2="1"><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${M ? ".25" : ".28"}"/></linearGradient>`,
    pat,
    layer ? "" : offCloth,
    `<clipPath id="${id}c"><path d="${BODY}"${bt}/>${noHead ? "" : `<circle cx="${HEAD.cx}" cy="${HEAD.cy}" r="${HEAD.r}"/>`}</clipPath>`,
    `<mask id="${id}nh"><rect width="120" height="120" fill="#fff"/>${noHead ? "" : `<circle cx="${HEAD.cx}" cy="${HEAD.cy}" r="${HEAD.r}" fill="#000"/>`}</mask>`,
    holes
      ? `<mask id="${id}g" maskUnits="userSpaceOnUse" x="-20" y="-40" width="160" height="180"><rect x="-20" y="-40" width="160" height="180" fill="#fff"/>${holes}</mask>`
      : "",
    rips && OF
      ? `<mask id="${id}r" maskUnits="userSpaceOnUse" x="-20" y="-40" width="160" height="180"><rect x="-20" y="-40" width="160" height="180" fill="#fff"/>${rips}</mask>`
      : "",
    rips && OF && OF.cloth
      ? `<filter id="${id}wh"><feColorMatrix type="matrix" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 1 0"/></filter><mask id="${id}cm" maskUnits="userSpaceOnUse" x="-20" y="-40" width="160" height="180"><g filter="url(#${id}wh)"><g${bt}>${OF.cloth}</g></g></mask>`
      : "",
    M ? metalGlints(id) : "",
    metalDefs(L),
    RB
      ? rbGrad(id + "rb") +
        rbGrad(id + "rl", 0.5) +
        rbGrad(id + "rd", -0.32) +
        rbGrad(id + "re", -0.45)
      : "",
  ].filter(Boolean);
  const defs = `<defs>\n${DEFS.join("\n")}\n</defs>`;
  /* the defs a layer uses: those its drawing points to, and those they point to */
  const defsOf = (s) => {
    const used = [];
    let text = s,
      more = true;
    while (more) {
      more = false;
      for (const d of DEFS)
        if (
          !used.includes(d) &&
          [...d.matchAll(/\sid="([^"]+)"/g)].some((m) =>
            text.includes("#" + m[1]),
          )
        ) {
          used.push(d);
          text += d;
          more = true;
        }
    }
    return used.length
      ? `<defs>${DEFS.filter((d) => used.includes(d)).join("")}</defs>`
      : "";
  };
  /* the duck's layers, back to front (the ducks' part sheets make each one into pixels on its own: duckparts.js) */
  const sleeved = OF && OF.sleeve !== null;
  /* its wing lifted (wing: POSES): out of the body's clip and over its edge, outlined as the body is. The light stays
     at the top left (the owner's, Nov 28 20:20Z): raised, only its top edge is lit, almost no shadow; swung down, its
     top edge lit and its bottom edge dark, its middle not. A sleeve, or a style's own wing, is turned with it */
  const pose = lift === "up" ? "up" : lift === "swipe" ? "swipe" : null, // (a literal, never the text it came in as: it may come from a data-dk attribute)
    px = 3.75; // (a pixel of the biggest sheet, in duck units)
  const lifted = !pose
    ? ""
    : sleeved || SL.wing
      ? `<g transform="${turned(pose)}">${sleeved ? `${OF.bare ? solid + bare : ""}${ripped(`<g${bt}>${OF.sleeve}</g>`)}` : SL.wing}</g>` // (a style's wing and a bare arm carry their build already; its tears turn with it)
      : (() => {
          const W = posedWing(pose);
          return `<defs><clipPath id="${id}wp"><path d="${W}"/></clipPath>${pose === "swipe" ? `<mask id="${id}wm" maskUnits="userSpaceOnUse" x="-60" y="-60" width="240" height="240"><path d="${W}" fill="#fff"/><path d="${W}" fill="#000" transform="translate(0 ${-px})"/></mask>` : ""}</defs>
<g${bt}><path d="${W}" fill="none" stroke="${edge}" stroke-width="4.4" stroke-linejoin="round"/>
<g clip-path="url(#${id}wp)"><path d="${W}" fill="${TB.lit}"/><path d="${W}" fill="${TB.base}" transform="translate(0 ${px})"/>${pose === "swipe" ? `<path d="${W}" fill="${TB.dark}" mask="url(#${id}wm)"/>` : ""}</g></g>`;
        })();
  const P = {
    shadow: shadow
      ? `<ellipse cx="58" cy="109" rx="${(44 * (1 + 0.16 * fat)).toFixed(1)}" ry="7" fill="#000" opacity=".22"/>`
      : "",
    hatBack: noHead ? "" : worn(hat.back, gone && gone.hat),
    slBack: SL.back || "",
    ofBack: OF ? OF.back : "",
    fill: `<path d="${BODY}" fill="url(#${id}b)"${bt}/>
${noHead ? "" : `<circle cx="${HEAD.cx}" cy="${HEAD.cy}" r="${HEAD.r}" fill="url(#${id}h)"/>`}${RB ? `<path d="${BODY}" fill="url(#${id}bs)"${bt}/>${noHead ? "" : `<circle cx="${HEAD.cx}" cy="${HEAD.cy}" r="${HEAD.r}" fill="url(#${id}hs)"/>`}` : ""}`,
    pattern: pat
      ? `<rect x="0" y="0" width="120" height="120" fill="url(#${id}p)" opacity=".92"/>`
      : "",
    slUnder: SL.under || "",
    skinBody: SK && SK.body.length ? `<g${bt}>${SK.body.join("")}</g>` : "",
    cloth:
      OF && OF.cloth
        ? `<g mask="url(#${id}nh)">${rips ? `<g mask="url(#${id}r)">` : ""}<g${bt}>${OF.cloth}</g>${rips ? `</g><g mask="url(#${id}cm)">${frays}</g>` : ""}</g>`
        : "",
    shade: `<path d="${BODY}" fill="url(#${id}ao)"${bt}/>
  <ellipse cx="74" cy="63" rx="21" ry="5.5" fill="#000" opacity=".2" mask="url(#${id}nh)"/>`,
    wingBare: pose ? "" : sleeved ? (OF.bare ? solid + bare : "") : bare,
    sleeve: sleeved && !pose ? ripped(`<g${bt}>${OF.sleeve}</g>`) : "",
    wingPose: lifted,
    skinHead: SK ? SK.head.join("") : "",
    metal: M
      ? `<rect x="0" y="0" width="120" height="120" fill="url(#${id}env)"/>
  <ellipse cx="64" cy="24" rx="13" ry="7" fill="url(#${id}spec)" transform="rotate(-25 64 24)"/><ellipse cx="34" cy="70" rx="17" ry="7" fill="url(#${id}spec)" transform="rotate(-14 34 70)"/>
  <path d="M22 88C34 101 56 104 78 100" stroke="${M[0]}" stroke-width="2.4" fill="none" opacity=".85" stroke-linecap="round"/>
  <g class="shine"><rect x="-60" y="-10" width="34" height="140" fill="url(#${id}s)" transform="rotate(18 60 60)"/></g>`
      : "",
    edge: `<path d="${BODY}" fill="none" stroke="${OF && OF.cloth ? "#1c1c28a8" : edge}" stroke-width="2.2" stroke-linejoin="round" mask="url(#${id}nh)"${bt}/>
${
  noHead
    ? ""
    : `<circle cx="${HEAD.cx}" cy="${HEAD.cy}" r="${HEAD.r}" fill="none" stroke="${TH.edge}" stroke-width="2.2"/>${
        MT
          ? ""
          : `
<ellipse cx="68" cy="28" rx="8" ry="4.6" fill="#fff" opacity="${M ? ".9" : ".6"}" transform="rotate(-25 68 28)"/>
<circle cx="88" cy="47" r="2.2" fill="#fff" opacity="${M ? ".6" : ".3"}"/>`
      }`
}`,
    spots:
      spots && !MT
        ? `<g${bt}><ellipse cx="38" cy="73" rx="11" ry="5" fill="#fff" opacity="${M ? ".75" : ".38"}" transform="rotate(-14 38 73)"/>
<ellipse cx="17" cy="56" rx="2.6" ry="5" fill="#fff" opacity="${M ? ".6" : ".3"}" transform="rotate(-30 17 56)"/></g>`
        : "",
    slOver: SL.over || "",
    ofOver: OF && OF.over ? ripped(`<g${bt}>${OF.over}</g>`) : "",
    beak: noHead ? "" : beak,
    eyes: noHead || zap || (gone && gone.eyes) ? "" : eyes,
    face: noHead ? "" : worn(face, gone && gone.face),
    eyesZap: !noHead && zap && !(gone && gone.eyes) ? eyes : "",
    hatFront: noHead ? "" : worn(hat.front, gone && gone.hat),
    skinOut: SK ? SK.out.join("") : "",
  };
  const inClip = (s) => (s ? `<g clip-path="url(#${id}c)">${s}</g>` : "");
  /* one layer alone, in the frame every layer shares (room for a hat above): duckparts.js */
  if (layer) {
    const s = CLIPPED.includes(layer) ? inClip(P[layer]) : P[layer];
    return s
      ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 ${-HAT_TOP} 120 ${120 + HAT_TOP}" width="120" height="${120 + HAT_TOP}">${defsOf(s)}${s}</svg>`
      : "";
  }
  return `<svg class="duck${M ? " metal" : ""}${top ? " hatted" : ""}" viewBox="0 ${-top} 120 ${120 + top}" width="${size}" height="${((size * (120 + top)) / 120).toFixed(1)}" role="img" aria-label="${esc(title || "Rubber duck")}"${partsOK(L, { extra, gone }) ? ` data-dk="${esc(JSON.stringify({ L, dead, shadow, gone, ...(SK ? { sk: SK } : {}), ...(pose ? { wp: pose } : {}) }))}"` : ""}>
${defs}
${k !== 1 ? `<g transform="translate(60 108) scale(${k.toFixed(3)}) translate(-60 -108)">` : ""}
${P.shadow}
${holes ? `<g mask="url(#${id}g)">` : ""}
${P.hatBack}${P.slBack}${P.ofBack}
${P.fill}
<g clip-path="url(#${id}c)">
  ${P.pattern}
  ${P.slUnder}
  ${P.skinBody}
  ${P.cloth}
  ${P.shade}
  ${P.wingBare}${P.sleeve}
  ${P.skinHead}
  ${M ? `<g${offCloth ? ` mask="url(#${id}nc)"` : ""}>${P.metal}</g>` : ""}
</g>
${P.edge}
${P.spots}${P.wingPose}
${P.slOver}
${P.ofOver}
${P.beak}
${P.eyes}
${P.face}
${P.eyesZap}
${P.hatFront}
${holes ? "</g>" : ""}
${P.skinOut}
${k !== 1 ? "</g>" : ""}
${extra}
</svg>`;
}

/* the layers a duck is made of, back to front, as the part sheets keep them (duckparts.js). metal goes under the clothes
   there (the whole duck masks it off them instead) */
export const LAYERS = [
  "shadow",
  "hatBack",
  "slBack",
  "ofBack",
  "fill",
  "pattern",
  "slUnder",
  "skinBody",
  "metal",
  "cloth",
  "shade",
  "wingBare",
  "sleeve",
  "skinHead",
  "edge",
  "spots",
  "wingPose",
  "slOver",
  "ofOver",
  "beak",
  "eyes",
  "face",
  "eyesZap",
  "hatFront",
  "skinOut",
];
const CLIPPED = [
  "pattern",
  "slUnder",
  "metal",
  "cloth",
  "shade",
  "wingBare",
  "sleeve",
  "skinBody",
  "skinHead",
];
/* whether a duck can be made from its parts: any style (the flat ones, Jack in a Box, Dat Boi, the rainbow skin too),
   unless it's a picture or has something drawn round it that only it has (an extra). What's torn off it (its head, hat,
   face, eyes, beak, holes through it, its clothes torn) the parts leave out; its skin (a zombie's marks, the wounds hits
   leave) is made of parts too, a mark at a time */
function partsOK(L, { extra }) {
  return !L.image && !extra && !itemMetals(L).length;
}
/* the metals a duck's clothes and hat take in their color places ("m:gold", Colors' Metallic list): the sheets don't
   have them (one for every place of every item), so such a duck is made whole; its bands, "mt-gold" (itemtone.js) */
const itemMetals = (L) => [
  ...new Set(
    [L.hat, L.outfit]
      .flatMap((o) => Object.values(o || {}))
      .filter(
        (v) => typeof v === "string" && METAL[v.slice(2)] && v.startsWith("m:"),
      )
      .map((v) => v.slice(2)),
  ),
];
const metalDefs = (L) =>
  itemMetals(L)
    .map((m) => metalBands("mt-" + m, METAL[m]))
    .join("");

/* a square picture from the player's files, cut to its middle and made into real pixels (the owner's, Nov 19 23:26Z:
   "It should be saved as real pixels"): px × px, every pixel the nearest of the game's colors (pixelpalette.js), a
   PNG; the original is never kept. A duck's picture is 35 pixels, the size it shows on the board (its 92 units of a
   duck's 120 at 32 pixels to a duck's height) */
export const DUCK_PIC_PX = 35;
/* a card's picture: the card's own shape, a wide strip (the owner's, Nov 20 23:40Z: a 1 by 1 square "is not the aspect
   ratio of the card, so I'm completely guessing what part it's going to select"). A card in the lobby is 4.2 to 6.6 times
   as wide as it is tall (phone to computer); 5.5 is its middle, so what the crop window shows is what the card shows */
export const CARD_PIC = [176, 32];
/* a loaded picture cut to its middle at w:h, w × h in the game's colors: a PNG data URL */
function shapeOf(img, w, h = w) {
  const iw = img.naturalWidth,
    ih = img.naturalHeight,
    k = Math.min(iw / w, ih / h),
    c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.imageSmoothingQuality = "high";
  g.drawImage(
    img,
    (iw - w * k) / 2,
    (ih - h * k) / 2,
    w * k,
    h * k,
    0,
    0,
    w,
    h,
  );
  g.putImageData(applyPalette(g.getImageData(0, 0, w, h)), 0, 0);
  return c.toDataURL("image/png");
}
/* a loaded picture cut to its middle square, px × px in the game's colors: a PNG data URL */
export const squareOf = (img, px) => shapeOf(img, px, px);
/* a picture from the player's files made into real pixels at w × h (a square when h is left out) */
export function pictureTo(file, w = DUCK_PIC_PX, h = w) {
  return new Promise((ok, bad) => {
    if (!file || !/^image\//.test(file.type)) {
      bad(new Error("That file is not a picture."));
      return;
    }
    const img = new Image(),
      url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      ok(shapeOf(img, w, h));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      bad(new Error("That picture could not be read."));
    };
    img.src = url;
  });
}
/* a picture saved before pictures were made into real pixels, or a card's square picture from before cards had their
   own shape: its pixels at w × h, as a new upload is made. One that already is (a PNG w × h) comes back as it is; one
   that can't be read, null */
export async function pixelsAt(d, w, h = w) {
  if (typeof d !== "string" || !d.startsWith("data:image/")) return null;
  const img = new Image();
  img.src = d;
  try {
    await img.decode();
  } catch (e) {
    return null;
  }
  return d.startsWith("data:image/png") &&
    img.naturalWidth === w &&
    img.naturalHeight === h
    ? d
    : shapeOf(img, w, h);
}
