/* I want the six new pistols pinned (the owner's, Nov 28; their numbers: /mnt/project-files/adam/briefs/2026-11-28-pistols.md):
   each one's row, color and name; the one pistol bag, the small calibers twice; every pistol 280 rounds or the most
   whole magazines under it (guns.js AMMO_TO); and in Dead Ducks Arcade each fires at its own rate, empties its magazine and reloads, a
   full one taking one more in the chamber except the Model 29 (a revolver).
   Run: node tools/check/run.mjs pistols */
const { fakedPage, fail, noErrors } = require("./lib.cjs");
const WANT = {
  glock: [170, "9mm", "short", 17, 272, 1200, "green", "Glock 17"],
  beretta: [190, "9mm", "short", 15, 270, 1200, "green", "Beretta 92"],
  shield: [210, "9mm", "short", 7, 280, 1200, "plain", "Shield"],
  ppk: [190, ".380 ACP", "short", 7, 280, 1200, "plain", "PPK"],
  deagle: [400, ".50 AE", "medium", 7, 280, 1400, "purple", "Desert Eagle"],
  m29: [380, ".44 Magnum", "medium", 6, 276, 1700, "purple", "S&W Model 29"],
};
(async () => {
  const { b, p, errs } = await fakedPage();
  const got = await p.evaluate(async (ids) => {
    const net = await import("./js/net.js"),
      R = await import("./js/l4ddrules.js"),
      Lay = await import("./js/hangout/layout.js"),
      { ARMS, GUN_NAMES } = await import("./js/guns.js"),
      { GUNS } = await import("./js/gunart.js");
    Lay.useMode("l4dd", "downpour");
    window.__fake = true;
    window.__now = 1.8e12;
    const room = net.createLocalRoom({ name: "P", test: true, computers: 0 });
    room.send({
      t: "options",
      options: {
        modePick: "host",
        mapPick: "host",
        mode: "l4dd",
        map: "downpour",
        botWait: 1,
        wildJustin: 0,
      },
    });
    room.send({ t: "start" });
    for (let k = 0; k < 600; k++) {
      const L = room.state.hang && room.state.hang.l4,
        w = L && L.wait;
      if (w)
        for (const id of room.state.seat)
          if (!(w.v || {})[id])
            room.send({ t: "hang", k: "l4", do: "endturn", on: true, id });
      if (L && !L.wait && room.state.hang.zp) break;
      window.__now += 100;
      room.send({ t: "tick", id: room.me });
    }
    const s = room.state,
      me = room.me,
      out = {
        rows: {},
        handgun: [ARMS.handgun.all, R.tintOf("handgun")],
        revolver: ARMS.revolver.all,
        bag: R.WEAPON_BAGS.pistol,
      };
    s.hang.l4 = { ...s.hang.l4, n: 999 };
    for (const w of ids) {
      const A = ARMS[w];
      out.rows[w] = {
        row: [A.cool, A.cal, A.barrel, A.mag, A.all, A.reload],
        tint: R.tintOf(w),
        name: GUN_NAMES[w],
        light: A.dw,
        art: !!(GUNS[w] && GUNS[w].held && GUNS[w].icon),
      };
      R.give(s, me, w);
      const use = () =>
          R.l4Use(s, { id: me, what: w, ax: 1, ay: 0 }, window.__now),
        mag = () => R.kitOf(s, me).am[w][0];
      window.__now += 5000;
      const r = out.rows[w];
      r.first = use();
      r.soon = use(); // (at once: too soon)
      window.__now += A.cool + 1;
      r.again = use();
      r.left = mag();
      while (mag() > 0) {
        window.__now += A.cool + 1;
        if (!use()) break;
      }
      r.empty = mag();
      const reload = () => {
        R.l4Reload(s, { id: me, w }, window.__now);
        window.__now += A.reload + 10;
      };
      reload(); // (empty: a whole magazine)
      use();
      r.reloaded = mag() + 1;
      reload(); // (one short: full again)
      reload(); // (full: one more in the chamber, or none)
      use();
      r.chamber = mag() + 1;
    }
    return out;
  }, Object.keys(WANT));
  await b.close();
  noErrors(errs);
  const bad = (m) => fail("pistols: " + m + " " + JSON.stringify(got));
  for (const [
    w,
    [cool, cal, barrel, mag, all, reload, tint, name],
  ] of Object.entries(WANT)) {
    const r = got.rows[w];
    if (
      JSON.stringify(r.row) !==
      JSON.stringify([cool, cal, barrel, mag, all, reload])
    )
      bad(w + "'s row");
    if (r.tint !== "c-" + tint) bad(w + " is " + tint);
    if (r.name !== name) bad(w + " is named " + name);
    if (r.light !== "light") bad(w + "'s dead weight is light");
    if (!r.art) bad(w + " has its drawing and slot picture");
    if (!r.first || r.soon || !r.again)
      bad(w + " fires once every " + cool + " ms");
    if (r.left !== mag - 2) bad(w + "'s magazine is " + mag);
    if (r.empty !== 0) bad(w + " empties");
    if (r.reloaded !== mag) bad(w + " reloads to " + mag);
    if (r.chamber !== (w === "m29" ? mag : mag + 1))
      bad(
        w +
          (w === "m29"
            ? " holds no round in a chamber"
            : " takes one more in the chamber"),
      );
  }
  if (got.handgun[0] !== 280 || got.handgun[1] !== "c-green")
    bad("the M1911: 280 rounds, green");
  if (got.revolver !== 276) bad("the revolver: 46 cylinders, 276");
  const n = (w) => got.bag.filter((x) => x === w).length;
  if (got.bag.length !== 15) bad("the pistol bag has 15 spots"); // (the Skorpion and the Sawed-off, Nov 29)
  for (const w of ["handgun", "glock", "beretta", "shield", "ppk"])
    if (n(w) !== 2) bad(w + " twice in the bag");
  for (const w of ["revolver", "deagle", "m29"])
    if (n(w) !== 1) bad(w + " once in the bag");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
