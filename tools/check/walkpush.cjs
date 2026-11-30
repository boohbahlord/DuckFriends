/* I want ducks walking into each other checked (the owner's, Nov 29 23:08Z, cmsg_01LTpp6fzv8sfYUR5KoHADKt8ccL6FMLyVJWvbjkqYgpUL;
   push.js walkPush, world.js and game.js walk, boardfire.js walkShove):
   1. a 110% duck walking into a 100% one pushes it 10% of its step; even, or into the lighter one, nothing; on an
      adrenaline shot a 100% duck pushes a 100% one 25%; a held LMG's dead weight makes a duck harder to push, never
      better at pushing;
   2. on Downpour, my 110% duck walking east into a 100% one goes on at a tenth of its walk, and says how far it pushed
      it; into one its own size it stops, as before;
   3. on Who's the Lord?'s board the same;
   4. the host moves the pushed duck that far on its feet (kb f), so its own screen takes it; a push sent by a duck
      too light for it, from far away, with no walk of its own or away from it moves nothing;
   5. pushing one duck, then another the next step, then stopping moves both; Duncelation's dunce can't be walked
      off the podium.
   Run: node tools/check/run.mjs walkpush */
const { fail, noErrors, fakedPage } = require("./lib.cjs");
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;
(async () => {
  const { b, p, errs } = await fakedPage();
  const math = await p.evaluate(async () => {
    const P = await import("./js/push.js");
    const s = (sa, sb, more = {}) => ({
      options: { mode: "l4dd" },
      players: { a: { duck: { scale: sa } }, b: { duck: { scale: sb } } },
      pos: { a: { x: 0, y: 0 }, b: { x: 0, y: 0, w: more.w } },
      hang: { l4ad: more.ad ? { a: 2000 } : {} },
    });
    return {
      big: P.walkPush(s(110, 100), "a", "b", 1000),
      even: P.walkPush(s(100, 100), "a", "b", 1000),
      light: P.walkPush(s(100, 110), "a", "b", 1000),
      adren: P.walkPush(s(100, 100, { ad: 1 }), "a", "b", 1000),
      worn: P.walkPush(s(100, 100, { ad: 1 }), "a", "b", 3000),
      lmgHeld: P.walkPush(s(110, 100, { w: "lmg" }), "a", "b", 1000),
      lmgPushes: P.walkPush(
        { ...s(100, 100), pos: { a: { w: "lmg" }, b: {} } },
        "a",
        "b",
        1000,
      ), // (its own LMG adds nothing to its push)
    };
  });
  /* who can't be walked back: Duncelation's defender on the podium, an attorney on their side; a juror can */
  const holds = await p.evaluate(async () => {
    const { walkHolds } = await import("./js/actplay.js");
    const s = (mode, phase, more) => ({
      options: { mode },
      phase,
      players: { zz: {}, yy: {} },
      pos: { zz: { x: 0.5, y: 0.5 }, yy: { x: 0.4, y: 0.5 } },
      done: {},
      lock: {},
      seat: ["zz", "yy"],
      ...more,
    });
    return {
      dunce: walkHolds(
        s("dunce", "dunced", { dn: { cur: { def: "zz" } } }),
        "zz",
        1000,
      ),
      juror: walkHolds(
        s("dunce", "dunced", { dn: { cur: { def: "zz" } } }),
        "yy",
        1000,
      ),
    };
  });
  console.log("holds " + JSON.stringify(holds));
  if (holds.dunce !== true || holds.juror !== false)
    fail(
      "the dunce can be walked off the podium, or a juror can't be: " +
        JSON.stringify(holds),
    );
  console.log(JSON.stringify(math));
  if (!near(math.big, 0.1)) fail("110% into 100% isn't 10%: " + math.big);
  if (math.even !== 0 || math.light !== 0)
    fail("an even or lighter push moves it: " + JSON.stringify(math));
  if (!near(math.adren, 0.25) || math.worn !== 0)
    fail("adrenaline's push isn't 25% while it lasts: " + JSON.stringify(math));
  if (math.lmgHeld !== 0 || math.lmgPushes !== 0)
    fail(
      "an LMG's dead weight isn't only for being pushed: " +
        JSON.stringify(math),
    );

  /* 2 and 4: Downpour */
  const hang = await p.evaluate(async () => {
    const r = (await import("./js/net.js")).createLocalRoom({
      name: "W",
      test: true,
      computers: 0,
    });
    window._r = r;
    r.send({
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
    (await import("./js/router.js")).go("lobby", r);
    r.send({ t: "start" });
    return !!r.state;
  });
  if (!hang) fail("no room");
  await p.waitForTimeout(6000);
  const walk = await p.evaluate(async () => {
    const G = await import("./js/game.js"),
      L = await import("./js/hangout/layout.js"),
      r = window._r,
      s = r.state,
      at = s.pos[r.me];
    /* a clear strip east of my duck */
    let x0 = at.x * L.W,
      y0 = at.y * L.H;
    const clear = (x, y) => {
      for (let d = -40; d <= 140; d += 4)
        if (!L.standable(x + d, y, 0, L.STEP, [x + d - 4, y])) return false;
      return true;
    };
    search: for (let dy = 0; dy < 400; dy += 10)
      for (const sy of [1, -1])
        for (let dx = 0; dx < 400; dx += 10)
          if (clear(x0 + dx, y0 + sy * dy)) {
            x0 += dx;
            y0 += sy * dy;
            break search;
          }
    const run = (mine) => {
      s.players[r.me].duck = { ...s.players[r.me].duck, scale: mine };
      s.players.zz = { id: "zz", name: "Z", duck: { scale: 100 } };
      if (!s.seat.includes("zz")) s.seat.push("zz");
      s.pos.zz = { x: (x0 + 70) / L.W, y: y0 / L.H, z: 0, j: 0 };
      const me = { x: x0 / L.W, y: y0 / L.H, z: 0, b: 0, j: 0, vz: null };
      let pushed = 0,
        gap = null,
        last = 0,
        tail = 0;
      for (let n = 0; n < 120; n++) {
        const x = me.x,
          ev = G.world.step(me, 1, 0, false, 1 / 60, performance.now());
        if (ev.push && ev.push.id === "zz") {
          pushed += ev.push.x;
          gap = gap || [s.pos.zz.x - me.x];
          s.pos.zz = { ...s.pos.zz, x: s.pos.zz.x + ev.push.x }; // (as the host moves it)
        }
        last = (me.x - x) * L.W;
        if (n >= 100) tail += last;
      }
      if (gap) gap.push(s.pos.zz.x - me.x);
      return {
        pushed: pushed * L.W,
        tail: tail / 20,
        x: me.x * L.W - x0,
        gap: gap && gap.map((g) => g * L.W),
      };
    };
    const free = (() => {
      s.players[r.me].duck = { ...s.players[r.me].duck, scale: 110 }; // (the 110% duck, on the same strip, nobody there)
      const me = {
        x: x0 / L.W,
        y: y0 / L.H,
        z: 0,
        b: 0,
        j: 0,
        vz: null,
      };
      delete s.pos.zz;
      s.seat = s.seat.filter((id) => id !== "zz");
      const x = me.x;
      G.world.step(me, 1, 0, false, 1 / 60, performance.now());
      return (me.x - x) * L.W;
    })();
    const big = run(110),
      even = run(100);
    /* the host: my push comes in with my move */
    const send = (scale, pu, walked = 6) => {
      r.state.players[r.me].duck = { ...r.state.players[r.me].duck, scale };
      r.state.pos[r.me] = {
        ...r.state.pos[r.me],
        x: (x0 - walked) / L.W,
        y: y0 / L.H,
      }; // (where my duck was: it walked 6 px into it)
      r.state.players.zz = { id: "zz", name: "Z", duck: { scale: 100 } };
      if (!r.state.seat.includes("zz")) r.state.seat.push("zz");
      r.state.pos.zz = { x: (x0 + 30) / L.W, y: y0 / L.H, z: 0, j: 0 };
      const z0 = r.state.pos.zz.x;
      r.send({ t: "move", x: x0 / L.W, y: y0 / L.H, j: 0, z: 0, b: 0, pu });
      const q = r.state.pos.zz;
      return { dx: (q.x - z0) * L.W, f: q.kb && q.kb.f };
    };
    const host = {
      big: send(110, ["zz", 6 / L.W, 0]),
      even: send(100, ["zz", 6 / L.W, 0]),
      stood: send(110, ["zz", 6 / L.W, 0], 0), // (a push with no walk of its own)
      back: send(110, ["zz", -6 / L.W, 0]), // (away from it)
      far: (() => {
        r.state.pos.zz = { x: (x0 + 300) / L.W, y: y0 / L.H, z: 0, j: 0 };
        return 0;
      })(),
    };
    {
      r.state.players[r.me].duck = {
        ...r.state.players[r.me].duck,
        scale: 110,
      };
      r.state.pos.zz = { x: x0 / L.W + 0.2, y: y0 / L.H, z: 0, j: 0 };
      r.state.pos[r.me] = { ...r.state.pos[r.me], x: (x0 - 6) / L.W };
      const z0 = r.state.pos.zz.x;
      r.send({
        t: "move",
        x: x0 / L.W,
        y: y0 / L.H,
        j: 0,
        z: 0,
        b: 0,
        pu: ["zz", 6 / L.W, 0],
      });
      host.far = (r.state.pos.zz.x - z0) * L.W;
    }
    return { free, big, even, host, at: [x0, y0] };
  });
  console.log(JSON.stringify(walk));
  const step = walk.free;
  if (!(step > 0))
    fail("my duck doesn't walk on Downpour: " + JSON.stringify(walk));
  if (!near(walk.big.tail, step * 0.1, 0.01))
    fail(
      "a 110% duck pushing a 100% one isn't at a tenth of its walk: " +
        JSON.stringify(walk),
    );
  if (!(walk.big.pushed > 0) || !near(walk.big.gap[0], walk.big.gap[1], 0.5))
    fail("it didn't say how far it pushed: " + JSON.stringify(walk)); // (the other one went all of it: they stay as far apart)
  if (walk.even.pushed || Math.abs(walk.even.tail) > 1e-6)
    fail(
      "into a duck its own size it isn't held back: " + JSON.stringify(walk),
    );
  if (!near(walk.host.big.dx, 6, 0.5) || walk.host.big.f !== 1)
    fail(
      "the host didn't move the pushed duck on its feet: " +
        JSON.stringify(walk.host),
    );
  if (
    Math.abs(walk.host.even.dx) > 0.01 ||
    Math.abs(walk.host.far) > 0.01 ||
    Math.abs(walk.host.stood.dx) > 0.01 ||
    Math.abs(walk.host.back.dx) > 0.01
  )
    fail(
      "a push too light, too far, with no walk or away from it moved it: " +
        JSON.stringify(walk.host),
    );
  /* 5: my duck pushes one duck, then another the next step, then stops: the host moves both (the first push goes
     from where my duck stood before the second step, so the second has a walk of its own behind it) */
  const two = await p.evaluate(async ([x0, y0]) => {
    const G = await import("./js/game.js"),
      L = await import("./js/hangout/layout.js"),
      { now } = await import("./js/clock.js"),
      r = window._r,
      s = r.state;
    s.players[r.me].duck = { ...s.players[r.me].duck, scale: 110 };
    for (const id of ["zz", "yy"]) {
      s.players[id] = { id, name: id, duck: { scale: 100 } };
      if (!s.seat.includes(id)) s.seat.push(id);
    }
    delete s.pos.yy;
    /* where a step east first pushes zz, then where a step north first pushes yy */
    const touch = (id, from, ax, ay) => {
      const me = { x: from[0], y: from[1], z: 0, b: 0, j: 0, vz: null };
      for (let n = 0; n < 200; n++) {
        const was = [me.x, me.y],
          ev = G.world.step(me, ax, ay, false, 1 / 60, performance.now());
        if (ev.push && ev.push.id === id) return was;
      }
      return null;
    };
    s.pos.zz = { x: (x0 + 70) / L.W, y: y0 / L.H, z: 0, j: 0 };
    const c = touch("zz", [x0 / L.W, y0 / L.H], 1, 0);
    if (!c) return "no east touch";
    s.pos.yy = { x: c[0], y: c[1] - 70 / L.H, z: 0, j: 0 };
    const n = touch("yy", c, 0, -1);
    if (!n) return "no north touch";
    s.pos.yy.y += c[1] - n[1]; // (touching it from where the east step ends)
    const z0 = s.pos.zz.x,
      y1 = s.pos.yy.y,
      key = (t, code) =>
        dispatchEvent(new KeyboardEvent(t, { code, key: code }));
    s.pos[r.me] = { ...s.pos[r.me], x: c[0], y: c[1], z: 0, j: 0 };
    Object.assign(G.me, { x: c[0], y: c[1], z: 0, b: 0, j: 0, vz: null });
    G.sendMove(true); // (just sent: the next steps' sends wait)
    key("keydown", "KeyD");
    G.step(1 / 60, now());
    key("keyup", "KeyD");
    key("keydown", "KeyW");
    G.step(1 / 60, now());
    key("keyup", "KeyW");
    await new Promise((ok) => setTimeout(ok, 400)); // (stopped: the last push goes with the next send)
    return {
      zz: (r.state.pos.zz.x - z0) * L.W,
      yy: (y1 - r.state.pos.yy.y) * L.H,
    };
  }, walk.at);
  console.log("two " + JSON.stringify(two));
  if (!(two.zz > 0) || !(two.yy > 0))
    fail(
      "pushing one duck then another, then stopping, didn't move both: " +
        JSON.stringify(two),
    );
  /* 3: the board (Who's the Lord?), my duck walked east with the D key into another duck */
  await p.goto(require("./lib.cjs").url);
  await p.waitForTimeout(1500);
  await p.evaluate(async () => {
    const r = (await import("./js/net.js")).createLocalRoom({
      name: "B",
      test: true,
      computers: 0,
    });
    window._r = r;
    r.send({
      t: "options",
      options: { modePick: "host", mode: "aod", botWait: 1 },
    });
    (await import("./js/router.js")).go("lobby", r);
    r.send({ t: "start" });
    for (let i = 0; i < 300 && r.state.phase !== "submit"; i++)
      await new Promise((ok) => setTimeout(ok, 100));
    r.send({ t: "submit", text: "Ducks can fly" });
    const { boardPhases } = await import("./js/rules.js");
    for (
      let i = 0;
      i < 300 && !boardPhases(r.state).includes(r.state.phase);
      i++
    )
      await new Promise((ok) => setTimeout(ok, 100));
  });
  await p.waitForTimeout(2500);
  const board = [];
  for (const mine of [110, 100]) {
    await p.evaluate(async (mine) => {
      await import("./js/game.js").then((G) => {
        const r = window._r,
          s = r.state;
        s.players[r.me].duck = { ...s.players[r.me].duck, scale: mine };
        s.players.zz = {
          ...s.players[r.me],
          id: "zz",
          name: "Z",
          duck: { ...s.players[r.me].duck, scale: 100 },
        };
        if (!s.seat.includes("zz")) s.seat.push("zz");
        s.pos.zz = { x: 0.5, y: 0.5, j: 0 };
        G.me.x = 0.42;
        G.me.y = 0.5;
      });
    }, mine);
    await p.waitForTimeout(300);
    await p.keyboard.down("KeyD");
    await p.waitForTimeout(2500);
    await p.keyboard.up("KeyD");
    await p.waitForTimeout(300);
    board.push(
      await p.evaluate(async () => {
        const G = await import("./js/game.js"),
          s = window._r.state;
        return [
          +(s.pos.zz.x - 0.5).toFixed(4),
          +(s.pos.zz.x - G.me.x).toFixed(4),
        ];
      }),
    );
  }
  /* 4: a 110% duck pushes mine: my own screen takes the host's word for where it went */
  const mineGo = await p.evaluate(async () => {
    const G = await import("./js/game.js"),
      r = window._r,
      s = r.state;
    s.players[r.me].duck = { ...s.players[r.me].duck, scale: 100 };
    s.players.zz.duck = { ...s.players.zz.duck, scale: 110 };
    s.pos.zz = { x: 0.36, y: 0.5, j: 0 }; // (just apart; it walks 0.01 on)
    G.me.x = 0.45;
    G.me.y = 0.5;
    r.send({ t: "move", x: 0.45, y: 0.5, j: 0 });
    r.send({ t: "move", id: "zz", x: 0.37, y: 0.5, j: 0, pu: [r.me, 0.01, 0] });
    await new Promise((ok) => setTimeout(ok, 400));
    return [
      +(r.state.pos[r.me].x - 0.45).toFixed(4),
      +(G.me.x - 0.45).toFixed(4),
    ];
  });
  board.push(mineGo);
  console.log("board " + JSON.stringify(board));
  if (!near(mineGo[0], 0.01, 1e-4) || !near(mineGo[1], mineGo[0], 1e-4))
    fail(
      "my own screen didn't take the push the host gave my duck: " +
        JSON.stringify(mineGo),
    );
  const [[bigGo], [evenGo]] = board;
  if (!(bigGo > 0.005))
    fail(
      "on the board a 110% duck didn't push a 100% one: " +
        JSON.stringify(board),
    );
  if (Math.abs(evenGo) > 1e-4)
    fail(
      "on the board a duck pushed one its own size: " + JSON.stringify(board),
    );
  noErrors(errs);
  await b.close();
})().catch((e) => {
  fail("walkpush check crashed: " + e);
  process.exit(1);
});
