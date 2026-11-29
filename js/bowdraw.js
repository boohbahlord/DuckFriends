/* ---------- held to charge: the bow, the swinging melees, a grenade cooked (K2b) ----------
   The owner's, Nov 21 17:48Z (the bow drawn, its meter: "it starts out as like a light red as the meter grows and
   becomes a dark red ... When it reaches max ... it flashes a little white"); Nov 28 20:30Z, 20:38Z and 23:20Z: the
   swinging melees charge as the bow draws, and both follow one rule, full after twice the weapon's own wait (CHARGE)
   and let go full a sure crit, which doubles it; a left button held fires or swings again and again as any weapon does.
   How: the press sends { t: "draw" } and the host keeps when it began and with what (s.draw { id: { t: ms, w } }); the
   release is the use, and the host counts the charge from its own clock, so every screen agrees and nobody can claim a
   longer one. An arrow carries its draw (dr, ms) to whatever it hits, a swing its charge. Why its own file: one rule for
   every mode (the boards, Sandbox, Hangout and Dead Ducks Arcade), and for my screen's meter. The right button (V, a
   phone's held attack stick) charges */
import { NADE, DRAW, CHARGE } from "./gamedefaults.js";
import { ARM_COOL } from "./armspeed.js";
import { now as clockNow } from "./clock.js";
/* a grenade is cooked while held: the press pulls its pin and its fuse runs from then (NADE: the director plan, Nov 28;
   on the maps, l4ddrules.js l4Use) */
export const cooks = (w) => w === "grenade";
/* the bow and the swinging melees charge (the right button, V, a phone's held attack stick), never the knife's stab
   or the thrown dagger (the owner's, Nov 28 20:38Z: "any swinging melee, not stabbing melee. For the wing"): full
   after CHARGE.TIMES its own wait between uses, and let go full, a sure crit (guns.js critOf); let go early, a plain
   one */
const CHARGES = ["bow", "hammer", "axe", "sword", "pan", "wing"];
export const charges = (w) => CHARGES.includes(w);
export const holds = (w) => cooks(w) || charges(w);
/* how long a press of w can count, ms: a grenade's fuse, a full charge */
export const drawMost = (w) =>
  cooks(w) ? NADE.FUSE : CHARGE.TIMES * (ARM_COOL[w] || 0);
/* w let go after dr ms of charge: full */
export const chargedFull = (w, dr) => charges(w) && (dr || 0) >= drawMost(w);
/* a grenade cooked dr ms, to its fuse's end: it goes off whatever its wait (it can't be put back; a slow Sandbox
   cooldown or the board's long one would lose it) */
export const cookedOut = (w, dr) => cooks(w) && (dr || 0) >= NADE.FUSE;
/* the host: duck id starts drawing (action { t: "draw", w }) */
export function act_draw({ state, s, a, now }) {
  if (!holds(a.w) || !s.pos || !s.pos[a.id]) return state;
  s.draw = { ...(s.draw || {}), [a.id]: { t: now, w: a.w } };
  return s;
}
/* duck id's draw begun with weapon w, or null (one begun with another weapon isn't w's: a bow drawn, then a grenade
   picked, pulls no pin) */
export const drawOf = (s, id, w) => {
  const d = s.draw && s.draw[id];
  return d && d.w === w ? d : null;
};
/* the host, at a move of duck id with w in hand (none: its wing): another weapon picked ends the draw, a cooking grenade
   put away, a charge or a drawn bow let go unused, so it is never kept for a later use (on the maps a grenade in hand
   isn't kept in s.pos, so the move's own w says what it holds) */
export function drawSwitched(s, id, w) {
  const d = s.draw && s.draw[id];
  if (!d || (w || "wing") === d.w) return false;
  const o = { ...s.draw };
  delete o[id];
  s.draw = o;
  return true;
}
/* the host, at the release (the use) of w: how long duck id drew it, 0 … most ms (0 with no draw of it begun), and the
   draw ends */
export function drawTaken(s, id, now, most, w) {
  if (!s.draw || s.draw[id] == null) return 0;
  const d0 = s.draw[id],
    d = { ...s.draw };
  delete d[id];
  s.draw = d;
  return w && d0.w !== w ? 0 : Math.max(0, Math.min(most, now - d0.t));
}
/* the host's beat, every mode alike: a grenade held to its fuse's end goes off in the hand. use(a) is the mode's own
   use of it ({ id, what, face }), which takes the draw, all of its fuse cooked (actplay.js act_use). One that can't go
   off (its duck down, the round over) ends too, never kept for later. True when one ended */
export function cookedOff(s, now, use) {
  let any = false;
  for (const id in s.draw || {}) {
    const d = s.draw[id];
    if (!cooks(d.w) || now - d.t < NADE.FUSE) continue;
    use({ id, what: d.w, face: 1 });
    if (s.draw && s.draw[id] === d) {
      const o = { ...s.draw };
      delete o[id];
      s.draw = o;
    }
    any = true;
  }
  return any;
}
/* an arrow drawn dr ms flies up to DRAW.FAST faster, at full */
export const drawFast = (dr) =>
  1 + DRAW.FAST * Math.min(1, (dr || 0) / drawMost("bow"));
/* my screen's meter (meters.js drawBar): when my draw began (the room's clock; gamehand.js sets it) and how long it can
   count (drawMost), and how far it is at now, 0 … 1 (-1: not drawing) */
let mine = null,
  most = 1,
  myW = "";
export const myDraw = (t0, full = 1, w = "") => {
  mine = t0;
  most = full;
  myW = w;
};
export const myDrawShare = (now) =>
  mine == null ? -1 : Math.max(0, Math.min(1, (now - mine) / most));
/* how much my screen shakes now for a swing I'm charging (fxmotion.js): CHARGE.SHAKE, more as it fills; 0 when not */
export const chargeShake = () => {
  const f = charges(myW) ? myDrawShare(clockNow()) : -1;
  return f < 0 ? 0 : CHARGE.SHAKE[0] + (CHARGE.SHAKE[1] - CHARGE.SHAKE[0]) * f;
};
