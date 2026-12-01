/* ---------- the rules of Quacky Zombies ----------
   A zombie mode on Duck Cabin (the owner's, Nov 3). The power is cut and the outside can't be reached: only the cabin
   and the deck (the owner's balcony) are played on. Slow green ducks with X eyes come in at the front door, up the
   deck's stairs (boarded at the top) and through holes in the walls, round after round without end, each after the
   nearest duck by walking distance. Everyone has 3 HP, the knife, the pistol, the bow and 2 grenades; a duck at 0 HP is
   down until a teammate holds E by it for 10 seconds, or it bleeds out and walks as a ghost until the next round. The
   game ends when nobody is left standing. The host runs it all (this file); every screen draws it (l4dd.js).
   Points (the owner's): 50 to start, 5 for each point of damage to a zombie, 25 for a headshot (a crit that kills), 10
   for each board put up (50 a round at most). They buy upgrades and weapons from the merchants. Each duck has five
   slots: one melee, two ranged, one special and the grenades.

   It is Duck Cabin's world (rules.js' isHang is true for it too), with only the activities it keeps (keepOnly below),
   and its own rule 'l4'. s.hang, each key online as its own string (so the zombies walking never send the boards again):
     l4   { r: round, t0: when its zombies start coming (the round's "Round N" shows BREAK before), n: zombies in it,
            made: how many came so far, owe: the next horde's, gathering, os: lone ones owed (comeIn), hz: the next horde's size, acc, sec: the spawning's clock, next:
            the next zombie's number, over: { at, r } once nobody is standing, bp: { "id opening": points for boards there this round } }
     zp   [i, x, y, k, i, x, y, k, …]: every zombie's spot in world px (whole numbers) and k = hp · 16 + st (st 0 coming,
          1 tearing the boards, 4 climbing in, 2 in, 3 dead; Downpour: 5 over the fence, 6 up a wall onto a roof, 7 on a
          roof, 8 jumping onto the canopy), sent every heartbeat
     zs   { i: [a, dir] }: a zombie's last swipe (ms since t0) and its way (1/100 radians), only for one that swiped
     (the host keeps the rest to itself, in s.hidden, which never goes online: l4z { i: [n, d, { cm, k, fl, wp, j }] }, n since when it's at a
     duck (0: not), d its tear clock (st 1) or when it died (st 3); l4tk its last heartbeat)
     zw   { i: "B3c1…" }: the wounds hits left on a zombie, two letters each (wound(), wounds.js hitsOf)
     zl   { i: [max hp, speed (px a second at the Normal Walking speed), opening, size, build, hat, outfit] }: set once, when it comes
     brd  { opening: boards up, 0 … BOARDS }
     l4p  { id: { hp, at (its last hit or heal), dn (down: bleeds out then), rv: { by, at } (being revived), gh (a ghost
          this round) } }
     l4a  { id: { sl: [melee, ranged, ranged, special] (weapon ids, "" for an empty slot), am: { weapon: [in the
          magazine (or all of it, without one), the rest] }, rl: when a reload ends (0: none), rw: the weapon reloading,
          g: grenades, u: { weapon: when last used } } }
     l4pt { id: points }
     l4u  { id: { acc, as, hp, sp, rl } }: the upgrades bought (accuracy, attack speed, max HP, speed, faster reload)
     l4b  { id: { o, at } }: who is boarding up which opening, since when (one more board each BOARD_MS)
     l4f  { id: 1 }: flashlights switched off (key 0; nothing else happens, it's only a choice)
     l4k  [{ by, w, dx, dy, t, hit }]: melee weapons mid-swing (each hurts a zombie once, only for its swing's ms) */
import { OFF_EYE } from "./faces.js";
import {
  GATE_BREEDS,
  waiting,
  heldBack,
  roundsOf,
  afterShots,
  shotKind,
  coneOf,
  roundAt,
  flyShots,
  nadeAim,
  throwSpeed,
  swingOn,
  swinging,
  swingMisses,
} from "./weaponuse.js";
import {
  ARMS,
  kindOf,
  GUN_NAMES,
  WEAPONS,
  armDmg,
  critOf,
  START_WEAR,
  PISTOLS,
} from "./guns.js";
import { fullAmmo, infAmmo, fire, reloadTo, refill, reloadMs } from "./ammo.js";
import { JUMP, jumpDodges } from "./jump.js";
import {
  SPRINT as GAME_SPRINT,
  POCKET_CHANGE,
  ZOMBIE_GRACE,
  DIRECTOR,
  NADE,
  ZOMBIE_ROOM,
  MACHINE_CLEAR,
  SPAWN,
} from "./gamedefaults.js";
import { hpHeal, hpHurt, hundredths, hpBreed, regenOf } from "./hpmath.js";
import {
  baseMode,
  isSb,
  sbPlayerSpot,
  SB_BACK_MS,
  sbRule,
  sbZombieWall,
  sbItemMods,
} from "./sandboxrules.js";
import { godOn, godHas } from "./sbgod.js";

import { rule, keepOnly } from "./hangout/registry.js";
import {
  W,
  H,
  CABIN,
  DECK,
  STAIRS,
  inCabin,
  inDeck,
  heightAt,
  slabBetween,
  whereIn,
  standable,
  setTornDown,
  solidsAt,
  setCrateBlock,
  onPlatform,
  BJ,
  layoutRev,
  wetK,
  layoutVariant,
  deckAt,
  floorH,
} from "./hangout/layout.js";
import * as GS from "./hangout/stationmap.js";
import { daggerZ, inWorld, FASTER, shareOf, say, shovePx } from "./rules.js";
import { JUSTIN, ETHAN, jerseyOf } from "./hangout/npcart.js";
import {
  MERCHANTS,
  CRIM_NAMES,
  merchantById,
  merchantLook,
} from "./merchants.js";
import { seenBy, crowdSide, apart } from "./crowd.js";
import { linesOf } from "./merchantlines.js";
import { invuln } from "./hangout/death.js";
import { kitSlots, gunSlotFor, ITEM_SLOTS, SECONDARY } from "./kitslots.js";
import { drawFast, cookedOut } from "./bowdraw.js";
import {
  hOk,
  hLock,
  shotIn,
  aimSlope,
  shotFeet,
  SAME_FLOOR,
  zOf,
  overlapH,
  nearH,
} from "./heights.js";
import { toPx, DUCK } from "./units.js";
import { blast, reach, hitOf, REACH } from "./blast.js";
import { carsBlast, carsSwing } from "./carpush.js";
import { spreadAim } from "./heat.js";
import {
  pushAlong,
  walkOf,
  pushOn,
  meleePush,
  blastPush,
  sizeOf,
  liftOn,
  airMs,
} from "./push.js";
import { arcOf } from "./zombieroofs.js";
import { FLAME, flameReach, inCone } from "./flamer.js";
import {
  hitWounds,
  WOUND_BREEDS,
  pwHit,
  pwAdd,
  explodedLook,
  DEATH,
  armorHit,
  helmeted,
} from "./wounds.js";
/* a line in the chat (as rules.js' logLine) */
function logIn(s, line) {
  if (!s.log) return;
  s.logN = (s.logN || 0) + 1;
  s.log = [...s.log.slice(-199), { n: s.logN, t: Date.now(), ...line }];
}
import {
  GOD_LINES,
  E_LINES,
  DEATH_LINES,
  SAY_EVERY,
  GOD_EVERY,
} from "./hangout/justin.js";
import {
  powerSetUp,
  powerRound,
  powerTick,
  powerAct,
  powerPump,
  powerGas,
  powerOn,
} from "./l4ddpower.js";
import { machineBuy, ANGEL } from "./l4ddangel.js";

import { NPC_RUN, NPC_DMG, NPC_TALK } from "./npcshared.js";
import {
  ducks,
  lowHp,
  badly,
  doingWell,
  needsCrate,
  pressure,
  zombiesFor,
  spikeOk,
  resting,
} from "./director.js";
import { grHp, grCool } from "./sbgroups.js";
import { setGrid, openNear, flowFrom, heading } from "./zombiepath.js";
import { CELL, regrid, spotIn } from "./walkgrid.js";
import {
  killLoot,
  bagLoot,
  layDrop,
  lootAt,
  REACH as LOOT_REACH,
} from "./l4ddloot.js";
import { chairReach } from "./chair.js";
import {
  zOk,
  Z_MOST,
  room,
  zombies,
  store,
  minus,
  newZombie,
  farSpot,
  fenceSpot,
  specialTick,
  zArmor,
  flyerOff,
  meterDmg,
  moveZombies,
  STATION,
  zFloor,
  duckFloor,
  boardsAhead,
  walkTo,
  setZWall,
  stepZombie,
  walkable,
  walkerAt,
  walkerJoins,
} from "./zombies.js";

/* what Sandbox lends these rules (sbcabin.js): npc(s, by, x, y, now, w, rx, ry, from, hit) puts a shot or a swing at
   (x, y) into its NPCs there (hit: a swing's list, each in reach once; none: a shot, the first, true if it landed) */
export const L4_HOOKS = { npc: null };
export const isL4dd = (s) => !!s && baseMode(s.options) === "l4dd"; // (and Sandbox on its cabin or Downpour: sandboxrules.js)
/* I want only the lights' stutter, the air (the wind, the rain, the fires: ambience.js) and the darker below (below.js) and Downpour's flood over its bed (dpflood.js) on of
   Hangout's activities. The couches, the stage, the card table and the piano's keys are still drawn, but quiet: nothing to
   sit on, sing into or play at, and nothing else to write in or switch. */
keepOnly(
  "l4dd",
  [],
  ["flicker", "ambience", "below", "dpflood"],
  ["seats", "stage", "bj", "piano", "tv"],
); // (the TV only shows while the power is on: l4ddpower.js)

/* ---------- the numbers ---------- */
export const L4 = {
  HP: 3,
  REVIVE: 5000, // ms of holding E by a downed duck (5 s: the owner's, Nov 17 11:07Z; it was 10)
  QUICK: 3000, // … with Quick Revive bought (the Butler's, 750: the owner's, Nov 17 11:19Z)
  BACK_HP: 2, // a revived duck comes up with 2 HP
  BLEED: 30000, // ms a downed duck waits for a revive, then it's a ghost for the rest of the round
  SPRINT: GAME_SPRINT.ms, // ms of sprint (the whole game's, gamedefaults.js); it fills GAME_SPRINT.refill times as slowly
  BREAK: 7000, // ms between rounds ("Round N" shows meanwhile)
  FIRST: 4000, // ms before the first round's zombies come
  BOARDS: 5,
  BOARD_MS: 900, // ms of holding E for each board
  TEAR_MS: 1500, // ms a zombie takes to tear one board down
  REACH: 110, // world px: how near E works (a downed duck, an opening)
  DEAD_MS: 4000, // ms a dead zombie lies there, fading (3 s longer than its first second: the owner's, Nov 4)
  FELL_MS: 1000, // ms a zombie counts as just killed (a drop due falls where it lies)
};
/* Safe Keeping (the owner's, Nov 16): a halo in the special slot, never used by hand. When its duck goes down it keeps
   everything bought from the Butler, and it gets the duck up again: at once when nobody else is standing (or alone, or
   a computer), else when its player presses the revive key (E) while down. First GLOW ms of a light blue glow, then up
   with INV ms of nothing hurting it; spent. A merchant may sell it (its color's price, purple: MERCH) */
const SAFE = {
  GLOW: 1200,
  INV: 6000,
};
/* an item that can run out, still with a use left in duck id's slot (one used up stays in the slot, empty: the owner's,
   Nov 18 12:19Z, "Items that can run out now simply stay in their slot without being removed") */
export const hasLeft = (s, id, w) =>
  slotsOf(s, id).includes(w) &&
  (((kitOf(s, id) || {}).am || {})[w] || [0])[0] > 0;
/* an item of mine the merchant can sell me again: one used up, or a bandage under its most (ARMS most, else 1) */
export const buysAgain = (s, id, w) =>
  slotsOf(s, id).includes(w) &&
  kindOf(w) === "special" &&
  !!ARMS[w].all && // (one that never runs out, like the night vision, isn't sold again)
  (((kitOf(s, id) || {}).am || {})[w] || [0])[0] < (ARMS[w].most || 1);
const hasSafe = (s, id) => hasLeft(s, id, "safekeep");
/* Safe Keeping used (it got duck id up, or kept its stuff when it died): gone from its slot, the slot free again (the
   owner's, Nov 28 23:55Z, cmsg_01LTpp6fzv8sfYUR5KoHADKt275CyPvxuEo6FRt8BvpLGy; only Safe Keeping: the other items still
   stay in their slot used up) */
function spendSafe(s, id) {
  const kit = kitOf(s, id);
  if (!kit) return;
  const am = { ...kit.am };
  delete am.safekeep;
  s.hang.l4a = {
    ...s.hang.l4a,
    [id]: { ...kit, sl: kit.sl.map((w) => (w === "safekeep" ? "" : w)), am },
  };
}
const invulnOf = (s, id, now) =>
  ((s && s.hang && s.hang.l4inv) || {})[id] > now;
export const WALK = 380 * 0.6 * 1.05; // world px a second: ducks at 63% of Duck Cabin's walk (world.js SPEED, l4dd.js SPEED: 5% faster than 60%, the owner's, Nov 3), at the Normal Walking speed; every zombie's speed is a share of it
/* a zombie's speed as a share of the ducks' [slowest, fastest], each zombie its own, in every round: as fast as round 8's
   fastest, or faster (the owner's, Nov 28 01:57Z: "we will make every zombie as fast as they are already on round 8
   let's say, if not faster"). Hit, it staggers: STAGGER.ms at STAGGER.k of its speed */
export const Z_SPEED = [0.6, 0.8],
  STAGGER = { ms: 300, k: 0.3 };
/* the owner's rounds: up to which round, the most on the board at once. The steps come every 4 rounds, not 5 (the
   owner's, Nov 4: 5, 10, 15 and 25 became 4, 8, 12 and 20). How many come: director.js zombiesFor. Their swipes are rounds 1 to
   4's in every round (zombies.js SWIPE) */
const ROUNDS = [
  [4, Infinity],
  [8, 35],
  [12, 35],
  [20, 45],
  [Infinity, 50],
];
export const roundOf = (r) => ROUNDS.find((x) => r <= x[0]);
/* spawning (the owner's): a zombie a second, 50% more for each player past the first, never more than 5 a second (3
   more for each player past the first), all twice that (Nov 16 21:21Z), and twice that again once a round is 10 s old
   (Nov 16 22:21Z); each second a 25% chance that none comes. A round's first ZOMBIE_GRACE ms, half as many (8 s since
   the owner's Nov 23 00:32Z, gamedefaults.js) */
const SKIP = 0.25,
  LATER = 10000; // ms into a round before they come twice as fast
const BLAST_HALF = 0.5; // (a grenade's wide here, which the grenade launcher's is against: its rings, blast.js; the owner's, Nov 19 19:27Z, "half the blast radius")
/* a hit's damage: the weapon's, or a roll in its range (guns.js armDmg, every mode's) */
const dmgOf = armDmg;
/* fire (the owner's): a zombie burns 8 s and takes 1 every 2 s (the first as it's lit: 4 in all), and fire on a zombie
   already burning starts its 8 s again (the owner's, Nov 18 16:43Z, "1 damage for every 2 seconds for 8 seconds per
   enemy"; it was 6 s and 3 s); a duck takes 1 as it's lit and burns 3 s, and anyone on fire who touches a duck lights
   it (not again for a second after its fire goes out) */
export const BURN = { Z: 8000, EVERY: 2000, P: 3000, AGAIN: 1000, SPREAD: 500 }; // (SPREAD: ms a zombie burns before its fire goes on to the ones it touches, the owner's, Nov 18 13:46Z)
/* Downpour's water over the road, shallow or deep: fire never stays on it, and nothing in it burns; a zombie or a duck
   on fire that goes in is put out (the owner's, Nov 18 10:38Z: "flamethrower's fire doesnt stay in the water ...
   enemies in the water of the road do not catch on fire and if were on fire are no longer on fire, and swimming in
   water has the same effect"). Up on a car over it isn't in it. The rain changes nothing */
const flood = (x, y) => dp() && (GS.inDeep(x, y) || GS.inShallow(x, y));
const wetZ = (z) => flood(z.x, z.y) && zFloor(z) === null;
function wetDuck(p) {
  if (!p) return false;
  const [x, y] = toPx(p);
  return flood(x, y) && duckFloor(p) === null && zOf(p) <= heightAt(x, y) + 4;
}
/* Downpour: is duck id swimming in the deep flood? Its guns, its bow and its melee are put away until it's out (the
   owner's, Nov 17 05:46Z) */
export function swims(s, id) {
  const p = s && s.pos && s.pos[id];
  return !!p && dp() && GS.inDeep(...toPx(p));
}
/* what a duck holds out (a special used up isn't there) */
export const inHand = (w, s, id) => {
  if (!w || w === "longjump" || w === "safekeep") return ""; // (Safe Keeping, picked, holds nothing out)
  const c = s && kindOf(w) === "special" && ((kitOf(s, id) || {}).am || {})[w];
  return c && c[0] <= 0 ? "" : w;
};
/* what a kit starts with: the knife and the pistol (its slots: kitslots.js; the bow is in the weak bag) */
const START = kitSlots(["knife", "ppk"]); // (the PPK, the weakest pistol, to start: the owner's, Nov 29 01:49Z)
/* the bags a merchant's stock is rolled from (the owner's, Nov 18 12:19Z, and the answers to Adam's questions at 12:32Z;
   they were the fireplace's, which no longer spins: the owner's, Nov 28). Rolled the rarest
   first, each only if the one before it failed: the Special bag 5%, the Item bag 20%, else the Weapon bag (the chair's
   bag is gone: no chair in this mode, the owner's, Nov 28 04:05Z). The Weapon bag holds seven bags that take turns; each bag then gives the next one of its
   own. "Shuffle": a bag gives each of its things once, in a shuffled order, before any comes again (the owner's:
   "an item is removed from it's bag and does not reappear within it's bag until every other item has had a chance").
   The bow is in the weak bag; the grenade is in none */
export const SLOT_ODDS = { special: 0.05, item: 0.2 };
export const SLOT_BAGS = {
  special: ["flamer", "laser"], // (no chain gun: the owner's, Nov 22 19:26Z, "REMOVE CHAIN GUN")
  item: [
    "medkit",
    "painkiller",
    "zebra",
    "adrenaline",
    "grenade",
    "molotov",
    "smoke",
    "nightvision",
  ], // (one big item bag: no bandage, no Safe Keeping, each a merchant's slot of its own: the owner's, Nov 29 02:44Z; the throwables in it too, no grenades of their own, 03:24Z)
};
export const WEAPON_BAGS = {
  melee: ["axe", "sword", "hammer"],
  weak: ["dagger", "knife", "pan", "bow"],
  shotgun: ["shotgun", "spas", "saiga", "dbarrel"],
  /* one pistol bag (the owner's, Nov 28 20:15Z: the smaller calibers more common): the small calibers twice each,
     the magnums once */
  pistol: [
    ...["handgun", "glock", "beretta", "shield", "ppk"].flatMap((w) => [w, w]),
    ...["revolver", "deagle", "m29", "skorpion", "sawedoff"],
  ],
  smg: ["tommy", "ump", "smg", "p90", "mp7"],
  rifle: ["ak", "burst", "m14", "garand", "fal", "m4"],
  heavy: ["sniper", "glauncher", "lmg", "drifle"],
};
const BAGS = { odds: SLOT_ODDS, slot: SLOT_BAGS, weapon: WEAPON_BAGS };
export const weaponName = (w) => GUN_NAMES[w] || w;
/* each one's own color, in its slot and as its orb (the owner's, Nov 18 12:19Z: "every weapon, melee, or item has a
   corresponding color to it's slot now ... The purples all glow"): green, blue or purple (glowing). The dagger, the knife, the PPK, the Shield, the pan, the adrenaline
   shot and the bow have no color: a plain slot, as in the other games (the owner's, 12:32Z: "they are a normal looking
   slot like it is in the default game, so no color"). One not here keeps its slot's color (the grenades) */
/* what each color costs at a merchant (MERCH.PRICES) */
const TIER_PRICES = {
  plain: 300,
  green: 500,
  blue: 750,
  purple: 1500,
};
const TINTS = {
  dagger: "plain",
  knife: "plain",
  handgun: "green", // (the owner's, Nov 28 20:30Z: "It would be green")
  ppk: "plain",
  shield: "plain",
  glock: "green",
  beretta: "green",
  deagle: "purple",
  m29: "purple",
  pan: "plain",
  adrenaline: "plain",
  bow: "plain",
  medkit: "green",
  painkiller: "plain",
  molotov: "green",
  smoke: "green",
  nightvision: "green",
  bandage: "plain",
  axe: "green",
  sword: "green",
  hammer: "green",
  shotgun: "green",
  spas: "green",
  revolver: "green",
  zebra: "blue",
  dbarrel: "blue",
  tommy: "blue",
  ump: "blue",
  smg: "blue",
  ak: "blue",
  burst: "blue",
  m14: "blue",
  p90: "blue",
  mp7: "blue",
  garand: "blue",
  fal: "blue",
  drifle: "purple",
  skorpion: "green",
  sawedoff: "green",
  saiga: "blue",
  m4: "blue",
  glauncher: "blue",
  lmg: "blue",
  safekeep: "purple",
  sniper: "purple",
  flamer: "purple",
  laser: "purple",
};
/* its color's class (css .l4s, .l4orb, .sp-slot: c-plain, c-green, c-blue, c-purple), "" for its slot's own */
export const tintOf = (w) => (TINTS[w] ? "c-" + TINTS[w] : "");
/* points (the owner's) */
/* what flies a little faster, as in every mode (rules.js FASTER): the arrows, the bullets and the daggers */
const BULLETS = new Set([
  ...PISTOLS,
  "bow",
  "dagger",
  "sniper",
  "smg",
  "tommy",
  "ump",
  "ak",
  "lmg",
  "dbarrel",
  "burst",
  "m14",
  "p90",
  "mp7",
  "garand",
  "fal",
  "drifle",
  "m4",
  "sawedoff",
]);
const PTS = {
  START: 500, // (the owner's, Nov 29 03:24Z: 500 points in round 1)
  HIT: 5,
  HEAD: 25,
  BOARD: 5,
  BOARDS: 50,
  NUKE_CRIT: 250,
}; // (a board: 5, the owner's, Nov 3)
/* Justin's Butler's upgrades (the owner's prices; attack speed's are Adam's plan's guess, question 3): the price of the
   next one when n are bought already, how many at most */
/* the upgrades, how many of each I can buy, and their prices (UP_PRICE): the owner's, Nov 28 04:05Z
   (cmsg_01LTpp6fzv8sfYUR5KoHADKtBFSt5xGqKea6TT5ehvSw7H); Attack speed is gone */
export const SHOP = [
  {
    id: "acc",
    name: "Critical Chance",
    what: "25% more crits",
    most: 2,
  },
  {
    id: "hp",
    name: "Increase HP",
    what: "+1 HP until you die",
    most: 5,
  }, // (it was "Max HP": the owner's, Nov 19 19:27Z)
  {
    id: "rl",
    name: "Faster reload",
    what: "Reloads 30% faster",
    most: 1,
  },
  {
    id: "qr",
    name: "Quick Revive",
    what: "Revive others in 3 s until you die",
    most: 1,
  }, // (750, kept until I go down: the owner's, Nov 17 11:07Z + 11:19Z)
];
/* the nth one's price (n from 0) */
const UP_PRICE = {
  acc: (n) => [600, 750][n],
  hp: (n) => 240 + 200 * n, // (200 more each buy)
  rl: () => 1500,
  qr: () => 750, // (kept until I go down: the owner's, Nov 17 11:07Z + 11:19Z)
};
/* a number of points as a whole number of fives: dir 1 rounds up, -1 down, 0 to the nearest (5 points is the smallest
   unit of money, for everything: the owner's, Nov 17 19:11Z) */
const fives = (n, dir = 0) =>
  5 *
  (dir > 0
    ? Math.ceil(n / 5)
    : dir < 0
      ? Math.floor(n / 5)
      : Math.round(n / 5));
export const priceOf = (id, n) => UP_PRICE[id](n);
/* how long duck `by` holds E to get a downed duck up: Quick Revive makes it 3 s */
export const reviveMs = (s, by) => (upOf(s, by).qr ? L4.QUICK : L4.REVIVE);
/* the price I pay now: a Sale (a drop) halves what I buy for the rest of the round, each of the Angel machine's upgrades only
   once (the owner's: "increased health or accuracy is only half off for that item once").
   It lasts 45 s (DROP.FOR, the owner's, Nov 16; it was the rest of the round) */
export const saleOn = (s) => !!(s && s.hang && s.hang.l4sale); // (for DROP.FOR: dropTick ends it)
export const priceFor = (s, id, what, n) => {
  const full = fives(priceOf(what, n) * priceUp(s), 1);
  if (!saleOn(s)) return full;
  const used = (s.hang.l4sale.used || {})[id] || {};
  return used[what] ? full : fives(full / 2, 1); // (half, in fives)
};
/* where Justin's Butler stands: beside his stool at the card table (anyone walks through him; nothing hurts him) */
export const BUTLER = { x: BJ.bx + 84, y: BJ.by - 18 };
/* … and on Downpour (the second map): the Priest at the chapel's south end does the Butler's job (syncMap swaps him in) */
const CABIN_SPOTS = { butler: { ...BUTLER } },
  DP_SPOTS = { butler: { x: GS.PRIEST.x, y: GS.PRIEST.y } };
const SHOP_REACH = 130;
const SHOT_LIFE = 2000;
/* a zombie's room on the floor and its claw's reach (gamedefaults.js ZOMBIE_ROOM) */
export const { RX, RY, CLAW } = ZOMBIE_ROOM;
export const ROOF_BACK = 1.25; // (on a roof: one pushed back by the others (separate) goes for its duck again only past this, still in reach, so it doesn't shake there)
/* a new zombie's HP (the owner's, Nov 16 21:47Z: 3, then a 50% roll for 4; if that fails, a 50% roll for 5): 5 a
   quarter of the time, 3 a quarter, 4 half. Rolled the rarer first (the owner's, Nov 18 10:38Z), the same odds */
export const hp0 = () => {
  const r = Math.random();
  return (r < 0.25 ? 5 : r < 0.5 ? 3 : 4) - 0.5; // (half an HP less: the owner's, Nov 19 19:27Z, "decrease that by half a health point")
};
export const ZHATS = [
  "cap",
  "cowboy",
  "bucket",
  "sombrero",
  "afro",
  "police",
  "fire",
  "doctor",
  "nightcap",
  "helmet",
  "pumpkin",
  "birthday",
  "wizard",
  "jester",
];
export const ZOUTFITS = [
  "shirt",
  "hoodie",
  "jeans",
  "pajamas",
  "hawaiian",
  "suit",
  "leather",
  "muscle",
  "doctor",
  "police",
  "firefighter",
  "military",
];
/* 1 zombie in 400 was Justin (the owner's, Nov 4: 0.25%): his glasses and jeans, as a zombie. 0 since Nov 16, with
   HELPER.on: Justin never shows up in this mode */
export const Z_JUSTIN = 0;
export const zombieLook = (l) => ({
  color: "#3f7a34",
  pattern: "none",
  metal: "none",
  style: "rubber",
  beak: "default",
  beakColor: "#b06a1e",
  beakColor2: "#6e3a0c",
  size: l[3] || 0,
  build: l[4] || 0,
  ...(l[5] >= 0 ? { hat: { id: ZHATS[l[5]] } } : {}),
  ...(l[6] >= 0 ? { outfit: { id: ZOUTFITS[l[6]] } } : {}),
  ...(l[7] ? { face: { id: "glasses" }, outfit: { id: "jeans" } } : {}),
  ...(l[8] === Z_BREED.moto ? { face: { id: "moto" } } : {}),
  ...(l[8] === Z_BREED.swat
    ? { outfit: { id: "swat" }, face: { id: "swat" } }
    : {}), // (its vest, and its helmet and visor: faces.js ZFACES)
});
/* a zombie's breed (l[8]; 0 or none a plain one): its armor (zombies.js armorRoll: an army helmet, a motorcycle helmet,
   or SWAT gear: its vest cut to the body, its helmet and visor), or a special one (specialTick) */
export const Z_BREED = { helmet: 1, moto: 2, swat: 3, flyer: 4, giant: 5 };

/* ---------- the map: only inside and the deck ----------
   The deck's stairs are boarded at the top (their landing is part of the deck). The openings: where zombies come in,
   and where boards go up. Each has its line in the wall (x, y; axis 'x' for an east-west wall, half: half its width),
   the spot just outside where a zombie tears the boards down (out), the spot just inside where it's in (in), and for
   the stairs the foot of the stairs where they appear (from) */
/* about how far a player sees from its duck, either way (a computer's view, the wider one) */
export const VIEW = { x: 720, y: 460 };
const LAND = { x0: STAIRS.x0, x1: STAIRS.x1, y0: STAIRS.y0, y1: STAIRS.land };
/* Downpour: the forest, up to the fence round the map (the forest line stops nobody: the owner's, Nov 17 03:34Z; the
   fence stops a duck right at it, as a wall does: Nov 28 04:05Z). Past the fences only the road is open, so zombies
   there still climb them */
const inWoods = (x, y) =>
  x >= GS.RIM.x0 && x <= GS.RIM.x1 && y >= GS.RIM.y0 && y <= GS.RIM.y1;
/* Duck Cabin (Sandbox's zombies there, sbcabin.js): the whole world; only what stands in it stops them (standable) */
const hangMap = () => layoutVariant() === "";
export const playable = (x, y) =>
  (hangMap() && x > 0 && x < W && y > 0 && y < H) ||
  (dp() && (GS.inOpen(x, y) || inWoods(x, y))) ||
  (!dp() && inCabin(x, y)) ||
  inDeck(x, y) ||
  (!dp() && x >= LAND.x0 && x < LAND.x1 && y >= LAND.y0 && y < LAND.y1);
const CABIN_OPENINGS = [
  {
    id: "front",
    kind: "door",
    x: 2000,
    y: CABIN.y0,
    axis: "x",
    half: 40,
    out: [2000, 546],
    in: [2000, 668],
  },
  {
    id: "stairs",
    kind: "stairs",
    x: 4400,
    y: LAND.y1,
    axis: "x",
    half: 92,
    out: [4400, 2410],
    in: [4400, 2296],
    from: [4400, 2860],
  },
  {
    id: "w1",
    kind: "hole",
    x: CABIN.x0,
    y: 1040,
    axis: "y",
    half: 46,
    out: [1244, 1040],
    in: [1362, 1040],
  },
  {
    id: "w2",
    kind: "hole",
    x: CABIN.x0,
    y: 1830,
    axis: "y",
    half: 46,
    out: [1244, 1830],
    in: [1362, 1830],
  },
  {
    id: "s1",
    kind: "hole",
    x: 1790,
    y: CABIN.y1,
    axis: "x",
    half: 46,
    out: [1790, 2262],
    in: [1790, 2138],
  },
  {
    id: "e1",
    kind: "hole",
    x: CABIN.x1,
    y: 930,
    axis: "y",
    half: 46,
    out: [4356, 930],
    in: [4238, 930],
  },
  {
    id: "e2",
    kind: "hole",
    x: CABIN.x1,
    y: 1530,
    axis: "y",
    half: 46,
    out: [4356, 1530],
    in: [4238, 1530],
  },
  {
    id: "e3",
    kind: "hole",
    x: CABIN.x1,
    y: 2110,
    axis: "y",
    half: 46,
    out: [4356, 2110],
    in: [4238, 2110],
  },
];
/* Downpour (the second map, stationmap.js): the boarded holes in the gas station and the chapel, and the fence round the
   whole map, which zombies climb over anywhere along its four sides but its corners (the owner's, Nov 17 12:28Z:
   "zombies spawn outside the fence and climb over it like i said, no longer spawning inside the map"). nb: no boards
   on them. A side's fence: axis "y" the west and east sides (its line at x = at), "x" the north and south (at y = at);
   out: the side the zombies come from (-1 west or north, 1 east or south); climb: from … to along it */
const RIM_CORNER = 60;
/* how far out from a fence's line a zombie comes (from), starts climbing (out), is at the top (out - mid) and lands
   (out - across), and how long the drop takes (s) */
export const FENCE = { from: 45, out: 22, mid: 34, across: 68, FALL: 0.35 };
/* how far out from fence f's line (x, y) is (inside: below 0) */
export const acrossFence = (f, x, y) =>
  ((f.axis === "y" ? x : y) - f.at) * f.out;
/* the west and east sides stop at the road's banks: the road runs open off both ends, with no fence across it (the
   owner's, Nov 28), so there a zombie walks in instead of climbing (open) */
const RIM_SIDES = () => [
  ...[
    [GS.RIM.x0, -1],
    [GS.RIM.x1, 1],
  ].flatMap(([at, out]) => [
    { axis: "y", at, out, climb: [GS.RIM.y0, GS.ROAD.y0] },
    { axis: "y", at, out, climb: [GS.ROAD.y0, GS.ROAD.y1], open: true },
    { axis: "y", at, out, climb: [GS.ROAD.y1, GS.RIM.y1] },
  ]),
  { axis: "x", at: GS.RIM.y0, out: -1, climb: [GS.RIM.x0, GS.RIM.x1] },
  { axis: "x", at: GS.RIM.y1, out: 1, climb: [GS.RIM.x0, GS.RIM.x1] },
];
/* a spot by a fence: u across its line (outward), v along it */
export const byFence = (f, u, v) =>
  f.axis === "y" ? [f.at + f.out * u, v] : [v, f.at + f.out * u];
