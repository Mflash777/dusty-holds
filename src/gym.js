// The gym's layout: rooms, doors, wall panels, routes and all 15,000 holds. Seeded, so it is identical
// every load (saves store hold numbers, so finished rooms never change: grow the gym by adding rooms at the end).
import { reachAt, gradeFor } from './economy.js';

const D = Math.PI / 180;
export const EYE = 1.65;
export const HALL = { x: 60, z: 36, h: 16 };
export const DESK = { x: 0, z: 19 };
export const ENTRANCE = { x: 28.2, w: 2.7, h: 2.9 }; // the front doors, in the outside wall of the Front Room
// Chalk drops: somewhere to sell in every room but the first, which has the front desk. [room, x, z, facing in degrees]
export const DROPS = [['kids', -31.1, 20.6, -90], ['training', 31.1, 29.2, 90], ['mid', 12, 9.1, 180], ['loft', -37.4, -7.1, 0], ['night', 31.1, 5, 90], ['garden', 65.8, 12.9, 0], ['great', 5.4, -15, 180], ['pit', 36.8, -12.9, 180], ['cave', -31.1, -28.2, -90], ['tower', -36.7, -36.9, 180]].map(([room, x, z, deg]) => ({ room, x, z, yaw: (deg * Math.PI) / 180 }));
export const canSell = (x, z) => Math.hypot(Math.max(0, Math.abs(x - DESK.x) - 2.4), z - DESK.z) < 2.6 || DROPS.some((d) => Math.hypot(x - d.x, z - d.z) < 1.9 && roomAt(x, z).id === d.room);
export const KEY = { x: -21.5, z: -41 }; // the spare key, on the office desk

// y = floor height. Each room is one unlock.
const room = (id, name, x0, x1, z0, z1, y, ceil) => ({ id, name, x0, x1, z0, z1, y, ceil, side: Math.sign(x0 + x1), cx: (x0 + x1) / 2, cz: (z0 + z1) / 2 });
export const ROOMS = [
  room('front', 'Front Room', -30, 30, 10, 36, 0, 16),
  room('kids', 'Kids\' Room', -60, -30, 14, 36, 0, 6.8),
  room('training', 'Training Room', 30, 60, 12, 36, 0, 8.4),
  room('mid', 'Boulder Hall', -30, 30, -14, 10, 0, 16),
  room('loft', 'The Loft', -60, -30, -8, 14, 3, 16),
  room('night', 'Night Room', 30, 60, -12, 12, 0, 10.6),
  room('great', 'The Great Hall', -30, 30, -36, -14, 0, 16),
  room('cave', 'The Cave', -60, -30, -36, -8, 0, 13.1),
  room('pit', 'The Pit', 30, 60, -36, -12, -3, 16),
  room('tower', 'The Tower', -60, -30, -64, -36, 0, 22),
  room('garden', 'The Greenhouse', 60, 92, 12, 36, 0, 13),
  room('office', 'The Office', -30, -18, -46, -36, 0, 3.6), // no holds in here, just the way out
];
export const ROOM = Object.fromEntries(ROOMS.map((r) => [r.id, r]));
export const DOOR = { w: 5, h: 3.4 };
export const STAIRS = 8; // metres of stairs just inside the loft and pit doors

// A door leads from room a into room b (and opens when b is bought). It sits in a wall at x = at or
// z = at, centred on c; dir is which way along that axis b lies.
const door = (a, b, axis, at, c, dir) => ({ a, b, axis, at, c, dir, x: axis === 'x' ? at : c, z: axis === 'x' ? c : at });
export const DOORS = [
  door('front', 'kids', 'x', -30, 25, -1), door('front', 'training', 'x', 30, 24, 1), door('front', 'mid', 'z', 10, 0, -1),
  door('mid', 'loft', 'x', -30, 3, -1), door('mid', 'night', 'x', 30, 0, 1), door('mid', 'great', 'z', -14, 0, -1),
  door('great', 'cave', 'x', -30, -22, -1), door('great', 'pit', 'x', 30, -24, 1),
  door('cave', 'tower', 'z', -36, -32.85, -1), door('tower', 'office', 'x', -30, -41, 1),
  door('training', 'garden', 'x', 60, 15, 1),
];
export const doorInto = (id) => DOORS.find((d) => d.b === id);

