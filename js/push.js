/* ---------- push and knock-back: one module for every body in every mode (the cornerstone's one module per mechanic,
   after 8f: 2) ----------
   How far every hit pushes is worked out here (meleePush, blastPush) and every body goes it over its weight (pushOn).
   A push moves a body along a way a step at a time and stops before the first step it can't stand on (pushAlong). Each
   kind of body gives its own steps (its units) and its own "can it stand there": a duck (boardfire.js shove: duck
   lengths on the board's shares, Hangout's walls and the cabin's side), a zombie (l4ddrules.js knockZ: world px, zOk)
   and a car (carpush.js: world px, carClear). */
import { modeOf } from "./modes.js";
import { baseMode } from "./sandboxrules.js";
import { scaleOf } from "./duck.js";
import { WEIGHT, KNOCK, ADRENALINE_STRENGTH, GRAVITY } from "./gamedefaults.js";
import { ARMS, DEAD_WEIGHT } from "./guns.js";
import { overlapH } from "./heights.js";
import { DUCK } from "./hangout/layoutbase.js";

/* weight follows Size (the owner's, Nov 21 15:56Z: "a duck's weight increases in proportion with its size by
   percentage. So a duck that is 110% bigger has 10% more weight and also 10% less speed ... A duck with more weight has
   more melee damage. In the same ratio ... So knockback becomes 10% more"): a duck's Size (Customize's, duck.js
   scaleOf; 1: 100%) is its weight, its melee's damage and push go with it, and it walks 10% slower for each 10% bigger,
   never slower than WEIGHT.SLOWEST. A grenade's or any shot's push never goes with the thrower's (16:53Z: "Knockback from
   projectiles do not become affected by your weight"). Justin and the computers' made ducks without one: 1 */
export const sizeOf = (s, id) =>
  (s.players && s.players[id] && scaleOf(s.players[id].duck)) || 1;
/* do two bodies walk into each other at their heights (heights.js overlapH)? Player a's feet at az, and player b's at
   bz (b null: a zombie, DUCK tall); each a duck tall times its Size (world.js and l4dd.js crowd) */
export const meets = (s, a, az, b, bz) =>
  overlapH(az, DUCK * sizeOf(s, a), bz, b == null ? DUCK : DUCK * sizeOf(s, b));
/* its weight: its Size and the dead weight it carries (16:53Z: "this kind of weight ... does not add to your
   knockback"; nor to its walk): what it holds out (s.pos' w), or with WEIGHT.DEAD_FROM "all", everything in its kit */
const deadOf = (w) => DEAD_WEIGHT[(ARMS[w] || {}).dw] || 0;
const carried = (s, id) =>
  WEIGHT.DEAD_FROM === "all"
    ? ((s.hang && s.hang.l4a && s.hang.l4a[id]) || {}).sl || []
    : [s.pos && s.pos[id] && s.pos[id].w];
export const weightOf = (s, id) =>
  sizeOf(s, id) + carried(s, id).reduce((t, w) => t + deadOf(w), 0);
const walkK = (s, id) =>
  id == null ? 1 : Math.max(WEIGHT.SLOWEST, 2 - sizeOf(s, id));
/* the ratio: a push of far on a body of weight w moves it far / w (110%: 1/1.1 as far); an immobile one, never */
export const pushTaken = (far, w) => (w === Infinity ? 0 : far / w);
/* immobile (the owner's, 15:56Z: "select immobile, true. And now it has no movement. It's not affected by knockback.
   It doesn't have its own weight, and it never moves ever"): a body with im. Not Speed 0, which only can't move itself:
   a hit still pushes it (Nov 21 14:52Z, "zero speed = can't move itself") */
export const immobile = (o) => o.im === true;

/* the lobby's Walking speed: how much faster or slower than normal every duck walks. The zombies of Quacky Zombies and
   the computers there go by it too, so the zombies stay as fast next to the ducks as the owner set them */
const WALKS = { slow: 0.6, normal: 1, fast: 1.5 };
export const walkOf = (s, id, now) =>
  (WALKS[s && s.options && s.options.walk] || 1) *
  walkK(s, id) * // (id: a duck, as much slower as it's bigger: walkK)
  (now == null ? 1 : staggerOf(s, id, now)); // (now: just hit, a short stagger)
/* the stagger: a body just hit walks at STAGGER.k of its speed for STAGGER.ms (Dead Ducks Arcade's zombies, z.sg). A
   duck staggers only in a mode whose row says so (modes.js stagger: none yet; the owner's, Dec 2 08:50Z, "add the
   stagger and hide it after testing for future modes"): s.sg, when each duck's ends */
