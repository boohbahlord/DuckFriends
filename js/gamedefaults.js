/* ---------- the game's own numbers, for every mode ----------
   The owner's, Nov 20 18:46Z: "Whenever I say these settings for things like movement and guns, they apply to every
   mode ... unless the game mode specifies otherwise ... there should be, I imagine, a file where all of this applies to
   every game mode by default." So a number he gives for the whole game lives here, and every mode reads it from here;
   a mode that must differ says so where it reads it. No imports, so the rules and the screen can both read it. */

/* one elevation: the gas station's roof over the ground (world px; the owner's, Nov 21 14:06Z). Heights the owner
   gives in elevations are times this (heights.js) */
export const ELEV = 108;
/* a duck's jump (jump.js): 0.3 of an elevation high (the owner's, Nov 21 10:48 AM ET), JUMP_T seconds in the air; and
   the one gravity everything that falls falls by, the jump's own (8 × its height over its time squared, world px a
   second², about 10.5 duck heights): ducks, zombies and the Flyer, grenades and the launcher's rounds, what's knocked
   up, gore (the owner's, Dec 1 22:18Z: "Anything that falls in the game falls at the same rate"; 22:30Z: "Anything that
   falls should obey the gravity in the game, including the flyer") */
export const JUMP_UP = 0.3 * ELEV;
export const JUMP_T = 0.62;
export const GRAVITY = (8 * JUMP_UP) / JUMP_T ** 2;

/* sprint (Nov 20 18:46Z: "make it 1.25 times faster ... we can do 5 seconds ... it refills 50% slower, the sprint meter
   does, after you've used it"; 18:27Z: "sprint has to be all the way up before you can use it again") */
export const SPRINT = {
  speed: 1.35, // times walking speed (Nov 21 05:10Z: "Try making it 1.35 times faster instead of 1.25")
  ms: 2500, // ms of sprint from a full bar (Nov 21 15:56Z: "sprint should only last half as long ... it lasts way too long")
  refill: 1.5, // the bar fills this many times as slowly as it drains (2.5 s of sprint: 3.75 s to fill)
};

/* the bow drawn (bowdraw.js): its arrow flies up to FAST faster at full (the owner's, Nov 21 18:16Z). How long a full
   draw takes and what it does are the swings' charge rule, CHARGE (the owner's, Nov 28 23:20Z) */
export const DRAW = { FAST: 0.4 };
/* a swinging melee or the bow charged (bowdraw.js charges; the owner's, Nov 28 20:30Z, 20:38Z and 23:20Z,
   cmsg_01LTpp6fzv8sfYUR5KoHADKtARu54cLsNjqq1qUFzkpu5A, cmsg_01LTpp6fzv8sfYUR5KoHADKt4rXxso7rfU7qjfPATiJ4Jo,
   cmsg_01LTpp6fzv8sfYUR5KoHADKtSf2wmhvsJ7tcG1W25ZRkic): full after
   TIMES its own wait between swings, and let go full it's a sure crit; while it charges my screen shakes SHAKE[0], up
   to SHAKE[1] when full (fxmotion.js trauma) */
export const CHARGE = { TIMES: 2, SHAKE: [0.04, 0.22] };
/* grenades on the maps (weaponuse.js nadeFly; the director plan, Nov 28, cmsg_01LTpp6fzv8sfYUR5KoHADKtBFSt5xGqKea6TT5ehvSw7H):
   held, its pin is out and its fuse runs FUSE ms, my meter white, yellow from YELLOW of it, red from RED; let go, it's
   thrown, and it goes off when its fuse ends: in the hand, in the air or on the ground (so it can be cooked). Thrown,
   it's lobbed from the hand (HAND duck heights up) at 45 degrees as hard as reaches the spot, by the one gravity
   (weaponuse.js nadeAim), at most as hard as takes it REACH world px on flat ground (the grenade launcher's range,
   about a computer screen's half width); a spot past that, it lands where its reach ends. Over whatever is lower than it and
   through the trees' crowns; what's taller (a wall, a car, a building) turns it back with KEEP of its speed (a light
   thing off a heavy one), and a floor under it stops it. The grenade launcher's round: the same, at its own muzzle
   speed (guns.js speed), never past its range (far), its fuse LFUSE ms from the shot */
export const NADE = {
  FUSE: 3500, // (the owner's, Nov 29 02:50Z: "the grenade should go down to, let's say, 3.5 seconds cook time")
  YELLOW: 0.5,
  RED: 0.8,
  REACH: 760,
  HAND: 0.45,
  KEEP: 0.5,
  LFUSE: 3000,
};

