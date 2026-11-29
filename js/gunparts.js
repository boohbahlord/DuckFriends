/* ---------- the pieces every weapon's drawing is built from ----------
   The ink, the guns' dark metals and polymer, and the three shapes (a soft shine, a rounded box, a path with an outline)
   that gunart.js and laserart.js both draw with. They sit in a file of their own because gunart.js imports laserart.js,
   so the laser gun can't take them from it (a cycle would draw the laser before they exist). */
export const INK = "#2a2d38";
/* the guns' colors, the only ones a gun made from its photo may use (the owner's, Nov 29 08:33Z: realistic colors from
   the palette we already had, never blue, green, yellow or desert camo; browns tell guns apart; a new color is his to
   approve first). tools/gunpixels/frompic.py reads these two lists; tools/check/gunlooks.cjs holds every gun to them */
export const GUN_METALS = [
    "#1f2230",
    "#2a2e3c",
    "#33384a",
    "#454b5e",
    "#8d929e",
    "#a4a8b4",
  ],
  GUN_WOODS = ["#5a3218", "#8a4b2a", "#9a5224", "#a0612f", "#b0602a"];
export const [POLY, M0, M1, M2, STEEL_D, STEEL] = GUN_METALS;
export const shine = (d, o = 0.28, w = 0.8) =>
  `<path d="${d}" stroke="#fff" stroke-width="${w}" opacity="${o}" fill="none" stroke-linecap="round"/>`;
export const box = (x, y, w, h, r, fill, sw = 1.1) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${INK}" stroke-width="${sw}"/>`;
export const part = (d, fill, sw = 1.1) =>
  `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round"/>`;
