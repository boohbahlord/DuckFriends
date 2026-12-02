/* ---------- the music: our own songs, played from recordings ----------
   I want (Nov 16) our songs to be our old compositions' notes, played on recorded instruments (the GeneralUser GS
   SoundFont) with the 32-bit games' Medium look, made outside the game (the project's files:
   music/new-sound-tests/songs-2026-11-16, its notes and scripts). I listened to every one and said they can go in the
   game. Each song is one file in assets/music/ (64 kbps), and a lighter one in assets/music/lo/ (32 kbps, one channel)
   for Data saving and Poor connection. A file streams as it plays, so nothing big sits in memory.

   Where it plays: on the front page and the rooms page each player hears their own happier songs, one straight after
   another; in a room (the lobby and the game) everyone hears the same song at the same moment, with 20 seconds between
   two songs. No music in Dead Ducks Arcade's rounds (the game itself, not its lobby), only in its rests. The lobby's countdown to
   the start fades the music out, gone by its last 2 seconds, and Vote for game mode and Vote for map have none (the
   owner, Nov 17 20:37Z). What the duck? only comes up
   in a room whose map is a scary one (Nous Within Kenoma, Shelter Sky & Null), never on a happy map or on the menus.

   No pops (CLAUDE.md): every file starts and ends at silence; each song has its own level (a gain) that only ever glides,
   from 0 as it starts and to 0 before it stops, set a little ahead of the clock; the music bar's slider glides too. */
import { profile } from "./store.js";
import { activeRoom } from "./later.js"; // (the room code comes after the first screen)
import { now as clockNow } from "./clock.js";
import { ceiling, sfxContext } from "./sound.js";
import { netLevel } from "./settings.js";
import { baseMode } from "./sandboxrules.js";
import { songUrl } from "./sbaudio.js";

/* every song: its name, its file and its length (s, the files' own) */
const SONGS = [
  ["Spring in a Box", "spring-in-a-box", 135.08],
  ["Ducklings in a Row", "ducklings-in-a-row", 148.3],
  ["Infinite Pond", "infinite-pond", 169.38],
  ["Outer Space Swim Commute", "outer-space-swim-commute", 157.0],
  ["Waddle before you paddle", "waddle-before-you-paddle", 169.09],
  ["Bouncy Chicks", "bouncy-chicks", 150.65],
  ["Pond-erful Ruffles", "ponderful-ruffles", 165.88],
  ["What the duck?", "what-the-duck", 170.76],
  ["Feather Bound", "feather-bound", 165.49],
  ["Lantern in the Fog", "lantern-in-the-fog", 74.16],
  ["Bubble Bath in the Sky", "bubble-bath-in-the-sky", 79.44],
];
const names = SONGS.map((s) => s[0]),
  idx = (n) => names.indexOf(n);
/* a Sandbox room's own songs, imported in G's Music (s.sbsong, sbaudio.js): each by its name, as the game's own are; a
   name the game already has gets a number */
let EX = new Map();
export function songsOf(s) {
  const m = new Map();
  for (const [key, e] of Object.entries((s && s.sbsong) || {})) {
    if (!e || typeof e.d !== "string" || !(e.l > 0)) continue;
    let n = String(e.n || "My song"),
      k = 2;
    while (idx(n) >= 0 || m.has(n)) n = `${e.n} (${k++})`;
    m.set(n, { key, e });
  }
  return m;
}
const known = (n) => idx(n) >= 0 || EX.has(n),
  durN = (n) =>
    idx(n) >= 0 ? SONGS[idx(n)][2] : EX.has(n) ? EX.get(n).e.l : 0,
  allNames = () => [...names, ...EX.keys()];
const VERSION = (import.meta.url.match(/[?&]v=(\w+)/) || [])[1] || "dev";
const fileOf = (n) =>
  EX.has(n)
    ? songUrl(EX.get(n).key, EX.get(n).e)
    : `assets/music/${netLevel() > 0 ? "lo/" : ""}${SONGS[idx(n)][1]}.mp3?v=${VERSION}`;

