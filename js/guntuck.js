/* ---------- the gun tuck (the owner's, Nov 29 11:16Z to 19:14Z: cmsg_01LTpp6fzv8sfYUR5KoHADKtNagp6cxx6NdcyQWxtK4j6y,
   cmsg_01LTpp6fzv8sfYUR5KoHADKtPjLhJSv8FGw6nC92FDxKCL, cmsg_01LTpp6fzv8sfYUR5KoHADKtAjR5LV9CPyNkf9gv4Tbnr4,
   cmsg_01LTpp6fzv8sfYUR5KoHADKtSUu3MrXTD54koVJwWAQoGE) ----------
   I want a gun in a duck's hands to act like a real one, as other games do:
   - Its barrel up against a wall, or a zombie right at it, it's raised (tucked), the way the hammer rests.
   - Never while firing: only after TUCK.idle without a shot, and the button held down counts as firing, gaps too.
   - It can fire while it's up (the shot goes where it points: game.js tuckAim). It comes back down only once there's
     clear room for it: it looks at once, then comes down.
   - Dead weight: a heavier gun comes back down slower (less so for a stronger duck), and a longer one reaches the wall
     sooner.
   - Not tucked, the ducks and zombies against its barrel and the wing swipes knock it around; in a doorway it's knocked
     aside. It never stops its duck: nothing here ever blocks a step.
   Every mode, one place: game.js draws every held weapon and calls tuckFrame. Only how it's drawn and where my shot
   goes; the rules never see it. */
import { ARMS, DEAD_WEIGHT } from "./guns.js";

const TUCK = {
  idle: 1000, // ms without firing before it may tuck (the owner's "We'll say a second")
  lift: 70, // degrees up at full tuck (the hammer's rest, game.js SWUNG)
  upMs: 140, // ms to come all the way up, for a gun of no weight
  downMs: 110, // ms to come all the way down, for a gun of no weight
  perDw: 18, // how many times slower per 1 of dead weight (a light pistol 1.4, the LMG 3.7 times)
  near: 0.12, // duck lengths past the muzzle it already counts as against something
  spring: 60, // the knocked-around angle's pull back (1/s²)
  damp: 9, // and its damping (1/s)
  most: 40, // degrees it can be knocked aside at most
};
const DEG = Math.PI / 180;
const G = new Map(); // duck id -> { u: 0 … 1 tucked, n: knocked aside (rad), v: its speed, f: its last shot, t: last frame }

/* only guns tuck: a melee weapon swings, an item is no barrel */
export const tucks = (w) => !!ARMS[w] && ARMS[w].kind === "ranged";

/* duck id fired at `at` (a shot of its came in: the shot's own time, so its second counts from the shot, however late
   it reached my screen; a later one never goes back to an earlier) */
export function tuckFired(id, at) {
  const g = G.get(id);
  if (g) g.f = Math.max(g.f, at);
  else G.set(id, { u: 0, n: 0, v: 0, f: at, t: at });
}

/* does a barrel from (0, 0) at angle a, len px long, touch anything? B: the bodies around the hand, flat, 4 numbers
   each (x, y, r, 1 for a zombie); wall(x, y): is a wall at that spot. Gives 0 for nothing, 2 a wall, else the body's
   side: +1 on the barrel's left (screen), -1 its right; times 3 for a zombie. A wall or a zombie raises it (the
   owner's), so they count before a duck, which only knocks it */
function touch(a, len, B, wall) {
  const ux = Math.cos(a),
    uy = Math.sin(a);
  let duck = 0;
  for (let i = 0; i + 3 < B.length; i += 4) {
    const x = B[i],
      y = B[i + 1],
      r = B[i + 2],
      al = x * ux + y * uy,
      side = x * uy - y * ux; // (how far off the barrel's line)
    if (al > 0 && al < len + r && Math.abs(side) < r) {
      if (B[i + 3]) return side > 0 ? 3 : -3;
      duck = duck || (side > 0 ? 1 : -1);
    }
  }
  if (wall)
    for (let k = 1, n = Math.max(2, Math.ceil(len / 6)); k <= n; k++)
      if (wall((ux * len * k) / n, (uy * len * k) / n)) return 2;
  return duck;
}

