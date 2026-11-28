/* ---------- Dead Ducks Arcade's Angel machine: the upgrade shop ----------
   It stands on the stage (Downpour: in the chapel, against its south wall). E at it opens its page, every upgrade
   (l4ddrules.js SHOP) listed the way a merchant lists his stock, each bought by holding it (the owner's, Nov 28 21:12Z:
   cmsg_01LTpp6fzv8sfYUR5KoHADKtC2ZxgkgNJzMewpxsJU3R7k, "the angel machine is where you buy upgrades from"). It works
   only while the power is on (l4ddpower.js). Angelic weapons are gone: "They kind of ruin the fun of the game" */
import { STAGE, layoutVariant } from "./hangout/layout.js";
import * as GS from "./hangout/stationmap.js";
import { powerOn } from "./l4ddpower.js";
const dpOn = () => layoutVariant() === "l4gs"; // (Downpour: in the chapel, against its south wall)

export const ANGEL = {
  // the machine on the stage: its foot's middle, toward the back, clear of the mic (Downpour: on the chapel's floor)
  get X() {
    return dpOn() ? GS.ANGEL.x : STAGE.cx - 80;
  },
  get Y() {
    return dpOn() ? GS.ANGEL.y : STAGE.cy - 40;
  },
  get Z() {
    return dpOn() ? 0 : STAGE.h; // (what it stands on: the stage, the chapel's floor)
  },
  // where E works from: the stage in front of it (Downpour: the floor before it, the aisle's end)
  get E() {
    return dpOn()
      ? [GS.ANGEL.x, GS.ANGEL.y - 60]
      : [STAGE.cx - 80, STAGE.cy + 40];
  },
  REACH: 120,
};
/* is (x, y) close enough to use it? */
export const atMachine = (x, y) =>
  Math.hypot(x - ANGEL.E[0], y - ANGEL.E[1]) <= ANGEL.REACH * 1.6;
/* upgrade `what` bought at it by duck id at (mx, my) (h: the rules' helpers, l4ddrules.js PH) */
export const machineBuy = (s, id, what, mx, my, h) =>
  powerOn(s) && atMachine(mx, my) && h.buyUp(s, id, what);