const DP_OPENINGS = [
  ...RIM_SIDES().map((f, k) => {
    const [a, b] = [f.climb[0] + RIM_CORNER, f.climb[1] - RIM_CORNER],
      m = (a + b) / 2;
    f.climb = [a, b];
    return {
      id: "fence" + k,
      kind: "fence",
      nb: true,
      x: f.axis === "y" ? f.at : m,
      y: f.axis === "y" ? m : f.at,
      axis: f.axis,
      half: (b - a) / 2,
      out: byFence(f, FENCE.out, 0), // (along it: the zombie's own)
      in: byFence(f, FENCE.out - FENCE.across, 0),
      from: byFence(f, FENCE.from, 0),
      fence: f,
      ...(f.axis === "x" || f.open ? { rim: true } : {}), // (no moonlight pooled at its middle: l4dd.js)
    };
  }),
  ...GS.BOARDED.map((o) => {
    const m = (o.a + o.b) / 2,
      half = (o.b - o.a) / 2,
      sg = o.out === "n" || o.out === "w" ? -1 : 1;
    return o.axis === "x"
      ? {
          id: o.id,
          kind: "hole",
          x: m,
          y: o.at,
          axis: "x",
          half,
          a: o.a,
          b: o.b,
          out: [m, o.at + sg * 60],
          in: [m, o.at - sg * 60],
        }
      : {
          id: o.id,
          kind: "hole",
          x: o.at,
          y: m,
          axis: "y",
          half,
          a: o.a,
          b: o.b,
          out: [o.at + sg * 60, m],
          in: [o.at - sg * 60, m],
        };
  }),
];
export const OPENINGS = [...CABIN_OPENINGS];
/* is the room on Downpour? (layout.js' useMode has turned to it: the rules call it for every action) */
export const dp = () => layoutVariant() === "l4gs";
/* the map's own roofs only (Sandbox's floors, sbfloors.js, aren't climbed to yet) */
export const mapDeck = (d) => (d && !d.sb ? d : null);
/* the map's own numbers in: its openings, the Butler's spot, the start spots, the zombies' grid.
   Called wherever they're read; it does something only when layout.js has turned to the other map */
let mapRev = -1;
/* is (x, y) far enough from the Angel machine for a merchant to stand (MACHINE_CLEAR)? And a spot moved straight away
   from it till it is (Downpour's Priest stood 237 px from where E works it) */
const machineClear = (x, y) =>
  Math.hypot(x - ANGEL.E[0], y - ANGEL.E[1]) >= MACHINE_CLEAR;
function machineAway({ x, y }) {
  const [ex, ey] = ANGEL.E,
    d = Math.hypot(x - ex, y - ey);
  if (d >= MACHINE_CLEAR || !d) return { x, y };
  const k = (MACHINE_CLEAR + 1) / d; // one pixel spare, so rounding never lands it inside
  return { x: Math.round(ex + (x - ex) * k), y: Math.round(ey + (y - ey) * k) };
}
export function syncMap() {
  if (mapRev === layoutRev()) return;
  mapRev = layoutRev();
  const on = dp();
  OPENINGS.length = 0;
  OPENINGS.push(...(on ? DP_OPENINGS : CABIN_OPENINGS));
  const sp = on ? DP_SPOTS : CABIN_SPOTS;
  Object.assign(BUTLER, machineAway(sp.butler));
  spots = null;
  setGrid(
    on
      ? [0, 0, Math.ceil(GS.GS_W / CELL), Math.ceil(GS.GS_H / CELL)]
      : hangMap()
        ? [0, 0, Math.ceil(W / CELL), Math.ceil(H / CELL)]
        : [1280, 580, 82, 52],
  );
}
export const openingById = (id) => {
  syncMap();
  return OPENINGS.find((o) => o.id === id) || null;
};
/* where everyone starts, and comes back at the next round: free spots in the great room, nearest the middle first */
let spots = null;
export function startSpot(k = 0) {
  syncMap();
  if (!spots && dp()) {
    // (Downpour: in the gas station, by the front door)
    spots = [];
    for (let y = 1520 * GS.K; y <= 1680 * GS.K; y += 65)
      for (let x = 2250 * GS.K; x <= 3000 * GS.K; x += 65)
        if (standable(x, y, heightAt(x, y), 0)) spots.push({ x, y });
    spots.sort(
      (a, b) =>
        Math.hypot(a.x - GS.START.x, a.y - GS.START.y) -
        Math.hypot(b.x - GS.START.x, b.y - GS.START.y),
    );
  }
  if (!spots) {
    spots = [];
    for (let y = 1300; y <= 1560; y += 65)
      for (let x = 2560; x <= 3080; x += 65)
        if (standable(x, y, heightAt(x, y), 0) && !onPlatform(x, y))
          spots.push({ x, y });
    spots.sort(
      (a, b) =>
        Math.hypot(a.x - 2800, a.y - 1420) - Math.hypot(b.x - 2800, b.y - 1420),
    );
  }
  return spots[k % spots.length];
}

/* ---------- small helpers ---------- */
export const rnd = (a, b) => a + Math.random() * (b - a);
export const rint = (a, b) => Math.floor(rnd(a, b + 1));
export const players = (s) => s.seat.filter((id) => s.players[id] && s.pos[id]);
const P4 = (s, id) => ((s.hang && s.hang.l4p) || {})[id] || null;
const isDown = (s, id) => !!(P4(s, id) && P4(s, id).dn);
const isGhost4 = (s, id) => !!(P4(s, id) && P4(s, id).gh);
export const standing = (s, id) =>
  !!P4(s, id) && !isDown(s, id) && !isGhost4(s, id);
/* a duck in the middle of a jump dodges a hit: not in its first fifth or its last (the owner's) */
export const dodging = (s, p, now) => jumpDodges(p, now, JUMP.T * 1000);

/* ---------- a duck's slots, points and upgrades ---------- */
/* a magazine's size */
export const magIn = (m, w) => (ARMS[w] && ARMS[w].mag) || 0;
function freshKit(s) {
  const am = {},
    sl = kitSlots(START, isSb(s) ? 1 : undefined); // (Sandbox: one item slot)
  for (const w of sl) if (fullAmmo(w)) am[w] = fullAmmo(w);
  const melee = !isSb(s) && sl.find((w) => kindOf(w) === "melee"),
    du = melee ? { [melee]: hundredths(ARMS[melee].dur * START_WEAR) } : null; // (the melee I start with: a quarter of its wear left, guns.js START_WEAR)
  return {
    sl,
    am,
    rl: 0,
    rw: "",
    g: ARMS.grenade.start,
    u: {},
    ...(du ? { du } : {}),
  };
}
/* the damage a melee weapon in kit m can still deal (its full dur until it has been used): kit.du { weapon: left } */
export const durLeft = (m, w) =>
  m && m.du && m.du[w] != null ? m.du[w] : (ARMS[w] || {}).dur || 0;
export const kitOf = (s, id) => ((s && s.hang && s.hang.l4a) || {})[id] || null;
/* Sandbox's loot (plan Loot 3, sbloot.js): what a loot orb set for weapon w in duck id's hands, kept in its kit as
   lm = { w: { d: its damage, dp: its damage in % of its own, c: its wait between uses (ms), r: 0 (it can't reload),
   b: 1 (it breaks when empty) } }; null when it came plain */
const lmOf = (s, id, w) => {
  const k = kitOf(s, id),
    own = (k && k.lm && k.lm[w]) || null;
  if (!isSb(s) || !s.sb || !s.sb.it) return own;
  /* G's rows for this item rule every copy, over what its loot set (plan Loot 5) */
  const g = sbItemMods(s, w),
    lm = { ...(own || {}) };
  if (g.dmg != null) {
    lm.d = g.dmg;
    delete lm.dp;
  } else if (g.dmgP != null) {
    lm.dp = g.dmgP;
    delete lm.d;
  }
  if (g.cool) lm.c = g.cool;
  if (g.rl != null) lm.r = g.rl ? 1 : 0;
  if (g.brk != null) lm.b = g.brk ? 1 : 0;
  return Object.keys(lm).length ? lm : null;
};
export const slotsOf = (s, id) => (kitOf(s, id) || {}).sl || START;
/* night vision (s.hang.l4nv: id: true while it's on): on only while it's still in a slot; while on, the duck's face
   item (a helmet, a mask, glasses) is off, its hat stays (the owner's, Nov 29 03:24Z) */
export const nvOn = (s, id) =>
  !!(s && s.hang && s.hang.l4nv && s.hang.l4nv[id]) &&
  slotsOf(s, id).includes("nightvision");
function nvSet(s, id, on) {
  const nv = { ...(s.hang.l4nv || {}) };
  if (on) nv[id] = true;
  else delete nv[id];
  s.hang.l4nv = nv;
}
const NV_LOOK = new WeakMap(); // (each look without its face item, made once, not every frame)
export function nvLook(s, id, look) {
  if (!(look && look.face && !OFF_EYE.has(look.face.id) && nvOn(s, id)))
    return look; // (the clown nose and paint stay: not on the eye)
  if (!NV_LOOK.has(look)) NV_LOOK.set(look, { ...look, face: null });
  return NV_LOOK.get(look);
}
/* the throwable in the grenades' slot (the owner's, Nov 29 03:24Z: "We can make the Molotov or the smoke take the
   place of the grenade"): kit.gt, a grenade unless it says; kit.g how many, up to ARMS.grenade.most, one a buy */
export const throwOf = (m) => (m && m.gt) || "grenade";
/* is w one of this duck's weapons? (what it can hold out and use; the grenades are always there) */
export const l4Holds = (s, id, w) =>
  !!w &&
  kindOf(w) !== "grenade" &&
  w !== "safekeep" &&
  slotsOf(s, id).includes(w);
export const ptsOf = (s, id) => ((s && s.hang && s.hang.l4pt) || {})[id] ?? 0;
export const upOf = (s, id) => ((s && s.hang && s.hang.l4u) || {})[id] || {};
export const maxHp = (s, id) =>
  isWild(s, id) ? wildMax(s, id) : grHp(s, id, L4.HP + (upOf(s, id).hp || 0)); // (Sandbox: a group's Max HP over it, sbgroups.js)
/* a weapon's wait between uses, a reload's time (Faster reload: 30% shorter), the
   headshot chance (headOf, below) */
export const l4Cool = (s, id, w) =>
  ARMS[w]
    ? ((lmOf(s, id, w) || {}).c || ARMS[w].cool) / // (a loot orb's own wait first)
      grCool(s, id) // (Sandbox: a group's Cooldown speed, sbgroups.js)
    : 400;
/* ---------- the Laser Rifle's heat ----------
   Kept in the kit as lz { h: its heat in beams at t, t: the last beam, o: overheated until (0: not) }. After a beam
   it holds its heat for one wait between beams, then loses one beam's worth each wait; overheated, it cools from past
   its limit back to nothing in ARMS.laser.over. laserHeat → { h (0 … max + 1), max, over (ms left overheated, 0: not) },
   which every screen reads for the gun's glow, the meter under my duck and the steam */
export function laserHeat(s, id, now) {
  const m = kitOf(s, id),
    z = m && m.lz,
    max = ARMS.laser.heat;
  if (!z) return { h: 0, max, over: 0 };
  if (z.o > now)
    return {
      h: ((max + 1) * (z.o - now)) / ARMS.laser.over,
      max,
      over: z.o - now,
    };
  const c = l4Cool(s, id, "laser");
  return { h: Math.max(0, z.h - Math.max(0, now - z.t - c) / c), max, over: 0 };
}
/* its heat after one more beam now: { lz (to keep), hot: this beam overheated it (the meter was full) } */
function laserNext(s, id, now) {
  const { h, max } = laserHeat(s, id, now),
    hot = Math.round(h) >= max;
  return {
    lz: hot
      ? { h: max + 1, t: now, o: now + ARMS.laser.over }
      : { h: Math.min(max, h + 1), t: now, o: 0 },
    hot,
  };
}
export const reloadOf = (s, id, w, c) =>
  reloadMs(w, c, infAmmo(s)) * Math.pow(0.7, upOf(s, id).rl || 0); // (the double barrel: a second for each shell it loads)
/* crits and misses (the owner's, Nov 16 21:47Z): a weapon's own crit chance is guns.js critOf (25% divided by its shots
   a second, the owner's, Nov 21 17:25Z); each Critical Chance upgrade makes every one of them 25% more (the owner's, Nov 28
   21:20Z: the base 25% a second goes to 31.25%, then 37.5%). A hit misses ("critical failure") 2.5% of the time, a fast
   weapon's 5% (those that fire as long as the button is down, and the burst rifle). The cast iron pan keeps its own:
   half its swings miss, half its hits crit. The thrown grenade and the flamethrower never miss (the owner's, Nov 16
   22:21Z); the grenade launcher's shell can */
const CRIT_UP = 0.25;
const MISS = { SLOW: 0.025, FAST: 0.05 };
const fastArm = (w) =>
  !!(ARMS[w] && !ARMS[w].slow && (ARMS[w].auto || ARMS[w].burst)); // (the Tommy gun and the UMP-45 fire on and hit as the slow ones: 5% crits, 2.5% misses)
const canHit = (w) =>
  !!ARMS[w] && (ARMS[w].kind === "melee" || ARMS[w].kind === "ranged");
/* a weapon's miss chance (0: never) */
export const missOf = (w) =>
  !canHit(w) || w === "pan" || w === "flamer"
    ? 0
    : fastArm(w)
      ? MISS.FAST
      : MISS.SLOW;
const headOf = (s, id, w, dr) => {
  const own = critOf(w, dr); // (dr: a drawn arrow's draw, bowdraw.js)
  if (!own || (isSb(s) && !sbRule(s, "crit"))) return 0; // (Sandbox's Rules: crits off)
  if (isSb(s) && sbRule(s, "critp") >= 0) return sbRule(s, "critp") / 100; // (Sandbox's settings file: one crit chance for every weapon that crits, just as set)
  return own * (1 + CRIT_UP * (upOf(s, id).acc || 0));
};
function addPts(s, id, n) {
  if (isWild(s, id)) return; // (Justin out there earns nothing: he never has a gun, the owner's, Nov 17 20:02Z)
  n = fives(n); // (never anything but fives, whatever adds them: the owner's, Nov 17 19:11Z)
  if (!n || !id || !s.players[id]) return;
  s.hang.l4pt = { ...(s.hang.l4pt || {}), [id]: ptsOf(s, id) + n };
  if (n > 0) earned(s, n);
}
/* the team: every player's duck, not Justin's or Ethan's */
const teamOf = (s) =>
  players(s).filter((id) => !isWild(s, id) && !isHelper(s, id)).length || 1;
/* n of a zombie's points for duck id (its hits, its crits, its kill, the Nuke's), times teamOf^DIRECTOR.TEAM (the
   owner's, Nov 29 03:45Z): in fives, what's under 5 kept for the next (s.hang.l4pc: id: what's kept), so none is lost */
export function zPts(s, id, n) {
  if (!id || !s.players[id] || isWild(s, id) || !(n > 0)) return;
  const c = s.hang.l4pc || {},
    t = fives(n) * Math.pow(teamOf(s), DIRECTOR.TEAM) + (c[id] || 0), // (in fives first, as one duck's always were)
    give = 5 * Math.floor(t / 5 + 1e-9);
  s.hang.l4pc = { ...c, [id]: +(t - give).toFixed(3) };
  if (give) addPts(s, id, give);
}
/* the prices (the owner's, Nov 28 23:20Z, for the director's update): every merchant's and the Angel machine's, times
   1 + the team's points earned a duck over DIRECTOR.PRICE_D. Earned, never what's held or spent, and the most it ever
   reached is kept (a duck joining never brings it down), so prices only rise; nothing says why. s.hang.l4ern = { n:
   points earned this game, k: the most the prices were times } */
export const priceUp = (s) =>
  (s && s.hang && s.hang.l4ern && s.hang.l4ern.k) || 1;
function earned(s, n) {
  const e = s.hang.l4ern || { n: 0, k: 1 },
    t = e.n + n,
    team = teamOf(s);
  s.hang.l4ern = {
    n: t,
    k: Math.max(e.k, +(1 + t / team / DIRECTOR.PRICE_D).toFixed(4)),
  };
}

/* ---------- a game, a round ---------- */
const countFor = (s, r) =>
  Math.round(
    Math.min(zombiesFor(s, r), Z_MOST) *
      (powerOn(s) ? DIRECTOR.WALKERS.LIT_HORDE : 1),
  ); // (each duck's by how it's doing, director.js; the lights on: a bigger horde, the director plan's)
export function newRound(s, r, now, wait) {
  s.hang.l4 = {
    ...s.hang.l4,
    r,
    t0: now + wait,
    made: 0,
    owe: 0,
    os: 0,
    hz: 0,
    acc: 0,
    sec: -1,
    bp: {},
    dq: dropPlan(),
    due: [],
    wait: null,
    sv: null,
    wv: null,
    sp: 0,
  };
  s.hang.l4lt =
    dp() && Math.random() < BOLT.P
      ? { next: now + wait + rnd(BOLT.FROM, BOLT.TO) }
      : null; // (Downpour: a strike of lightning this round, now and then: boltTick)
  if (dp()) wildsRound(s, now);
  powerRound(s, r, now, PH);
  s.hang.l4.n = countFor(s, r); // (after the power's set for this round: a dry generator's round counts as dark)
}
/* a painkiller's HP fading, one HP every ARMS.painkiller.fade ms (p.pk = { n: what's left of what it gave, t: its clock,
   p: when its clock stopped }): its clock stops in a rest and while down (director.js resting); a hit takes from it
   first (it's never more than the HP there is); it never takes the last tenth, so it never downs a duck */
function painFade(s, p, now) {
  const left = Math.min(p.pk.n, p.hp);
  if (p.dn || resting(s, now))
    return p.pk.p && left === p.pk.n
      ? p
      : { ...p, pk: { ...p.pk, n: left, p: p.pk.p || now } }; // (stopped once, not every beat)
  const t = p.pk.p ? p.pk.t + now - p.pk.p : p.pk.t; // (going again: the stop's time left out)
  const k =
    Math.floor(
      Math.min(
        left,
        (now - t) / ARMS.painkiller.fade,
        Math.max(0, p.hp - 0.1),
      ) * 100,
    ) / 100;
  if (k <= 0 && left === p.pk.n && !p.pk.p) return p;
  const n = hundredths(left - k);
  return {
    ...p,
    hp: hundredths(p.hp - k),
    pk: n > 0 && p.hp - k > 0.1 ? { n, t: t + k * ARMS.painkiller.fade } : null,
  };
}
/* clocks that stop in a rest (the owner's, Nov 29 03:07Z and Nov 30 04:18Z, cmsg_01LTpp6fzv8sfYUR5KoHADKt6BE5y5wkMExgXbAyy1kq2i):
   the adrenaline shots' (s.hang.l4ad: id: when it wears off) and the drops' that do nothing without zombies, Instant
   Kill, Double Points and Speed Boost (s.hang.l4on: k: when it wears off; a Sale keeps going, its rest is when the
   merchant sells). Each one going is held far off while the rest lasts (key + "l": what it had left) and given back
   what it had left when the rest ends */
const AD_HELD = 1e9,
  HELD_IN_REST = { l4ad: () => true, l4on: (k) => k !== "sale" };
function restClocks(s, now) {
  for (const [key, ok] of Object.entries(HELD_IN_REST)) {
    const ad = s.hang[key] || {},
      held = s.hang[key + "l"] || {};
    if (resting(s, now)) {
      const go = Object.keys(ad).filter(
        (id) => ok(id) && ad[id] > now && ad[id] < now + AD_HELD / 2,
      ); // (one going and not held yet, or one given again in the rest: what it has now is held)
      if (!go.length) continue;
      s.hang[key + "l"] = {
        ...held,
        ...Object.fromEntries(go.map((id) => [id, ad[id] - now])),
      };
      s.hang[key] = {
        ...ad,
        ...Object.fromEntries(go.map((id) => [id, now + AD_HELD])),
      };
    } else if (s.hang[key + "l"]) {
      s.hang[key] = {
        ...ad,
        ...Object.fromEntries(
          Object.entries(held).map(([id, ms]) => [id, now + ms]),
        ),
      };
      s.hang[key + "l"] = null;
    }
  }
}
/* everyone up again, full: a new game, or a ghost back at the next round (where it stands now, or at a start spot) */
function bringBack(s, id, now, k, fresh) {
  const p4 = { ...(s.hang.l4p || {}) },
    was = p4[id] || {};
  if (isWild(s, id) && (fresh || !(s.hang.l4jhp || {})[id]))
    s.hang.l4jhp = { ...(s.hang.l4jhp || {}), [id]: hp0() }; // (Justin out there: his HP rolled as a zombie's, each game)
  p4[id] = { hp: isWild(s, id) ? wildMax(s, id) : L4.HP, at: now };
  s.hang.l4p = p4;
  if (fresh) {
    s.hang.l4a = { ...(s.hang.l4a || {}), [id]: freshKit(s) };
    s.hang.l4pt = {
      ...(s.hang.l4pt || {}),
      [id]: PTS.START,
    };
    s.hang.l4u = { ...(s.hang.l4u || {}), [id]: {} };
  } // (a ghost back at the next round keeps its weapons, its points and what it bought; its max HP went when it went down)
  if (s.players[id]) delete s.players[id].dead;
  const still = { ...(s.hang.still || {}) };
  delete still[id];
  s.hang.still = still;
  if (s.hang.ghost && s.hang.ghost[id]) {
    const g = { ...s.hang.ghost };
    delete g[id];
    s.hang.ghost = g;
  }
  if (fresh || was.gh) {
    const q = startSpot(k);
    s.pos[id] = {
      x: +(q.x / W).toFixed(5),
      y: +(q.y / H).toFixed(5),
      j: 0,
      z: 0,
      b: 0,
      tp: now,
    };
  }
}
/* bare floor: flat, nothing standing on it or right beside it, not by an opening or the fireplace, and far enough from
   the spots in out (the other drops) */
const bare = (x, y, out, far) =>
  playable(x, y) &&
  (!dp() || GS.inOpen(x, y)) && // (Downpour: drops come down inside the forest line, never out under the trees)
  Math.abs(heightAt(x, y)) < 1 &&
  !onPlatform(x, y) &&
  [
    [0, 0],
    [-50, 0],
    [50, 0],
    [0, -40],
    [0, 40],
  ].every(([dx, dy]) => !solidsAt(x + dx, y + dy, 0).length) &&
  OPENINGS.every((o) => Math.hypot(x - o.in[0], y - o.in[1]) > 200) &&
  Math.hypot(x - 2800, y - 1420) > 320 &&
  out.every(([a, b]) => Math.hypot(x - a, y - b) > far);
/* ---------- the drops (Stage 4, the owner's) ----------
   Each round: a 25% chance of one in its first 30 s, and then a 25% chance of a second 30 s after it; and on their own,
   a 5% chance of a Max Ammo in the first minute. When its time comes, the next zombie killed drops it where it fell
   (the owner's, Nov 3); it lies there 30 s (the owner's, Nov 17), into the next round too, and the first duck to walk
   over it takes it for everyone. Instant Kill, Double Points and Sale last 45 s, Speed Boost a minute (the owner's, Nov
   16). Which drop comes is a shuffle, one bag for the game: each comes once before any comes again, and Max Ammo never
   leaves the bag (the owner's, Nov 16). */
export const DROPS = ["kill", "nuke", "speed", "double", "sale", "ammo"]; // (Max Ammo, the likeliest, last: the owner's, Nov 18 10:38Z)
export const DROP = {
  CHANCE: 0.25,
  IN: 30000, // ms: the first drop, somewhere in the round's first 30 s
  AGAIN: 0.25, // and a second one
  GAP: 30000, // 30 s after the first
  AMMO: 0.05, // the Max Ammo of its own
  AMMO_IN: 60000, // in the round's first minute
  LIFE: 30000, // ms a drop lies there (it stays through a round's end; 30 s: the owner's, Nov 17 13:43Z)
  FOR: 45000, // ms Instant Kill, Double Points and Sale last, into the next round too (the owner's, Nov 16)
  SPEED_FOR: 60000, // ms Speed Boost lasts (the owner's, Nov 4)
  AMMO_W: 1.2, // once a drop comes, Max Ammo is this likely against 1 for each of the others (the owner's, Nov 4)
  REACH: LOOT_REACH, // world px: how near E takes one (l4ddloot.js), and a Sandbox orb is walked over
};
const DROP_NAMES = {
  kill: "Instant Kill",
  ammo: "Max Ammo",
  nuke: "Nuke",
  speed: "Speed Boost",
  double: "Double Points",
  sale: "Sale",
  coins: "Pocket Change",
};
export const dropName = (k) => DROP_NAMES[k] || k;
/* which drop: one from the game's bag (s.hang.l4bag: the ones not come yet), each as likely as the others, Max Ammo
   AMMO_W times as likely and always in it; the bag fills again once it's empty */
const BAGGED = DROPS.filter((k) => k !== "ammo");
function pickDrop(s) {
  const bag = s.hang.l4bag && s.hang.l4bag.length ? s.hang.l4bag : BAGGED,
    can = [...bag, "ammo"],
    w = (k) => (k === "ammo" ? DROP.AMMO_W : 1);
  let r = Math.random() * can.reduce((a, k) => a + w(k), 0),
    k = can[can.length - 1];
  for (const c of can)
    if ((r -= w(c)) < 0) {
      k = c;
      break;
    }
  const left = bag.filter((c) => c !== k);
  s.hang.l4bag = left.length ? left : [...BAGGED];
  return k;
}
/* when this round's drops come (ms after its start) and which: a random one, or the Max Ammo */
function dropPlan() {
  const q = [];
  if (Math.random() < DROP.AMMO)
    q.push([Math.round(rnd(0, DROP.AMMO_IN)), "ammo"]); // (the rarer, 5%, first: the owner's, Nov 18 10:38Z)
  if (Math.random() < DROP.CHANCE) {
    const t = rnd(0, DROP.IN);
    q.push([Math.round(t), ""]);
    if (Math.random() < DROP.AGAIN) q.push([Math.round(t + DROP.GAP), ""]);
  }
  return q.sort((a, b) => a[0] - b[0]);
}
/* a bare spot for a drop, inside or on the deck, away from the other drops */
function dropSpot(s) {
  const out = (s.hang.l4dr || []).map((d) => [d.x, d.y]);
  for (let k = 0; k < 400; k++) {
    const deck = Math.random() < 0.15,
      R = deck ? DECK : CABIN,
      x = Math.round(rnd(R.x0 + 110, R.x1 - 110)),
      y = Math.round(rnd(R.y0 + 80, R.y1 - 70));
    if (bare(x, y, out, 120)) return [x, y];
  }
  return null;
}
/* where a thing let go at (x, y), z world px up, comes to rest: the floor under it there, a roof, a car or the ground
   (layout.js floorH: the highest one at or below it). One rule for every drop, from any height (the owner's, Dec 1
   22:26Z: "It should sit on top of the object in which is walkable on"). As drop fields: { z } over the ground only */
export const restOn = (x, y, z) => {
  const h = floorH(x, y, z);
  return h > 0 ? { z: Math.round(h) } : {};
};
/* where a zombie fell (on the floor it stood on), or a bare spot near if that's out of reach */
const fellAt = (s, z) =>
  playable(z.x, z.y)
    ? [z.x, z.y, restOn(z.x, z.y, zOf(z, "zombie"))]
    : [...(dropSpot(s) || [z.x, z.y]), {}];
/* the drops due now come down, the old ones go; and what was taken wears off */
function dropTick(s, L, zs, now, T) {
  if (L.dq && L.dq.length && T >= L.dq[0][0]) {
    const [, k0] = L.dq[0];
    L.dq = L.dq.slice(1); // (L: the round, as l4Tick keeps it)
    L.due = [...(L.due || []), k0 || pickDrop(s)]; // (it waits for the next kill)
  }
  const was = s.hang.l4dr || [],
    ids = players(s);
  let dr = was.filter((d) => now < d.until);
  /* a special drop (Max Ammo, Nuke ...: one with no weapon or item in it) is taken by walking over it, on a phone and a
     computer alike (the owner's, Nov 28 01:57Z: "Special drops should not require interact button to pick up"); a
     weapon or an item still takes E (pickLoot) */
  for (const d of dr.filter((x) => !x.w)) {
    const by = ids.find((id) => {
      const p = s.pos[id];
      return (
        standing(s, id) &&
        p &&
        Math.hypot(p.x * W - d.x, p.y * H - d.y) < LOOT_REACH &&
        nearH(zOf(p), d.z || 0) // (on its floor: one on a roof isn't taken from under it)
      );
    });
    if (!by) continue;
    dr = dr.filter((x) => x !== d);
    takeDrop(s, d.k, by, now, ids, d.pts);
  }
  if (dr.length !== was.length) s.hang.l4dr = dr; // (only when one went: the state stays the same object)
  /* a drop due: the next zombie killed (a Nuke taken just now too) drops it where it fell */
  const fell = zs.filter((z) => z.st === 3 && T - z.d <= L4.FELL_MS); // (killed in the last second)
  if (L.due && L.due.length && fell.length) {
    const z = fell[Math.floor(Math.random() * fell.length)];
    const [x, y, on] = fellAt(s, z);
    layDrop(s, L.due[0], x, y, now, now + DROP.LIFE, "", on);
    L.due = L.due.slice(1);
  }
  const on = s.hang.l4on || {};
  if (Object.values(on).some((u) => u <= now)) {
    s.hang.l4on = Object.fromEntries(
      Object.entries(on).filter(([, u]) => u > now),
    ); // (what wore off)
    if (s.hang.l4sale && !s.hang.l4on.sale) s.hang.l4sale = null;
  }
}
/* the Nuke: each zombie it kills has a 5% chance of +250 more (the owner's, Nov 4) */
const NUKE_CRIT = 0.05;
/* what a drop does, for every duck */
/* E near something on the ground (l4ddloot.js lootAt): a drop for everyone, or a weapon or an item into my slots, as
   one bought (hand: the one in my hand) */
function pickLoot(s, id, mx, my, hand, now) {
  const d = lootAt(s, mx, my, now, zOf(s.pos[id]));
  if (!d || (d.w && !give(s, id, d.w, hand))) return false;
  s.hang.l4dr = s.hang.l4dr.filter((x) => x !== d);
  if (d.w) addFx(s, { kind: "l4take", by: id, who: [], w: d.w, t: now });
  else takeDrop(s, d.k, id, now, players(s), d.pts);
  return true;
}
function takeDrop(s, k, by, now, ids, pts = 0) {
  addFx(s, { kind: "l4drop", k, by, who: [], t: now });
  if (k === "kill" || k === "double")
    s.hang.l4on = { ...(s.hang.l4on || {}), [k]: now + DROP.FOR };
  else if (k === "speed") {
    s.hang.l4on = { ...(s.hang.l4on || {}), speed: now + DROP.SPEED_FOR };
    const ad = { ...(s.hang.l4ad || {}) };
    for (const id of ids) ad[id] = Math.max(ad[id] || 0, now + DROP.SPEED_FOR);
    s.hang.l4ad = ad; // (the adrenaline shot's speed, for everyone)
  } else if (k === "sale") {
    s.hang.l4on = { ...(s.hang.l4on || {}), sale: now + DROP.FOR };
    s.hang.l4sale = { used: {} }; // (a new Sale: every half price can be spent again)
  } else if (k === "coins")
    addPts(s, by, pts || POCKET_CHANGE.POINTS); // (a killed merchant's purse: its own, merchantDrops)
  else if (k === "ammo") maxAmmo(s);
  else if (k === "nuke") s.hang.l4nk = { at: now + NUKE.SWEEP }; // (it goes off once the sweep covers the screen: nukeTick)
}
/* the Nuke on every screen (owner 2026-11-16, l4dd.js nukeScreen): grey static sweeps out over the screen in a second,
   then every zombie dies at once, burnt and blown apart, while the static covers them, so only the aftermath is ever
   drawn. Their bodies lie there 15 s (the others' 4 s) */
const NUKE = { SWEEP: 1000, DEAD: 15000 };
function nukeTick(s, zs, now, ids) {
  const N = s.hang.l4nk;
  if (!N || N.ids || now < N.at) return;
  const T = now - s.hang.l4.t0,
    killed = [];
  let hp = 0,
    crits = 0;
  for (const z of zs)
    if (z.st !== 3) {
      hp += z.hp;
      z.hp = 0;
      die(z, T);
      s.hang.zw = { ...(s.hang.zw || {}), [z.i]: explodedLook(z.i + N.at) }; // (every one burnt and blown apart, in one of the few looks made beforehand: some headless, some with the beak and an eye gone; wounds.js)
      killed.push(z.i);
      if (Math.random() < NUKE_CRIT) crits++;
    }
  s.hang.l4nk = { at: N.at, ids: killed.length ? killed : [-1] };
  const each =
    (hp * PTS.HIT + crits * PTS.NUKE_CRIT) *
    ((s.hang.l4on || {}).double ? 2 : 1);
  for (const id of ids) zPts(s, id, each); // (every duck gets the points for all of it: the owner's, Nov 4)
}
/* Downpour: the trooper's body in the gas station (stationmap.js TROOPER) is gone from round 12 on, its pool of blood
   left where it lay, but only once nobody can see it: whoever is in the gas station or near it would, so it waits for
   a round or a rest when they're all away (the owner's, Nov 19 10:22Z: "the corpse in the gas station disapears but
   the puddle of blood stays IF the body isnt on a players screen ... The check for this should be every 30 secods maybe
   or something slow"). s.hang.l4.tg: gone. The host's clock for the next look: s.hidden.l4tg */
