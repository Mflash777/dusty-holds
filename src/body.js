// How bodies move. You and the helpers share this: the same push-off and slow-down, the same walls,
// stairs, furniture and islands to bump into.
import { HALL, DESK, ENTRANCE, KEY, EYE, PARTITIONS, ROOM, DOOR, DOORS, COLUMNS, DROPS, doorInto, roomAt, groundY, keepOut, relief } from './gym.js';

// Furniture: centre x, z and half sizes.
export const SOLID = [[-11, 10.5, 2.1, 0.45], [11.5, 10.5, 2.1, 0.45], [-11, 11.9, 1.5, 0.45], [11.5, 11.9, 1.5, 0.45], [24.5, 11.2, 1.2, 0.7], [28.6, 13.4, 0.7, 1.2], [26.2, 13.2, 0.8, 0.8], [-26, 16, 0.5, 1.5], [26, 16, 0.5, 1.5], [-46.2, 15.8, 2.1, 2], [33, 31.5, 1.5, 0.5],
  [35.5, 12.8, 1.3, 0.8], [34, 21, 0.5, 1.5], [-6, 8.7, 1.5, 0.5], [6, 8.7, 1.5, 0.5], [-33, 11.6, 1.2, 0.7], [-31.2, 9, 0.7, 1.2], [-33.2, 9.4, 0.8, 0.8], [-34.5, -6, 1.5, 0.45], [-4.6, -25, 0.5, 1.5], [4.6, -25, 0.5, 1.5], [32.6, -34.2, 2, 1.2], [33, -13.8, 1.9, 1], [-32.6, -9.6, 1.6, 1],
  ...COLUMNS.map(([x, z]) => [x, z, 0.8, 0.8]), [COLUMNS[0][0], -37.7, 0.36, 1.7], [-32.1, COLUMNS[1][1], 2.2, 0.36], [-33.6, -44.7, 1.5, 0.45], [61.7, 20.6, 1, 1], [61.7, 29.6, 1, 1], [61.2, 25.1, 0.5, 1.5], [86.6, 13.7, 0.9, 0.9], ...DROPS.map(({ x, z }) => [x, z, 0.45, 0.45]),
  [-19.4, -37.4, 0.8, 0.8], [-22.4, -36.4, 1.1, 0.35], [-28.2, -44.7, 0.55, 0.55], [-18.5, -44.7, 0.4, 1.2]];

export const tooTall = (b) => groundY(b.x, b.z) - b.y > 0.45;

function box(b, x, z, w, d) {
  const u = b.x - x, v = b.z - z; if (Math.abs(u) >= w || Math.abs(v) >= d) return;
  if (w - Math.abs(u) < d - Math.abs(v)) b.x = x + Math.sign(u || 1) * w; else b.z = z + Math.sign(v || 1) * d;
}
const inRoom = new WeakMap(); // wall panels by room, so nobody checks walls three rooms away
function panelsOf(gym, id) {
  if (!inRoom.has(gym)) inRoom.set(gym, Map.groupBy(gym.panels.filter((p) => !p.island), (p) => p.room));
  return inRoom.get(gym).get(id) ?? [];
}

export function collide(b, game) {
  const { gym } = game, here = roomAt(b.x, b.z).id, own = here === 'tower' || here === 'office' || here === 'garden';
  // Three rooms stick out of the hall and have their own outside walls.
  const side = doorInto('garden'), east = here === 'garden' ? ROOM.garden.x1 - 0.4 : here === 'office' ? ROOM.office.x1 - 0.4 : Math.abs(b.z - side.c) < DOOR.w / 2 ? HALL.x + 1 : HALL.x - 0.4;
  b.x = Math.max(-HALL.x + 0.4, Math.min(east, b.x)); b.z = Math.max(own ? ROOM[here].z0 + 0.4 : b.x < -30 ? -HALL.z - 1 : 0.4 - HALL.z, Math.min(here === 'office' ? -HALL.z - 0.4 : HALL.z - 0.4, b.z));
  if (here === 'office') box(b, KEY.x, KEY.z, 1.6, 0.85);
  for (const p of panelsOf(gym, here)) {
    const s = Math.sin(p.yaw), c = Math.cos(p.yaw), dx = b.x - p.x, dz = b.z - p.z;
    // You can walk in under an overhang until your head meets the wall.
    const u = dx * c - dz * s, w = dx * s + dz * c, half = p.w / 2 + 0.3;
    if (Math.abs(u) >= half || w > 8 || w < -4) continue;
    const front = standOff(p, u), back = -p.depth - 0.3;
    if (w >= front || w <= back) continue;
    const outF = front - w, outB = w - back, outS = half - Math.abs(u);
    let nu = u, nw = w;
    if (outF <= outB && outF <= outS + 0.6) nw = front; else if (outS < outB) nu = Math.sign(u || 1) * half; else nw = back;
    b.x = p.x + nu * c + nw * s; b.z = p.z - nu * s + nw * c;
  }
  for (const w of PARTITIONS) box(b, w.x, w.z, w.w + 0.35, w.d + (w.w < 1 ? 0 : 0.35));
  // A shut door overlaps the wall on both sides, or you could slip through where they meet.
  for (const d of DOORS) if (!game.isOpen(d.b)) d.axis === 'x' ? box(b, d.x, d.z, 0.4, DOOR.w / 2 + 0.6) : box(b, d.x, d.z, DOOR.w / 2 + 0.6, 0.4);
  box(b, DESK.x, DESK.z, 2.75, 0.9); box(b, 9, 19, 0.5, 2.8);
  for (const [x, z, w, d] of SOLID) box(b, x, z, w + 0.2, d + 0.2);
  for (const isle of gym.islands) if (isle.room === here) { const free = keepOut(isle, b.x, b.z, 0.38); if (free) { b.x = free.x; b.z = free.z; } }
}
// How far from a wall's foot you have to stand.
export const standOff = (p, u) => Math.max(0, Math.tan(p.tilt) * (EYE + 0.1)) + 0.38 + Math.max(relief(p, u, 0.9)[0], relief(p, u, 1.6)[0]);

