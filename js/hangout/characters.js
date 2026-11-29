/* ---------- Duck Cabin's characters on the map: the host's rule and every screen's part ----------
   The rule runs the brains (npc.js) on the host's heartbeat and takes a player's { t: 'hang', k: 'npc', who, do }.
   Every screen draws each character where its walk has got to (no messages while it walks), hops it up onto a couch
   or a table, shows its words in a bubble over it, lets E pet a cat that likes it, and plays the swipes and purrs
   (s.hang.npcFx). Their words also go in the chat (npc.js). Doors open for them (doors.js addOpeners).
   Justin (justin.js) is a duck: E talks to him (or revives him), his gun shows while he's after someone, a hotdog when
   he eats, a glass when he drinks, the zebra cake (the Zebra cake special) when he's caught it; bullets and daggers knock him down (rules.js asks targets and hit), and so does
   kill @Justin. The shadow duck (shadowduck.js) fades in and out (its record's o) with a whoosh, and whooshes away when
   it gets Justin (it fades). */
import { BULLET, ZEBRA } from "../gunart.js";
import { clawMark } from "../claw.js";
import { speak } from "../voices.js";
import { rule, activity } from "./registry.js";
import { npcTick, npcAct, npcHit, npcAt, BRAINS } from "./npc.js";
import { inCabin, sortY, W, H } from "./layout.js";
import { addOpeners } from "./doors.js";
import {
  catSVG,
  CATS,
  justinSVG,
  shadowSVG,
  glassSVG,
  JUSTIN,
} from "./npcart.js";
import { heldHTML, pressFX } from "../specials.js";
import { now as clockNow } from "../clock.js";
import { nameHTML } from "../name.js";
import { seen, npcMuted } from "../npcs.js";
import { play, loop, setListener } from "./sounds.js";
import "./cats.js";
import "./justin.js";
import "./shadowduck.js";
import { hitWounds, WOUND_BREEDS, goreFree, woundLook } from "../wounds.js";
import { poolHTML, warmPool } from "../bloodpool.js";
import { critOf, armOfShot } from "../guns.js";
import { pxSVG, rasterReady, pixelOn } from "../pixel.js";
import { hashText } from "../pxdom.js";
import { popHP } from "../hpmeter.js";
import { fxHitAt } from "../fx.js";
import { vibrate, hitPx, HIT } from "../fxmotion.js";

const PETS = { annabelle: "Pet Annabelle", bubbles: "Pet Bubbles" }; // who E can pet (Oreo and Opal won't have it)
const DUCK = 64,
  FADE = 1500,
  SEEN = 0.4; // (the shadow duck at its most: the owner wants it well see-through)
const feetOf = (svg) =>
  ((v) => (DUCK * (v[1] + v[3] - 10)) / 120)(
    svg
      .match(/viewBox="([^"]+)"/)[1]
      .split(" ")
      .map(Number),
  ); // a duck's drawing: 64 px wide, its feet this far down (Justin's glasses make it taller)
const boxOf = (svg) =>
  svg
    .match(/viewBox="([^"]+)"/)[1]
    .split(" ")
    .map(Number); // (a drawing's viewBox: x, y, w, h)
const REACH = 110,
  SAY = 4500,
  HOP = 320;
const MEOWS = /^(M|Mew|Mrr)/;

rule("npc", {
  tick: (s, now) => npcTick(s, now),
  act: (s, a, now) =>
    a.do === "kill"
      ? !!(s.options || {}).fun && npcHit(s, String(a.who), a.id, now)
      : npcAct(s, a, now), // (kill @Justin, from anywhere)
  /* who a bullet or a dagger can knock down: Justin, while he's up; a thrown chair (the Chair special) can also hit
     the shadow duck while it shows */
  targets(s, now, k) {
    const npc = (s.hang || {}).npc || {},
      r = npc.justin,
      p = r && r.a !== "dead" && npcAt(r, now),
      sd = npc.shadow,
      q = k === "chair" && sd && sd.o && sd.o.v && npcAt(sd, now);
    return [
      ...(p ? [{ id: "justin", x: p.x, y: p.y, z: p.z }] : []),
      ...(q ? [{ id: "shadow", x: q.x, y: q.y, z: q.z }] : []),
    ];
  },
  hit(s, id, by, now, w, dr) {
    const got = npcHit(s, id, by, now);
    if (got && id === "justin") justinWounded(s, w, now, dr);
    if (got && id === "shadow") {
      s.shkN = (s.shkN || 0) + 1;
      s.shk = [...(s.shk || []).slice(-9), { n: s.shkN, by }];
    } // (the Invisible duck's unlock counts these: unlocks.js)
    return got;
  },
});
/* Justin knocked down by a duck's hit: Dead Ducks Arcade's hit feel on him too (the owner's, Nov 19 01:34Z: "any NPC that
   can take damage"). The wound the weapon leaves (wounds.js; his record's wc), now and then a crit that blows his head
   off with a CRIT over him (guns.js critOf, the pcrit fx, as a duck's), and hit, the hits he took, so every screen bleeds him
   and shows "−1 HP" once for each (draw below). Both go when he's up again (justin.js revive) */