export function roomAt(x, z) { return ROOMS.find((r) => x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1) ?? ROOMS[0]; }
export function groundY(x, z) {
  const r = roomAt(x, z);
  if (!r.y) return 0;
  const inside = Math.abs(x) - 30;
  return Math.abs(z - doorInto(r.id).c) < DOOR.w / 2 && inside < STAIRS ? r.y * Math.ceil((inside / STAIRS) * 16) / 16 : r.y;
}
// The door to walk through next to get from one room to another.
export function nextDoor(from, to, came = null) {
  for (const d of DOORS) {
    if (d === came || (d.a !== from && d.b !== from)) continue;
    const other = d.a === from ? d.b : d.a;
    if (other === to || nextDoor(other, to, d)) return d;
  }
  return null;
}

// Solid partition walls as boxes: centre and half-sizes, with a gap for each door.
export const PARTITIONS = [];
for (const [axis, at, lo, hi] of [['x', -30, -36, 36], ['x', 30, -36, 36], ['z', 10, -30, 30], ['z', -14, -30, 30], ['z', -36, -60, -30], ['x', -30, -64, -36], ['x', 60, 12, 36]]) {
  const gaps = DOORS.filter((d) => d.axis === axis && d.at === at && d.c > lo && d.c < hi).map((d) => d.c).sort((a, b) => a - b);
  let from = lo;
  for (const c of [...gaps, null]) {
    const to = c === null ? hi : c - DOOR.w / 2, mid = (from + to) / 2, half = (to - from) / 2;
    PARTITIONS.push(axis === 'x' ? { x: at, z: mid, w: 0.2, d: half } : { x: mid, z: at, w: half, d: 0.2 });
    from = c + DOOR.w / 2;
  }
}
for (const [x, z] of [[-45, 14], [-45, -8], [45, 12], [45, -12]]) PARTITIONS.push({ x, z, w: 15, d: 0.2 });
// The Tower is a ring of eight sides, `apothem` from the middle to each. The one by the door is open.
export const TOWER = { x: -45.5, z: -50.5, apothem: 11.2 };
export const COLUMNS = Array.from({ length: 8 }, (_, i) => { const a = (22.5 + i * 45) * D, R = TOWER.apothem / Math.cos(22.5 * D); return [TOWER.x + Math.sin(a) * R, TOWER.z + Math.cos(a) * R]; });

