/* ---------- Dead Ducks Arcade's second map: the gas station, the road and the chapel ----------
   The owner's map (Nov 16 23:15Z), night and rain in a swamp: the gas station in the north, a sunken two-lane road
   across the middle (flooded, the same depth all along), the chapel in the south, and forest all
   round, behind the owner's own forest line. Plain numbers and geometry, like layout.js; layout.js builds the props
   from build() below and switches to them in useMode (variant "l4gs"). Floor plan:
   /mnt/project-files/refs/zombie-map-plans-2026-11-16/plan3.py.

   The numbers below are the floor plan's. The map is built at K of them (the owner's, Nov 17 00:45Z: the plan came out
   far too big next to the ducks, so the whole map is 60% of it): every place, size and height, walls, rooms, props,
   cars, pews, pumps, the road, the forest line, the part spots, all from that one number (scaled() at the end of this
   file). Ducks, zombies and weapons stay as they are, and so do the things that are the cabin's own (the Priest, the
   Angel machine, the power box, the toilet).

   Plan px: x across (0 west … 4600 east), y is depth (0 north … 6200 south). Heights: 0 is the grass and every floor;
   the road lies ROAD.low under it. */
import { CAR_TOP, carDeck, turnedDeck, ELEV_PLAN } from "./vehicles.js";
import { WET } from "../gamedefaults.js";
import { hash } from "../random.js";
export const K = 0.6;
export let GS_W = 4600,
  GS_H = 6200;
/* the road: y0 … y1, its middle line at mid; its bed `low` under the grass, sloping down over `ramp` at each side (the
   owner's, Nov 22 16:06Z: the water's lowest point is elevation 0). The same depth all along: the deep west end went
   (the owner's, Nov 28 04:58Z: "the most simplest thing is that we make it the same amount of depth as everything else
   already is") */
export const ROAD = {
  y0: 2750,
  y1: 3350,
  mid: 3050,
  low: -40,
  ramp: 120,
}; // (a ramp of 120: never more than 20 up between two zombie path cells 40 apart)
/* the flood over the road, the whole road from edge to edge (ducks walk 30% slower in it, sunk by a fifth: the owner's, Nov 17
   11:07Z "the water should be seen over the entire road"). It fills the road's bed up to SHORE in from each side, a
   little over half way down its banks; their upper parts show, sloping down into it (dpground.js) */
export let SHORE = ROAD.ramp * 0.6;
export const WATER = [0, ROAD.y0 + SHORE, GS_W, ROAD.y1 - SHORE];
/* the owner's forest line: inside TOP (north of the road) and BOT (south of it) is open ground; outside them, forest */
export const TOP = [
  [0, ROAD.y0],
  [0, 2650],
  [800, 2450],
  [560, 640],
  [800, 175],
  [1460, 135],
  [3330, 135],
  [4000, 240],
  [4060, 640],
  [4000, 1450],
  [3720, 2120],
  [3520, 2520],
  [3600, ROAD.y0],
];
export const BOT = [
  [0, ROAD.y1],
  [266, 3520],
  [1060, 3730],
  [1060, 4930],
  [1000, 6050],
  [1730, 6100],
  [3260, 6050],
  [3330, 4400],
  [3720, 3730],
  [4120, 3590],
  [4250, ROAD.y1],
];
/* the buildings: the gas station (its storeroom and restroom on the west side) and the chapel (the bell tower at its
   north-east corner, solid for now) */
export const STATION = {
  x0: 1100,
  y0: 550,
  x1: 3500,
  y1: 1750,
  wall: ELEV_PLAN,
}; // (its roof: one elevation)
export const CHAPEL = { x0: 1600, y0: 3650, x1: 3000, y1: 5750, wall: 240 };
export const TOWER = { x0: 3000, y0: 3650, x1: 3300, y1: 3950, h: 520 };
const INNER = 120;
export let FENCE_H = 200;
/* the fence round the whole map, where a duck's walking stops (the owner's, Nov 17 11:11Z: "There must be a fence around
   the whole map WHERE the invisible wall is"), but across the road: that's open (the owner's, Nov 28 04:58Z: "remove the
   fences on the road. We'll just leave it open"). Along the road's sides it runs on out (planBuild) */
export const RIM = { x0: 60, x1: 4540, y0: 60, y1: 6140 };
const OUT_ROAD = 300; // (how far past the map's west and east edges the road's side fences go: past what the camera shows)
/* holes anyone walks through, smashed through the wall like the cabin's, and only where the owner circled them (Nov 17
   05:46Z): the storeroom's north wall at its north-west corner, the north wall over the counter, and the front door,
   which is one big hole (the door gone, and some of the wall and the glass either side with it). Zombies come in by
   them too. axis "x": in an east-west wall at y = at, across a … b */
export const WALK_HOLES = [
  { id: "gs-back", axis: "x", at: STATION.y0, a: 1300, b: 1460 },
  { id: "gs-north", axis: "x", at: STATION.y0, a: 2950, b: 3150 },
  { id: "gs-front", axis: "x", at: STATION.y1, a: 2400, b: 2800 },
  /* the restroom's west wall, so nobody is trapped in it (the owner's, Nov 19 19:27Z: "there should be a hole in the
     bathroom wall to the left so that players cannot get trapped. That feels pretty unfair when it happens"). A hole is
     the wall smashed, never a doorway (19:58Z: "a hole in a wall means something's gone wrong and it's destroyed. And I
     want to be able to see the destruction of that wall and see where to enter through it or exit from it ... Make it
     large"): most of the wall, from a little south of the restroom's top wall down to the corner, so no piece of it
     stands south of a duck in the hole (that piece turned see-through over the duck: "The wall does not go
     transparent"); rubble spills out both sides, and from inside the outside shows through it (layout.js PEEKS) */
  { id: "gs-rest-w", axis: "y", at: STATION.x0, a: 1250, b: 1750 },
];
/* the stretch of a walk-through hole in a north-south wall a duck really gets through, [from, to] along it: its feet
   (layout.js FOOT, 16 world px) clear of the wall's broken end north of it and of the wall south of it (the gas station's
   south wall, T thick, where the restroom's runs up to its corner). T: the walls' half thickness (the plan's) */
const walkSpan = (o, T) => [
  o.a + 16 / K,
  o.b - 16 / K - (o.b === STATION.y1 ? T : 0),
];
/* the boarded holes: where zombies tear the boards down and climb in (ducks never get through one). out: the side the
   outside is on (n, s, e, w) */
export const BOARDED = [
  // (none in the gas station: the owner circled only the three holes above)
  ...[4000, 4400, 4800, 5200].flatMap((y, k) => [
    {
      id: "ch-w" + (k + 1),
      axis: "y",
      at: CHAPEL.x0,
      a: y,
      b: y + 140,
      out: "w",
    },
    {
      id: "ch-e" + (k + 1),
      axis: "y",
      at: CHAPEL.x1,
      a: y,
      b: y + 140,
      out: "e",
    },
  ]),
];
/* the big front windows' glass (wall all the same: nobody walks through it) */
const GLASS = [
  [1750, 2450],
  [2750, 3400],
];
/* the chapel's wide entrance, open, in its north wall */
export const CHAPEL_DOOR = { a: 2000, b: 2600 };
/* Part B (the owner's, Nov 17 12:28Z), the spots only so far (Noah draws to them): the ladder up the gas station's back
   (north) wall, at its west end, left of the storeroom's hole, climbed from outside (side "n"), x0 … x1 along the wall;
   the roof is walked on at STATION.wall. The two holes in the roof, x0 y0 x1 y1: its bottom right corner, and over the
   restroom. The bottom right one is big (the owner's, Nov 17 18:05Z: it "can be OVER the diameter of a car in length in
   every direction": a car is 420 long, and its dark mouth, drawn in its box, is at least two thirds of the box across);
   the restroom's stays as it was */
export const LADDER = { at: 550, x0: 1160, x1: 1240, side: "n" };
/* the ladder leaning on the canopy over the pumps, on its left (west) side (the owner's, Nov 19 19:27Z: "Add a ladder to
   the gas pump roof to the left of it. It's kind of leaning over onto it ... zombies or players could use that ladder
   as well"): climbed from outside, pushing east (side "w"), y0 … y1 along the canopy's edge at x `at` */
