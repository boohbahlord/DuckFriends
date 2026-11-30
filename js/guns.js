/* ---------- every weapon's numbers: one sheet for every mode ----------
   Dead Ducks Arcade's are the base (ARMS: each weapon's kind, damage, speed, ammo and the rest; its name as players see
   it; its kind). A mode that does a weapon its own way gives only the numbers that differ (Type Object: GUN_BREEDS);
   the rules ask through their own functions (rules.js coolFor; every gun's ammo: ammo.js). Drawings:
   gunart.js */
import { HANDGUN, ZOMBIE_ROOM } from "./gamedefaults.js";
import { ARM_SPEED, ARM_COOL, ARM_SWING, ARM_RELOAD } from "./armspeed.js";
import { FLAME } from "./flamer.js";
import { chargedFull } from "./bowdraw.js";
/* the weapons here, each of one kind (its slot): melee, ranged, special or the grenades. Melee swings twice as fast as
   anywhere else and hurts only mid-swing, in a bubble just past it (at: how far, r: how big); the pistol: 72 bullets in
   all, 8 a magazine; the bow: arrows that never run out (the owner's, Nov 18), one every 0.4 s; the dagger is thrown and falls to the floor; the shotgun a
   cone of pellets, 48 shots and no magazine; the medkit puts my HP back to full, once. A crit (critOf, headOf) doubles the
   damage, and blows the head off only when it kills; grenades kill every zombie in their blast. Nothing hurts another duck. The ones I haven't given numbers for
   are guesses (Adam's plan, question 2) */
/* what anything thrown or used up waits before it can be used again (the grenades, the medkit, the zebra cake, the
   adrenaline shot, the chair): 0.75 s (the owner's, Nov 16) */
const ITEM_COOL = 750;
/* a melee weapon breaks (the owner's, Nov 19 22:41Z): its bar is 100% of the damage it can deal, HP actually taken off
   (not overkill), 450 for each, the cast iron pan only 50 ("cast irons is only 50 damage"). At 0% it is gone for good
   and its slot is empty; it is never refilled. One number for each weapon: ARMS'
   dur */
const MELEE_DUR = 75; // (half again: the owner's, Nov 28 21:10Z, "Melee should have half as much durability", cmsg_01LTpp6fzv8sfYUR5KoHADKtL1GGtx6Ev8VzE1gjTzD4vk)
// (a third of 450: the owner's, Nov 23 00:32Z, "make it only a third as much durability on a melee weapon ... just make every melee just have less durability"; the hotbar's percent was right, it went down slowly)
/* ammo by class (the owner's, Nov 28 20:15Z, cmsg_01LTpp6fzv8sfYUR5KoHADKt6rk2uY45xSdnaNNAneVqfm: "the amount of magazines they have
   would match up to their counterparts ... Maybe rounded down ... the LMG should match the AK-47's amount of ammo ...
   round up with the LMG"; 21:10Z, cmsg_01LTpp6fzv8sfYUR5KoHADKtL1GGtx6Ev8VzE1gjTzD4vk: "increase all pistol ammo by like 100% ... the ammo system still applies
   to every gun"): each gun carries as many whole magazines as come closest to its class's total, rounded down (the LMG
   up). The pistols' total is the M1911's 140 doubled; the SMGs' the MP5's, the rifles' the AK-47's. The sniper, the
   shotguns and the specials are their own */
const AMMO_TO = { pistol: 280, smg: 340, rifle: 330 };
const matched = (mag, to, up = false) =>
  (up ? Math.ceil : Math.floor)(to / mag) * mag;
/* a hit's damage from a weapon's `dmg` range: one of its numbers a `step` apart (1 unless the weapon says: a gun's 0.05,
   the dagger's 0.5), every one as likely as the next. A gun with rolls (the Barrett's) first rolls which range it hits
   in, each as often as its weight. Kept to hundredths, so 0.05 steps never come out as 2.2499999 */
const rollDmg = (A) => {
  const [lo, hi] = A.rolls ? pickRoll(A.rolls) : A.dmg,
    st = A.step || 1;
  return (
    Math.round(
      (lo + st * Math.floor(Math.random() * (Math.round((hi - lo) / st) + 1))) *
        100,
    ) / 100
  );
};
/* a hit's damage by weapon, in every mode (the owner's, Nov 22 20:51Z: the guns' caliber mechanics are universal, "Fix
   the code!"): its range rolled (rollDmg), its one number, or 1 when it has none */
export const armDmg = (A) =>
  A && Array.isArray(A.dmg) ? rollDmg(A) : (A && +A.dmg) || 1;
const pickRoll = (rolls) => {
  let r = Math.random() * rolls.reduce((n, [w]) => n + w, 0);
  for (const [w, range] of rolls) if ((r -= w) < 0) return range;
  return rolls[rolls.length - 1][1];
};
/* ---------- calibers (the owner's, Nov 21 17:25Z, 17:48Z and 18:05Z) ----------
   "a guns damage is based off of its caliber", plus its barrel: guns of one caliber hit the same and differ in their fire
   rate and magazine. Each gun in ARMS names its caliber (cal) and barrel; its damage (dmg, in steps of DMG_STEP) is
   made from these two below, so no other place holds a copy. A shotgun's barrel goes on each pellet. The .50 BMG rolls
   1 to 5 first: on a 1 it does 1 to 20, on a 2 3.5 to 10, on 3 to 5 3.5 to 7 (its rolls, each with its weight) */