/* fall damage, ducks only (heights.js fallHurt; the owner's, Nov 28 04:05Z, cmsg_01LTpp6fzv8sfYUR5KoHADKtBFSt5xGqKea6TT5ehvSw7H,
   moved up half an elevation 07:39Z, cmsg_01LTpp6fzv8sfYUR5KoHADKtWKA8ofj7AENMi1pBK2yGMN): the drop, in elevations
   (the way across counts only for a duck a hit threw: 07:38Z, cmsg_01LTpp6fzv8sfYUR5KoHADKtLW5YEtHzaRtQz2MurzDnGc).
   None under `from`; hp at `mid`, then times `up` for each elevation more, with no cap; under `mid` it drops off fast,
   `down` times less for each elevation less (0.25 HP at 1.5) */
export const FALL = { from: 1.5, mid: 2, hp: 2, up: 2, down: 64 };

/* my aim sways as I move, the flashlight, the laser sight, my gun and my shots together (the owner's, Nov 28 03:28Z,
   cmsg_01LTpp6fzv8sfYUR5KoHADKtLgUjArf16XwsJeAqka2pZ7: "swaying gets worse with sprinting"; game.js myAim, Dead Ducks
   Arcade's): at most `walk` degrees either way walking, `sprint` sprinting, one sway back and forth each `ms`; it grows
   and dies away over `ease` seconds. Mine (the gun's walk sway was 3 degrees) */
export const SWAY = { walk: 2, sprint: 5, ms: 1100, ease: 0.3 };

/* a blast's rings (blast.js; the owner's, Nov 21 19:07Z: "the center of a grenade's explosion is at ... the
   intersection of the plus of 4 squares of the pixel hitbox ... it's 4 boxes in the center of the hitbox, those have crit
   automatically. The outside boxes ... 25% chance of crit ... We can cut off the corners though, to make it more
   circular"; Nov 22 03:25Z: "One tile, as written"): RING tiles a ring; the center 2x2 and the ring round it do CENTER,
   each ring after half the one inside, until it would do under LEAST; CRIT, the chance of a crit outside the center */
export const BLAST = { RING: 1, CENTER: 9, LEAST: 0.5, CRIT: 0.25 };

/* weight (push.js): a duck 10% bigger walks 10% slower (Nov 21 15:56Z), never slower than this share of its walk
   (Size goes from 50% to 152%, duck.js DUCK_SCALE, so it only holds 151% and 152% back; Adam's pick, Nov 22 03:38Z) */
export const WEIGHT = {
  SLOWEST: 0.5,
  DEAD_FROM: "held", // whose dead weight a duck carries (guns.js DEAD_WEIGHT): "held", what it holds out; "all", its whole kit (B6b: the owner hasn't picked)
  CAR: 15, // a car, in duck weights (carpush.js; a small 80s or 90s car, about 1,000 kg: Adam's OK, Nov 22 03:08Z)
};

/* the one push (push.js): melee, how many times its weapon's knock (guns.js ARMS, world px) a melee hit pushes; blast,
   how far a blast pushes at its edge (world px, half that at its middle); lift, how high it throws at its middle (duck
   sizes). The board's and Hangout's (in duck lengths of 64): the hammer's 40 shoves a duck 3.6 duck lengths (2.4, then
   50% farther: the owner's, Nov 4); a grenade 4.8 at its edge (twice the old 2.4: Nov 3 17:15Z), 0.9 high; Dead Ducks
   Arcade's grenade the same (modes.js push) */
export const KNOCK = { melee: 5.76, blast: 307, lift: 0.9 };

/* adrenaline adds strength (the owner's, Nov 29 20:05Z, cmsg_01LTpp6fzv8sfYUR5KoHADKtR1Lmqs3aEeVDSr24cCC6s4: "Let's say
   by 25%"; 23:08Z, cmsg_01LTpp6fzv8sfYUR5KoHADKt8ccL6FMLyVJWvbjkqYgpUL: it raises how much weight a duck can move, never
   its weight): while a duck's adrenaline shot lasts, its strength (push.js strengthOf) is this much more. Its Size and
   weight stay as they are */
export const ADRENALINE_STRENGTH = 0.25;