function justinWounded(s, w, now, dr) {
  const r = s.hang.npc.justin,
    p = r && npcAt(r, now);
  if (!r) return;
  const crit = Math.random() < critOf(armOfShot(w), dr), // (w can be a shot's kind: an arrow is the bow's, dr its draw)
    wc = hitWounds(r.wc, w, WOUND_BREEDS.justin, {
      head: crit,
      dead: true,
      look: JUSTIN,
    });
  s.hang.npc = { ...s.hang.npc, justin: { ...r, wc, hit: (r.hit || 0) + 1 } };
  if (crit && p) {
    s.fxN = (s.fxN || 0) + 1;
    s.fx = [
      ...(s.fx || []).slice(-19),
      {
        n: s.fxN,
        kind: "pcrit",
        who: ["justin"],
        t: now,
        x: +(p.x / W).toFixed(4),
        y: +(p.y / H).toFixed(4),
        hz: Math.round(p.z || 0),
      },
    ];
  }
}
/* doors open for whoever walks through */
addOpeners((s) => {
  const t = clockNow(),
    out = [];
  for (const r of Object.values((s.hang || {}).npc || {})) {
    const p = npcAt(r, t);
    if (p) out.push([p.x, p.y]);
  }
  return out;
});

/* ---------- every screen ---------- */
const shown = new Map(); // id → { el, body, say, x, y, z, pose, f, hopFrom, hopAt, sayN, dist }
let layer = null,
  fxl = null,
  lastFx = 0,
  lastLog = 0,
  mounted = false;
function make(id) {
  const el = document.createElement("div"),
    duck = BRAINS.get(id)?.kind === "duck";
  el.className = "hang-npc npc-" + id + (duck ? " duck" : "");
  const tag = duck && BRAINS.get(id).name; // (Justin's and the Butler's names under them: a player's name, game.js' own; the shadow duck has none)
  el.innerHTML =
    '<div class="hang-npc-say"></div><div class="hang-npc-body"></div>' +
    (tag
      ? `<span class="gduck-name hang-npc-name">${nameHTML(tag)}</span>`
      : "");
  layer.append(el);
  const body = el.querySelector(".hang-npc-body"),
    k = CATS[id] ? CATS[id].tall / 63 : 1; // (a cat's drawing: 100 × 80 units, its feet at 46, 74)
  const feet = duck ? feetOf(svgFor(id, "stand")) : 0,
    [fx, fy] = duck ? [DUCK / 2, feet] : [46 * k, 74 * k];
  body.style.left = (-fx).toFixed(1) + "px";
  body.style.top = (-fy).toFixed(1) + "px";
  body.style.transformOrigin = `${fx.toFixed(1)}px ${fy.toFixed(1)}px`;
  body.style.setProperty("--fy", fy.toFixed(1) + "px");
  const vb = duck ? boxOf(svgFor(id, "stand")) : [0, 0, 1, 0],
    head = (DUCK * -vb[1]) / vb[2]; // (a duck's drawing: room over its head for a hat, then the duck's own square, as a player's drawing)
  return {
    id,
    el,
    body,
    k,
    duck,
    fy,
    bh: (DUCK * vb[3]) / vb[2],
    nb: fy - head,
    tall: duck ? feet - 4 : 62 * k,
    say: el.querySelector(".hang-npc-say"),
    pose: "",
    looks: new Map(),
    dist: 0,
    sayN: 0,
  };
}
/* Justin hit (justinWounded): shaken by the HP he lost and once more as he goes down, a red blink, his blood, "−1 HP" */
function bleed(o, r, ctx, noGore) {
  const sc = ctx.world.sc,
    f = ctx.world.toScreen(o.x, o.y, o.z);
  vibrate(o.body, hitPx(1), true);
  o.body.animate(HIT, 320);
  popHP(o.el, -1, true);
  if (!noGore && !o.el.hidden && fxl)
    fxHitAt(
      f.left,
      f.top,
      o.bh * sc * 0.42,
      null,
      DUCK * sc,
      "small",
      JUSTIN.color,
    );
}
/* its drawing for its pose: each one made once and kept, so a walk only swaps two drawings back and forth */
function dress(id, o) {
  const [key, pose, step, dead, wc] = o.want || [];
  if (!key || key === o.pose) return;
  o.pose = key;
  let n = o.looks.get(key);
  if (!n) {
    const t = document.createElement("template");
    t.innerHTML = svgFor(id, pose, step, wc);
    n = [...t.content.childNodes];
    o.looks.set(key, n);
  }
  o.body.replaceChildren(...n);
  if (dead && o.dead === false) {
    o.el.classList.remove("hurt");
    void o.el.offsetWidth;
    o.el.classList.add("hurt");
  } // (knocked down: a red flash, as a player's duck)
  o.dead = !!dead;
  o.el.classList.toggle("dead", dead);
}
/* his gun: a ready-made picture 26 px wide (css .hang-npc-held.gun) times the board's scale (handSc: the scale his
   drawings were last made at), made while the game loads (warmJustin), never the first time he draws it */