export const PUMP_LADDER = { at: 1400, y0: 2185, y1: 2265, side: "w" };
const PUMP_LEAN = 67; // (its feet this far out from the canopy's edge: layout.js LADDER_LEAN, 40 on the map, before K)
/* the same "random" every time (the drawings' ragged edges: stationart.js, and the roof's holes below) */
export const rnd = (seed) => () =>
  (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
/* the broken wall's courses (stationart.js gsWallX brokenW), top first: { j: its row in the pattern, a, b: its top and bottom on the
   screen, x: its west end }. r: the wall's own random numbers (it goes on using them) */
export const joint = (j, x) => {
  const o = j % 2 ? 48 : 16;
  return o + Math.max(0, Math.ceil((x - o) / 64)) * 64;
}; // (the first joint of row j at or east of x: a course 12 high, the face's pattern 64 × 24, joints at 16 and 48)
export function brokenRows(r, w, h, t) {
  const C = 12;
  /* the courses down the face, top first: each one's rows on the screen, its row in the pattern and its west end */
  const rows = [];
  for (let y = t; y < h - 2; ) {
    const j = Math.floor((y + 1) / C),
      b = Math.min(h, (j + 1) * C - 1);
    rows.push({ j, a: y, b });
    y = b;
  }
  /* going up from the floor, each course ends at one of its own joints, and the next one's joints sit half a block
     over, so it ends half a block east of the one under it, or a block and a half, now and then two and a half, and
     sometimes half a block west, standing out over the gap under it (never two in a row): the toothing of a broken
     block wall, its stairs uneven, never a ruler's line */
  const n = rows.length,
    bottom = rows[n - 1];
  for (let tries = 0; tries < 40; tries++) {
    bottom.x = joint(bottom.j, 4 + r() * 30);
    let out = false,
      big = 0;
    for (let i = n - 2; i >= 0; i--) {
      const u = r();
      let step = u < 0.18 && !out ? -32 : u < 0.62 ? 32 : u < 0.9 ? 96 : 160;
      if (rows[i + 1].x + step < 0) step = 32;
      out = step < 0;
      if (step > 32) big++;
      rows[i].x = Math.min(w - 40, rows[i + 1].x + step);
    }
    const climb = rows[0].x - bottom.x;
    if (climb >= 150 && climb <= 280 && big >= 2) break; // (it climbs, unevenly, never to a ruler)
  }
  return rows;
}
/* where the broken wall stands full height again, from its west end: its top's west end (the roof over it is broken
   back to there: roofHole) */
export const brokenTop = (brokenW, w, wallH, t) =>
  brokenRows(rnd(brokenW), w, t + wallH, t)[0].x;
/* Downpour: an east-west wall's piece from outside whose west end is a building's south-west corner, where a hole smashed
   through its west wall runs up to it (the restroom's): its corner broken too, under the roof's broken corner (the
   owner's, Nov 19 22:41Z, "You can break a little bit of the corner"). p: a prop, in the world (layout.js PROPS) */
export const brokenCorner = (p) =>
  p.map &&
  p.only === "out" &&
  p.w > p.d &&
  WALK_HOLES.some(
    (o) =>
      o.axis === "y" &&
      Math.abs(o.at - (p.x + 12)) < 2 &&
      Math.abs(o.b - (p.y + 12)) < 2,
  );
/* where that broken piece's foot starts (world x): its lowest course's west end, as stationart.js draws it. West of it
   nothing stands, so a duck walks out through the corner there (the owner's, Nov 20 22:10Z: "anything that looks like
   you can walk through it, you can walk through it") */
export const brokenFoot = (p) => {
  const rows = brokenRows(rnd(Math.round(p.x + p.y)), p.w, p.d + p.h, p.d);
  return p.x + rows[rows.length - 1].x;
};
/* the roof's broken corner reaches east to where that wall stands whole again (world x, from left: the roof drawing's
   west edge) */
export function roofCap(props, left) {
  const q = props.find((p) => p.kind === "wall" && brokenCorner(p));
  return q ? q.x + brokenTop(Math.round(q.x + q.y), q.w, q.h, q.d) - left : 0;
}
/* each roof hole's edge in the world, as stationart.js draws it on the roof (shapes.js gsroof: the roof's drawing in
   the plan's numbers, starting 30 out from the walls; the holes numbered by their place in ROOF_HOLES). layout.js calls
   it once the props are in */
export function roofHolesIn(props) {
  const ox = STATION.x0 - 30 * K,
    oy = STATION.y0 - 30 * K;
  ROOF_HOLES.forEach((o, i) => {
    o.pts = roofHoleShape(
      (o.x0 - ox) / K,
      (o.y0 - oy) / K,
      (o.x1 - o.x0) / K,
      (o.y1 - o.y0) / K,
      holeSeed(i),
      o.corner || "",
      o.corner ? roofCap(props, ox) / K : 0,
    ).map(([u, v]) => [u * K + ox, v * K + oy]);
    const xs = o.pts.map((q) => q[0]),
      ys = o.pts.map((q) => q[1]);
    o.bb = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; // (the corner's reaches past its box, to where the wall stands whole)
  });
}
/* a hole broken through the gas station's roof: its ragged edge as points, in its box x, y, w × d on the roof's drawing
   (seed: its own). stationart.js cuts the roof with it, and a duck up there falls through exactly that (DECKS below):
   anything that looks like you can walk through it, you can walk through (the owner's, Nov 20 22:10Z) */
export function roofHoleShape(x, y, w, d, seed, corner, cap = 0) {
  const r = rnd(seed);
  if (corner === "sw") {
    /* from the roof's west edge at the top of the box east a little, then down its east side in uneven steps, each
       one farther east (a ledge broken off a bit at a time, the way the wall under it broke: the owner's, Nov 20 16:57Z,
       "have this circled corner have it's roof broken as a ledge with it's hieght showing in it's solid since it is
       also 3d, so that way it is consistent"; each step's edge looks south, so the slab's thickness shows under it:
       roofHole). Then on east in smaller steps down to the sign's band (its top 70 over the roof's front) where the
       wall under it stands full height again (cap: stationart.js brokenTop), and down through the band there, torn, to
       the roof's south edge: no roof and no band left over the wall's broken stairs, held up by nothing (the owner's,
       Nov 20 18:51Z: "the ceiling or roof can't just hang on its own like that ... that red edge should be destroyed
       and made to look like the other side"). Every edge broken */
    const by = y + d - 70,
      end = cap || x + w * 0.84;
    const pts = [[x - 4, y + r() * 8]];
    let ex = x + w * (0.1 + r() * 0.06);
    pts.push([ex, y + 6 + r() * 6]);
    const top = y + d * 0.1,
      low = by - 70,
      n = 4;
    for (let i = 1; i <= n; i++) {
      const yi = top + ((low - top) * (i - 0.3 * r())) / n,
        nx = ex + (w * 0.8 * (0.6 + r() * 0.8)) / n;
      ex += 3 + r() * 5;
      pts.push([ex, yi - 2 - r() * 4]); // (down its east side, a little east as it goes)
      pts.push([nx, yi + (r() - 0.5) * 5]); // (and a step east)
      ex = Math.min(nx, end - 60);
    }
    /* the bite on east to the band's top over where the wall stands whole: shorter steps, a little lower each */
    const m = 4,
      y0 = low;
    for (let i = 1; i <= m; i++) {
      const yi = y0 + ((by - y0) * i) / m - (i < m ? 6 + r() * 14 : 0),
        nx =
          i === m ? end : ex + ((end - ex) / (m - i + 1)) * (0.6 + r() * 0.6),
        mx = ex + (nx - ex) * (0.3 + r() * 0.4);
      pts.push([ex + 2 + r() * 4, yi - 4 - r() * 8]);
      pts.push([mx, yi - 6 - r() * 10]); // (a tooth on each step: torn, never a ruler's line)
      pts.push([mx + 4 + r() * 6, yi + (r() - 0.5) * 6]);
      pts.push([nx, yi + (r() - 0.5) * 4]);
      ex = nx;
    }
    /* down through the band, torn: never a square end */
    for (const [dx, dv] of [
      [7, 12],
      [-5, 24],
      [9, 36],
      [-2, 48],
      [6, 58],
      [-3, 72],
    ])
      pts.push([end + dx + (r() - 0.5) * 4, by + dv]);
    pts.push([x - 4, y + d + 4]);
    return pts;
  }
  const cx = x + w / 2,
    cy = y + d / 2;
  return Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2,
      f = 0.86 * (1 - 0.22 * r());
    return [cx + Math.cos(a) * (w / 2) * f, cy + Math.sin(a) * (d / 2) * f];
  });
}
export const holeSeed = (i) => 7 + i * 13; // (each roof hole's own ragged edge, by its place in ROOF_HOLES)
export const ROOF_HOLES = [
  { id: "hole-se", x0: 2900, y0: 1165, x1: 3460, y1: 1720 },
  { id: "hole-rest", x0: 1250, y0: 1350, x1: 1450, y1: 1550 },
  /* the roof's south-west corner broken off over the restroom's smashed west wall, as far along it as the way through
     it (the owner's, Nov 19 22:41Z: "break a little bit of the corner of the roof as well, and make that like entire
     breaking of that part of that roof on that side of that wall like transparent ... Where it's just a big hole in the
     side ... that you can see into the bathroom"; 22:42Z: "the size of the space that you can actually enter and leave
     through"). corner: drawn as a bite out of the corner (stationart.js roofHole), open to the roof's west and south
     edges */
  {
    id: "hole-rest-w",
    x0: STATION.x0 - 30,
    y0: 1277,
    x1: 1240,
    y1: STATION.y1 + 30,
    corner: "sw",
  },
];
/* the gas station's two doorways onto the aisles, in the storeroom's and the restroom's east wall (x = at), from y = a
   to b: open gaps, drawn open (layout.js puts them in OPENINGS, so the wall south of each starts at its foot instead of
   standing up over it: the owner's, Nov 17 12:28Z, they looked closed) */
export const INNER_DOORS = [
  // (the storeroom's, in the middle of its wall: at 950 to 1110 the restroom's wall stood up over it and hid it, the
  // owner's, Nov 17 13:38Z "still a door missing")
  { id: "gs-store", at: 1600, a: 770, b: 930 },
  { id: "gs-rest", at: 1600, a: 1400, b: 1560 },
];
/* where things stand. GEN: the generator and the power box, east of the gas station. HOOD: the car with its hood up
   (scenery that blocks the way; it no longer spins for a weapon, the owner's, Nov 28). PRIEST (he
   does Justin's Butler's job, at the chapel's south end). ANGEL: the Angel machine, against the south wall. START: where everyone starts,
   inside the gas station by the front door */
