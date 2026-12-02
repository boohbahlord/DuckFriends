/* I want every drop to rest on the floor where it falls (the owner's, Dec 1 22:26Z: "No drop in the entire game should
   do that when something's dropped on a higher floor ... It should sit on top of the object in which is walkable on").
   In Dead Ducks Arcade on Downpour:
   1. let go on the gas station's roof, or above it, it rests on the roof; on a car's roof, on the car; inside, under
      the roof, on the floor; off the edges, on the ground (l4ddrules.js restOn: layout.js floorH, one rule);
   2. one on the roof is taken on the roof, never from the floor under it (l4ddloot.js lootAt);
   3. it is drawn on the roof (l4dd.js), and a jerry can a zombie drops on the roof lies on the roof too (l4ddpower.js).
   Run: node tools/check/run.mjs droproof */
const { chromium } = require("playwright");
const { fail, noErrors, gameOn } = require("./lib.cjs");
(async () => {
  const b = await chromium.launch(),
    errs = [];
  const p = await b.newPage({ viewport: { width: 1100, height: 700 } });
  p.on("pageerror", (e) => errs.push(String(e).slice(0, 200)));
  await gameOn(p, "l4dd", "downpour");
  const got = await p.evaluate(async () => {
    const R = await import("./js/l4ddrules.js"),
      LT = await import("./js/l4ddloot.js"),
      PW = await import("./js/l4ddpower.js"),
      L = await import("./js/hangout/layout.js"),
      GS = await import("./js/hangout/stationmap.js"),
      S = GS.STATION,
      top = L.floorH((S.x0 + S.x1) / 2, (S.y0 + S.y1) / 2, 1e4),
      [cx, cy] = [(S.x0 + S.x1) / 2, (S.y0 + S.y1) / 2],
      C0 = GS.CARS[0],
      cxy = [(C0.x0 + C0.x1) / 2, (C0.y0 + C0.y1) / 2],
      car = L.floorH(...cxy, 1e4),
      out = {
        top,
        roof: R.restOn(cx, cy, top).z,
        above: R.restOn(cx, cy, top + 300).z,
        under: R.restOn(cx, cy, 0).z || 0,
        car: R.restOn(...cxy, car + 80).z,
        carH: Math.round(car),
        off: R.restOn(S.x0 - 300, cy, top).z || 0,
      };
    /* 2 */
    const s = {
      hang: { l4dr: [{ n: 1, k: "max", x: cx, y: cy, z: top, until: 1e15 }] },
    };
    out.fromFloor = !!LT.lootAt(s, cx, cy, 0, 0);
    out.fromRoof = !!LT.lootAt(s, cx, cy, 0, top);
    /* 3: a jerry can from a zombie killed on the roof */
    const r = window._r,
      st = r.state,
      rnd = Math.random;
    st.hang = {
      ...st.hang,
      l4: { ...st.hang.l4, r: 3 },
      pw: { ...st.hang.pw, cr: 0 },
      pk: [],
    };
    st.hidden = { ...st.hidden, l4seen: {} };
    Math.random = () => 0;
    const LH = await import("./js/hangout/layoutheights.js"),
      k = GS.DECKS.indexOf(LH.deckAt(cx, cy, top)); // (a zombie up on a roof keeps that roof: zombieroofs.js deckOf)
    PW.powerTick(st, [{ st: 3, i: 77, x: cx, y: cy, k }], 0, [], {
      playable: () => true,
      dropSpot: () => null,
      standing: () => true,
      W: L.W,
      H: L.H,
      addFx: () => 0,
    });
    Math.random = rnd;
    const can = (st.hang.pk || []).find((o) => o.k === "can");
    out.can = can ? can.z + L.heightAt(can.x, can.y) : null;
    /* drawn: a drop on the roof, where the world shows the roof at that spot */
    st.hang = {
      ...st.hang,
      pk: [],
      l4dr: [
        { n: 5, k: "max", x: cx, y: S.y1 - 60, z: top, until: Date.now() * 10 },
        { n: 6, k: "nuke", x: cx, y: S.y1 + 100, until: Date.now() * 10 },
      ], // (on the roof by its south edge, and on the ground in front of it: both in my view)
    };
    return out;
  });
  await p.evaluate(async ([cx]) => {
    const G = await import("./js/game.js"),
      L = await import("./js/hangout/layout.js"),
      GS = await import("./js/hangout/stationmap.js"),
      S = GS.STATION;
    G.me.x = (S.x0 + S.x1) / 2 / L.W;
    G.me.y = (S.y1 + 250) / L.H;
  }, []);
  await p.waitForTimeout(1500);
  /* where it's drawn: over the one on the ground 160 px south of it by those 160 px and the roof's height (the world's
     scale: its --k) */
  got.drawn = await p.evaluate(async (top) => {
    const y = (k) => {
        const el = document.querySelector(".l4-drop.k-" + k),
          m =
            el &&
            /translate\(([-\d.]+)px, ([-\d.]+)px\)/.exec(el.style.transform);
        return m ? [+m[2], +el.style.getPropertyValue("--k")] : null;
      },
      [a, b] = [y("max"), y("nuke")];
    return a && b ? +((b[0] - a[0]) / ((160 + top) * a[1])).toFixed(3) : null;
  }, got.top);
  console.log("droproof:", JSON.stringify(got));
  if (got.roof !== got.top || got.above !== got.top)
    fail("droproof: let go on or over the roof, it doesn't rest on the roof");
  if (got.under !== 0 || got.off !== 0)
    fail(
      "droproof: inside under the roof, or off its edge, it doesn't rest on the ground",
    );
  if (got.car !== got.carH)
    fail("droproof: let go over a car, it doesn't rest on the car");
  if (got.fromFloor || !got.fromRoof)
    fail(
      "droproof: one on the roof is taken from the floor under it, or not on the roof",
    );
  if (got.can !== got.top)
    fail("droproof: a jerry can a zombie drops on the roof isn't on the roof");
  if (!(Math.abs(got.drawn - 1) < 0.02))
    fail("droproof: one on the roof isn't drawn on the roof");
  noErrors(errs);
  await b.close();
})().catch((e) => {
  fail(e);
  process.exit(1);
});