/* the happier songs, for the menus */
const HAPPY = [
  "Spring in a Box",
  "Ducklings in a Row",
  "Bouncy Chicks",
  "Waddle before you paddle",
  "Outer Space Swim Commute",
  "Bubble Bath in the Sky",
  "Pond-erful Ruffles",
  "Infinite Pond",
];
const SAD = names.filter((n) => !HAPPY.includes(n));
/* the owner (Nov 16): What the duck? plays on the scarier maps, as a part of the shuffle, and never on a happy one */
const SCARY_SONGS = ["What the duck?"],
  SCARY_MAPS = ["nwk", "collage"];
/* the owner: no music in Dead Ducks Arcade's rounds, until we figure out what fits them (its rests have it: noMusic) */
const QUIET = ["l4dd"];

/* 100% music: under the game. The songs' files are about 7 dB louder than the old songs were made, so this keeps them as
   quiet as the old music was at 100% (the owner: music stays quiet by default). Nov 19, the owner: "the music's too
   loud, maybe … it's something that you play with friends", so 4 dB under that (was 0.45) */
const BASE = 0.28;
const LV = () =>
  BASE * (profile.settings.sound / 100) * (profile.settings.music / 100);

/* ---------- the next song ----------
   A random pick that leans away from the songs heard most recently (each song's chance grows with the minutes since it
   was last heard); never the same song twice in a row while there is another, and never a song the room turned off
   (song off on the command line) */
const HKEY = "duckfriends-music";
const heard = () => {
  try {
    const h = JSON.parse(localStorage.getItem(HKEY) || "{}");
    return h && typeof h === "object" && !Array.isArray(h) ? h : {};
  } catch (e) {
    return {};
  }
};
function pick(avoid, off) {
  const h = heard(),
    now = Date.now(),
    age = (n) => (h[n] ? Math.max(1, (now - h[n]) / 60000) : 1e7);
  const pool = allNames().filter((n) => !off.has(n));
  if (!pool.length) return null;
  let best = null,
    bk = -1;
  for (const n of pool) {
    if (pool.length > 1 && n === avoid) continue;
    const k = Math.pow(Math.random(), 1 / Math.log(2 + age(n)));
    if (k > bk) {
      bk = k;
      best = n;
    }
  }
  h[best] = now;
  try {
    localStorage.setItem(HKEY, JSON.stringify(h));
  } catch (e) {}
  return best;
}

/* ---------- everyone in a room hears the same song at the same moment ----------
   The host keeps the room's songs in the state (s.music): the song now (a) and the one after it (b), each a name and its
   start in the server's time (clock.js). b starts 20 seconds after a ends; once b has begun, it becomes a and the host
   picks a new b. Every device plays whichever song should be sounding, from where it should be by now. A song turned off
   stops at once and the next one comes in 3 seconds. A room whose host has no song list plays this device's own picks */
const GAP = 20;
const end = (e) => e.at + durN(e.n) * 1000;
function plan(S, t, menu, skip) {
  const off = new Set(menu ? SAD : (S && S.off) || []),
    ok = (n) => known(n) && !off.has(n),
    gap = menu ? 0 : GAP;
  for (const n of skip || []) off.add(n);
  let a = (S && S.a) || null,
    b = (S && S.b) || null;
  const was = JSON.stringify([a, b]);
  if (a && !known(a.n)) a = null;
  if (a && !ok(a.n) && !(skip || []).includes(a.n) && t < end(a)) {
    a = null;
    if (b) b = { ...b, at: Math.min(b.at, t + 3000) };
  } // (a song turned off stops; one only left out of the shuffle, as What the duck? on a happy map, plays to its end)
  if (b && !ok(b.n)) b = null;
  if (b && (!a || t >= b.at)) {
    a = b;
    b = null;
  }
  if (!a) {
    const n = pick(null, off);
    if (n) a = { n, at: t + 1500, seed: 0 };
  }
  if (a && !b) {
    const n = pick(a.n, off);
    if (n)
      b = {
        n,
        at: Math.round(Math.max(end(a), t) + gap * 1000),
        seed: 0,
      };
  }
  return JSON.stringify([a, b]) === was ? null : { a, b };
}
let MENU = null,
  LOC = null,
  noListAt = 0;
