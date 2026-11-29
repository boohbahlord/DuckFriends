/* ---------- End Cabin / Exit Cabin ----------
   A small vote button at the board's top left in Hangout ("End Cabin"), Quacky Zombies ("Exit Cabin", or "Exit Downpour" on Downpour) and Sandbox ("Leave Sandbox", on any map). A click votes, a
   click again takes the vote back (never Enter or E). Half of the people (not the computers) start a 10 second timer
   that shows on the button; fewer than half stops it. The rules are in js/rules.js (`cabinEnd`, `cabinOver`). */
import { cabinVotes, cabinNeeded, isHang, inWorld } from "../rules.js";
import { isSb, sbOnBoard } from "../sandboxrules.js";
import { isL4dd } from "../l4ddrules.js";

/* getR: () => the room; returns a function that takes the button away */
export function mountCabinEnd(S, getR) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "btn ghost cabin-end";
  b.onclick = () => {
    const R = getR();
    if (R && R.state.gmTest)
      import("../gmodes.js").then((m) => m.stopTest(R)); // (Sandbox's Test game mode: the host's Stop test)
    else if (R) R.send({ t: "cabinEnd" });
  };
  S.append(b);
  const paint = () => {
    const R = getR();
    if (!R) return;
    const s = R.state,
      on =
        ((isHang(s) && inWorld(s)) ||
          (sbOnBoard(s) && s.phase === "sandbox")) &&
        !(R.state.players[R.me] || {}).bot, // (and Sandbox's Leave Sandbox, on the board too)
      c = s.cabinEnd || {},
      left = c.at ? Math.max(0, Math.ceil((c.at - Date.now()) / 1000)) : 0,
      test = isSb(s) && !!s.gmTest,
      txt = test
        ? "Stop test"
        : `${isSb(s) ? (s.gmPlay ? `Leave ${s.options.gmName || "the game"}` : "Leave Sandbox") : isL4dd(s) ? "Exit Downpour" : "End Cabin"} ${cabinVotes(s)}/${cabinNeeded(s)}${c.at ? ` · ${left}s` : ""}`;
    b.hidden = !on || (test && s.hostId !== R.me); // (Stop test: the host's own; the others wait)
    b.classList.toggle("on", !!(c.by || {})[R.me]);
    b.classList.toggle("ticking", !!c.at);
    b.setAttribute("aria-pressed", (c.by || {})[R.me] ? "true" : "false");
    if (b.textContent !== txt) b.textContent = txt;
  };
  paint();
  const t = setInterval(paint, 250);
  return () => {
    clearInterval(t);
    b.remove();
  };
}
