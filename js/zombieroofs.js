/* ---------- the zombies' walk over Downpour's roofs: up a wall, along a roof, the jump onto the canopy ----------
   Part of the one zombie module (zombies.js walks every mode's zombies and calls in here; nothing here is a mode's
   own). Why its own file: it is the walk over one kind of ground, as zombiepath.js is the ways over the map, and
   zombies.js had grown past the 1,500 lines a file may have (tools/health/metrics.mjs). Moved as it was, unchanged */
import * as GS from "./hangout/stationmap.js";
import { SPECIAL_Z, GRAVITY } from "./gamedefaults.js";
import {
  heightAt,
  deckH,
  deckKey,
  sortY,
  layoutRev,
  PROPS,
  onDeckAt,
} from "./hangout/layout.js";
import { room, walkTo, zOk } from "./zombies.js";
/* ---------- up onto the roofs (Downpour, Part B: the owner's, Nov 17 12:28Z) ----------
   A duck up on a roof (or on the canopy over the pumps) is reached by climbing: a zombie goes to the foot of the edge
   nearest the duck (CL.out outside it), climbs straight up the wall onto it (st 6, slower than it walks: CL.speed of its
   walk), and walks the roof at it (st 7). Its height comes from where it is, as on a fence. at: how near the foot it
   starts up (world px): the crowd behind it nudged the one in front a pixel off its foot every heartbeat (zombies.js
   separate), so it never stood within half a pixel of it and the whole crowd waited at the red car for good (the
   owner's, Nov 22 06:18Z: "Zombies got stuck and werent moving up to the gas pump roof, seemingly stuck on notbing") */
export const CL = {
  at: 6,
  out: 26,
  in: 14,
  step: 40,
  speed: 0.25,
  wide: 10,
  deep: 40,
  along: 4, // (how far along a wall from its way up's foot a zombie still starts up it, straight in front of it: duck lengths, zombies.js)
  hop: 6, // (onto a car: that many times as fast, a hop, not a climb: the owner's, Nov 28 03:28Z, "zombies can jump easily when appropriate for mounting things like cars if a player gets on top of one")
};
/* does a way up deck d still lead to duck q? Its own way (the deck it is on, or the gas station's roof for the canopy),
   or the canopy's ladder. Once q is off the roof (landed, not just jumping) it doesn't, and a zombie keeping to that
   way gives it up at once (the owner's, Nov 19 19:27Z; it used to keep to it unless the duck was near) */
export const reaches = (q, d) =>
  !!d && (q.way === d || !!q.alts?.some((a) => a.way === d));
/* the foot of the canopy's ladder (stationmap.js PUMP_LADDER), where a zombie starts up it: the canopy's edge, as a wall */
export const ladderFoot = () => [
  GS.PUMP_LADDER.at - CL.out,
  (GS.PUMP_LADDER.y0 + GS.PUMP_LADDER.y1) / 2,
];

/* the edge of a roof nearest (x, y): d its deck (stationmap.js DECKS), o how far outside its edge (< 0: inside), nx ny
   the way out. only: that deck's (a zombie up a wall or on a roof keeps to its own, z.k) */
export function edgeOf(x, y, only = null) {
  let best = null;
  for (const d of only ? [only] : GS.DECKS) {
    const t = d.turn, // (a turned car: its own box, in its own frame, vehicles.js turnedDeck)
      u = t ? t.lu(x, y) : x,
      v = t ? t.lv(x, y) : y,
      b = t ? t.box : null,
      x0 = b ? b[0] : d.x0,
      y0 = b ? b[1] : d.y0,
      x1 = b ? b[2] : d.x1,
      y1 = b ? b[3] : d.y1;
    let o = x0 - u,
      nx = -1,
      ny = 0;
    if (u - x1 > o) [o, nx, ny] = [u - x1, 1, 0];
    if (y0 - v > o) [o, nx, ny] = [y0 - v, 0, -1];
    if (v - y1 > o) [o, nx, ny] = [v - y1, 0, 1];
    if (t) {
      const n0 = nx;
      nx = n0 * t.co - ny * t.si;
      ny = n0 * t.si + ny * t.co;
    }
    if (!best || Math.abs(o) < Math.abs(best.o)) best = { d, o, nx, ny };
  }
  return best;
}
/* the deck a zombie up a wall or on a roof keeps to (z.k, its place in DECKS), or none (the nearest edge's) */
export const deckOf = (z) => (z.k === undefined ? null : GS.DECKS[z.k] || null);
export const stationDeck = () =>
  GS.DECKS.find((d) => d.kind === "roof" && d.bldg === 1);