const CALIBERS = {
  ".45 ACP": [0.75, 2.25],
  ".357 Magnum": [0.95, 2.45],
  ".44 Magnum": [1.45, 2.95], // (the Smith & Wesson Model 29's, once it's drawn: the owner's, Nov 21 18:16Z)
  ".50 AE": [1.75, 3.25], // (the Desert Eagle's, once it's drawn)
  "9mm": [0.5, 1.75],
  ".380 ACP": [0.3, 1.3], // (the Walther PPK's, once it's drawn: weaker than 9mm, the owner's, Nov 28 19:44Z; its top raised to 1.3 so it stays usable, 19:48Z, cmsg_01LTpp6fzv8sfYUR5KoHADKtFaeiHCvGRBkEdmHrZ3mNwk)
  "5.56mm": [1, 2.5],
  "7.62x39mm": [1.1, 2.6], // (Adam's pick, 18:05Z: 0.1 over 5.56mm, 0.15 under 7.62x51mm)
  "7.62x51mm": [1.25, 2.75],
  /* the owner's Nov 29 calibers (03:07Z, cmsg_01LTpp6fzv8sfYUR5KoHADKt6brB96PYHzbK3Ku9jHLeNT), placed by muzzle energy
     among the others (.32 ACP about 200 J, under the .380's 270; .30-06 about 3,800 J, just over .308's 3,500; .577
     Nitro Express about 7,000 J, two fifths of the way from .308 to the .50 BMG's 18,000 on a log scale). The P90's
     (5.7x28mm, about 450 J) and the MP7's (4.6x30mm, about 400 J) and the .32 on the line through .380 ACP (270 J) and
     9mm (500 J): a little under 9mm, their damage from their fire rate (the owner's, Nov 29 03:24Z) */
  "5.7x28mm": [0.45, 1.65],
  "4.6x30mm": [0.4, 1.55],
  ".32 ACP": [0.25, 1.15],
  ".30-06": [1.3, 2.8],
  ".577 Nitro": [2.2, 4.5],
  ".50 BMG": [3.5, 7],
  "12 ga buckshot": [0.5, 2],
  "12 ga slug": [3, 7],
  arrow: [0.25, 1.5],
};
const CAL_ROLLS = {
  ".50 BMG": [
    [1, [1, 20]],
    [1, [3.5, 10]],
    [3, [3.5, 7]],
  ],
};
const BARRELS = { short: 0, medium: 0.15, long: 0.25, none: 0 };
const DMG_STEP = 0.05;
/* a reload with a full magazine (the owner's, Nov 21 18:16Z: "if you have full ammo in a mag and you reload it again,
   you get that extra one bullet on top of it ... the reload ... only half as long ... only 3/4 as long for the LMG";
   "real revolvers and double barrel can't hold an extra round, so they should be left out. Anything that doesn't work
   like that should be left out"): one more round, in the chamber, in CHAMBER.MS of its reload (the LMG's CHAMBER.LMG).
   The Tommy gun fires from an open bolt, so it holds no round in its chamber either. loadTo(w, n, cap): what a reload
   of gun w with n rounds in a magazine of cap fills it to and how much of its time it takes, [rounds, share], or null
   when it can't reload */
const CHAMBER = {
  MS: 0.5,
  LMG: 0.75,
  NONE: ["revolver", "m29", "dbarrel", "sawedoff", "tommy", "garand", "drifle"], // (the Garand's en bloc clip, the double rifle's two barrels)
};
export const loadTo = (w, n, cap) =>
  n < cap
    ? [cap, 1]
    : n === cap && ARMS[w] && ARMS[w].mag && !CHAMBER.NONE.includes(w)
      ? [cap + 1, w === "lmg" ? CHAMBER.LMG : CHAMBER.MS]
      : null;
/* ---------- recoil: one score a gun (K14 + K18) ----------
   The owner's, Nov 21 18:24Z: "we got to think about its kinetic force, how big it is ... we need to make it to where
   everything adds to a smaller output"; 18:27Z: "convergent different pools from different math and different stats
   onto its final end ... each one of its sources are going to be a fraction or ratio more or less in effect"; 18:59Z:
   "maybe a gun's dead weight is what is used in reference for recoil". The score, 0 to 1 (the table the owner OKed,
   Nov 22 13:02Z: /mnt/project-files/solomon/k14-recoil-scores.md), is 70% the round's push (PUSH, kg m/s) squared
   against the gun's dead weight, on a log scale from LO to HI; 20% its fire rate out of RATE_TOP shots a second; 10%
   its barrel (short kicks most). heat.js turns it into the widest cone; a weapon with no caliber here (the blade, the
   bow, the grenades, the flamethrower, the laser) has none */
const PUSH = {
  "9mm": 2.9,
  ".380 ACP": 1.9, // (a 6 g bullet at about 290 m/s, plus its gas: the Walther PPK's)
  ".45 ACP": 3.9,
  ".357 Magnum": 4.4,
  ".44 Magnum": 7,
  ".50 AE": 8.7,
  "5.56mm": 3.7,
  "7.62x39mm": 5.7,
  "7.62x51mm": 8,
  "5.7x28mm": 2, // (a 2 g bullet at about 715 m/s, plus its gas)
  "4.6x30mm": 2.4, // (2.6 g at about 725 m/s)
  ".32 ACP": 1.6, // (4.6 g at about 300 m/s)
  ".30-06": 9, // (9.7 g at about 880 m/s)
  ".577 Nitro": 32, // (49 g at about 600 m/s)
  "12 ga buckshot": 13.6,
  "12 ga slug": 13.4,
  ".50 BMG": 37.8,
  "40mm": 13, // (about a 12 gauge, the way an M79's kick is told)
};
const RECOIL = {
  KICK: 0.7,
  RATE: 0.2,
  BARREL: 0.1,
  LO: 80,
  HI: 10000,
  RATE_TOP: 15,
  BARRELS: { short: 1, medium: 0.5, long: 0 },
};
const unit = (x) => Math.max(0, Math.min(1, x));
export const recoilOf = (w) => {
  const A = ARMS[w] || {},
    { cal, barrel } = A.recoil || A,
    p = PUSH[cal],
    dw = DEAD_WEIGHT[A.dw];
  if (!p || !dw) return 0;
  const kick = unit(
      Math.log((p * p) / dw / RECOIL.LO) / Math.log(RECOIL.HI / RECOIL.LO),
    ),
    score =
      RECOIL.KICK * kick +
      RECOIL.RATE * Math.min(1, fireRate(w) / RECOIL.RATE_TOP) +
      RECOIL.BARREL * (RECOIL.BARRELS[barrel] || 0);
  return Math.round(score * 100) / 100;
};
/* the score as a word on the item sheets: none, small under .3, medium to .45, heavy to .65, a lot above */
export const recoilWord = (r) =>
  !(r > 0)
    ? "none"
    : r < 0.3
      ? "small"
      : r < 0.45
        ? "medium"
        : r <= 0.65
          ? "heavy"
          : "a lot";