export const GEN = { x0: 3650, y0: 1000, x1: 3850, y1: 1160 };
export const POWER_SPOT = { x: 3834, y: 1074 };
export const HOOD = {
  x0: 3330,
  y0: 1990,
  x1: 3710,
  y1: 2190,
};
export const PRIEST = { x: 2550, y: 5360 };
export const ANGEL = { x: 2250, y: 5717 }; // (against the chapel's south wall: its front on the wall's inside face)
export const START = { x: 2600, y: 1600 };
/* the dead (the owner's, Nov 17 12:28Z; stationart.js corpse): a dead duck in the chapel's aisle (Justin stops by him:
   l4ddrules.js), the soldier on the gas station's roof with his flare beside him (it burns at each round's start:
   l4dd.js), and which cars have their windows smashed in and the dead yellow duck on a hood */
export const BODY_AT = { x: 2300, y: 4800 };
export const SOLDIER = { x: 1580, y: 780 };
/* the trooper's middle (stationart.js CORPSES.trooper): inside the gas station, south of the counter's long arm and west
   of the east wall, where the owner circled it (Nov 18 10:38Z) */
export const TROOPER = { x: 3190, y: 1410 };
export const FLARE = { x: SOLDIER.x + 92, y: SOLDIER.y + 18 };
const CAR_LOOKS = [
  { smash: "front" },
  {},
  { smash: "side" },
  { smash: "both", dead: "yellow" },
  {},
  { smash: "front" },
  {},
  {},
  {},
];
/* a seed from where a thing stands (world px): its look, the same on every device */
export const seedAt = (x, y) => Math.abs(Math.round(x / 7 + y / 13)) + 1;
/* which way a car faces (its box's corner, world px): east on an even seed; the hood-up car west */
export const carEast = (x, y, hood) => !hood && seedAt(x, y) % 2 === 0;
/* the cars stopped on the road (420 by 200 each; one more by the hood-up car is HOOD), then one by the gas station's
   west wall where it has no hole and two behind its back wall, clear of its holes and its ladder: to jump on and dodge
   round (the owner's, Nov 29 01:49Z) */
export const CARS = [
  [250, 2790],
  [1050, 3090],
  [1550, 2800],
  [2350, 3080],
  [2850, 2790],
  [1650, 3110],
  [560, 850],
  [1950, 280],
  [3350, 300],
].map(([x, y]) => ({ x0: x, y0: y, x1: x + 420, y1: y + 200 }));
/* the props made of boxes (the owner's, Nov 29 02:44Z, cmsg_01LTpp6fzv8sfYUR5KoHADKt3TKvX4EFteFGToFNW8quDT): a dumpster
   against the gas station's front wall, left of its windows, and three stacks of pallets by its west wall, 2, 3 and 4
   high, the same pallet each time. A height in their pictures is their height (stationparts.js dumpsterSVG,
   palletsSVG): their tops are floors at it (boxDeck), the dumpster's lid sloping `slope` down to its front. A duck jumps
   onto the low stacks and drops onto the rest; zombies climb up their sides */
export const DUMPSTER = {
  x0: 1480,
  y0: 1775,
  x1: 1670,
  y1: 1885,
  h: 96,
  slope: 14,
};
const PALLET = { w: 120, d: 100, ph: 12 };
export const PALLETS = [
  [655, 880, 2],
  [775, 850, 3],
  [895, 820, 4],
].map(([x, y, layers]) => ({
  x0: x,
  y0: y,
  x1: x + PALLET.w,
  y1: y + PALLET.d,
  layers,
}));
/* cars turned on the grass either side of the chapel (the owner's, Nov 29 03:07Z,
   cmsg_01LTpp6fzv8sfYUR5KoHADKt6brB96PYHzbK3Ku9jHLeNT: "stunning results"; not every car damaged: the west one's windows
   smashed in; and 03:47Z, cmsg_01LTpp6fzv8sfYUR5KoHADKtGnhse382PEcTWyG5rjyvty: something east of it too): drawn from 3D,
   carSVG's own numbers seen by our camera (tools/props3d; its pictures tools/pixel-src/props), turned deg degrees (its
   front from east toward south), its middle at (x, y). pic: its picture's box from its middle [u0, v0, w, h], cut into
   that many strips TURN_STRIP wide, as render.cjs prints them. Its top is a car's, walked in its own frame (vehicles.js
   turnedDeck); it isn't one of CARS, so nobody pushes it */
const TURN_STRIP = 60;
export const TURNED = [
  {
    x: 1280,
    y: 4300,
    deg: 30,
    look: "car30smashed",
    pic: [-235, -296, 470, 484],
    strips: 8,
  },
  {
    x: 3360,
    y: 3900,
    deg: 150,
    look: "car150",
    pic: [-235, -296, 470, 484],
    strips: 8,
  },
].map((t) => {
  const r = (t.deg * Math.PI) / 180,
    ex = 210 * Math.abs(Math.cos(r)) + 100 * Math.abs(Math.sin(r)),
    ey = 210 * Math.abs(Math.sin(r)) + 100 * Math.abs(Math.cos(r));
  return { ...t, x0: t.x - ex, y0: t.y - ey, x1: t.x + ex, y1: t.y + ey };
});
/* a point (u along it, v across it, from its middle) on turned car t, in the map's numbers */
const turnAt = (t, u, v) => {
  const r = (t.deg * Math.PI) / 180;
  return [
    t.x + u * Math.cos(r) - v * Math.sin(r),
    t.y + u * Math.sin(r) + v * Math.cos(r),
  ];
};
/* how far south turned car t reaches between x0 and x1: a strip of its picture is in front of a duck north of that and
   behind one south of it, as a car's whole picture is by its south side */
function turnSouth(t, x0, x1) {
  let y = -Infinity;
  for (let n = -42; n <= 42; n++)
    for (const [u, v] of [
      [5 * n, -100],
      [5 * n, 100],
      [-210, (100 * n) / 42],
      [210, (100 * n) / 42],
    ]) {
      const p = turnAt(t, u, v);
      if (p[0] >= x0 && p[0] <= x1) y = Math.max(y, p[1]);
    }
  return y > -Infinity ? y : t.y;
}
export const PUMPS = [
  { x0: 1700, y0: 2180, x1: 2000, y1: 2260 },
  { x0: 2600, y0: 2180, x1: 2900, y1: 2260 },
];
/* the canopy over the pumps: its roof at z, a little under the gas station's roof (Part B, the owner's, Nov 17 12:28Z:
   it "can be jumped onto from there", "slightly lower"; from the ground only by way of the station's roof) */
export const CANOPY = {
  x0: 1400,
  y0: 1950,
  x1: 3200,
  y1: 2500,
  z: 0.85 * ELEV_PLAN,
}; // (0.85 of an elevation: the owner's, Nov 21 10:48 ET)
/* the plank from the red car's roof up to the canopy (the owner's, Nov 21 09:52 ET, his OK 16:37Z: construction wood
   like a pallet, walked as a slope): from REST over the canopy's east edge to REST onto the car's roof, z0 up at its east
   end (the car's roof), z1 at its west end (the canopy); its drawing plank.js, its floor plankDeck below */
const REST = 26;
export const PLANK = {
  x0: CANOPY.x1 - REST,
  y0: 2050,
  x1: HOOD.x1 - CAR_TOP.roof[1] + REST, // (the hood-up car faces west: its roof starts roof[1] in from its east end)
  y1: 2120,
  z0: CAR_TOP.h - CAR_TOP.below,
  z1: CANOPY.z,
  rest: REST,
  key: CANOPY.y1 + 10, // (over the canopy's roof and the car)
};
/* the fallen tree across the east end of the road: a log h thick lying straight from bank to bank over the flooded
   road, so a duck jumps up on it and walks its whole length (harder from the water: it's that much higher), and no
   zombie gets through it (the owner's, Nov 28 04:58Z: "you should be able to walk down the tree", "zombies can't go
   through it") */
export const FALLEN = {
  x0: 3500,
  y0: 2500,
  x1: 4250,
  y1: 3600,
  half: 55,
  h: 40,
};
const FALLEN_N = Math.ceil(
  Math.hypot(FALLEN.x1 - FALLEN.x0, FALLEN.y1 - FALLEN.y0) / 40,
); // (its blocks: one every 40 of the plan's numbers at most, fallenParts)
/* where the power box's parts can turn up (the owner's): T toolbox (an empty shelf, the top, front or back of a car),
   G gas (a jerry can at a pump), F fuse (the storeroom, a pew), S switch (the restroom, a shelf, a car, a pew, a pump).
   x, y: where it lies; z: how high over the ground there (on a shelf, a car's roof, a pew) */