export const canopyDeck = () => GS.DECKS.find((d) => d.kind === "canopy");
/* how high a zombie climbing a wall (st 6) is at (x, y): up from the ground at the foot (CL.out out) to the top at the
   edge (a car's: its top's height there, vehicles.js carDeck) */
export const climbZ = (x, y, only = null) => {
  const e = edgeOf(x, y, only),
    d = e.d,
    g = GS.groundAt(x, y),
    top = deckH(
      d,
      Math.min(d.x1 - 1, Math.max(d.x0, x)),
      Math.min(d.y1 - 1, Math.max(d.y0, y)),
    );
  return g + (top - g) * Math.min(1, Math.max(0, (CL.out - e.o) / CL.out));
};

/* ---------- onto the canopy (the owner's, Nov 17 18:05Z: "zombies can jump onto the gas pump roof with only a 5%
   chance of failing once they are on the gas station roof, and their path of least resistance is the climbing of the
   most near by gas station wall before getting on the roof and doing a jump animation for this") ----------
   A duck on the canopy: a zombie climbs the gas station's wall nearest it, walks the roof to its south edge over the
   canopy, and jumps across (st 8: z.j [x0, y0, x1, y1, h0, h1], on a jumping body's arc by the one gravity at
   JUMP.speed along), 1 time in 20 short of it, down
   to the ground (JUMP.fail). It picks its spot on the roof's edge once (z.jp [x, the duck]) and keeps it till it jumps,
   or till that duck leaves the canopy (the owner's, Nov 19 01:00Z: "zombies should pick a part to jump onto the gas
   pump from and commit, not going left and right over and over until the player stands still because that is ripe
   for exploit"). The red car's roof is a second way (the owner's, Nov 21 14:06Z: from it "to the pump's roof"): up the
   car's side, along its roof to the edge facing the canopy, and up across (leapOf) */
export const JUMP = {
  speed: 300,
  fail: 0.05,
  in: 30,
  wide: 4,
  gap: 40,
  near: 16,
};
/* each zombie's own spot along the edge (JUMP.wide spots each side of the duck, JUMP.gap apart, by its number), and it
   jumps once it's within JUMP.near of it: all of them at one spot pushed each other off it (separate) and walked
   back, over and over, so they shook at the roof's edge (the owner's, Nov 20 03:58Z: "zombies shouldnt viibrate on
   roof of gas pump") */
const jumpLane = (z) => ((z.i % (2 * JUMP.wide + 1)) - JUMP.wide) * JUMP.gap;
/* the nearest x along the roof's edge (at y) that has roof under it, JUMP.near either side: a spot over the hole broken
   out of the corner by the restroom had them walk into it, drop to the ground, climb back up and walk into it again,
   over and over (the owner's, Nov 21 08:46 ET: "the zombies are stuck on one another and not going up a ladder") */
const roofAlong = (S, x, y) => {
  const ok = (a) =>
    [-JUMP.near, 0, JUMP.near].every((t) => onDeckAt(S, a + t, y));
  for (let t = 0; t <= S.x1 - S.x0; t += 4) {
    if (ok(x + t)) return x + t;
    if (ok(x - t)) return x - t;
  }
  return x;
};
export const carLeap = () => GS.DECKS.find((d) => d.hood);
/* the jump from floor S onto the canopy C for a duck at q (its spot along the edge: v): [x0, y0, x1, y1] from its edge
   to C, and [x, y] where one that falls short lands; null: none from S. The gas station's roof: from its south edge
   over the canopy, down onto it. The red car's: from its roof's edge facing the canopy, up across to it */