/* water (hangout/layout.js wetK): how fast every walker goes in it, of its walk, by how deep it is there (the owner's, Nov
   22 16:06Z: "if it's really, really shallow, then it doesn't slow down your walking. But it still has all the effects
   and visuals ... it slows you down once it's high up enough. And if it's even more then eventually you have to swim").
   Under FREE deep (world px, about 0.05 of an elevation) not slowed; to DEEP (about 0.15) waded, WADE of the walk (Nov 17
   11:07Z: 30% slower); deeper, swum, SWIM (the Hangout pool too) */
export const WET = { WADE: 0.7, SWIM: 0.55, FREE: 5, DEEP: 16 };

/* a zombie's room on the floor, as the ducks' (world.js crowd): an ellipse RX across and RY deep; every zombie the
   same, whatever its size. Its claw reaches CLAW of that, a little past touching (l4ddrules.js; a duck's wing reaches
   as far, guns.js ARMS.wing) */
export const ZOMBIE_ROOM = { RX: 56, RY: 25.6, CLAW: 1.35 };
/* zombies (Nov 20 21:17Z: "zombies should have a slightly slower attack speed by, let's say, 0.2 seconds") */
export const ZOMBIE_SWIPE_SLOWER = 200; // ms added to the wait between one swipe and the next, every zombie
/* a round's first ms on the zombie maps: half as many zombies come, and none comes twice as fast off the ducks' screens
   (the owner's, Nov 23 00:32Z: "slow down the spawn rate to about half as much for about a 6 to 10 second grace period
   ... Let's just say 8 seconds") */
export const ZOMBIE_GRACE = 8000;
/* the handgun, one gun everywhere (Nov 20 21:38Z: "one gun named M1911"; 7 rounds, Nov 21 18:16Z): the specials' pistol
   and the zombie modes' handgun both read this */
export const HANDGUN = { name: "M1911", mag: 7 };

/* Justin's pocket change (Nov 21, the owner: "a 1% chance that when a player kills Justin … Justin forgot to deposit his
   pocket change"): the chance a player's kill of Justin drops a gold orb of coins, the points whoever walks over it gets,
   and the line the chat says */
export const POCKET_CHANGE = {
  CHANCE: 0.01,
  POINTS: 5000,
  SAYS: "Justin forgot to deposit his pocket change",
};

/* a made NPC rule's Chance (%) when it has none: every time (brainbuild.js) */
export const BRAIN_RULE = { CHANCE: 100 };

/* the TV's channel before anyone changed it (hangout/tv.js) */
export const TV_FIRST_CHANNEL = 1;

/* the sprint's blurred border (sprintblur.js): a blur of what's behind it costs the graphics card about 40% of a
   crowded frame, whatever its size. So it shows only where the game runs fast enough, its own cost counted: under this
   many frames a second (two 2-second stretches in a row) it stays off until the next round or map */
export const SPRINT_BLUR_MIN_FPS = 40;

/* darker below (B5, the owner's, Nov 21 16:17Z: "as you increase in elevation ... the layers by a certain fraction or
   percent become more dark ... including for other ducks ... that isn't true for jumping"): what's under my floor shows
   PER darker for each elevation (heights.js ELEV) I stand over it, on to all dark (below.js; Nov 22 06:24Z: "The first
   recommended options is good ... but darkness keeps going up beyond 60%") */
export const BELOW = { PER: 0.2, WATER: 20 }; // (WATER: each level of water over a bed counts this many: dpflood.js. 20: the road's whole depth reads about a third darker from its bank, the owner's, Nov 28 04:58Z: "noticeable by pretty fast increments")

/* a bigger team (the owner's, Nov 29 03:45Z): every point a zombie gives is times players^TEAM, so each duck's points
   stay about even (l4ddrules.js zPts) */
export const TEAM = 0.5;

/* armor (the owner's, Nov 28: cmsg_01LTpp6fzv8sfYUR5KoHADKtLgUjArf16XwsJeAqka2pZ7 and
   cmsg_01LTpp6fzv8sfYUR5KoHADKtCoUNw94KGwZjNsEiuJRsw8; wounds.js armorHit). A helmet (HATS, FACES) turns every crit into
   "Deflected"; SWAT gear also turns away SWAT of every hit's damage, and takes BOOM of a blast's. Neither stops a
   PIERCE caliber (".50 caliber and desert eagle caliber") or a PIERCE melee ("a heavier melee") */
export const ARMOR = {
  HATS: ["helmet", "fire"],
  FACES: ["moto", "scifi", "swat"],
  SWAT: 0.5,
  BOOM: 0.5,
  PIERCE: [".50 BMG", ".50 AE", "hammer", "axe"],
};