/* what a gun is loaded with and how long its barrel is, for the item sheets ("" when it has none) */
export const caliberOf = (w) => {
  const c = (ARMS[w] || {}).cal;
  return c && c in PUSH ? c : "";
};
export const barrelOf = (w) => {
  const b = (ARMS[w] || {}).barrel;
  return b && b !== "none" ? b : "";
};
/* a pistol's row: its wait between shots, caliber, barrel, magazine and reload (ms), and its bullet's speed */
const pistol = (cool, cal, barrel, mag, reload, speed = ARM_SPEED.handgun) => ({
  kind: "ranged",
  cool,
  cal,
  barrel,
  speed,
  mag,
  all: matched(mag, AMMO_TO.pistol),
  reload,
});
export const ARMS = {
  knife: {
    kind: "melee",
    dur: MELEE_DUR,
    cool: ARM_COOL.knife,
    dmg: 1,
    at: 58,
    r: 34,
  }, // (four a second, as in every mode)
  hammer: {
    kind: "melee",
    dur: MELEE_DUR,
    cool: ARM_COOL.hammer,
    dmg: [4, 6], // (3 to 5, then 1 more because it is so slow: the owner's, Nov 18 15:28Z and Nov 20 21:17Z)
    at: 66,
    r: 50,
  },
  /* the owner's new melees (Nov 16): the fire axe 1 to 4, as wide as the hammer and 25% faster; the short sword 50%
     faster than the knife, not as far out; the cast iron pan as far out as the sword and as slow as the axe, missing
     half its swings, and half its hits a headshot (crit) */
  axe: {
    kind: "melee",
    dur: MELEE_DUR,
    cool: ARM_COOL.axe,
    dmg: [1, 4],
    at: 66,
    r: 50,
  },
  sword: {
    kind: "melee",
    dur: MELEE_DUR,
    cool: ARM_COOL.sword,
    dmg: [1, 2], // (1 to 2: the owner's, Nov 18 15:25Z)
    at: 54,
    r: 40,
  },
  pan: {
    kind: "melee",
    dur: 8.5, // (a third of its 50, Nov 23; half of that, Nov 28 21:10Z)
    cool: ARM_COOL.pan,
    dmg: 5, // (5: the owner's, Nov 18 15:28Z, "The pan has 5 damage"; 2 to 6 at 15:25Z)
    crit: 0.5,
    miss: 0.5,
    at: 54,
    r: 40,
  },
  /* a duck's wing, swiped when nothing is in hand, in every mode (the owner's, Nov 28 20:20Z and 20:30Z,
     cmsg_01LTpp6fzv8sfYUR5KoHADKt3s1B5F7vNSJ7kjhid5tLdd, cmsg_01LTpp6fzv8sfYUR5KoHADKtARu54cLsNjqq1qUFzkpu5A): 0.5 a
     hit, one every 0.75 s, it never breaks, and it reaches as far as a zombie's claw (its bubble, at + r + a zombie's 22,
     ends there: l4ddrules.js meleeHits; the board's, boardfire.js REACH). It pushes as a swing does (SWUNG below) */
  wing: {
    kind: "melee",
    cool: ARM_COOL.wing,
    dmg: 0.5,
    at: (ZOMBIE_ROOM.RX * ZOMBIE_ROOM.CLAW) / 2,
    r: (ZOMBIE_ROOM.RX * ZOMBIE_ROOM.CLAW) / 2 - 22,
  },
  handgun: {
    kind: "ranged",
    cool: ARM_COOL.handgun,
    cal: ".45 ACP",
    barrel: "short",
    speed: ARM_SPEED.handgun,
    mag: HANDGUN.mag, // (the one M1911, 7 rounds: gamedefaults.js)
    all: matched(HANDGUN.mag, AMMO_TO.pistol),
    reload: ARM_RELOAD,
  },
  /* the owner's six new pistols (Nov 28; their numbers: /mnt/project-files/adam/briefs/2026-11-28-pistols.md, the
     owner's answers to Adam). The M1911 is the benchmark at 200 ms; none fires faster than 170, so none feels like an
     SMG. The Desert Eagle and the Model 29 have medium barrels and fly as the revolver's slug does */
  glock: pistol(170, "9mm", "short", 17, ARM_RELOAD),
  beretta: pistol(190, "9mm", "short", 15, ARM_RELOAD),
  shield: pistol(210, "9mm", "short", 7, ARM_RELOAD),
  ppk: pistol(190, ".380 ACP", "short", 7, ARM_RELOAD),
  deagle: pistol(400, ".50 AE", "medium", 7, 1400, 1150),
  m29: pistol(380, ".44 Magnum", "medium", 6, 1700, 1150),
  /* the Skorpion (the owner's, Nov 29 03:07Z): a machine pistol in the pistol bag, .32 ACP, very fast, full auto */
  skorpion: {
    kind: "ranged",
    auto: true,
    cool: 70,
    cal: ".32 ACP",
    barrel: "short",
    speed: ARM_SPEED.handgun,
    mag: 20,
    all: matched(20, AMMO_TO.pistol),
    reload: ARM_RELOAD,
    k: "smg",
  },
  bow: {
    kind: "ranged",
    cool: ARM_COOL.bow,
    cal: "arrow",
    barrel: "none",
    speed: ARM_SPEED.bow,
    all: 300,
  }, // (300 arrows: nothing in a gun slot is endless, the director plan, Nov 28)
  dagger: {
    kind: "ranged",
    cool: ARM_COOL.dagger,
    dmg: [0.5, 5], // (0.5 to 5, in halves: 0.5, 1, 1.5 ... 5; the owner's, Nov 21: "daggers ammo is 300 AND they do 0.5-5 damage")
    step: 0.5,
    speed: ARM_SPEED.dagger,
    all: 300,
  },
  shotgun: {
    kind: "ranged",
    cool: ARM_COOL.shotgun,
    cal: "12 ga buckshot",
    barrel: "long",
    speed: ARM_SPEED.shotgun,
    all: 72, // (48, and 50% more: the owner's, Nov 16)
    mag: 8, // (a tube of 8, as the real SPAS-12's, loaded a shell at a time: the owner's, Nov 28 04:05Z)
    shell: 500,
    pellets: 5,
    spread: 0.3,
    life: 420,
  },
  /* the SPAS-12 (the owner's, Nov 29 01:49Z and 02:13Z): the pump's 12 gauge, barrel and kick, but semi-auto, so it
     fires about three times as fast; only that fire rate makes it harder to hold (recoilOf, heat.js), nothing else */
  spas: {
    kind: "ranged",
    cool: 300,
    cal: "12 ga buckshot",
    barrel: "long",
    speed: ARM_SPEED.shotgun,
    all: 72,
    mag: 8,
    shell: 500,
    pellets: 5,
    spread: 0.3,
    life: 420,
  },
  /* the Saiga-12 (the owner's, Nov 29 03:24Z and 03:32Z): semi-auto 12 gauge buckshot from a 10-round box, and a slow
     box reload */
  saiga: {
    kind: "ranged",
    cool: 280,
    cal: "12 ga buckshot",
    barrel: "long",
    speed: ARM_SPEED.shotgun,
    all: 80,
    mag: 10,
    reload: 3400,
    pellets: 5,
    spread: 0.3,
    life: 420,
  },
  /* an item's use takes its `takes` ms, on me or a teammate alike (the owner's, Nov 29 03:24Z): the medkit's 4 s, on me
     standing still (still: a step and it's put away), the bandage's 3 s walking; l4ddrules.js useTick */
  medkit: {
    kind: "special",
    cool: ITEM_COOL,
    all: 1,
    takes: 4000,
    still: true,
  },
  /* painkillers (the owner's, Nov 29 02:50Z: "the painkiller is 100% health filled, and it slowly fades away ... a
     certain amount of time per health"): full HP at once, what it gave fading again one HP every `fade` ms, the clock
     stopped in a rest (l4ddrules.js painFade) */
  painkiller: { kind: "special", cool: ITEM_COOL, all: 1, fade: 15000 },
  /* the Molotov (the owner's, Nov 29 02:50Z): thrown as a grenade is, it breaks where it lands and sets fire to the
     zombies in an area `wide` times a grenade's, as the flamethrower does (l4ddrules.js molotov); flies as a grenade
     until it has its own drawing (k) */
  molotov: {
    kind: "grenade", // (a throwable: the grenades' slot, kit.gt, l4ddrules.js throwOf)
    cool: ITEM_COOL,
    all: 1,
    far: 300, // (thrown as far as a grenade)
    breaks: 1, // (it goes off where it lands: no fuse)
    wide: 1.2,
    k: "grenade",
  },
  /* the smoke grenade (the owner's, Nov 29 03:07Z): thrown as the Molotov is, it breaks where it lands into a cloud
     `wide` times a grenade's blast for `lasts` ms; a zombie in it swipes at nobody, and no zombie (specials too) sees or
     finds a duck in it; ducks still see each other through it (zombies.js inSmoke). wide and lasts are my guesses */
  smoke: {
    kind: "grenade",
    cool: ITEM_COOL,
    all: 1,
    far: 300,
    breaks: 1,
    wide: 1.5,
    lasts: 15000,
    k: "grenade",
  },
  bandage: {
    kind: "special",
    cool: ITEM_COOL,
    all: 1,
    most: 4,
    heal: 0.5,
    least: 1,
    takes: 3000,
  }, // (half the HP I've lost back, but at least 1 and never more than I lost: the owner's, Nov 28 03:28Z and 04:05Z; one a buy, up to 4 held: the owner's, Nov 29 01:49Z)
  grenade: {
    kind: "grenade",
    cool: ITEM_COOL,
    far: 300, // (its blast: blast.js rings)
    start: 1, // (one at the start: the owner's, Nov 28 21:10Z, "players should get to start with 1 grenade")
    most: 4,
  }, // (r: 50% wider than its first 140, owner 2026-11-04)
  /* the owner's new ones (Stage 3). The sniper's bullet goes through every zombie to the wall, 2 or 3 to each, a bolt
     action between shots; the SMG, the AK-47 and the LMG fire as long as the button is down; the revolver has five in its
     cylinder; the grenade launcher's grenades fly straight and go off on the first zombie, a wall or their range, and
     kill every zombie in their blast. Where the owner gave no number (the speeds, the reloads, the sniper's headshot)
     they are guesses: k is how the bullet looks */
  sniper: {
    kind: "ranged",
    cool: 750,
    cal: ".50 BMG",
    barrel: "long",
    speed: 1900,
    mag: 5,
    all: 24 + 5 * 5, // (5 more magazines: the owner's, Nov 16)
    reload: 2200,
    pierce: 3, // (zombies a bullet goes through)
    k: "sniper",
  },
  smg: {
    kind: "ranged",
    auto: true,
    cool: 80,
    cal: "9mm",
    barrel: "medium",
    speed: 1100,
    mag: 25, // (the owner's, Nov 19 19:27Z: "MP5 should have 25 bullets")
    all: AMMO_TO.smg, // (the SMGs' total: 13 magazines, 160 and 5 more, the owner's, Nov 16; then 25% more, rounded up, Nov 18 16:43Z)
    reload: 1400,
    k: "smg",
  },
  /* the Tommy gun and the UMP-45 (the owner's, Nov 17; from the weapon spin and Mad God Justin's pickups, not the Butler):
     the Tommy a round every 120 ms from a 50-round drum; the UMP-45 seven rounds a second, 2 damage a bullet, 25 rounds
     (the owner's, Nov 18 16:43Z), a 1.4 s reload. Both miss 2.5% (slow: they hit as the single-shot guns do) */
  tommy: {
    kind: "ranged",
    auto: true,
    slow: true,
    cool: 120,
    cal: ".45 ACP",
    barrel: "medium",
    speed: 1100,
    mag: 50,
    all: matched(50, AMMO_TO.smg), // (the SMG's reload: "the same stats as the SMG but slower fire rate", the owner's, Nov 17 11:07Z; its ammo matched to the SMGs' since Nov 28)
    reload: 1400,
    k: "tommy",
  },
  ump: {
    kind: "ranged",
    auto: true,
    slow: true,
    cool: 143, // (7 a second: the owner's, Nov 18 16:43Z)
    cal: ".45 ACP",
    barrel: "medium",
    speed: 1100,
    mag: 25, // (the owner's, Nov 18 16:43Z)
    all: matched(25, AMMO_TO.smg),
    reload: 1400, // ("same reload", the owner's, Nov 17 11:21Z: the SMG's and the Tommy gun's)
    k: "ump",
  },
  /* the P90 and the MP7 (the owner's, Nov 29 03:07Z): under 9mm a bullet, faster fire, a little more ammo than the
     SMGs, and no bullet goes through a zombie */
  p90: {
    kind: "ranged",
    auto: true,
    cool: 67,
    cal: "5.7x28mm",
    barrel: "medium",
    speed: 1150,
    mag: 50,
    all: matched(50, Math.round(AMMO_TO.smg * 1.15)),
    reload: 1700,
    k: "smg",
  },
  mp7: {
    kind: "ranged",
    auto: true,
    cool: 63,
    cal: "4.6x30mm",
    barrel: "short",
    speed: 1150,
    mag: 40,
    all: matched(40, Math.round(AMMO_TO.smg * 1.15)),
    reload: 1500,
    k: "smg",
  },
  /* the M4 Carbine (the owner's, Nov 29 03:24Z): 5.56mm, full auto, a short barrel */
  m4: {
    kind: "ranged",
    auto: true,
    cool: 80,
    cal: "5.56mm",
    barrel: "short",
    speed: 1200,
    mag: 30,
    all: AMMO_TO.rifle,
    reload: 1900,
    k: "ak",
  },
  ak: {
    kind: "ranged",
    auto: true,
    cool: 110,
    cal: "7.62x39mm",
    barrel: "long",
    speed: 1200,
    mag: 30,
    all: AMMO_TO.rifle, // (the rifles' total: 180 and 5 more magazines, the owner's, Nov 16)
    reload: 1900,
    k: "ak",
  },
  /* the M14 (the owner's, Nov 29 02:50Z: "a semi-auto rifle with a strong caliber. So it has slower fire rate, but more
     damage"): 7.62x51mm (.308), a 20-round magazine */
  m14: {
    kind: "ranged",
    cool: 300,
    cal: "7.62x51mm",
    barrel: "long",
    speed: 1300,
    mag: 20,
    all: matched(20, AMMO_TO.rifle),
    reload: 2200,
  },
  /* the owner's Nov 29 rifles (03:07Z): the M1 Garand, .30-06, 8 in an en bloc clip that reloads only when it's empty
     (clip); the FAL, .308, 20 rounds, full auto, slower than the AK-47 and harder hitting (the BAR was here, gone by the owner's, Nov 29 10:55Z); the double rifle, .577, two shots, each through a line of zombies as the Barrett's is,
     in the heavy bag. Their fire rates and reloads are my guesses */
  garand: {
    kind: "ranged",
    cool: 250,
    cal: ".30-06",
    barrel: "long",
    speed: 1300,
    mag: 8,
    all: matched(8, AMMO_TO.rifle),
    reload: 2000,
    clip: true,
  },
  fal: {
    kind: "ranged",
    auto: true,
    cool: 125,
    cal: "7.62x51mm",
    barrel: "long",
    speed: 1300,
    mag: 20,
    all: matched(20, AMMO_TO.rifle),
    reload: 2200,
    k: "ak",
  },
  drifle: {
    kind: "ranged",
    cool: 300,
    cal: ".577 Nitro",
    barrel: "long",
    speed: 1500,
    mag: 2,
    all: 40,
    shell: 1200, // (ms a cartridge: two in 2.4 s)
    pierce: 3, // (zombies a bullet goes through, as the Barrett's)
    k: "sniper",
  },
  revolver: {
    kind: "ranged",
    cool: 280, // (faster than it was, 333: the owner's, Nov 29 00:03Z, "i dont think it is realistic or fun how slow the revolver is")
    cal: ".357 Magnum",
    barrel: "short",
    speed: 1150,
    mag: 6, // (the owner's, Nov 21 18:16Z)
    all: matched(6, AMMO_TO.pistol),
    reload: 1700,
    k: "revolver",
  },
  glauncher: {
    kind: "ranged",
    cool: 1200,
    all: 16,
    speed: 900,
    far: 760,
    recoil: { cal: "40mm", barrel: "long" }, // (its shell has no damage by caliber: only its recoil reads these)
  }, // (16: the owner's, Nov 21 17:25Z)
  lmg: {
    kind: "ranged",
    auto: true,
    cool: 100,
    cal: "5.56mm",
    barrel: "long",
    speed: 1150,
    mag: 100, // (the owner's, Nov 17: 100 bullets and twice the reload time)
    all: matched(100, AMMO_TO.rifle, true), // (the rifles' total, rounded up to whole belts: the owner's, Nov 28 20:15Z)
    reload: 5600,
    k: "lmg",
  },
  /* the owner's three new guns (Nov 16 16:25Z). The double barrel: every shot one slug, through the zombies in its way
     (below); one it kills blows to chunks. Two shells, then a reload of a second for each shell it loads (shell); 150
     shells in all. Its crit counts its reload (critReload: the only one, the owner's, Nov 21 18:05Z). The flamethrower: its tank (flamer.js), everything in its cone catches
     fire. The burst rifle (an AUG): three rounds a press (burst, gap ms apart), 21 a clip, the AK-47's damage. Where the
     owner gave no number (the crits, the speeds, the burst rifle's ammo and reload) they are guesses */
  /* the slug double barrel: its caliber's roll to the first one it hits, then through it and on (halve, least,
     through below). The buckshot one is gone (the owner's, Nov 21 17:25Z) */
  dbarrel: {
    kind: "ranged",
    cool: 280,
    cal: "12 ga slug",
    barrel: "long",
    /* through each zombie its slug does half of what it did to the one before, and it stops once that would be under
       least, or after pierce, in every mode (the owner's, Nov 23 00:32Z: "every time it passes through an enemy, it only does half as
       much damage"; "stop passing through enemies, let's say after 3") */
    halve: 0.5,
    least: 0.5,
    pierce: 3,
    speed: 1500,
    mag: 2,
    all: 150, // (the owner's, Nov 18 13:46Z: "there should be 150 rounds in the double barrel shotgun")
    shell: 1000, // (ms a shell: one shell loads in 1 s, two in 2 s)
    critReload: true,
    k: "slug",
  },
  /* the sawed-off (the owner's, Nov 29 03:32Z): the double barrel's slugs, cut short, in the secondary slot and the
     pistol bag; its total is my guess */
  sawedoff: {
    kind: "ranged",
    cool: 280,
    cal: "12 ga slug",
    barrel: "short",
    halve: 0.5,
    least: 0.5,
    pierce: 3,
    speed: 1500,
    mag: 2,
    all: 60,
    shell: 1000,
    critReload: true,
    k: "slug",
  },
  flamer: {
    kind: "ranged",
    auto: true,
    cool: FLAME.COOL,
    all: FLAME.TANK,
  },
  burst: {
    kind: "ranged",
    cool: 420, // (from one burst to the next)
    cal: "5.56mm",
    barrel: "long",
    speed: 1250,
    mag: 21,
    all: matched(21, AMMO_TO.rifle),
    reload: 2000,
    burst: 3,
    gap: 70, // ms between a burst's rounds
    k: "burst",
  },
  /* the Laser Rifle (the owner's, Nov 17 11:07Z): a red beam once a second, at once, through every zombie on its line
     to the first wall, 1 damage to each, never a crit or a miss; no ammo to run out of. It heats up a fifth for each
     beam (heat: 5 in a row is its limit) and cools a fifth a second once it stops; a beam past its limit overheats it:
     it hisses, burns its duck's look (no damage) and can't fire for 8 s while it cools back to nothing (over) */
  laser: {
    kind: "ranged",
    auto: true,
    cool: 1000,
    dmg: 1,
    far: 3000,
    heat: 5,
    over: 8000,
    all: 200, // (200 shots: nothing in a gun slot is endless, the director plan, Nov 28; 300 was a lot, the owner's, Nov 28 23:02Z)
  },
  /* the new specials: the zebra cake (thrown; every zombie goes for it and bites it until it's gone), the
     adrenaline shot (my duck walks at the game's usual speed for
     20 s) */
  zebra: { kind: "special", cool: ITEM_COOL, all: 1, speed: 650, far: 520 },
  /* the adrenaline shot: the game's usual walk for `ms`, and `temp` of the HP I've lost as a painkiller's HP that fades
     the same way (the owner's, Nov 29 03:24Z) */
  adrenaline: {
    kind: "special",
    cool: ITEM_COOL,
    all: 1,
    ms: 30000,
    temp: 0.25,
  },
  /* night vision (the owner's, Nov 29 03:24Z): on and off at each use, never used up (no ammo); while on my screen is
     green and my face items are off (l4ddrules.js nvOn) */
  nightvision: { kind: "special", cool: ITEM_COOL, nv: true },
  /* Justin's office chair (the owner's, Nov 3): thrown the way I aim, 3 to 5 HP to the zombie it hits and it shoves it
     back (knock: on the board 2.4 duck lengths, as it always has); no ammo unless a Sandbox sets one */
  safekeep: { kind: "special", cool: 300, all: 1 }, // (Safe Keeping: never used by hand, SAFE below)
  chair: {
    kind: "special",
    cool: ITEM_COOL,
    dmg: [3, 5],
    speed: 600,
    knock: 27,
  }, // (no ammo, thrown as often as you like; 3 to 5 whole: the owner's, Nov 20 21:17Z)
};
/* each gun's damage: its caliber's range plus its barrel, in steps of DMG_STEP (CALIBERS) */
const cents = (n) => Math.round(n * 100) / 100;
for (const A of Object.values(ARMS))
  if (A.cal) {
    const b = BARRELS[A.barrel] || 0;
    A.dmg = CALIBERS[A.cal].map((n) => cents(n + b));
    A.step = DMG_STEP;
    if (CAL_ROLLS[A.cal])
      A.rolls = CAL_ROLLS[A.cal].map(([w, r]) => [
        w,
        r.map((n) => cents(n + b)),
      ]);
  }