function leapOf(S, C, [qx, qy], lane) {
  const pick = (v, a, b) =>
    Math.round(Math.min(Math.max(v + lane, a + JUMP.in), b - JUMP.in));
  if (S === stationDeck()) {
    const y = S.y1 - 10,
      x = Math.round(
        roofAlong(S, pick(qx, Math.max(C.x0, S.x0), Math.min(C.x1, S.x1)), y),
      );
    return [x, y, x, C.y0 + JUMP.in, x, (S.y1 + C.y0) / 2];
  }
  if (S !== carLeap()) return null;
  /* the red car's roof: up the plank to the canopy (stationmap.js PLANK, the owner's OK Nov 21 16:37Z), walked, never
     missed (7th: a walk) */
  const P = GS.PLANK,
    y = (P.y0 + P.y1) / 2;
  return [S.roof.x0 + 4, y, C.x1 - JUMP.in, y, P.x0, y, 1];
}
export function jumpOn(z, pls, far, S) {
  const C = canopyDeck();
  let q = null;
  for (const p of pls)
    if (p.dk === C && (!q || room(z.x, z.y, ...p.xy) < room(z.x, z.y, ...q.xy)))
      q = p;
  if (!q) {
    delete z.jp;
    return false;
  }
  const k = GS.DECKS.indexOf(S);
  if (
    !z.jp ||
    z.jp[2] !== k ||
    !pls.some((p) => p.dk === C && p.id === z.jp[1])
  ) {
    const l = leapOf(S, C, q.xy, jumpLane(z));
    if (!l) return false;
    z.jp = [l, q.id, k];
  } // (its spot, picked once: kept while its duck stays on the canopy)
  const [x, y, x1, y1, fx, fy, walk] = z.jp[0];
  if (Math.hypot(x - z.x, y - z.y) > far + JUMP.near) {
    walkTo(z, x, y, far);
    return true;
  }
  z.x = x;
  z.y = y;
  delete z.jp;
  const fell = !walk && Math.random() < JUMP.fail,
    h0 = deckH(S, x, y);
  z.st = 8;
  z.n = 0;
  z.j = fell
    ? [x, y, fx, fy, h0, heightAt(fx, fy)]
    : [x, y, x1, y1, h0, C.h, walk];
  return true;
}
/* how far along its way a jumping or falling zombie is (0 to 1): where it stands put onto the way, so a screen still
   gliding it up to where the jump starts (l4dd.js, a heartbeat behind the host) has it at the start, never as far
   along as it is short of it */
export const jumpZ = (z) => {
  const [x0, y0, x1, y1, h0, h1] = z.j,
    dx = x1 - x0,
    dy = y1 - y0,
    u = Math.min(
      1,
      Math.max(
        0,
        ((z.x - x0) * dx + (z.y - y0) * dy) / (dx * dx + dy * dy || 1),
      ),
    );
  if (z.j[8]) return h0 + (h1 - h0) * u + z.j[8] * flight(u, z.j[9]); // (the Flyer's leap, or a thrown one: zombies.js flyerStep, arcOf)
  if (z.j[7]) return h0 + (h1 - h0) * u * u; // (a fall: faster as it goes, dropOff)
  return (
    h0 +
    (h1 - h0) * u +
    (z.j[6]
      ? 0
      : (GRAVITY / 2) * ((dx * dx + dy * dy) / JUMP.speed ** 2) * u * (1 - u))
  ); // (a body from h0 to h1 in the time the way takes at its speed, falling by the one gravity: textbook projectile)
};
/* the Flyer's height over its leap's line at u (0 to 1 along it), its top 1: it rises the first SPECIAL_Z.flyer.peak of
   the way, fast and slowing, and comes down the rest, slow and speeding up as a falling body does (the owner's, Nov 28:
   "their jump and flight accelerate fast while their fall accelerates downward into normal fall speed") */
const flight = (u, p) =>
  u < p ? 1 - (1 - u / p) ** 2 : 1 - ((u - p) / (1 - p)) ** 2;