export const PART_SPOTS = [
  { x: 2550, y: 880, z: 150, can: "TS" }, // (the empty top shelf)
  { x: 1350, y: 1030, z: 0, can: "F" }, // (the storeroom)
  { x: 1350, y: 1430, z: 0, can: "S" }, // (the restroom)
  { x: 1850, y: 2300, z: 0, can: "GS" }, // (the west pump)
  { x: 2750, y: 2300, z: 0, can: "GS" }, // (the east pump)
  { x: 1260, y: 3200, z: CAR_TOP.h - CAR_TOP.below, can: "TS" }, // (a car's roof)
  { x: 2560, y: 3050, z: 0, can: "TS" }, // (a car's front)
  { x: 3060, y: 2770, z: 0, can: "TS" }, // (a car's back)
  { x: 1950, y: 4100, z: 45, can: "FS" }, // (a pew)
  { x: 2650, y: 4980, z: 45, can: "FS" }, // (a pew)
];
/* where E buys gas at a pump: in front of each (l4ddpower.js) */
export const PUMP_E = [
  [1850, 2300],
  [2750, 2300],
];

const inR = (x, y, r) => x >= r[0] && x < r[2] && y >= r[1] && y < r[3];
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
export function inPoly(x, y, pts) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [x1, y1] = pts[i],
      [x2, y2] = pts[j];
    if (y1 > y !== y2 > y && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1)
      c = !c;
  }
  return c;
}
/* is (x, y) open ground (inside the forest line, or on the road)? */
export const inOpen = (x, y) =>
  (y >= ROAD.y0 && y < ROAD.y1 && x >= 0 && x < GS_W) ||
  inPoly(x, y, TOP) ||
  inPoly(x, y, BOT);
/* how deep the flood is over the bed at (x, y) (world px; 0: dry), and where it's swum (WET.DEEP or more) or only in it */
export const waterAt = (x, y) => Math.max(0, FLOOD.top - groundAt(x, y));
export const inDeep = (x, y) => waterAt(x, y) >= WET.DEEP;
export const inShallow = (x, y) => waterAt(x, y) > 0 && !inDeep(x, y);
/* the ground's height: 0, but the road's bed, sloping down at its edges */
export function groundAt(x, y) {
  if (y < ROAD.y0 || y >= ROAD.y1) return 0;
  return ROAD.low * smooth(Math.min(y - ROAD.y0, ROAD.y1 - y) / ROAD.ramp);
}
/* which building (x, y) is in: 1 the gas station, 2 the chapel, 0 outside (the walls' middle lines) */
export function buildingAt(x, y) {
  if (x > STATION.x0 && x < STATION.x1 && y > STATION.y0 && y < STATION.y1)
    return 1;
  if (x > CHAPEL.x0 && x < CHAPEL.x1 && y > CHAPEL.y0 && y < CHAPEL.y1)
    return 2;
  return 0;
}

/* ---------- the props ----------
   b: layout.js' builders, { add, wallX, wallY, T }; every prop here carries map "gs" (layout.js keeps them apart from
   the cabin's). z: the ground's height under each. In the plan's numbers: build() below passes them on at K */