const TROOP = { ROUND: 12, EVERY: 30000, SEE_X: 1100, SEE_Y: 800 };
function troopTick(s, now, ids) {
  const L = s.hang.l4,
    hid = s.hidden || {};
  if (!dp() || !L || L.tg || (L.r || 0) < TROOP.ROUND) return;
  if (hid.l4tg && now < hid.l4tg) return;
  s.hidden = { ...hid, l4tg: now + TROOP.EVERY };
  const sees = (id) => {
    const p = s.pos[id];
    if (!p || isWild(s, id) || p.x < 0) return false;
    const x = p.x * W,
      y = p.y * H;
    return (
      whereIn(x, y, zOf(p)) === STATION ||
      Math.hypot(
        (x - GS.TROOPER.x) / TROOP.SEE_X,
        (y - GS.TROOPER.y) / TROOP.SEE_Y,
      ) < 1
    ); // (in there, or near enough that a screen could show it through a window or a hole in the roof)
  };
  if (!ids.some(sees)) s.hang.l4 = { ...L, tg: 1 };
}
/* Downpour's lightning (the owner's, Nov 16 23:15Z): each round has a 1% chance of a strike, some time in it, on a
   zombie out in the open that a duck has on screen. It dies burnt (no points: nobody killed it), and each strike has a
   1% chance of another one right after. Waits while there's no such zombie. s.hang.l4lt { next: when it strikes (0:
   no more this round), hit: [x, y, when] the last strike, for every screen's bolt and flash (l4ddrain.js) } */
const BOLT = {
  P: 0.01,
  AGAIN: 0.01,
  FROM: 5000,
  TO: 40000,
  RETRY: 2000,
  NEXT: 450,
};
function boltTick(s, zs, now, ids) {
  const B = s.hang.l4lt;
  if (!B || !B.next || now < B.next) return;
  const pts = ids.filter((id) => standing(s, id)).map((id) => toPx(s.pos[id])),
    can = zs.filter(
      (z) =>
        z.st !== 3 &&
        !GS.buildingAt(z.x, z.y) &&
        pts.some(
          ([a, b]) =>
            Math.abs(z.x - a) < VIEW.x * 0.7 &&
            Math.abs(z.y - b) < VIEW.y * 0.7, // (well inside the screen, so it's seen)
        ),
    );
  if (!can.length) {
    s.hang.l4lt = { ...B, next: now + BOLT.RETRY };
    return;
  }
  const z = can[Math.floor(Math.random() * can.length)];
  z.hp = 0;
  die(z, now - s.hang.l4.t0);
  s.hang.zw = { ...(s.hang.zw || {}), [z.i]: explodedLook(z.i + now) }; // (burnt, as the Nuke leaves them: wounds.js)
  s.hang.l4lt = {
    next: Math.random() < BOLT.AGAIN ? now + BOLT.NEXT : 0,
    hit: [Math.round(z.x), Math.round(z.y), now],
  };
}
/* a body the Nuke left: it lies there longer */
const nuked = (s, z) => !!s.hang.l4nk && (s.hang.l4nk.ids || []).includes(z.i);
/* Max Ammo: every weapon that refills is full again, the grenades too (3); the medkit doesn't come back this way (it
   never refills) */
function maxAmmo(s) {
  const am = { ...(s.hang.l4a || {}) };
  for (const id of Object.keys(am)) {
    const m = { ...am[id], am: { ...am[id].am }, g: ARMS.grenade.most };
    for (const w of m.sl || [])
      if (fullAmmo(w) && w !== "medkit" && w !== "bandage")
        m.am[w] = fullAmmo(w);
    m.rl = 0;
    m.rw = "";
    am[id] = m;
  }
  s.hang.l4a = am;
}
function setUp(s, now) {
  helperOut(s); // (a new game: Justin and Ethan go)
  s.hang.l4 = { r: 1, next: 1, over: null, g: now }; // (g: when this game began, for the stats)
  s.hang.l4ern = null; // (a new game: the prices as they began, priceUp)
  s.hang.l4pc = {};
  s.hang.l4nv = null;
  s.hang.l4sm = []; // (the last game's smoke gone)
  s.hang.l4adl = null;
  s.hang.l4ad = null; // (nor an adrenaline shot held far off in the last game's rest)
  s.hang.zp = [];
  s.hang.zs = {};
  s.hang.zl = {};
  s.hang.zw = {};
  syncMap();
  s.hang.brd = Object.fromEntries(
    OPENINGS.filter((o) => !o.nb).map((o) => [o.id, L4.BOARDS]),
  ); // (Downpour's fences have no boards)
  delete s.pw; // (every duck starts the game whole: no wounds or head off left from the last one, wounds.js)
  s.hang.l4p = {};
  s.hang.l4a = {};
  s.hang.l4pt = {};
  s.hang.l4u = {};
  s.hang.l4inv = {};
  s.hang.l4dr = [];
  s.hang.l4nk = null;
  s.hang.l4on = {};
  if (s.hang.l4onl) s.hang.l4onl = null; // (none held from the last game's rest)
  s.hang.l4sale = null;
  s.hang.l4bag = [...BAGGED];
  s.hang.l4b = {};
  s.hang.l4f = {};
  powerSetUp(s); // (the power is cut: the lamps are dark; the fires burn; Downpour's generator runs its first round. Its box and its four parts: l4ddpower.js)
  s.hang.l4k = [];
  s.hang.l4cr = null; // (a crate from the last game doesn't land in this one)
  s.shots = [];
  s.hidden = { ...(s.hidden || {}), l4back: {} }; // (the ducks that left this game: what they had, for when they're back)
  players(s).forEach((id, k) => bringBack(s, id, now, k, true));
  if (!dp() && s.options.wildJustin)
    for (const b of Object.keys(WILD_BREEDS)) helperIn(s, now, b); // (the Justin in Duck Cabin setting brings him to the cabin; Downpour rolls them each round: wildsRound)
  newRound(s, 0, now, 0);
  s.hang.l4 = {
    ...s.hang.l4,
    n: 0,
    dq: [],
    wait: { r: 1, v: {} },
  }; // (round 0: no zombies until enough ducks are ready; then round 1, never another starting round: the owner's, Nov 29 03:24Z)
  merchantSetUp(s);
  restCome(s, now); // (round zero's rest)
}
export const GO_MS = 3000; // ms of "Round N" after the vote, before its zombies come
/* who End turn waits on: Justin and Ethan never count toward a turn */
const voters = (s) => players(s).filter((id) => !isHelper(s, id));
export const waitNeed = (s) =>
  Math.max(1, Math.ceil(voters(s).length * shareOf(s) - 1e-9));
export const waitVotes = (s) => {
  const w = s.hang && s.hang.l4 && s.hang.l4.wait;
  return w ? voters(s).filter((id) => w.v[id]).length : 0;
};
function waitTick(s, now) {
  const L = s.hang.l4,
    w = L.wait;
  if (!w || isSb(s)) return false; // (Sandbox: the rest never ends, so no zombies ever come: sandboxrules.js)
  if (waitVotes(s) < waitNeed(s)) return false;
  merchantGo(s, now); // (the zombies are coming: he runs)
  newRound(s, w.r, now, GO_MS);
  return true;
}
rule("l4", {
  only: "l4dd",
  ghosts: true,
  init: () => ({ power: 0, ghost: {}, still: {} }),
  start(s, now) {
    setUp(s, now);
  },
  join(s, id) {
    const now = Date.now(),
      back = ((s.hidden || {}).l4back || {})[id],
      others = players(s).filter(
        (o) => o !== id && !isWild(s, o) && !isHelper(s, o),
      );
    if (back) {
      /* a duck that was in this game before (lag, a rejoin) gets back exactly what it had (the owner's, Nov 19 19:27Z:
         "it should just carry over with what they last had during that game") */
      bringBack(s, id, now, players(s).indexOf(id), false);
      s.hang.l4a = { ...(s.hang.l4a || {}), [id]: back.a };
      s.hang.l4pt = { ...(s.hang.l4pt || {}), [id]: back.pt };
      s.hang.l4u = { ...(s.hang.l4u || {}), [id]: back.u };
      const gone = { ...s.hidden.l4back };
      delete gone[id];
      s.hidden = { ...s.hidden, l4back: gone };
      return;
    }
    bringBack(s, id, now, players(s).indexOf(id), true);
    /* a brand-new joiner: the average of the players' points, in fives, and the pistol (the fresh kit's) */
    if (others.length)
      s.hang.l4pt = {
        ...s.hang.l4pt,
        [id]: fives(
          others.reduce((n, o) => n + ptsOf(s, o), 0) / others.length,
        ),
      };
  },
  left(s, id) {
    if (s.hang.l4a && s.hang.l4a[id] && !isWild(s, id) && !isHelper(s, id))
      s.hidden = {
        ...(s.hidden || {}),
        l4back: {
          ...((s.hidden || {}).l4back || {}),
          [id]: {
            a: s.hang.l4a[id],
            pt: ptsOf(s, id),
            u: (s.hang.l4u || {})[id] || {},
          },
        },
      };
    for (const k of ["l4p", "l4a", "l4b", "l4f", "l4pt", "l4u"])
      if (s.hang[k] && s.hang[k][id] !== undefined) {
        const o = { ...s.hang[k] };
        delete o[id];
        s.hang[k] = o;
      }
    const p4 = s.hang.l4p || {},
      now = Date.now();
    for (const [t, p] of Object.entries(p4))
      if (p.rv && p.rv.by === id)
        s.hang.l4p = {
          ...p4,
          [t]: { ...p, rv: null, dn: p.dn + (now - p.rv.at) },
        }; // (the bleeding-out waited meanwhile)
  },
  act(s, a, now) {
    return l4Act(s, a, now);
  },
  tick(s, now) {
    return l4Tick(s, now);
  },
});

/* ---------- what a duck does: E (revive, board up), key 0 (the flashlight), Play again ---------- */
/* the zombie game starts over (Play again, or Sandbox's "Start over" when everyone's out: rules.js); in Sandbox every
   life comes back, and every duck stands at a start spot of the Sandbox's */
export function l4Again(s, now) {
  setUp(s, now);
  if (!isSb(s)) return;
  s.sb = { ...s.sb, died: {} };
  for (const id of players(s)) {
    const q = sbPlayerSpot(s, id, W, H, (x, y, z) =>
      standable(x * W, y * H, z),
    );
    if (q && s.pos[id])
      s.pos[id] = { ...s.pos[id], x: q.x, y: q.y, z: q.z || 0, tp: now }; // (tp: my own screen takes the host's word for it, game.js)
  }
}
function l4Act(s, a, now) {
  const id = a.id,
    L = s.hang.l4,
    me = s.pos[id];
  if (!L || !me) return false;
  if (a.do === "again") {
    if (!L.over || s.hostId !== id) return false;
    l4Again(s, now);
    return true;
  }
  if (a.do === "fl") {
    const f = { ...(s.hang.l4f || {}) };
    if (f[id]) delete f[id];
    else f[id] = 1;
    s.hang.l4f = f;
    return true;
  }
  if (a.do === "endturn") {
    if (L.over || !L.wait || isHelper(s, id) || isSb(s)) return false; // (Sandbox: round 0 for good, no End turn) // (Justin can't end a rest phase: the owner's, Nov 17 13:38Z)
    const v = { ...L.wait.v };
    if (a.on === false) delete v[id];
    else v[id] = 1;
    s.hang.l4 = { ...L, wait: { ...L.wait, v } };
    waitTick(s, now);
    return true;
  } // (End turn, or Ready in round 0; ghosts and downed ducks may press it too)
  if (a.do === "sk") {
    const p4 = s.hang.l4p || {},
      p = p4[id];
    if (L.over || !p || !p.dn || !p.sk || p.skAt || !hasSafe(s, id))
      return false;
    s.hang.l4p = { ...p4, [id]: { ...p, skAt: now + SAFE.GLOW, rv: null } };
    return true;
  } // (Safe Keeping: I get myself up, E while down)
  if (L.over || !standing(s, id)) return false;
  const [mx, my] = toPx(me);
  if (a.do === "rev") {
    const t = String(a.on || ""),
      p4 = s.hang.l4p || {},
      tp = p4[t],
      pos = s.pos[t];
    if (!tp || !tp.dn || !pos || t === id) return false;
    if (!a.hold) {
      if (!tp.rv || tp.rv.by !== id) return false;
      s.hang.l4p = {
        ...p4,
        [t]: { ...tp, rv: null, dn: tp.dn + (now - tp.rv.at) },
      }; // (a revive pauses the bleeding-out: it goes on from where it was, the owner's, Nov 17 11:07Z)
      return true;
    }
    const [tx, ty] = toPx(pos);
    if (Math.hypot(tx - mx, ty - my) > L4.REACH * 1.6) return false;
    if (tp.ex) return false; // (dead for good: never brought back)
    if (tp.rv && tp.rv.by !== id && s.pos[tp.rv.by]) return false; // (someone else is at it)
    if (me.w === "medkit" && hasLeft(s, id, "medkit")) {
      /* a medkit in my hand: up at once, full, with what they bought; the medkit is used up (the owner's, Nov 16), and
         stays in its slot, empty (Nov 18 12:19Z) */
      getUp(s, t, now, true);
      const kit = kitOf(s, id);
      s.hang.l4a = {
        ...s.hang.l4a,
        [id]: { ...kit, am: { ...kit.am, medkit: [0, 0] } },
      };
      addFx(s, { kind: "l4medrev", by: id, who: [t], t: now });
      return true;
    }
    s.hang.l4p = { ...p4, [t]: { ...tp, rv: { by: id, at: now } } };
    return true;
  }
  if (a.do === "board") {
    const o = openingById(a.o),
      b = { ...(s.hang.l4b || {}) };
    if (!a.hold) {
      if (!b[id]) return false;
      delete b[id];
      s.hang.l4b = b;
      return true;
    }
    if (!o || o.nb || Math.hypot(o.in[0] - mx, o.in[1] - my) > L4.REACH * 1.6)
      return false;
    if ((s.hang.brd || {})[o.id] >= L4.BOARDS) return false;
    b[id] = { o: o.id, at: now };
    s.hang.l4b = b;
    return true;
  }
  if (a.do === "buy")
    return buy(
      s,
      id,
      String(a.what || ""),
      mx,
      my,
      a.hand,
      now,
      String(a.mk || ""),
    );
  if (a.do === "pick") return pickLoot(s, id, mx, my, a.hand, now);
  if (a.do === "crate") return crateTake(s, id, a, mx, my, now);
  if (a.do === "power") return powerAct(s, id, now, mx, my, PH, !!a.sw);
  if (a.do === "pump") return powerPump(s, id, now, mx, my, PH);
  if (a.do === "angel")
    return machineBuy(s, id, String(a.what || ""), mx, my, PH); // (an upgrade from the Angel machine: l4ddangel.js)
  return false;
}
/* what a merchant sold, said in the chat by the buyer's tag (the owner's, Nov 19 19:27Z: "what the merchant sells to a
   player should be said in the text chat in the bottom left"); chat.js shows the name as it shows a tag */
const soldSays = (s, id, text) => {
  logIn(s, {
    sys: true,
    by: id,
    buy: text,
    text: (s.players[id] || {}).name + " " + text,
  });
};
/* the merchant: gas in the cabin (powerGas), or something from his stock (merchantBuy). Upgrades are the Angel
   machine's (buyUp; the owner's, Nov 28 21:12Z: "The merchant no longer sells upgrades") */
export const merchantKey = (m) => (m ? `${m.v}:${m.id}` : "");
function buy(s, id, what, mx, my, hand, now, mk) {
  const k = mk
    ? merchantsOf(s).findIndex(
        (m) => m && m.st === "here" && merchantKey(m) === mk,
      )
    : nearestMerchant(s, mx, my); // (several here: the one whose page I bought from (mk), else the one I'm at)
  return k >= 0 && asMerchant(s, k, () => buy1(s, id, what, mx, my, hand, now));
}
function buy1(s, id, what, mx, my, hand, now) {
  if (what === "gas") {
    const ok = !dp() && atMerchant(s, mx, my) && powerGas(s, id, now, PH);
    if (ok) soldSays(s, id, "bought 25% of a jerry can from the merchant.");
    return ok;
  }
  return merchantBuy(s, id, what, mx, my, hand, now);
}
/* an upgrade bought (the Angel machine's: l4ddangel.js machineBuy), while I can have more of it and have the points */
function buyUp(s, id, what) {
  const it = SHOP.find((x) => x.id === what),
    up = upOf(s, id),
    n = up[what] || 0;
  if (!it || n >= it.most) return false;
  const price = priceFor(s, id, what, n);
  if (ptsOf(s, id) < price) return false;
  addPts(s, id, -price);
  if (saleOn(s) && price < fives(priceOf(what, n) * priceUp(s), 1)) {
    // (under the full price as it is now, prices up with the points: half off, used)
    const sale = s.hang.l4sale,
      used = sale.used || {};
    s.hang.l4sale = {
      ...sale,
      used: { ...used, [id]: { ...(used[id] || {}), [what]: 1 } },
    };
  } // (its half price is spent)
  s.hang.l4u = { ...(s.hang.l4u || {}), [id]: { ...up, [what]: n + 1 } };
  soldSays(s, id, `bought ${it.name} from the Angel machine for ${price}.`);
  if (what === "hp") {
    const p4 = s.hang.l4p || {};
    if (p4[id]) s.hang.l4p = { ...p4, [id]: { ...p4[id], hp: p4[id].hp + 1 } };
  } // (the new HP comes full)
  return true;
}
/* the next one a bag gives duck by duck (bag: its things left, in their shuffled order; all: everything in it): the
   first one left the duck doesn't have. What it has is skipped and keeps its place (the owner's, 12:32Z: owned things
   are skipped and keep their place; a used-up item or an empty gun is still in its slot, so it never comes again). A
   bag with nothing left it can give is filled again, shuffled. Null: the duck has all of it (that bag is skipped).
   Returns [the one, what's left] */
