/* ---------- a shot's height, Doom's way (Part B, the owner's, Nov 17 12:28Z; every mode) ----------
   A shot flies flat. It sets off at its shooter's middle, and the first target it passes over (on the floor plan, at
   any height: up on a roof) is hit, and sets its height: that target's middle. From there on, a shot that goes
   through hits only what that height passes through, and a wall stops it only if the wall is taller than it. Between
   two floors, the one rule: nothing solid between shooter and target (layout.js slabBetween), and the chain-link fence
   never stops one.
   sh.hz: the shooter's feet, as the rules always kept it; sh.lh: its height once a target has set it (world px).
   An aimed shot (Dead Ducks Arcade, the owner's, Dec 1 22:30Z: "From its muzzle height and the angle down (or up) to
   what it was aimed at, a bullet's height along its line is known"): sh.sl, its rise per px of floor on its straight
   line from its muzzle (its shooter's middle) toward the middle of what it was aimed at; it hits, and goes through,
   only a body its height crosses there, and stops in the ground or a floor it goes into (shotIn) */
import {
  DUCK,
  FOOT,
  slabBetween,
  levelZero,
  floorH,
} from "./hangout/layout.js";
import { FALL, ELEV } from "./gamedefaults.js";

const MID = DUCK / 2;
export { ELEV }; // (gamedefaults.js: one elevation)
/* the one reading of a height as a level (B5's arrows, Sandbox's Elevation): feet at z (world px over the ground) stand on
   level levelOf(z), a whole level more each roof up, from the map's 0 (the owner's, Nov 22 16:06Z: "The ground level is
   zero everywhere ... the water in Downpour is actually the lowest point of it is the elevation. Where its elevation is
   zero. So ... the actual grass you walk on ... should be above elevation zero to probably a decimal point": layout.js
   levelZero); levelZ(n): level n's height */
export const levelOf = (z) => (z - levelZero()) / ELEV;
export const levelZ = (n) => n * ELEV + levelZero();
/* fall damage, a duck's (gamedefaults.js FALL): a fall h world px down takes this many HP (actplay.js act_land); side:
   how far a hit threw it across, which counts along the way (game.js: 0 for any other fall), only with airtime: no drop,
   no damage */
export const fallHurt = (h, side = 0) => {
  if (!(+h > 0)) return 0;
  const e = Math.hypot(+h || 0, +side || 0) / ELEV;
  if (e < FALL.from) return 0;
  return FALL.hp * (e < FALL.mid ? FALL.down : FALL.up) ** (e - FALL.mid);
};
/* how high shot sh flies now (world px); an aimed one, where it is over (x, y), fired from (sx, sy) (world px) */
const shotH = (sh) => sh.lh ?? (sh.hz || 0) + MID;
const lineH = (sh, x, y, sx, sy) =>
  sh.sl !== undefined && sx !== undefined
    ? (sh.hz || 0) + MID + sh.sl * Math.hypot(x - sx, y - sy)
    : shotH(sh);
/* the rise per px of an aimed shot fired with its feet at hz toward the middle of a body at az (world px) d px away on the
   floor; never steeper than SL_MOST (straight down past it is no shot along a line) */
const SL_MOST = 4;
export const aimSlope = (hz, az, d) =>
  +Math.max(-SL_MOST, Math.min(SL_MOST, (az - hz) / Math.max(1, d))).toFixed(4);
/* how far into a floor a shot's height may be and still be in it (world px): the ground, a roof, a car's top */
const SLAB = 20;
/* has aimed shot sh gone into the ground or a floor at (x, y)? */
export const shotIn = (sh, x, y, sx, sy) => {
  if (sh.sl === undefined || sx === undefined) return false;
  const h = lineH(sh, x, y, sx, sy);
  return floorH(x, y, h + SLAB) > h;
};
/* ---------- the height of a body: one way to ask it, for every body in every mode (the cornerstone's one module per
   mechanic, after 8f: 1) ----------
   zOf(b): its feet, world px. A duck, an NPC, a gunman or a ghost keeps them in b.z (0 or none: on the ground); a
   zombie works its out (up a fence, up a wall, on a roof, jumping: zombies.js gives its way, zOf(z, "zombie")); a
   shot flies at shotH ("shot"). A new kind of body gives its way with heightWay(kind, f). now (the room's clock): a
   duck in a jump is where its arc is now (jump.js airWay), so a jump counts in sight, shots and swings (the owner's,
   Nov 21 16:17Z: "jumping changes your projectiles and melee's attack range ... and changes your projectiles, even
   sight"); without it, its feet as its last move sent them */
