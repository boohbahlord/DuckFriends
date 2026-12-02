/* I want the director's merchants checked (the owner's, Nov 28; l4ddrules.js merchantCome, favStock, merchantDrops):
   1. one comes on round zero's rest, every roll held low and every roll held high (he comes every rest, never by chance:
      the owner's, Dec 1 22:26Z), and he is the less likely one next time (MERCH.AGAIN);
   2. his stock is his own: the same again when he comes back, full, plus 1 or 2 bandages for each duck while one is low on health;
   3. only one at a time (the owner's, Dec 1 22:18Z: "only one merchant at most"), every roll held low;
   4. he comes in by the chapel's entrance, never a window; shot at, he runs with that duck as his foe;
   5. a zombie's hit takes half of itself and never his last HP: only players kill him (the owner's, Nov 29 02:13Z);
   6. killed, he drops a purse of MERCH.PURSE points (every roll held low), and the duck that takes it gets them;
   7. his slots (the owner's, Nov 29 02:32Z; every roll held low): two weapons, a common, bandages, grenades, Safe
      Keeping, one of each for one player and one more for each other;
   8. his criminals (every roll held low: 1, and 1 more for each other player, a person: a computer duck brings none),
      each with its own name; a zombie kills one and it's gone, no body; a player kills one and the merchant turns on
      him and runs;
   9. they come his way only to his door, never in; there they stroll round his chapel outside, at their own pace, and
      two never stand in each other (the owner's, Nov 30 04:12Z);
   10. with a duck in the chapel he starts off its screen by it and walks in by the entrance; a duck as near as he
      sells stops him where he is, and he greets it and says another line in 15 to 25 s (Nov 30 04:25Z).
   Run: node tools/check/run.mjs merchants */