function fromBag(left, all, has) {
  const one = (list) => list.find((w) => !has(w));
  let rest = left && left.length ? left : shuffled(all),
    w = one(rest);
  if (w === undefined && rest.length < all.length) {
    rest = shuffled(all);
    w = one(rest);
  }
  if (w === undefined) return [null, rest];
  const i = rest.indexOf(w); // (one of it: a bag can hold a thing twice, the pistol bag)
  return [w, [...rest.slice(0, i), ...rest.slice(i + 1)]];
}
function shuffled(xs) {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
/* one weapon slot's roll from a merchant's bags (merchantStock): the weapon bags in turns, the next one that still has
   something for this duck (one it has all of is skipped and keeps its turn); has(w): skipped, kept in place. [what it
   gave (or null), the bags after] */
function bagRoll(bags0, has) {
  const bags = { ...bags0, b: { ...(bags0.b || {}) } },
    weapon = BAGS.weapon,
    names = Object.keys(weapon),
    can = (n) => weapon[n].some((w) => !has(w));
  const [n, turns] = fromBag(bags.w, names, (x) => !can(x));
  bags.w = turns;
  if (!n) return [null, bags];
  const [w, rest] = fromBag(bags.b[n], weapon[n], has);
  bags.b[n] = rest;
  return [w, bags];
}
/* Justin as a helping player is off since Nov 16 (the owner's: "Justin will be removed from the zombie game because I do
   not want to force him into it"): the General Settings Justin switch doesn't bring him in */
export const HELPER = { on: false };
export const isHelper = (s, id) => !!(s.players[id] && s.players[id].helper);
/* Justin in Dead Ducks Arcade (the owner's, Nov 17; Duck Cabin too, by default, Nov 17 20:02Z: "he spawns in cabin now
   by default the same, without a weapon and cannot get a weapon"): the map starts with him out there, unarmed and
   running from the zombies, for good: nobody can give him a weapon, and he has nothing to use when he is down. He has WILD.hp HP and
   gets 1 back every WILD.regen ms; zombies and players can hurt and kill him (ex: dead for good: his body stays, nobody
   can revive him, he never comes back, not at a new round either). He joins as a player (helperIn) with no weapon and
   no points */
export const WILD = { hp: 6, regen: 60000 };
/* who is out there (the owner's, Nov 21 16:40Z: "Ethan is a character like Justin, and he spawns in cabin, or he spawns in
   downpour"; 16:45Z: "We can make it to where Ethan can spawn in and Justin ... they both spawn in"): one brain, a breed
   for each, every one out at once, each with its own slot id and its own HP, crying and lines. look: what he wears (a
   function, so a spawn can vary it); lines: what he says, or none (Ethan says nothing until I write his); kill: whether
   a player who downs him gets a Justin kill (unlocks.js) */
export const WILD_BREEDS = {
  justin: {
    id: "b-justin",
    name: "Justin",
    look: () => ({ ...JUSTIN }),
    lines: {
      say: E_LINES,
      god: GOD_LINES,
      death: DEATH_LINES,
      angry: GOD_LINES,
    },
    kill: true,
    round: 0.25, // (Downpour: the chance he's out there a round, rolled as each starts: the owner's, Dec 1 22:30Z, "It's only a 25% chance")
    coins: true, // (his pocket change, POCKET_CHANGE: only Justin's, the owner's, Nov 23 00:32Z "Ethan ... does not drop pocket change")
  },
  ethan: {
    id: "b-ethan",
    name: "Ethan",
    look: () => ({ ...ETHAN, outfit: { ...ETHAN.outfit, ...jerseyOf() } }),
    lines: null,
    kill: false,
    round: 0.05, // ("And Ethan is only a 5% chance that he spawns on Downpour")
  },
};
/* Downpour: as each round starts (round zero's rest too), each of them is out there for it or not, a true random roll of
   its breed's round chance; one who isn't goes, and one who is comes (if he's not already there) */
function wildsRound(s, now) {
  for (const [b, B] of Object.entries(WILD_BREEDS))
    if (Math.random() < B.round) helperIn(s, now, b);
    else helperDrop(s, B.id);
}
const wildBreedOf = (s, id) =>
  WILD_BREEDS[
    (s && s.players && s.players[id] && s.players[id].breed) || "justin"
  ] || WILD_BREEDS.justin;
/* every one of them out there, standing or not */
export const wilds = (s) => players(s).filter((id) => isWild(s, id));
/* his HP: rolled as a zombie's is, once a game (s.hang.l4jhp: the owner's, Nov 19 22:25Z, "Justin, I don't know if he
   has as much HP as the zombies, but he should. And you know, HP can be randomly determined in that way"); WILD.hp
   before a roll */
const wildMax = (s, id) => ((s && s.hang && s.hang.l4jhp) || {})[id] || WILD.hp;
/* the zombies and Justin out there (the owner's, Nov 17 20:37Z: "zombies dont chase justin forever they give up very
   quickly and the last 1/10th of zombies never chase justin. ZOmbies need to be twice as close to justin to want to
   chase him compared to a player"): to a zombie he counts as far times as far as he is; one that has chased him give ms
   lets him be for off ms; the last tenth (last) of a round's zombies never go for him */
export const JCHASE = { far: 2, give: 5000, off: 20000, last: 0.1 };
/* hurt, he cries (the tears eyes, as Mad God Justin's when he loses) for CRY.ms while he sprints away from where it came
   from (the owner's, Nov 17 20:37Z: "his character should use the cry effect already in the game for ten seconds after
   taking one damage", "JUSTIN CRIES AND SPRINTS ! HE DOESNT STAND AROUND"): s.hang.l4jcry { t, x, y } */
const CRY = { ms: 10000 };
export const wildCrying = (s, id, now) => {
  const c = isWild(s, id) && s.hang && (s.hang.l4jcry || {})[id];
  return !!c && now < c.t + CRY.ms && !isDown(s, id);
};
/* what Justin says besides his everyday lines: hurt by a player, an aggressive line; going down, a death line. Each
   list is a shuffled bag, every line once before any comes again (s.hang.l4jl { key: [line numbers left] }) */
/* hurt by a player, an aggressive line (his GOD_LINES, a bag of them), every single time (the owner's, Nov 19 19:27Z:
   "He should dialogue every time you damage him in an aggressive way"); a new line takes the place of the one over him
   (one bubble for each duck, game.js bubbles), so they never stack */
/* his everyday lines, all of them, as often as in Duck Cabin (the owner's, Nov 17 20:02Z: "he sounds off all his annoying
   lines unrestricted like he does in cabin with the same frequency"): justin.js' own timings, a random one of E_LINES
   every SAY_EVERY seconds and one of his GOD_LINES every GOD_EVERY seconds, whatever is going on round him */
function justinChat(s, now) {
  for (const id of wilds(s)) {
    const L = wildBreedOf(s, id).lines,
      q = P4(s, id);
    if (!L || !q || q.dn || q.gh) continue;
    const all = { ...(s.hang.l4jc || {}) },
      at = { ...(all[id] || {}) },
      sec = ([a, b]) => rnd(a, b) * 1000;
    if (!at.e) at.e = now + sec(SAY_EVERY) * 0.5;
    if (!at.g) at.g = now + sec(GOD_EVERY);
    let text = null;
    if (now >= at.e) {
      at.e = now + sec(SAY_EVERY);
      text = L.say[Math.floor(Math.random() * L.say.length)];
    } else if (now >= at.g) {
      at.g = now + sec(GOD_EVERY);
      text = L.god[Math.floor(Math.random() * L.god.length)];
    }
    if (JSON.stringify(at) !== JSON.stringify(all[id]))
      s.hang.l4jc = { ...all, [id]: at };
    if (text) logIn(s, { from: id, to: null, text });
  }
}
function justinSays(s, id, key) {
  const L = wildBreedOf(s, id).lines,
    list = L && L[key],
    bags = { ...(s.hang.l4jl || {}) };
  if (!list) return;
  const mine = { ...(bags[id] || {}) };
  let bag = mine[key] && mine[key].length ? [...mine[key]] : null;
  if (!bag) {
    bag = list.map((_, i) => i);
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
  }
  const n = bag.pop();
  mine[key] = bag;
  bags[id] = mine;
  s.hang.l4jl = bags;
  logIn(s, { from: id, to: null, text: list[n] });
}
export function isWild(s, id) {
  return !!(s && s.players && s.players[id] && s.players[id].wild);
}
function helperIn(s, now, breed) {
  const B = WILD_BREEDS[breed],
    id = B.id;
  if (s.players[id]) return;
  s.players[id] = {
    id,
    name: B.name,
    ...(breed !== "justin" ? { breed } : {}),
    bot: true,
    helper: 1,
    wild: 1,
    duck: B.look(),
    card: {},
    nameStyle: {},
    ready: true,
    joined: now,
  };
  s.seat.push(id);
  bringBack(s, id, now, players(s).length, true);
  const kit = freshKit(s);
  kit.sl = kitSlots([]);
  kit.am = {};
  s.hang.l4a = { ...s.hang.l4a, [id]: kit };
  s.hang.l4pt = { ...s.hang.l4pt, [id]: 0 };
  s.pos[id] = { ...s.pos[id], w: "" };
}
/* Justin goes (a new game, the lobby) */
export function helperOut(s) {
  for (const b of Object.values(WILD_BREEDS)) helperDrop(s, b.id);
}
function helperDrop(s, id) {
  if (!s.players[id]) return;
  delete s.players[id];
  s.seat = s.seat.filter((t) => t !== id);
  if (s.pos) delete s.pos[id];
  if (s.rainbow) delete s.rainbow[id];
  if (s.pw && s.pw[id]) {
    const pw = { ...s.pw };
    delete pw[id];
    s.pw = pw;
  } // (his wounds go with him: a retry's Justin starts whole, his head on. The owner's, Nov 19 01:00Z: "Justin spawned in without his head in a retry of the game")
  if (s.hang)
    for (const k of ["l4p", "l4a", "l4b", "l4f", "l4pt", "l4u"])
      if (s.hang[k] && s.hang[k][id] !== undefined) {
        const o = { ...s.hang[k] };
        delete o[id];
        s.hang[k] = o;
      }
}
/* the slot w would go to in duck id's bar (hand0: the weapon it holds), or -1 when it can't take it: a melee weapon the
   first; a gun the secondary or a primary (kitslots.js gunSlotFor); a special an empty item slot, else one used up, else
   the one in hand, else the first (ITEM_SLOTS). The hotbar shows it before (l4ddbar.js) */
export function slotFor(s, id, w, hand0) {
  const kit = kitOf(s, id),
    kind = kindOf(w),
    used = (i) => {
      const c = (kit.am || {})[kit.sl[i]];
      return !!c && c[0] + c[1] <= 0;
    },
    mine = kit ? kit.sl.indexOf(w) : -1;
  if (!kit) return -1;
  if (mine >= 0) return buysAgain(s, id, w) ? mine : -1; // (an item of mine used up, or a bandage under 4: one more in it)
  const hand = kit.sl.includes(hand0) ? hand0 : ((s.pos || {})[id] || {}).w;
  if (kind === "ranged") return gunSlotFor(kit.sl, w, hand); // (kitslots.js)
  if (kind !== "special") return kind === "melee" ? 0 : -1;
  const its = ITEM_SLOTS.filter((i) => i < kit.sl.length);
  return (
    its.find((i) => !kit.sl[i]) ??
    its.find(used) ??
    its.find((i) => kit.sl[i] === hand) ??
    ITEM_SLOTS[0]
  );
}
export function give(s, id, w, hand0) {
  const kit = kitOf(s, id);
  if (kit && kindOf(w) === "grenade") {
    const same = throwOf(kit) === w,
      g = same ? kit.g || 0 : 0;
    if (g >= ARMS.grenade.most) return false;
    s.hang.l4a = { ...s.hang.l4a, [id]: { ...kit, gt: w, g: g + 1 } };
    return true;
  } // (a throwable: one more of mine, or it takes the place of the other kind)
  const k = slotFor(s, id, w, hand0);
  if (k < 0) return false;
  const old = kit.sl[k],
    am = { ...kit.am },
    had = old === w ? (am[w] || [0])[0] : 0; // (bandages I hold: one more, buysAgain)
  delete am[old];
  const du = { ...(kit.du || {}) };
  delete du[old];
  delete du[w]; // (a melee weapon comes whole)
  const lm = { ...(kit.lm || {}) };
  delete lm[old];
  delete lm[w]; // (it comes plain: a loot orb's numbers are set after, l4Loot)
  if (fullAmmo(w)) am[w] = had ? [had + 1, 0] : fullAmmo(w);
  if (!had && isSb(s) && s.sb && s.sb.it) {
    const g = sbItemMods(s, w); // (Sandbox: G's ammo for every copy of it, plan Loot 5; one more of a stack stays one more)
    if (g.ammo != null || g.ammoP != null || g.inf != null || g.n != null)
      am[w] = ammoFor(w, g, g.inf) || am[w];
  }
  const sl = [...kit.sl];
  sl[k] = w;
  if (old === "nightvision") nvSet(s, id, false); // (replaced: it's off, the owner's, Nov 29 03:24Z)
  s.hang.l4a = {
    ...s.hang.l4a,
    [id]: {
      ...kit,
      sl,
      am,
      du,
      lm,
      ...(kit.rw === old ? { rl: 0, rw: "" } : {}),
    },
  };
  return true;
}
/* ---------- the merchant (the owner's, Nov 18 13:46Z) ----------
   Justin's Butler and the Priest are now two of many merchants (merchants.js: who they are and how they look). One
   comes on round zero for sure, and then as each round ends, 1 time in 4 ("There is a 25% chance the merchant arrives
   every round AND one merchant is always there on round zero"), with "The Merchant has Arrived" where a drop's name
   shows. In the cabin he comes up the balcony's stairs, breaking their boards if they're up, and walks to the Butler's
   spot; on Downpour he climbs over the fence nearest the chapel and walks to the Priest's. Any merchant on either map.
   What he sells (MERCH, merchantStock): a slot each for two weapons, a common, bandages, now and then an item or
   grenades, and rarely Safe Keeping; never ammo. Its price is its color's: plain 300, green 500, blue 750, purple
   1,500, the bow 250; the last one bought is gone for this visit, for everyone. No upgrades: those are the Angel
   machine's (the owner's, Nov 28 21:12Z). In the cabin he always has gas (the pump's 25% for the pump's price, never running out). The Sale halves his prices
   too.
   Walking up to him he greets you; a player who hurts him and doesn't kill him gets one line, and he runs: off the
   balcony in the cabin, over the fence on Downpour. When the next round's zombies come he says a leaving line and runs
   the same way, and the zombies chase him as they do a duck (as they do Justin out there: JCHASE) until he's over the
   fence or off the balcony. He can be killed (by anyone's weapons, or the zombies' claws), and stays dead for the rest
   of the game, his body left where he fell (the zombies leave it be); no revive. Who comes is a weighted pick
   (merchantCome, MERCH.AGAIN and BUILD): the one who just came is less likely next time; one a player hurt never comes
   back. Each has his own favorite stock (favStock), the same each visit, full again, plus bandages while a duck is low. He has 3 or 4 HP and walks as a duck does, and gets away no faster: the shared slow
   speed (npcshared.js NPC_RUN, merchantSprints).
   s.hang.l4m (online): { v: the visit, id: who (merchants.js), roll: his look, st: "in" (walking in), "here", "out"
   (running away), "fight" (going after foe where he can't run), "jump" (off the balcony or over the fence: gone in a
   moment) or "dead", x, y (world px), f: his facing, foe: the duck that hurt him last,
   hp, stock: [[weapon, price]], say: { n, t, text } his last line, c: 1 while he's past the zombies' reach }
   s.hidden.l4mh (the host's): { pw: { id: his weight in the pick }, fav: { id: his stock }, dead: [ids], ban: [ids]
   (hurt by a player: never again), cur: the last one to come, bags: his weapon bags (bagRoll), lines: the
   three line bags, near: { id: 1 } the ducks he greeted standing by him, route: [legs], p: the leg he's on, t: since
   when, tk: his last step } */
export const MERCH = {
  BOW: 250,
  PRICES: TIER_PRICES,
  NADE_EACH: 150, // (a grenade a buy, up to ARMS.grenade.most: the owner's, Nov 28 03:28Z, "they buy 1 grenade at a time with a maximum of 4"; Adam's 150)
  /* his slots (merchantStock, the owner's, Nov 29 02:32Z): WEAPONS weapon slots; the common slot's own bag; Safe
     Keeping's chance, one player and more ("3% chance when it's only single player", "2% chance when there's more than
     one player", 02:00Z) */
  WEAPONS: 2,
  COMMON: [
    "knife",
    "dagger",
    "pan",
    "bow",
    "ppk",
    "shield",
    "bandage",
    "adrenaline",
  ],
  SAFE: [0.03, 0.02],
  MORE_OF: 0.5, // (each thing he has: the chance he has a second, then again a third: the owner's, Nov 19 22:25Z, "there's a 50% chance they sell one more ... and there's another 50% chance that's rolled again to see if they sell 3", for "any item that's sold, whether it be gun or otherwise")
  /* who comes is a weighted pick (the director plan, Nov 28, cmsg_01LTpp6fzv8sfYUR5KoHADKtCoUNw94KGwZjNsEiuJRsw8): the
     one who just came at AGAIN, each one's weight building back up by BUILD each visit he's away, to W (where every one
     starts) */
  W: 1,
  AGAIN: 0.25,
  BUILD: 0.25,
  /* killed, he drops one gun of his stock GUN of the time, and, apart from that, PURSE points PURSE_P of the time */
  GUN: 0.05,
  PURSE: 1000,
  PURSE_P: 0.05,
  /* each visit's merchant rolls his HP as a zombie's (hp0: the owner's, Nov 19 19:47Z, merchants among those with "the
     same range of health points as the zombies"; at 19:27Z it was "3 to 4 HP") */
  WALK: 1, // (his walk: a duck's, the owner's, Nov 18 14:22Z: "he walks at the speed of any other player and will use his
  //  sprint to get away if he has to (limited amount of sprint)")
  SPRINT: NPC_RUN, // (getting away: the shared slow speed, npcshared.js; "Merchants should be less fast when they try to escape" (the owner's, Nov 19 19:27Z). His meter still runs as long as a duck's (L4.SPRINT), and as long to fill …
  CHASED: 450, // … used running away when a zombie is this near (world px) or a player just hurt him (HURT_MS)
  HURT_MS: 3000,
  /* every merchant fights back (the owner's, Nov 28 01:57Z: "weak handguns and a knife", "reasonable difficulty"; the
     director plan, Nov 28: shot at, he runs and fights back at once, and just fights where he can't run; zombies only
     inside his building), only while some duck's screen shows him. His knife up close, his weak handgun out to its
     reach; each misses `miss` of the time and takes `dmg` HP from a duck (NPC_DMG of it) or its weapon's from a
     zombie, every `ms` */
  FIGHT: {
    knife: { reach: 70, ms: 1200, miss: 0.5, dmg: 0.35 },
    handgun: { reach: 600, ms: 1600, miss: 0.6, dmg: 0.3 },
  },
  FOE_FAR: 900, // (world px: he lets a duck this far off be, and runs)
  ARMED: 4000, // (ms his weapon stays in his hand after he fires with no foe: l4dd.js npcArms)
  /* selling, he walks among his building's set spots (Downpour; on the Cabin never further than r from his spot), a few
     seconds at each place, at k of his walk; he stands still while a duck is by him */
  WANDER: { r: 260, ms: [2500, 6000], k: 0.5, clear: 200 }, // (clear: world px he keeps from the entrance and every window)
  OPEN: 400, // (world px: how far each way he looks for open ground to face, standing)
  /* a duck as near as he sells (the shop's reach, atMerchant): he stops where he is and greets it, and while any duck
     is by him he says another line every CHAT ms (the owner's, Nov 30 04:25Z) */
  GREET: SHOP_REACH * 2,
  CHAT: [15000, 25000],
  SAY: 3500, // (ms a line shows: l4dd.js)
  LATE: 25000, // (ms: stuck on his way in, he's at his spot; running away this long, he's gone)
  /* only players kill a merchant (the owner's, Nov 29 02:13Z): a zombie's hit on him is ZHIT of itself, and never takes his
     last HP; on his way he steers round every zombie within DODGE world px, the nearer the harder (a steering
     behavior's "avoid": Reynolds) */
  ZHIT: 0.5,
  DODGE: 220,
  /* his criminals (the owner's, Nov 29 02:32Z): up to GUARDS of them with each merchant (guardsRoll), and one more for each player past the
     first (a person: computers never count, the owner's, Nov 30 04:12Z, cmsg_01LTpp6fzv8sfYUR5KoHADKtM9acnQyUTQx5EUeKUFmS8p);
     HIDE of them are simply there by his building, off every screen (as he is in it: wayIn); the rest each set off on
     his own from the fence, SET ms after the merchant, at his own PACE of a merchant's walk, the long way only to his
     building's door: they never walk in after him, and never walk as his henchmen. There each strolls round the
     building outside (PATROL: within r world px of its walls, ms standing at each spot, k of a walk), fights as he does,
     and dies to zombies too */
  GUARDS: [1, 2],
  SET: [1500, 6000],
  HIDE: 0.5,
  PACE: [0.85, 1.05],
  PATROL: { r: 560, ms: [2500, 7000], k: 0.6, apart: 240 }, // (apart: world px a spot keeps from every other criminal)
};
export const merchantOf = (s) => (s && s.hang && s.hang.l4m) || null;
/* is he standing at his spot, selling? */
export const selling = (s) => merchantsOf(s).some((m) => m.st === "here");
const mh = (s) => (s.hidden && s.hidden.l4mh) || {};
const setMh = (s, o) => {
  s.hidden = { ...(s.hidden || {}), l4mh: { ...mh(s), ...o } };
};
export const merchantPrice = (w) =>
  w === "bow"
    ? MERCH.BOW
    : w === "grenade"
      ? MERCH.NADE_EACH
      : MERCH.PRICES[TINTS[w] || "plain"];
/* what he asks for it now (a Sale halves it, in fives) */
/* grenades: one a buy, none once I have them all */
const lackOf = (w, kit) =>
  kindOf(w) === "grenade" && throwOf(kit) === w
    ? +(((kit && kit.g) || 0) < ARMS.grenade.most)
    : 1;
/* what a buy costs me (w and kit: nothing to buy when my grenades are full) */
export const stockPrice = (s, p, w, kit) => {
  const q = fives(p * priceUp(s), 1); // (risen with the points earned: priceUp)
  return (saleOn(s) ? fives(q / 2, 1) : q) * (w ? lackOf(w, kit) : 1);
};
/* a new game: every merchant alive again, his bags new */
function merchantSetUp(s) {
  s.hang.l4m = null;
  s.hang.l4mx = []; // (the extra ones too: none carried into a new game)
  s.hidden = { ...(s.hidden || {}), l4mhx: [] };
  s.hang.l4mc = []; // (the bodies of the ones killed: a new game, none)
  setMh(s, {
    pw: {},
    fav: {},
    dead: [],
    ban: [],
    cur: "",
    bags: { b: {} },
    route: null,
  });
}
/* a line of one kind ("greet", "hurt", "leave"), from his bag of them */
function merchantSays(s, kind, now) {
  const m = merchantOf(s);
  if (!m || m.g) return; // (his criminals say nothing)
  const h = mh(s),
    lines = { ...(h.lines || {}) },
    all = linesOf(m.id, kind),
    [text, rest] = fromBag(lines[kind], all, () => false);
  lines[kind] = rest;
  setMh(s, { lines });
  s.hang.l4m = {
    ...m,
    say: { n: ((m.say && m.say.n) || 0) + 1, t: now, text },
  };
}
/* how many of a thing he has: 1, a 50% chance of 2, and of those half have 3 (MERCH.MORE_OF) */
const howMany = () =>
  Math.random() < MERCH.MORE_OF ? (Math.random() < MERCH.MORE_OF ? 3 : 2) : 1;
/* his stock for a visit, a slot each (the owner's, Nov 29 02:32Z and 02:44Z): two weapons (one roll for the specials
   first, SLOT_ODDS.special: on a hit it's the first weapon; then bagRoll), one common from its own bag, bandages (a
   common that's a bandage adds to them), the item (one from the item bag SLOT_ODDS.item of the time, howMany of it; a
   throwable 2 to 4 for each player), and Safe Keeping only when it rolls (MERCH.SAFE). The weapons, the common
   and the bandages: 1 each, and 1 more for each player past the first. [weapon, price, how many] */
function merchantStock(s) {
  const n =
      1 + Math.max(0, players(s).filter((id) => !isWild(s, id)).length - 1),
    stock = [],
    has = (w) => stock.some(([x]) => x === w),
    add = (w, k, p = merchantPrice(w)) => w && stock.push([w, p, k]);
  let bags = mh(s).bags || { b: {} },
    w;
  if (Math.random() < SLOT_ODDS.special)
    [w, bags.special] = fromBag(bags.special, SLOT_BAGS.special, has);
  add(w, n);
  while (stock.length < MERCH.WEAPONS) {
    [w, bags] = bagRoll(bags, has);
    if (!add(w, n)) break;
  }
  [w, bags.c] = fromBag(bags.c, MERCH.COMMON, has);
  if (w !== "bandage") add(w, n);
  add("bandage", w === "bandage" ? 2 * n : n);
  if (Math.random() < SLOT_ODDS.item) {
    [w, bags.i] = fromBag(bags.i, SLOT_BAGS.item, has);
    if (kindOf(w) === "grenade")
      add(
        w,
        players(s)
          .filter((id) => !isWild(s, id))
          .reduce((t) => t + rint(2, 4), 0) || rint(2, 4),
      );
    // (a throwable: 2 to 4 for each player, each its own roll, one a buy: the owner's, Nov 29 03:32Z)
    else add(w, howMany());
  }
  if (Math.random() < MERCH.SAFE[n > 1 ? 1 : 0]) add("safekeep", 1);
  setMh(s, { bags });
  return stock;
}
/* merchant id's stock this visit: his own favorite stock, rolled on his first visit this game and the same, full
   again, each time he comes back; on top of it, while a duck is low on health (the director), 1 or 2 bandages for
   each duck, 1 DIRECTOR.BANDAGE.ONE of the time (the owner's, Nov 28 23:02Z: "1 to 2 per player") */
export function favStock(s, id) {
  const fav = { ...(mh(s).fav || {}) };
  if (!fav[id]) fav[id] = merchantStock(s);
  setMh(s, { fav });
  const stock = fav[id].map((x) => [...x]),
    ds = ducks(s),
    n = ds.some(lowHp)
      ? ds.reduce((t) => t + (Math.random() < DIRECTOR.BANDAGE.ONE ? 1 : 2), 0)
      : 0,
    b = stock.find(([w]) => w === "bandage");
  if (n && b) b[2] = Math.max(b[2], n);
  else if (n) stock.push(["bandage", merchantPrice("bandage"), n]);
  return stock;
}
/* the fences round Downpour (its openings', their ends trimmed) */
const fences = () =>
  OPENINGS.filter((o) => o.kind === "fence").map((o) => o.fence);
const alongOf = (f, x, y) =>
  Math.max(f.climb[0] + 40, Math.min(f.climb[1] - 40, f.axis === "y" ? y : x));
/* his way in: [where he starts, legs] (a leg: to [x, y], how: "line" straight or "flow" by the zombies' field, k: speed,
   brk: an opening whose boards he breaks there, c: past the zombies' reach) */
/* Downpour's chapel entrance, as an opening ({ x, y } on its wall, in and out: a step either side), or none */
const doorOf = () => {
  if (!dp()) return [];
  const x = (GS.CHAPEL_DOOR.a + GS.CHAPEL_DOOR.b) / 2,
    y = GS.CHAPEL.y0;
  return [{ x, y, in: [x, y + GS.CHAPEL.wall + 60], out: [x, y - 80] }];
};
/* Downpour: he's simply there, in the chapel at his spot, when nobody is in it and no screen shows his spot; with a duck
   in there, he starts by the chapel off every screen and walks in by the entrance; with no such spot, the long way in
   from the fence (farWay). An illusion, so nobody runs down there with him and waits at the far end of the chapel (the
   owner's, Nov 30 04:25Z, cmsg_01LTpp6fzv8sfYUR5KoHADKtJ4yKB69ymesQ3b3kgZt5fo) */
export function wayIn(s) {
  syncMap();
  const to = [homeOf().x, homeOf().y];
  if (!dp()) return farWay();
  const eyes = players(s)
      .filter((id) => s.pos[id] && s.pos[id].x >= 0)
      .map((id) => toPx(s.pos[id])),
    unseen = (x, y) => !seenBy(eyes, x, y, VIEW);
  if (!eyes.some((p) => mInside(...p)) && unseen(...to)) return [to, []];
  const [d] = doorOf(),
    at = hiddenBy(unseen);
  return at
    ? [
        at,
        [
          { to: d.out, how: "flow" },
          { to: d.in, how: "line" },
          { to, how: "flow" },
        ],
      ]
    : farWay();
}
/* a spot round the chapel, outside it, that no screen shows (unseen), or null */
const hiddenBy = (unseen) =>
  spotIn(
    Math.random,
    (x, y) =>
      unseen(x, y) &&
      !mInside(x, y) &&
      playable(x, y) &&
      standable(x, y, heightAt(x, y), 0),
    { ...roundChapel, tries: 40 },
  );
/* the long way in, from the fence nearest his building's entrance */
function farWay() {
  const to = [homeOf().x, homeOf().y];
  if (!dp()) {
    const o = openingById("stairs");
    return [
      o.from,
      [
        { to: o.out, how: "line", brk: o.id },
        { to: o.in, how: "line" },
        { to, how: "flow" },
      ],
    ];
  }
  const [d] = doorOf(), // (in by the entrance, never a window: the owner's, Nov 28)
    f = fences().reduce((a, b) =>
      Math.abs(acrossFence(b, ...d.out)) < Math.abs(acrossFence(a, ...d.out))
        ? b
        : a,
    ),
    v = alongOf(f, ...d.out);
  return [
    byFence(f, FENCE.from, v),
    [
      { to: byFence(f, FENCE.out, v), how: "line" },
      { to: byFence(f, FENCE.out - FENCE.across, v), how: "line", k: 0.5 },
      { to: d.out, how: "flow" },
      { to: d.in, how: "line" },
      { to, how: "flow" },
    ],
  ];
}
/* his way out from (x, y): off the balcony's edge nearest him, or over the nearest fence */
function wayOut(x, y) {
  syncMap();
  if (!dp()) {
    const gx = Math.max(DECK.x0 + 160, Math.min(DECK.x1 - 160, x)),
      edge = [gx, DECK.y1 - 70];
    return [
      { to: edge, how: "flow" },
      { to: [gx, DECK.y1 + 260], how: "line", c: 1, jump: 1 },
    ];
  }
  const [d] = doorOf(),
    inside = mInside(x, y); // (out by the entrance, never a window: the owner's, Nov 28)
  if (inside) [x, y] = d.out;
  const f = fences().reduce((a, b) =>
      acrossFence(b, x, y) > acrossFence(a, x, y) ? b : a,
    ),
    v = alongOf(f, x, y);
  return [
    ...(inside
      ? [
          { to: d.in, how: "flow" },
          { to: d.out, how: "line" },
        ]
      : []),
    {
      to: byFence(f, FENCE.out - FENCE.across - 20, v),
      how: "flow",
    },
    { to: byFence(f, FENCE.out, v), how: "line", k: 0.6, c: 1 },
    {
      to: byFence(f, FENCE.from + 80, v),
      how: "line",
      c: 1,
      jump: 1,
    },
  ];
}
/* the zombies owed come in, at most room of them (SPAWN, the owner's spawn plan): L.os one a beat (on Downpour half
   anywhere out of sight and far: farSpot, half over the fences: newZombie), L.owe as hordes of L.hz over one stretch
   of fence, the director's pick (fenceSpot: out of sight, away from the crowd). ids: the ducks */
function comeIn(s, L, zs, T, room, ids, cap) {
  const pts = ids.filter((id) => s.pos[id]).map((id) => toPx(s.pos[id]));
  if (L.made >= L.n) return void (L.os = L.owe = 0); // (the round's all come: none owed)
  let one = 1; // (lone ones come one a beat, never a bunch at once)
  while (L.os > 0 && room > 0 && one--) {
    const z = newZombie(s, L, T, zs),
      far = dp() && Math.random() < 0.5 && farSpot(pts);
    if (far) [z.x, z.y, z.st] = [...far, 2]; // (already inside, out of sight)
    zs.push(z);
    L.made++; // (one by one: newZombie reads it for the round's last tenth)
    L.os--;
    room--;
  }
  if (!(L.owe > 0) || waveWait(L, zs, T)) return;
  const spike = !L.sp && spikeOk(s),
    over = spike ? DIRECTOR.SPIKE.OVER : 0;
  if (!L.hz) L.hz = Math.round(rnd(...SPAWN.HORDE));
  const k = Math.min(Math.round(L.hz * (1 + over)), L.n - L.made - (L.os || 0));
  if (L.owe < k || room + (over ? Math.ceil(cap * over) : 0) < k) return; // (the horde gathers out there till it's whole)
  const at = fenceSpot(pts, crowdSide(zs, pts)),
    i = ((L.wv && L.wv.i) || 0) + 1;
  for (let q = 0; q < k; q++) {
    const z = newZombie(s, L, T, zs, "", at);
    Object.assign(z, { hw: i }); // (its wave)
    zs.push(z);
    L.made++;
  }
  L.owe = Math.max(0, L.owe - k);
  L.hz = 0;
  L.wv = { i, k, at: T };
  if (spike) L.sp = 1; // (the round's one spike)
}
/* hordes come in waves (DIRECTOR.WAVE, Left 4 Dead 2's build, peak and relax): the last one's peak while it's younger
   than PEAK or more than LEFT of it is up (for HOLD at most), then RELAX of none */
function waveWait(L, zs, T) {
  const W = L.wv,
    D = DIRECTOR.WAVE;
  if (!W) return false;
  if (!W.calm) {
    const up = zs.filter((z) => z.hw === W.i && z.st !== 3).length;
    if (T - W.at < D.PEAK || (up > W.k * D.LEFT && T - W.at < D.HOLD))
      return true;
    L.wv = { ...W, calm: T };
    return true;
  }
  return T - W.calm < D.RELAX;
}
/* ---------- what the director sends in a rest (the owner approved the plan, Nov 28) ---------- */
function restCome(s, now) {
  merchantCome(s, now);
  crateCome(s, now);
  bandagesCome(s, now);
  restHeal(s); // (after the director's picks: they go by the HP the round ended with)
  if (dp() && !isSb(s))
    s.hang.l4 = {
      ...s.hang.l4,
      wk: { at: now },
    }; // (its walkers: walkersTick)
}
/* a rest's walkers (DIRECTOR.WALKERS; old Survival's): one turns up every so often, out of every duck's sight, while
   there are fewer than the most (zombies.js walkerAt); its pace by how the team does (director.js pressure) and the
   lights; they wander, and come for a duck that makes them (zombies.js walkerWatch). up: the ducks standing. L.wk = {
   at: when the last turned up, lit: how many more with the lights on, rolled once this rest when they first are } */
function walkersTick(s, L, zs, now, T, up) {
  const K = DIRECTOR.WALKERS;
  let w = L.wk;
  if (!w) return;
  if (powerOn(s) && !w.lit) L.wk = w = { ...w, lit: rnd(...K.LIT) };
  const lit = powerOn(s) ? w.lit : 1,
    most = Math.round((K.MOST[0] + K.MOST[1] * ducks(s).length) * lit),
    pace =
      K.EVERY / (lit * (K.RATE[0] + (K.RATE[1] - K.RATE[0]) * pressure(s)));
  if (now - w.at >= pace) {
    L.wk = { ...w, at: now };
    if (zs.filter((z) => z.wk && z.st !== 3).length < most) {
      const z = walkerAt(s, L, up);
      if (z) zs.push(z);
    }
  }
  const ws = zs.filter((z) => z.wk);
  if (!ws.length) return;
  moveZombies(
    s,
    ws,
    now,
    T,
    up.filter((id) => !godOn(s, id)),
    up,
  ); // (only the walkers move in a rest)
  store(
    s,
    zs.filter(
      (z) => !(z.st === 3 && T - z.d > (nuked(s, z) ? NUKE.DEAD : L4.DEAD_MS)),
    ),
    false,
  );
}
/* every duck still standing gets DIRECTOR.REST_HP back as a rest starts, never over its most (the owner's, Nov 28
   21:10Z, cmsg_01LTpp6fzv8sfYUR5KoHADKtL1GGtx6Ev8VzE1gjTzD4vk); the "+0.5 HP" over it and its green glow are
   game.js's, as for any HP gained */
function restHeal(s) {
  const p4 = { ...(s.hang.l4p || {}) };
  for (const id of players(s))
    if (standing(s, id) && !isWild(s, id))
      p4[id] = {
        ...p4[id],
        hp: hpHeal(p4[id].hp, DIRECTOR.REST_HP, maxHp(s, id)),
      };
  s.hang.l4p = p4;
}
/* bandages (DIRECTOR.BANDAGE): in a rest where some duck is low on health and neither the crate nor a merchant brings
   a bandage, one or two drop by each duck low on health, half the time each (the owner's, Nov 28) */
function bandagesCome(s, now) {
  const low = ducks(s).filter(lowHp),
    B = DIRECTOR.BANDAGE,
    rolled =
      ((s.hang.l4cr && s.hang.l4cr.w) || []).includes("bandage") ||
      merchantsOf(s).some(
        (m) =>
          m.st !== "out" &&
          m.st !== "dead" && // (one leaving or killed sells none)
          (m.stock || []).some(([w]) => w === "bandage"),
      );
  if (!low.length || isSb(s) || rolled) return;
  low.forEach((d) => {
    const [x, y] = toPx(s.pos[d.id]), // (world px)
      z = zOf(s.pos[d.id]);
    for (let i = 0, n = Math.random() < B.ONE ? 1 : 2; i < n; i++) {
      const bx = x + (i ? B.BY : -B.BY) * (n - 1), // (two: one each side of it)
        at = standable(bx, y, floorH(bx, y, z), 0) ? bx : x;
      layDrop(
        s,
        "arm",
        at,
        y,
        now + i,
        now + DROP.LIFE,
        "bandage",
        restOn(at, y, z),
      );
    }
  });
}
/* the supply crate (DIRECTOR.CRATE): on Downpour, in a rest where some duck is low on ammo and can't afford a refill
   (director.js needsCrate), a helicopter is heard, then it falls on the gas station's roof by the soldier's red flare
   with a thud (crateSpot) and stays there, solid to ducks and zombies alike (crateSolid), opened or not; opened, it
   goes when the next rest begins (the owner's, Nov 28, cmsg_01LTpp6fzv8sfYUR5KoHADKtBUzMwY1XKox5HKv4m8BzaU). E opens it
   and its things are taken by holding them, as the merchant's (l4dd.js; crateTake). Its things roll from the
   fireplace's old slots (BAGS): two for one duck, else one or two for each. s.hang.l4cr = { t: when it lands, w: its
   things, at: [x, y, z] once landed, op: 1 once opened } */
function crateCome(s, now) {
  if (s.hang.l4cr && s.hang.l4cr.op) s.hang.l4cr = null;
  if (s.hang.l4cr || !dp() || isSb(s) || !needsCrate(s)) return;
  const C = DIRECTOR.CRATE,
    k = ducks(s).length,
    n =
      k === 1
        ? C.SOLO
        : Array.from({ length: k }, () =>
            Math.random() < C.ONE ? 1 : 2,
          ).reduce((a, b) => a + b, 0);
  s.hang.l4cr = {
    t: now + C.HEAR,
    w: Array.from({ length: n }, () => bagLoot(BAGS)), // (rolled now, so bandagesCome sees them)
  };
  addFx(s, { kind: "l4heli", who: [], t: now, x: GS.FLARE.x, y: GS.FLARE.y }); // (the helicopter: l4ddsfx.js)
}
/* where it lands: on the flare's roof, the nearest spot to the flare with room for it, clear of anything standing
   there: [x, y, the roof's height] */
let crateAt = null;
function crateSpot() {
  if (crateAt) return crateAt;
  const { x: fx, y: fy } = GS.FLARE,
    roof = floorH(fx, fy, 1e4),
    h = DIRECTOR.CRATE.HALF + 10;
  for (let r = 50; r < 600 && !crateAt; r += 20)
    for (let k = 0; k < 16 && !crateAt; k++) {
      const x = Math.round(fx + Math.cos((k / 16) * 2 * Math.PI) * r),
        y = Math.round(fy + Math.sin((k / 16) * 2 * Math.PI) * r);
      if (
        [-h, h].every((dx) =>
          [-h, h].every(
            (dy) =>
              floorH(x + dx, y + dy, 1e4) === roof &&
              !solidsAt(x + dx, y + dy, roof).length,
          ),
        )
      )
        crateAt = [x, y, roof];
    }
  return crateAt || [fx, fy, roof];
}
function crateTick(s, now) {
  const c = s.hang.l4cr;
  if (!c || c.at || now < c.t) return;
  const at = crateSpot();
  s.hang.l4cr = { ...c, at };
  addFx(s, { kind: "l4thud", who: [], t: now, x: at[0], y: at[1] }); // (it lands: l4ddsfx.js, and its message, l4dd.js)
}
/* the crate, landed, as a solid box on every device that runs the rules (rules.js reduceStep, as tornDown): only when it
   comes or goes, and the walking grids under it made again (walkgrid.js regrid) */
let crateKey = "";
export function crateSolid(s) {
  const at = (dp() && s && s.hang && s.hang.l4cr && s.hang.l4cr.at) || null, // (on Downpour only: the room gone back to the cabin has none)
    key = at ? at.join() : "";
  if (key === crateKey) return;
  crateKey = key;
  const C = DIRECTOR.CRATE,
    b = at && {
      x0: at[0] - C.HALF,
      y0: at[1] - C.HALF,
      x1: at[0] + C.HALF,
      y1: at[1] + C.HALF,
      z0: at[2],
      top: at[2] + C.TALL,
    },
    was = setCrateBlock(b);
  for (const r of [was, b]) if (r) regrid(r.x0, r.y0, r.x1, r.y1);
}
/* a duck at the landed crate (mx, my: its spot): opens it (a.open), or takes one of its things (a.what) into its kit,
   as one picked up off the ground (give; hand: the ranged one in hand it takes the place of) */
function crateTake(s, id, a, mx, my, now) {
  const c = s.hang.l4cr,
    at = c && c.at;
  if (
    !at ||
    Math.hypot(at[0] - mx, at[1] - my) > DIRECTOR.CRATE.REACH ||
    !nearH(zOf(s.pos[id]), at[2])
  )
    return false;
  if (a.open) {
    if (c.op) return false;
    s.hang.l4cr = { ...c, op: 1 };
    return true;
  }
  const i = c.w.indexOf(String(a.what || ""));
  if (i < 0 || !give(s, id, c.w[i], a.hand)) return false;
  s.hang.l4cr = { ...c, op: 1, w: c.w.filter((_, k) => k !== i) };
  addFx(s, { kind: "l4take", by: id, who: [], w: a.what, t: now });
  return true;
}
/* a merchant comes every rest (round zero's, and between two rounds), never by chance, points or how it's going, and
   only one at a time: not while one is still here (the owner's, Dec 1 22:18Z "only one merchant at most", 22:26Z "we
   could just have it to where the merchant arrives every time") */
function merchantCome(s, now) {
  if (merchantsOf(s).some((m) => m.st !== "dead")) return; // (not while some are still here)
  s.hang.l4mx = [];
  s.hidden = { ...s.hidden, l4mhx: [] };
  if (!bringMerchant(s, now)) return;
  guardsCome(s);
  addFx(s, { kind: "l4drop", k: "merchant", who: [], t: now }); // ("The Merchant has Arrived" as he sets off, l4dd.js l4Got: the owner's, Nov 23 00:32Z, "as soon as they actually start coming")
}
/* the merchant on his way in, by a weighted pick, not a shuffle: the one who just came is less likely, his weight
   building back up (MERCH.AGAIN, BUILD). One a player hurt never comes back (merchantHurt's ban). False: nobody left to
   come */
function bringMerchant(s, now) {
  const h = mh(s),
    out = [...(h.dead || []), ...(h.ban || [])],
    alive = MERCHANTS.map((m) => m.id).filter((id) => !out.includes(id));
  if (!alive.length) return false; // (every one of them killed, shot at, or here)
  const pw = { ...(h.pw || {}) },
    wOf = (id) => pw[id] ?? MERCH.W;
  let r = Math.random() * alive.reduce((t, id) => t + wOf(id), 0),
    id = alive[alive.length - 1];
  for (const x of alive)
    if ((r -= wOf(x)) < 0) {
      id = x;
      break;
    }
  for (const x of alive) pw[x] = Math.min(MERCH.W, wOf(x) + MERCH.BUILD);
  pw[id] = MERCH.AGAIN;
  const [from, route] = wayIn(s);
  const hp = hp0(),
    vn = (h.vn || 0) + 1; // (his visit's number this game: before, it started over at 1 whenever the last one had left)
  setMh(s, {
    vn,
    pw,
    cur: id,
    lines: {},
    hurt: 0,
    sp: 1,
    tired: false,
    near: {},
    wt: null,
    wn: 0,
    route,
    p: 0,
    t: now,
    tk: now,
  });
  s.hang.l4m = {
    v: vn,
    id,
    roll: rint(0, 999),
    st: "in",
    x: Math.round(from[0]),
    y: Math.round(from[1]),
    f: 1,
    hp,
    max: hp,
    w: "",
    sp: 1,
    stock: favStock(s, id),
    say: null,
  };
  return true;
}
/* how many criminals come with him, by how the players are doing (the director, director.js; the owner's, Dec 1
   22:26Z: "there isn't always criminals around the merchant, and it might even depend on how well the player is
   doing"): none while some duck is doing badly; doing well, at least GUARDS' fewest; otherwise maybe none */
const guardsRoll = (s) =>
  ducks(s).some(badly)
    ? 0
    : rint(doingWell(s) ? MERCH.GUARDS[0] : 0, MERCH.GUARDS[1]);
/* each merchant that just set off brings his criminals (MERCH.GUARDS): each one another here (s.hang.l4mx) with g his
   merchant's visit and nm his name, on his way in as far as his building's door */
function guardsCome(s) {
  const ms = merchantsOf(s),
    hx = [...((s.hidden && s.hidden.l4mhx) || [])],
    xs = [...(s.hang.l4mx || [])],
    extra = Math.max(
      0,
      players(s).filter((id) => !isWild(s, id) && !s.players[id].bot).length -
        1,
    ); // (people only: TEST rooms' computers never bring more)
  let names = [];
  const [far, legs] = farWay(),
    eyes = players(s)
      .filter((id) => s.pos[id] && s.pos[id].x >= 0)
      .map((id) => toPx(s.pos[id])),
    inAt = legs.findIndex((l) => mInside(...l.to)),
    toDoor = inAt < 0 ? legs : legs.slice(0, inAt);
  ms.forEach((m, k) => {
    const h = k ? hx[k - 1] || {} : mh(s),
      g = guardsRoll(s),
      n = g ? g + extra : 0;
    for (let j = 1; j <= n; j++) {
      if (!names.length) names = [...CRIM_NAMES];
      const nm = names.splice(rint(0, names.length - 1), 1)[0],
        hp = hp0(),
        pace = rnd(...MERCH.PACE),
        at =
          Math.random() < MERCH.HIDE &&
          hiddenBy((x, y) => !seenBy(eyes, x, y, VIEW)),
        route = at
          ? []
          : toDoor.map((l) => ({ ...l, k: (l.k || MERCH.WALK) * pace })); // (some are simply there by the chapel, off every screen; the rest come the long way to its door, at their own pace)
      xs.push({
        v: `${m.v}g${j}`,
        g: m.v,
        id: "crim",
        nm,
        roll: rint(0, 999),
        st: at ? "by" : "in",
        x: Math.round(at ? at[0] : far[0]),
        y: Math.round(at ? at[1] : far[1]),
        f: 1,
        hp,
        max: hp,
        w: "",
        sp: 1,
        stock: [],
        say: null,
      });
      hx.push({ route, p: 0, t: (h.t || 0) + rint(...MERCH.SET), tk: h.tk });
    }
  });
  s.hang.l4mx = xs;
  s.hidden = { ...s.hidden, l4mhx: hx };
}
/* ---------- several merchants at once ----------
   s.hang.l4m is the first one here and s.hang.l4mx the others (online); s.hidden.l4mhx holds each other one's own part
   of l4mh (MINE). The rules for one merchant run for each in turn as "the" merchant (asMerchant), so there is one
   merchant's way of doing things, not one for several */
const MINE = [
  "route",
  "p",
  "t",
  "tk",
  "near",
  "lines",
  "sp",
  "tired",
  "wt",
  "wn",
  "hurt",
  "hurtAt",
  "stab",
  "sms",
  "chat",
];
const mineOf = (h) => Object.fromEntries(MINE.map((k) => [k, h[k]]));
/* every merchant here (alive, running, or lying dead till tidyMerchants), made again only when they change (the
   screens ask every frame); read it, never change it */
let mList = [],
  mFirst = null,
  mMore = null;
export function merchantsOf(s) {
  const a = merchantOf(s),
    b = (s && s.hang && s.hang.l4mx) || null;
  if (a !== mFirst || b !== mMore)
    [mFirst, mMore, mList] = [a, b, [a, ...(b || [])].filter(Boolean)];
  return mList;
}
/* fn run with the k-th merchant here as "the" merchant (0: the first) */
function asMerchant(s, k, fn) {
  if (!k) return fn();
  const xs = [...(s.hang.l4mx || [])],
    hx = [...((s.hidden && s.hidden.l4mhx) || [])],
    m0 = s.hang.l4m,
    h0 = mineOf(mh(s));
  s.hang.l4m = xs[k - 1];
  setMh(s, mineOf(hx[k - 1] || {}));
  const r = fn();
  xs[k - 1] = s.hang.l4m;
  hx[k - 1] = mineOf(mh(s));
  s.hang.l4m = m0;
  setMh(s, h0);
  s.hang.l4mx = xs;
  s.hidden = { ...s.hidden, l4mhx: hx };
  return r;
}
/* fn(k) for each merchant here in turn; the first true it returns stops it, and is returned */
function eachMerchant(s, fn) {
  const n = 1 + (s.hang.l4mx || []).length;
  for (let k = 0; k < n; k++) {
    const r = asMerchant(s, k, () => fn(k));
    if (r) return r;
  }
  return false;
}
/* the one here nearest (x, y) and selling (and ok(m), when given), as k (or -1) */
export function nearestMerchant(s, x, y, ok = (m) => !!m) {
  let best = -1,
    bd = Infinity;
  merchantsOf(s).forEach((m, k) => {
    const d = Math.hypot(m.x - x, m.y - y);
    if (m.st === "here" && d < bd && ok(m)) [best, bd] = [k, d];
  });
  return best;
}
/* the ones gone or dead leave the list (a dead one's body is in l4mc for good); the first gone or dead while others
   are here: the next is the first */
function tidyMerchants(s) {
  const xs = s.hang.l4mx || [];
  if (!xs.length) return;
  const hx = (s.hidden && s.hidden.l4mhx) || [],
    all = [[s.hang.l4m, mineOf(mh(s))], ...xs.map((m, i) => [m, hx[i] || {}])],
    keep = all.filter(([m]) => m && m.st !== "dead");
  if (keep.length === all.length) return;
  if (keep.length) {
    s.hang.l4m = keep[0][0];
    setMh(s, keep[0][1]);
  }
  s.hang.l4mx = keep.slice(1).map(([m]) => m);
  s.hidden = { ...s.hidden, l4mhx: keep.slice(1).map(([, h]) => h) };
}
/* the zombies are coming: a leaving line, and he runs */
export function merchantGo(s, now) {
  eachMerchant(s, () => merchantGo1(s, now));
}
function merchantGo1(s, now) {
  const m = merchantOf(s);
  if (!m || !["in", "here", "by", "fight"].includes(m.st)) return;
  merchantSays(s, "leave", now);
  merchantRun(s, now);
}
function merchantRun(s, now) {
  const m = merchantOf(s);
  setMh(s, { route: wayOut(m.x, m.y), p: 0, t: now });
  s.hang.l4m = { ...merchantOf(s), st: "out", stock: [] };
}
/* he's hurt: by player `by` (a line, once a visit, then he runs) or by a zombie (null); n HP. True when it killed him */
/* the k-th merchant here hurt (zombies.js: a claw on one running off) */
export const merchantHurtAt = (s, k, ...a) =>
  asMerchant(s, k, () => merchantHurt(s, ...a));
export function merchantHurt(s, by, n, now, w = "", how = "") {
  const m = merchantOf(s);
  if (!m || m.st === "dead" || m.st === "jump") return false;
  const hp =
      by || m.g
        ? Math.max(0, m.hp - n)
        : Math.max(Math.min(1, m.hp), m.hp - n * MERCH.ZHIT), // (a zombie's: never his last HP, MERCH.ZHIT; his criminals', all of it)
    had = m.w || "";
  if (by && s.players[by])
    setMh(s, { mad: [...(mh(s).mad || []), { g: m.g || m.v, by }] }); // (a player hurt one of them: they all turn on him, merchantTick; one blast can hurt two groups)
  if (!hp && m.g) {
    s.hang.l4m = { ...m, st: "dead", hp: 0, stock: [], say: null };
    return true; // (a criminal: no body, nothing dropped, and it costs nothing: the owner's, Nov 29 02:32Z)
  }
  /* his wounds, a duck's (wounds.js codes, drawn as a player's: the owner's, Nov 18 15:35Z "any merchant that gets damage
     gets gore effects ... all the gore effects that everyone else gets"): a crit that kills him blows his head off
     ("there's a chance you might get a crit on them, so their head explodes just like a zombie will"), a blast tears
     him apart (as it does a duck), any other hit leaves its weapon's wound */
  const wd = hitWounds(had, w, WOUND_BREEDS.merchant, {
    dead: !hp,
    head: how === "crit",
    blast: how === "blast",
    look: merchantLook(merchantById(m.id), m.roll),
  });
  if (!hp) {
    s.hang.l4m = {
      ...m,
      st: "dead",
      hp: 0,
      w: wd,
      stock: [],
      say: null,
      c: 1,
    };
    setMh(s, { dead: [...(mh(s).dead || []), m.id], route: null });
    s.hang.l4mc = [
      ...(s.hang.l4mc || []),
      {
        v: m.v,
        id: m.id,
        roll: m.roll,
        x: m.x,
        y: m.y,
        f: m.f,
        w: wd,
        t: now,
      },
    ]; // (his body, for good: "their corpse stays there permanently", even after the next merchant comes)
    addFx(s, { kind: "l4mdie", by, who: [], t: now, x: m.x, y: m.y });
    merchantDrops(s, m, now);
    return true;
  }
  if (by) setMh(s, { hurtAt: now });
  s.hang.l4m = { ...m, hp, w: wd, ...(by ? { foe: by } : {}) };
  if (by && !mh(s).hurt) {
    setMh(s, { hurt: 1, ban: [...(mh(s).ban || []), m.id] }); // (shot at and alive: he never comes back, the owner's, Nov 19 19:27Z "Merchants that are shot at go straight to the back of the line forever")
    merchantSays(s, "hurt", now); // ("these are the lines they will say once when they take damage from a player")
  }
  if (by && m.st !== "out" && m.st !== "fight") merchantRun(s, now); // (he runs, firing back as he goes: merchantFire)
  return false;
}
/* killed: one gun of his stock now and then, and apart from that a purse of points (MERCH.GUN, MERCH.PURSE), where he
   fell (the owner's, Nov 28) */
function merchantDrops(s, m, now) {
  const guns = ((mh(s).fav || {})[m.id] || [])
    .map(([w]) => w)
    .filter((w) => kindOf(w) === "ranged");
  if (guns.length && Math.random() < MERCH.GUN)
    layDrop(
      s,
      "arm",
      m.x,
      m.y,
      now,
      now + DROP.LIFE,
      guns[rint(0, guns.length - 1)],
      restOn(m.x, m.y, zOf(m)),
    );
  if (Math.random() < MERCH.PURSE_P)
    layDrop(s, "coins", m.x + 30, m.y, now, now + DROP.LIFE, "", {
      ...restOn(m.x + 30, m.y, zOf(m)),
      pts: MERCH.PURSE,
    });
}
/* does some duck's screen show him (the zombies' screens, crowd.js seenBy)? */
const mSeen = (s, m) =>
  seenBy(
    players(s)
      .filter((id) => s.pos[id])
      .map((id) => toPx(s.pos[id])),
    m.x,
    m.y,
    VIEW,
  );
/* his knife for a target at (x, y) up close, his handgun out to its reach with nothing between, else ""; z: its feet,
   never one above or below him (on a roof over him, say) */
const mWeapon = (m, x, y, z = zOf(m)) => {
  const d = Math.hypot(x - m.x, y - m.y);
  return !nearH(z, zOf(m))
    ? ""
    : d <= MERCH.FIGHT.knife.reach
      ? "knife"
      : d <= MERCH.FIGHT.handgun.reach && walkable(m.x, m.y, x, y)
        ? "handgun"
        : "";
};
/* inside his building (Downpour's chapel)? */
const mInside = (x, y) => whereIn(x, y) === whereIn(BUTLER.x, BUTLER.y);
/* he fights back as he goes (MERCH.FIGHT): at foe, the duck that hurt him (his bullets hit no other duck), else at the
   nearest zombie inside his building while he's in it too, the points for its HP going to a random duck (the owner's
   hidden rule, Nov 28); never while no duck's screen shows him, and his weapon's wait between. True when he swung or
   shot */
function merchantFire(s, m0, now) {
  const h = mh(s);
  if (now - (h.stab || 0) < (h.sms || 0) || !mSeen(s, m0)) return false;
  const fp =
      m0.foe && s.pos[m0.foe] && standing(s, m0.foe)
        ? toPx(s.pos[m0.foe])
        : null,
    zs = fp || !(m0.g || mInside(m0.x, m0.y)) ? [] : zombies(s), // (his criminals: anywhere, guarding him)
    z = zs
      .filter((q) => {
        const w =
          q.st !== 3 &&
          (m0.g || mInside(q.x, q.y)) &&
          mWeapon(m0, q.x, q.y, zOf(q, "zombie"));
        return w && (q.st !== 9 || w === "knife"); // (a Flyer on a duck: only melee reaches it, so his knife and never his handgun)
      })
      .sort(
        (a, b) =>
          Math.hypot(a.x - m0.x, a.y - m0.y) -
          Math.hypot(b.x - m0.x, b.y - m0.y),
      )[0],
    [tx, ty] = fp || (z ? [z.x, z.y] : [0, 0]),
    w = fp
      ? mWeapon(m0, tx, ty, zOf(s.pos[m0.foe]))
      : z
        ? mWeapon(m0, tx, ty, zOf(z, "zombie"))
        : "";
  if (!w) return false;
  const F = MERCH.FIGHT[w];
  setMh(s, { stab: now, sms: F.ms }); // (the wait after a swing or a shot is that weapon's, as his bar shows it)
  const n = addFx(s, {
    kind: "l4mstab",
    v: m0.v, // (which one: several can be here)
    by: m0.foe || "",
    w,
    ms: F.ms,
    who: [],
    t: now,
    x: m0.x,
    y: m0.y,
  });
  s.hang.l4m = {
    ...merchantOf(s),
    f: tx < m0.x ? -1 : 1,
    arm: w,
    aim: [Math.round(tx), Math.round(ty)],
    at: now,
  }; // (what he has in hand and where it points, drawn as a player's: l4dd.js npcArms)
  const miss = Math.random() < F.miss;
  if (w === "handgun") npcShot(s, m0, tx, ty, miss, n, now);
  if (miss) {
    if (w === "handgun")
      addFx(s, { kind: "l4miss", who: [], t: now, x: tx, y: ty }); // (missed: over it, as a miss on a zombie)
  } else if (fp) {
    const p4 = { ...(s.hang.l4p || {}) };
    hurtDuck(s, p4, m0.foe, now, w, F.dmg * NPC_DMG); // (every NPC's half damage)
    s.hang.l4p = p4;
  } else {
    const ids = ducks(s).map((d) => d.id);
    if (
      strike(
        s,
        z,
        dmgOf(ARMS[w]),
        false,
        ids[rint(0, ids.length - 1)],
        "",
        now,
        false,
      )
    )
      die(z, now - s.hang.l4.t0);
    wound(s, z, w, false);
    store(s, zs, true);
  }
  return true;
}
/* his handgun's round, seen as a player's (the owner's, Dec 1 22:18Z: "whenever they have guns, they are used like the
   players use their guns"; "nor did I see their projectiles"): out of his gun at a player's bullet speed toward what he
   shot at, ending on it when it hit, flying on past it when it missed. His roll above has already hit or missed, so it
   is only seen: l4Shots flies it to its end and it hits nothing */
export const npcId = (m) => "npc" + m.v;
function npcShot(s, m, tx, ty, miss, n, now) {
  const v = ARMS.handgun.speed * FASTER,
    d = Math.hypot(tx - m.x, ty - m.y) || 1;
  s.shots = [
    ...(s.shots || []),
    {
      n,
      by: npcId(m),
      npc: 1,
      w: "handgun",
      k: "bullet",
      x0: m.x / W,
      y0: m.y / H,
      vx: +((((tx - m.x) / d) * v) / W).toFixed(5),
      vy: +((((ty - m.y) / d) * v) / H).toFixed(5),
      t: now,
      lx: m.x / W,
      ly: m.y / H,
      hz: Math.round(zOf(m)),
      hin: inCabin(m.x, m.y) ? 1 : 0,
      life: miss ? SHOT_LIFE : Math.round((d / v) * 1000),
    },
  ];
}
/* fighting where he can't run: at his foe when he can reach him, else after him (by the zombies' field when there's
   something in the way), never out of his building; he runs once his foe is down, gone or far off */
function merchantFight(s, m0, now, dt) {
  const p = s.pos[m0.foe];
  if (!p || !standing(s, m0.foe)) return merchantRun(s, now);
  const [fx, fy] = toPx(p);
  if (Math.hypot(fx - m0.x, fy - m0.y) > MERCH.FOE_FAR)
    return merchantRun(s, now);
  if (merchantFire(s, m0, now) || (mWeapon(m0, fx, fy, zOf(p)) && mSeen(s, m0)))
    return; // (fired, or waiting to)
  const m = { x: m0.x, y: m0.y },
    aim = walkable(m.x, m.y, fx, fy)
      ? [fx, fy]
      : heading(flowFrom([openNear(fx, fy)]), m.x, m.y) || [fx, fy];
  stepZombie(m, aim, WALK * walkOf(s) * MERCH.WALK * wetK(m.x, m.y) * dt, []);
  if (mInside(m0.x, m0.y) && !mInside(m.x, m.y)) return; // (never out through a window or the door after him)
  s.hang.l4m = {
    ...merchantOf(s),
    x: Math.round(m.x),
    y: Math.round(m.y),
    f: fx < m.x ? -1 : 1,
  };
}
/* what merchant m wears that stops hits (wounds.js armorHit): Brah's motorcycle helmet */
const merchantArmor = (m) =>
  helmeted(merchantLook(merchantById(m.id), m.roll)) ? "helmet" : "";
/* a shot or a swing at (x, y) by duck `by` with weapon w: on him? (as wildHurt for Justin: 1 HP, a crit 2) */
function merchantShot(s, ...a) {
  return eachMerchant(s, () => merchantShot1(s, ...a));
}
function merchantShot1(s, by, x, y, now, w, rx, ry, from, dr) {
  const m = merchantOf(s);
  if (!m || m.st === "dead" || m.st === "jump" || !s.players[by]) return false;
  if (Math.hypot((m.x - x) / rx, (m.y - y) / ry) >= 1) return false;
  if (from && slabBetween(...from, m.x, m.y, heightAt(m.x, m.y))) return false;
  const ar = armorHit(merchantArmor(m), w, 1, Math.random() < critOf(w, dr)), // (Brah's motorcycle helmet turns a crit away)
    n = ar.crit ? 2 : 1, // (a crit doubles it; dr: a drawn arrow's draw)
    head = n > 1 && m.hp <= n;
  if (ar.defl) deflected(s, by, m, now); // (a crit that kills him: his head bursts as a zombie's does, game.js draws it)
  if (n > 1)
    addFx(s, {
      kind: "l4crit",
      by,
      who: [],
      t: now,
      x: Math.round(m.x),
      y: Math.round(m.y),
      ...(head ? {} : { m: 1 }),
    }); // (m: only the CRIT mark)
  merchantHurt(s, by, n, now, w, head ? "crit" : "");
  return true;
}
/* every heartbeat: he walks his way (in, or out), breaks the boards in it, and greets the ducks that walk up to him */
export function merchantTick(s, now) {
  eachMerchant(s, () => merchantTick1(s, now));
  /* a player hurt a merchant or one of his criminals (merchantHurt's mad): the merchant and every criminal of his turn
     on that player, the way one he hurt does (running, firing back as they go). They never hurt each other: each fires
     only at his foe or a zombie (merchantFire) */
  const mads = mh(s).mad;
  if (mads) {
    setMh(s, { mad: null });
    for (const mad of [].concat(mads))
      eachMerchant(s, () => {
        const o = merchantOf(s);
        if (!o || o.st === "dead" || (o.v !== mad.g && o.g !== mad.g)) return;
        s.hang.l4m = { ...o, foe: mad.by };
        if (o.st !== "out" && o.st !== "fight") merchantRun(s, now);
      });
  }
  tidyMerchants(s);
  bodiesApart(s);
}
/* the straight walk from (x0, y0) to (x1, y1) never goes into the chapel (a criminal's patrol: in by one window and out
   by another was the way across before) */
const outside = (x0, y0, x1, y1) => {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 16);
  for (let i = 1; i < n; i++)
    if (mInside(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n))
      return false;
  return true;
};
/* the merchants and their criminals and the computer ducks never stand in each other, a duck or Justin (crowd.js
   apart, body: the owner's, Nov 30 04:12Z). The players' ducks walk their own way and never give way to them (still);
   the computers' are walked here on the host, so they were the same each step and stood on one spot together. One
   moves only where it can stand, on its side of a wall, and two a floor apart are never in each other's way */