const inMenu = () => ["front", "rooms"].includes(document.body.dataset.screen);
const roomState = () => {
  const r = activeRoom();
  return (r && r.state) || null;
};
const quietGame = () => {
  const s = roomState();
  return document.body.dataset.screen === "game" &&
    !!s &&
    !!s.options &&
    QUIET.includes(baseMode(s.options)) // (Sandbox on the zombie maps: none either)
    ? s
    : null;
};
/* the owner's (Dec 1 22:18Z): in a rest the room's songs come back, fading in slowly as the rest starts and out quickly
   as it ends (or as everyone readies up and cuts it short). REST_IN: the slow glide's time constant (s; most of the way
   up in about 3 of them) */
const REST_IN = 2.5;
let DIR = null; // (director.js, once a quiet game is on: by then the game's modules are all loaded)
const noMusic = () => {
  const s = quietGame();
  if (!s) return false;
  if (!DIR)
    import("./director.js").then(
      (m) => (DIR = m),
      () => {},
    ); // (not loaded yet: quiet till it is)
  return !DIR || !DIR.resting(s, clockNow());
};
/* the owner (Nov 17 20:37Z): "the music fades out when the lobby count starts and the is gone by the last two seconds IF
   it is counting or delayed to couunt", and "in the vote game mode and vote map section there is no music now" */
const COUNT_GONE = 2000; // ms before the countdown's end the music is gone by
const counting = () => {
  const s = roomState();
  return !inMenu() && !!s && s.phase === "countdown" && !s.vt && !s.sbpk
    ? s
    : null;
};
const voting = () => {
  const s = roomState();
  return !inMenu() && !!s && s.phase === "countdown" && (!!s.vt || !!s.sbpk); // (Sandbox's pick, sbsaves.js, is quiet as a vote)
};
/* in the countdown: the music's level glides down in a straight line, to 0 by COUNT_GONE before its end (again each
   second, on the same line; a countdown cancelled brings it back: sync) */
function countFade() {
  const s = counting();
  if (!s || !ac || !playing) return;
  const secs = Math.max(0.05, (s.ends - COUNT_GONE - clockNow()) / 1000),
    p = master.gain,
    t = ahead();
  if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(t);
  else {
    p.cancelScheduledValues(t);
    p.setValueAtTime(p.value, t);
  }
  p.linearRampToValueAtTime(0, t + secs);
}
let wasQuiet = "";
const scaryMap = (s) =>
  !!s && !!s.options && SCARY_MAPS.includes(s.options.map);
function list() {
  if (inMenu()) return MENU;
  const s = roomState();
  if (!s) return null;
  return s.music || LOC;
}
/* every second: the host keeps the room's list going (whether or not it plays music itself), and this device follows */
function conduct() {
  const t = clockNow();
  EX = inMenu() ? new Map() : songsOf(roomState()); // (a room's own songs: only in that room)
  if (inMenu()) {
    const m = plan(MENU, t, true, SCARY_SONGS);
    if (m) MENU = { ...m, off: [] };
    if (MENU && MENU.a && !sounding() && t < end(MENU.a)) {
      const a = { ...MENU.a, at: t + 400 };
      MENU = { a, b: MENU.b && { ...MENU.b, at: Math.round(end(a)) }, off: [] };
    } // (until the browser lets sound start, the menu's song waits at its start)
  } else {
    const r = activeRoom(),
      s = r && r.state;
    if (!s) {
      LOC = null;
      noListAt = 0;
    } else {
      const skip = scaryMap(s) || picked(s) ? [] : SCARY_SONGS; // (a song ticked on purpose plays on any map)
      if (s.hostId === r.me) {
        const m = plan(s.music, t, false, skip);
        if (m) r.send({ t: "music", a: m.a, b: m.b });
        LOC = null;
      } else if (s.music) {
        LOC = null;
        noListAt = 0;
      } else {
        if (!noListAt) noListAt = t;
        if (t - noListAt > 4000) {
          const m = plan(LOC, t, false, skip);
          if (m) LOC = { ...m, off: [] };
        }
      }
    }
  }
  /* the countdown, the votes and a quiet game's rests come and go: the music stops or comes back with them */
  const q = voting() ? "vote" : counting() ? "count" : noMusic() ? "quiet" : "";
  if (q !== wasQuiet) {
    wasQuiet = q;
    sync();
  }
  countFade();
  follow();
}
setInterval(conduct, 1000);

