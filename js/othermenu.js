/* ---------- Other (the front page's button under Updates: the owner's, Nov 29 00:33Z and 10:00Z) ----------
   I want the things that aren't playing in one place. For now: Credits (credits.js). */
import { openWindow, esc } from "./ui.js";
import { rainbowHTML } from "./art.js";
import { CREDITS } from "./credits.js";

export function openOther() {
  const o = {
    cls: "win-updates",
    onOpen: (w) => {
      w.querySelector('[data-a="credits"]').onclick = () => openCredits();
    },
  };
  return openWindow(
    `<h2 class="up-title">${rainbowHTML("Other")}</h2>
    <div class="front-btns"><button type="button" class="btn big ghost" data-a="credits">Credits</button></div>`,
    o,
  );
}

/* over Other: its X or Esc goes back to it */
export function openCredits() {
  // it has no other button, so the keys move to its X (not left on Other's Credits behind it)
  const o = {
    cls: "win-updates",
    onOpen: (w) => w.querySelector(".win-x").focus(),
  };
  return openWindow(
    `<h2 class="up-title">${rainbowHTML("Credits")}</h2>
    <div class="up-body"><ul class="up-list">${CREDITS.map(
      ([what, who, lic]) =>
        `<li><b>${esc(what)}</b><br><span class="dim small">${esc(who)}${lic ? ` (${esc(lic)})` : ""}</span></li>`,
    ).join("")}</ul></div>`,
    o,
  );
}
