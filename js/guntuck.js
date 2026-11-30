/* ---------- the gun tuck (the owner's, Nov 29 11:16Z to 19:14Z: cmsg_01LTpp6fzv8sfYUR5KoHADKtNagp6cxx6NdcyQWxtK4j6y,
   cmsg_01LTpp6fzv8sfYUR5KoHADKtPjLhJSv8FGw6nC92FDxKCL, cmsg_01LTpp6fzv8sfYUR5KoHADKtAjR5LV9CPyNkf9gv4Tbnr4,
   cmsg_01LTpp6fzv8sfYUR5KoHADKtSUu3MrXTD54koVJwWAQoGE; redone Nov 30 06:52Z and 06:57Z,
   cmsg_01LTpp6fzv8sfYUR5KoHADKtDFRcLZmAzyMjyxAsy1R8wo, cmsg_01LTpp6fzv8sfYUR5KoHADKtJY4Bb63jwjTB9eHCQpf9BQ) ----------
   I want a gun in a duck's hands to act like a real one, as top-down games do, never tipped "up" (from above, up is
   only the screen's north, whichever way the duck faces):
   - Its barrel up against a wall or a body, it slides back along its own aim toward the duck, as far as the wall is in
     the way, but only so far (TUCK.back: a pistol comes in to the chest, a rifle's stock stays at the shoulder). Its
     muzzle goes with it, so its shots, flash and laser leave from there and never from inside a wall.
   - Still up against it at that limit, it starts to turn aside, a flow and never a snap, and goes on only while it's
     still pressed: away from the surface, by the vectors. Its aim against the way the surface faces (a north wall
     with the aim a little north-east turns it right, a little north-west left); dead on (within TUCK.tie), a true
     50-50, the same on every screen. Not while firing: only after TUCK.idle without a shot (the button held counts as firing).
   - Clear again it comes back; it turns back once its aim is clear. Dead weight: a heavier gun moves slower (less so
     for a stronger duck). Wing swipes near it knock it around. It never stops its duck: nothing here blocks a step.
   Every mode, one place: game.js draws every held weapon and calls tuckFrame. Only how it's drawn and where my shot
   goes; the rules never see it. */
import { ARMS, DEAD_WEIGHT } from "./guns.js";

const TUCK = {
  idle: 1000, // ms without firing before it may turn aside (the owner's "We'll say a second")
  backMs: 110, // ms to slide all the way back (or out), for a gun of no weight
  perDw: 18, // how many times slower per 1 of dead weight (a light pistol 1.4, the LMG 3.7 times)
  near: 0.12, // duck lengths past the muzzle it already counts as against something
  back: { light: 0.5, medium: 0.35, rifle: 0.25, heavy: 0.2 }, // the share of its length it slides back at most, by its dead weight's group (guns.js DW_GROUPS)
  turn: 12, // how hard it's turned aside, pressed past its slide back (1/s²)
  probe: 0.15, // rad either side of its aim: which way the surface faces
  tie: 0.01, // degrees: an aim nearer dead on than this is a tie, a coin (the owner's, Nov 30 07:00Z)
  spring: 60, // the turned angle's pull back (1/s²)
  damp: 9, // and its damping (1/s)
  most: 80, // degrees it can turn aside at most
};
const DEG = Math.PI / 180;
const G = new Map(); // duck id -> { b: slid back (px), n: turned aside (rad), v: its speed, s: the way it turns (1 right, -1 left, 0 not yet), f: its last shot, t: last frame }

/* only guns tuck: a melee weapon swings, an item is no barrel */
export const tucks = (w) => !!ARMS[w] && ARMS[w].kind === "ranged";

/* duck id fired at `at` (a shot of its came in: the shot's own time, so its second counts from the shot, however late
   it reached my screen; a later one never goes back to an earlier) */
export function tuckFired(id, at) {
  const g = G.get(id);
  if (g) g.f = Math.max(g.f, at);
  else G.set(id, { b: 0, n: 0, v: 0, s: 0, f: at, t: at });
}

/* how far along a barrel from (0, 0) at angle a, len px long, the first thing it touches is (px), or Infinity. B: the
   bodies around the hand, flat, 4 numbers each (x, y, r, 1 for a zombie); wall(x, y): is a wall at that spot */
function hitAt(a, len, B, wall) {
  const ux = Math.cos(a),
    uy = Math.sin(a);
  let h = Infinity;
  for (let i = 0; i + 3 < B.length; i += 4) {
    const x = B[i],
      y = B[i + 1],
      r = B[i + 2],
      al = x * ux + y * uy,
      side = x * uy - y * ux; // (how far off the barrel's line)
    if (al > 0 && Math.abs(side) < r)
      h = Math.min(h, Math.max(0, al - Math.sqrt(r * r - side * side)));
  }
  if (wall)
    for (let k = 1, n = Math.max(2, Math.ceil(len / 6)); k <= n; k++) {
      let d = (len * k) / n;
      if (d >= h) break;
      if (!wall(ux * d, uy * d)) continue;
      let lo = (len * (k - 1)) / n; // (then to a ten-thousandth of a px: the wall's face, for its normal)
      for (let j = 0; j < 16; j++) {
        const m = (lo + d) / 2;
        if (wall(ux * m, uy * m)) d = m;
        else lo = m;
      }
      return d;
    }
  return h;
}
/* which way a barrel at angle a, pressed into something l and r px off either side of it (TUCK.probe), turns away:
   the signed angle between its aim and the face's normal (the owner's, Nov 30 07:00Z: the vectors decide, a north
   wall with the aim a little north-east turns it right). The face runs through the two points it touches there. Off
   one side clear: that way. Within TUCK.tie of dead on: coin (0 … 1), heads right */