/* ---------- the player ----------
   Two audio elements, so a song can fade out while the next comes in. Each goes through its own level (a gain) into the
   music's level (the Music slider), the muffle (Duck Cabin in the dark) and a soft ceiling, on the game's one sound
   clock (sound.js) */
let ac = null,
  master = null,
  MF = null;
const decks = []; // { el, g, e: the song it plays, fading }
function ctx() {
  if (ac) return ac;
  const a = sfxContext();
  if (!a || !a.createMediaElementSource) return null;
  ac = a;
  master = ac.createGain();
  master.gain.value = 0;
  MF = muffle(ac, ceiling(ac, ac.destination));
  master.connect(MF.inp);
  if (MUF) muffleTo(MF, true, 0.03);
  for (let i = 0; i < 2; i++) {
    const el = new Audio();
    el.preload = "auto";
    el.crossOrigin = "anonymous";
    const g = ac.createGain();
    g.gain.value = 0;
    ac.createMediaElementSource(el).connect(g).connect(master);
    decks.push({ el, g, e: null, fading: 0, wait: 0, until: 0, t0: 0 });
  }
  return ac;
}
const ahead = () => ac.currentTime + 0.03;
/* a level that glides from wherever it is now: held there first, then on toward v */
function glide(p, v, tc, t = ahead()) {
  if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(t);
  else {
    p.cancelScheduledValues(t);
    p.setValueAtTime(p.value, t);
  }
  p.setTargetAtTime(v, t, tc);
}
const same = (x, y) => !!x && !!y && x.n === y.n && x.at === y.at;
const sounding = () => !!ac && ac.state === "running" && playing;
let playing = false;
/* the song that should be sounding now: the first on the list that hasn't ended (it may not have begun) */
function wantOf(S, t) {
  for (const e of [S && S.a, S && S.b])
    if (e && known(e.n) && t < end(e)) return e;
  return null;
}
/* where a song should be by now (s), counting the time the sound takes to reach the speakers */
const posOf = (e, t) =>
  (t - e.at) / 1000 + Math.min(0.3, ac.outputLatency || ac.baseLatency || 0);
/* a deck let go: it fades out, then stops */
function release(d) {
  if (!d.e) return;
  d.e = null;
  glide(d.g.gain, 0, 0.12);
  d.until = performance.now() + 900;
  clearTimeout(d.fading);
  d.fading = setTimeout(() => {
    if (!d.e) d.el.pause();
  }, 900);
}
const free = () =>
  decks.find((d) => !d.e && performance.now() > (d.until || 0)) ||
  decks.find((d) => !d.e);
/* a deck starts its song from where it should be, faded in. A deck still sounding fades out first (15 ms), and only then
   jumps to its new place: a jump in a sounding file is a pop */
