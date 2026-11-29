/* I want the director's merchants checked (the owner's, Nov 28; l4ddrules.js merchantCome, favStock, merchantDrops):
   1. one comes on round zero's rest (every roll held low), and he is the less likely one next time (MERCH.AGAIN);
   2. his stock is his own: the same again when he comes back, full, plus 1 or 2 bandages for each duck while one is low on health;
   3. several can come at once (MERCH.CHAIN, every roll held low: all of them), each a different one;
   4. he comes in by the chapel's entrance, never a window; shot at, he runs with that duck as his foe;
   5. a zombie's hit takes half of itself and never his last HP: only players kill him (the owner's, Nov 29 02:13Z);
   6. killed, he drops a purse of MERCH.PURSE points (every roll held low), and the duck that takes it gets them;
   7. his slots (the owner's, Nov 29 02:32Z; every roll held low): two weapons, a common, bandages, grenades, Safe
      Keeping, one of each for one player and one more for each other;
   8. his criminals (every roll held low: 1, and 1 more for each other player), each with its own name; a zombie
      kills one and it's gone, no body; a player kills one and the merchant turns on him and runs.
   Run: node tools/check/run.mjs merchants */
const { fail, noErrors, fakedPage } = require("./lib.cjs");
(async () => {
  const { b, p, errs } = await fakedPage();
  const got = await p.evaluate(async () => {
    const R = await import("./js/l4ddrules.js");
    const rnd = Math.random;
    Math.random = () => 0.01;
    const { l4Room } = await import("./tools/check/l4room.js"),
      room = await l4Room("M", (r) => R.merchantOf(r.state));
    let now = window.__now;
    const s = JSON.parse(JSON.stringify(room.state)),
      m = R.merchantOf(s),
      out = {};
    Math.random = rnd;
    if (!m) return { err: "no merchant" };
    const h = s.hidden.l4mh,
      GS = await import("./js/hangout/stationmap.js");
    const D = GS.CHAPEL_DOOR,
      y0 = GS.CHAPEL.y0;
    out.door = (h.route || []).some((l, i, all) => {
      const p = i && all[i - 1].to,
        q = l.to;
      if (!p || !(p[1] < y0 && q[1] > y0)) return false; // (one leg outside the north wall, the next in)
      const x = p[0] + ((q[0] - p[0]) * (y0 - p[1])) / (q[1] - p[1]);
      return x > D.a && x < D.b; // (through the entrance)
    });
    out.again = h.pw[m.id];
    const ids = R.merchantsOf(s)
      .filter((x) => !x.g)
      .map((x) => x.id);
    out.many = ids.length;
    out.apart = new Set(ids).size === ids.length;
    const bagged = [
      ...Object.values(R.WEAPON_BAGS).flat(),
      ...R.SLOT_BAGS.special,
    ];
    const nPl = (await import("./js/director.js")).ducks(s).length;
    out.slots = m.stock.map(([w, , k]) => [w, k]);
    out.slotsOk =
      m.stock
        .slice(0, 2)
        .every(([w, , k]) => bagged.includes(w) && k === nPl) &&
      ["bandage", "safekeep"].every((w) => m.stock.some(([x]) => x === w)) &&
      m.stock.length >= 5 &&
      m.stock.length <= 6;
    out.same = JSON.stringify(m.stock) === JSON.stringify(h.fav[m.id]);
    m.stock = [];
    const back = R.favStock(s, m.id);
    out.back = JSON.stringify(back) === JSON.stringify(h.fav[m.id]);
    const me = room.me;
    {
      const all = R.merchantsOf(s),
        gs = all.filter((o) => o.g === m.v);
      out.guards = gs.length === nPl && gs.every((o) => o.st === "in");
      const nms = gs.map((o) => o.nm);
      out.names = nms.every(Boolean) && new Set(nms).size === nms.length;
      R.merchantHurtAt(s, all.indexOf(gs[0]), null, 99, (now += 100));
      R.merchantTick(s, (now += 100));
      out.zkill =
        !R.merchantsOf(s).some((o) => o.v === gs[0].v) &&
        !(s.hang.l4mc || []).length;
      const g2 = R.merchantsOf(s).find((o) => o.g === m.v);
      R.merchantHurtAt(s, R.merchantsOf(s).indexOf(g2), me, 99, (now += 100));
      R.merchantTick(s, (now += 100));
      out.mad = R.merchantOf(s).foe === me && R.merchantOf(s).st === "out";
    }
    s.hang.l4p = {
      ...s.hang.l4p,
      [me]: { ...s.hang.l4p[me], hp: R.maxHp(s, me) * 0.2 },
    };
    out.band =
      (R.favStock(s, m.id).find(([w]) => w === "bandage") || [])[2] || 0;
    out.nd = (await import("./js/director.js")).ducks(s).length;
    const hp0 = R.merchantOf(s).hp;
    R.merchantHurt(s, null, 1, (now += 100));
    out.zhalf = hp0 - R.merchantOf(s).hp;
    for (let i = 0; i < 20; i++) R.merchantHurt(s, null, 2, (now += 100));
    out.zlive = R.merchantOf(s).st !== "dead" && R.merchantOf(s).hp >= 1;
    R.merchantHurt(s, me, 0.5, (now += 100));
    out.ran = R.merchantOf(s).st === "out" && R.merchantOf(s).foe === me;
    Math.random = () => 0.01;
    R.merchantHurt(s, me, 99, (now += 100));
    Math.random = rnd;
    const purse = (s.hang.l4dr || []).find((d) => d.k === "coins");
    out.purse = purse ? purse.pts : 0;
    window.__fake = false;
    return out;
  });
  await b.close();
  noErrors(errs);
  const bad = (m) => fail("merchants: " + m + " " + JSON.stringify(got));
  if (got.err) return bad(got.err);
  if (got.again !== 0.25) bad("the one who came weighs MERCH.AGAIN");
  if (!got.same || !got.back) bad("his own stock, the same when he comes back");
  if (got.many < 2 || !got.apart) bad("several at once, each a different one");
  if (!got.door) bad("in by the entrance");
  if (!got.ran) bad("shot at, he runs with his foe");
  if (got.band < got.nd || got.band > 2 * got.nd)
    bad("1 or 2 bandages for each duck while one is low");
  if (got.purse !== 1000) bad("killed, a purse of 1,000 points");
  if (!got.guards || !got.names)
    bad("his criminals, 1 and 1 more for each other player, each named");
  if (!got.zkill) bad("a zombie kills a criminal: gone, no body");
  if (!got.mad) bad("a player kills a criminal: the merchant turns on him");
  if (!got.slotsOk)
    bad("two weapons, a common, bandages, an item and Safe Keeping"); // (no grenades' slot: the throwables are items now, Nov 29 03:24Z)
  if (got.zhalf !== 0.5 || !got.zlive)
    bad("a zombie's hit on him is half, and never his last HP");
})();