// Push towards (wx, wz) metres a second. Returns true with both feet on the floor.
export function walk(b, wx, wz, dt, game, solid = true) {
  const k = 1 - Math.exp(-dt * 11);
  b.vx += (wx - b.vx) * k; b.vz += (wz - b.vz) * k;
  const steps = Math.ceil(Math.hypot(b.vx, b.vz) * dt / 0.2) || 1; // small steps so nobody runs through a wall
  for (let i = 0; i < steps; i++) {
    // Slide along anything taller than a stair step, like the side of the loft.
    const ox = b.x, oz = b.z; b.x += (b.vx * dt) / steps; if (solid && tooTall(b)) b.x = ox;
    b.z += (b.vz * dt) / steps; if (solid && tooTall(b)) b.z = oz;
    if (solid) { collide(b, game); if (tooTall(b)) { b.x = ox; b.z = oz; } }
  }
  const floor = groundY(b.x, b.z), grounded = !solid || b.y <= floor + 0.02 || (b.vy <= 0 && b.y - floor < 0.25); // stick to stairs on the way down
  if (grounded) { b.y = floor; b.vy = 0; } else { b.vy -= 12 * dt; b.y = Math.max(floor, b.y + b.vy * dt); if (b.y === floor) b.vy = 0; }
  return grounded;
}

// The way round furniture: straight on if it is clear, otherwise the best corner to walk to first.
const BLOCKS = [[DESK.x, DESK.z, 2.75, 0.9], [9, 19, 0.5, 2.8], ...SOLID.map(([x, z, w, d]) => [x, z, w + 0.2, d + 0.2])];
function crosses(ax, az, bx, bz, [x, z, w, d], pad) {
  let t0 = 0, t1 = 1;
  for (const [a, b, lo, hi] of [[ax, bx, x - w - pad, x + w + pad], [az, bz, z - d - pad, z + d + pad]]) {
    const v = b - a; if (Math.abs(v) < 1e-6) { if (a <= lo || a >= hi) return false; continue; }
    const p = (lo - a) / v, q = (hi - a) / v; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); if (t0 >= t1) return false;
  }
  return true;
}
export function around(b, gx, gz) {
  const room = roomAt(b.x, b.z).id, near = BLOCKS.filter((k) => Math.abs(k[0] - b.x) < 12 && Math.abs(k[1] - b.z) < 12);
  const gap = (k) => Math.hypot(Math.max(0, Math.abs(b.x - k[0]) - k[2]), Math.max(0, Math.abs(b.z - k[1]) - k[3]));
  const hit = near.filter((k) => crosses(b.x, b.z, gx, gz, k, 0.05)).sort((p, q) => gap(p) - gap(q))[0]; if (!hit) return null;
  let best = null, bd = Infinity;
  for (const i of [-1, 1]) for (const j of [-1, 1]) {
    const cx = hit[0] + i * (hit[2] + 0.35), cz = hit[1] + j * (hit[3] + 0.35), far = Math.hypot(cx - b.x, cz - b.z);
    if (far < 0.2 || roomAt(cx, cz).id !== room || crosses(b.x, b.z, cx, cz, hit, 0.02) || near.some((k) => k !== hit && Math.abs(cx - k[0]) < k[2] && Math.abs(cz - k[1]) < k[3])) continue;
    const len = far + Math.hypot(gx - cx, gz - cz); if (len < bd) { bd = len; best = [cx, cz]; }
  }
  return best;
}