let AIR = () => null;
export const airWay = (f) => (AIR = f);
const WAYS = {
  body: (b, now) => (now === undefined ? null : AIR(b, now)) ?? (+b.z || 0),
  shot: shotH,
};
export const heightWay = (k, f) => (WAYS[k] = f);
export const zOf = (b, k = "body", now) => WAYS[k](b, now);
/* two bodies near enough in height for a flame or a swing to reach from one to the other (feet, world px) */
const NEAR_H = 48;
export const nearH = (za, zb) => Math.abs(za - zb) <= NEAR_H;
/* do two bodies meet in height? The body b, its feet bz up to bz + bh, overlaps a's, its feet az up to az + ah (world
   px; a duck is DUCK tall, about 0.6 of an elevation, times its Size). One rule for whatever two bodies do to each
   other on the floor plan: a swing reaches only within the swinger's own height (the owner's, Nov 21 15:56Z: "a melee
   weapon that's swung can only hit things that are within its height of 0 or 0.6 elevation ... Any melee works like
   that"), and two bodies walk into each other only where their heights overlap (Nov 22 18:20Z: "if I'm on ground
   level 2, I don't get stuck because there's a zombie on ground level 1 or 0 ... the only way you both collide into
   each other is when your hitboxes aren't able to pass"): push.js meets, zombies.js stepZombie */
export const overlapH = (az, ah, bz, bh = DUCK) =>
  bz <= az + ah && bz + bh >= az;
/* can shot sh hit a target whose feet are at tz, at (tx, ty), world px? (its shooter at (sx, sy), world px; leave
   them out where there are no roofs) */
export function hOk(sh, tz, tx, ty, sx, sy) {
  if (sx !== undefined && slabBetween(sx, sy, sh.hz || 0, tx, ty, tz))
    return false;
  const h = sh.sl !== undefined ? lineH(sh, tx, ty, sx, sy) : sh.lh;
  if (h === undefined) return true;
  return h >= tz - 4 && h <= tz + DUCK + 4;
}
/* it hit a target with its feet at tz: the first one sets its height (an aimed shot's is set by its aim) */
export function hLock(sh, tz) {
  if (sh.lh === undefined && sh.sl === undefined) sh.lh = Math.round(tz + MID);
}
/* Doom's same floor first (the owner's, Nov 17 17:41Z: "the natural target priority hits the duck on the same floor
   ... unless the same direction of enemy has no one which CAN be shot IN that direction ON the same floor"; in every
   mode, the owner's 12:28Z "the bullets verticality rule applies to all game modes now"): is a target on my floor (feet
   within SAME_FLOOR of mine, hz) in my shot's line before anything stops it? Then the shot stays on my floor
   (floorLock); if not, it goes to the first target at any height (hOk, hLock). targets: [{ x, y, z }] (z: feet, world
   px); my shot from (px, py) along (dx, dy) (a unit), as far as far, looking every step, in the units of x and y; r: a
   target's hit room [rx, ry] in those units; stop(x, y): something there stops it (a wall). The normal modes' ducks
   (rules.js); Dead Ducks Arcade's roofs go by layout.js slabBetween alone (the owner's, Nov 17 20:02Z) */
export const SAME_FLOOR = 20;
export function sameFloorAhead(t, px, py, hz, dx, dy, far, r, step, stop) {
  const mine = t.filter((o) => Math.abs(o.z - hz) < SAME_FLOOR);
  if (!mine.length) return false;
  for (let d = step; d < far; d += step) {
    const x = px + dx * d,
      y = py + dy * d;
    if (stop && stop(x, y)) return false;
    if (mine.some((o) => Math.hypot((o.x - x) / r[0], (o.y - y) / r[1]) < 1))
      return true;
  }
  return false;
}
/* the height of a shot held to my floor (my feet at hz): sh.lh, as hLock would set it */
export const floorLock = (hz) => Math.round(hz + MID);
/* the height a wall must reach over a shot's feet to stop it, for walls that ask for feet (l4ddrules.js walled) */
export const shotFeet = (sh, x, y, sx, sy) =>
  lineH(sh, x, y, sx, sy) + Math.abs(sh.sl || 0) * FOOT - 20; // (a wall is met up to a duck's feet, FOOT, off its face: an aimed shot, its height somewhere within that of where it crosses the face, is given the higher)