export const STAGGER = { ms: 300, k: 0.3 };
export const staggerK = (until, now) => (until > now ? STAGGER.k : 1);
export const staggers = (s) => !!modeOf(baseMode(s.options)).stagger;
export const staggerOf = (s, id, now) => staggerK((s.sg || {})[id], now);
/* duck id was just hit: its stagger starts (in a mode that has one) */
export function stagger(s, id, now) {
  if (staggers(s)) s.sg = { ...s.sg, [id]: Math.round(now + STAGGER.ms) };
}
/* the one push (the owner's, Nov 28 04:05Z, cmsg_01LTpp6fzv8sfYUR5KoHADKtBFSt5xGqKea6TT5ehvSw7H: "one physics rule
   for everything, by weight and stats"): a hit gives a push in world px, how far it moves a body of weight 1, and every
   body goes that over its weight (pushOn). A melee hit's: its weapon's knock (guns.js ARMS: a blunt hit hard, a knife
   almost nothing) times the swinger's weight, its Size, and its strength (strengthOf: adrenaline) (none: a thrown
   thing's, never the thrower's: 16:53Z). A blast's,
   o of its reach out (0 its middle, 1 its edge): sideways more the farther out (half as far at its middle as at its
   edge), and up higher the nearer the middle (h, duck sizes). A mode scales them (modes.js push; gamedefaults.js KNOCK otherwise). No bullet pushes (Nov 21
   17:48Z) */
const knockK = (s) => ({ ...KNOCK, ...modeOf(baseMode(s.options)).push });
/* strength (the owner's, Nov 29 23:08Z, cmsg_01LTpp6fzv8sfYUR5KoHADKt8ccL6FMLyVJWvbjkqYgpUL): one power number per
   duck, its own stat beside its weight and Size, so it can be set one day as its speed and vitality may be (that goes
   in here, from the host's own record, never a number a player's screen sends): 1, times 1 + ADRENALINE_STRENGTH while
   its adrenaline shot lasts (Dead Ducks Arcade's s.hang.l4ad: id: when it wears off). Everything that is its power
   reads it, as plain physics: the push its melee deals (times it), how far it walks another duck back (walkPush, times
   it), how much a gun's recoil throws its aim (heat.js: over it) and how much a held gun's dead weight drags its swing
   (guntuck.js: over it). Never its weight: what pushes it, its walk and its falls go by weightOf as ever */
const BASE_STRENGTH = 1;
export const strengthOf = (s, id, now) =>
  BASE_STRENGTH *
  (now != null && s && s.hang && ((s.hang.l4ad && s.hang.l4ad[id]) || 0) > now
    ? 1 + ADRENALINE_STRENGTH
    : 1);
export const meleePush = (s, by, w, now) =>
  ((ARMS[w] || ARMS.knife).knock || 0) *
  sizeOf(s, by) *
  strengthOf(s, by, now) *
  knockK(s).melee;
export const blastPush = (s, o) => ({
  px: (knockK(s).blast * (1 + o)) / 2,
  h: KNOCK.lift * (1 - o),
});
/* how far a push of px moves a body: a duck by its weight (weightOf), a zombie (alive or dead) 1, an immobile one never,
   a car WEIGHT.CAR */
const massOf = (s, kind, b) =>
  kind === "duck"
    ? weightOf(s, b)
    : kind === "car"
      ? WEIGHT.CAR
      : immobile(b)
        ? Infinity
        : 1;
export const pushOn = (s, kind, b, px) => pushTaken(px, massOf(s, kind, b));
/* the one knock up (the owner's, Dec 1 22:30Z: "Knocks in x, y and z ... it falls back with the one gravity"): a hit's
   lift h (duck sizes, how high it throws a body of weight 1) throws a body up as fast as the hit over its weight, so as
   high as that speed reaches against the one gravity: h over its weight squared (a car, 15 duck weights, 1/225 as
   high). It comes back down by the one gravity, up and down in airMs(its height). Every body: a duck (boardfire.js
   shove), a zombie (l4ddrules.js knockZ) and a car (carpush.js) */
export const liftOn = (s, kind, b, h) => {
  const w = massOf(s, kind, b);
  return w === Infinity || !(h > 0) ? 0 : h / (w * w);
};
export const airMs = (h) =>
  h > 0 ? Math.round(1000 * Math.sqrt((8 * h * DUCK) / GRAVITY)) : 0;
/* a body thrown h duck sizes high, t ms after it left: how high it is now (duck sizes), on the one gravity's arc */
export const hopAt = (h, t) => {
  const T = airMs(h),
    u = T ? t / T : 1;
  return u > 0 && u < 1 ? 4 * h * u * (1 - u) : 0;
};
/* walking into another duck (the owner's, Nov 29 23:08Z, cmsg_01LTpp6fzv8sfYUR5KoHADKt8ccL6FMLyVJWvbjkqYgpUL: 110%
   against 100% pushes it 10%): duck a's power is its Size times its strength (never its dead weight, which adds to no
   push it deals: 16:53Z), duck b's weight resists it (weightOf: its Size and its dead weight), and what's over goes by
   the ratio (pushTaken): of each step a takes into b, both go that share, 0.1 for 110% against 100%. Even or lighter:
   0, b holds a back as ever; a whole step at most. Every screen's walk asks this (world.js and game.js walkInto) */
export const walkPush = (s, a, b, now) => {
  const w = weightOf(s, b);
  return Math.max(
    0,
    Math.min(1, pushTaken(sizeOf(s, a) * strengthOf(s, a, now) - w, w)),
  );
};
/* the one loop: n steps from at ([x, y]); next(i, at) is step i's spot, ok(spot, at) says if the body can stand there,
   fix(spot) is where it's kept (a zombie's whole px). Returns where it stopped */
export function pushAlong(at, n, next, ok, fix = (q) => q) {
  for (let i = 1; i <= n; i++) {
    const q = next(i, at);
    if (!ok(q, at)) break;
    at = fix(q);
  }
  return at;
}