/* a leap's top over its line and where along it that top is (0 to 1), its way down a falling body's by the one gravity
   (gamedefaults.js GRAVITY; the owner's, Dec 1 22:30Z: "Anything that falls should obey the gravity in the game,
   including the flyer"): L world px along at v px a second. Thrown (rise 0.5), the whole way is a falling body's, up and
   down. The Flyer (rise: its peak) flies up, then falls, at most `up` px high: a short leap, a lower hop */
export function arcOf(L, v, rise, up = Infinity) {
  const down = Math.min((1 - rise) * L, v * Math.sqrt((2 * up) / GRAVITY));
  return [
    Math.round((GRAVITY / 2) * (down / v) ** 2 * 10) / 10,
    L > 0 ? +(1 - down / L).toFixed(3) : rise,
  ];
}
/* a zombie stepping off a roof's edge, or into a hole in it, falls to what's under it and is seen falling, never put
   there at once (the owner's, Nov 28 04:30Z): as a jump (st 8) whose height drops as a falling body's does, from where
   it is to the ground FALL.out px on along (nx, ny), going on at the speed that takes as long as the fall (z.j[7], px a
   second). Its height comes from how far along it is, so every screen draws the fall as it glides (jumpZ) */
export const FALL = {
  g: GRAVITY, // px/s² (the one gravity: a duck's jump's, gamedefaults.js)
  out: 12, // px on from the edge as it falls (a little: where it lands is still clear ground)
};
export function dropOff(z, nx, ny, h0, out = FALL.out) {
  const d = Math.hypot(nx, ny) || 1,
    x1 = z.x + (nx / d) * out,
    y1 = z.y + (ny / d) * out,
    h1 = heightAt(x1, y1),
    t = Math.sqrt((2 * Math.max(1, h0 - h1)) / FALL.g);
  z.st = 8;
  z.n = 0;
  delete z.k;
  z.j = [z.x, z.y, x1, y1, h0, h1, 0, out / t];
}
/* the floor a duck on the plank is chased on: the canopy's (zombies come up the plank to it from the red car's roof,
   and claw at it on their way: zombies.js) */
export const chaseDeck = (d) => (d && d.kind === "plank" ? canopyDeck() : d);

/* where a zombie is drawn in depth: up a wall, in front of the roof it climbs onto, as a duck up a ladder is drawn in
   front of it (layout.js onLadder), so no part of the roof hides it on its way up; else as anyone at its height */
export const zSortY = (z, zz) =>
  z.st === 6 && deckOf(z) ? deckKey(deckOf(z), z.y) : sortY(z.x, z.y, zz);
/* the feet of each roof's walls where a zombie can start up (every CL.step along its edges, on open ground), made once */
let footOf = null;
const CLEAR = [
  [0, 0],
  [0, -CL.step],
  [0, CL.step],
  [-CL.step, 0],
  [CL.step, 0],
];
export function climbSpot(dk, [x, y]) {
  if (!footOf || footOf.rev !== layoutRev()) {
    footOf = new Map();
    footOf.rev = layoutRev();
  }
  if (!footOf.has(dk)) {
    const spots = [],
      o = CL.out,
      [x0, y0, x1, y1] = dk.turn ? dk.turn.box : [dk.x0, dk.y0, dk.x1, dk.y1],
      at = dk.turn ? dk.turn.world : (a, b) => [a, b]; // (a turned car's round its own box: vehicles.js turnedDeck)
    for (let a = x0; a <= x1; a += CL.step)
      spots.push(at(a, y0 - o), at(a, y1 + o));
    for (let b = y0; b <= y1; b += CL.step)
      spots.push(at(x0 - o, b), at(x1 + o, b));
    footOf.set(
      dk,
      spots.filter(
        ([sx, sy]) =>
          zOk(sx, sy, heightAt(sx, sy)) &&
          !GS.DECKS.some(
            (d) =>
              d !== dk &&
              !d.solid &&
              CLEAR.some(([a, b]) => onDeckAt(d, sx + a, sy + b)),
          ) && // (none under a floor or by one: the plank over the red car's west end, where none starts up and the ones waiting under it jammed the spot)
          wallUnder(dk, sx, sy),
      ),
    );
  }
  let best = null,
    bd = Infinity;
  for (const q of footOf.get(dk)) {
    const d = Math.hypot(q[0] - x, q[1] - y);
    if (d < bd) {
      bd = d;
      best = q;
    }
  }
  return best;
}
/* is a wall drawn under deck dk's edge in front of the foot spot (x, y)? Looked for from the spot in toward the deck,
   past the roof's overhang and through the wall's thickness (CL.deep more): a wall's drawing (layout.js PROPS, the
   same pieces the art draws) as tall as the roof, under the whole width of a zombie (CL.wide each side). A hole or a
   door is no wall piece, so nobody climbs it (the owner's, Nov 21 03:40Z: "zombies should not be able to climb over
   holes in a wall because there's a hole in the wall. So they can't climb what isn't there"). The canopy has no walls
   (its ladder is climbed instead). And only a wall that holds the roof up: the roof must be there at its top, where the
   climb comes out (CL.in onto it), never a hole in the roof (the owner's, Nov 21: "zombies also climb on the brick walls
   that doesnt connect to the cieling on the bathroom, which doesnt work, so they shouldnt be able to climb tha wall") */