function planBuild(b) {
  const { T } = b,
    M = { map: "gs" };
  const put = (kind, x, y, w, d, h, o = {}) =>
    b.add(kind, x, y, w, d, h, {
      z: groundAt(x + w / 2, y + d - 1),
      ...M,
      ...o,
    });
  const solid = (kind, r, h, o = {}) =>
    put(kind, r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0, h, { solid: true, ...o });
  /* a wall along a line with gaps [a, b] in it (each piece reaches T past its ends, so a gap is clear from a to b) */
  function line(axis, at, from, to, gaps, h, o = {}) {
    let cur = from;
    for (const [a, c] of [...gaps, [to + T, to + T]].sort(
      (p, q) => p[0] - q[0],
    )) {
      const x0 = cur === from ? from : cur + T,
        x1 = a === to + T ? to : a - T;
      if (x1 > x0)
        (axis === "x" ? b.wallX : b.wallY)(at, x0, x1, h, { ...M, ...o });
      cur = c;
    }
  }
  /* a building's south wall: whole from outside; from inside only a low line, so the room shows (as the cabin's) */
  function southWall(B, gaps, o = {}) {
    line("x", B.y1, B.x0, B.x1, gaps, B.wall, {
      side: "s",
      only: "out",
      key: B.y1 + T,
      ...o,
    });
    let cur = B.x0;
    for (const [a, c] of [...gaps, [B.x1 + T, 0]]) {
      const x0 = cur === B.x0 ? B.x0 : cur + T,
        x1 = a > B.x1 ? B.x1 : a - T;
      if (x1 > x0)
        put("stub", x0 - T, B.y1 - T, x1 - x0 + 2 * T, 2 * T, 14, {
          only: "in",
          z: 0,
          /* its west end smashed where a hole in the west wall runs up to the corner (the restroom's) */
          broken:
            cur === B.x0 &&
            WALK_HOLES.some(
              (o) => o.axis === "y" && o.at === B.x0 && o.b === B.y1,
            ),
        });
      cur = c;
    }
  }
  const gapsOn = (axis, at) =>
    [...WALK_HOLES, ...BOARDED]
      .filter((o) => o.axis === axis && o.at === at)
      .map((o) => [o.a, o.b]);
  /* the gas station: its four walls with their holes, and the storeroom and the restroom on its west side */
  const S = STATION;
  line("x", S.y0, S.x0, S.x1, gapsOn("x", S.y0), S.wall, { side: "n" });
  southWall(S, gapsOn("x", S.y1), { glass: GLASS });
  line("y", S.x0, S.y0, S.y1, gapsOn("y", S.x0), S.wall);
  line("y", S.x1, S.y0, S.y1, [], S.wall);
  line(
    "y",
    INNER_DOORS[0].at,
    S.y0,
    S.y1,
    INNER_DOORS.map((d) => [d.a, d.b]),
    S.wall,
  ); // (the storeroom's door and the restroom's, onto the aisles. As tall as the outside walls, so its top meets the north
  // wall's at the corner instead of stopping short down its face: the owner's, Nov 17 05:46Z)
  line("x", 1150, S.x0, 1600, [], S.wall); // (the storeroom | the restroom)
  for (const y of [850, 1130, 1410])
    put("shelf", 1750, y, 1000, 60, 150, {
      solid: true,
      empty: y === 850,
    }); // (the top one is empty)
  put("counter", 2950, 700, 400, 110, 75, { solid: true });
  put("counter", 3250, 810, 100, 340, 75, { solid: true });
  /* the restroom: the cabin's bathroom without its tub (the owner's, Nov 17 05:46Z): the toilet, then the sink with its
     mirror over it, both against its top wall (the storeroom's, y = 1150), at the cabin's sizes, facing the same way and
     as far apart */
  const onWall = (kind, cx, wy, w, d, h, o = {}) =>
    put(kind, cx - w / 2, wy + (T * K + d) / K - d, w, d, h, o); // (own size: its back on the wall's face)
  onWall("toilet", 1250, 1150, 80, 70, 44, { solid: true });
  onWall("sink", 1405, 1150, 80, 60, 75, { solid: true });
  /* boarded holes and walk-through holes: the wall's drawing over the gap with the hole smashed through it (drawn only;
     nothing solid). In a south wall the same two ways as the wall itself: from outside all of it, the hole up to under
     the sign's band; from inside its low line, broken (the cabin's south wall's holes). In the north wall all of it,
     from both sides, see-through over a duck in the hole */
  for (const o of [...WALK_HOLES, ...BOARDED])
    if (o.axis === "x" && o.at === S.y1) {
      put("hole", o.a - T, o.at - T, o.b - o.a + 2 * T, 2 * T, 14, {
        z: 0,
        hole: o,
        low: true,
        only: "in",
      });
      put("hole", o.a - T, o.at - T, o.b - o.a + 2 * T, 2 * T, S.wall, {
        z: 0,
        hole: o,
        only: "out",
        glass: GLASS,
        key: S.y1 + T,
      });
    } else if (o.axis === "x")
      put("hole", o.a - T, o.at - T, o.b - o.a + 2 * T, 2 * T, S.wall, {
        z: 0,
        hole: o,
        fade: true,
      });
    else {
      put("hole", o.at - T, o.a - T, 2 * T, o.b - o.a + 2 * T, INNER, {
        z: 0,
        hole: o,
        boarded: !!o.out,
        key: o.b + T,
      });
      /* a walk-through hole in a north-south wall: the wall's rubble on the floor both sides, so it's found from
         inside and from outside, exactly as long as the way through it (walkSpan: the owner's, Nov 19 22:42Z). From
         outside the roof's corner is broken off over it (ROOF_HOLES), so it's seen through that (no breach drawn over
         the roof's edge any more: the owner's, Nov 19 22:41Z, "remove that") */
      if (!o.out) {
        const [ya, yb] = walkSpan(o, T);
        put("rubble", o.at - 180, ya, 360, yb - ya, 0, {
          z: 0,
          hole: o,
        });
      }
    }
  /* outside the gas station: the canopy over the pumps (a roof only), the pumps, the generator and the power box, the car
   with its hood up */
  put(
    "canopy",
    CANOPY.x0,
    CANOPY.y0,
    CANOPY.x1 - CANOPY.x0,
    CANOPY.y1 - CANOPY.y0,
    0,
    {
      z: CANOPY.z,
      key: CANOPY.y1,
    },
  );
  /* the ladder leaning on the canopy's left side: its feet out on the ground, up to the canopy's edge and its hoops over
     onto the roof (its own picture, stationart.js leanLadderSVG) */
  put(
    "leanladder",
    PUMP_LADDER.at - PUMP_LEAN - 6,
    PUMP_LADDER.y0,
    PUMP_LEAN + 40,
    PUMP_LADDER.y1 - PUMP_LADDER.y0,
    CANOPY.z + 50,
    { zt: CANOPY.z, hoopKey: CANOPY.y1 + 2 },
  );
  put(
    "plank",
    PLANK.x0,
    PLANK.y0,
    PLANK.x1 - PLANK.x0,
    PLANK.y1 - PLANK.y0,
    PLANK.z1 + 16,
    {
      z: 0,
      key: PLANK.key,
      z0: PLANK.z0,
      z1: PLANK.z1,
      rest: REST,
    },
  );
  for (const p of PUMPS) solid("pump", p, 140);
  /* the props made of boxes: solid up to their lowest top, and over it their tops are floors (boxDeck below), as a car's */
  const boxed = (kind, r, h, low, o) =>
    solid(kind, r, h, {
      top: groundAt((r.x0 + r.x1) / 2, r.y1 - 1) + low,
      pass: true,
      climb: true,
      ...o,
    });
  boxed("dumpster", DUMPSTER, DUMPSTER.h, DUMPSTER.h - DUMPSTER.slope, {
    slope: DUMPSTER.slope,
  });
  for (const p of PALLETS)
    boxed("pallets", p, p.layers * PALLET.ph, p.layers * PALLET.ph, {
      layers: p.layers,
    });
  solid(
    "generator",
    { x0: GEN.x0, y0: GEN.y0 + 20, x1: GEN.x1 - 60, y1: GEN.y1 - 20 },
    100,
  );
  put("l4power", POWER_SPOT.x - 34, POWER_SPOT.y - 14, 68, 28, 120, {
    solid: true,
  });
  /* the turned cars: their pictures in strips, each in front of a duck or behind it by how far south the car reaches
     across it (turnSouth); under them blocks (out to its corners) that stop a shot up to the car's top there, the sides zombies climb
     (zombieroofs.js wallUnder: climb). Their tops are floors (vehicles.js turnedDeck) */
  for (const t of TURNED) {
    const z = groundAt(t.x, t.y),
      [u0, v0, pw, ph] = t.pic,
      T = CAR_TOP;
    for (let i = 0; i < t.strips; i++) {
      const x = t.x + u0 + i * TURN_STRIP,
        w = Math.min(TURN_STRIP, pw - i * TURN_STRIP);
      put("turnedcar", x, t.y + v0, w, ph, 0, {
        z,
        key: turnSouth(t, x, x + w),
        url: `tools/pixel-src/props/${t.look}-${i}.png`,
      });
    }
    // (12 by 9 blocks: the fewest 40-wide squares on this turn that leave no gap in the car for a shot to pass)
    for (let i = 0; i <= 11; i++)
      for (let j = 0; j <= 8; j++) {
        const u = -200 + (i * 400) / 11,
          [x, y] = turnAt(t, u, -100 + j * 25),
          top =
            u > T.glass[0] - 210 && u < T.glass[1] - 210
              ? T.h - T.below
              : T.waist;
        put("turnedblock", x - 20, y - 20, 40, 40, T.h, {
          z,
          solid: true,
          pass: true,
          climb: true,
          layer: "none",
          top: z + top,
        });
      }
  }
  /* a car: solid up to its waist (over it, its top is a floor: vehicles.js carDeck). Walking into it is its floor's too
     (layout.js standable), so a jump that reaches its hood lands on it (a duck jumps 0.3 of an elevation, the hood's
     height: the owner's, Nov 21 10:48 ET) */
  const car = (r, o) => {
    const T = CAR_TOP,
      z = groundAt((r.x0 + r.x1) / 2, r.y1 - 1),
      w = r.x1 - r.x0,
      east = r !== HOOD && carEast(r.x0 * K, r.y0 * K, false);
    put(
      "carglass",
      r.x0 + (east ? T.glass[0] : w - T.glass[1]),
      r.y0 + T.side + 2,
      T.glass[1] - T.glass[0],
      r.y1 - r.y0 - 2 * (T.side + 2),
      T.h - T.below - T.waist,
      {
        solid: true,
        pass: true,
        layer: "none",
        z: z + T.waist,
        top: z + T.h - T.below,
        car: o.car,
      },
    ); // (its glass and roof: they stop a shot up to the roof; walking over them is its floor's)
    return solid("car", r, T.h, { top: z + T.waist, pass: true, ...o });
  };
  car(HOOD, { hood: true, smash: "side" });
  CARS.forEach((c, i) => car(c, { ...CAR_LOOKS[i], car: i })); // (car: its index, so a push moves it: layout.js carAt)
  /* the fallen tree: its drawing, and its blocks (fallenParts) */
  {
    const F = FALLEN;
    put(
      "fallen",
      Math.min(F.x0, F.x1) - F.half,
      Math.min(F.y0, F.y1) - F.half,
      Math.abs(F.x1 - F.x0) + 2 * F.half,
      Math.abs(F.y1 - F.y0) + 2 * F.half,
      F.h,
      {
        fallen: F,
        key: (F.y0 + F.y1) / 2,
      },
    );
    for (const q of fallenParts())
      put("fallenpart", q.x0, q.y0, q.x1 - q.x0, q.y1 - q.y0, F.h, {
        solid: true,
        layer: "none",
        top: q.top,
      });
  }
  /* the rest of the fence round the map: west and east down to the road's edges, then the north and south sides, seen
     face on (fencex), and where they meet a piece that joins them (fencecorner: the owner's, Nov 28 04:58Z) */
  for (const x of [RIM.x0, RIM.x1])
    for (const [a, c] of [
      [RIM.y0, ROAD.y0],
      [ROAD.y1, RIM.y1],
    ])
      for (let y = a; y < c; y += 200) {
        const e = Math.min(c, y + 200);
        put("fence", x - 6, y, 12, e - y, FENCE_H, { solid: true, key: e });
      }
  /* and where the west and east fences stop at the road, a pillar, then the north and south fence on out along both
     sides of the road past the map's edges, so nobody gets caught on a fence's end (the owner's, Nov 29 02:00Z) */
  for (const x of [RIM.x0, RIM.x1])
    for (const y of [RIM.y0, RIM.y1, ROAD.y0, ROAD.y1])
      put("fencecorner", x - 6, y - 6, 12, 12, FENCE_H, { key: y + 7 });
  const sides = [
    ...[RIM.y0, RIM.y1].map((y) => [y, RIM.x0, RIM.x1]),
    ...[ROAD.y0, ROAD.y1].flatMap((y) => [
      [y, -OUT_ROAD, RIM.x0],
      [y, RIM.x1, GS_W + OUT_ROAD],
    ]),
  ];
  for (const [y, a, c] of sides)
    for (let x = a; x < c; x += 400) {
      const e = Math.min(c, x + 400);
      put("fencex", x, y - 6, e - x, 12, FENCE_H, {
        solid: true,
        key: y + 6,
        fy: 0, // (feet stop right at its line, north or south of it, where it's drawn standing: the owner's, Nov 28 04:05Z)
      });
    }
  /* the chapel: its walls (the wide entrance in the north wall, boarded windows down both sides), the tower, the altar
     with the Angel machine on it, the Priest beside it, and the pews: two rows down each side of the aisle, a few broken
     in half or missing (the owner's plan) */
  const C = CHAPEL;
  line("x", C.y0, C.x0, C.x1, [[CHAPEL_DOOR.a, CHAPEL_DOOR.b]], C.wall, {
    side: "n",
  });
  /* its entrance, the same size, smashed through the wall like the gas station's north holes (the owner's, Nov 19
     19:58Z: "make the hole on the church be like a destroyed hole as well. It's still the same size, but it's destroyed
     to indicate destruction") */
  put(
    "hole",
    CHAPEL_DOOR.a - T,
    C.y0 - T,
    CHAPEL_DOOR.b - CHAPEL_DOOR.a + 2 * T,
    2 * T,
    C.wall,
    {
      z: 0,
      hole: {
        id: "ch-door",
        axis: "x",
        at: C.y0,
        a: CHAPEL_DOOR.a,
        b: CHAPEL_DOOR.b,
      },
      fade: true,
    },
  );
  southWall(C, []);
  /* the ladder up the gas station's back wall, outside it: drawn behind the wall (the roof's edge hides all but its
     hoops, the roof goes see-through over a duck climbing it); up to the roof and its hoops over the edge */
  put(
    "ladder",
    LADDER.x0 - 20,
    LADDER.at - T - 10,
    LADDER.x1 - LADDER.x0 + 40,
    10,
    S.wall + 46,
    { only: "out" },
  );
  /* the roofs, seen from outside (inside, they go, and the outside goes dark: world.js) */
  for (const B of [S, C])
    put("gsroof", B.x0 - 30, B.y0 - 30, B.x1 - B.x0 + 60, B.y1 - B.y0 + 60, 0, {
      z: B.wall,
      only: "out",
      fade: true,
      soldier:
        B === S ? [SOLDIER.x - (B.x0 - 30), SOLDIER.y - (B.y0 - 30)] : null, // (on the roof's own drawing: it goes see-through with it)
      holes:
        B === S
          ? ROOF_HOLES.map((o) => [
              o.x0 - (B.x0 - 30),
              o.y0 - (B.y0 - 30),
              o.x1 - o.x0,
              o.y1 - o.y0,
              ...(o.corner ? [o.corner] : []),
            ])
          : null, // (the same, the holes broken through it)
      key: B.y1 + 2 * T, // (in front of the south wall's top: the roof's edge (the sign's red band) covers it, no grey slab over the red: the owner's, Nov 17 05:46Z)
      box: {
        l: B.x0 - 30,
        t: B.y0 - 30 - B.wall,
        w: B.x1 - B.x0 + 60,
        h: B.y1 - B.y0 + 60 + B.wall,
      },
      bldg: B,
    });
  line("y", C.x0, C.y0, C.y1, gapsOn("y", C.x0), C.wall);
  line("y", C.x1, C.y0, C.y1, gapsOn("y", C.x1), C.wall);
  solid("tower", TOWER, TOWER.h);
  /* no altar (the owner's, Nov 17 05:46Z: the raised white platform read as a coffin); the Angel machine stands on the
     floor against the south wall, and that wall turns see-through while it hides a quarter of it (keep: world.js) */
  put("l4angel", ANGEL.x - 65, ANGEL.y - 40, 130, 53, 140, {
    z: 0,
    keep: true,
    solid: true,
    fade: true,
  }); // (solid, as big as its drawing's base: nobody walks through it or into it, the owner's, Nov 17 11:07Z; see-through
  // like the walls while it hides a duck or a zombie behind it, Nov 17 12:29Z)
  put("priest", PRIEST.x - 30, PRIEST.y - 20, 60, 40, 90, {});
  put("corpse", BODY_AT.x - 70, BODY_AT.y - 35, 140, 70, 16, {
    z: 0,
    who: "body",
  }); // (lying on the floor: nothing stops on him)
  put("corpse", TROOPER.x - 70, TROOPER.y - 35, 140, 70, 16, {
    z: 0,
    who: "trooper",
  }); // (the trooper, inside the gas station by the counter: the same)
  const PEWS = {
    L: {
      a: 1700,
      b: 2200,
      k: ["full", "miss", "half", "full", "full", "half"],
      cut: [200, 310, 15],
    },
    R: {
      a: 2400,
      b: 2900,
      k: ["half", "full", "full", "miss", "half", "full"],
      cut: [190, 300, -10],
    },
  };
  for (let i = 0; i < 6; i++) {
    const y = 4050 + 220 * i;
    for (const P of Object.values(PEWS)) {
      const k = P.k[i];
      if (k === "full") put("pew", P.a, y, P.b - P.a, 80, 45, { solid: true });
      if (k === "half") {
        put("pew", P.a, y, P.cut[0], 80, 45, { solid: true, broken: "e" });
        put("pew", P.a + P.cut[1], y + P.cut[2], P.b - P.a - P.cut[1], 80, 45, {
          solid: true,
          broken: "w",
        });
      }
    }
  }
  /* the electric lights, dark till the power comes on (l4ddpower.js): white tubes in the gas station and under the
     canopy over the pumps, the shop's light spilling out through its glass front, warm lamps down the chapel and one
     over its door. Each is only its pool of light (nothing drawn: layer none) */
  const lamp = (x, y, z, only, r, c, k, stut) =>
    put("gslamp", x, y, 1, 1, 0, {
      layer: "none",
      only,
      light: { x, y, z, r, c, k, el: true, ...(stut ? { stut } : {}) },
    }); // (stut: one that stutters now and then, flicker.js)
  const TUBE = "#dfe8ff",
    WARM = "#ffd9a0";
  let t = 0; // (the shop's four corner tubes, the restroom's and the canopy's middle one stutter: t1 … t6)
  for (const x of [2000, 2600, 3200])
    for (const y of [850, 1420])
      lamp(x, y, 170, "in", 420, TUBE, 0.5, x === 2600 ? "" : `t${++t}`);
  lamp(1350, 850, 170, "in", 280, TUBE, 0.45); // (the storeroom)
  lamp(1350, 1450, 170, "in", 260, TUBE, 0.45, "t5"); // (the restroom)
  for (const x of [2300, 3000]) lamp(x, S.y1 + 90, 0, "out", 380, TUBE, 0.35);
  for (const x of [1750, 2300, 2850])
    lamp(
      x,
      (CANOPY.y0 + CANOPY.y1) / 2,
      CANOPY.z - 10,
      "out",
      480,
      TUBE,
      0.6,
      x === 2300 ? "t6" : "",
    );
  lamp(2300, 3950, 200, "in", 420, WARM, 0.5);
  for (const y of [4500, 5100])
    for (const x of [1950, 2650]) lamp(x, y, 200, "in", 420, WARM, 0.5);
  lamp(2300, 5500, 200, "in", 400, WARM, 0.5);
  lamp(
    (CHAPEL_DOOR.a + CHAPEL_DOOR.b) / 2,
    C.y0 - 60,
    230,
    "out",
    320,
    WARM,
    0.45,
  );
  /* the forest */
  forest(put);
}