/* every pistol, the small calibers then the magnums (the secondary slot holds them, kitslots.js) */
export const PISTOLS = [
  "handgun",
  "glock",
  "beretta",
  "shield",
  "ppk",
  "revolver",
  "deagle",
  "m29",
  "skorpion",
  "sawedoff",
];
/* the six new pistols (the owner's, Nov 28) */
export const NEW_PISTOLS = [
  "glock",
  "beretta",
  "shield",
  "ppk",
  "deagle",
  "m29",
];
/* the new pistols look and sound like the M1911 or the revolver until each has its own: their muzzle flash, kick,
   wounds and sounds (modelOf: the one whose look a weapon borrows; withLooks(T): table T, keyed by weapon, given a row
   for each that has none, its model's) */
const LOOKS = {
  glock: "handgun",
  beretta: "handgun",
  shield: "handgun",
  ppk: "handgun",
  deagle: "revolver",
  m29: "revolver",
  m14: "ak", // (the M14 sounds and flashes as the AK-47 until it has its own)
  sawedoff: "dbarrel",
  saiga: "shotgun",
  m4: "ak",
  skorpion: "smg", // (the Nov 29 guns: each sounds, flashes and bleeds as its nearest until it has its own)
  p90: "smg",
  mp7: "smg",
  garand: "ak",
  fal: "ak",
  drifle: "dbarrel",
  painkiller: "medkit",
  molotov: "grenade",
  smoke: "grenade",
  spas: "shotgun", // (the SPAS-12 sounds and bleeds as the pump until it has its own; no pump between its shots)
};
export const modelOf = (w) => LOOKS[w] || w;
export const withLooks = (T) => {
  for (const [w, m] of Object.entries(LOOKS))
    if (!(w in T) && m in T) T[w] = T[m];
  return T;
};
/* dead weight (the owner's, Nov 21 16:53Z: "We can give guns different weight stats ... dead weight ... when it adds to
   your weight, it does not add to your knockback"): each weapon's group (ARMS dw) and what it weighs, in duck weights
   (the groups: 18:59Z, /mnt/project-files/adam/calibers.md). push.js weightOf adds it to its carrier's; recoilOf reads
   it too. The newer guns go by their real weight against the ones already in a group (the owner's, Nov 29 20:04Z,
   cmsg_01LTpp6fzv8sfYUR5KoHADKt1ijvJ2fSriuUcay7Ho1QVC); the Tommy gun, heavier than the M14, is a rifle's */
