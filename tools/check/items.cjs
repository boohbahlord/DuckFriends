/* I want the owner's Nov 29 items checked (cmsg_01LTpp6fzv8sfYUR5KoHADKtVTg7sySvEBgLjGuJCCQ3jg and
   cmsg_01LTpp6fzv8sfYUR5KoHADKt6brB96PYHzbK3Ku9jHLeNT; l4ddrules.js l4Use, painFade, adClock, medkitTick, molotov,
   smokeOut; zombies.js mapClaw, inSmoke; director.js): Painkillers fill a duck's HP at once, and what they gave fades
   one HP every ARMS.painkiller.fade ms, not in a rest; in a rest a zombie's swipe does DIRECTOR.REST_CLAW of its
   damage; a Molotov breaks where it lands and lights the zombies there and the ground; the director gives a duck
   DIRECTOR.Z zombies a round times its share (health times the square root of its firepower, kept to DIRECTOR.SHARE),
   and no spike while a duck is weak; in a smoke grenade's cloud no zombie swipes at me; the right button uses a bandage
   on the teammate I aim at; a medkit heals after ARMS.medkit.takes standing still, and a step puts it away unused; an
   adrenaline shot's clock stops in a rest, and so do Instant Kill's, Double Points' and Speed Boost's (a Sale's goes on); the M1 Garand reloads only when empty; the P90 and MP7 hit under the 9mm MP5, fast,
   through nothing; the double rifle's shots go through; the FAL is slower than the AK-47 and hits harder. Run: node tools/check/run.mjs items */