function bodiesApart(s) {
  const ms = merchantsOf(s).filter((m) => m.st !== "dead"),
    bot = (id) => s.players[id] && s.players[id].bot && !isHelper(s, id); // (Justin and Ethan walk their own way: still)
  if (!ms.length && !players(s).some(bot)) return;
  const live = [
    ...ms.map((m) => ({ x: m.x, y: m.y, z: heightAt(m.x, m.y), m })),
    ...players(s)
      .filter((id) => standing(s, id) && s.pos[id].x >= 0)
      .map((id) => {
        const [x, y] = toPx(s.pos[id]);
        return { x, y, z: zOf(s.pos[id]), m: null, id };
      }),
  ].map((o, i) => ({ ...o, i }));
  apart(live, "body", {
    rx: RX,
    ry: RY,
    fl: new Map(live.map((o) => [o, o.z])),
    still: (o) => !o.m && !bot(o.id),
    move(o, dx, dy) {
      const x = o.x + dx,
        y = o.y + dy;
      if (
        mInside(x, y) === mInside(o.x, o.y) &&
        standable(x, y, heightAt(x, y), 0) &&
        walkable(o.x, o.y, x, y)
      ) {
        o.x = x;
        o.y = y;
      }
    },
  });
  for (const o of live)
    if (!o.m && bot(o.id)) {
      const [x, y] = toPx(s.pos[o.id]);
      if (o.x !== x || o.y !== y)
        s.pos = {
          ...s.pos,
          [o.id]: {
            ...s.pos[o.id],
            x: +(o.x / W).toFixed(5),
            y: +(o.y / H).toFixed(5),
          },
        };
    }
  const at = new Map(
    live
      .filter((o) => o.m && (o.x !== o.m.x || o.y !== o.m.y))
      .map((o) => [o.m, { ...o.m, x: Math.round(o.x), y: Math.round(o.y) }]),
  );
  if (!at.size) return;
  if (at.has(s.hang.l4m)) s.hang.l4m = at.get(s.hang.l4m);
  if (s.hang.l4mx) s.hang.l4mx = s.hang.l4mx.map((m) => at.get(m) || m);
}
function merchantTick1(s, now) {
  const m0 = merchantOf(s);
  if (!m0 || m0.st === "dead") return;
  const h = mh(s);
  if (m0.st === "in" && now < (h.t || 0)) return setMh(s, { tk: now }); // (one after the first: a little behind)
  if (m0.st === "by") {
    if (merchantFire(s, m0, now)) return void setMh(s, { tk: now }); // (a criminal by his merchant's building: at a zombie near)
    merchantWander(
      s,
      m0,
      now,
      h,
      MERCH.PATROL,
      spotBy(
        roundChapel,
        (x, y) =>
          !mInside(x, y) &&
          outside(m0.x, m0.y, x, y) &&
          merchantsOf(s).every(
            (o) =>
              o === m0 ||
              !o.g ||
              Math.hypot(o.x - x, o.y - y) > MERCH.PATROL.apart,
          ),
      ),
    ); // (else he strolls round it, outside, never to a spot by another criminal)
    return void setMh(s, { tk: now });
  }
  if (m0.st === "here") {
    const near = {};
    let greet = false;
    for (const id of players(s)) {
      if (!standing(s, id) || isWild(s, id)) continue;
      if (h.near && h.near[id]) near[id] = 1; // (a duck that left, went down or went wild is no longer by him)
      const [x, y] = toPx(s.pos[id]),
        d = Math.hypot(x - m0.x, y - m0.y);
      if (d < MERCH.GREET && !near[id]) {
        near[id] = 1;
        greet = true;
      } else if (d > MERCH.GREET * 1.25 && near[id]) delete near[id];
    }
    const by = Object.keys(near).length > 0,
      said = (m0.say && m0.say.t) || 0,
      talk = by && now - said > NPC_TALK && (greet || now >= (h.chat || 0));
    setMh(s, {
      near,
      tk: now,
      ...(talk || !by ? { chat: talk ? now + rint(...MERCH.CHAT) : 0 } : {}),
    });
    if (talk) merchantSays(s, "greet", now);
    if (merchantFire(s, m0, now)) return; // (a zombie in his building)
    if (!by) merchantWander(s, m0, now, h);
    return;
  }
  const route = h.route || [],
    leg = route[h.p || 0],
    dt = Math.min(0.35, Math.max(0.05, (now - (h.tk || now - 200)) / 1000));
  setMh(s, { tk: now });
  if (m0.st === "fight") return merchantFight(s, m0, now, dt);
  if (!leg || now - (h.t || now) > MERCH.LATE) {
    /* his way done (or taking too long): at his spot, or gone; a criminal, where he got to */
    if (m0.st === "in" && m0.g) s.hang.l4m = { ...m0, st: "by" };
    else if (m0.st === "in") {
      s.hang.l4m = {
        ...m0,
        st: "here",
        x: Math.round(homeOf().x),
        y: Math.round(homeOf().y),
      };
      // ("The Merchant has Arrived" shows as he sets off now: merchantCome)
    } else s.hang.l4m = null;
    return;
  }
  const m = { x: m0.x, y: m0.y },
    far =
      WALK *
      walkOf(s) *
      (leg.k || MERCH.WALK) *
      wetK(m0.x, m0.y) *
      dt *
      (merchantSprints(s, m0, now, dt) ? MERCH.SPRINT : 1);
  let done = false;
  if (leg.how === "line") done = walkTo(m, leg.to[0], leg.to[1], far);
  else {
    const d = Math.hypot(leg.to[0] - m.x, leg.to[1] - m.y);
    if (d < 14) done = true;
    else {
      const aim = dodged(
        s,
        m,
        d < 160 && walkable(m.x, m.y, ...leg.to)
          ? leg.to
          : heading(flowFrom([openNear(...leg.to)]), m.x, m.y) || leg.to,
      );
      const bh = dp() && boardsAhead(m, aim, s.hang.brd || {});
      if (!bh) stepZombie(m, aim, far, []); // (a boarded window he can't pass: the owner's, Nov 28)
    }
  }
  if (done && leg.brk) breakBoards(s, leg.brk, now);
  const dx = m.x - m0.x;
  if (m0.g && m0.st === "in") merchantFire(s, m0, now); // (his criminals guard him on the way in too)
  if (m0.st === "out") {
    merchantFire(s, m0, now); // (running, he fires back at once, or at a zombie in his building)
    if (
      m0.foe &&
      standing(s, m0.foe) &&
      !done &&
      Math.abs(dx) + Math.abs(m.y - m0.y) < 0.5
    ) {
      s.hang.l4m = { ...merchantOf(s), st: "fight" }; // (he can't run: he just fights)
      return;
    }
  }
  s.hang.l4m = {
    ...m0,
    x: Math.round(m.x),
    y: Math.round(m.y),
    f: Math.abs(dx) > 0.5 ? Math.sign(dx) : m0.f,
    sp: Math.round((mh(s).sp ?? 1) * 100) / 100, // (his sprint left, online for his meter: a player's thin blue bar, l4dd.js)
    ...(leg.c ? { c: 1 } : {}),
    ...(leg.jump ? { st: "jump" } : {}),
  };
  if (done) setMh(s, { p: (h.p || 0) + 1 });
}
/* where he heads, bent away from the zombies within MERCH.DODGE of him (m: where he is, world px): each pushes him off
   by how near it is, added to his way there (one step ahead, so a zombie beside him turns him and one behind speeds
   him on) */
function dodged(s, m, aim) {
  const D = MERCH.DODGE;
  let ux = aim[0] - m.x,
    uy = aim[1] - m.y;
  const d = Math.hypot(ux, uy) || 1;
  ux /= d;
  uy /= d;
  let ax = 0,
    ay = 0;
  for (const z of zombies(s)) {
    if (z.st === 3) continue; // (a dead one)
    const zx = m.x - z.x,
      zy = m.y - z.y,
      zd = Math.hypot(zx, zy);
    if (zd >= D || zd < 1) continue;
    const k = (D - zd) / D;
    ax += (zx / zd) * k;
    ay += (zy / zd) * k;
  }
  if (!ax && !ay) return aim;
  const wx = ux + ax * 1.5,
    wy = uy + ay * 1.5,
    w = Math.hypot(wx, wy) || 1;
  return [m.x + (wx / w) * 60, m.y + (wy / w) * 60];
}
/* selling with nobody by him: he walks among his building's set spots (Downpour's MERCH_SPOTS, toward the chapel's front;
   the owner's, Dec 1 22:18Z), standing a while at each; on the Cabin, anywhere near his spot away from the entrance and
   the windows (the owner's, Nov 28) and the Angel machine. His criminals stroll the same way round it outside (W0
   MERCH.PATROL, their own pick). Every one stands facing the more open way, never a wall */
const inHis = (qx, qy) =>
  Math.hypot(qx - BUTLER.x, qy - BUTLER.y) <= MERCH.WANDER.r &&
  mInside(qx, qy) &&
  ![...OPENINGS, ...doorOf()].some(
    (o) => Math.hypot(o.x - qx, o.y - qy) < MERCH.WANDER.clear,
  ) &&
  machineClear(qx, qy);
/* can he walk there from m0 and stand? (both ways: walkable leaves out its last 30 px, a pew's end there) */
const goesTo = (m0, qx, qy) =>
  walkable(m0.x, m0.y, qx, qy) &&
  standable(qx, qy, heightAt(qx, qy), 0) &&
  walkable(qx, qy, m0.x, m0.y);
/* a stroll's next spot anywhere in box where it may be (walkgrid.js; one try a beat), or null */
const spotBy = (box, where) => (m0) =>
  spotIn(Math.random, (qx, qy) => where(qx, qy) && goesTo(m0, qx, qy), {
    ...box,
    tries: 1,
  });
/* where a merchant comes to and strolls: Downpour's set spots, or near the Cabin's Butler */
const homeOf = () => (dp() ? GS.MERCH_SPOTS[0] : BUTLER);
function hisSpot(m0) {
  if (!dp())
    return spotBy(
      {
        x0: BUTLER.x - MERCH.WANDER.r,
        y0: BUTLER.y - MERCH.WANDER.r,
        x1: BUTLER.x + MERCH.WANDER.r,
        y1: BUTLER.y + MERCH.WANDER.r,
      },
      inHis,
    )(m0);
  const can = GS.MERCH_SPOTS.filter(
      (p) => Math.hypot(p.x - m0.x, p.y - m0.y) > 14 && goesTo(m0, p.x, p.y),
    ),
    p = can[Math.floor(Math.random() * can.length)];
  return p ? [p.x, p.y] : null;
}
const roundChapel = {
  x0: GS.CHAPEL.x0 - MERCH.PATROL.r,
  y0: GS.CHAPEL.y0 - MERCH.PATROL.r,
  x1: GS.CHAPEL.x1 + MERCH.PATROL.r,
  y1: GS.CHAPEL.y1 + MERCH.PATROL.r,
}; // (where his criminals pick their spots: round his chapel)
/* how far he could walk from (x, y) to side d (1 east, -1 west), up to MERCH.OPEN world px */
function openTo(x, y, d) {
  let t = 0;
  while (t < MERCH.OPEN && walkable(x, y, x + d * (t + 50), y)) t += 20;
  return t;
}
/** @param {{ r: number, ms: number[], k: number }} [W0] */
function merchantWander(s, m0, now, h, W0 = MERCH.WANDER, pick = hisSpot) {
  const dt = Math.min(0.35, Math.max(0.05, (now - (h.tk || now - 200)) / 1000));
  let to = h.wt;
  const there = !!to && Math.hypot(to[0] - m0.x, to[1] - m0.y) < 14;
  if (there && !h.wn) {
    /* his stand starts as he gets there, turned the more open way (a tie: as he was) */
    const e = openTo(m0.x, m0.y, 1),
      w = openTo(m0.x, m0.y, -1);
    if (e !== w) s.hang.l4m = { ...m0, f: e > w ? 1 : -1 };
    return setMh(s, { wn: now + rint(...W0.ms) });
  }
  if (there && now < h.wn) return; // (standing still till it's over)
  if (!to || there) {
    const q = pick(m0);
    if (!q) return; // (a wall or a pew between, or not where he keeps to: another try next beat)
    to = [Math.round(q[0]), Math.round(q[1])];
    setMh(s, { wt: to, wn: 0 });
  }
  const m = { x: m0.x, y: m0.y };
  stepZombie(m, to, WALK * walkOf(s) * W0.k * dt, []); // (each step checked, as in his fight: never into a pew)
  const dx = m.x - m0.x;
  if (
    Math.abs(dx) + Math.abs(m.y - m0.y) < 0.5 ||
    mInside(m.x, m.y) !== mInside(m0.x, m0.y) // (a step sliding along a wall never takes him in or out of his chapel)
  )
    return setMh(s, { wt: null }); // (held up short of it: another spot)
  s.hang.l4m = {
    ...m0,
    x: Math.round(m.x),
    y: Math.round(m.y),
    f: Math.abs(dx) > 0.5 ? Math.sign(dx) : m0.f,
  };
}
/* fleeing, does he sprint this step? Only if he must (a zombie near, or a player hurt him) and has breath left; it
   drains in L4.SPRINT ms and fills as slowly, and once empty he walks until it's full (h.sp: left, 0 to 1; h.tired) */
function merchantSprints(s, m, now, dt) {
  const h = mh(s);
  let sp = h.sp ?? 1,
    tired = !!h.tired,
    run = false;
  const must =
    m.st === "out" &&
    (now - (h.hurtAt || 0) < MERCH.HURT_MS ||
      zombies(s).some(
        (z) => z.st !== 3 && Math.hypot(z.x - m.x, z.y - m.y) < MERCH.CHASED,
      ));
  if (must && !tired && sp > 0) {
    sp = Math.max(0, sp - (dt * 1000) / L4.SPRINT);
    if (sp <= 0) tired = true;
    run = true;
  } else {
    sp = Math.min(1, sp + (dt * 1000) / (L4.SPRINT * GAME_SPRINT.refill));
    if (sp >= 1) tired = false;
  }
  setMh(s, { sp, tired });
  return run;
}
/* the boarded holes with every board torn down, from the state (rules.js, every action): a duck walks through them
   (layout.js setTornDown; the director plan, Nov 28) */
let tornOf;
export function tornDown(s) {
  const brd = (s && s.hang && s.hang.brd) || null;
  if (brd === tornOf) return;
  tornOf = brd;
  setTornDown(
    new Set(GS.BOARDED.filter((o) => brd && brd[o.id] === 0).map((o) => o.id)),
  );
}
/* the boards of opening `o` torn down at once (the merchant on his way in: "breaks the barricade (the wooden
   barricade) IF it is in the way") */
function breakBoards(s, o, now) {
  const brd = s.hang.brd || {};
  if (!(brd[o] > 0)) return;
  s.hang.brd = { ...brd, [o]: 0 };
  addFx(s, { kind: "l4mbreak", o, who: [], t: now });
}
/* is (x, y) by him while he's selling? */
const atMerchant = (s, x, y) => {
  const m = merchantOf(s);
  return (
    !!m && m.st === "here" && Math.hypot(m.x - x, m.y - y) <= SHOP_REACH * 2
  );
};
/* a buy from his stock: into my slots, as one picked up (an item of mine that's used up: full again) */
function merchantBuy(s, id, w, mx, my, hand, now) {
  const m = merchantOf(s);
  if (!atMerchant(s, mx, my)) return false;
  const i = m.stock.findIndex(([x]) => x === w),
    kit = kitOf(s, id);
  if (i < 0 || !kit) return false;
  const price = stockPrice(s, m.stock[i][1], w, kit);
  if (price <= 0 || ptsOf(s, id) < price) return false;
  if (!give(s, id, w, hand)) return false; // (a gun of mine: no ammo from him; an item of mine: buysAgain; a throwable: one more, give)
  addPts(s, id, -price);
  soldSays(
    s,
    id,
    `bought the ${weaponName(w)} from the merchant for ${price}.`,
  );
  addFx(s, { kind: "l4buy", by: id, who: [], w, t: now }); // (the cash register: l4ddsfx.js)
  const left = (m.stock[i][2] || 1) - 1;
  s.hang.l4m = {
    ...m,
    stock: left
      ? m.stock.map((x, k) => (k === i ? [x[0], x[1], left] : x))
      : m.stock.filter((_, k) => k !== i),
  }; // (one fewer; the last one bought, gone for this visit)
  return true;
}