export const DEAD_WEIGHT = {
  light: 0.02,
  medium: 0.05,
  rifle: 0.1,
  heavy: 0.15,
  superheavy: 0.25,
};
const DW_GROUPS = {
  light: [...PISTOLS, "knife", "dagger", "sword", "bow"],
  medium: ["smg", "tommy", "ump", "axe", "p90", "mp7"],
  rifle: [
    ...["ak", "burst", "m14", "shotgun", "spas", "dbarrel", "glauncher"],
    ...["m4", "garand", "fal", "saiga", "drifle", "laser"],
    "pan", // (cast iron, about 3 kg, as a real one: the owner's, Nov 30 04:05Z, cmsg_01LTpp6fzv8sfYUR5KoHADKtCSwySvQjXTREMb3nayXvrD)
  ],
  heavy: ["lmg", "sniper", "hammer", "flamer"],
}; // (superheavy has no weapon since the chain gun went: the owner's, Nov 22 19:26Z, "REMOVE CHAIN GUN")
for (const [g, ws] of Object.entries(DW_GROUPS))
  for (const w of ws) ARMS[w].dw = g;
/* ---------- a swing, by leverage (the owner's, Nov 29 23:19Z, cmsg_01LTpp6fzv8sfYUR5KoHADKtPGBjLz1TzTsYSRnhJqndXH;
   real physics, Nov 30 04:03Z and 04:05Z, cmsg_01LTpp6fzv8sfYUR5KoHADKt5sc3sSyv3zniNT6xvkZEmC,
   cmsg_01LTpp6fzv8sfYUR5KoHADKtCSwySvQjXTREMb3nayXvrD: "The physics is the law") ----------
   A duck's arm turns its weapon about its shoulder with its strength's torque. The weapon's turning inertia is m r² (m
   its dead weight, r how far out it hits, at), so through the same arc from rest it turns at √(S / m r²) (spinOf: the
   hammer's at strength 1 is 1), never faster than an arm can turn (TOP_SPIN: the short sword's 83 ms, the fastest swing
   I set). How long a swing hurts is the hammer's 250 ms over its turn rate (swingTime). Its hit point moves at its turn
   rate times r, and its knock-back is that point's momentum, m times that speed, against the sledgehammer's (the unit,
   HAMMER_KNOCK: how far its hit pushes a body of weight 1, world px), times what it hits with (HIT): a solid shaft all
   of it (the hammer, the pan), the wing's jointed bones half, a blade's cut a quarter (it goes in more than it pushes),
   a point's stab almost none (it goes right through). A swing's turn rate is its own, worked out as it starts
   (boardfire.js strike, l4ddrules.js), so a swing steered by hand can bring its own one day */