function wallUnder(dk, x, y) {
  const e = edgeOf(x, y, dk),
    walls = PROPS.filter(
      (p) =>
        (p.kind === "wall" || p.kind === "car" || p.climb) &&
        p.z + p.h >= dk.h - 1,
    ), // (a car's side is its own wall: its top, vehicles.js carDeck; so is a prop's made of boxes: climb, stationmap.js)
    drawn = (px, py) =>
      walls.some(
        (p) => px >= p.x && px <= p.x + p.w && py >= p.y && py <= p.y + p.d,
      ),
    under = (t) => {
      for (let d = 0; d <= CL.out + CL.deep; d += 4)
        if (drawn(x - e.nx * d - e.ny * t, y - e.ny * d + e.nx * t))
          return true;
      return false;
    };
  const roof = (t) =>
    onDeckAt(
      dk,
      x - e.nx * (CL.out + CL.in) - e.ny * t,
      y - e.ny * (CL.out + CL.in) + e.nx * t,
    );
  return [-CL.wide, 0, CL.wide].every((t) => under(t) && roof(t));
}
/* where zombie z starts up deck dk's wall, its way up's foot (gx, gy) near: at the foot of the wall straight in front of
   it, if a wall stands there too, else that foot itself. It walks there first and starts from the ground: it started
   wherever it was within reach of the foot before, up to the roof's edge, and was halfway up the moment it began (the
   owner's, Nov 21 03:40Z: "not just stand there and then teleport to the top") */
export function climbFrom(z, dk, gx, gy) {
  /* the canopy's ladder is as wide as its rungs: each zombie starts up it where it stands along it, not all of them at
     its middle (there they pushed one another off it for good and none went up: the owner's, Nov 21 08:46 ET, "the
     zombies are stuck on one another and not going up a ladder") */
  if (dk.kind === "canopy")
    return [gx, Math.min(Math.max(z.y, GS.PUMP_LADDER.y0), GS.PUMP_LADDER.y1)];
  const e = edgeOf(gx, gy, dk),
    along = (z.x - gx) * -e.ny + (z.y - gy) * e.nx, // (along the wall, the way it runs: a turned car's too)
    at = [gx - e.ny * along, gy + e.nx * along];
  return zOk(at[0], at[1], heightAt(at[0], at[1])) &&
    wallUnder(dk, at[0], at[1])
    ? at
    : [gx, gy];
}

/* on a roof, going for its duck: far px toward (tx, ty); the others up there ease out of its way (zombies.js
   separate, crowd.js apart) */
export function roofStep(z, tx, ty, far) {
  const dx = tx - z.x,
    dy = ty - z.y,
    d = Math.hypot(dx, dy);
  if (d < 1) return;
  const len = Math.min(d, far);
  z.x += (dx / d) * len;
  z.y += (dy / d) * len;
}