/* ---------- the forest ----------
   The owner's line is only an idea of how thick the trees grow (the owner, Nov 17 03:34Z): past it they stand close, a
   crown over every step, and inside it they thin out but never stop. Nothing stands on the line itself, ducks and
   zombies cross it either way, and only the trunks stop anyone (stationart.js draws each tree as its trunk, its crown
   over the ducks and its shade on the ground; shapes.js puts them, world.js turns a crown see-through over a duck).
   Seeded, so every device grows the same trees. */
const rng = (
  (s) => () =>
    (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296
)(20261116);
/* the line's edges: TOP's and BOT's but their sides on the road (open) and TOP's west end (the fence is there), and the
   road's own edges east of them, where the forest comes down to it */
const EDGES = [
  ...[TOP, BOT].flatMap((P) =>
    P.slice(1)
      .map((b, i) => [P[i], b])
      .filter(([a, b]) => a[0] > 0 || b[0] > 0),
  ),
  [
    [3600, ROAD.y0],
    [GS_W, ROAD.y0],
  ],
  [
    [4250, ROAD.y1],
    [GS_W, ROAD.y1],
  ],
];
/* spots just inside the line, every 100 along it, where zombies come out of the trees (l4ddrules.js: the owner's, Nov 16
   23:23Z, half of them while nobody sees a zombie) */
export const LINE_SPOTS = EDGES.flatMap(([[ax, ay], [bx, by]]) => {
  const len = Math.hypot(bx - ax, by - ay),
    out = [];
  let nx = (by - ay) / len,
    ny = -(bx - ax) / len;
  if (!inOpen((ax + bx) / 2 + nx * 10, (ay + by) / 2 + ny * 10)) {
    nx = -nx;
    ny = -ny;
  } // (inward: the open side)
  for (let t = 50; t < len - 50; t += 100) {
    const x = ax + ((bx - ax) * t) / len + nx * 130,
      y = ay + ((by - ay) * t) / len + ny * 130;
    if (inOpen(x, y) && !(y >= ROAD.y0 && y < ROAD.y1)) out.push([x, y]);
  }
  return out;
});
/* the distance from (x, y) to the nearest edge of the line */
function toLine(x, y) {
  let best = Infinity;
  for (const [[ax, ay], [bx, by]] of EDGES) {
    const dx = bx - ax,
      dy = by - ay,
      t = Math.max(
        0,
        Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)),
      );
    best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return best;
}
/* the open ground trees keep off: the buildings and round them, the road and its sides, under the canopy, the pumps'
   lanes, the cars, the generator, in front of the chapel's entrance */
const CLEAR = [
  [STATION.x0 - 110, STATION.y0 - 110, STATION.x1 + 110, STATION.y1 + 150],
  [CHAPEL.x0 - 110, CHAPEL.y0 - 220, TOWER.x1 + 110, CHAPEL.y1 + 110],
  [0, ROAD.y0 - 110, GS_W, ROAD.y1 + 110],
  [CANOPY.x0 - 110, CANOPY.y0 - 80, CANOPY.x1 + 110, CANOPY.y1 + 110],
  [1150, STATION.y1, 3450, ROAD.y0], // (the concrete in front of the gas station: dpground.js)
  [GEN.x0 - 110, GEN.y0 - 110, GEN.x1 + 110, GEN.y1 + 110],
  [HOOD.x0 - 180, HOOD.y0 - 110, HOOD.x1 + 110, HOOD.y1 + 110],
];
/* the trees' sizes, in the world's own px (a duck is 64; stationtrees.js draws them so): each look's leaves, w across
   and h from back to front, their middle CROWN_LIFT of h over the trunk's foot; a trunk's body w across, its foot
   flared to flare times that on the ground */
export const SWAMP_CROWN = {
  cypress: [
    { w: 230, h: 190 },
    { w: 250, h: 176 },
    { w: 200, h: 170 },
  ],
  oak: [
    { w: 330, h: 250 },
    { w: 350, h: 236 },
    { w: 290, h: 230 },
  ],
  willow: [
    { w: 280, h: 230 },
    { w: 300, h: 214 },
    { w: 250, h: 214 },
  ],
};
export const SWAMP_TRUNK = {
    cypress: { w: 40, flare: 1.9 },
    oak: { w: 54, flare: 1.4 },
    willow: { w: 44, flare: 1.6 },
  },
  CROWN_LIFT = 0.3;
/* which tree grows at a spot, from its id (the same on every device): about 3 cypresses to 3 willows to 2 oaks, each in
   one of its three looks, two seeds, and mirrored half the time (shapes.js draws it) */