const HAMMER_KNOCK = 40;
const HIT = { solid: 1, jointed: 0.5, cut: 0.25, pierce: 0.05 };
const SWUNG = {
  hammer: "solid",
  pan: "solid",
  wing: "jointed",
  axe: "cut",
  sword: "cut",
  knife: "pierce",
};
const heft = (w) => DEAD_WEIGHT[ARMS[w].dw || "light"],
  inertia = (w) => heft(w) * ARMS[w].at ** 2,
  TOP_SPIN = ARM_SWING.hammer / ARM_SWING.top;
export const spinOf = (w, S = 1) =>
  SWUNG[w]
    ? Math.min(TOP_SPIN, Math.sqrt((S * inertia("hammer")) / inertia(w)))
    : 1;
export const swingTime = (w, spin = spinOf(w)) => ARM_SWING.hammer / spin;
export const swingKnock = (w, spin = spinOf(w)) =>
  SWUNG[w]
    ? (HAMMER_KNOCK * HIT[SWUNG[w]] * heft(w) * ARMS[w].at * spin) /
      heft("hammer") /
      ARMS.hammer.at
    : (ARMS[w] || ARMS.knife).knock || 0;
for (const w of Object.keys(SWUNG)) ARMS[w].swing = swingTime(w);
/* ---------- crits (the owner's, Nov 21 17:25Z and 18:05Z) ----------
   "base crit chance is 25% with a fire rate of 1 per second", less for faster ones: 25% divided by the shots (a melee
   weapon's swings) a second, with no top. Only the double barrel counts its reload (critReload: 2 shells, then 2 s,
   about 0.78 a second). The cast iron pan keeps its own (crit: half its hits). A crit doubles the damage; it blows the
   head off only when it kills (the rules: l4ddrules.js strike, rules.js wounded, wounds.js WOUND_BREEDS). The
   grenades, the grenade launcher, the flamethrower and the Laser Rifle never crit. A bow drawn or a swing charged full
   (dr: how many ms, bowdraw.js chargedFull) is a sure crit, the one rule for every hit. Upgrades: l4ddrules.js headOf */