function begin(d, e) {
  clearTimeout(d.fading);
  clearTimeout(d.wait);
  d.e = e;
  d.t0 = performance.now();
  glide(d.g.gain, 0, 0.015);
  const go = () => {
    if (d.e !== e) return;
    const src = fileOf(e.n);
    if (!d.el.src.endsWith(src)) d.el.src = src;
    d.el.currentTime = Math.max(0, posOf(e, clockNow()));
    const p = d.el.play(),
      fadeIn = () => {
        if (d.e === e) glide(d.g.gain, 1, 0.08);
      };
    if (p && p.then) p.then(fadeIn, () => d.e === e && (d.e = null));
    else fadeIn();
  };
  if (d.el.paused) go();
  else d.wait = setTimeout(go, 100);
}
/* every second, and when anything changes: the right song, at the right place, on one deck */
function follow() {
  if (!playing || !ac) return;
  const S = list(),
    t = clockNow(),
    e = S ? wantOf(S, t) : null;
  const on = decks.find((d) => d.e && same(d.e, e));
  for (const d of decks) if (d !== on && d.e) release(d);
  if (!e) return;
  if (on) {
    // playing: still in step with everyone? (a stall while the file streamed can leave it behind; a new start gets 4 s)
    const want = posOf(e, t);
    if (performance.now() - on.t0 < 4000 || want <= 0) return;
    if (
      on.el.paused ||
      (on.el.readyState >= 3 && Math.abs(on.el.currentTime - want) > 0.6)
    )
      begin(on, e);
    return;
  }
  const dt = (e.at - t) / 1000,
    d = free();
  if (dt > 12 || !d) return;
  if (dt > 0.05) {
    // coming up: its file starts loading (on a deck that's quiet by now), and it starts on time
    const src = fileOf(e.n);
    if (performance.now() > (d.until || 0) && !d.el.src.endsWith(src)) {
      d.el.src = src;
      d.el.load();
    }
    if (dt < 1.1) {
      clearTimeout(follow.at);
      follow.at = setTimeout(() => {
        const f = free();
        if (playing && f && !decks.some((x) => same(x.e, e))) begin(f, e);
      }, dt * 1000);
    }
    return;
  }
  begin(d, e);
}

/* ---------- on and off ---------- */
function level(tc, v) {
  if (ac) glide(master.gain, v == null ? LV() : v, tc);
}
function start() {
  if (!ctx()) return;
  if (ac.state === "suspended" && !document.hidden) ac.resume().catch(() => {});
  if (!playing) {
    playing = true;
    level(0.8);
  }
  follow();
}
function stop() {
  if (!playing) return;
  playing = false;
  clearTimeout(follow.at);
  if (!ac) return;
  for (const d of decks) release(d);
  level(0.3, 0);
}
/* the muffle: my own music as if heard from far off (Duck Cabin in the dark). A lowpass and a little less level; on, the
   filter slides down to about 600 Hz over 1.5 s, off it opens again over about 1 s. Only glides, each from wherever the
   last one has got to, so turning it on and off quickly never jumps. Local only: nobody else hears a change */
let MUF = false;
const MUFF = 600,
  MUFDB = -4;
function muffle(a, dest) {
  const lp = a.createBiquadFilter(),
    g = a.createGain(),
    top = Math.min(20000, a.sampleRate * 0.45);
  lp.type = "lowpass";
  lp.Q.value = 0.6;
  lp.frequency.value = top;
  lp.detune.value = 0;
  g.gain.value = 1;
  lp.connect(g);
  g.connect(dest);
  return { a, inp: lp, lp, g, top };
}
function muffleTo(m, on, lead, at) {
  const t = at ?? m.a.currentTime + lead,
    c = on ? -1200 * Math.log2(m.top / MUFF) : 0;
  m.lp.detune.setTargetAtTime(c, t, on ? 0.42 : 0.28);
  m.g.gain.setTargetAtTime(
    on ? Math.pow(10, MUFDB / 20) : 1,
    t,
    on ? 0.42 : 0.28,
  );
}
function setMuffle(on) {
  on = !!on;
  if (on === MUF) return;
  MUF = on;
  if (MF) muffleTo(MF, on, 0.03);
}
// in a room (the lobby or the game) or on the menus, with the music on and the page in view (and no one at the piano)
const wanted = () =>
  LV() > 0 &&
  !profile.settings.musicMute &&
  !document.hidden &&
  !HUSH &&
  !noMusic() &&
  !voting() &&
  ["front", "rooms", "lobby", "game"].includes(document.body.dataset.screen);
/* hushed (Hangout: someone plays the piano): the music fades away and stops, and the music bar says why ("Piano");
   unhushed, it fades back in where the room's song is by now, so everyone stays on the same song */
