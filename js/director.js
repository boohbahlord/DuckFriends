/* ---------- the director: how Dead Ducks Arcade measures the team (the owner approved it, Nov 28,
   cmsg_01LTpp6fzv8sfYUR5KoHADKtBFSt5xGqKea6TT5ehvSw7H; Left 4 Dead's director in small) ----------
   Each duck: its health (HP over its most HP), its ammo (the average over its guns of rounds left over their most, an
   melee, items and grenades left out) and whether it can afford a refill (the merchants sell no ammo,
   so: the cheapest gun they sell, which comes full, at today's price). Help (the crate, bandages, the merchant) reads
   the ducks doing badly; pressure (specials, more walkers) reads the team, and never presses while any duck is low on
   health. Numbers: gamedefaults.js */
import { DIRECTOR } from "./gamedefaults.js";
import { kindOf, dpsOf, ARMS } from "./guns.js";
import { fullAmmo } from "./ammo.js";
import { isSb } from "./sandboxrules.js";
import {
  players,
  isWild,
  kitOf,
  l4Hp,
  maxHp,
  ptsOf,
  stockPrice,
  MERCH,
} from "./l4ddrules.js";

/* what a duck's unused medkits and bandages would bring its HP to, never over its most (Safe Keeping left out) */
function healed(kit, hp, most) {
  const left = (w) =>
    (((kit.am || {})[w] || [0])[0] || 0) * +kit.sl.includes(w);
  if (left("medkit")) return most;
  const B = ARMS.bandage;
  for (let n = left("bandage"); n > 0 && hp < most; n--)
    hp = Math.min(most, hp + Math.max(B.least, (most - hp) * B.heal));
  return hp;
}
/* duck id: { id, hp, ammo (0 to 1), rich (it can afford a refill), share (the round's zombies for it: countFor) }, or
   null when it has no HP to read. Its share (the owner approved, Nov 29 02:50Z): its health (with its unused medkits and
   bandages) times the square root of its firepower (every gun it has, each one's damage a second over the PPK's times
   the share of its ammo left; melee never counts), kept to DIRECTOR.SHARE */
function duckState(s, id) {
  const hp = l4Hp(s, id),
    kit = kitOf(s, id);
  if (hp < 0 || !kit) return null;
  const guns = (kit.sl || []).filter((w) => kindOf(w) === "ranged"),
    share = (w) => {
      const f = fullAmmo(w),
        [m, r] = (kit.am || {})[w] || [0, 0];
      return f ? Math.min(1, (m + r) / (f[0] + f[1] || 1)) : 1;
    };
  const most = maxHp(s, id) || 1,
    fire = guns.reduce((t, w) => t + (dpsOf(w) / PPK_DPS) * share(w), 0),
    S = (healed(kit, Math.max(0, hp), most) / most) * Math.sqrt(fire);
  return {
    share: Math.min(DIRECTOR.SHARE[1], Math.max(DIRECTOR.SHARE[0], S)),
    id,
    hp: Math.max(0, hp) / (maxHp(s, id) || 1),
    ammo: guns.length
      ? guns.reduce((t, w) => t + share(w), 0) / guns.length
      : 1,
    rich:
      ptsOf(s, id) >= stockPrice(s, Math.min(MERCH.BOW, MERCH.PRICES.plain)),
  };
}
const PPK_DPS = dpsOf("ppk");
/* the zombies in round r (DIRECTOR.Z): one duck's times players^DIRECTOR.TEAM, times the ducks' shares' average; with
   no duck to read, one duck's */
export const perDuck = (r) =>
  Math.min(DIRECTOR.Z.MOST, DIRECTOR.Z.FIRST + DIRECTOR.Z.STEP * (r - 1));
export function zombiesFor(s, r) {
  const ds = ducks(s);
  return ds.length
    ? Math.round(
        perDuck(r) *
          Math.pow(ds.length, DIRECTOR.TEAM) *
          (ds.reduce((t, d) => t + d.share, 0) / ds.length),
      )
    : perDuck(r);
}
/* a spike may come (DIRECTOR.SPIKE): every duck's share over S and none low on health */
export const spikeOk = (s) => {
  const ds = ducks(s);
  return (
    !!ds.length && ds.every((d) => d.share > DIRECTOR.SPIKE.S && !lowHp(d))
  );
};
/* a rest: between rounds (End turn's wait) and the "Round N" before its zombies come; the painkiller's fade and the
   adrenaline shot's clock stop in it, and a zombie's swipe does DIRECTOR.REST_CLAW of its damage. Never in Sandbox: its
   rest never ends */
export const resting = (s, now) => {
  const L = s.hang && s.hang.l4;
  return !!L && !isSb(s) && (!!L.wait || now < (L.t0 || 0));
};
/* every player's duck (not the wild Justin's) */
export const ducks = (s) =>
  players(s)
    .filter((id) => !isWild(s, id))
    .map((id) => duckState(s, id))
    .filter(Boolean);
export const lowHp = (d) => d.hp < DIRECTOR.HP_LOW;
const lowAmmo = (d) => d.ammo < DIRECTOR.AMMO_LOW;
/* a supply crate is called for: some duck low on ammo that can't afford a refill (l4ddrules.js crateCome) */
export const needsCrate = (s) => ducks(s).some((d) => lowAmmo(d) && !d.rich);
/* how hard the director may press (pressure: the walkers' pace), 0 to 1: the team's average of health and ammo, never
   over the middle while any duck is low on health */
export function pressure(s) {
  const ds = ducks(s);
  if (!ds.length) return 0.5;
  const k = ds.reduce((t, d) => t + (d.hp + d.ammo) / 2, 0) / ds.length;
  return ds.some(lowHp) ? Math.min(0.5, k) : k;
}
/* doing badly: low on health or on ammo */
export const badly = (d) => lowHp(d) || lowAmmo(d);
/* for pressure: the team doing well (its average health and ammo high, and no duck low on health): the Flyer and the
   Giant come more often (zombies.js specialTick) */
export function doingWell(s) {
  const all = ducks(s);
  if (!all.length || all.some(lowHp)) return false;
  const avg = (k) => all.reduce((t, d) => t + d[k], 0) / all.length;
  return avg("hp") > DIRECTOR.WELL.hp && avg("ammo") > DIRECTOR.WELL.ammo;
}
/* the share of the ducks doing badly, 0 to 1 (armored zombies come fewer by it: zombies.js armorRoll) */
export function badShare(s) {
  const all = ducks(s);
  return all.length ? all.filter(badly).length / all.length : 0;
}