function sideOf(a, l, r, coin) {
  if (l === Infinity || r === Infinity)
    return r > l ? 1 : l > r ? -1 : coin < 0.5 ? -1 : 1;
  const al = a - TUCK.probe,
    ar = a + TUCK.probe,
    tx = r * Math.cos(ar) - l * Math.cos(al),
    ty = r * Math.sin(ar) - l * Math.sin(al), // (along its face)
    ux = Math.cos(a),
    uy = Math.sin(a);
  let nx = -ty,
    ny = tx; // (its normal, into it: the way the barrel points)
  if (nx * ux + ny * uy < 0) [nx, ny] = [-nx, -ny];
  const th = Math.atan2(nx * uy - ny * ux, nx * ux + ny * uy); // (+: the aim clockwise of it)
  return Math.abs(th) < TUCK.tie * DEG ? (coin < 0.5 ? -1 : 1) : Math.sign(th);
}

/* one frame of duck id's gun w: how far it's slid back and turned aside. o: { now, ang (its aim on the screen), len
   (px from the hand to the muzzle), unit (a duck's size, px), coin (0 … 1, the same on every screen, new each tie: a tie's way),
   held (my trigger down), str (its duck's strength: push.js strengthOf), bodies (flat, as hitAt), wall, swipes: the
   swings near it now, flat, 3 numbers each (x, y, how hard) }. Gives the angle to add to the drawn gun (rad); tuckBack(id) how far back it is */
const NONE = [];
export function tuckFrame(id, w, o) {
  let g = G.get(id);
  if (!g) G.set(id, (g = { b: 0, n: 0, v: 0, s: 0, f: -1e9, t: o.now }));
  const dt = Math.min(0.1, Math.max(0, (o.now - g.t) / 1000));
  g.t = o.now;
  if (!tucks(w)) {
    g.b = g.n = g.v = 0;
    return 0;
  }
  if (o.held) g.f = o.now;
  const firing = o.now - g.f < TUCK.idle,
    dw = DEAD_WEIGHT[ARMS[w].dw] || 0,
    slow = 1 + (TUCK.perDw * dw) / (o.str || 1), // (a stronger duck moves the same gun quicker: push.js strengthOf)
    B = o.bodies || NONE,
    reach = o.len + TUCK.near * o.unit,
    most = (TUCK.back[ARMS[w].dw] || TUCK.back.rifle) * o.len,
    a = o.ang + g.n,
    over = reach - hitAt(a, reach, B, o.wall), // (how far into what's in front of it it would be)
    to = Math.max(0, Math.min(most, over)),
    step = ((most / (TUCK.backMs * slow)) * 1000 || 0) * dt;
  /* back along its aim as far as what's in front of it is in the way, up to most; out again as it clears */
  g.b = to > g.b ? Math.min(to, g.b + step) : Math.max(to, g.b - step);
  /* still pressed at its limit: turned aside, away from the surface (sideOf) */
  let push = 0;
  if (over > most && !firing) {
    g.s ||= sideOf(
      a,
      hitAt(a - TUCK.probe, reach, B, o.wall),
      hitAt(a + TUCK.probe, reach, B, o.wall),
      o.coin,
    ); // (the way it took, kept while it's pressed)
    push = g.s * TUCK.turn;
  } else g.s = 0;
  /* turned and clear: it turns back once its own aim is clear (else it holds where it fits) */
  const home =
    !push && g.n && reach - hitAt(o.ang, reach, B, o.wall) <= most
      ? TUCK.spring * g.n
      : 0;
  const S = o.swipes || NONE;
  for (let i = 0; i + 2 < S.length; i += 3) {
    const side = S[i] * Math.sin(o.ang) - S[i + 1] * Math.cos(o.ang);
    push += (side > 0 ? 1 : -1) * S[i + 2] * 30; // (away from where it came from)
  }
  g.v += (push / slow - home - TUCK.damp * g.v) * dt;
  g.n = Math.max(-TUCK.most * DEG, Math.min(TUCK.most * DEG, g.n + g.v * dt));
  return g.n;
}
/* how far duck id's gun is slid back now (px) */
export const tuckBack = (id) => (G.get(id) || { b: 0 }).b;

/* duck id's gun put away: down and still, its last shot kept (a quick swap never makes it tuck) */
export function tuckRest(id) {
  const g = G.get(id);
  if (g) g.b = g.n = g.v = 0;
}

/* forget a duck gone from the board */
export const tuckGone = (id) => G.delete(id);