// chalk = how much there is to scrub, r = size in metres, finish = what it is made of
export const KINDS = [
  { name: 'crimp', chalk: 1, r: 0.1, finish: 'grit' },
  { name: 'pinch', chalk: 1.5, r: 0.12, finish: 'grit' },
  { name: 'pocket', chalk: 1.5, r: 0.12, finish: 'grit' },
  { name: 'jug', chalk: 2.5, r: 0.155, finish: 'grit' },
  { name: 'sloper', chalk: 4, r: 0.21, finish: 'grit' },
  { name: 'rail', chalk: 2.5, r: 0.2, finish: 'grit' },
  { name: 'horn', chalk: 2, r: 0.12, finish: 'grit' },
  { name: 'tufa', chalk: 3.5, r: 0.24, finish: 'stone' },
  { name: 'three-hole pocket', chalk: 2.5, r: 0.16, finish: 'stone' },
  { name: 'ball', chalk: 1.5, r: 0.12, finish: 'gloss' },
  { name: 'flake', chalk: 2, r: 0.16, finish: 'stone' },
  { name: 'volume', chalk: 5, r: 0.4, finish: 'wood' },
  { name: 'wooden slat', chalk: 1.5, r: 0.17, finish: 'wood' },
  { name: 'donut', chalk: 2.5, r: 0.17, finish: 'gloss' },
  { name: 'star', chalk: 2, r: 0.16, finish: 'gloss' },
  { name: 'dish', chalk: 4.5, r: 0.32, finish: 'gloss' },
  { name: 'foot chip', chalk: 0.7, r: 0.065, finish: 'grit' },
];
// How common each kind is, in the order above.
const MIX = {
  gym: [16, 10, 8, 14, 6, 6, 5, 2, 2, 5, 3, 2, 4, 5, 0, 2],
  kids: [0, 0, 4, 14, 0, 2, 6, 0, 0, 18, 0, 0, 0, 18, 26, 5],
  loft: [8, 4, 0, 4, 2, 12, 0, 0, 0, 5, 0, 7, 40, 0, 0, 0],
  boulders: [10, 8, 4, 8, 14, 6, 6, 0, 0, 4, 0, 8, 0, 6, 0, 8],
  cave: [3, 4, 5, 8, 3, 0, 10, 24, 16, 0, 22, 0, 0, 0, 0, 0],
  pit: [8, 0, 4, 3, 12, 4, 4, 16, 14, 0, 30, 0, 0, 0, 0, 0],
  tower: [6, 8, 3, 6, 12, 6, 8, 10, 2, 6, 8, 6, 0, 6, 3, 8],
  garden: [8, 8, 5, 8, 9, 6, 8, 5, 2, 8, 8, 5, 8, 7, 3, 5],
  lunar: [46, 20, 16, 10, 0, 0, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  glow: [26, 16, 12, 10, 0, 0, 12, 0, 0, 16, 0, 0, 0, 8, 0, 0],
  night: [10, 8, 4, 10, 8, 6, 8, 0, 0, 16, 0, 0, 0, 14, 10, 6],
};

const row = (n, w, f) => Array.from({ length: n }, (_, i) => f((i - (n - 1) / 2) * w, i));
const P = (x, z, yaw, w, h, tilt, depth = 1.2) => ({ x, z, yaw: yaw * D, w, h, tilt: tilt * D, depth });
// How high up a wall a tool of the given grade can brush, measured from the mat.
const topOf = (grade) => EYE + Math.sqrt(reachAt(grade) ** 2 - 0.81);
// W is a wall exactly tall enough for routes of its grade, so harder rooms are taller rooms.
const W = (x, z, yaw, w, grade, tilt, depth) => ({ ...P(x, z, yaw, w, topOf(grade) / Math.cos(tilt * D) + 0.35, tilt, depth), grade });
// A free-standing island: climbing faces all the way round, closed at the corners and on top.
const island = (x, z, side, grade, tilts, turn = 0) => {
  const n = tilts.length, apothem = side / 2 / Math.tan(Math.PI / n), key = `${x},${z}`;
  return tilts.map((tilt, i) => { const yaw = turn + (i * 360) / n; return { ...W(x + Math.sin(yaw * D) * apothem, z + Math.cos(yaw * D) * apothem, yaw, side, grade, tilt, apothem), island: key, cx: x, cz: z }; });
};

// tough = how caked-on the chalk is, pay = money per unit of chalk, cost = price to open the room,
// grades = lowest and highest V-grade in the room, sign = [x, z, facing]
export const AREAS = [
  { id: 'front', count: 800, bulge: 0.45, tough: 1, pay: 1, cost: 0, mix: 'gym', grades: [0, 2], sign: [0, 33, 180],
    panels: [...row(8, 6.6, (d, i) => W(-d, 33, 180, 6.6, [0, 1, 0, 1, 0, 2, 1, 2][i], [-6, 8, 0, 14, -4, 5, 18, 0][i])), ...island(-17.5, 20, 3, 0, [4, 12, 0, 8, 2, 10]), ...island(18, 20, 3.2, 2, [10, 0, 14, 5, 8], 20)] },
  { id: 'kids', count: 550, bulge: 0.3, tough: 2.6, pay: 2.6, cost: 2500, mix: 'kids', grades: [0, 2], sign: [-57.4, 25, 90],
    panels: [...row(3, 6, (d, i) => W(-57.5, 25 + d, 90, 6, [0, 1, 0][i], [0, 8, -8][i])), W(-49, 33.5, 180, 7, 2, 0), W(-42, 33.5, 180, 7, 1, 5), ...island(-42.5, 23, 2.6, 0, [0, 6, 0, 10, 3], 10)] },
  // The two training boards hang off to the side of this room; the rest of it is bouldering.
  { id: 'training', count: 1141, bulge: 0.4, tough: 10, pay: 6, cost: 10000, mix: 'gym', grades: [2, 4], sign: [57.4, 26.5, -90],
    panels: [...row(3, 5.6, (d, i) => W(57.5, 26.5 + d, -90, 5.6, [3, 4, 3][i], [10, 24, 0][i])), W(47, 33.5, 180, 7, 4, 16), W(40, 33.5, 180, 7, 3, -4), ...island(43.5, 25, 2.6, 3, [6, 14, 0, 10, 18], 30),
      { ...P(41, 14.2, 0, 4, 5.4, 40, 0.5), board: 'lunar', grid: [11, 18] }, { ...P(48.5, 14.2, 0, 5.6, 5.6, 35, 0.5), board: 'glow', grid: [17, 19] }] },
  { id: 'mid', count: 1700, bulge: 0.5, tough: 45, pay: 15, cost: 45000, mix: 'boulders', grades: [3, 5], sign: null,
    panels: [...island(-16, 4.2, 2.7, 3, [0, 8, 14, 3, 6], 15), ...island(-12.5, -6.5, 4, 4, [10, 0, 16, 5, 12, 2]), ...island(15.5, 4.4, 2.6, 4, [12, 4, 0, 9, 6], 40), ...island(12.5, -6.5, 4.2, 5, [4, 12, 0, 18, 8, 3], 30), W(-28.5, -3.6, 90, 6, 4, 8), W(-28.5, -9.8, 90, 6, 5, 0), W(28.5, -9, -90, 6, 5, 15), W(28.5, 6.3, -90, 6, 4, 4)] },
  { id: 'loft', count: 950, bulge: 0.35, tough: 155, pay: 30, cost: 180000, mix: 'loft', grades: [4, 6], sign: [-57.4, 3, 90],
    panels: [...row(3, 6, (d, i) => W(-57.5, 3 + d, 90, 6, [5, 6, 6][i], [5, 15, 0][i])), W(-50, -5.5, 0, 7, 5, 10), W(-43, -5.5, 0, 7, 5, 0), W(-50, 11.5, 180, 7, 6, 18), W(-43, 11.5, 180, 7, 5, 8), ...island(-46, 3, 2.6, 5, [6, 0, 12, 4, 9])] },
  { id: 'night', count: 1050, bulge: 0.45, tough: 560, pay: 55, cost: 450000, mix: 'night', grades: [5, 7], sign: [57.4, 0, -90],
    panels: [...row(3, 6, (d, i) => W(57.5, d, -90, 6, [6, 7, 7][i], [18, 26, 12][i])), W(49, -9.7, 0, 7, 6, 8), W(42, -9.7, 0, 7, 6, 16), W(49, 9.7, 180, 7, 7, 14), W(42, 9.7, 180, 7, 6, 0), ...island(45, 0, 2.7, 6, [12, 4, 16, 0, 8, 6])] },
  { id: 'great', count: 2900, bulge: 0.75, tough: 1700, pay: 100, cost: 2.2e6, mix: 'gym', grades: [6, 8], sign: [0, -34, 0],
    panels: [...row(6, 9, (d, i) => W(d, -34, 0, 9, [7, 8, 8, 8, 8, 7][i], [0, 14, 8, -3, 18, 6][i])), ...[-20.5, -11.5, 11.5, 20.5].map((x, i) => W(x, -15.6, 180, 9, [7, 8, 7, 8][i], [6, 0, 12, -4][i])), ...island(-14, -24.6, 3.6, 7, [6, 0, 10, 3, 8, 12]), ...island(14, -24.6, 3.4, 8, [8, 12, 0, 6, 10, 4], 30)] },
  { id: 'pit', count: 1609, bulge: 0.6, tough: 5000, pay: 170, cost: 7.5e6, mix: 'pit', grades: [8, 10], sign: [57.4, -24, -90],
    panels: [...island(47.5, -24, 3.2, 9, [8, 0, 10, 3, 12, 5]), W(43, -33.5, 0, 7, 9, 6), W(50, -33.5, 0, 7, 10, 0), W(43, -14.5, 180, 7, 9, 12), W(50, -14.5, 180, 7, 10, 3), ...row(3, 6, (d, i) => W(57.5, -24 + d, -90, 6, 10, [0, 8, 4][i]))] },
  { id: 'cave', count: 1300, bulge: 0.7, tough: 11000, pay: 260, cost: 1.3e7, mix: 'cave', grades: [9, 11], sign: [-57.4, -22, 90],
    panels: [...row(3, 6, (d, i) => W(-57.5, -22 + d, 90, 6, [10, 11, 11][i], [22, 28, 24][i])), W(-46, -33.5, 0, 7, 11, 20), W(-39, -33.5, 0, 7, 10, 14), W(-46, -10.5, 180, 7, 11, 22), W(-39, -10.5, 180, 7, 10, 12), ...island(-43.5, -22, 2.7, 9, [4, 10, 0, 6, 8], 18)] },
  { id: 'tower', count: 1500, bulge: 0.55, tough: 20000, pay: 2000, cost: 6.5e7, mix: 'tower', grades: [12, 14], sign: [TOWER.x - TOWER.apothem * Math.SQRT1_2, TOWER.z - TOWER.apothem * Math.SQRT1_2, 45],
    panels: [...[[0, 12, 4], [315, 12, 8], [90, 13, 6], [270, 13, 0], [225, 13, 9], [135, 14, 3], [180, 14, 7]].map(([a, grade, tilt]) => W(TOWER.x + Math.sin(a * D) * TOWER.apothem, TOWER.z + Math.cos(a * D) * TOWER.apothem, a + 180, 7.6, grade, tilt)), ...island(TOWER.x, TOWER.z, 3, 14, [4, 0, 7, 2, 5, 0], 15)] },
  // Built later, so it comes last here and its holds have the highest numbers. ORDER says when it opens.
  { id: 'garden', count: 1500, bulge: 0.6, tough: 850, pay: 75, cost: 900000, mix: 'garden', grades: [6, 8], sign: [89.4, 24, -90],
    panels: [...row(3, 6, (d, i) => W(89.5, 24 + d, -90, 6, [7, 8, 7][i], [6, 15, 10][i])), ...[66.5, 74.5, 82.5].map((x, i) => W(x, 33.5, 180, 7.4, [6, 8, 7][i], [0, 12, 5][i])), ...[72, 79.8].map((x, i) => W(x, 14.5, 0, 7.4, [7, 8][i], [8, 2][i])),
      ...island(70, 24.4, 2.8, 6, [6, 0, 10, 3, 8], 12), ...island(80, 23.8, 2.9, 7, [4, 10, 0, 7, 2, 9], 20)] },
].map((a) => ({ ...a, name: ROOM[a.id].name, room: a.id }));
// The order rooms open in. Add new rooms to the end of AREAS, and anywhere you like in here.
export const ORDER = ['front', 'kids', 'training', 'mid', 'loft', 'night', 'garden', 'great', 'pit', 'cave', 'tower'];

export const COLORS = [['Red', 0xf0283c], ['Blue', 0x1f7fff], ['Green', 0x16b364], ['Yellow', 0xffc21a], ['Purple', 0x8f45ff], ['Pink', 0xff5fae], ['Teal', 0x00b3bf], ['Orange', 0xff7414]];
const LUNAR = [0xffd21f, 0x23252b, 0xf2a900, 0x3a3d46], GLOW = [0x18e0ff, 0xff35d0, 0x3dff6e, 0xff9a1f];
export const GOLD = 0xffc933, SILVER = 0xcfd8e0;
const NAMES = [['Dusty', 'Greasy', 'Sideways', 'Midnight', 'Lazy', 'Electric', 'Crooked', 'Tiny', 'Grumpy', 'Velvet', 'Rusty', 'Backwards', 'Secret', 'Burnt', 'Wobbly', 'Frozen', 'Loud', 'Salty', 'Lucky', 'Hungry', 'Broken', 'Polite', 'Feral', 'Soggy'],
  ['Pickle', 'Elbow', 'Pancake', 'Gorilla', 'Tuesday', 'Lizard', 'Staircase', 'Noodle', 'Thunder', 'Biscuit', 'Tango', 'Badger', 'Sofa', 'Comet', 'Kneebar', 'Waffle', 'Goblin', 'Mattress', 'Pelican', 'Toaster', 'Handshake', 'Volcano', 'Sock', 'Moose', 'Pulley']];
export const GEAR = ['Left climbing shoe', 'Chewed chalk ball', 'Lucky beanie', 'Finger tape, half used', 'Someone\'s car keys',
  'Tiny hangboard', 'Fossilised energy bar', 'Right climbing shoe', 'Phone from 2009', 'Signed chalk bag',
  'Wedding ring', 'Setter\'s lost drill', 'Trophy: Most Falls 1998', 'Toy dinosaur', 'Half a sandwich', 'Headlamp, still on', 'Love letter to a boulder', 'Broken stopwatch', 'Someone\'s retainer', 'The original gym key', 'Very old banana', 'A gnome in climbing shoes'];

export function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function frame(p) {
  const s = Math.sin(p.yaw), c = Math.cos(p.yaw), st = Math.sin(p.tilt), ct = Math.cos(p.tilt);
  p.right = [c, 0, -s];
  p.up = [s * st, ct, c * st];
  p.normal = [s * ct, -st, c * ct];
  return p;
}

// Real climbing walls are not flat: they are built from angled plywood facets. Each wall gets a
// grid of corners pushed out by different amounts, joined by triangles. The edges stay flush, so
// walls still meet their neighbours. Everything (holds, aiming, drawing) reads the same surface.
function shape(p, bulge) {
  const rand = rng(9000 + p.index), cut = (len, n) => { const at = [0]; for (let i = 1; i < n; i++) at.push(((i + (rand() - 0.5) * 0.5) / n) * len); at.push(len); return at; };
  p.bulge = p.board ? 0 : bulge * (p.island ? 0.55 : 1);
  p.us = cut(p.w, Math.max(2, Math.round(p.w / 1.6))).map((u) => u - p.w / 2); p.vs = cut(p.h, Math.max(3, Math.round(p.h / 1.6)));
  // Shallow at head height so you can stand close, and near the top of upright walls so a bulge
  // never hides the finish hold from below.
  const ease = (v) => p.h < 6.5 ? 1 : Math.min(v < 2.6 ? 0.5 : 1, p.tilt < 0.23 && v > p.h - 3.6 ? 0.35 : 1);
  p.out = p.vs.map((_, j) => p.us.map((_, i) => (!i || !j || i === p.us.length - 1 || j === p.vs.length - 1 || rand() < 0.22 ? 0 : (0.25 + 0.75 * rand()) * p.bulge * ease(p.vs[j]))));
  p.flip = p.vs.map(() => p.us.map(() => rand() < 0.5)); // which way each cell is folded
}
// How far the wall stands out at (u, v), and how steeply that changes sideways and upwards.
export function relief(p, u, v) {
  if (!p.bulge || Math.abs(u) >= p.w / 2 || v <= 0 || v >= p.h) return [0, 0, 0];
  let i = 0, j = 0; while (u > p.us[i + 1]) i++; while (v > p.vs[j + 1]) j++;
  const w = p.us[i + 1] - p.us[i], h = p.vs[j + 1] - p.vs[j], s = (u - p.us[i]) / w, t = (v - p.vs[j]) / h;
  const a = p.out[j][i], b = p.out[j][i + 1], c = p.out[j + 1][i], d = p.out[j + 1][i + 1];
  const [ds, dt] = p.flip[j][i] ? (s >= t ? [b - a, d - b] : [d - c, c - a]) : s + t <= 1 ? [b - a, c - a] : [d - c, d - b];
  const base = p.flip[j][i] || s + t <= 1 ? a : d - ds - dt;
  return [base + s * ds + t * dt, ds / w, dt / h];
}
export function wallPoint(p, u, v, lift = 0) {
  const d = relief(p, u, v)[0] + lift;
  return [p.x + p.right[0] * u + p.up[0] * v + p.normal[0] * d, p.y + p.up[1] * v + p.normal[1] * d, p.z + p.right[2] * u + p.up[2] * v + p.normal[2] * d];
}
export function wallNormal(p, u, v) {
  const [, du, dv] = relief(p, u, v), n = [0, 1, 2].map((k) => p.normal[k] - p.right[k] * du - p.up[k] * dv), l = Math.hypot(...n);
  return n.map((x) => x / l);
}
// Where a ray (origin o, unit direction r) meets a wall, or null.
export function hitWall(p, o, r) {
  const dot = (a) => r.x * a[0] + r.y * a[1] + r.z * a[2], off = (a) => (o.x - p.x) * a[0] + (o.y - p.y) * a[1] + (o.z - p.z) * a[2];
  const dn = dot(p.normal), h0 = off(p.normal); if (dn > -0.02 || h0 <= 0) return null;
  const du = dot(p.right), dv = dot(p.up), u0 = off(p.right), v0 = off(p.up), end = -h0 / dn, inside = (t) => h0 + dn * t - relief(p, u0 + du * t, v0 + dv * t)[0];
  let from = Math.max(0, (p.bulge - h0) / dn), to = end;
  if (p.bulge) for (let k = 1, a = from; k <= 30; k++) { const b = from + ((end - from) * k) / 30; if (inside(b) <= 0) { to = b; from = a; break; } a = b; }
  for (let k = 0; p.bulge && k < 9; k++) { const m = (from + to) / 2; if (inside(m) <= 0) to = m; else from = m; }
  const u = u0 + du * to, v = v0 + dv * to;
  return to <= 0 || Math.abs(u) > p.w / 2 || v < 0 || v > p.h ? null : { t: to, u, v };
}
// Does the ray hit one of an island's corner pieces?
export function hitCorner(isle, o, r) {
  let best = Infinity;
  for (const [a, b, c] of isle.corners) {
    const e = [0, 1, 2].map((k) => b[k] - a[k]), f = [0, 1, 2].map((k) => c[k] - a[k]), d = [r.x, r.y, r.z], s = [o.x - a[0], o.y - a[1], o.z - a[2]];
    const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
    const h = cross(d, f), det = dot(e, h); if (Math.abs(det) < 1e-9) continue;
    const u = dot(s, h) / det, q = cross(s, e), v = dot(d, q) / det, t = dot(f, q) / det;
    if (u >= 0 && v >= 0 && u + v <= 1 && t > 0) best = Math.min(best, t);
  }
  return best;
}
// Keep a walker out of an island: returns the nearest free spot, and which way is along the wall.
export function keepOut(isle, x, z, pad, head = EYE + 0.1) {
  let least = Infinity, face = null;
  for (const p of isle.panels) {
    const s = Math.sin(p.yaw), c = Math.cos(p.yaw), dx = x - p.x, dz = z - p.z, u = Math.max(-p.w / 2, Math.min(p.w / 2, dx * c - dz * s));
    const depth = Math.tan(p.tilt) * head + Math.max(relief(p, u, 0.9)[0], relief(p, u, 1.6)[0]) + pad - (dx * s + dz * c);
    if (depth <= 0) return null;
    if (depth < least) { least = depth; face = [s, c]; }
  }
  return { x: x + face[0] * least, z: z + face[1] * least, along: [face[1], -face[0]] };
}

const pick = (mix, rand) => {
  let n = rand() * mix.reduce((a, b) => a + b, 0);
  return mix.findIndex((w) => (n -= w) < 0);
};
const mixColor = (a, b, t) => [16, 8, 0].reduce((c, s) => c | (Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t) << s), 0);