const CRIT_AT_ONE = 0.25;
const NO_CRIT = ["grenade", "glauncher", "flamer", "laser"];
/* a gun's shots a second at its top rate (a burst's rounds each count; heat.js reads it too) */
const fireRate = (w) => {
  const A = ARMS[w];
  return A && A.cool ? ((A.burst || 1) * 1000) / A.cool : 0;
};
const perSecond = (A) =>
  A.critReload
    ? (A.mag * 1000) / (A.mag * A.cool + A.mag * A.shell)
    : ((A.burst || 1) * 1000) / A.cool;
/* a gun's damage a second, on average: a hit's damage (its range's middle, the .50 BMG's rolls by their weights) times
   its pellets and its hits a second (the director: director.js firepower); 0 for anything not a gun */
const midOf = ([lo, hi]) => (lo + hi) / 2;
const avgDmg = (A) =>
  A.rolls
    ? A.rolls.reduce((t, [k, r]) => t + k * midOf(r), 0) /
      A.rolls.reduce((t, [k]) => t + k, 0)
    : Array.isArray(A.dmg)
      ? midOf(A.dmg)
      : +A.dmg || 1;
export const dpsOf = (w) => {
  const A = ARMS[w];
  return A && A.kind === "ranged" && A.cool
    ? avgDmg(A) * (A.pellets || 1) * perSecond(A)
    : 0;
};
export const critOf = (w, dr = 0) => {
  if (chargedFull(w, dr)) return 1; // (a bow drawn or a swing charged full: a sure crit, bowdraw.js)
  const A = ARMS[w];
  if (!A || NO_CRIT.includes(w) || (A.kind !== "melee" && A.kind !== "ranged"))
    return 0;
  return A.crit ?? CRIT_AT_ONE / perSecond(A);
};
/* the weapon a board shot's kind belongs to (rules.js shots: an arrow is the bow's, a pellet the shotgun's) */
const SHOT_ARM = {
  arrow: "bow",
  pellet: "shotgun",
  slug: "dbarrel",
  lgren: "glauncher",
};
export const armOfShot = (k) => SHOT_ARM[k] || k;
/* the melee weapon a duck starts with in Dead Ducks Arcade and Survival starts at a quarter of its wear (the owner's, Nov
   21 18:05Z: "it's of its health because it has limited amount of uses before it breaks") */
export const START_WEAR = 0.25;