const { fail, noErrors, fakedPage } = require("./lib.cjs");
(async () => {
  const { b, p, errs } = await fakedPage();
  const got = await p.evaluate(async () => {
    const R = await import("./js/l4ddrules.js"),
      Z = await import("./js/zombies.js"),
      D = await import("./js/director.js"),
      LY = await import("./js/hangout/layout.js"),
      { DIRECTOR } = await import("./js/gamedefaults.js"),
      { ARMS } = await import("./js/guns.js"),
      AM = await import("./js/ammo.js"),
      { l4Room } = await import("./tools/check/l4room.js");
    const room = await l4Room(
        "PK",
        (r) =>
          r.state.hang &&
          r.state.hang.l4 &&
          r.state.hang.l4.r >= 1 &&
          window.__now >= r.state.hang.l4.t0,
      ),
      me = room.me,
      s = () => room.state,
      out = {},
      keep = new Set(), // (the zombies I put there: every other one that comes is taken off again)
      tick = (ms) => {
        for (let t = 0; t < ms; t += 100) {
          window.__now += 100;
          room.send({ t: "tick", id: me });
          const zs = Z.zombiesOf(s());
          if (zs.some((q) => !keep.has(q.i)))
            Z.store(
              s(),
              zs.filter((q) => keep.has(q.i)),
              false,
            );
        }
      };
    const give = (w, n = 1) => {
      const kit = R.kitOf(s(), me);
      if (ARMS[w].kind === "grenade") {
        s().hang.l4a = {
          ...s().hang.l4a,
          [me]: { ...kit, gt: w, g: n, u: {} },
        };
        s().pos[me] = { ...s().pos[me], w };
        return;
      } // (a throwable: the grenades' slot)
      s().hang.l4a = {
        ...s().hang.l4a,
        [me]: {
          ...kit,
          sl: [...kit.sl.slice(0, 3), w, ...kit.sl.slice(4)],
          am: { ...kit.am, [w]: [n, 0] },
          u: {},
        },
      };
      s().pos[me] = { ...s().pos[me], w };
    };
    const hp = () => R.l4Hp(s(), me),
      most = R.maxHp(s(), me);
    /* open ground, nothing on it east for a throw */
    const clear = (x, y) => {
      for (let d = -200; d <= 500; d += 10)
        if (LY.floorH(x + d, y, 300) || LY.solidsAt(x + d, y, 0).length)
          return false;
      return true;
    };
    let ox = 400,
      oy = 400;
    while (!clear(ox, oy)) {
      oy += 40;
      if (oy > LY.H - 400) [ox, oy] = [ox + 200, 400];
    }
    s().pos[me] = { ...s().pos[me], x: ox / LY.W, y: oy / LY.H, z: 0 };
    Z.store(s(), [], false);
    s().hang.l4 = { ...s().hang.l4, n: 999, os: 0, owe: 0 }; // (the round goes on)
    /* Painkillers at a quarter of its HP */
    s().hang.l4p = {
      ...s().hang.l4p,
      [me]: { ...s().hang.l4p[me], hp: most / 4 },
    };
    give("painkiller");
    room.send({ t: "use", what: "painkiller", ax: 1, ay: 0, face: 1 });
    out.full = [hp(), most];
    out.spent = (R.kitOf(s(), me).am.painkiller || [0])[0];
    tick(ARMS.painkiller.fade * 2 + 100);
    out.faded = most - hp(); // (2 HP)
    /* in a rest, the fade waits */
    const t0 = s().hang.l4.t0;
    s().hang.l4 = { ...s().hang.l4, t0: window.__now + 60000 };
    const inRest = hp();
    tick(ARMS.painkiller.fade * 2);
    out.rested = inRest - hp();
    /* and between rounds, End turn's wait */
    s().hang.l4 = { ...s().hang.l4, t0, wait: { r: 99, v: {} } };
    tick(ARMS.painkiller.fade * 2);
    out.waited = inRest - hp();
    s().hang.l4 = { ...s().hang.l4, wait: null };
    tick(ARMS.painkiller.fade + 100);
    out.again = inRest - hp(); // (the fade goes on where it stopped)
    /* in that rest, a swipe does REST_CLAW of its damage */
    const z = Object.assign(Z.newZombie(s(), s().hang.l4, 0, []), {
      x: ox + 30,
      y: oy,
      st: 2,
      hp: 3,
    });
    keep.add(z.i);
    const swipe = (rest) => {
      s().hang.l4 = { ...s().hang.l4, t0: rest ? window.__now + 60000 : t0 };
      s().hang.l4p = { ...s().hang.l4p, [me]: { hp: most, at: 0 } };
      Z.store(s(), [{ ...z }], false);
      for (let k = 0; k < 40 && hp() >= most; k++) tick(100);
      return most - hp();
    };
    out.claw = [swipe(false), swipe(true)];
    /* a Molotov thrown east, a zombie behind where it lands: it breaks there, and the zombie walks into the fire */
    s().hang.l4 = { ...s().hang.l4, t0 };
    s().hang.l4p = { ...s().hang.l4p, [me]: { hp: most, at: 0 } };
    const far = ARMS.grenade.far;
    keep.add(77);
    Z.store(
      s(),
      [{ ...z, i: 77, x: ox + far + 120, y: oy, st: 2, hp: 99 }],
      false,
    );
    s().hang.l4gf = [];
    give("molotov");
    room.send({ t: "use", what: "molotov", ax: 1, ay: 0, face: 1 });
    out.flew = (s().shots || []).some((q) => q.w === "molotov");
    let lit = false,
      ground = 0;
    for (let k = 0; k < 30 && !lit; k++) {
      tick(100);
      lit = !!((s().hang.l4fire || {}).z || {})[77];
      ground = (s().hang.l4gf || []).length;
    }
    out.lit = lit;
    out.ground = ground;
    out.boom = (s().fx || []).some(
      (f) => f.kind === "boom" && f.t >= window.__now - 3000,
    ); // (no grenade's blast)
    /* a smoke grenade: it breaks where it lands into a cloud; in one, the zombie beside me never swipes */
    s().hang.l4gf = [];
    s().hang.l4fire = {};
    keep.clear();
    Z.store(s(), [], false);
    give("smoke");
    room.send({ t: "use", what: "smoke", ax: 1, ay: 0, face: 1 });
    tick(1500);
    const cl = (s().hang.l4sm || [])[0];
    out.cloud = !!cl && Math.abs(cl[0] - (ox + ARMS.smoke.far)) < 60;
    const hide = (on) => {
      s().hang.l4sm = on && cl ? [[ox, oy, window.__now + 60000, cl[3]]] : [];
      s().hang.l4p = { ...s().hang.l4p, [me]: { hp: most, at: 0 } };
      keep.add(z.i);
      Z.store(s(), [{ ...z }], false);
      for (let k = 0; k < 40 && hp() >= most; k++) tick(100);
      return most - hp();
    };
    out.smoke = [hide(true), hide(false)];
    s().hang.l4sm = [];
    keep.clear();
    Z.store(s(), [], false);
    /* the right button: a bandage used on the teammate I aim at, not on me */
    const mate = s().seat.find((q) => q !== me && s().players[q]);
    s().pos[mate] = {
      ...s().pos[mate],
      x: (ox + 60) / LY.W,
      y: oy / LY.H,
      z: 0,
    };
    s().hang.l4p = {
      ...s().hang.l4p,
      [me]: { hp: 1, at: 0 },
      [mate]: { hp: 1, at: 0 },
    };
    give("bandage", 2);
    room.send({ t: "use", what: "bandage", ax: 1, ay: 0, face: 1, give: 1 });
    const g0 = R.l4Hp(s(), mate);
    for (let t = 0; t < ARMS.bandage.takes + 200; t += 100) {
      s().pos[mate] = { ...s().pos[mate], x: (ox + 60) / LY.W, y: oy / LY.H };
      tick(100);
    } // (it stays by me)
    out.gave = [g0, R.l4Hp(s(), mate), hp()];
    /* the medkit: ARMS.medkit.takes standing still; a step and it's put away, not used up */
    s().hang.l4p = { ...s().hang.l4p, [me]: { hp: 1, at: 0 } };
    give("medkit");
    room.send({ t: "use", what: "medkit", ax: 1, ay: 0, face: 1 });
    const mk0 = hp();
    tick(ARMS.medkit.takes - 300);
    const mk1 = hp();
    tick(500);
    out.medkit = [mk0, mk1, hp(), (R.kitOf(s(), me).am.medkit || [0])[0]];
    s().hang.l4p = { ...s().hang.l4p, [me]: { hp: 1, at: 0 } };
    give("medkit");
    room.send({ t: "use", what: "medkit", ax: 1, ay: 0, face: 1 });
    tick(1000);
    s().pos[me] = { ...s().pos[me], x: (ox + 40) / LY.W };
    tick(ARMS.medkit.takes);
    out.moved = [hp(), (R.kitOf(s(), me).am.medkit || [0])[0]];
    s().pos[me] = { ...s().pos[me], x: ox / LY.W };
    /* on a teammate too: a step of mine puts it away */
    s().hang.l4p = { ...s().hang.l4p, [mate]: { hp: 1, at: 0 } };
    give("medkit");
    room.send({ t: "use", what: "medkit", ax: 1, ay: 0, face: 1, give: 1 });
    tick(1000);
    s().pos[me] = { ...s().pos[me], x: (ox + 20) / LY.W };
    for (let t = 0; t < ARMS.medkit.takes; t += 100) {
      s().pos[mate] = { ...s().pos[mate], x: (ox + 60) / LY.W, y: oy / LY.H };
      tick(100);
    }
    out.mateMoved = [R.l4Hp(s(), mate), (R.kitOf(s(), me).am.medkit || [0])[0]];
    s().pos[me] = { ...s().pos[me], x: ox / LY.W };
    /* an adrenaline shot's clock stops in a rest */
    give("adrenaline");
    room.send({ t: "use", what: "adrenaline", ax: 1, ay: 0, face: 1 });
    const fast = () => ((s().hang.l4ad || {})[me] || 0) > window.__now;
    tick(ARMS.adrenaline.ms / 2);
    s().hang.l4 = { ...s().hang.l4, wait: { r: 99, v: {} } };
    tick(ARMS.adrenaline.ms);
    const inRest2 = fast();
    s().hang.l4 = { ...s().hang.l4, wait: null };
    tick(ARMS.adrenaline.ms / 2 - 500);
    const still = fast();
    tick(1000);
    out.ad = [inRest2, still, fast()];
    /* Double Points' clock stops in a rest too; a Sale's goes on (the owner's, Nov 30 04:18Z) */
    {
      const FOR = R.DROP.FOR,
        on = (k) => ((s().hang.l4on || {})[k] || 0) > window.__now;
      s().hang.l4on = {
        double: window.__now + FOR,
        sale: window.__now + FOR,
      };
      tick(FOR / 2);
      s().hang.l4 = { ...s().hang.l4, wait: { r: 99, v: {} } };
      tick(FOR);
      const rest = [on("double"), on("sale")];
      s().hang.l4 = { ...s().hang.l4, wait: null };
      tick(FOR / 2 - 1000);
      const after = on("double");
      tick(2000);
      out.drops = [...rest, after, on("double")];
    }
    /* the M1 Garand reloads only when its clip is empty */
    const gk = R.kitOf(s(), me);
    s().hang.l4a = {
      ...s().hang.l4a,
      [me]: {
        ...gk,
        sl: [gk.sl[0], "garand", ...gk.sl.slice(2)],
        am: { ...gk.am, garand: [3, 40] },
        rl: 0,
        rw: "",
      },
    };
    s().pos[me] = { ...s().pos[me], w: "garand" };
    out.garand = [R.l4Reload(s(), { id: me, w: "garand" }, window.__now)];
    s().hang.l4a[me] = {
      ...R.kitOf(s(), me),
      am: { ...R.kitOf(s(), me).am, garand: [0, 40] },
    };
    out.garand.push(R.l4Reload(s(), { id: me, w: "garand" }, window.__now));
    out.guns = Object.fromEntries(
      ["smg", "p90", "mp7", "drifle", "garand", "ak", "fal"].map((w) => [
        w,
        { dmg: ARMS[w].dmg, pierce: ARMS[w].pierce || 0, cool: ARMS[w].cool },
      ]),
    );
    /* throwables are items (the owner's, Nov 29 03:24Z): one of a kind at a time, up to ARMS.grenade.most; another
       kind takes their place */
    const tk = R.kitOf(s(), me);
    s().hang.l4a = { ...s().hang.l4a, [me]: { ...tk, g: 0, gt: "" } };
    const tg = [];
    for (let i = 0; i < 5; i++) tg.push(R.give(s(), me, "grenade", "knife"));
    const tg1 = { ...R.kitOf(s(), me) };
    R.give(s(), me, "molotov", "knife");
    const tg2 = R.kitOf(s(), me);
    out.throws = [tg, tg1.g, tg1.gt, tg2.g, tg2.gt, ARMS.grenade.most];
    /* a computer's throw lands at the mouse (the owner's, Nov 29 03:41Z): 120 px right of my feet */
    s().pos[me] = { ...s().pos[me], w: "molotov" };
    s().shots = [];
    room.send({
      t: "use",
      what: "molotov",
      ax: 1,
      ay: 0,
      face: 1,
      to: [120 / LY.W, 0],
    });
    const sh = (s().shots || []).slice(-1)[0];
    out.thrown = sh ? (sh.vx * LY.W * (sh.end - sh.tb)) / 1000 : null;
    /* the grenade launcher's round too (the owner's, Nov 29 20:06Z): to the mouse 300 px out, bursting there; never past
       its range (ARMS.glauncher.far) */
    const lk = R.kitOf(s(), me),
      lob = (x, share = x / LY.W) => {
        s().hang.l4a = {
          ...s().hang.l4a,
          [me]: {
            ...lk,
            sl: [lk.sl[0], "glauncher", ...lk.sl.slice(2)],
            am: { ...lk.am, glauncher: [1, 6] },
            u: {},
          },
        };
        s().pos[me] = { ...s().pos[me], w: "glauncher" };
        s().shots = [];
        room.send({
          t: "use",
          what: "glauncher",
          ax: 1,
          ay: 0,
          face: 1,
          to: [share, 0],
        });
        const r = (s().shots || []).slice(-1)[0];
        return r ? [(r.vx * LY.W * (r.end - r.tb)) / 1000, r.vy] : null;
      };
    out.lobbed = [
      lob(300),
      lob(5000),
      ARMS.glauncher.far,
      lob(0),
      lob(0, 1e308),
    ];
    /* the pump loads shell by shell (the owner's, Nov 29 03:24Z): one more each wait, on till full; a shot stops it */
    const pk = R.kitOf(s(), me);
    s().hang.l4a = {
      ...s().hang.l4a,
      [me]: {
        ...pk,
        sl: [pk.sl[0], pk.sl[1], "shotgun", ...pk.sl.slice(3)],
        am: { ...pk.am, shotgun: [2, 20] },
        rl: 0,
        rw: "",
        u: {},
      },
    };
    s().pos[me] = { ...s().pos[me], w: "shotgun" };
    R.l4Reload(s(), { id: me, w: "shotgun" }, window.__now);
    const one = R.kitOf(s(), me).rt;
    tick(one + 100);
    const sh1 = R.kitOf(s(), me).am.shotgun[0];
    tick(one);
    const sh2 = R.kitOf(s(), me).am.shotgun[0];
    room.send({ t: "use", what: "shotgun", ax: 1, ay: 0, face: 1 });
    const cut = R.kitOf(s(), me).rw;
    tick(one * 2);
    out.shell = [sh1, sh2, cut, R.kitOf(s(), me).am.shotgun[0]];
    /* a zombie's points times teamOf^DIRECTOR.TEAM in fives, the rest kept (the owner's, Nov 29 03:45Z); the prices
       rise with the points earned a duck, never fall (03:32Z) */
    const ps = JSON.parse(JSON.stringify(s()));
    ps.hang.l4pt = { [me]: 0 };
    ps.hang.l4pc = {};
    ps.hang.l4ern = null;
    ps.seat = [me]; // (just me: the computer duck is a teammate too)
    R.zPts(ps, me, 10);
    const solo = R.ptsOf(ps, me);
    ps.players.zz = { ...ps.players[me], name: "Z2" };
    ps.pos.zz = { ...ps.pos[me] };
    ps.seat.push("zz");
    const two = [];
    for (let i = 0; i < 3; i++) {
      const b0 = R.ptsOf(ps, me);
      R.zPts(ps, me, 10);
      two.push(R.ptsOf(ps, me) - b0);
    }
    const up = R.priceUp(ps);
    for (let i = 0; i < 4; i++) {
      ps.players["zz" + i] = { ...ps.players[me] };
      ps.pos["zz" + i] = { ...ps.pos[me] };
      ps.seat.push("zz" + i);
    }
    R.zPts(ps, me, 5);
    out.pts = [solo, two, up, R.priceUp(ps), ps.hang.l4ern.n];
    /* the director: one duck's share */
    const st = JSON.parse(JSON.stringify(s())),
      mine = () => D.ducks(st).find((d) => d.id === me);
    st.hang.l4p[me] = { hp: R.maxHp(st, me), at: 0 };
    const kit = R.kitOf(st, me);
    st.hang.l4a[me] = {
      ...kit,
      sl: ["", "ppk", "", ""],
      am: { ppk: AM.fullAmmo("ppk") },
    };
    out.ppk = mine().share;
    st.hang.l4a[me] = { ...kit, sl: ["", "", "", ""], am: {} };
    out.none = mine().share;
    st.hang.l4a[me] = {
      ...kit,
      sl: ["", "m14", "ak", ""],
      am: { m14: AM.fullAmmo("m14"), ak: AM.fullAmmo("ak") },
    };
    out.rich = mine().share;
    st.hang.l4p[me] = { hp: R.maxHp(st, me) * 0.2, at: 0 };
    out.weak = mine().share;
    const none = { seat: [], players: {}, pos: {}, hang: {} }; // (no duck to read: one duck's)
    out.z = [1, 2, 99].map((r) => D.zombiesFor(none, r));
    out.spike = D.spikeOk(st);
    out.D = DIRECTOR;
    window.__fake = false;
    /* a grenade's own blast takes the painkillers' HP first, like a hit */
    const self = R.hpTo({ hp: 3, pk: { n: 2, t: 0 } }, 2);
    out.self = [
      self.hp,
      self.pk && self.pk.n,
      R.hpTo({ hp: 3, pk: { n: 1, t: 0 } }, 1).pk,
    ];
    return out;
  });
  await b.close();
  noErrors(errs);
  if (process.env.SHOW) console.log(JSON.stringify(got));
  const bad = (m) => fail("items: " + m + " " + JSON.stringify(got));
  const D = got.D;
  if (got.full[0] !== got.full[1] || got.spent !== 0)
    bad("Painkillers: full HP at once, one used");
  if (Math.abs(got.faded - 2) > 0.05) bad("it fades one HP a fade");
  if (got.rested !== 0 || got.waited !== 0 || !(got.again > 0))
    bad("in a rest, the fade waits, then goes on");
  if (
    !(got.claw[0] >= 0.6) ||
    !(got.claw[1] >= 0.6 * D.REST_CLAW - 0.01) ||
    !(got.claw[1] <= D.REST_CLAW + 0.01)
  )
    bad("in a rest, a swipe does REST_CLAW of its damage");
  if (!got.flew || !got.lit || !got.ground || got.boom)
    bad("a Molotov breaks, lights the zombie and the ground, no blast");
  if (!got.cloud || got.smoke[0] !== 0 || !(got.smoke[1] > 0))
    bad("a smoke grenade's cloud: no swipe at a duck in it");
  if (got.gave[0] !== 1 || !(got.gave[1] > 1) || got.gave[2] !== 1)
    bad(
      "the right button: a bandage on the teammate I aim at, once its time is up",
    );
  if (
    got.medkit[0] !== 1 ||
    got.medkit[1] !== 1 ||
    got.medkit[2] !== 3 ||
    got.medkit[3] !== 0
  )
    bad("a medkit heals once its time is up, and it's used");
  if (got.mateMoved[0] !== 1 || got.mateMoved[1] !== 1)
    bad("a step while my medkit works on a teammate: put away, not used");
  if (got.moved[0] !== 1 || got.moved[1] !== 1)
    bad("a step while the medkit works: put away, not used");
  if (!got.ad[0] || !got.ad[1] || got.ad[2])
    bad("an adrenaline shot's clock stops in a rest");
  if (JSON.stringify(got.drops) !== "[true,false,true,false]")
    bad("Double Points' clock stops in a rest, a Sale's goes on");
  if (got.garand[0] || !got.garand[1])
    bad("the M1 Garand reloads only when it's empty");
  const g = got.guns;
  if (
    !(g.p90.dmg[1] < g.smg.dmg[1]) ||
    !(g.mp7.dmg[1] < g.smg.dmg[1]) ||
    g.p90.pierce ||
    g.mp7.pierce ||
    !(g.p90.cool < 80)
  )
    bad("the P90 and the MP7: under 9mm, fast, nothing through");
  if (!(g.drifle.pierce > 1)) bad("the double rifle's shots go through");
  if (!(g.fal.cool > g.ak.cool) || !(g.fal.dmg[1] > g.ak.dmg[1]))
    bad("the FAL: slower than the AK-47, harder hits");
  if (Math.abs(got.ppk - Math.max(D.SHARE[0], 1)) > 0.01)
    bad("full health and a full PPK: share 1");
  if (got.none !== D.SHARE[0]) bad("no guns: the floor");
  if (!(got.rich > got.ppk) || got.rich > D.SHARE[1])
    bad("more firepower: more share, kept to the top");
  if (!(got.weak < got.rich)) bad("less health: less share");
  if (
    got.z[0] !== D.Z.FIRST ||
    got.z[1] !== D.Z.FIRST + D.Z.STEP ||
    got.z[2] !== D.Z.MOST
  )
    bad("zombies per duck: FIRST, +STEP a round, up to MOST");
  if (got.spike) bad("no spike while a duck is weak");
  if (got.self[0] !== 2 || got.self[1] !== 1 || got.self[2] !== null)
    bad("a loss of HP takes the painkillers' HP first");
  const [tg, g1, gt1, g2, gt2, most] = got.throws;
  if (
    tg.filter(Boolean).length !== most ||
    g1 !== most ||
    gt1 !== "grenade" ||
    g2 !== 1 ||
    gt2 !== "molotov"
  )
    bad("throwables: up to most of one kind, another kind takes their place");
  if (!(Math.abs(got.thrown - 120) < 1)) bad("a throw lands at the mouse");
  const [l1, l2, lfar, l0, lhuge] = got.lobbed || [];
  if (
    !l1 ||
    !l2 ||
    !l0 ||
    !Number.isFinite(l0[0]) || // (the mouse on my feet: its full way, never NaN)
    !lhuge ||
    !Number.isFinite(lhuge[0]) || // (a spot no mouse can give, 1e308 shares: its full way too)
    Math.abs(l1[0] - 300) > 1 ||
    Math.abs(l2[0] - lfar) > 1 ||
    l1[1] ||
    l2[1]
  )
    bad(
      "the grenade launcher's round to the mouse: " +
        JSON.stringify(got.lobbed),
    );
  if (got.shell[0] !== 3 || got.shell[1] !== 4 || got.shell[2] !== "")
    bad("shell by shell: +1 a wait, a shot stops it");
  const [solo, two, up, up2, earnedN] = got.pts;
  if (solo !== 10 || two.join() !== "10,15,15")
    bad("points: times teamOf^TEAM, in fives, the rest kept");
  if (
    Math.abs(up - (1 + 50 / 2 / D.PRICE_D)) > 1e-3 ||
    up2 < up ||
    !(earnedN > 50)
  )
    bad("prices: up with points earned a duck, never down");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