const { fail, noErrors, fakedPage } = require("./lib.cjs");
(async () => {
  const { b, p, errs } = await fakedPage();
  const high = await p.evaluate(async () => {
    const R = await import("./js/l4ddrules.js"),
      rnd = Math.random;
    Math.random = () => 0.99;
    const { l4Room } = await import("./tools/check/l4room.js"),
      room = await l4Room(
        "H",
        (r) =>
          !!R.merchantOf(r.state) ||
          (r.state.hang && r.state.hang.l4 && r.state.hang.l4.r >= 1),
      );
    Math.random = rnd;
    return !!R.merchantOf(room.state) && room.state.hang.l4.r === 0;
  });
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
    const byDoor = (route) =>
      (route || []).some((l, i, all) => {
        const p = i && all[i - 1].to,
          q = l.to;
        if (!p || !(p[1] < y0 && q[1] > y0)) return false; // (one leg outside the north wall, the next in)
        const x = p[0] + ((q[0] - p[0]) * (y0 - p[1])) / (q[1] - p[1]);
        return x > D.a && x < D.b; // (through the entrance)
      });
    out.door = !(h.route || []).length || byDoor(h.route); // (nobody in there: he's simply there; or in by the entrance)
    /* a duck in the chapel: he starts by it, outside it and off every screen, and walks in by the entrance */
    {
      const C = GS.CHAPEL,
        LY = await import("./js/hangout/layout.js"),
        t = JSON.parse(JSON.stringify(s)),
        mx = (C.x0 + C.x1) / 2,
        my = (C.y0 + C.y1) / 2;
      for (const id of t.seat)
        if (t.pos[id]) t.pos[id] = { ...t.pos[id], x: mx / LY.W, y: my / LY.H };
      const [from, route] = R.wayIn(t),
        seen =
          Math.abs(from[0] - mx) <= R.VIEW.x + 60 &&
          Math.abs(from[1] - my) <= R.VIEW.y + 140;
      out.walkIn =
        byDoor(route) &&
        !(
          from[0] > C.x0 &&
          from[0] < C.x1 &&
          from[1] > C.y0 &&
          from[1] < C.y1
        ) &&
        !seen;
      out.walkFrom = from;
    }
    /* a duck as near as he sells: he stops where he is, greets it, and says another line in 15 to 25 s */
    {
      const LY = await import("./js/hangout/layout.js"),
        t = JSON.parse(JSON.stringify(s)),
        B = R.BUTLER;
      t.hang.l4mx = [];
      t.hidden.l4mhx = [];
      t.hang.l4m = {
        ...R.merchantOf(t),
        st: "here",
        x: B.x,
        y: B.y,
        say: null,
      };
      t.hidden.l4mh = { ...t.hidden.l4mh, near: {}, chat: 0, wt: null };
      const me2 = t.seat.find((id) => !t.players[id].bot);
      for (const id of t.seat)
        if (t.pos[id])
          t.pos[id] = {
            ...t.pos[id],
            x: (id === me2 ? B.x + 100 : 100) / LY.W,
            y: (id === me2 ? B.y : 100) / LY.H,
          };
      let tn = now + 60000;
      for (let k = 0; k < 20; k++) R.merchantTick(t, (tn += 200));
      const m1 = R.merchantOf(t),
        n1 = (m1.say && m1.say.n) || 0;
      for (let k = 0; k < 130; k++) R.merchantTick(t, (tn += 200));
      const m2 = R.merchantOf(t);
      out.stops = [m1.x === B.x && m1.y === B.y, n1, (m2.say && m2.say.n) || 0];
    }
    /* 4: alone, he strolls among the chapel's set spots toward its front (never the bottom-right corner), each clear
       of the entrance and the windows and in a straight walk of another; he stands facing the more open way */
    {
      const Z = await import("./js/zombies.js"),
        LY = await import("./js/hangout/layout.js"),
        S = GS.MERCH_SPOTS,
        C = GS.CHAPEL,
        holes = [
          { x: (GS.CHAPEL_DOOR.a + GS.CHAPEL_DOOR.b) / 2, y: C.y0 },
          ...GS.BOARDED.filter((o) => o.id.startsWith("ch-")).map((o) => ({
            x: o.at,
            y: (o.a + o.b) / 2,
          })),
        ],
        go = (a, b) =>
          Z.walkable(a.x, a.y, b.x, b.y) && Z.walkable(b.x, b.y, a.x, a.y),
        seen = new Set([0]);
      for (let k = 0; k < S.length; k++)
        S.forEach((a, i) => {
          if (seen.has(i)) S.forEach((b, j) => go(a, b) && seen.add(j));
        });
      out.spots = {
        clear: S.every((p) =>
          holes.every(
            (o) => Math.hypot(o.x - p.x, o.y - p.y) >= R.MERCH.WANDER.clear,
          ),
        ),
        joined: seen.size === S.length,
        front: S.every((p) => p.y < (C.y0 + C.y1) / 2),
      };
      const t = JSON.parse(JSON.stringify(s));
      t.hang.l4mx = [];
      t.hidden.l4mhx = [];
      t.hang.l4m = {
        ...R.merchantOf(t),
        st: "here",
        x: S[0].x,
        y: S[0].y,
        say: null,
      };
      t.hidden.l4mh = { ...t.hidden.l4mh, near: {}, chat: 0, wt: null, wn: 0 };
      for (const id of t.seat)
        if (t.pos[id])
          t.pos[id] = { ...t.pos[id], x: 100 / LY.W, y: 100 / LY.H };
      const open = (x, y, d) => {
        let q = 0;
        while (q < R.MERCH.OPEN && Z.walkable(x, y, x + d * (q + 50), y))
          q += 20;
        return q;
      };
      let tn = now + 60000,
        stood = 0,
        off = 0,
        wall = 0,
        corner = 0;
      const at = new Set();
      for (let k = 0; k < 2000; k++) {
        R.merchantTick(t, (tn += 200));
        const m3 = R.merchantOf(t),
          h3 = t.hidden.l4mh;
        if (!(h3.wn > tn) || h3.stood === h3.wn) continue; // (once each stand)
        t.hidden.l4mh = { ...h3, stood: h3.wn };
        stood++;
        const i = S.findIndex((p) => Math.hypot(p.x - m3.x, p.y - m3.y) < 15);
        if (i < 0) off++;
        else at.add(i);
        const e = open(m3.x, m3.y, 1),
          w = open(m3.x, m3.y, -1);
        if ((m3.f > 0 ? e : w) < (m3.f > 0 ? w : e)) wall++;
        if (m3.x > (C.x0 + C.x1) / 2 && m3.y > (C.y0 + C.y1) / 2) corner++;
      }
      out.stroll = { stood, off, wall, corner, at: at.size };
    }
    out.again = h.pw[m.id];
    const ids = R.merchantsOf(s)
      .filter((x) => !x.g)
      .map((x) => x.id);
    out.many = ids.length;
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
      out.people = R.players(s).filter((id) => !s.players[id].bot).length;
      out.guards =
        gs.length === out.people &&
        gs.every((o) => ["in", "by"].includes(o.st)); // (a computer duck brings none)
      /* 9: they come only to his door, then stroll round his chapel outside, and never stand in each other */
      const C = GS.CHAPEL,
        inC = (x, y) => x > C.x0 && x < C.x1 && y > C.y0 && y < C.y1,
        hx = s.hidden.l4mhx || [];
      out.lined = hx.length === s.hang.l4mx.length; // (each one's own part, none shifted onto the next one)
      out.notIn = gs.every((o) =>
        ((hx[s.hang.l4mx.indexOf(o)] || {}).route || [null]).every(
          (l) => !!l && !inC(...l.to),
        ),
      );
      {
        const t = JSON.parse(JSON.stringify(s)),
          RX = R.Z_ROOM.RX,
          RY = R.Z_ROOM.RY;
        t.hang.l4m = { ...R.merchantOf(t), st: "here" };
        const D = GS.CHAPEL_DOOR,
          spot = [(D.a + D.b) / 2, C.y0 - 120],
          extra = { ...t.hang.l4mx.find((o) => o.g === m.v) };
        t.hang.l4mx = [
          ...t.hang.l4mx.map((o) =>
            o && o.g === m.v ? { ...o, st: "by", x: spot[0], y: spot[1] } : o,
          ),
          { ...extra, v: extra.v + "b", st: "by", x: spot[0], y: spot[1] },
        ]; // (two of them on one spot by his door)
        t.hidden.l4mhx = [...t.hidden.l4mhx, { route: [], p: 0 }].map((x) => ({
          ...x,
          route: [],
          p: 0,
        }));
        let tn = now,
          closest = Infinity,
          inside = false,
          moved = 0;
        const start = new Map(),
          far = new Map();
        for (let k = 0; k < 300; k++) {
          R.merchantTick(t, (tn += 200));
          const cs = R.merchantsOf(t).filter((o) => o.g === m.v);
          for (const o of cs) {
            if (!start.has(o.v)) start.set(o.v, [o.x, o.y]);
            if (inC(o.x, o.y)) inside = true;
          }
          if (k > 5)
            for (let i = 0; i < cs.length; i++)
              for (let j = i + 1; j < cs.length; j++)
                closest = Math.min(
                  closest,
                  Math.hypot(
                    (cs[i].x - cs[j].x) / RX,
                    (cs[i].y - cs[j].y) / RY,
                  ),
                );
          for (const o of cs)
            far.set(
              o.v,
              Math.max(
                far.get(o.v) || 0,
                Math.hypot(o.x - start.get(o.v)[0], o.y - start.get(o.v)[1]),
              ),
            ); // (the farthest each got from where it started: one back near it at the end still walked)
          if (k === 299) moved = Math.min(...far.values());
        }
        /* a walker by a criminal out on patrol comes for him (they fight: the owner's, Nov 30 04:18Z) */
        const Z = await import("./js/zombies.js"),
          c0 = R.merchantsOf(t).find((o) => o.g && o.st === "by"),
          wz = {
            i: 990,
            x: c0.x + 40,
            y: c0.y,
            hp: 4.5,
            st: 2,
            a: -1e6,
            dir: 0,
            wu: 0,
            n: 0,
            d: 0,
            l: [4.5, 150, "", 0, 0, 0, -1],
            wk: 1,
          };
        Z.moveZombies(t, [wz], tn + 200, 1e5, []);
        out.walker = wz.wk === 2 && String(wz.wt).startsWith("@m");
        out.patrol = { inside, closest, moved };
      }
      const nms = gs.map((o) => o.nm);
      out.names = nms.every(Boolean) && new Set(nms).size === nms.length;
      {
        const u = JSON.parse(JSON.stringify(s)); // (a player kills him, in a copy: the zombie's kill below)
        R.merchantHurtAt(u, all.indexOf(gs[0]), me, 99, (now += 100));
        R.merchantTick(u, (now += 100));
        out.mad = R.merchantOf(u).foe === me && R.merchantOf(u).st === "out";
      }
      R.merchantHurtAt(s, all.indexOf(gs[0]), null, 99, (now += 100));
      R.merchantTick(s, (now += 100));
      out.zkill =
        !R.merchantsOf(s).some((o) => o.v === gs[0].v) &&
        !(s.hang.l4mc || []).length;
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
  const bad = (m) =>
    fail("merchants: " + m + " " + JSON.stringify({ ...got, slots: 0 }));
  if (got.err) return bad(got.err);
  got.high = high;
  if (got.again !== 0.25) bad("the one who came weighs MERCH.AGAIN");
  if (!got.same || !got.back) bad("his own stock, the same when he comes back");
  if (got.many !== 1) bad("only one merchant at a time");
  if (!got.high) bad("he comes on round zero's rest with every roll held high");
  if (!got.door) bad("simply there, or in by the entrance");
  if (!got.stops[0] || got.stops[1] !== 1 || got.stops[2] !== 2)
    bad(
      "a duck by him: he stops, greets it, and says another line in 15 to 25 s",
    );
  if (!got.walkIn)
    bad(
      "a duck in the chapel: he starts off its screen by the chapel and walks in by the entrance",
    );
  if (!got.ran) bad("shot at, he runs with his foe");
  if (got.band < got.nd || got.band > 2 * got.nd)
    bad("1 or 2 bandages for each duck while one is low");
  if (got.purse !== 1000) bad("killed, a purse of 1,000 points");
  if (!got.guards || !got.names)
    bad(
      "his criminals, 1 and 1 more for each other player (a person, never a computer), each named",
    );
  if (!got.lined) bad("each one here keeps his own walk, never the next one's");
  if (!got.notIn) bad("his criminals come only to his door, never in");
  if (
    got.patrol.inside ||
    !got.walker ||
    !(got.patrol.moved > 40) ||
    !(got.patrol.closest >= 0.95)
  )
    bad("his criminals stroll round his chapel outside, never in each other");
  if (!got.spots.clear || !got.spots.joined || !got.spots.front)
    bad(
      "his set spots: toward the chapel's front, clear of the entrance and windows, each a walk from another: " +
        JSON.stringify(got.spots),
    );
  if (
    got.stroll.stood < 8 ||
    got.stroll.off ||
    got.stroll.wall ||
    got.stroll.corner ||
    got.stroll.at < 4
  )
    bad(
      "alone, he strolls among his set spots, never the bottom-right corner, facing the more open way: " +
        JSON.stringify(got.stroll),
    );
  if (!got.zkill) bad("a zombie kills a criminal: gone, no body");
  if (!got.mad) bad("a player kills a criminal: the merchant turns on him");
  if (!got.slotsOk)
    bad("two weapons, a common, bandages, an item and Safe Keeping"); // (no grenades' slot: the throwables are items now, Nov 29 03:24Z)
  if (got.zhalf !== 0.5 || !got.zlive)
    bad("a zombie's hit on him is half, and never his last HP");
})();