const SWAMP_MIX = [
  "cypress",
  "cypress",
  "cypress",
  "willow",
  "willow",
  "willow",
  "oak",
  "oak",
];
export function swampPick(id) {
  const h = hash(id + "k");
  return {
    kind: SWAMP_MIX[Math.floor(h * SWAMP_MIX.length)],
    v: Math.floor(((h * 97) % 1) * 3),
    flip: (h * 991) % 1 < 0.5,
    seed: 1 + Math.floor(((h * 7919) % 1) * 2),
  };
}
/* a tree's size k from big (0.85 … 1.15: drawn 0.9 … 1.08 of its own) */
export const treeK = (big) => 0.9 + (big - 0.85) * 0.6;
/* a tree as big as it's drawn (E4, the owner's, Nov 21: "elevation follows size; the trunk drawn and hit in the same
   top-down perspective as everything else; you can't land on a trunk's top, you fall off it the way you came, and only
   clear it by jumping over"): as tall as its leaves' top over its foot (their middle, then half of them), and its
   trunk's foot as drawn, flared on the ground (about a duck across, the owner's sketch), stops whoever is under that
   top, half as deep as it is wide (the ground's slant, as the drawn foot). noLand: layout.js landOff */
function treeFit(p) {
  const { kind, v } = swampPick(p.id),
    k = treeK(p.big),
    cx = p.x + p.w / 2,
    cy = p.y + p.d / 2,
    { w, flare } = SWAMP_TRUNK[kind],
    hw = (w / 2) * flare * k;
  p.h = SWAMP_CROWN[kind][v].h * (CROWN_LIFT + 0.5) * k;
  p.top = p.z + p.h;
  p.block = [cx - hw, cy - hw / 2, cx + hw, cy + hw / 2];
}
/* how far apart two trees stand at least: past the line, just inside it, and further in. Half as many trees as the
   first forest (the owner's, Nov 17 05:46Z: sparser), and a duck or a zombie walks between any two trunks */
const APART = { out: 380 / K, near: 400 / K, far: 520 / K },
  /* how likely a spot grows a tree: past the line, inside it within NEAR of it, and further in */
  GROW = { out: 0.92, near: 0.14, far: 0.075 }, // (inside the line, a quarter of what grew there: the owner's, Nov 29 01:49Z, "far less trees")
  NEAR = 260 / K;
/* the fallen tree's blocks, in the numbers FALLEN has now (the plan's while planBuild runs, then world px): squares along
   its line, every 40 at most, their tops on a straight line h over the ground at its two ends */
function fallenParts() {
  const F = FALLEN,
    n = FALLEN_N,
    g0 = groundAt(F.x0, F.y0),
    g1 = groundAt(F.x1, F.y1),
    r = F.half * 0.8;
  return Array.from({ length: n + 1 }, (_, k) => {
    const x = F.x0 + ((F.x1 - F.x0) * k) / n,
      y = F.y0 + ((F.y1 - F.y0) * k) / n;
    return {
      x0: x - r,
      y0: y - r,
      x1: x + r,
      y1: y + r,
      top: g0 + ((g1 - g0) * k) / n + F.h,
    };
  });
}
/* the fallen tree's line: no tree stands on it */
const toFallen = (x, y) => {
  const { x0, y0, x1, y1 } = FALLEN,
    dx = x1 - x0,
    dy = y1 - y0,
    t = Math.max(
      0,
      Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy)),
    );
  return Math.hypot(x - x0 - t * dx, y - y0 - t * dy);
};
/* a tree by a building's wall stands far enough out that the zombies pass it several abreast (the owner's, Nov 22
   18:07Z: "zombie ducks getting stuck on a tree ... not moving around it", the tree by the gas station's east wall: its
   flared trunk left a gap one zombie wide, and the rest queued behind it). A tree closer than WALL_ROOM to one is moved
   straight out to it once the forest has picked it, so the forest keeps its trees and their looks (their ids) */
const WALL_ROOM = 260, // (plan px: about 156 of the world's, a big trunk's foot and two zombies)
  WALLED = [STATION, CHAPEL, TOWER, GEN];
function offWalls(x, y) {
  const rs = WALLED.map((b) => [
      b.x0 - WALL_ROOM,
      b.y0 - WALL_ROOM,
      b.x1 + WALL_ROOM,
      b.y1 + WALL_ROOM,
    ]),
    clear = ([u, v]) => !rs.some((r) => inR(u, v, r)),
    ways = rs
      .filter((r) => inR(x, y, r))
      .flatMap((r) => [
        [r[0] - 1, y],
        [r[2], y],
        [x, r[1] - 1],
        [x, r[3]],
      ]); // (out of each it stands in, by each side: the nearest that's clear of them all)
  if (!ways.length) return [x, y];
  ways.sort(
    (p, q) => Math.hypot(p[0] - x, p[1] - y) - Math.hypot(q[0] - x, q[1] - y),
  );
  return ways.find(clear) || ways[0];
}
/* no tree through the fence round the map (the owner's, Nov 28 04:58Z: "any tree that is no clipping through a fence
   ... moved either outside a fence or inside"): every tree stands inside it, its leaves clear of the west and east
   fences (the widest tree's half, which a fence piece would otherwise draw across) and its trunk clear of the north and
   south ones (a tree there sorts in front of the north fence and behind the south one, as it stands). Moved, not
   dropped, so the forest keeps its trees and their looks (their ids) */
const WIDEST = Math.max(
    ...Object.values(SWAMP_CROWN).flatMap((v) => v.map((c) => c.w)),
  ),
  DEEPEST = Math.max(
    ...Object.values(SWAMP_CROWN).flatMap((v) => v.map((c) => c.h)),
  ),
  RIM_ROOM = { x: (WIDEST * treeK(1.15)) / 2 / K, y: 120 },
  offRim = (x, y) => [
    Math.min(RIM.x1 - RIM_ROOM.x, Math.max(RIM.x0 + RIM_ROOM.x, x)),
    Math.min(RIM.y1 - RIM_ROOM.y, Math.max(RIM.y0 + RIM_ROOM.y, y)),
  ];
/* no tree's leaves over a building, a car, the pumps and their canopy, the plank, the generator or a prop, so they all
   show and the busy ground round them stays open (the owner's, Dec 1 22:26Z: cmsg_01LTpp6fzv8sfYUR5KoHADKtFG5phJda4NwpaUDCPrG2YM):
   the most the biggest crown spreads from its trunk's foot (CROWN_LIFT of it up, stationtrees.js), in the plan's numbers */
const crownOf = (x, y) => {
  const k = treeK(1.15) / K,
    w = (WIDEST * k) / 2,
    h = DEEPEST * k;
  return [x - w, y - h * (CROWN_LIFT + 0.5), x + w, y + h * (0.5 - CROWN_LIFT)];
};
const overR = (a, r) =>
  a[0] < r.x1 && a[2] > r.x0 && a[1] < r.y1 && a[3] > r.y0;
const SEEN = [
  STATION,
  CHAPEL,
  TOWER,
  CANOPY,
  GEN,
  HOOD,
  PLANK,
  DUMPSTER,
  ...CARS,
  ...PUMPS,
  ...PALLETS,
  ...TURNED,
];
function forest(put) {
  const tree = (cx, cy, big) =>
    put("tree", cx - 18, cy - 12, 36, 24, 0, {
      z: groundAt(cx, cy),
      solid: true,
      big,
      noLand: true,
      fit: treeFit, // (its height and its trunk: layout.js runs it once its id is known)
    });
  /* every spot on a jittered grid, the forest's own way: past the line close together, inside it further apart the
     further in; a spot grows a tree if the dice say so and no tree stands within APART of it (a grid of buckets keeps
     that look quick) */
  const B = APART.far,
    bucket = new Map(),
    keyOf = (x, y) => Math.floor(x / B) * 1000 + Math.floor(y / B),
    near = (x, y, d) => {
      const bx = Math.floor(x / B),
        by = Math.floor(y / B);
      for (let i = bx - 1; i <= bx + 1; i++)
        for (let j = by - 1; j <= by + 1; j++)
          for (const [a, b] of bucket.get(i * 1000 + j) || [])
            if (Math.hypot(a - x, b - y) < d) return true;
      return false;
    };
  const STEP = 90 / K;
  for (let gy = STEP / 2; gy < GS_H; gy += STEP)
    for (let gx = STEP / 2; gx < GS_W; gx += STEP) {
      const x = gx + (rng() - 0.5) * STEP * 0.9,
        y = gy + (rng() - 0.5) * STEP * 0.9,
        roll = rng(),
        big = 0.85 + rng() * 0.3;
      if (x < 0 || x > GS_W || y < 0 || y > GS_H) continue;
      if (y >= ROAD.y0 - 60 && y < ROAD.y1 + 60) continue; // (the road runs on through the trees)
      if (toFallen(x, y) < 160) continue;
      const open = inOpen(x, y);
      if (
        (open && CLEAR.some((r) => inR(x, y, r))) ||
        [...CARS, ...PUMPS, DUMPSTER, ...PALLETS, ...TURNED].some((r) =>
          inR(x, y, [r.x0 - 120, r.y0 - 120, r.x1 + 120, r.y1 + 120]),
        ) // (no trunk by a car or a prop, even one past the line)
      )
        continue;
      const zone = !open ? "out" : toLine(x, y) < NEAR ? "near" : "far";
      if (roll > GROW[zone] || near(x, y, APART[zone])) continue;
      const [tx, ty] = offRim(...offWalls(x, y));
      if (SEEN.some((r) => overR(crownOf(tx, ty), r))) continue;
      const k = keyOf(x, y);
      if (!bucket.has(k)) bucket.set(k, []);
      bucket.get(k).push([x, y]);
      tree(tx, ty, big);
    }
}