// Training boards: a plain grid of small holds.
function setBoard(p, rand) {
  const [cols, rows] = p.grid, out = [], colors = p.board === 'glow' ? GLOW : LUNAR;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const kind = pick(MIX[p.board], rand);
    out.push({ u: ((c + 0.5) / cols - 0.5) * (p.w - 0.3), v: 0.45 + (r / (rows - 1)) * (p.h - 0.75), kind, r: Math.min(KINDS[kind].r, 0.15) * 0.82, color: colors[Math.floor(rand() * 4)], spin: (rand() - 0.5) * 0.8, route: -1 });
  }
  return out;
}

// Set a wall the way a gym does: each route is one colour and one style, climbing from a pair of
// start jugs near the mat, side to side up the wall, to a finishing jug at the top.
function setRoutes(p, area, n, routes, rand) {
  const lanes = Math.max(Math.round(p.w / 1.3), Math.min(Math.floor(p.w / 0.85), Math.round(n / (p.h * 2.3))));
  const out = [], shift = Math.floor(rand() * 8), phase = rand() * 6.28, room = p.w - 1.1, chip = KINDS.length - 1;
  for (let l = 0; l < lanes; l++) {
    const count = Math.floor(((l + 1) * n) / lanes) - Math.floor((l * n) / lanes), centre = ((l + 0.5) / lanes - 0.5) * room, color = COLORS[(l * 3 + shift) % 8];
    const style = [pick(MIX[area.mix], rand), pick(MIX[area.mix], rand), pick(MIX[area.mix], rand)], target = p.grade > area.grades[0] && rand() < 0.35 ? p.grade - 1 : p.grade;
    // Finish somewhere inside the band that only this grade's tool (or a longer one) can brush.
    const cap = topOf(target) / Math.cos(p.tilt) - 0.06, finish = Math.min(p.h - 0.4, cap) - 0.04 - rand() * (target ? 0.4 : 0.25);
    const route = { id: routes.length, area: area.index, panel: p.index, holds: [], color: color[1], colorName: color[0], grade: 0, name: `${NAMES[0][Math.floor(rand() * 24)]} ${NAMES[1][Math.floor(rand() * 25)]}` };
    routes.push(route);
    for (let i = 0; i < count; i++) {
      const start = i < 2, top = i === count - 1, t = start ? 0 : (i - 1) / (count - 2), side = i % 2 ? 1 : -1;
      const kind = start || top ? 3 : rand() < 0.24 ? chip : style[Math.floor(rand() * 3)], K = KINDS[kind], r = K.r * (0.88 + rand() * 0.24);
      // Every route on a wall bends the same way, so neighbours run side by side instead of crossing.
      const v = 0.62 + t * (finish - 0.62), bend = Math.sin(v * 0.9 + phase) * 0.42 * Math.min(1, t * 3);
      out.push({ u: centre + bend + (top ? 0 : side * (start ? 0.2 : 0.14 + rand() * 0.16)), v: v + (start || top ? 0 : (rand() - 0.5) * 0.12), kind, r, cap, route: route.id,
        color: K.finish === 'wood' ? mixColor(color[1], 0xc79a62, 0.45) : K.finish === 'stone' ? mixColor(color[1], 0x8d8478, 0.3) : color[1],
        spin: kind === 11 ? rand() * 6.28 : (rand() - 0.5) * (kind === 7 ? 0.4 : 1.3) });
    }
  }
  // Nudge overlapping holds apart.
  for (let pass = 0; pass < 60; pass++) for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) {
    const a = out[i], b = out[j], du = b.u - a.u, dv = b.v - a.v, need = (a.r + b.r) * 0.98;
    if (Math.abs(du) > need || Math.abs(dv) > need) continue;
    const d = Math.hypot(du, dv) || 0.01; if (d >= need) continue;
    const k = (need - d) / d * 0.5, wa = b.r / (a.r + b.r), wb = 1 - wa; // the big one moves least
    a.u -= du * k * wa * 1.4; a.v -= dv * k * wa * 1.4; b.u += du * k * wb * 1.4; b.v += dv * k * wb * 1.4;
    for (const q of [a, b]) { q.u = Math.max(-p.w / 2 + q.r + 0.05, Math.min(p.w / 2 - q.r - 0.05, q.u)); q.v = Math.max(0.42 + q.r * 0.5, Math.min(p.h - q.r - 0.08, q.cap, q.v)); }
  }
  return out;
}