const GUN = heldHTML("handgun", JUSTIN).replace(
  /<svg viewBox="0 0 (\S+) (\S+)"/,
  '<svg xmlns="http://www.w3.org/2000/svg" width="$1" height="$2" viewBox="0 0 $1 $2"',
);
let handSc = 1;
/* what's in Justin's hand: his gun, a glass */
const HAND = {
  gun: () =>
    `<span class="hang-npc-held gun">${pxSVG(GUN, 26 * handSc)}</span>`,
  drink: () => `<span class="hang-npc-held glass">${glassSVG()}</span>`,
  cake: () => `<span class="hang-npc-held cake"><i>${ZEBRA}</i></span>`, // (the Zebra cake special's, a bite at a time)
};
function svgFor(id, pose, step, wc = "") {
  const b = BRAINS.get(id);
  if (!b) return "";
  if (b.kind === "cat") return catSVG(id, { pose, step });
  if (id === "justin")
    return (
      justinSVG({
        size: DUCK,
        shadow: pose !== "dead",
        dead: pose === "dead",
        ...woundLook(wc), // (his wounds on his drawing, as every duck's)
      }) + (HAND[pose] ? HAND[pose]() : "")
    );
  if (b.svg) return b.svg(pose); // (a character that draws itself: the Butler)
  return shadowSVG({ size: DUCK });
}
/* Justin's pool of blood (bloodpool.js) at the size it shows (css .gduck-pool: 1.875 ducks wide), made while the game
   loads (warmJustin), so his fall never makes it mid-game */