let HUSH = null;
function hush(why) {
  why = why || null;
  if (why === HUSH) return;
  HUSH = why;
  sync();
}
let started = false; // a tap, a mouse button or a key has happened, so the browser lets sound start
function sync() {
  if (wanted()) {
    if (started) start();
  } else stop();
  if (ac && playing) {
    if (counting()) countFade();
    else level(quietGame() ? REST_IN : 0.15);
  }
}
/* browsers hold all sound until the page is first used, and which event counts differs (a finger's tap only counts once
   it lifts): any of these, anywhere on the page, starts the music */
const wake = () => {
  started = true;
  if (wanted()) start();
};
for (const k of [
  "pointerdown",
  "pointerup",
  "mousedown",
  "touchend",
  "click",
  "keydown",
  "keyup",
])
  addEventListener(k, wake, true);
document.addEventListener("visibilitychange", sync);
document.addEventListener("settings", sync);
document.addEventListener("screen", sync);

/* what the room hears now, for the music bar: the song (or, in the quiet between two, the next one and when it starts) */
function nowPlaying() {
  const S = list();
  if (HUSH)
    return {
      name: HUSH,
      next: false,
      in: 0,
      off: (S && S.off) || [],
      hush: true,
    };
  if (!S) return null;
  if (noMusic() || voting())
    return { name: "No music", next: false, in: 0, off: S.off || [] };
  const t = clockNow(),
    e = wantOf(S, t);
  if (!e) return { name: "", off: S.off || [] };
  if (inMenu() && !sounding() && wanted())
    return { name: e.n, next: false, in: 0, off: [], wait: true }; // (the browser still holds the sound: the bar asks for a tap)
  if (inMenu() && e === S.a) return { name: e.n, next: false, in: 0, off: [] };
  return {
    name: e.n,
    next: t < e.at,
    in: Math.max(0, Math.ceil((e.at - t) / 1000)),
    off: S.off || [],
  };
}

/* ---------- which songs the room may play (Sandbox's Music setting; the owner, Nov 19 23:47Z: "a game setting to
   determine what music ends up in the game, if any at all... select those tracks") ----------
     allowSongs(list)   from a settings row: only the songs named in list play, shuffled as ever and the same for
                        everyone (the rest go on the room's off list, s.music.off: rules.js "songs"); an empty list: no
                        music; no list (null or undefined): every song. The host, sudo or cansettings only (rules.js).
                        A list is a choice: a song ticked in it plays on every map, What the duck? on a happy one too
                        (Adam, Nov 20); with no list, What the duck? keeps to the scarier maps (SCARY_SONGS).
     allowedSongs(s)    the songs room state s may play now (the row's ticks) */
const PICKED = "(picked)"; // (on the off list: the songs were picked from a list; no song has this name)
const picked = (s) => !!(s && s.music && (s.music.off || []).includes(PICKED));
export function allowSongs(list) {
  const r = activeRoom();
  if (!r) return false;
  const every = [...names, ...songsOf(r.state).keys()],
    on = Array.isArray(list) ? every.filter((n) => list.includes(n)) : null;
  r.send(
    on
      ? {
          t: "songs",
          all: "on",
          off: [...every.filter((n) => !on.includes(n)), PICKED],
        }
      : { t: "songs", all: "on" },
  ); // (all "on" first clears the old list: rules.js)
  return true;
}
export function allowedSongs(s) {
  const off = new Set((s && s.music && s.music.off) || []);
  return [...names, ...songsOf(s).keys()].filter((n) => !off.has(n));
}

export const music = {
  allowSongs,
  allowedSongs,
  sync,
  hush,
  setMuffle,
  muffle,
  muffleTo,
  get muffled() {
    return MUF;
  },
  renderSong: async () => null,
  nowPlaying,
  length: (n) => durN(n),
  get playing() {
    return playing;
  },
  get recorded() {
    return true;
  },
  get written() {
    return [];
  },
  get track() {
    const d = decks.find((x) => x.e);
    return d ? d.e.n : null;
  },
  tracks: names,
};
