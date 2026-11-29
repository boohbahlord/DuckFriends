/* ---------- night vision, as I see it (the owner's, Nov 29 03:24Z and 03:41Z) ----------
   While mine is on (l4ddrules.js nvOn) the world turns green and a little more contrasted, with faint
   scan lines, a still grain and a dark ring at the edges; never a flicker. The glass sits over the world and under the
   board's words and windows (css .nv-glass), so the UI looks as it always does */
let glass = null;
export function nvGlass(board, on) {
  document.documentElement.classList.toggle("nv", !!on); // (the world's layers green: css html.nv)
  if (!on) {
    if (glass) glass.hidden = true;
    return;
  }
  if (!board) return;
  if (!glass) {
    glass = document.createElement("div");
    glass.className = "nv-glass";
    glass.setAttribute("aria-hidden", "true");
  }
  if (glass.parentNode !== board) board.append(glass);
  glass.hidden = false;
}
