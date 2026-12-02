/* ---------- Dead Ducks Arcade: what lies on the ground, and E that takes it (K16) ----------
   The owner's, Nov 21 18:27Z: "there's a 0.01% chance that a zombie drops a weapon. And we can make it a 0.01%
   additional chance they drop certain items. What items they drop or what weapons they drop are based on the slot's
   chances"; "You only pick them up by clicking E / Same for any loot on the ground now".
   - Every zombie a duck kills may leave a weapon (KILL.ARM) or an item (KILL.ITEM), picked from the bags a merchant's
     stock comes from (l4ddrules.js BAGS): a weapon from the special and weapon bags by their odds, an item from the item bag.
   - It lies where it fell among the other drops (s.hang.l4dr: { n, k, x, y, until }, here k "arm" and w what it is)
     and fades as they do.
   - A weapon or an item is taken only with E, near enough (lootAt; l4ddrules.js pickLoot); a special drop (Max Ammo, Nuke
     ...) by walking over it (the owner's, Nov 28: l4ddrules.js dropTick).
     Computers press E too when they stand on one (bots.js). */
import { anyOf } from "./random.js";
import { nearH } from "./heights.js";
export const KILL = { ARM: 0.0001, ITEM: 0.0001 };
export const REACH = 70; // world px: how near E takes one (and how near a Sandbox orb is walked over, l4ddrules.js DROP.REACH)
/* what a zombie just killed leaves (bags: SLOT_BAGS and WEAPON_BAGS): a weapon, an item or "" (one roll for both) */
export function killLoot(bags) {
  const r = Math.random();
  if (r >= KILL.ARM + KILL.ITEM) return "";
  return bagLoot(bags, r >= KILL.ARM);
}
/* one thing from the bags: an item (item true), else a weapon from the special and weapon bags by their odds; item left
   out, an item as often as a merchant's bags give one (odds.item: the supply crate, l4ddrules.js crateTick) */
export function bagLoot(
  { odds, slot, weapon },
  item = Math.random() < odds.item,
) {
  if (item) return anyOf(slot.item);
  if (Math.random() < odds.special) return anyOf(slot.special);
  return anyOf(weapon[anyOf(Object.keys(weapon))]); // (each weapon bag as likely)
}
/* drop k (w: the weapon or item it is; more: anything else it carries) lies at (x, y) in world px until `until`; n:
   its number, when it fell, never two the same (the screens key the drops by it) */
export function layDrop(s, k, x, y, n, until, w = "", more = {}) {
  const all = s.hang.l4dr || [];
  while (all.some((d) => d.n === n)) n += 0.01;
  s.hang.l4dr = [
    ...all,
    {
      n,
      k,
      ...(w ? { w } : {}),
      ...more,
      x: Math.round(x),
      y: Math.round(y),
      until,
    },
  ];
}
/* the nearest drop E takes from (x, y) in world px, feet z up (on its floor: one on a roof isn't taken from under it),
   or null */
export function lootAt(s, x, y, now, z = 0) {
  let best = null,
    bd = REACH;
  for (const d of (s.hang && s.hang.l4dr) || []) {
    const e = Math.hypot(d.x - x, d.y - y);
    if (now < d.until && e < bd && nearH(z, d.z || 0)) [best, bd] = [d, e];
  }
  return best;
}
