/* ---------- how fast the weapons work, in every mode ----------
   I want the guns, the arrows, the knife, the hammer and the daggers to work as fast as they do in Quacky Zombies, in
   every mode (the owner, Nov 4). These are Quacky Zombies' numbers, the one place they live: Quacky Zombies (l4ddrules.js
   ARMS) and the other modes (rules.js) both read them from here.
   Speeds are in Duck Cabin's pixels a second; the other modes' boards measure them in board widths a second, and a
   computer's board is about BOARD_PX wide. Times are in ms. */
export const BOARD_PX = 1100;
export const ARM_SPEED = {
  handgun: 1000,
  bow: 820,
  dagger: 700,
  shotgun: 1100,
};
export const ARM_COOL = {
  handgun: 200,
  knife: 275, // (a little slower: the owner's, Nov 28 21:10Z, "decrease the knife speed slightly")
  hammer: 880, // (the fire axe's: the owner's, Nov 21 18:59Z; it was 1100)
  bow: 400,
  dagger: 600,
  shotgun: 900,
  axe: 880, // (25% faster than the hammer was: the owner's, Nov 16)
  sword: 167, // (50% faster than the knife)
  pan: 880, // (as slow as the fire axe)
  wing: 750, // (a duck's wing, nothing in hand: the owner's, Nov 28 20:30Z)
};
export const ARM_SWING = {
  hammer: 250,
  top: 83, // (the short sword's, the fastest swing I set: as fast as an arm turns, guns.js spinOf)
}; // (how long the hammer's swing hurts; every other swing's comes from its leverage: guns.js swingTime)
export const ARM_RELOAD = 1200; // (the handgun's magazine)
/* a speed as board widths a second */
export const boardSpeed = (w) => ARM_SPEED[w] / BOARD_PX;