const poolW = (sc) => DUCK * sc * 1.875;
let warmAt = 0;
function warmJustin(sc) {
  if (warmAt === sc || !pixelOn()) return;
  warmAt = sc;
  rasterReady("s" + hashText(GUN), GUN, 26 * sc, (26 * sc * 24) / 40); // (pxSVG's key)
  warmPool(poolW(sc));
}
/* a claw swipe over whoever got it (claw.js, as every claw), or a heart from a purr */
function burst(kind, x, y, ctx) {
  if (!fxl) return;
  const f = ctx.world.toScreen(x, y, 40);
  if (kind !== "purr") return clawMark(fxl, f.left, f.top, ctx.world.sc);
  const el = document.createElement("div");
  el.className = "hang-npc-heart";
  el.innerHTML = "♥";
  el.style.left = f.left.toFixed(1) + "px";
  el.style.top = f.top.toFixed(1) + "px";
  el.style.setProperty("--k", ctx.world.sc.toFixed(3));
  fxl.append(el);
  setTimeout(() => el.remove(), 1100);
}
/* Justin's shot: a bang, and a bullet from his gun to the duck (past it, if he missed) */
function shot(from, to, miss, ctx) {
  if (!from) return;
  play("gunshot", { x: from.x, y: from.y });
  if (!fxl) return;
  const Wd = ctx.world,
    a = Wd.toScreen(from.x, from.y, from.z + 34),
    b = Wd.toScreen(
      to.x + (miss ? 140 : 0),
      to.y - (miss ? 60 : 0),
      (to.z || 0) + 30,
    );
  const el = document.createElement("div");
  el.className = "bullet hang-npc-bullet";
  el.innerHTML = BULLET();
  el.style.setProperty(
    "--ang",
    Math.atan2(b.top - a.top, b.left - a.left).toFixed(3) + "rad",
  );
  el.style.left = a.left.toFixed(1) + "px";
  el.style.top = a.top.toFixed(1) + "px";
  fxl.append(el);
  requestAnimationFrame(() => {
    el.style.transition = "left .16s linear, top .16s linear, opacity .1s .16s";
    el.style.left = b.left.toFixed(1) + "px";
    el.style.top = b.top.toFixed(1) + "px";
    el.style.opacity = "0";
  });
  setTimeout(() => el.remove(), 500);
}
activity({
  id: "npc",
  mount(ctx) {
    setListener(() => ctx.world.at(ctx.me));
    layer = ctx.world.board.querySelector(".hang-props");
    fxl = ctx.world.board.querySelector(".fxl");
    shown.clear();
    lastFx = ((ctx.state().hang || {}).npcFx || []).reduce(
      (m, f) => Math.max(m, f.n),
      0,
    );
    lastLog = ctx.state().logN || 0;
    mounted = true;
  },
  unmount() {
    for (const o of shown.values()) o.el.remove();
    shown.clear();
    layer = fxl = null;
    mounted = false;
  },
  near(pos, ctx) {
    const recs = (ctx.state().hang || {}).npc || {},
      t = clockNow();
    let best = null;
    for (const id in PETS) {
      const o = shown.get(id) || npcAt(recs[id], t);
      if (!o || inCabin(o.x, o.y) !== pos.inside) continue;
      const d = Math.hypot(pos.x - o.x, pos.y - o.y);
      if (d < REACH && (!best || d < best.d))
        best = {
          label: PETS[id],
          d,
          act: () => ctx.send({ t: "hang", k: "npc", who: id, do: "pet" }),
        };
    }
    const j = recs.justin,
      o = j && j.a !== "gun" && (shown.get("justin") || npcAt(j, t)); // Justin: talk, or get him up again
    if (o && inCabin(o.x, o.y) === pos.inside) {
      const d = Math.hypot(pos.x - o.x, pos.y - o.y);
      if (d < REACH + 20 && (!best || d < best.d))
        best = {
          label: j.a === "dead" ? "Revive Justin" : "Talk to Justin",
          d,
          act: () =>
            ctx.send({ t: "hang", k: "npc", who: "justin", do: "talk" }),
        };
    }
    return best;
  },
  step(dt, now, ctx) {
    if (!mounted) return;
    const s = ctx.state(),
      recs = (s.hang || {}).npc || {};
    for (const id of Object.keys(recs)) {
      if (!BRAINS.has(id)) continue;
      const r = recs[id],
        p = npcAt(r, now);
      if (!p) continue;
      let o = shown.get(id);
      if (!o) {
        o = make(id);
        shown.set(id, o);
        o.x = p.x;
        o.y = p.y;
        o.z = p.z;
      }
      /* glide to where the walk says (a new walk starts where the old one was, so this is small) */
      const k = 1 - Math.exp(-dt / 0.08),
        ox = o.x,
        oy = o.y;
      if (Math.hypot(p.x - o.x, p.y - o.y) > 300) {
        o.x = p.x;
        o.y = p.y;
      } else {
        o.x += (p.x - o.x) * k;
        o.y += (p.y - o.y) * k;
      }
      o.dist += Math.hypot(o.x - ox, o.y - oy);
      if (Math.abs((o.zTo ?? o.z) - p.z) > 1) {
        o.hopFrom = o.z;
        o.zTo = p.z;
        o.hopAt = now;
      } // up onto (or down off) something: a hop
      if (o.hopAt !== undefined) {
        const u = Math.min(1, (now - o.hopAt) / HOP);
        o.z = o.hopFrom + (o.zTo - o.hopFrom) * u + Math.sin(Math.PI * u) * 26;
        if (u >= 1) {
          o.z = o.zTo;
          delete o.hopAt;
        }
      } else o.z = p.z;
      o.f = p.moving ? p.f : r.f || p.f;
      /* the pose: walking steps, or what the brain says (a swipe shows a moment) */
      let pose =
          (BRAINS.get(id).look && BRAINS.get(id).look(s, now)) ||
          r.a ||
          (p.moving ? "walk" : "stand"),
        step = 0; // (look: what a screen works out for itself, the Butler dealing)
      if (pose === "swipe" && now - r.w.t > 700) pose = "stand";
      if (o.duck) {
        if (!["dead", "gun", "drink", "deal", "cake"].includes(pose))
          pose = "stand";
        o.bob = p.moving ? Math.abs(Math.sin(o.dist / 14)) * 4 : 0;
      } // (a duck waddles: a little bob)
      else if (pose === "dead") pose = "loaf";
      if (pose === "walk") step = Math.floor(o.dist / 16) % 2 ? 1 : -1;
      const wc = id === "justin" ? r.wc || "" : "",
        shownWc = s.options && +s.options.noGore ? goreFree(wc) : wc; // (Gore off: only a knocked-off hat shows)
      o.want = [pose + step + shownWc, pose, step, r.a === "dead", shownWc];
      if (o.duck && o.hit !== r.hit) {
        if (r.hit && o.met) bleed(o, r, ctx, !!+(s.options || {}).noGore);
        o.hit = r.hit;
      } // (a duck's hit on Justin: he shakes, blinks, bleeds and "−1 HP" rises over him; not for hits from before I came)
      o.met = true;
      const pooled =
        o.duck && r.a === "dead" && !!r.hit && !+(s.options || {}).noGore;
      if (!!o.pool !== pooled) {
        if (pooled) {
          o.pool = document.createElement("span");
          o.pool.className = "gduck-pool hang-npc-pool";
          o.pool.setAttribute("aria-hidden", "true");
          o.pool.innerHTML = poolHTML(poolW(ctx.world.sc));
          o.el.prepend(o.pool);
        } else {
          o.pool.remove();
          o.pool = null;
        }
      } // (knocked down by a hit: a pool of blood spreads under him, as under any duck that died; gone when he's up)
      if (!o.el.hidden || !o.pose) dress(id, o); // (off the screen, its drawing waits till it's seen: draw())
      if (
        r.a === "eat" &&
        o.a !== "eat" &&
        o.seen &&
        inCabin(o.x, o.y) === ctx.world.inside
      ) {
        // a hotdog, at his beak
        const wrap = document.createElement("div");
        wrap.className = "spe-follow";
        wrap.append(
          ...pressFX(
            "hotdog",
            0,
            0,
            DUCK * ctx.world.sc,
            o.f < 0 ? -1 : 1,
            JUSTIN,
          ),
        );
        o.el.append(wrap);
        setTimeout(() => wrap.remove(), 2200);
        play("bite", { x: o.x, y: o.y });
      }
      if (r.a === "drink" && o.a !== "drink" && o.seen)
        play("gulp", { x: o.x, y: o.y });
      if (r.a === "cake" && o.a !== "cake" && o.seen)
        play("bite", { x: o.x, y: o.y });
      o.a = r.a;
      o.seen = true;
      if (r.o) {
        // the shadow duck: fading in or out, with a whoosh close by
        o.op =
          SEEN *
          (r.o.v
            ? Math.min(1, (now - r.o.t) / FADE)
            : Math.max(0, 1 - (now - r.o.t) / FADE)); // (never quite solid)
        if (
          o.fadeT !== undefined &&
          o.fadeT !== r.o.t &&
          now - r.o.t < 1000 &&
          !ctx.world.inside
        )
          play("whoosh", { x: o.x, y: o.y });
        o.fadeT = r.o.t;
      }
      /* words: a bubble for a few seconds (and a meow, a purr or a hiss nearby) */
      if (r.say && r.say.n !== o.sayN) {
        const fresh = o.sayN && now - r.say.t < 2000;
        o.sayN = r.say.n;
        o.say.textContent = r.say.text;
        o.sayUntil = r.say.t + (r.say.d || SAY);
        if (fresh && inCabin(o.x, o.y) === ctx.world.inside) {
          // (sounds fade with distance by themselves)
          const t = r.say.text;
          if (t.startsWith("Purr")) {
            const pl = loop("purr", { x: o.x, y: o.y });
            setTimeout(() => pl.stop(), 3200);
          } else if (t.startsWith("Hss")) play("hiss", { x: o.x, y: o.y });
          else if (MEOWS.test(t)) play("meow", { x: o.x, y: o.y });
        }
        if (
          now - r.say.t < 1500 &&
          inCabin(o.x, o.y) === ctx.world.inside &&
          !npcMuted(s, id, "bubble") &&
          !npcMuted(s, id, "text")
        )
          speak(id, r.say.text, { x: o.x, y: o.y }); // (Justin's voice, his first line too, not one said before I came: voices.js)
      }
      o.el.classList.toggle(
        "saying",
        now < (o.sayUntil || 0) &&
          !npcMuted(s, id, "bubble") &&
          !npcMuted(s, id, "text"),
      ); // (muted: no bubble)
      const sp = ctx.world.toScreen(o.x, o.y, o.z),
        M = 40; // on my screen (a little past its edge counts), on my side of the walls
      o.vis =
        inCabin(o.x, o.y) === ctx.world.inside &&
        sp.left > -M &&
        sp.left < ctx.world.vw + M &&
        sp.top > -M &&
        sp.top < ctx.world.vh + M + 60;
      o.el.classList.toggle(
        "sat",
        r.a === "tv" || r.a === "cards" || !!BRAINS.get(id).sat,
      ); // (on a couch, Justin at the poker table, or the Butler on his stool: the name over the head, as a seated player's)
    }
    for (const [id, o] of shown)
      if (!recs[id]) {
        o.el.remove();
        shown.delete(id);
      }
    /* a cat's words go in my chat only if I could see it say them */
    if ((s.logN || 0) > lastLog) {
      for (const m of s.log || [])
        if (
          m.n > lastLog &&
          m.npc &&
          BRAINS.get(m.npc)?.kind === "cat" &&
          shown.get(m.npc)?.vis
        )
          seen.add(m.n);
      lastLog = s.logN || 0;
    }
    /* swipes and purrs */
    for (const f of (s.hang || {}).npcFx || []) {
      if (f.n <= lastFx) continue;
      lastFx = f.n;
      if (now - f.t > 2500) continue;
      const at = s.players[f.who] ? ctx.world.at(f.who) : shown.get(f.who);
      if (!at || inCabin(at.x, at.y) !== ctx.world.inside) continue;
      if (f.kind === "gun" || f.kind === "miss") {
        shot(shown.get(f.by), at, f.kind === "miss", ctx);
        continue;
      }
      if (f.kind !== "swipe" && f.kind !== "purr") continue;
      burst(f.kind, at.x, at.y, ctx);
      if (f.kind === "swipe") play("swipe", { x: at.x, y: at.y });
    }
  },
  draw(now, ctx) {
    const Wd = ctx.world,
      sc = Wd.sc;
    for (const o of shown.values()) {
      const f = Wd.toScreen(o.x, o.y, o.z),
        w = DUCK * 1.6 * sc,
        h = (o.tall + 90) * sc; // (its box on the screen, with room for its bubble)
      const hide =
        inCabin(o.x, o.y) !== Wd.inside ||
        o.op === 0 ||
        !Wd.seen(f.left - w / 2, f.top - h, w, h + 20 * sc); // (the other side of the walls, faded out, or off the screen)
      if (o.el.hidden !== hide) {
        o.el.hidden = hide;
        if (!hide) dress(o.id, o);
      }
      if (hide) continue;
      if (o.op !== undefined && o.shownOp !== o.op) {
        o.shownOp = o.op;
        o.el.style.opacity = o.op.toFixed(3);
      }
      o.el.style.transform = Wd.boxTr(f.left, f.top);
      if (o.duck) warmJustin(sc);
      if (o.pool && o.sz !== sc) {
        o.sz = sc;
        o.el.style.setProperty("--sz", (DUCK * sc).toFixed(1) + "px");
      } // (his pool, as wide as a dead duck's: css .gduck-pool)
      o.body.style.transform = `${o.bob ? `translateY(${(-o.bob * sc).toFixed(1)}px) ` : ""}scale(${(o.f < 0 ? -sc : sc).toFixed(4)}, ${sc.toFixed(4)})`;
      if (o.sc !== sc) {
        // (the bubble sits over its head)
        o.sc = sc;
        if (handSc !== sc) handSc = sc;
        if (o.looks.size && o.duck) {
          o.looks.clear();
          o.pose = "";
        } // (his drawings made again at the new size: his gun's picture is made at it)
        o.el.style.setProperty("--h", (o.tall * sc).toFixed(1) + "px");
        if (o.duck) {
          // (its name where a player's goes: under its drawing, less .08 of a duck; seated, over the top of the duck's square)
          o.el.style.setProperty(
            "--nt",
            ((o.bh - o.fy - 0.08 * DUCK) * sc).toFixed(1) + "px",
          );
          o.el.style.setProperty("--nb", (o.nb * sc).toFixed(1) + "px");
        }
      }
      o.el.style.zIndex =
        Math.round(o.z > 2 ? o.y + 80 : sortY(o.x, o.y, o.z)) + 10; // (up on a couch or a table: in front of it)
    }
  },
});
