/* ---------- the bow, drawn to shoot (K2b) ----------
   The owner's, Nov 21 17:48Z: "You don't auto-shoot the bow anymore. You only pull it back to shoot ... its crit chance
   is based off of its time to shoot. And you can draw it back further to do more damage ... every 1/2 second that it's
   pulled back, it does a guarantee of +1 damage ... it checks every like 1/10 of a second ... it shows that in your
   cooldown meter where you like have things like reload ... it starts out as like a light red as the meter grows and
   becomes a dark red ... When it reaches max ... it flashes a little white"; 18:05Z: full draw 2.5 s, a sure crit at
   full, before that 25% for each second drawn; 18:16Z: the arrow flies up to 40% faster at full draw. The plan in plain
   English: /mnt/project-files/adam/calibers.md, The bow.
   How: the press sends { t: "draw" } and the host keeps when it began and with what (s.draw { id: { t: ms, w } }); the
   release is the use, and
   the host counts the draw from its own clock, so every screen agrees and nobody can claim a longer one. The arrow
   carries its draw (dr, ms) to whatever it hits. Why its own file: one rule for every mode's bow (the boards, Mad God
   Justin, Sandbox, Hangout and Dead Ducks Arcade), and for my screen's meter. The director plan, Nov 28: a click shoots
   at once, undrawn; the right button (V, a phone's held attack stick) draws it, in half the time (DRAW) */
import { NADE, DRAW, CHARGE } from "./gamedefaults.js";
import { ARM_COOL } from "./armspeed.js";
import { now as clockNow } from "./clock.js";
/* does weapon w shoot only when drawn and let go? The bow; and a grenade, cooked while held: the press pulls its pin and
   its fuse runs from then (NADE: the director plan, Nov 28; on the maps, l4ddrules.js l4Use) */
export const cooks = (w) => w === "grenade";
export const draws = (w) => w === "bow" || cooks(w);
/* the swinging melees, charged the way the bow is drawn (the right button, V, a phone's held attack stick), never the
   knife's stab or the thrown dagger (the owner's, Nov 28 20:38Z: "any swinging melee, not stabbing melee. For the
   wing"): full after CHARGE.TIMES its own wait between swings, and let go full, a sure crit (guns.js critOf); let go
   early, a plain swing */
const SWINGS = ["hammer", "axe", "sword", "pan", "wing"];
export const charges = (w) => SWINGS.includes(w);
export const holds = (w) => draws(w) || charges(w);
/* how long a press of w can count, ms: the bow's full draw, a grenade's fuse, a swing's full charge */
export const drawMost = (w) =>
  cooks(w) ? NADE.FUSE : charges(w) ? CHARGE.TIMES * ARM_COOL[w] : DRAW.FULL;
/* a swing let go after dr ms of charge: full */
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
/* the host, at a move of duck id with w in hand: another weapon picked puts a cooking grenade away (its draw ends; on the
   maps a grenade in hand isn't kept in s.pos, so the move's own w says what it holds) */
export function drawSwitched(s, id, w) {
  const d = s.draw && s.draw[id];
  if (!d || !cooks(d.w) || w === d.w) return false;
  const o = { ...s.draw };
  delete o[id];
  s.draw = o;
  return true;
}
/* the host, at the release (the use) of w: how long duck id drew it, 0 … most ms (0 with no draw of it begun), and the
   draw ends */
export function drawTaken(s, id, now, most = DRAW.FULL, w) {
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
/* what a draw of dr ms adds: damage (+0.2 each whole step, up to +5), its crit chance (sure at full) and the arrow's
   speed (up to 40% faster): DRAW */
export const drawDmg = (dr) =>
  Math.round(Math.floor((dr || 0) / DRAW.STEP) * DRAW.PER_STEP * 100) / 100;
export const drawCrit = (dr) =>
  (dr || 0) >= DRAW.FULL ? 1 : (DRAW.CRIT * (dr || 0)) / 1000;
export const drawFast = (dr) => 1 + (DRAW.FAST * (dr || 0)) / DRAW.FULL;
/* my screen's meter (meters.js drawBar): when my draw began (the room's clock; gamehand.js sets it) and how long it can
   count (drawMost), and how far it is at now, 0 … 1 (-1: not drawing) */
let mine = null,
  most = DRAW.FULL,
  myW = "";
export const myDraw = (t0, full = DRAW.FULL, w = "") => {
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
