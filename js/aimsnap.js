/* my shot goes where I point, from any height (the owner's, Nov 28 21:10Z, cmsg_01LTpp6fzv8sfYUR5KoHADKtL1GGtx6Ev8VzE1gjTzD4vk:
   "I stood on ... the hood of a car ... I could see my bullets pass over them ... It's a principle that applies to any
   situation based on the elevations"). A shot flies along the floor plan from my feet (l4ddrules.js), but the screen
   draws everything up by its height, so a line from my duck as drawn to the mouse is off by the height between us: from
   a car's hood (half an elevation) it passed a whole half elevation beside a zombie on the ground. When the mouse is on
   a zombie, I aim from my feet to its feet on the floor plan (both drawn at its height, so the line between them is the
   floor plan's), and the shot goes through it; elsewhere the aim stays as it was. The front-most zombie under the mouse
   wins, as it's the one drawn on top */
import { zombiesOf } from "./zombies.js";
import { zOf } from "./heights.js";
import { W, H } from "./hangout/layout.js";
import { DUCK } from "./hangout/layoutbase.js";

/* the zombie drawn under (px, py) (place: the world's, board spot and height → the screen), as { x, y, z }: its board
   spot (0 … 1) and its feet's height; null: none */
export function aimTarget(s, place, px, py) {
  let best = null;
  for (const z of zombiesOf(s)) {
    if (z.st === 3) continue; // (a body lying there)
    const h = zOf(z, "zombie"),
      p = { x: z.x / W, y: z.y / H },
      feet = place(p, h),
      tall = feet.top - place(p, h + DUCK).top;
    if (
      Math.abs(px - feet.left) > tall * 0.45 ||
      py > feet.top + tall * 0.1 ||
      py < feet.top - tall
    )
      continue;
    if (!best || z.y > best.y * H) best = { ...p, z: h };
  }
  return best;
}
/* the aim from my spot me (board, 0 … 1) to target t, as a screen line between the two at t's height */
export function aimLine(place, me, t) {
  const a = place(me, t.z),
    b = place(t, t.z);
  return [b.left - a.left, b.top - a.top];
}