/* ---------- the weapons (rules.js sends the 'use' and 'reload' actions here) ---------- */
const aimDir = (a) => {
  const ax = (+a.ax || 0) * W,
    ay = (+a.ay || 0) * H,
    l = Math.hypot(ax, ay);
  return l > 1e-6 ? [ax / l, ay / l] : [a.face < 0 ? -1 : 1, 0];
};
/* a reload that's done: the magazine fills from the rest */
function finishReload(m, now, inf) {
  if (!m.rl || now < m.rl || (ARMS[m.rw] && ARMS[m.rw].takes)) return false; // (an item's time: useTick)
  const w = m.rw,
    c = m.am && m.am[w];
  if (c && magIn(m, w))
    m.am = { ...m.am, [w]: refill(c, m.rf || magIn(m, w), inf) }; // (rf: what it fills to, one more for a full one)
  m.rl = 0;
  m.rw = "";
  return true;
}
/* R: the ranged weapon in hand reloads (one with a magazine, not full, with bullets left) */
function startReload(s, id, m, w, now) {
  const c = m.am[w];
  if (!magIn(m, w) || !c || m.rl) return false;
  if (ARMS[w].clip && c[0] > 0) return false; // (the M1 Garand's en bloc clip: it reloads only when it's empty)
  if (m.lm && m.lm[w] && m.lm[w].r === 0) return false; // (Sandbox's loot: Reload off, sbloot.js)
  const to = reloadTo(w, c, magIn(m, w), infAmmo(s)); // (a full one: one more in the chamber, faster: guns.js)
  if (!to) return false;
  if (ARMS[w].shell) {
    /* one shell at a time (the owner's, Nov 29 03:24Z: "1 reload animation per 1. And you see the number going up per
       1"): each its own wait, the next one after it (the beat, below), till it's full or I shoot or switch */
    m.rt = reloadOf(s, id, w, [magIn(m, w) - 1, 1]) * to[1];
    m.rf = c[0] + 1;
  } else {
    m.rt = reloadOf(s, id, w, c) * to[1];
    if (to[1] < 1) m.rf = to[0];
    else delete m.rf;
  }
  m.rl = now + m.rt;
  m.rw = w;
  return true;
}
export function l4Reload(s, a, now) {
  const m0 = kitOf(s, a.id),
    down = downArm(s, a.id),
    w = down || (l4Holds(s, a.id, a.w) ? a.w : (s.pos[a.id] || {}).w);
  if (!m0 || !(down || (standing(s, a.id) && l4Holds(s, a.id, w))))
    return false;
  const m = { ...m0 };
  finishReload(m, now, infAmmo(s));
  if (!startReload(s, a.id, m, w, now)) return false;
  s.hang.l4a = { ...s.hang.l4a, [a.id]: m };
  return true;
}
/* what the power box's rules (l4ddpower.js) use of these */
const PH = {
  players: (s) => players(s),
  standing: (s, id) => standing(s, id),
  ptsOf: (s, id) => ptsOf(s, id),
  addPts: (s, id, n) => addPts(s, id, n),
  addFx: (s, f) => addFx(s, f),
  playable: (x, y) => playable(x, y),
  dropSpot: (s) => dropSpot(s),
  kitOf: (s, id) => kitOf(s, id),
  give: (s, id, w, hand) => give(s, id, w, hand),
  buyUp: (s, id, what) => buyUp(s, id, what),
  full: (w) => fullAmmo(w),
  weapons: WEAPONS,
  /* the world's size now (layout.js changes it for Downpour): read when used, never kept from when this was made, or
     on Downpour a duck stood on a part and never took it (the owner's, Nov 17 05:46Z: the restroom's pickup) */
  get W() {
    return W;
  },
  get H() {
    return H;
  },
};
export const addFx = (s, f) => {
  s.fxN = (s.fxN || 0) + 1;
  s.fx = [...(s.fx || []).slice(-19), { n: s.fxN, ...f }];
  return s.fxN;
};
/* the Flyer holding duck id struck on that duck's meter: fm, how far apart its lines were (zombies.js
   meterDmg, flymeter.js) */
function flyHit(s, id, fm, now) {
  const zs = zombies(s),
    z = zs.find((q) => q.st === 9 && q.fy && q.fy[0] === id),
    dmg = z ? meterDmg(z, fm, now) : -1;
  if (dmg < 0) return false;
  if (dmg > 0 && strike(s, z, dmg, false, id, "", now))
    die(z, now - s.hang.l4.t0);
  store(s, zs, true);
  return true;
}
/* the items a duck can use on a teammate too (the right button at one, the owner's, Nov 29 03:07Z), never a gun */
export const GIVES = ["medkit", "bandage", "painkiller", "adrenaline"];
/* who my right button gives to (a.give): the nearest teammate standing within L4.REACH, toward my aim (60° either way) */
function giveTo(s, id, a) {
  const me = toPx(s.pos[id]),
    [ax, ay] = aimDir(a),
    u = Math.hypot(ax, ay) || 1;
  let best = null,
    bd = Infinity;
  for (const q of players(s)) {
    if (q === id || !standing(s, q)) continue;
    const [dx, dy] = minus(toPx(s.pos[q]), me),
      d = Math.hypot(dx, dy);
    if (d > L4.REACH || d >= bd || (dx * ax + dy * ay) / u < d * 0.5) continue;
    best = q;
    bd = d;
  }
  return best;
}
/* the HP item `what` brings duck `to` to from p (its l4p): a medkit's full HP, a bandage's half of what's lost (at least
   ARMS.bandage.least), the painkillers' full HP, an adrenaline shot's ARMS.adrenaline.temp of what's lost */
function healGoal(s, to, what, p) {
  const A = ARMS[what],
    most = maxHp(s, to);
  return what === "bandage"
    ? hpHeal(p.hp, Math.max(A.least, (most - p.hp) * A.heal), most)
    : what === "adrenaline"
      ? hundredths(p.hp + (most - p.hp) * A.temp)
      : most;
}
/* an item at work on duck to: its HP (healGoal; the painkillers' and the adrenaline shot's fade again: painFade), an
   adrenaline shot's speed */
function healWith(s, to, what, now) {
  const A = ARMS[what],
    p4 = s.hang.l4p || {},
    p = p4[to];
  if (what === "adrenaline")
    s.hang.l4ad = { ...(s.hang.l4ad || {}), [to]: now + A.ms };
  if (!p) return;
  const hp = healGoal(s, to, what, p),
    pk =
      what === "painkiller" || what === "adrenaline"
        ? { n: hundredths((p.pk ? p.pk.n : 0) + hp - p.hp), t: now }
        : what === "medkit"
          ? null // (real HP, full: nothing left of a painkiller to fade)
          : p.pk;
  if (hp === p.hp && pk === p.pk) return;
  s.hang.l4p = { ...p4, [to]: { ...p, hp, at: now, pk } };
}
/* the HP coming to duck id from an item at work on it (useTick), as far as it's got: what my meter shows see-through
   until it's done (hpmeter.js), 0 for none */
export function healComing(s, id, now) {
  const p = P4(s, id);
  if (!p) return 0;
  const l4a = s.hang.l4a || {};
  for (const k in l4a) {
    const m = l4a[k]; // (every frame: no list made of them)
    if (
      m.mk &&
      m.mk.to === id &&
      m.rl > now &&
      ARMS[m.rw] &&
      ARMS[m.rw].takes
    ) {
      const u = Math.min(1, 1 - (m.rl - now) / (m.rt || ARMS[m.rw].takes));
      return p.hp + (healGoal(s, id, m.rw, p) - p.hp) * u;
    }
  }
  return 0;
}
/* an item at work (kit rw: its id, rl: when it's done, rt: how long, mk = { to, at: where I stood, sp: God mode's, not
   used up }): when ARMS[rw].takes is up it heals (healWith), and one is used (a medkit stays in its slot, empty, the
   owner's, Nov 18 12:19Z). Switching away, me or the one it heals down, a step off where I started (one that takes me
   standing still: still) or the teammate out of reach, and it's put away, not used */
function useTick(s, now) {
  const am = s.hang.l4a || {};
  for (const id of Object.keys(am)) {
    const m = am[id],
      w = m.rw,
      A = ARMS[w];
    if (!m.mk || !A || !A.takes) continue;
    const p = s.pos[id],
      q = s.pos[m.mk.to],
      mine = m.mk.to === id,
      off =
        !p ||
        p.w !== w ||
        (!m.mk.sp && !((m.am[w] || [0])[0] > 0)) || // (used up meanwhile: a revive took it)
        !standing(s, id) ||
        !standing(s, m.mk.to) ||
        (!!A.still &&
          Math.hypot((p.x - m.mk.at[0]) * W, (p.y - m.mk.at[1]) * H) > 4) || // (a medkit: I stand still, on me or a teammate)
        (!mine &&
          (!q ||
            Math.hypot((p.x - q.x) * W, (p.y - q.y) * H) > L4.REACH * 1.5));
    if (!off && now < m.rl) continue;
    const k = { ...m, rl: 0, rw: "" };
    delete k.mk;
    if (!off) {
      healWith(s, m.mk.to, w, now);
      const c = m.am[w] || [1, 0];
      if (!m.mk.sp) k.am = { ...k.am, [w]: [Math.max(0, c[0] - 1), c[1]] };
      if (k.lm && k.lm[w] && k.lm[w].b) emptyBreaks(s, id, k, w); // (Sandbox: one that breaks when empty)
    }
    s.hang.l4a = { ...s.hang.l4a, [id]: k };
  }
}
export function l4Use(s, a, now) {
  const id = a.id,
    what = String(a.what || ""),
    p = s.pos[id],
    L = s.hang && s.hang.l4,
    m0 = kitOf(s, id),
    A = ARMS[what],
    kind = kindOf(what),
    down = !!downArm(s, id); // (down: only what downArm gives it)
  if (!L || L.over || !p || !m0 || !(down || standing(s, id)) || !A)
    return false;
  if (down && what !== downArm(s, id)) return false;
  if (Object.values(s.hang.zj || {}).some((j) => j.length === 2 && j[1] === id))
    return flyHit(s, id, a.fm, now); // (a Flyer holds me (zombies.js flyerStep's z.j): my click strikes it on the meter, whatever's in hand)
  if (!down && kind !== "grenade" && what !== "wing" && !m0.sl.includes(what))
    return false; // (the wing: every duck has its own, never in a slot, guns.js)
  if (!down && kind === "grenade" && what !== throwOf(m0)) return false; // (the throwable in the grenades' slot only)
  if ((kind === "melee" || kind === "ranged") && swims(s, id)) return false; // (swimming: put away)
  if (what === "safekeep") return false; // (never by hand: it works by itself)
  const m = { ...m0, u: { ...m0.u }, am: { ...m0.am } };
  finishReload(m, now, infAmmo(s));
  if (
    !cookedOut(what, a.dr) && // (bowdraw.js)
    waiting(
      GATE_BREEDS.maps,
      { auto: !!A.auto, cool: l4Cool(s, id, what), last: m.u[what] || 0 },
      now,
    )
  )
    return false; // (weaponuse.js: full auto's shots may come a little bunched over the network)
  const c = m.am[what];
  if (
    kind === "grenade"
      ? m.g <= 0
      : c && (c[0] <= 0 || (m.rw === what && !A.shell))
  )
    return false; // (empty, or reloading; one loading shell by shell shoots what's in it, and stops loading)
  if (A.nv) {
    nvSet(s, id, !nvOn(s, id));
    s.hang.l4a = {
      ...s.hang.l4a,
      [id]: { ...m0, u: { ...m0.u, [what]: now } },
    };
    return true;
  } // (night vision: on, or off)
  const to = a.give ? GIVES.includes(what) && giveTo(s, id, a) : id;
  if (!to) return false; // (no teammate there to give it to)
  if (
    (what === "medkit" || what === "bandage" || what === "painkiller") &&
    (P4(s, to) || {}).hp >= maxHp(s, to)
  )
    return false; // (nothing to heal)
  if (heldBack(s, what, () => laserHeat(s, id, now).over)) return false; // (one zebra cake in the room at a time; the Laser Rifle overheated)
  m.u[what] = now;
  if (m.rw && (m.rw !== what || A.shell)) {
    m.rl = 0;
    m.rw = ""; // (something else used before the reload was done: it's lost, the owner's, Nov 16)
    delete m.mk; // (an item at work: put away, not used, useTick)
  }
  const [dx, dy] = spreadAim(s, id, what, aimDir(a), now), // (a gun fired fast: off its aim, as wide as its heat)
    face = dx < 0 ? -1 : 1,
    [px, py] = toPx(p),
    hz = Math.round(zOf(p, "body", now));
  const n = addFx(s, {
    kind: "use",
    what,
    by: id,
    who: [id],
    face,
    t: now,
    ax: +(dx / W).toFixed(5),
    ay: +(dy / H).toFixed(5),
  });
  const many = roundsOf(A, c && c[0]); // (the burst rifle: three rounds a press, or the rest of its clip)
  /* God mode's switches (sbgod.js): items (grenades, medkits, chairs …) and ammo never run out; no reloading keeps the
     magazine full while the spare rounds go down */
  const item = kind === "grenade" || kind === "special",
    spare = godHas(s, id, item ? "items" : "ammo");
  if (kind === "grenade") {
    if (!spare) m.g--;
  } else if (c && !spare) {
    if (godHas(s, id, "reload") && c[1] > 0)
      m.am[what] = [c[0], Math.max(0, c[1] - many)];
    else {
      const shot = fire(
        c,
        many,
        magIn(m, what),
        kind === "ranged" && infAmmo(s),
      ); // (Unlimited ammo: guns only; an item used is still used up)
      m.am[what] = shot.c;
      if (shot.empty) startReload(s, id, m, what, now); // (empty: it reloads by itself)
    }
  }
  if (kind === "melee") {
    s.hang.l4k = swingOn(
      s.hang.l4k,
      {
        by: id,
        w: what,
        dx,
        dy,
        t: now,
        hit: [],
        ...(swingMisses(what) ? { miss: 1 } : {}), // (the pan: it swings through nothing)
        ...(a.dr ? { dr: a.dr } : {}), // (its charge, a full one a sure crit: bowdraw.js)
      },
      now,
    );
    meleeHits(s, now);
    const worn = kitOf(s, id);
    m.du = worn.du;
    m.sl = worn.sl; // (its first hits' wear, and a break: wearDown wrote them into the kit, and m is written over it below. It wasn't kept, so a knife sat at 25%: the owner's, Nov 28 21:10Z)
  } else if (A.takes) {
    m.am[what] = c; // (not used up till it's done: useTick)
    m.rt = A.takes;
    m.rl = now + m.rt;
    m.rw = what;
    m.mk = { to, at: [p.x, p.y], sp: spare ? 1 : 0 };
  } else if (GIVES.includes(what)) healWith(s, to, what, now);
  else if (what === "zebra") cakeOut(s, id, p, dx, dy, now);
  else if (what === "laser") laser(s, id, m, px, py, dx, dy, hz, now);
  else if (what === "flamer") flame(s, id, m, px, py, dx, dy, hz, now);
  else {
    const sl = what === "dagger" ? undefined : aimRise(s, a, px, py, hz), // (a dagger falls its own way)
      shot = (k, ux, uy, v, more) => ({
        n,
        by: id,
        w: what,
        k,
        x0: p.x,
        y0: p.y,
        vx: +((ux * v) / W).toFixed(5),
        vy: +((uy * v) / H).toFixed(5),
        t: now,
        lx: p.x,
        ly: p.y,
        hz,
        hin: inCabin(px, py) ? 1 : 0,
        ...(sl !== undefined ? { sl } : {}),
        ...more,
      });
    if (what === "grenade" || what === "glauncher" || A.breaks) {
      const g = what !== "glauncher",
        to = spotTo(a), // (a computer's throw: to where the mouse is, the owner's, Nov 29 03:41Z; else its full way)
        d = to ? Math.hypot(...to) : A.far,
        aimed = !!to && d > 1, // (the mouse on my own feet: no spot to aim at, the launcher fires its full way)
        far = g ? d : aimed ? Math.min(A.far, d) : A.far, // (the grenade launcher's round to the mouse too, never past its range: the owner's, Nov 29 20:06Z)
        [tx, ty] = aimed ? [to[0] / d, to[1] / d] : [dx, dy],
        { T, arc } = nadeAim(
          tx,
          ty,
          far,
          g ? throwSpeed() : A.speed,
          now,
          [W, H],
          g,
        ); // (thrown, a lob as hard as reaches the spot; launched, at its own muzzle speed on the lower arc: the one gravity)
      s.shots = [
        ...(s.shots || []),
        shot(shotKind(what), 0, 0, 0, {
          ...arc,
          end:
            A.breaks || (!g && aimed)
              ? now + T // (it breaks where it lands; a launched round aimed at the mouse bursts there)
              : now +
                (g ? NADE.FUSE - Math.min(NADE.FUSE, a.dr || 0) : NADE.LFUSE),
        }),
      ]; // (a map's grenade: an arc that turns back off what's taller, and goes off when its fuse ends, weaponuse.js nadeFly)
    } else if (A.pellets) {
      const out = coneOf(Math.atan2(dy, dx), A.pellets, A.spread).map((an, i) =>
        shot(shotKind(what), Math.cos(an), Math.sin(an), A.speed * FASTER, {
          n: n * 10 + i,
          life: A.life,
        }),
      );
      s.shots = [...(s.shots || []), ...out];
    } else {
      const v = A.speed * (BULLETS.has(what) ? FASTER : 1) * drawFast(a.dr), // (arrows, bullets and daggers: a little faster, as in every mode; a drawn arrow more, bowdraw.js)
        k = shotKind(what); // (the new guns' bullets each look their own way)
      const out = [];
      for (let i = 0; i < many; i++)
        out.push(
          shot(k, dx, dy, v, {
            ...roundAt(n, i, now, A.gap || 60),
            ...(a.dr != null ? { dr: a.dr } : {}), // (an arrow: its draw)
          }),
        ); // (a burst's rounds leave one after another: each waits until its time, t)
      s.shots = [...(s.shots || []), ...out];
    }
  }
  if (!down && m.lm && m.lm[what] && m.lm[what].b) emptyBreaks(s, id, m, what);
  s.hang.l4a = { ...s.hang.l4a, [id]: m };
  return true;
}
/* where my mouse is, from my feet (a.to: shares of the map, never past a few maps, so it stays a real spot), world px */
const spotTo = (a) =>
  Array.isArray(a.to) &&
  a.to.length === 2 &&
  a.to.every((v) => Number.isFinite(v) && Math.abs(v) < 4)
    ? [a.to[0] * W, a.to[1] * H]
    : null;
/* an aimed shot's rise (heights.js aimSlope, the owner's, Dec 1 22:30Z), from my feet at hz at (px, py): toward the
   zombie my mouse is on (a.ai), or a body standing on the floor I see under it (a.to: the floor there at or under my
   feet). None (aimed by keys or a phone's stick): it flies flat, and the first one it meets sets its height */
function aimRise(s, a, px, py, hz) {
  const z =
    Number.isInteger(a.ai) &&
    zombies(s).find((o) => o.i === a.ai && o.st !== 3);
  if (z) return aimSlope(hz, zOf(z, "zombie"), Math.hypot(z.x - px, z.y - py));
  const to = spotTo(a);
  if (!to) return undefined;
  const [x, y] = [px + to[0], py + to[1]];
  return aimSlope(hz, floorH(x, y, hz + 1), Math.hypot(...to));
}
/* Sandbox's loot, Breaks when empty (plan Loot 3: "when its ammo or count reaches 0, the item breaks and leaves the
   hotbar, its slot empty ... It looks and sounds the same as a melee weapon breaking"): kit m, weapon w just used */
function emptyBreaks(s, id, m, w) {
  const c = m.am[w],
    i = (m.sl || []).indexOf(w);
  if (i < 0 || !c || c[0] > 0 || c[1] > 0) return;
  m.sl = [...m.sl];
  m.sl[i] = "";
  m.am = { ...m.am };
  delete m.am[w];
  m.lm = { ...m.lm };
  delete m.lm[w];
  if (m.rw === w) {
    m.rl = 0;
    m.rw = "";
  }
  s.hang.l4brk = { n: ((s.hang.l4brk || {}).n || 0) + 1, by: id }; // (everyone hears it break: l4ddsfx.js)
}
/* the zombies one of duck by's shots from weapon w goes through (0: it stops at the first): the sniper's 3 */
export const pierceOf = (s, by, w) => (ARMS[w] && ARMS[w].pierce) || 0;
/* a hit from duck by's weapon w on a zombie anywhere else (Mad God Justin's waves: the owner's, Nov 17 16:23Z, "guns do
   their normal damage from zombies"), as it lands on one here: null when it misses (missOf), else { dmg, crit }. A
   crit (headOf) doubles it, and blows the head off only if it kills (the taker's to say: crit and dead); the
   grenades' blasts take all its HP. The Laser Rifle never misses or crits (laser, below) */
export const ALL_HP = 999;
/* Sandbox's loot: its own damage, or a share of its own (sbloot.js) */
const lootDmg = (s, by, w, dmg0) => {
  const lm = by && w && lmOf(s, by, w);
  return !lm
    ? dmg0
    : lm.d != null
      ? lm.d
      : lm.dp != null
        ? Math.max(0.1, hundredths((dmg0 * lm.dp) / 100))
        : dmg0;
};
export function zombieTakes(s, by, w, dr = 0) {
  const A = ARMS[w];
  if (!A) return { dmg: 1, crit: false };
  const beam = w === "laser";
  if (!beam && Math.random() < missOf(w)) return null;
  const crit = !beam && Math.random() < headOf(s, by, w, dr),
    all = A.dmg === "all" || w === "grenade" || w === "glauncher";
  return {
    dmg: all
      ? ALL_HP
      : lootDmg(s, by, w, dmgOf(A)) *
        (crit ? 2 : 1) *
        (A.kind === "melee" ? sizeOf(s, by) : 1), // (a melee's, times its swinger's Size: push.js)
    crit,
  };
}
/* a zombie takes damage from a duck, and the duck gets its points: 5 for each HP it took, or 25 for a headshot. A crit
   doubles the damage; one that kills blows the head off with a CRIT over it (the owner's, Nov 21 17:25Z: "a critical hit
   on any duck will give a headshot effect only if it is the killing blow"); true when it died */
function strike(
  s,
  z,
  dmg,
  crit,
  by,
  w = "",
  now = 0,
  mad = true,
  boom = false,
) {
  if (z.st === 3) return false;
  dmg = lootDmg(s, by, w, dmg);
  if (w || boom) {
    const ar = armorHit(zArmor(z.l), w, dmg, crit, boom); // (a hit or a blast on a helmet or SWAT gear; burning isn't a hit)
    dmg = ar.dmg;
    crit = ar.crit;
    if (ar.defl) deflected(s, by, z, now);
  }
  if (crit) dmg *= 2;
  const on = s.hang.l4on || {},
    all = !!on.kill, // (Instant Kill: every hit takes all its HP, 5 points for each)
    took = all ? z.hp : Math.min(z.hp, dmg);
  z.hp = all ? 0 : hpHurt(z.hp, dmg);
  if (z.wk && by && mad && s.players[by]) [z.wk, z.wt] = [2, by]; // (a rest's walker hit: it comes for whoever hit it, zombies.js; mad false: a merchant hit it, by only gets the points)
  if (z.hp > 0 && now) z.sg = Math.round(now + STAGGER.ms); // (a short stagger: zombies.js walkAll)
  const head = !!crit && z.hp <= 0;
  if (w) wound(s, z, w, crit);
  if (crit)
    addFx(s, {
      kind: "l4crit",
      by,
      z: z.i,
      who: [],
      t: now,
      x: Math.round(z.x),
      y: Math.round(z.y),
      ...(head ? {} : { m: 1 }),
    }); // (every crit shows a small CRIT; m: only the mark, it didn't kill: Adam, Nov 21 18:31Z)
  zPts(s, by, (head ? PTS.HEAD : PTS.HIT * took) * (on.double ? 2 : 1));
  if (z.hp <= 0 && by && s.players[by]) {
    /* the zombies each duck killed this game (the overall stats' Zombies killed: l4dd.js record) */
    s.hang.l4kz = {
      ...(s.hang.l4kz || {}),
      [by]: ((s.hang.l4kz || {})[by] || 0) + 1,
    };
    const w = !isSb(s) && killLoot(BAGS); // (now and then a weapon or an item where it fell, l4ddloot.js; Sandbox lays its own loot)
    if (w) layDrop(s, "arm", ...fellAt(s, z), now + 0.5, now + DROP.LIFE, w);
  }
  return z.hp <= 0;
}
/* the wounds a hit leaves (owner 2026-11-04 04:01Z), drawn by wounds.js hitsOf: zw { i: "B3c1…" }, two letters for
   each, its kind and its spot (0 … 7, or 0 … 5 for an arrow or a chunk). Small guns leave small bullet holes, the big
   ones big holes, the shotgun its pellets, now and then a bleeding cut instead; knives cut; the hammer and the chair
   bruise; an arrow cuts or stays stuck in it; a bullet now and then tears a chunk out, or the beak off; a headshot
   blows the head off. At most 6 on a zombie, and a headless one keeps its head off */
function wound(s, z, w, crit) {
  const zw = s.hang.zw || {},
    had = zw[z.i] || "";
  const wd = hitWounds(had, w, WOUND_BREEDS.zombie, {
    head: crit,
    dead: z.hp <= 0,
  }); // (wounds.js)
  if (wd !== had) s.hang.zw = { ...zw, [z.i]: wd };
}
/* a mark that comes once and stays, past the 6 wounds (owner 2026-11-04 06:44Z): g a grenade's gore, f burnt by fire */
function mark(s, z, code) {
  const zw = s.hang.zw || {},
    had = zw[z.i] || "";
  if (!had.includes(code)) s.hang.zw = { ...zw, [z.i]: had + code };
}
/* a crit a helmet turned away: every screen shows "Deflected" over the one wearing it (a zombie, or the merchant), as a
   miss's "missed" */
const deflected = (s, by, z, now) =>
  addFx(s, {
    kind: "l4miss",
    d: 1,
    by,
    z: z.i,
    who: [],
    t: now,
    x: Math.round(z.x),
    y: Math.round(z.y),
  });
/* a crit, now and then (the weapon's chance, a drawn arrow's its draw's, and the duck's Accuracy): strike doubles it */
const critRoll = (s, by, w, sh) =>
  Math.random() < headOf(s, by, w, sh && sh.dr);
/* a miss, now and then (missOf): the hit doesn't land, and every screen shows "missed" over that zombie */
function missed(s, by, w, z, now) {
  if (Math.random() >= missOf(w)) return false;
  addFx(s, {
    kind: "l4miss",
    by,
    z: z.i,
    who: [],
    t: now,
    x: Math.round(z.x),
    y: Math.round(z.y),
  });
  return true;
}
/* the Laser Rifle's beam: at once, along the aim to the first wall, through every zombie on its line, 1 to each and
   never a crit or a miss; one it kills is left burnt (the charred look,
   not on fire). Then its heat goes up a beam (laserHeat); a beam with the meter already full overheats it: every
   screen hears the hiss and sees its duck burnt and shaking (the l4hot fx). Every screen draws the red beam (the l4line
   fx, w: "laser"), with where it went through each zombie (hit) for their blood */
function laser(s, id, m, px, py, dx, dy, hz, now) {
  const A = ARMS.laser,
    zs = zombies(s),
    T = now - s.hang.l4.t0,
    hits = [];
  let burnt = false,
    x = px,
    y = py;
  for (let d = 0; d < A.far; d += 12) {
    const nx = x + dx * 12,
      ny = y + dy * 12;
    if (walled(nx, ny, hz)) break;
    x = nx;
    y = ny;
    if (!burnt && wildHurt(s, id, x, y, now, "laser", 26, 22, [px, py, hz]))
      burnt = true; // (Justin on its line: 1, once a beam; it goes on through him)
    for (const z of zs)
      if (
        z.st !== 3 &&
        z.st !== 9 && // (a Flyer on a duck: only melee reaches it)
        !hits.includes(z) &&
        Math.hypot((z.x - x) / 26, (z.y - y) / 22) < 1 &&
        canShoot(z, px, py, hz)
      )
        hits.push(z);
  }
  for (const z of hits) {
    if (strike(s, z, A.dmg, false, id, "laser", now)) {
      mark(s, z, "f0");
      die(z, T);
    }
  }
  if (hits.length) store(s, zs, true);
  const next = laserNext(s, id, now);
  m.lz = next.lz;
  if (next.hot) addFx(s, { kind: "l4hot", by: id, who: [], t: now });
  addFx(s, {
    kind: "l4line",
    w: "laser",
    by: id,
    who: [],
    t: now,
    x0: Math.round(px + dx * 40),
    y0: Math.round(py + dy * 40),
    x1: Math.round(x),
    y1: Math.round(y),
    hz,
    hit: hits.map((z) => [Math.round(z.x), Math.round(z.y)]),
  });
}
/* the zebra cake: thrown the way I aim, it lands at its range or where a wall stops it (rules.js' s.zcake, so every
   screen draws it as the Zebra cake special's); every zombie goes for it and bites it until it's gone (moveZombies) */
export const CAKE_R = 40, // world px: how near a zombie bites it
  CAKE_BITE = 900; // ms a zombie stands there chewing
function cakeOut(s, id, p, dx, dy, now) {
  const A = ARMS.zebra,
    [px, py] = toPx(p),
    hz = Math.round(zOf(p));
  let t = 0;
  while (t < A.far / A.speed) {
    const n = t + 0.02;
    if (walled(px + dx * A.speed * n, py + dy * A.speed * n, hz)) break;
    t = n;
  }
  /* (a secret, kept out of Updates: a cake landing in the bathroom, near the toilet, goes in the bowl, and Justin
     teleports in and eats it there for as long as it lasts; the zombies leave that one be. Off since Nov 16, with
     HELPER.on: Justin is never dropped into this mode) */
  const lx = px + dx * A.speed * t,
    ly = py + dy * A.speed * t,
    bowl =
      HELPER.on &&
      inBath(lx, ly) &&
      Math.hypot(lx - TOILET.x, ly - TOILET.y) <= TOILET.near;
  if (bowl) {
    const d = Math.hypot(TOILET.x - px, TOILET.y - py) || 1;
    dx = (TOILET.x - px) / d;
    dy = (TOILET.y - py) / d;
    t = d / A.speed;
  }
  s.zcake = {
    n: s.fxN,
    by: id,
    x0: p.x,
    y0: p.y,
    vx: +((dx * A.speed) / W).toFixed(5),
    vy: +((dy * A.speed) / H).toFixed(5),
    t: now,
    stop: now + Math.round(t * 1000),
    eat: 0,
    hin: inCabin(px, py) ? 1 : 0,
    ...(bowl ? { toilet: TOILET.z } : {}),
  };
}
/* the toilet's bowl (world px; z: how high the cake sits in it) and how near a cake must land: 4 duck lengths */
export const TOILET = { x: 3752, y: 1150, z: 26, near: 4 * RX };
const inBath = (x, y) => x > 3500 && x < 3900 && y > 1100 && y < 1450;
/* where the cake lies (world px), once it has landed and while nobody ate it */
export function cakeDown(s, now) {
  const c = s.zcake;
  if (!c || c.eat || c.toilet || now < c.stop) return null; // (the one in the toilet: Justin's)
  const t = (c.stop - c.t) / 1000;
  return [(c.x0 + c.vx * t) * W, (c.y0 + c.vy * t) * H];
}
/* fire, every heartbeat (BURN): burning zombies lose 1 every 3 s, the ducks' fires go out, and anyone burning lights a
   duck touched. s.hang.l4fire = { z: { zombie: [until, next hurt, by, when its fire spreads] }, p: { id: until } } */
function light(s, z, by, now) {
  mark(s, z, "f0"); // (burnt for good, even once the fire is out)
  const F = s.hang.l4fire || {};
  s.hang.l4fire = {
    ...F,
    z: {
      ...(F.z || {}),
      [z.i]: [now + BURN.Z, now + BURN.EVERY, by, now + BURN.SPREAD],
    },
  };
}
/* a zombie in the flamethrower's fire (or touching one it lit, or on a patch of its burning ground): lit (1 HP as it's
   lit), or, burning already, its fire goes on BURN.Z ms more from now (its next hurt stays). Its fire spreads from
   BURN.SPREAD ms after it was lit (the 4th). True when it died */
function catchFire(s, z, by, now, T) {
  if (wetZ(z)) return false; // (in the water: never lit)
  const F = s.hang.l4fire || {},
    f = (F.z || {})[z.i];
  if (f && now < f[0]) {
    if (f[0] - now < BURN.Z - 250 || !f[3])
      s.hang.l4fire = {
        ...F,
        z: {
          ...F.z,
          [z.i]: [now + BURN.Z, f[1], f[2], f[3] || now + BURN.SPREAD],
        },
      }; // (a quarter second at a time: not a new object every puff)
    return false;
  }
  if (strike(s, z, 1, false, by, "", now)) {
    die(z, T);
    mark(s, z, "f0");
    return true;
  }
  light(s, z, by, now);
  return false;
}
/* the flamethrower (flamer.js), one puff: it reaches farther the longer it's held, up to a wall; every zombie in its
   cone catches fire, and the ground at its end burns for a while. s.hang.l4fl = { id: [the hold's start, this puff,
   ax, ay, reach] } (every screen draws the stream from it: l4dd.js), s.hang.l4gf = [[x, y, until, by, h]] the burning
   patches (h: the height of the floor each is on) */