/* ---------- the map at K of the plan ----------
   The props are made once in the plan's numbers (planBuild, its wall thickness T / K so it comes out as T), then every
   number here is turned to K of itself: the exported places and sizes in place (so whatever holds one of them, a prop's
   hole or building, sees the new one), and each prop's place, size, height and options as build() hands it on. The
   strength of a light (k) and its flicker stay. The cabin's own things keep their size, only their place moves */
const KEEP = new Set([
    "k",
    "flick",
    "out",
    "big",
    "car",
    "layers",
    "deg",
    "strips",
  ]),
  OWN_SIZE = new Set(["priest", "l4angel", "l4power", "toilet", "sink"]),
  done = new Set();
function scaled(o) {
  if (!o || typeof o !== "object" || done.has(o)) return o;
  done.add(o);
  for (const a of Object.keys(o)) {
    const v = o[a];
    if (typeof v === "number") {
      if (!KEEP.has(a)) o[a] = v * K;
    } else scaled(v);
  }
  return o;
}
const atK = (v, a) =>
  typeof v === "number"
    ? KEEP.has(a)
      ? v
      : v * K
    : !v || typeof v !== "object" || done.has(v)
      ? v
      : Array.isArray(v)
        ? v.map((x) => atK(x))
        : Object.fromEntries(Object.entries(v).map(([q, x]) => [q, atK(x, q)]));
const CALLS = [];
planBuild({
  add: (...a) => CALLS.push(["add", ...a]),
  wallX: (...a) => CALLS.push(["wallX", ...a]),
  wallY: (...a) => CALLS.push(["wallY", ...a]),
  T: 12 / K,
});
for (const o of [ROAD, WATER, TOP, BOT, STATION, CHAPEL, TOWER, RIM]) scaled(o);
for (const o of [
  WALK_HOLES,
  BOARDED,
  GLASS,
  CHAPEL_DOOR,
  INNER_DOORS,
  LADDER,
  PUMP_LADDER,
  ROOF_HOLES,
  GEN,
  POWER_SPOT,
  HOOD,
  PLANK,
])
  scaled(o);
for (const o of [PRIEST, ANGEL, START, CARS, PUMPS, CANOPY, FALLEN]) scaled(o);
for (const o of [DUMPSTER, PALLETS, TURNED]) scaled(o);
for (const o of [BODY_AT, SOLDIER, FLARE, TROOPER]) scaled(o);
for (const o of [PART_SPOTS, PUMP_E, LINE_SPOTS]) scaled(o);
GS_W *= K;
GS_H *= K;
FENCE_H *= K;
SHORE *= K;
/* the flood, for every walker's one water rule (layout.js wetK): its floor, its bed's lowest (the map's elevation 0),
   its top (where it meets the banks, SHORE in) and its depth over that floor */
export const FLOOD = { floor: ROAD.low };
FLOOD.top = groundAt(GS_W, ROAD.y0 + SHORE);
FLOOD.depth = FLOOD.top - FLOOD.floor;
/* Part B: what a duck stands on over the ground (layout.js floorAt), at K already. The two roofs at their walls' height,
   as wide as their drawing (30 past the walls), the gas station's with its two holes (a duck falls through them), and
   the canopy over the pumps. key: the depth its top is drawn at (a duck on it is drawn just in front of it); bldg: the
   building it covers (a duck on it is outside, the building under it out of sight) */
const OVER = 30 * K;
/** @typedef {{ kind: string, x0: number, y0: number, x1: number, y1: number, h: number, key: number, holes: any[],
    bldg: number, hAt?: (x: number, y: number) => number, inside?: (x: number, y: number) => boolean, solid?: boolean,
    hop?: boolean, thin?: boolean, roof?: { x0: number, y0: number, x1: number, y1: number }, hood?: boolean,
    car?: number }} Deck (what a duck stands on: hop, a zombie hops up onto it, zombies.js) */
/** @type {Deck[]} */
export const DECKS = [
  ...[STATION, CHAPEL].map((B, i) => ({
    kind: "roof",
    x0: B.x0 - OVER,
    y0: B.y0 - OVER,
    x1: B.x1 + OVER,
    y1: B.y1 + OVER,
    h: B.wall,
    key: B.y1 + 24, // (the roof's own: planBuild's B.y1 + 2T)
    holes: B === STATION ? ROOF_HOLES : [],
    bldg: i + 1,
  })),
  {
    kind: "canopy",
    x0: CANOPY.x0,
    y0: CANOPY.y0,
    x1: CANOPY.x1,
    y1: CANOPY.y1,
    h: CANOPY.z,
    key: CANOPY.y1,
    holes: [],
    bldg: 0,
  },
];
/* every car's top: a floor over it (vehicles.js carDeck); car i's moved (ox, oy) world px from its place (carpush.js),
   its look and its height kept */
const carZ = (c) => groundAt((c.x0 + c.x1) / 2, c.y1 - 1);
export function carDeckAt(i, ox, oy) {
  const c = CARS[i],
    b = { x0: c.x0 + ox, y0: c.y0 + oy, x1: c.x1 + ox, y1: c.y1 + oy };
  return { ...carDeck(b, carEast(c.x0, c.y0, false), carZ(c), K), car: i };
}
DECKS.push(
  carDeck(HOOD, false, carZ(HOOD), K, true),
  ...CARS.map((c, i) => carDeckAt(i, 0, 0)),
  {
    kind: "plank",
    x0: PLANK.x0,
    y0: PLANK.y0,
    x1: PLANK.x1,
    y1: PLANK.y1,
    h: PLANK.z1,
    hAt: (x) =>
      PLANK.z1 +
      (PLANK.z0 - PLANK.z1) *
        Math.min(1, Math.max(0, (x - PLANK.x0) / (PLANK.x1 - PLANK.x0))),
    key: PLANK.key,
    holes: [],
    bldg: 0,
    thin: true, // (slats with gaps: seen through, layout.js seeLine)
  }, // (the plank: a slope from the car's roof up to the canopy)
);
/* a prop's top made of boxes (DUMPSTER, PALLETS): a floor over its box at its drawn height, the dumpster's lid sloping
   down to its front edge; solid all the way down, its sides climbed (zombieroofs.js wallUnder: climb), a hop up as a
   car's (hop) */
const boxDeck = (kind, r, h, slope = 0) => {
  const z = groundAt((r.x0 + r.x1) / 2, r.y1 - 1),
    hAt = (x, y) =>
      z + h - slope * Math.min(1, Math.max(0, (y - r.y0) / (r.y1 - r.y0)));
  return {
    kind,
    x0: r.x0,
    y0: r.y0,
    x1: r.x1,
    y1: r.y1,
    h: z + h,
    hAt,
    key: r.y1,
    holes: [],
    bldg: 0,
    solid: true,
    hop: true,
    roof: { x0: r.x0, y0: r.y0, x1: r.x1, y1: r.y1 }, // (where a zombie jumps from: zombieroofs.js leapOf)
  };
};
DECKS.push(
  boxDeck("dumpster", DUMPSTER, DUMPSTER.h, DUMPSTER.slope),
  ...PALLETS.map((p) => boxDeck("pallets", p, p.layers * PALLET.ph * K)),
  ...TURNED.map((t) => turnedDeck(t.x, t.y, t.deg, groundAt(t.x, t.y), K)),
);
/* the fallen tree's top: a floor over its blocks, each at its own top, so a duck lands on it and walks its length (the
   ground is the only floor under a top that isn't a deck: layout.js floorH), solid all the way down as a car's
   (vehicles.js carDeck). It has no walls, so no zombie climbs it (zombieroofs.js climbSpot) */
{
  const parts = fallenParts(),
    at = (x, y) =>
      parts.filter((q) => x >= q.x0 && x < q.x1 && y >= q.y0 && y < q.y1),
    F = FALLEN;
  DECKS.push(
    /** @type {(typeof DECKS)[0]} */ ({
      kind: "log",
      x0: Math.min(...parts.map((q) => q.x0)),
      y0: Math.min(...parts.map((q) => q.y0)),
      x1: Math.max(...parts.map((q) => q.x1)),
      y1: Math.max(...parts.map((q) => q.y1)),
      h: Math.max(...parts.map((q) => q.top)),
      hAt: (x, y) => Math.max(0, ...at(x, y).map((q) => q.top)),
      inside: (x, y) => at(x, y).length > 0,
      key: (F.y0 + F.y1) / 2,
      holes: [],
      bldg: 0,
      solid: true,
    }),
  );
}
export function build(b) {
  for (const [f, ...a] of CALLS) {
    if (f !== "add") {
      const [at, a0, a1, h, o] = a;
      b[f](at * K, a0 * K, a1 * K, h * K, atK(o || {}));
      continue;
    }
    const [kind, x, y, w, d, h, o] = a;
    if (OWN_SIZE.has(kind))
      b.add(kind, (x + w / 2) * K - w / 2, (y + d) * K - d, w, d, h, atK(o));
    else b.add(kind, x * K, y * K, w * K, d * K, h * K, atK(o));
  }
}