export function buildGym() {
  const rand = rng(20261224), shine = rng(4711); // silver has its own dice, so nothing else moves
  const panels = [], holds = [], routes = [];
  const areas = AREAS.map((a, ai) => {
    const area = { ...a, index: ai, step: ORDER.indexOf(a.id), first: holds.length, panels: [] }, walls = a.panels.filter((p) => !p.board);
    const size = walls.reduce((s, p) => s + p.w * p.h, 0), onBoards = a.panels.reduce((s, p) => s + (p.board ? p.grid[0] * p.grid[1] : 0), 0);
    let left = a.count - onBoards;
    const ramp = a.id === 'front' ? [1, 1] : [0.7, 1.25];
    a.panels.forEach((src, pi) => {
      const p = frame({ ...src, y: ROOM[a.room].y, room: a.room, index: panels.length, area: ai, holds: [],
        // chalk gets tougher (and pays more) from the first panel of an area to the last
        ramp: ramp[0] + (ramp[1] - ramp[0]) * (pi / Math.max(1, a.panels.length - 1)) });
      shape(p, a.bulge);
      const n = src.board ? 0 : src === walls.at(-1) ? left : Math.round(((a.count - onBoards) * p.w * p.h) / size);
      left -= n;
      for (const { cap, ...q } of src.board ? setBoard(p, rand) : setRoutes(p, area, n, routes, rand)) {
        const h = { ...q, id: holds.length, area: ai, panel: p.index, gold: rand() < 0.01, silver: shine() < 0.025, gear: -1,
          x: 0, y: 0, z: 0 };
        // Slide it along the wall so the bulge under it does not change its height, or its grade.
        const flat = h.v; for (let k = 0; k < 6; k++) h.v = Math.min(p.h - h.r - 0.05, flat + Math.tan(p.tilt) * relief(p, h.u, h.v)[0]);
        [h.x, h.y, h.z] = wallPoint(p, h.u, h.v);
        if (h.gold) h.silver = false;
        h.need = Math.hypot(0.9, h.y - p.y - EYE); // tool reach needed when you stand as close as you can
        if (h.route >= 0) routes[h.route].holds.push(h.id);
        p.holds.push(h);
        holds.push(h);
      }
      area.panels.push(p);
      panels.push(p);
    });
    for (let g = 0; g < 2; g++) holds[area.first + Math.floor((g + rand()) * a.count / 2)].gear = ai * 2 + g;
    area.worth = holds.slice(area.first).reduce((s, h) => s + KINDS[h.kind].chalk * panels[h.panel].ramp, 0) * a.pay;
    return area;
  });
  // The grade is measured, not made up: it is how long a tool you need for the highest hold.
  for (const r of routes) r.grade = gradeFor(Math.max(...r.holds.map((id) => holds[id].need)));
  for (const r of routes) r.worth = r.holds.reduce((s, id) => s + KINDS[holds[id].kind].chalk, 0) * areas[r.area].pay * panels[r.panel].ramp;
  const islands = [...new Set(panels.map((p) => p.island).filter(Boolean))].map((key) => {
    const ps = panels.filter((p) => p.island === key), corner = (p, side, v) => wallPoint(p, (side * p.w) / 2, v);
    return { panels: ps, room: ps[0].room, x: ps[0].cx, z: ps[0].cz, y: ps[0].y, tops: ps.flatMap((p) => [corner(p, -1, p.h), corner(p, 1, p.h)]),
      corners: ps.map((p, i) => { const q = ps[(i + 1) % ps.length]; return [corner(p, 1, 0), corner(q, -1, q.h), corner(p, 1, p.h)]; }) };
  });
  return { areas, path: [...areas].sort((a, b) => a.step - b.step), panels, holds, routes, islands, gearCount: areas.length * 2 };
}