/* one frame of duck id's gun w: its tuck and how far it's knocked aside. o: { now, ang (its aim on the screen), len (px
   from the hand to the muzzle), unit (a duck's size, px), left (facing left), held (my trigger down), str (its duck's
   strength: push.js strengthOf; it holds its gun steadier against a knock too), bodies (flat, as
   touch), wall, swipes: the swings near it now, flat, 3 numbers each (x, y, how hard) }. Gives the angle to add to the
   drawn gun (rad); tuckU(id) how far it's up */
const NONE = [];
export function tuckFrame(id, w, o) {
  let g = G.get(id);
  if (!g) G.set(id, (g = { u: 0, n: 0, v: 0, f: -1e9, t: o.now }));
  const dt = Math.min(0.1, Math.max(0, (o.now - g.t) / 1000));
  g.t = o.now;
  if (!tucks(w)) {
    g.u = g.n = g.v = 0;
    return 0;
  }
  if (o.held) g.f = o.now;
  const firing = o.now - g.f < TUCK.idle,
    dw = DEAD_WEIGHT[ARMS[w].dw] || 0,
    slow = 1 + (TUCK.perDw * dw) / (o.str || 1), // (a stronger duck swings the same gun quicker: push.js strengthOf)
    reach = o.len + TUCK.near * o.unit,
    down = touch(o.ang + g.n, reach, o.bodies || NONE, o.wall); // (the room it would need, down in its aim)
  /* up: only after a second without firing; down: once there's room (at once), whatever the trigger does */
  const blocked = down === 2 || Math.abs(down) === 3,
    to = blocked ? (firing ? g.u : 1) : 0,
    rate = (to > g.u ? TUCK.upMs * Math.sqrt(slow) : TUCK.downMs * slow) / 1000;
  g.u =
    to > g.u ? Math.min(to, g.u + dt / rate) : Math.max(to, g.u - dt / rate);
  /* knocked around (not tucked): a body at the barrel pushes it away from its side, a wall aside it to the open side
     (a doorway), a wing swipe near it by how hard; heavier, less. A spring brings it back */
  let push = 0;
  if (g.u < 0.5) {
    if (down && down !== 2)
      push += Math.sign(down) * 14; // (its side: away from it)
    else if (down === 2) {
      const l = touch(o.ang + g.n - 0.3, reach, NONE, o.wall),
        r = touch(o.ang + g.n + 0.3, reach, NONE, o.wall);
      push += l && !r ? 10 : r && !l ? -10 : 0; // (turned toward the side that's open)
    }
    const S = o.swipes || NONE;
    for (let i = 0; i + 2 < S.length; i += 3) {
      const side = S[i] * Math.sin(o.ang) - S[i + 1] * Math.cos(o.ang);
      push += (side > 0 ? 1 : -1) * S[i + 2] * 30; // (away from where it came from)
    }
  }
  g.v +=
    (push / (1 + TUCK.perDw * dw) / (o.str || 1) -
      TUCK.spring * g.n -
      TUCK.damp * g.v) *
    dt;
  g.n = Math.max(-TUCK.most * DEG, Math.min(TUCK.most * DEG, g.n + g.v * dt));
  return (o.left ? 1 : -1) * TUCK.lift * DEG * ease(g.u) + g.n; // (up over the top, as the hammer: mirrored facing left)
}
/* how far duck id's gun is up now: 0 down, 1 all the way */
export const tuckU = (id) => (G.get(id) || { u: 0 }).u;
const ease = (u) => u * u * (3 - 2 * u);

/* duck id's gun put away: down and still, its last shot kept (a quick swap never makes it tuck) */
export function tuckRest(id) {
  const g = G.get(id);
  if (g) g.u = g.n = g.v = 0;
}

/* forget a duck gone from the board */
export const tuckGone = (id) => G.delete(id);
