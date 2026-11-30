/* ---------- a gun's heat: the spread that grows as it fires (K2) ----------
   The owner's, Nov 21 17:25Z: "when you shoot a gun, the cursor expands, and in a mathematical relation or ratio ... the
   cone in which the bullets can land expands the more rapidly it is shot. And how rapidly is rapid is also based on a
   ratio of its fire rate ... the shakes get like just a little tiny bit smidgen worse, the more inaccurate it gets";
   17:48Z: "it's not that its size grows, it's that the little like outside of the Corsairs become expanded further out
   ... more contracted ... somewhat transparent ... as you shoot, those kind of move further away from the center";
   "The bow and the dagger doesn't have recoil because they're not guns ... the bow's accuracy changes"; 18:59Z: "Heat
   and recoil count up and down in decimals, never on or off". The plan in plain English
   (/mnt/project-files/adam/calibers.md, Spread):
   - each gun has a heat from 0 to 1; every shot adds the same HEAT.STEP, and the heat drains all the time, between
     shots too, by e^(-t / HEAT.TAU) (a leaky bucket: the owner's, Nov 28 21:20Z and 21:23Z,
     cmsg_01LTpp6fzv8sfYUR5KoHADKtUCYDgCZQRjVTE5ttFbtRNp, cmsg_01LTpp6fzv8sfYUR5KoHADKtHx9NTavWSswSdomk7Yv2cE: "it should also
     take that into account for the time in between shots in which I can't shoot"). Held at its top rate a gun settles
     where a shot adds what drains till the next: the MP5 full, the AK-47 about 77%, the M1911 45%, the Desert Eagle
     25%, the Barrett 16%. Only the fire rate's part works this way; how wide its cone is (its recoil score: caliber,
     weight, barrel, rate) is as it was. (It was 1.5 over its fire rate a shot, cooling only once it fired slower than
     its top rate: one Barrett shot was full heat);
   - a shot flies off its aim by up to its widest cone times the heat it found (none on the first shot): the widest cone
     is HEAT.CONE (15°, the owner's pick, Nov 22 13:02Z) for each point of its recoil score (guns.js recoilOf), the
     bow HEAT.BOW; the grenade launcher kicks but never spreads (the owner's pick, the same card), and the dagger and
     the grenades have no recoil, so they never change;
   - sprinting spreads it HEAT.RUN more (as the heat does, from the first shot);
   - my crosshair's four ticks sit close round its dot when cool, a little see-through, and move out with my heat and
     my aim's sway (crossTicks, pixel.js crossLevel); the gun's kick and my screen's shake grow by up to HEAT.SHAKE (30%) at full heat.
   Where it lives: s.heat { "id weapon": [heat, ms] } (the host's, so every screen draws the same), its heat just after
   the shot fired at ms. Why its own file: one rule for every mode's guns (the boards, Mad God Justin, Sandbox and Dead
   Ducks Arcade) and for what my screen shows of it */
import { ARMS, recoilOf } from "./guns.js";
import { strengthOf } from "./push.js";
import { crossLevel } from "./pixel.js";

const DEG = Math.PI / 180;
/* CONE and BUILD: 50% more scatter, built up 50% faster (the owner's, Nov 23 00:32Z: recoil "50% worse ... Maybe it can
   stack up a little bit faster too"; CONE was 15 degrees) */
const HEAT = {
  STEP: 0.1,
  TAU: 0.8, // (seconds: about 70% of the heat drains in a second)
  CONE: 22.5 * DEG,
  BOW: 6 * DEG,
  SHAKE: 0.3,
  TICKS: 4,
  RUN: 0.5, // (sprinting: half the widest cone more, from the first shot: the owner's, Nov 28 04:05Z)
};
/* the widest cone of weapon w, radians each way of its aim (0: it never spreads) */
const coneOf = (w) =>
  w === "bow" ? HEAT.BOW : w === "glauncher" ? 0 : recoilOf(w) * HEAT.CONE;
/* duck id's heat with weapon w at now, 0 … 1 */
function heatOf(s, id, w, now) {
  const e = s && s.heat && s.heat[id + " " + w];
  if (!e) return 0;
  return e[0] * Math.exp(-Math.max(0, now - e[1]) / 1000 / HEAT.TAU);
}
/* how wide it spreads now, 0 … 1: its heat, and HEAT.RUN more while duck id sprints (s.pos sp) */
const spreadOf = (s, id, w, now) =>
  Math.min(
    1,
    heatOf(s, id, w, now) +
      (s && s.pos && s.pos[id] && s.pos[id].sp ? HEAT.RUN : 0),
  ) * steady(s, id, now);
/* recoil control: the same kick moves a stronger duck's aim less, over its strength (push.js strengthOf: adrenaline's
   1.25 holds it to 0.8 of its spread, kick and shake) */
const steady = (s, id, now) => 1 / strengthOf(s, id, now);
/* duck id fires weapon w at now, n rounds (a burst's: all of them unless told): its aim [x, y] (in u: a board's units
   of one duck each way, as the board isn't square) turned by a roll within its cone at the heat it found, and its heat
   up by n over its fire rate. Weapons with no cone come back as they were, with no roll */
export function spreadAim(
  s,
  id,
  w,
  aim,
  now,
  n = ARMS[w]?.burst || 1,
  u = [1, 1],
) {
  const cone = coneOf(w);
  if (!cone || !aim) return aim;
  const h = heatOf(s, id, w, now),
    up = Math.min(1, h + HEAT.STEP * n),
    k = spreadOf(s, id, w, now);
  s.heat = { ...(s.heat || {}), [id + " " + w]: [+up.toFixed(3), now] };
  if (!k) return aim; // (the first shot goes where it's aimed, unless I'm sprinting)
  const a = (Math.random() * 2 - 1) * cone * k,
    x = aim[0] / u[0],
    y = aim[1] / u[1],
    [c, si] = [Math.cos(a), Math.sin(a)];
  return [(x * c - y * si) * u[0], (x * si + y * c) * u[1]];
}
/* how much more a shot of weapon w by duck id kicks and shakes, now: 1 … 1 + HEAT.SHAKE (less on adrenaline: steady) */
export const heatShake = (s, id, w, now) =>
  coneOf(w) && w !== "bow"
    ? (1 + HEAT.SHAKE * heatOf(s, id, w, now)) * steady(s, id, now)
    : 1;
/* my crosshair's ticks, 0 … HEAT.TICKS: as far out as a shot of weapon w may land off it, a share of its widest cone:
   its spread now, and sway, how far my aim sways either way now (rad: game.js swayNow, the same number that turns my
   gun; the owner's, Nov 30 04:07Z: the cursor grows walking, more sprinting). A weapon with no cone keeps them in */
export const crossTicks = (s, id, w, now, sway = 0) =>
  coneOf(w)
    ? Math.round(
        Math.min(1, spreadOf(s, id, w, now) + sway / coneOf(w)) * HEAT.TICKS,
      )
    : 0;
/* every frame (game.js): a weapon in my hand makes the mouse a crosshair over the board (owner Nov 16, css/app.css
   html.armed), its ticks out with crossTicks. arms: game.js' [id, weapon, pos, duck, mine] */
export function armedView(arms, s, now, sway = 0) {
  const mine = arms.find((a) => a[4]);
  document.documentElement.classList.toggle("armed", !!mine);
  crossLevel(mine ? crossTicks(s, mine[0], mine[1], now, sway) : 0);
}