/* a weapon's kind (its slot): melee, ranged, special or grenade; "" for none */
export const kindOf = (w) => (ARMS[w] && ARMS[w].kind) || "";
/* their names, as players see them */
export const GUN_NAMES = {
  knife: "Knife",
  hammer: "Hammer",
  axe: "Fire axe",
  sword: "Short sword",
  pan: "Cast iron pan",
  wing: "Wing",
  handgun: HANDGUN.name,
  bow: "Bow",
  dagger: "Dagger",
  shotgun: "Pump action shotgun", // (the owner's, Nov 21 17:25Z)
  spas: "SPAS-12",
  medkit: "Medkit",
  painkiller: "Painkillers",
  molotov: "Molotov",
  smoke: "Smoke grenade",
  nightvision: "Night vision",
  bandage: "Bandage",
  safekeep: "Safe Keeping",
  grenade: "Grenade",
  sniper: "Barrett .50 Cal", // (the owner's, Nov 18 12:19Z: named after its look)
  smg: "MP5",
  tommy: "Tommy gun",
  ump: "UMP-45",
  ak: "AK-47",
  m14: "M14",
  skorpion: "Skorpion",
  sawedoff: "Sawed-off",
  saiga: "Saiga-12",
  m4: "M4 Carbine",
  p90: "P90",
  mp7: "MP7",
  garand: "M1 Garand",
  fal: "FAL",
  drifle: "Double rifle",
  revolver: "Colt Python", // (the owner's, Nov 28 21:32Z: a 4 in barrel, the "short" it has)
  glock: "Glock 17",
  beretta: "Beretta 92",
  shield: "Shield", // (the owner's, Nov 29 02:32Z: "We do not have to call the shield Smith & Wesson")
  ppk: "PPK",
  deagle: "Desert Eagle",
  m29: "S&W Model 29",
  glauncher: "Grenade launcher",
  lmg: "M249 SAW",
  dbarrel: "Slug double barrel",
  flamer: "Flamethrower",
  burst: "Steyr AUG",
  laser: "Laser Rifle",
  zebra: "Zebra cake",
  adrenaline: "Adrenaline shot",
  chair: "Chair",
};
/* ---------- the modes' lists ----------
   Dead Ducks Arcade's are the base; the board's specials and Mad God Justin's pickups are their own lists */
/* every weapon there is (the Items page lists them all: l4ddcatalog.js) */
export const WEAPONS = [
  "knife",
  "axe",
  "sword",
  "hammer",
  "pan",
  "dagger",
  "bow",
  ...PISTOLS,
  "shotgun",
  "spas",
  "saiga",
  "dbarrel",
  "smg",
  "tommy",
  "ump",
  "p90",
  "mp7",
  "m4",
  "ak",
  "burst",
  "m14",
  "garand",
  "fal",
  "sniper",
  "glauncher",
  "lmg",
  "drifle",
  "flamer",
  "laser",
];
const ITEMS = [
  "medkit",
  "painkiller",
  "bandage",
  "zebra",
  "adrenaline",
  "molotov",
  "smoke",
  "nightvision",
  "safekeep",
]; // (no chair in Dead Ducks Arcade: the owner's, Nov 28 04:05Z; no Jetpack any more: the owner's, Nov 18 12:19Z, "long jump is removed from zombies bag and slots", "normal jaime is removed from all zombie modes", "remove jet pack from the whole game")
export const POOL = [...WEAPONS, ...ITEMS];
/* the guns that fire while the button is down, in every mode: ARMS' auto (the Laser Rifle only as a Mad God Justin
   pickup) */
export const AUTO = Object.keys(ARMS).filter((w) => ARMS[w].auto);
/* every gun from Quacky Zombies is a special too (the owner's, Nov 4 07:43Z), working as it does there: the sniper's
   bullet, the SMG's, the AK-47's, the revolver's and the LMG's fly as theirs do (every bullet goes through every duck it
   passes, as the handgun's does), the SMG, the AK-47 and the LMG fire as long as the button is down, and the grenade launcher's grenade
   flies straight and goes off on the first duck or at its range, as a grenade does */
export const BOARD_GUNS = [
  "sniper",
  "smg",
  "tommy",
  "ump",
  "ak",
  ...PISTOLS.slice(1), // (every pistol but the M1911, which is the board's own special)
  "lmg",
  "glauncher",
  "dbarrel",
  "flamer",
  "burst",
];
export const BOARD_WEAPONS = [
  "handgun",
  "dagger",
  "knife",
  "hammer",
  "axe",
  "sword",
  "pan",
  "wing",
  "shotgun",
  "grenade",
  "bow",
  ...BOARD_GUNS,
  "laser", // (not a duck's own special: Sandbox's loot and the hotbar it gives)
]; // aimed (with the mouse), and kept out with Shift and their key
/* thrown the way the mouse aims, but never kept out: the Chair special (the silly commands' switch covers it, as the
   weapons) and the Zebra cake */
export const THROWS = ["chair", "zebra"];
/* the modes' own numbers, where a weapon works its own way there */
export const GUN_BREEDS = {
  /* the board's specials (the normal games): how long one waits before its key works again (ms; the key shows a bar
     draining meanwhile). Their ammo is Dead Ducks Arcade's (ammo.js) */
  board: {
    cool: {
      handgun: ARM_COOL.handgun,
      dagger: ARM_COOL.dagger,
      knife: ARM_COOL.knife, // (four stabs a second, in every mode: the owner's, Nov 3)
      hammer: ARM_COOL.hammer,
      axe: ARM_COOL.axe,
      sword: ARM_COOL.sword,
      pan: ARM_COOL.pan,
      wing: ARM_COOL.wing,
      shotgun: ARM_COOL.shotgun,
      grenade: 12000,
      confetti: 15000,
      bow: ARM_COOL.bow,
      chair: 15000,
      zebra: 30000,
    },
    names: { dbarrel: "Double barrel" }, // (the board has only the one: Dead Ducks Arcade's slug double barrel)
  },
  /* Sandbox's NPCs: how far each gun is fired from, in duck lengths (REACH if not named) */
  sbnpc: {
    reach: {
      sniper: 14, // (across the map; the shotguns only close)
      bow: 9,
      revolver: 8,
      shotgun: 3.5,
      dbarrel: 3.5,
    },
  },
};
/* a weapon's name in a mode (the specials picker and the unlocks say the board's): Dead Ducks Arcade's unless the
   mode names it its own way */
export const nameOf = (w, breed) =>
  ((GUN_BREEDS[breed] || {}).names || {})[w] || GUN_NAMES[w] || w;
/* what's in my hand, in very small text, in every mode: its name and its caliber (K4, the owner's, Nov 21 17:25Z: "It
   should say what the item is when you switch to it by name ... And it should also say what caliber it uses"; Nov 22
   20:51Z: the guns' mechanics are the same in every mode). name: the mode's own word for it (Dead Ducks Arcade's) */
export const heldTag = (w, name = nameOf(w)) =>
  !w
    ? ""
    : w === "fl"
      ? "Flashlight"
      : name + (caliberOf(w) ? ` (${caliberOf(w)})` : "");
/* how far an NPC of that breed fires gun w from, in duck lengths */
const REACH = 7;
export const reachOf = (w, breed) => GUN_BREEDS[breed].reach[w] || REACH;