function flame(s, id, m, px, py, dx, dy, hz, now) {
  const fl = { ...(s.hang.l4fl || {}) },
    was = fl[id],
    t0 = was && now - was[1] < FLAME.GAP ? was[0] : now,
    D = FLAME.DUCK,
    far0 = flameReach(now - t0) * D;
  let far = 24;
  while (far < far0 && !walled(px + dx * (far + 12), py + dy * (far + 12), hz))
    far += 12; // (a wall cuts the stream short)
  fl[id] = [t0, now, +dx.toFixed(3), +dy.toFixed(3), Math.round(far)];
  s.hang.l4fl = fl;
  const zs = zombies(s),
    T = now - s.hang.l4.t0;
  let any = false;
  /* the stream goes as a bullet does (the owner's, Nov 19 21:59Z: "The fire that's shot from a flamethrower can in the
     ways in which the bullets do, but it cannot go through the bottom of the roof"): over a roof's ledge, never under
     a roof to one below it, nor up through one (canShoot: layout.js slabBetween) */
  for (const z of zs)
    if (
      z.st !== 3 &&
      z.st !== 9 && // (a Flyer on a duck: only melee reaches it)
      inCone((z.x - px) / D, (z.y - py) / D, dx, dy, far / D + 0.4) &&
      canShoot(z, px, py, hz)
    ) {
      catchFire(s, z, id, now, T);
      any = true;
    }
  if (any) store(s, zs, true);
  for (const j of wilds(s)) {
    const jp = s.pos[j],
      [jx, jy] = toPx(jp);
    if (
      inCone((jx - px) / D, (jy - py) / D, dx, dy, far / D + 0.4) &&
      !slabBetween(px, py, hz, jx, jy, zOf(jp))
    )
      wildFire(s, j, id, now); // (Justin with no weapon burns too)
  }
  eachMerchant(s, () => {
    const mm = merchantOf(s);
    if (
      mm &&
      mm.st !== "dead" &&
      mm.st !== "jump" &&
      now - (mm.burnt || 0) >= BURN.EVERY &&
      inCone((mm.x - px) / D, (mm.y - py) / D, dx, dy, far / D + 0.4) &&
      !slabBetween(px, py, hz, mm.x, mm.y, heightAt(mm.x, mm.y))
    ) {
      s.hang.l4m = { ...mm, burnt: now };
      merchantHurt(s, id, 1, now, "flamer"); // (the merchant in the flame: 1 HP, once every 3 s while he's in it)
    }
  });
  const gx = px + dx * far,
    gy = py + dy * far,
    gd = deckAt(gx, gy, hz),
    gz = floorH(gx, gy, hz); // (the floor it lands on: the roof I'm on, or the ground past its ledge)
  if (
    now - (m.gf || 0) >= FLAME.PATCH &&
    !(flood(gx, gy) && !gd) &&
    !(dp() && slabBetween(px, py, hz, gx, gy, gz)) // (none under a roof I'm on top of)
  ) {
    m.gf = now;
    s.hang.l4gf = [
      ...(s.hang.l4gf || []).filter((g) => g[2] > now).slice(1 - FLAME.MOST),
      [Math.round(gx), Math.round(gy), now + FLAME.GROUND, id, Math.round(gz)],
    ];
  }
}
/* every heartbeat: the flamethrower's fire spreads to the zombies that touch one burning, once that one has burnt
   BURN.SPREAD ms (half a second), and so on from each one it lights; the burning ground lights any zombie on it; old
   streams and patches go (the owner's, Nov 18 13:46Z: "make sure the zombies burn other zombies it touches relatively
   easier AND it takes 0.5 seconds AFTER a zombie is on fire for it's flame to spread to other zombies, and this repeats
   for every zombie on fire"). Fire never crosses floors (the owner's, Nov 19 21:59Z: "Fire does not spread across
   verticality ... the flame that spreads between zombies, they actually have to touch the zombie on the same elevation
   level"): a patch lights only a zombie on its own floor (its height, g[4]), and a burning zombie only one at its own
   height (SAME_FLOOR), so one on a roof and one below never light each other */
const TOUCH_Z = 2.2; // (in a zombie's hit room, 26 by 22 world px: was 1.6, now a little farther, so it catches easier)
function flameTick(s, zs, now, T) {
  const gf = s.hang.l4gf;
  if (gf && gf.length) {
    const left = gf.filter((g) => g[2] > now),
      r = FLAME.PATCH_R * FLAME.DUCK;
    if (left.length !== gf.length) s.hang.l4gf = left.length ? left : null;
    for (const [x, y, , by, h] of left)
      for (const z of zs)
        if (
          z.st !== 3 &&
          z.st !== 9 && // (a Flyer on a duck: only melee reaches it)
          Math.hypot(z.x - x, (z.y - y) * 1.3) < r &&
          (!dp() || Math.abs(zOf(z, "zombie") - (h || 0)) < SAME_FLOOR)
        )
          catchFire(s, z, by, now, T);
  }
  const fz = (s.hang.l4fire || {}).z;
  if (fz) {
    const hot = zs.filter(
      (z) =>
        z.st !== 3 &&
        z.st !== 9 && // (a Flyer on a duck: only melee reaches it)
        fz[z.i] &&
        fz[z.i][3] &&
        now >= fz[z.i][3] &&
        fz[z.i][0] > now,
    );
    for (const a of hot)
      for (const b of zs)
        if (
          b !== a &&
          b.st !== 3 &&
          b.st !== 9 &&
          !(fz[b.i] && fz[b.i][0] > now) &&
          Math.hypot((a.x - b.x) / 26, (a.y - b.y) / 22) < TOUCH_Z &&
          (!dp() || Math.abs(zOf(a, "zombie") - zOf(b, "zombie")) < SAME_FLOOR)
        )
          catchFire(s, b, fz[a.i][2], now, T);
  }
  const fl = s.hang.l4fl;
  if (fl && Object.values(fl).some((f) => now - f[1] > 1000)) {
    const keep = {};
    for (const [id, f] of Object.entries(fl))
      if (now - f[1] <= 1000) keep[id] = f;
    s.hang.l4fl = Object.keys(keep).length ? keep : null;
  }
}
export function fireTick(s, zs, now, T, p4) {
  flameTick(s, zs, now, T);
  const F = s.hang.l4fire;
  if (!F) return;
  const fz = { ...(F.z || {}) },
    fp = { ...(F.p || {}) };
  for (const k of Object.keys(fz)) {
    const z = zs.find((q) => q.i === +k),
      f = fz[k];
    if (!z || z.st === 3 || z.st === 9 || now >= f[0] || wetZ(z)) {
      delete fz[k];
      continue;
    } // (gone, out, or in the water: put out)
    if (now >= f[1]) {
      if (strike(s, z, 1, false, f[2], "", now)) die(z, T);
      else fz[k] = [f[0], f[1] + BURN.EVERY, ...f.slice(2)];
    }
  }
  for (const id of Object.keys(fp))
    if (now >= fp[id] + BURN.AGAIN || !standing(s, id)) delete fp[id];
    else if (fp[id] > now && wetDuck(s.pos[id])) fp[id] = now; // (in the water: put out, as its own fire going out)
  const ids = players(s).filter((id) => standing(s, id)),
    hot = [
      ...zs
        .filter((z) => z.st === 2 && fz[z.i])
        .map((z) => ["", z.x, z.y, zFloor(z)]),
      ...ids
        .filter((id) => fp[id] > now)
        .map((id) => [id, ...toPx(s.pos[id]), duckFloor(s.pos[id])]),
    ];
  for (const id of ids) {
    if (fp[id] || dodging(s, s.pos[id], now) || wetDuck(s.pos[id])) continue; // (burning, just put out, mid-jump, or in the water)
    const [x, y] = toPx(s.pos[id]),
      f = duckFloor(s.pos[id]);
    if (
      !hot.some(
        ([o, hx, hy, hf]) => o !== id && hf === f && room(hx, hy, x, y) < CLAW,
      )
    )
      continue; // (only one on its own floor: zFloor)
    fp[id] = now + BURN.P;
    if (hurtDuck(s, p4, id, now)) {
      delete fp[id];
      if (isWild(s, id)) pwAdd(s, id, ["f0"], now, true); // (Justin out there, burnt to death: left burnt)
    }
  }
  const out =
    Object.keys(fz).length || Object.keys(fp).length ? { z: fz, p: fp } : null;
  if (JSON.stringify(out) !== JSON.stringify(F)) s.hang.l4fire = out;
}
/* duck id shoved px world px along (ux, uy), as a swing shoves it (a Flyer's tug: zombies.js flyerStep); more: a throw's
   flight (ms, h, l: boardfire.js shove; the Giant's: zombies.js giantHit) */
export const tugDuck = (s, id, ux, uy, px, now, more) =>
  shovePx(s, id, ux, uy, px, now, inCabin(...toPx(s.pos[id])) ? 1 : 0, more);
/* a zombie's claw: 0.6 to 1, in tenths */
export const clawDmg = () => 0.6 + Math.floor(Math.random() * 5) / 10;
/* a duck down to hp HP: the loss takes the painkillers' HP first, as in L4D2 (every hit and a grenade's own blast) */
export function hpTo(p, hp) {
  if (!p.pk) return { ...p, hp };
  const n = hundredths(p.pk.n - Math.min(p.pk.n, p.hp - hp));
  return { ...p, hp, pk: n > 0 ? { ...p.pk, n } : null };
}
/* a duck takes 1 (a claw, fire); true when that put it down. A claw leaves a wound on it now and then, as hits do in
   every other mode, and it goes away by itself 6 to 12 seconds after the duck is up (wounds.js) */
export function hurtDuck(s, p4, id, now, w = "", dmg = 1) {
  const p = p4[id];
  if (!p || p.dn || p.gh || godOn(s, id)) return false; // (God mode: it never dies)
  const safe = invuln(s) || invulnOf(s, id, now); // (Invulnerability, or just up from Safe Keeping: it only flashes)
  const hp = safe ? p.hp : hpHurt(p.hp, dmg); // (dmg: 1, or a Sandbox spawn's damage box; in hundredths, and up while above 0: hpmath.js)
  if (w && !safe) pwHit(s, id, w, now, hp <= 0);
  if (hp > 0) {
    p4[id] = { ...hpTo(p, hp), at: now };
    return false;
  }
  if (isWild(s, id)) {
    /* Justin out there dies outright: no bleeding out, nobody can get him up, his body stays (the owner's, Nov 18
       12:19Z: "he dies outright, justin does, and only in the zombie mode") */
    p4[id] = { hp: 0, at: now, dn: now + 1e13, ex: 1 };
    if (s.players[id]) s.players[id].dead = true;
    justinSays(s, id, "death"); // (his death line as he falls; nothing after it: justinChat)
    s.hang.still = { ...(s.hang.still || {}), [id]: now + 1e13 };
    return true;
  }
  /* Sandbox's Rules (G): with no down phase it just dies, the bleeding out done at once (the owner's: "is there a down
     phase where they can be revived? Disabled by default. So they just die") */
  p4[id] = {
    hp: 0,
    at: now,
    dn: isSb(s) && !sbRule(s, "down") ? now : now + L4.BLEED,
  };
  if (hasSafe(s, id)) {
    /* Safe Keeping: it gets the duck up, or keeps its stuff if it dies; up at once when nobody else is standing (or a computer), else on E */
    const alone = !players(s).some((o) => {
      const q = p4[o] || P4(s, o);
      return o !== id && !!q && !q.dn && !q.gh;
    });
    p4[id] =
      s.players[id] && !s.players[id].bot && !alone
        ? { ...p4[id], sk: 1 }
        : { ...p4[id], sk: 1, skAt: now + SAFE.GLOW };
  } // (down keeps every upgrade: they go when the duck dies, bleedOut: the owner's, Nov 19 19:27Z, "you do not lose your upgrades. You only lose your upgrades when you die")
  if (s.players[id]) s.players[id].dead = true;
  if (isWild(s, id)) justinSays(s, id, "death"); // (a death line, as he says one in Duck Cabin)
  s.hang.still = { ...(s.hang.still || {}), [id]: now + L4.BLEED + 60000 };
  const b = { ...(s.hang.l4b || {}) };
  delete b[id];
  s.hang.l4b = b;
  return true;
}
/* what a downed duck uses, by itself in this order (the owner's, Nov 28 20:30Z, cmsg_01LTpp6fzv8sfYUR5KoHADKtARu54cLsNjqq1qUFzkpu5A;
   it replaced the endless down pistol): the weapon in its secondary slot (the pistol, the revolver, the bow, the
   daggers ...) while it has rounds, else its melee weapon while it isn't broken, else its wing. Each with its own
   ammo and wear. null when it isn't down, and for Justin out there (no weapon when he's down: Nov 17 20:02Z) */
export function downArm(s, id) {
  const kit = kitOf(s, id);
  if (!kit || !isDown(s, id) || isWild(s, id) || P4(s, id).ex) return null; // (out for good: nothing)
  const sec = kit.sl[SECONDARY],
    c = sec && (kit.am || {})[sec],
    mel = kit.sl[0];
  if (c && c[0] + c[1] > 0) return sec;
  return mel && kindOf(mel) === "melee" ? mel : "wing";
}
const downArmed = (s, id) => !!downArm(s, id);
/* a downed duck up again at once: by a medkit (full HP, and the max HP it bought back) or by its own Safe Keeping (spent;
   INV ms of nothing hurting it; it lost nothing) */
function getUp(s, id, now, full, safe) {
  const p4 = { ...(s.hang.l4p || {}) },
    p = p4[id];
  if (!p) return;
  p4[id] = { hp: full ? maxHp(s, id) : L4.BACK_HP, at: now };
  s.hang.l4p = p4;
  if (s.players[id]) delete s.players[id].dead;
  const still = { ...(s.hang.still || {}) };
  delete still[id];
  s.hang.still = still;
  if (safe) {
    spendSafe(s, id);
    s.hang.l4inv = { ...(s.hang.l4inv || {}), [id]: now + SAFE.INV };
    addFx(s, { kind: "l4safe", by: id, who: [id], t: now });
  }
}
/* the melee weapons mid-swing hit every zombie in their bubble, each once */
/* a shot or swing at (x, y) by duck by, on Justin out there with no weapon: he takes 1 (the owner's: players can kill
   him); true when it landed. Whatever reaches him hits him: no dodging by numbers, he only gets out of the way by
   walking (the owner's, Nov 17 20:37Z: "WHEN HE TRIES TO DODGE, IT ISNT SOME ANIMATION THAT IS DONE BY MATH, HE SIMPLLY
   TRIES MOVING OUT THE WAY LIKE A PLAYER DOES! ... Justin isnt supposed to be hard for players to kill"). from: the
   shooter's [x, y, feet], for the one rule (nothing solid between: layout.js slabBetween) */
function wildHurt(
  s,
  by,
  x,
  y,
  now,
  w,
  rx = 26,
  ry = 22,
  from = null,
  npc = true,
  only = null,
  dr = 0,
) {
  const at = [s, by, x, y, now, w, rx, ry, from]; // (what every one in its way is hit with; dr: a drawn arrow's draw)
  if (merchantShot(...at, dr)) return true; // (the merchant in its way: merchantShot)
  if (npc && L4_HOOKS.npc && L4_HOOKS.npc(...at, null, dr)) return true; // (one of Sandbox's NPCs in its way: sbcabin.js)
  for (const id of only ? [only] : wilds(s)) {
    const p = s.pos[id],
      q = P4(s, id);
    if (by === id || !isWild(s, id) || !p || !q || q.dn || q.gh) continue;
    const [px, py] = toPx(p);
    if (Math.hypot((px - x) / rx, (py - y) / ry) >= 1) continue;
    if (from && slabBetween(...from, px, py, zOf(p))) continue;
    /* a crit (guns.js critOf, a weapon's chance as on any duck) doubles it, and blows his head off if it puts him down */
    const crit = Math.random() < critOf(w, dr);
    wildDown(s, id, by, now, w, false, crit ? ["x0"] : null, crit ? 2 : 1);
    if (crit)
      addFx(s, {
        kind: "l4crit",
        by,
        who: [],
        t: now,
        x: Math.round(px),
        y: Math.round(py),
        m: 1,
      }); // (the small CRIT over him; his head, if it put him down, is his gore's x0)
    return true;
  }
  return false;
}
/* Justin out there takes a hit of dmg from duck by with weapon w (all: every HP he has, a blast); codes: the gore he's
   left with if it puts him down (the owner's, Nov 17 18:05Z: "all gore works on him"). wildHurt, boom, wildFire */
function wildDown(s, id, by, now, w, all, codes, dmg = 1) {
  const p4 = { ...(s.hang.l4p || {}) };
  if (all && p4[id] && !invuln(s) && !invulnOf(s, id, now))
    p4[id] = { ...p4[id], hp: 1 };
  const was = p4[id] && p4[id].hp,
    down = hurtDuck(s, p4, id, now, w, dmg);
  if (!down && p4[id] && p4[id].hp < was) {
    const [hx, hy] = s.pos[by] ? toPx(s.pos[by]) : toPx(s.pos[id]);
    s.hang.l4jcry = {
      ...(s.hang.l4jcry || {}),
      [id]: { t: now, x: Math.round(hx), y: Math.round(hy) },
    }; // (he cries, and runs from there: CRY)
    if (s.players[by] && by !== id) justinSays(s, id, "angry"); // (a player hurt him: one of his aggressive lines, the owner's, Nov 19 19:27Z: "He should dialogue every time you damage him in an aggressive way, based off of his aggressive lines")
  }
  if (down) {
    if (codes) pwAdd(s, id, codes, now, true);
    if (s.players[by] && !s.players[by].bot) {
      /* a player knocked Justin down: a Justin kill for that player (unlocks.js watchKills), the same numbers rules.js
         justinKilled writes; the owner's, Nov 17 13:30Z */
      if (wildBreedOf(s, id).kill) {
        s.jkN = (s.jkN || 0) + 1;
        s.jk = [...(s.jk || []).slice(-9), { n: s.jkN, by, w }];
      }
      if (wildBreedOf(s, id).coins && Math.random() < POCKET_CHANGE.CHANCE)
        pocketChange(s, id, now); // (and a rare orb of coins where he fell)
    }
  }
  s.hang.l4p = p4;
}
/* Justin's pocket change: an orb of gold coins lies where he fell, like a drop (the first duck over it takes it, for
   itself: POCKET_CHANGE.POINTS, takeDrop), and the chat says so */
function pocketChange(s, id, now) {
  layDrop(s, "coins", ...toPx(s.pos[id]), now, now + DROP.LIFE);
  say(s, POCKET_CHANGE.SAYS);
}
/* the flamethrower's fire on Justin out there with no weapon: lit as a duck is (1 HP as it's lit, burning BURN.P ms, and
   fireTick spreads it from him), left burnt if it puts him down */
function wildFire(s, id, by, now) {
  const q = P4(s, id),
    F = s.hang.l4fire || {};
  if (by === id || !isWild(s, id) || !q || q.dn || q.gh) return;
  if ((F.p || {})[id] || wetDuck(s.pos[id])) return; // (burning, just put out, or in the water)
  s.hang.l4fire = { z: F.z || {}, p: { ...(F.p || {}), [id]: now + BURN.P } };
  wildDown(s, id, by, now, "flamer", false, ["f0"]);
}
/* a melee weapon wears down by the HP it took off (the owner's, Nov 19 22:41Z): at 0 it is gone, its slot empty, for
   good; not in Sandbox */
function wearDown(s, by, w, dealt) {
  const kit = kitOf(s, by),
    i = kit ? kit.sl.indexOf(w) : -1;
  if (i < 0 || !(dealt > 0) || !ARMS[w] || !ARMS[w].dur) return;
  if (isSb(s) && !(kit.lm && kit.lm[w] && kit.lm[w].b)) return; // (Sandbox: only with its loot's Breaks when empty)
  if (ARMS[w].kind !== "melee") return;
  const left = hundredths(durLeft(kit, w) - dealt),
    du = { ...(kit.du || {}) },
    sl = [...kit.sl];
  if (left <= 0) {
    sl[i] = "";
    delete du[w];
    s.hang.l4brk = { n: ((s.hang.l4brk || {}).n || 0) + 1, by }; // (everyone hears it break: l4ddsfx.js)
  } else du[w] = left;
  s.hang.l4a = { ...s.hang.l4a, [by]: { ...kit, sl, du } };
}
function meleeHits(s, now) {
  const ks = (s.hang.l4k || []).filter((k) => swinging(k, now));
  if (!ks.length) {
    if (s.hang.l4k && s.hang.l4k.length) s.hang.l4k = [];
    return false;
  }
  const zs = zombies(s),
    T = now - s.hang.l4.t0;
  let any = false;
  for (const k of ks) {
    const p = s.pos[k.by],
      A = ARMS[k.w] || ARMS.knife;
    if (!p || k.miss || !(standing(s, k.by) || downArmed(s, k.by))) continue; // (down: its melee or wing still hits, downArm)
    const sz = sizeOf(s, k.by), // (my Size: a bigger duck's swing reaches farther and wider, a smaller one's not as far, as they're drawn; the owner's, Nov 19 16:50Z)
      R = (A.r + 22) * sz,
      hz = zOf(p, "body", now), // (in a jump: its arc now)
      h = DUCK * sz, // (my height: a swing reaches only within it, heights.js overlapH)
      [px, py] = toPx(p),
      bx = px + k.dx * A.at * sz,
      by = py + k.dy * A.at * sz;
    const push = meleePush(s, k.by, k.w, now); // (its push: its weapon's, my weight and my strength, push.js)
    for (const z of zs) {
      if (k.hit.includes(z.i)) continue;
      const held = z.st === 9; // (a Flyer on a duck: at any height, as a friend's swing reaches that duck; the held duck strikes it on its meter, flyHit)
      if (!held && !overlapH(hz, h, zOf(z, "zombie"))) continue;
      if (held && z.fy && z.fy[0] === k.by) continue; // (my own swing, begun before it took hold: only my meter strikes it)
      if (Math.hypot(z.x - bx, z.y - by) > R) continue; // (a round bubble: as far up and down as to the sides, the owner's, Nov 18 15:18Z "Make sure melee weapons have the same range in any direction". It was squashed up and down, 1.4 times shorter)
      k.hit.push(z.i);
      if (z.st === 3) {
        knockZ(s, z, k.dx, k.dy, push);
        any = true;
        continue;
      } // (a body slides by the same push: the owner's, Nov 28 04:05Z)
      if (missed(s, k.by, k.w, z, now)) continue; // (this one isn't hit by this swing; the others in it still can be)
      const dmg = Array.isArray(A.dmg)
        ? A.dmg[0] + Math.floor(Math.random() * (A.dmg[1] - A.dmg[0] + 1))
        : A.dmg; // (the fire axe: 1 to 4; times my Size, push.js)
      const hp0 = z.hp,
        crit = critRoll(s, k.by, k.w, k), // (k.dr: its charge)
        dead = strike(s, z, dmg * sz, crit, k.by, k.w, now);
      wearDown(s, k.by, k.w, hp0 - Math.max(0, z.hp)); // (the HP it took off, not the overkill)
      if (dead) die(z, T);
      else if (held && crit) flyerOff(z, now); // (a crit throws the Flyer off at once; still alive if it didn't kill it: the owner's, Nov 28)
      if (z.st === 2 || z.st === 3) knockZ(s, z, k.dx, k.dy, push); // (pushed back, alive or dead; not up a wall)
      any = true;
    }
    /* another duck in the swing: shoved by the same push over its weight, no HP lost (nothing hurts another duck here) */
    for (const id of s.seat) {
      const q = s.pos[id];
      if (id === k.by || !q || k.hit.includes("p" + id) || !standing(s, id))
        continue;
      const [qx, qy] = toPx(q);
      if (Math.hypot(qx - bx, qy - by) > R) continue;
      if (!overlapH(hz, h, zOf(q, "body", now), DUCK * sizeOf(s, id))) continue;
      k.hit.push("p" + id);
      shovePx(s, id, k.dx, k.dy, push, now, inCabin(qx, qy) ? 1 : 0); // (world px: boardfire.js)
    }
    if (dp()) carsSwing(s, bx, by, R, k, push); // (Downpour's cars in it: carpush.js)
    if (L4_HOOKS.npc)
      L4_HOOKS.npc(s, k.by, bx, by, now, k.w, R, R, null, k.hit, k.dr || 0); // (Sandbox's NPCs in its bubble, each once a swing: sbcabin.js; dr: its charge)
    for (const j of wilds(s))
      if (
        !k.hit.includes("j" + j) &&
        wildHurt(s, k.by, bx, by, now, k.w, R, R, null, false, j, k.dr || 0) // (a full charge: a sure crit on him too)
      )
        k.hit.push("j" + j); // (each one out in Downpour, once for each swing)
  }
  s.hang.l4k = ks;
  if (any) store(s, zs, true);
  return any;
}
/* dead on a roof, it lies on it (z.k kept: zombies.js zombieZ, asked through heights.js zOf); up a wall or jumping, it drops (the owner's, Nov 21
   08:46 ET: "corpses go below the cieling of where they were, that should be fixed") */
const die = (z, T) => {
  if (z.st !== 7) delete z.k;
  Object.assign(z, { st: 3, d: T });
};
/* a zombie the Giant's swing reaches (zombies.js giantHit): dmg, nobody's points, and pushed px along (ux, uy) */
export function zombieHit(s, z, dmg, ux, uy, px, now, T) {
  if (strike(s, z, dmg, false, null, "", now, false)) die(z, T);
  knockZ(s, z, ux, uy, px);
}
/* melee knockback (the owner's, Nov 18 15:25Z: "Every melee has slight knockback EVEN to players AND especially to
   zombies EVEN WHILE THEY ARE ALIVE ... Fireaxe has more knockback and the hammer has most knockback"): push.js */
/* a zombie, alive or dead, pushed by px world px along (ux, uy) (a way), over its weight (push.js pushOn), a few px at a
   time, stopping where it can't stand (a wall, furniture, a step too high). up: the hit's lift (duck sizes, push.js
   liftOn): one on its feet thrown a px or more high flies there on the one gravity's arc, in the air as long as that
   height takes (a jump, st 8, every screen drawing it: zombieroofs.js jumpZ), and lands on its feet (zombies.js) */
function knockZ(s, z, ux, uy, px, up = 0) {
  const u = Math.hypot(ux, uy) || 1,
    far = pushOn(s, "zombie", z, px),
    n = Math.max(1, Math.ceil(far / 8)),
    h = heightAt(z.x, z.y),
    [x1, y1] = pushAlong(
      [z.x, z.y],
      n,
      (i, [x, y]) => [x + (ux * far) / u / n, y + (uy * far) / u / n],
      ([x, y]) => zOk(x, y, h),
      ([x, y]) => [Math.round(x), Math.round(y)],
    ), // (one loop for every push: push.js)
    lift = z.st === 2 ? liftOn(s, "zombie", z, up) : 0,
    L = Math.hypot(x1 - z.x, y1 - z.y);
  if (lift * DUCK < 1 || L < 1) {
    [z.x, z.y] = [x1, y1];
    return;
  }
  const v = Math.round(L / (airMs(lift) / 1000));
  z.j = [z.x, z.y, x1, y1, h, heightAt(x1, y1), 0, v, ...arcOf(L, v, 0.5)];
  z.st = 8;
  z.n = 0;
  z.kn = 1;
}
/* the shots in the air (instead of rules.js' moveShots here): walls and furniture stop them, a zombie stops a bullet
   or an arrow (a crit now and then doubles it), a grenade goes off where it lands or where a wall stops it */
const OPEN_PAD = 30;
/* by an opening: a shot goes on through its boards and the wall either side of it, out to the zombies beating on them
   (the owner's, Nov 15), never further out than they stand */
const OPEN_IN = OPEN_PAD + 40, // (inside: as far in from the wall as before)
  OPEN_OUT = 130, // (outside: past the spot a zombie tears the boards from, and the ones crowding round it)
  OPEN_SIDE = 70; // (along the wall, either side of the opening)
const inOpening = (x, y) =>
  OPENINGS.some((o) => {
    if (o.kind === "fence") return false; // (Downpour's fence: shots go through it anywhere: walled)
    const [ax, ay, a, c] = o.axis === "x" ? [x, y, o.x, o.y] : [y, x, o.y, o.x],
      out = Math.sign((o.axis === "x" ? o.out[1] : o.out[0]) - c) || 1,
      across = (ay - c) * out;
    return (
      Math.abs(ax - a) < o.half + OPEN_SIDE &&
      across > -OPEN_IN &&
      across < OPEN_OUT
    );
  });
/* Downpour: no invisible walls stop a shot, only what's there, and its fence is chain-link (the owner's, Nov 17 12:28Z:
   "invisible walls do not stop bullets ... and zombies climbing the fence can be shot from below the ground no matter
   how high up they are") */
const SEE_THRU = new Set(["fence", "fencex"]);
export const walled = (x, y, z) =>
  dp()
    ? !inOpening(x, y) &&
      solidsAt(x, y, z + 20).some(
        (b) => b.top > z + 20 && !SEE_THRU.has(b.kind),
      )
    : (!playable(x, y) && !inOpening(x, y)) ||
      (!inOpening(x, y) && solidsAt(x, y, z + 20).some((b) => b.top > z + 20));
/* a shot's weapon (ARMS), by what it is; and does a wall stop shot sh at (x, y) (world px)? Here and on every screen,
   which draws a shot ending where it stops (l4dd.js shotStop) */
export const shotArm = (sh) =>
  ARMS[sh.w]
    ? sh.w
    : sh.k === "arrow"
      ? "bow"
      : sh.k === "pellet"
        ? "shotgun"
        : "handgun";
export const shotWalled = (sh, x, y) => {
  const sx = sh.x0 * W,
    sy = sh.y0 * H;
  return walled(x, y, shotFeet(sh, x, y, sx, sy)) || shotIn(sh, x, y, sx, sy); // (an aimed one also stops in the ground, or a roof, it goes into: heights.js)
};
/* may a shot from my duck (feet at hz, at (px, py)) hit zombie z? Only with nothing solid between us: the one rule
   (layout.js slabBetween, the owner's, Nov 17 20:02Z); the walls on the way are the shot's own walk */
const canShoot = (z, px, py, hz) =>
  !dp() || !slabBetween(px, py, hz, z.x, z.y, zOf(z, "zombie"));
/* the zombies by 64-px square (a spatial grid), so a shot only looks at the few round it instead of every zombie on the
   map: the same hits, far fewer looks. A zombie's hit room (26 by 22 px) never reaches past the squares next to its own */
const HIT_CELL = 64;
const hitKey = (x, y) =>
  Math.floor(x / HIT_CELL) + 1000 * Math.floor(y / HIT_CELL);
