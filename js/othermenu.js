/* ---------- Other (the front page's button under Updates: the owner's, Nov 29 00:33Z and 10:00Z) ----------
   I want the things that aren't playing in one place: Credits (credits.js) and Download Duck Friends (homeapp.js:
   the owner looked for it here, Dec 1 22:18Z, cmsg_01LTpp6fzv8sfYUR5KoHADKtXvXE9d3NcFa3LEdYakrp7U). The window is
   only as wide as its buttons, so no dead space beside them. */
import { openWindow, esc } from "./ui.js";
import { rainbowHTML } from "./art.js";
import { CREDITS } from "./credits.js";
import { installBtnHTML, install } from "./homeapp.js";

export function openOther() {
  const o = {
    cls: "win-other",
    onOpen: (w) => {
      w.querySelector('[data-a="credits"]').onclick = () => openCredits();
      w.querySelector('[data-a="install"]').onclick = () => install();
    },
  };
  return openWindow(
    `<h2 class="up-title">${rainbowHTML("Other")}</h2>
    <div class="front-btns"><button type="button" class="btn big ghost" data-a="credits">Credits</button>${installBtnHTML()}</div>`,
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
      ([what, each]) =>
        `<li><b>${esc(what)}</b><ul class="cr-sub">${each
          .map(
            ([who, lic]) =>
              `<li>${esc(who)}${lic ? ` <span class="dim">(${esc(lic)})</span>` : ""}</li>`,
          )
          .join("")}</ul></li>`,
    ).join("")}</ul></div>`,
    o,
  );
}
