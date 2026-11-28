/* I want the Angel machine checked as the upgrade shop (the owner's, Nov 28 21:12Z:
   cmsg_01LTpp6fzv8sfYUR5KoHADKtC2ZxgkgNJzMewpxsJU3R7k): in Dead Ducks Arcade on Downpour, by the machine with the power
   on, E buys each upgrade (l4ddrules.js SHOP) at its price up to its most; away from it, or with the power off,
   nothing; a merchant sells no upgrade; no merchant spot is within MACHINE_CLEAR of where E works it; and Critical
   Chance makes every crit chance 25% more a buy (21:20Z).
   Run: node tools/check/run.mjs angel */
const { fakedPage, fail, noErrors } = require("./lib.cjs");
(async () => {
  const { b, p, errs } = await fakedPage();
  const got = await p.evaluate(async () => {
    const net = await import("./js/net.js"),
      R = await import("./js/l4ddrules.js"),
      A = await import("./js/l4ddangel.js"),
      G = await import("./js/gamedefaults.js"),
      Lay = await import("./js/hangout/layout.js");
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
      const L = room.state.hang && room.state.hang.l4;
      if (L && room.state.hang.zp) break;
      window.__now += 100;
      room.send({ t: "tick", id: room.me });
    }
    const s = () => room.state,
      me = room.me,
      at = (x, y) =>
        (s().pos[me] = { ...s().pos[me], x: x / Lay.W, y: y / Lay.H, j: 0 }),
      send = (a) => {
        const was = JSON.stringify([R.upOf(s(), me), R.ptsOf(s(), me)]);
        room.send({ t: "hang", k: "l4", id: me, ...a });
        return JSON.stringify([R.upOf(s(), me), R.ptsOf(s(), me)]) !== was;
      },
      buy = (what) => send({ do: "angel", what }),
      pts = () => R.ptsOf(s(), me),
      up = () => ({ ...R.upOf(s(), me) }),
      out = { buys: [], spots: [] };
    s().hang.l4pt = { ...(s().hang.l4pt || {}), [me]: 100000 };
    const [ex, ey] = A.ANGEL.E;
    /* the power off: nothing */
    s().hang.power = 0;
    at(ex, ey);
    out.offBuy = buy("hp");
    s().hang.power = 1;
    /* far from it: nothing */
    at(ex + 600, ey);
    out.farBuy = buy("hp");
    at(ex, ey);
    /* a crit roll a little over the AK-47's own chance: no crit with no Critical Chance bought */
    const GN = await import("./js/guns.js"),
      roll = GN.critOf("ak") * 1.4,
      hit = () => {
        const rolls = [0.99, roll, 0.5, 0.5],
          was = Math.random;
        let i = 0;
        Math.random = () => rolls[Math.min(i++, rolls.length - 1)];
        try {
          return R.zombieTakes(s(), me, "ak").crit;
        } finally {
          Math.random = was;
        }
      };
    out.critBefore = hit();
    const hp = () => s().hang.l4p[me].hp;
    s().hang.l4p = { ...s().hang.l4p, [me]: { ...s().hang.l4p[me], hp: 1 } }; // (hurt: the new HP still comes)
    out.hpGain = [];
    for (const it of R.SHOP)
      for (let n = 0; n <= it.most; n++) {
        const p0 = pts(),
          h0 = hp(),
          ok = buy(it.id);
        if (it.id === "hp" && ok) out.hpGain.push(hp() - h0);
        out.buys.push([
          it.id,
          n,
          ok,
          p0 - pts(),
          R.priceOf(it.id, Math.min(n, it.most - 1)),
          up()[it.id] || 0,
        ]);
      }
    out.critAfter = hit(); // (two bought: 50% more, so it crits)
    /* a merchant: E at him buys no upgrade */
    s().hang.l4pt = { ...(s().hang.l4pt || {}), [me]: 100000 };
    out.merchantBuy = send({ do: "buy", what: "hp" });
    /* the merchant's spot clear of the machine, and one he can stand on */
    R.syncMap();
    const B = R.BUTLER;
    out.spot = Math.hypot(B.x - ex, B.y - ey);
    out.stand = Lay.standable(B.x, B.y, Lay.heightAt(B.x, B.y), 0);
    out.clear = G.MACHINE_CLEAR;
    return out;
  });
  await b.close();
  noErrors(errs);
  const bad = (m) => fail("angel: " + m + " " + JSON.stringify(got));
  if (got.offBuy) bad("with the power off it sells nothing");
  if (got.farBuy) bad("away from it it sells nothing");
  for (const [id, n, ok, paid, price, have] of got.buys) {
    const most = { acc: 2, hp: 5, rl: 1, qr: 1 }[id];
    if (n < most && (!ok || paid !== price || have !== n + 1))
      bad(`${id}: buy ${n + 1} at ${price}`);
    if (n >= most && (ok || paid !== 0)) bad(`${id}: none past ${most}`);
  }
  if (got.hpGain.length !== 5 || got.hpGain.some((g) => g !== 1))
    bad("each Increase HP bought fills its new HP");
  if (got.merchantBuy) bad("a merchant sells no upgrade");
  if (got.critBefore || !got.critAfter)
    bad("Critical Chance: 25% more crit chance a buy");
  if (!(got.spot >= got.clear))
    bad("the merchant's spot is clear of the machine");
})();