function hitGrid(zs) {
  const g = new Map();
  zs.forEach((z, i) => {
    if (z.st === 3) return;
    const k = hitKey(z.x, z.y);
    let c = g.get(k);
    if (!c) g.set(k, (c = []));
    c.push(i);
  });
  return g;
}
/* the zombies that could be at (x, y), in the order of the list (as a look along it would meet them) */
function nearby(g, zs, x, y) {
  const i = Math.floor(x / HIT_CELL),
    j = Math.floor(y / HIT_CELL),
    out = [];
  for (let dj = -1; dj <= 1; dj++)
    for (let di = -1; di <= 1; di++) {
      const c = g.get(i + di + 1000 * (j + dj));
      if (c) out.push(...c);
    }
  return out.length > 1
    ? out.sort((a, b) => a - b).map((k) => zs[k])
    : out.map((k) => zs[k]);
}
export function l4Shots(s, now) {
  const list = s.shots || [];
  if (!list.length || !s.hang || !s.hang.l4) return false;
  const L = s.hang.l4,
    T = now - L.t0,
    zs = zombies(s),
    grid = hitGrid(zs),
    slugs = []; // (the double barrel's kills this beat: [x, y, crit])
  /* does shot sh fly on past zombie z? It missed it, now or before (sh.ms: the ones it missed, each rolled once); then
     it goes on to the next one, which rolls again */
  const past = (sh, w, z) => {
    if ((sh.ms || []).includes(z.i)) return true;
    if (!missed(s, sh.by, w, z, now)) return false;
    sh.ms = [...(sh.ms || []), z.i];
    return true;
  };
  let hitAny = false;
  const bullet = (sh, age) => {
    const x0 = sh.lx * W,
      y0 = sh.ly * H,
      u = age / 1000,
      x1 = (sh.x0 + sh.vx * u) * W,
      y1 = (sh.y0 + sh.vy * u) * H,
      len = Math.hypot(x1 - x0, y1 - y0),
      steps = Math.max(1, Math.ceil(len / 12));
    let gone =
        age > (sh.life || SHOT_LIFE) ||
        (sh.k === "dagger" && daggerZ(age / 1000) <= 0), // (a pellet goes only so far; a dagger falls to the floor)
      endX = x1,
      endY = y1;
    for (let k = 1; k <= steps && !gone; k++) {
      const x = x0 + ((x1 - x0) * k) / steps,
        y = y0 + ((y1 - y0) * k) / steps;
      if (shotWalled(sh, x, y)) {
        gone = true;
        endX = x;
        endY = y;
        break;
      } // (a wall taller than the shot: heights.js)
      if (sh.npc) continue; // (a merchant's or a criminal's: only seen, npcShot)
      const w = shotArm(sh),
        A = ARMS[w],
        big = w === "chair" ? chairReach(sh.sc) : 1, // (the chair: as far as its picture, chair.js)
        near = (z) =>
          z.st !== 3 &&
          z.st !== 9 && // (a Flyer on a duck: only melee reaches it, the owner's "Only melee can be used against it")
          Math.hypot((z.x - x) / (26 * big), (z.y - y) / (22 * big)) < 1 &&
          hOk(sh, zOf(z, "zombie"), z.x, z.y, sh.x0 * W, sh.y0 * H) &&
          !hLock(sh, zOf(z, "zombie")), // (at its height, the first one setting it: heights.js)
        fr = [sh.x0 * W, sh.y0 * H, sh.hz || 0]; // (from the shooter, for the one rule: nothing solid between)
      if (wildHurt(s, sh.by, x, y, now, w, 26, 22, fr, true, null, sh.dr)) {
        gone = true; // (Justin out in Downpour with no weapon: it hit him)
        endX = x;
        endY = y;
        break;
      }
      if (A.halve) {
        /* the slug double barrel's slug: through the zombies in its way, each once, half as much to each one after
           (sh.d: the next one's), at most ARMS.dbarrel.pierce (the owner's, Nov 23 00:32Z). A crit doubles
           that one's. One it kills blows to pieces (no bullet knocks back: the owner's, Nov 21 17:48Z) */
        let stop = false;
        for (const z of nearby(grid, zs, x, y))
          if (near(z) && !(sh.hit || []).includes(z.i) && !past(sh, w, z)) {
            const crit = critRoll(s, sh.by, w),
              dmg = sh.d === undefined ? dmgOf(A) : sh.d;
            sh.hit = [...(sh.hit || []), z.i];
            if (strike(s, z, dmg, crit, sh.by, w, now)) {
              die(z, T);
              mark(s, z, "g0"); // (chunks blown through it: l4ddart.js)
              slugs.push([Math.round(z.x), Math.round(z.y), crit ? 1 : 0]);
            }
            hitAny = true;
            sh.d = hundredths(dmg * A.halve); // (half to the next one, guns.js)
            if (sh.d < A.least || sh.hit.length >= A.pierce) {
              stop = true;
              break;
            }
          }
        if (stop) gone = true;
        continue;
      }
      const pierce = w === "chair" ? Infinity : pierceOf(s, sh.by, w); // (the chair: through every one it's over)
      if (pierce) {
        /* the sniper's: through the zombies it meets, each once, until the third (the owner's, Nov 3), or the wall. Once
           it crits, it crits every one after it, still only up to its limit (the owner's, Nov 18 12:19Z). Each one
           takes its roll less 1 for each zombie it went through before it (the owner's, Nov 18 16:43Z: "it does 1
           damage less per zombie it passes"; this replaced the first one taking its most): 4 to 5, 3 to 4, 2 to 3 */
        for (const z of big > 1 ? zs : nearby(grid, zs, x, y))
          if (near(z) && !(sh.hit || []).includes(z.i) && !past(sh, w, z)) {
            const sniper = w === "sniper",
              crit = (sniper && !!sh.crit) || critRoll(s, sh.by, w, sh),
              dmg = sniper
                ? Math.max(1, dmgOf(A) - (sh.hit || []).length)
                : dmgOf(A);
            if (sniper && crit) sh.crit = 1;
            sh.hit = [...(sh.hit || []), z.i];
            if (strike(s, z, dmg, crit, sh.by, w, now)) die(z, T);
            else if (w === "chair")
              knockZ(s, z, sh.vx * W, sh.vy * H, meleePush(s, null, "chair")); // (the chair shoves: the owner's, Nov 20 21:17Z; a thrown thing's push, push.js)
            hitAny = true;
            if (sh.hit.length >= pierce) break;
          }
        if ((sh.hit || []).length >= pierce) gone = true;
        continue;
      }
      const z = nearby(grid, zs, x, y).find((z) => near(z) && !past(sh, w, z));
      if (z) {
        if (strike(s, z, dmgOf(A), critRoll(s, sh.by, w, sh), sh.by, w, now))
          die(z, T);
        hitAny = true;
        gone = true;
      }
    }
    if (slugs.length) {
      addFx(s, {
        kind: "slug",
        by: sh.by,
        who: [],
        t: now,
        ax: sh.vx,
        ay: sh.vy,
        gore: slugs.splice(0),
      }); // (every screen: the chunks and the blood blown out of each, more from a crit's head: l4dd.js)
    }
    if (gone) return false;
    sh.lx = endX / W;
    sh.ly = endY / H;
    return true;
  };
  s.shots = flyShots(
    list.map((sh) => ({ ...sh })),
    now,
    {
      U: [W, H],
      wallAt: (x, y, z) => walled(x, y, z - 20), // (walled takes a shot's feet, its bullet 20 over them; a grenade is where it is)
      floor: (x, y, z) => blastZ(x, y, z),
      boom: (sh, at) => {
        if (sh.w === "smoke") return void smokeOut(s, at.x, at.y, now);
        if (sh.w === "molotov")
          return void molotov(
            s,
            sh,
            at.x,
            at.y,
            blastZ(at.x, at.y, at.z),
            zs,
            T,
            now,
          );
        hitAny =
          boom(
            s,
            sh,
            at.x,
            at.y,
            zs,
            T,
            now,
            BLAST_HALF,
            blastZ(at.x, at.y, at.z),
            at.z,
          ) || hitAny;
      },
      bullet,
    },
  );
  if (hitAny) store(s, zs, true);
  return true;
}
/* a blast (a grenade, the grenade launcher's) at (bx, by), its feet at bz (left out: the floor
   there at its shooter's height, sh.hz; drawn at fz, where it is when it goes off, in the air or on that floor): every zombie in it dies, and the duck that threw it, in it, loses half its HP;
   true when it got any zombie. Who is in it: blast.js, reaching only what the shots' one rule lets it: nothing solid
   between (layout.js slabBetween; the owner's, Nov 17 20:02Z, "IT IS PHYISCALLY RETARDED"), so one on a roof never gets
   anything inside or under it, and one inside never gets anything up on it */
const blastZ = (x, y, hz) => (dp() ? floorH(x, y, hz) : heightAt(x, y));
/* a smoke grenade broken at (x, y): its cloud (s.hang.l4sm: [[x, y, until, r]], world px; zombies.js inSmoke) */
function smokeOut(s, x, y, now) {
  const A = ARMS.smoke;
  s.hang.l4sm = [
    ...(s.hang.l4sm || []).filter((c) => c[2] > now),
    [
      Math.round(x),
      Math.round(y),
      now + A.lasts,
      Math.round(REACH * A.wide * DUCK),
    ],
  ];
}
/* a Molotov broken at (x, y), its floor at z: every zombie within ARMS.molotov.wide times a grenade's blast (blast.js
   reach: nothing solid between) catches fire as in the flamethrower's (catchFire), and the ground there burns as the
   flamethrower's patches do, lighting what walks in and spreading the same way (flameTick) */
function molotov(s, sh, x, y, z, zs, T, now) {
  const wide = ARMS.molotov.wide,
    near = reach({
      x,
      y,
      rx: DUCK,
      ry: DUCK,
      wide,
      ok: (qx, qy, qz) => !slabBetween(x, y, z, qx, qy, qz),
    });
  let any = false;
  for (const q of zs)
    if (q.st !== 3 && q.st !== 9 && near(q.x, q.y, zOf(q, "zombie"))) {
      catchFire(s, q, sh.by, now, T);
      any = true;
    }
  if (any) store(s, zs, true);
  const r = REACH * wide * DUCK * 0.6,
    spots = [
      [0, 0],
      ...Array.from({ length: 6 }, (_, i) => [
        r * Math.cos((i * Math.PI) / 3),
        r * Math.sin((i * Math.PI) / 3),
      ]),
    ];
  s.hang.l4gf = [
    ...(s.hang.l4gf || [])
      .filter((g) => g[2] > now)
      .slice(spots.length - FLAME.MOST),
    ...spots
      .filter(([dx, dy]) => !flood(x + dx, y + dy) && near(x + dx, y + dy, z))
      .map(([dx, dy]) => [
        Math.round(x + dx),
        Math.round(y + dy),
        now + FLAME.GROUND,
        sh.by,
        Math.round(z),
      ]),
  ];
}
function boom(s, sh, bx, by, zs, T, now, wide = 1, bz = null, fz = null) {
  const gore = [],
    z0 = bz ?? blastZ(bx, by, sh.hz || 0),
    near = reach({
      x: bx,
      y: by,
      rx: DUCK,
      ry: DUCK,
      wide: wide / BLAST_HALF, // (its rings: blast.js; a grenade's is BLAST_HALF)
      ok: (x, y, z) => !slabBetween(bx, by, z0, x, y, z),
    }),
    mine = sh.k && s.pos[sh.by];
  const any = blast(near, [
    [
      zs,
      (z) => [z.x, z.y, zOf(z, "zombie")],
      (z, n) => {
        const alive = z.st !== 3 && z.st !== 9; // (a Flyer on a duck: only melee reaches it)
        if (alive && strike(s, z, n.dmg, n.crit, sh.by, "", now, true, true)) {
          die(z, T);
          mark(s, z, "g0"); // (every chunk, cuts and big holes: l4ddart.js)
          gore.push([Math.round(z.x), Math.round(z.y)]);
        } // (its ring's damage, a crit twice: blast.js)
        if (z.st === 2 || z.st === 3) {
          const B = blastPush(s, n.o);
          knockZ(s, z, n.dx, n.dy, B.px, B.h); // (thrown away from it, and up, a body too: push.js)
        }
        return alive;
      },
    ],
    [
      s.seat,
      (id) => {
        const q = s.pos[id];
        return q && standing(s, id) && [...toPx(q), zOf(q, "body", now)];
      },
      (id, n) => {
        const B = blastPush(s, n.o),
          [qx, qy] = toPx(s.pos[id]);
        shovePx(s, id, n.dx, n.dy, B.px, now, inCabin(qx, qy) ? 1 : 0, {
          h: B.h,
          l: 0,
        }); // (every duck in it thrown, higher the nearer the middle: push.js; its HP only the thrower's, below)
      },
    ],
    [
      wilds(s),
      (j) => {
        const jq = P4(s, j);
        return jq && !jq.dn && !jq.gh && [...toPx(s.pos[j]), zOf(s.pos[j])];
      },
      (j) => wildDown(s, j, sh.by, now, "grenade", true, DEATH),
    ], // (Justin out there with no weapon: all his HP, torn apart, headless and burnt, wounds.js DEATH; no jump dodges it: the owner's, Nov 17 20:37Z)
    (near) => {
      if (dp()) carsBlast(s, near, bx, by, now); // (Downpour's cars: pushed, and up, carpush.js)
    },
    [
      () =>
        merchantsOf(s)
          .map((m, k) => ({ ...m, k }))
          .filter((m) => m.st !== "dead" && m.st !== "jump"),
      (m) => [m.x, m.y, heightAt(m.x, m.y)],
      (m, n) =>
        asMerchant(s, m.k, () => {
          const ar = armorHit(merchantArmor(m), "", n.dmg, n.crit, true); // (a helmet turns the middle ring's crit away, as a zombie's)
          if (ar.defl) deflected(s, sh.by, m, now);
          merchantHurt(
            s,
            s.players[sh.by] ? sh.by : null,
            hitOf(ar).dmg,
            now,
            "grenade",
            "blast",
          );
        }),
    ], // (the merchant: his ring's damage)
    [
      () =>
        [mine && (s.hang.l4p || {})[sh.by]].filter(
          (q) =>
            q &&
            !q.dn &&
            !q.gh &&
            !invuln(s) &&
            !invulnOf(s, sh.by, now) &&
            Math.floor(q.hp / 2) > 0,
        ),
      () => [...toPx(mine), zOf(mine)],
      (q) =>
        (s.hang.l4p = {
          ...s.hang.l4p,
          [sh.by]: {
            ...hpTo(q, hundredths(q.hp - Math.floor(q.hp / 2))),
            at: now,
          },
        }),
    ], // (the one who threw or launched it: half its HP, rounded down, and never down by it: the owner's, Nov 16)
  ]);
  addFx(s, {
    kind: "boom",
    by: sh.by,
    who: [],
    t: now,
    x: +(bx / W).toFixed(4),
    y: +(by / H).toFixed(4),
    hit: [],
    hz: Math.round(fz ?? z0), // (where it went off: in the air, or the roof it landed on, not the thrower's height)
    gore: gore.slice(0, 12), // (blood bursting out of each zombie it got: game.js)
    ...(wide !== 1 ? { wide } : {}),
    rr: (REACH * wide) / BLAST_HALF, // (its rings' reach, as the screens draw it)
  });
  return any;
}
/* ---------- the host's heartbeat ---------- */
function l4Tick(s, now) {
  const L = s.hang.l4;
  if (!L) return false;
  if (L.over) return false;
  meleeHits(s, now); // (first: the zombies below are read after it)
  const T = now - (isSb(s) && L.t0 == null ? 0 : L.t0); // (Sandbox: no round started, its zombies still claw)
  /* the ducks: HP coming back, revives, bleeding out, boards going up, reloads */
  const p4 = { ...(s.hang.l4p || {}) },
    ids = players(s);
  for (const id of ids) {
    let p = p4[id];
    if (!p) continue;
    if (p.dn) {
      if (
        p.sk &&
        !p.skAt &&
        !ids.some((o) => o !== id && p4[o] && !p4[o].dn && !p4[o].gh)
      )
        p = { ...p, skAt: now + SAFE.GLOW }; // (Safe Keeping, and nobody else standing now: up by itself)
      const rv = p.rv,
        by = rv && s.pos[rv.by];
      if (
        rv &&
        (!by ||
          !standing(s, rv.by) ||
          Math.hypot(...minus(toPx(by), toPx(s.pos[id]))) > L4.REACH * 1.8)
      )
        p = { ...p, rv: null, dn: p.dn + (now - rv.at) }; // (the bleeding-out waited while they were at it)
      else if (p.skAt && now >= p.skAt) {
        s.hang.l4p = p4;
        getUp(s, id, now, false, true);
        p = s.hang.l4p[id];
      } else if (rv && now - rv.at >= reviveMs(s, rv.by)) {
        p = { hp: L4.BACK_HP, at: now };
        if (s.players[id]) delete s.players[id].dead;
        const still = { ...(s.hang.still || {}) };
        delete still[id];
        s.hang.still = still;
      } else if (!rv && !p.skAt && now >= p.dn && isWild(s, id)) {
        p = { hp: 0, at: now, dn: now + 1e13, ex: 1 }; // (Justin in Downpour bled out: dead for good, his body stays)
        s.hang.still = { ...(s.hang.still || {}), [id]: now + 1e13 };
      } else if (!rv && !p.skAt && now >= p.dn) {
        const safe = !!p.sk || hasSafe(s, id);
        /* bled out: a ghost until the next round */
        p = { hp: 0, at: now, gh: 1 };
        /* the duck died: its upgrades go, unless it holds Safe Keeping, which then keeps them (and is spent: the
           owner's, Nov 19 19:27Z, "you can either revive yourself, or if you die, you come back with your stuff") */
        if (safe) {
          if (hasSafe(s, id)) spendSafe(s, id);
          addFx(s, { kind: "l4safe", by: id, who: [id], t: now });
        } else s.hang.l4u = { ...(s.hang.l4u || {}), [id]: {} };
        const q = s.pos[id];
        if (s.players[id]) delete s.players[id].dead;
        const still = { ...(s.hang.still || {}) };
        delete still[id];
        s.hang.still = still;
        s.hang.ghost = {
          ...(s.hang.ghost || {}),
          [id]: { x: q.x, y: q.y, z: Math.round(zOf(q)), t: now, l4: 1 },
        };
        const b = { ...(s.hang.l4b || {}) };
        delete b[id];
        s.hang.l4b = b;
      }
      p4[id] = p;
      continue;
    }
    if (p.gh && isSb(s) && now - (p.at || 0) >= SB_BACK_MS) {
      /* Sandbox's Rules: each coming back spends a life; out of them, it's dead for good and watches the others
         (spectate.js) */
      const most = sbRule(s, "lives"),
        used = ((s.sb && s.sb.died) || {})[id] || 0;
      s.sb = {
        ...s.sb,
        died: { ...((s.sb && s.sb.died) || {}), [id]: used + 1 },
      };
      if (most && used + 1 >= most) {
        p4[id] = { hp: 0, at: now, dn: now + 1e13, ex: 1 };
        if (s.players[id]) s.players[id].dead = true;
        const g = { ...(s.hang.ghost || {}) };
        delete g[id];
        s.hang.ghost = g;
        s.hang.still = { ...(s.hang.still || {}), [id]: now + 1e13 };
        continue;
      }
      s.hang.l4p = p4;
      bringBack(s, id, now, ids.indexOf(id), false);
      p4[id] = s.hang.l4p[id];
      const q = sbPlayerSpot(s, id, W, H, (x, y, z) =>
        standable(x * W, y * H, z),
      ); // (at a respawn for players, a spawn whose Players tab is on, or in a zone: sandboxrules.js)
      if (q && s.pos[id])
        s.pos[id] = { ...s.pos[id], x: q.x, y: q.y, z: q.z || 0 };
      continue;
    } // (Sandbox: no next round to wait for, so a ghost is back up a moment later, at a start spot, with its weapons)
    if (p.gh) continue;
    if (p.pk) p4[id] = painFade(s, p, now);
    if (isWild(s, id) && p.hp < maxHp(s, id)) {
      const [amt, at] = regenOf(p.at, now, WILD.regen); // (Justin's, in whole HP; a player's never comes back by itself: hpmath.js)
      if (amt) p4[id] = { ...p, hp: hpHeal(p.hp, amt, maxHp(s, id)), at };
    }
  }
  s.hang.l4p = p4;
  restClocks(s, now);
  useTick(s, now);
  if ((s.hang.l4sm || []).some((c) => c[2] <= now))
    s.hang.l4sm = s.hang.l4sm.filter((c) => c[2] > now); // (the smoke that cleared)
  const am = s.hang.l4a || {};
  for (const id of Object.keys(am))
    if (am[id].rl && now >= am[id].rl) {
      const m = { ...am[id] },
        w = m.rw;
      finishReload(m, now, infAmmo(s));
      if (ARMS[w] && ARMS[w].shell && m.am[w] && m.am[w][0] < magIn(m, w))
        startReload(s, id, m, w, now); // (a shell in: the next one, till it's full)
      s.hang.l4a = { ...s.hang.l4a, [id]: m };
    } else if (
      am[id].rl &&
      !downArmed(s, id) && // (down: what it uses isn't the one it holds)
      s.pos[id] &&
      s.pos[id].w !== am[id].rw
    )
      s.hang.l4a = { ...s.hang.l4a, [id]: { ...am[id], rl: 0, rw: "" } }; // (switched to another slot: the reload is lost, the owner's, Nov 16)
  justinChat(s, now);
  const brd = { ...(s.hang.brd || {}) },
    bl = { ...(s.hang.l4b || {}) };
  for (const [id, b] of Object.entries(bl)) {
    const o = openingById(b.o),
      p = s.pos[id];
    if (
      !o ||
      !p ||
      !standing(s, id) ||
      Math.hypot(o.in[0] - p.x * W, o.in[1] - p.y * H) > L4.REACH * 1.8 ||
      brd[o.id] >= L4.BOARDS
    ) {
      delete bl[id];
      continue;
    }
    if (now - b.at >= L4.BOARD_MS) {
      brd[o.id] = Math.min(L4.BOARDS, (brd[o.id] || 0) + 1);
      bl[id] = { ...b, at: now };
      const bp = s.hang.l4.bp || {},
        k = `${id} ${o.id}`;
      if ((bp[k] || 0) < PTS.BOARDS) {
        addPts(s, id, PTS.BOARD);
        s.hang.l4 = {
          ...s.hang.l4,
          bp: { ...bp, [k]: (bp[k] || 0) + PTS.BOARD },
        };
      } // (5 a board, 50 a round at most for each opening: one cap for them all left the east wall paying nothing after the others)
    }
  }
  s.hang.brd = brd;
  s.hang.l4b = bl;
  /* nobody standing: the game is over (a duck Safe Keeping is getting up counts as standing) */
  const mine = ids.filter((id) => !isWild(s, id)), // (Justin out there doesn't keep the game going, nor end it)
    up = mine.filter((id) => standing(s, id) || !!(P4(s, id) || {}).skAt);
  if (!up.length && mine.length && !isSb(s)) {
    s.hang.l4 = { ...s.hang.l4, over: { at: now, r: L.r } };
    s.hang.l4b = {};
    return true;
  }
  /* Sandbox: everyone out of lives (G's Rules, Lives and "When everyone is out of lives"): the game over card, or after it
     the lobby or a new start (rules.js), or nothing, as it always was */
  if (isSb(s) && mine.length && sbRule(s, "out") !== "keep") {
    const most = sbRule(s, "lives"),
      died = (s.sb && s.sb.died) || {};
    if (most && mine.every((id) => (died[id] || 0) >= most)) {
      s.hang.l4 = {
        ...s.hang.l4,
        over: { at: now, r: L.r, sb: sbRule(s, "out") },
      };
      s.hang.l4b = {};
      return true;
    }
  }
  merchantTick(s, now); // (the merchant walks in or out, and greets)
  crateTick(s, now);
  troopTick(s, now, ids); // (the rests between rounds too)
  const zs = zombies(s); // (read after the merchants shot: their hits stay)
  /* between rounds: no zombies; the drops still lie there to be taken */
  if (s.hang.l4.wait && !isSb(s)) {
    if (waitTick(s, now)) return true;
    const Lw = { ...s.hang.l4 };
    nukeTick(s, zs, now, ids); // (a Nuke taken in a rest goes off too, on the rest's walkers; walkersTick keeps them)
    walkersTick(s, Lw, zs, now, T, up);
    dropTick(s, Lw, zs, now, T);
    s.hang.l4 = Lw;
    powerTick(s, zs, now, ids, PH);
    return true;
  }
  /* more zombies come */
  const R = roundOf(L.r),
    live = zs.filter((z) => z.st !== 3).length,
    extra = Math.max(0, ids.length - 1),
    L2 = { ...s.hang.l4 };
  if (L2.wk && (T >= SPAWN.JOIN || !dp())) {
    for (let i = zs.length; i--; )
      if (zs[i].wk && zs[i].st === 3) zs.splice(i, 1); // (the rest's dead go: their time of death was on the rest's clock)
    let joined = 0;
    for (const z of zs) if (z.wk) (walkerJoins(z, T), joined++);
    if (joined) addFx(s, { kind: "l4horde", who: [], t: now }); // (the horde sound: l4ddsfx.js)
    L2.wk = null;
  } // (the rest's walkers still up come with the round, at the bell's third strike: SPAWN)
  if (T >= 0 && !isSb(s) && L2.made + L2.owe + (L2.os || 0) < L2.n) {
    const sec = Math.floor(T / 1000);
    if (sec > L2.sec) {
      L2.sec = sec;
      if (Math.random() >= SKIP) {
        const fast = dp() ? 4 : T >= LATER ? 2 : 1; // (after a round's first 10 s: twice as fast again. Downpour: twice that, from the start, the map's so big: the owner's, Nov 16 23:23Z)
        const half = dp()
          ? T < SPAWN.OPEN
            ? SPAWN.FEW
            : 1
          : T < ZOMBIE_GRACE
            ? 0.5
            : 1; // (a round's first 8 s: half as many; Downpour's first SPAWN.OPEN ms: only a few, SPAWN)
        L2.acc += 2 * fast * half * Math.pow(1.5, extra); // (twice as fast: the owner's, Nov 16 21:21Z)
        const k = Math.min(
          Math.floor(L2.acc),
          (10 + 6 * extra) * fast * half,
          L2.n - L2.made - L2.owe - (L2.os || 0),
        );
        L2.acc -= Math.floor(L2.acc);
        for (let q = 0; q < k; q++)
          if (!dp() || T < SPAWN.OPEN || Math.random() < SPAWN.SOLO)
            L2.os = (L2.os || 0) + 1;
          else L2.owe++; // (os: one at a time; owe: the next horde's: comeIn)
      }
    }
  }
  if (L2.owe > 0 || L2.os > 0)
    comeIn(s, L2, zs, T, Math.max(0, R[1] - live), ids, R[1]);
  if (T >= 0 && !isSb(s)) specialTick(s, L2, zs, T); // (the Flyer and the Giant: zombies.js)
  /* the zombies walk, tear boards down, climb in, swipe: at every duck standing, Justin out there too (the owner's,
     Nov 17 20:02Z: "zombies will attack justin now, because they literally arent"; he only doesn't keep the game going) */
  setZWall(sbZombieWall(s, W, H, true)); // (Sandbox: its walls)
  moveZombies(
    s,
    zs,
    now,
    T,
    [
      ...up.filter((id) => !godOn(s, id)), // (God mode: the zombies ignore it)
      ...ids.filter((id) => isWild(s, id) && standing(s, id)),
    ],
    up,
  ); // (up: every duck's screen, God mode's too, for the off-screen speed)
  setZWall(null);
  nukeTick(s, zs, now, ids);
  boltTick(s, zs, now, ids);
  dropTick(s, L2, zs, now, T);
  powerTick(s, zs, now, ids, PH);
  const ad = s.hang.l4ad;
  if (ad && Object.values(ad).some((u) => u <= now))
    s.hang.l4ad = Object.fromEntries(
      Object.entries(ad).filter(([, u]) => u > now),
    ); // (the adrenaline shots that wore off)
  /* the dead go */
  const left = zs.filter(
      (z) => !(z.st === 3 && T - z.d > (nuked(s, z) ? NUKE.DEAD : L4.DEAD_MS)),
    ),
    bodies = left.filter((z) => z.st === 3 && nuked(s, z)); // (the Nuke's: they don't hold up the next round)
  if (s.hang.l4nk && s.hang.l4nk.ids && !bodies.length) s.hang.l4nk = null; // (the last of them gone)
  /* every zombie of the round came and died: the next round, and the ghosts come back */
  if (L2.made >= L2.n && left.length === bodies.length && T >= 0 && !isSb(s)) {
    s.hang.l4 = { ...L2, wait: { r: L2.r + 1, v: {} } }; // (the next round waits for End turn)
    store(s, bodies, false);
    ids.forEach((id, k) => {
      if (isGhost4(s, id)) bringBack(s, id, now, k, false);
    });
    restCome(s, now); // (the rest before the next round: after the ghosts are back, at their health)
    return true;
  }
  s.hang.l4 = L2;
  store(s, left, false);
  return true; // (the zombies move every heartbeat)
}
export const Z_ROOM = ZOMBIE_ROOM;
export { standing as l4Up };

/* what the screens ask: a duck's HP, its bleeding out, the round */
export const l4Hp = (s, id) => (P4(s, id) || { hp: -1 }).hp;
/* how far a downed duck is into its bleeding-out (k, 0 to 1), and whether someone is reviving it (wait: it's stopped) */
export const l4Dying = (s, id, now) => {
  const p = P4(s, id);
  if (!p || !p.dn) return { k: -1, wait: false };
  const left = p.dn - (p.rv ? p.rv.at : now);
  return { k: Math.min(1, Math.max(0, 1 - left / L4.BLEED)), wait: !!p.rv };
};
export const l4Down = (s, id) =>
  isDown(s, id) && !P4(s, id).ex ? P4(s, id).dn : 0; // (Justin dead for good: no down meter, the owner's, Nov 17 13:30Z)

/* ---------- Sandbox's loot orbs on these maps (sbloot.js) ----------
   a weapon taken from an orb goes into duck id's slots as one bought or spun does (give), full; inf: unlimited ammo (as
   much as never runs out in a sitting); and an orb's damage on the duck that takes it (as a claw does) */
/* the ammo weapon w comes with, set by loot or G (M: sbloot.js modsOf's form; inf: Unlimited ammo, or null for its own):
   [in the magazine, spare], or null for none kept */
function ammoFor(w, M, inf) {
  const full = fullAmmo(w),
    unl =
      inf != null
        ? inf || (w === "laser" && M.ammoP >= 100) // (the laser's 100% is unlimited: the owner's, Nov 19 22:55Z)
        : !full; // (an item without a count)
  if (unl) return full ? (ARMS[w].mag ? [full[0], 9999] : [9999, 0]) : null; // (one with no magazine, the Laser Rifle and the bow, shoots from its first count: never reloaded)
  /* Ammo: a number, or a share where 100% is Dead Ducks Arcade's own; How many you get for an item (a medkit, a zebra
     cake, a chair: its uses) */
  const own = full ? full[0] + full[1] : 100,
    n =
      M.n && (!full || !ARMS[w].mag)
        ? M.n
        : M.ammo != null
          ? M.ammo
          : M.ammoP != null
            ? Math.max(1, Math.round((own * M.ammoP) / 100))
            : own,
    mag = ARMS[w].mag;
  return mag ? [Math.min(mag, n), Math.max(0, n - mag)] : [n, 0];
}
export function l4Loot(s, id, w, inf, mods = null) {
  if (!ARMS[w]) return false;
  if (w === "grenade") {
    const k = kitOf(s, id);
    if (!k) return false;
    s.hang.l4a = {
      ...s.hang.l4a,
      [id]: {
        ...k,
        gt: "grenade", // (grenades, even after a Molotov or a smoke sat there)
        g: mods && mods.n ? Math.min(99, mods.n) : ARMS.grenade.most,
      },
    }; // (grenades: How many you get, or a full belt)
    return true;
  }
  if (!give(s, id, w)) return false;
  const kit = kitOf(s, id),
    am = { ...kit.am },
    M = mods || {};
  if (inf === undefined) inf = M.inf;
  const a = ammoFor(w, M, inf);
  if (a) am[w] = a;
  else delete am[w];
  const lm = {};
  if (M.dmg != null) lm.d = M.dmg;
  if (M.dmgP != null) lm.dp = M.dmgP;
  if (M.cool) lm.c = M.cool;
  if (M.rl === false) lm.r = 0;
  if (M.brk) lm.b = 1;
  const lms = { ...(kit.lm || {}) };
  if (Object.keys(lm).length) lms[w] = lm;
  else delete lms[w];
  s.hang.l4a = { ...s.hang.l4a, [id]: { ...kit, am, lm: lms } };
  return true;
}
/* Sandbox's loot (sbloot.js, plan Loot 2 "Ammo and magazines"): duck id gets one more magazine of gun w (a quarter of
   its full amount for a gun without one), never past its full amount; false when it doesn't carry w */
export function l4Ammo(s, id, w) {
  const kit = kitOf(s, id),
    full = ARMS[w] && fullAmmo(w);
  if (!kit || !full || !(kit.sl || []).includes(w)) return false;
  const [m, r] = (kit.am || {})[w] || [0, 0],
    add = ARMS[w].mag || Math.max(1, Math.ceil((full[0] + full[1]) / 4)),
    am =
      full[1] > 0
        ? [m, Math.min(full[1], r + add)]
        : [Math.min(full[0], m + add), r];
  s.hang.l4a = { ...s.hang.l4a, [id]: { ...kit, am: { ...kit.am, [w]: am } } };
  return true;
}
export function l4Hurt(s, id, dmg, now, w = "claw") {
  const p4 = { ...(s.hang.l4p || {}) };
  hurtDuck(s, p4, id, now, w, dmg);
  s.hang.l4p = p4;
}
/* the zombie maps' HP (hpmath.js): a zone's or a group's heal gives a duck up amt HP back, up to its most; HP back
   glows green on its bar (a duck's bar shows while it stands: down or a ghost, none) */
hpBreed("maps", {
  of: (s, id, now, seated) =>
    seated && inWorld(s) ? [Math.max(0, l4Hp(s, id) || 0), maxHp(s, id)] : null,
  heal(s, id, amt) {
    const p = (s.hang.l4p || {})[id],
      max = maxHp(s, id);
    if (!p || p.dn || p.gh || p.hp >= max) return;
    s.hang.l4p = { ...s.hang.l4p, [id]: { ...p, hp: hpHeal(p.hp, amt, max) } };
  },
  most: maxHp,
  store: (s) => s.hang && s.hang.l4p,
  glow: true,
});
/* Sandbox's zones: each zombie standing where on({ x, y: shares of the map, z: the ground's height there, sp }) says
   loses amt HP ("damage", whole HP, at least 1), gets it back ("heal", up to its most) or dies ("kill") */
export function l4Zone(s, on, fx, amt, now) {
  if (!s.hang || !s.hang.zp) return false;
  const zs = zombies(s);
  let any = false;
  for (const z of zs) {
    if (
      z.st === 3 ||
      !on({ x: z.x / W, y: z.y / H, z: heightAt(z.x, z.y), sp: z.sp })
    )
      continue;
    const hp =
      fx === "heal"
        ? Math.min(z.l[0], z.hp + Math.max(1, Math.round(amt)))
        : fx === "kill"
          ? 0
          : Math.max(0, z.hp - Math.max(1, Math.round(amt)));
    if (hp === z.hp) continue;
    z.hp = hp;
    if (hp <= 0) die(z, now);
    any = true;
  }
  if (any) store(s, zs, true);
  return any;
}
