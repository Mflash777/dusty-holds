// The climbing room's problems and the rules for climbing them. Nothing here is drawn, and none of
// these holds count towards cleaning the gym, so saves and pacing are not touched.
export const SIZE = { w: 24, d: 18, h: 12 };
export const REACH = 1.45; // from the hold you are on to the next one, in metres
const START_HIGH = 1.9; // how high you can reach from the mat

// How fast each kind of hold tires you, per second. A jug is a rest: grip comes back.
export const HOLDS = { jug: -0.11, edge: 0.045, crimp: 0.075, sloper: 0.1 };
// Catching a hold: a marker sweeps back and forth and you click while it is on the target.
// This is how much of the sweep the target covers, before the grade and your arms shrink it.
export const TARGET = { jug: 0.34, edge: 0.24, crimp: 0.18, sloper: 0.15 };
const MOVE = 0.035; // grip used for each metre you move
const MISS = 0.17; // and for a catch that slips
const PUMP = 0.018; // how much less a rest can give back after every move

const D = Math.PI / 180;
// A wall: where its foot is, which way it faces, and how far it leans out over you.
const wall = (x, z, yaw, w, h, tilt) => ({ x, z, yaw: yaw * D, w, h, tilt: tilt * D });
const problem = (id, name, grade, color, hard, w, list) => ({ id, name, grade, color, hard, wall: w, holds: list.map(([u, v, type]) => ({ u, v, type })) });

// What topping each one pays, once.
export const PRIZES = { slab: 2000, traverse: 4000, roof: 10000, tall: 20000, project: 24000 };

export const PROBLEMS = [
  // Leans away from you: kind holds and an easy way up.
  problem('slab', 'The Slab', 0, '#16b364', 0.6, wall(-7.5, -6.2, 0, 5.4, 7.5, -12), [
    [0, 1.3, 'jug'], [0.7, 2.2, 'edge'], [-0.2, 3, 'jug'], [-1, 3.8, 'edge'], [-0.2, 4.6, 'edge'], [0.8, 5.3, 'jug'], [0.2, 6.2, 'edge'], [0, 7.1, 'jug']]),
  // Sideways along the left wall, low to the mat.
  problem('traverse', 'The Traverse', 1, '#1f7fff', 0.9, wall(-10.8, 1.5, 90, 11, 4.4, 0), [
    [-5, 1.4, 'jug'], [-4, 1.9, 'edge'], [-3, 1.5, 'edge'], [-2, 2.2, 'crimp'], [-1, 1.8, 'jug'], [0, 2.6, 'edge'], [1, 2.1, 'sloper'], [2, 2.7, 'edge'], [3, 2, 'crimp'], [4, 2.6, 'edge'], [5, 3.2, 'jug']]),
  // Hangs out over you, so everything tires you faster. One jug halfway to shake out on.
  problem('roof', 'The Overhang', 3, '#ff7414', 1.1, wall(0, -7.6, 0, 6, 7.6, 22), [
    [0, 1.3, 'jug'], [-0.8, 2.1, 'edge'], [-0.1, 2.9, 'crimp'], [0.9, 3.5, 'edge'], [0.3, 4.4, 'jug'], [-0.7, 5.1, 'crimp'], [-1.2, 6, 'sloper'], [-0.2, 6.5, 'edge'], [0.6, 7.2, 'jug']]),
  // Long and thin. The straight line is slopers; the jugs are out to the sides.
  problem('tall', 'The Tall One', 5, '#f0283c', 1, wall(7.5, -7.4, 0, 5.4, 11.2, 8), [
    [0, 1.3, 'jug'], [-0.7, 2.1, 'crimp'], [0.2, 2.9, 'sloper'], [1.1, 3.4, 'edge'], [1.9, 4, 'jug'], [0.9, 4.7, 'crimp'], [0, 5.4, 'sloper'], [-0.9, 6, 'crimp'], [-1.9, 6.6, 'jug'],
    [-1, 7.4, 'sloper'], [0, 8, 'crimp'], [0.9, 8.7, 'sloper'], [0.1, 9.5, 'crimp'], [-0.4, 10.3, 'edge'], [0, 10.9, 'jug']]),
  // The steepest wall, with the worst holds and only one place to breathe.
  problem('project', 'The Project', 7, '#ffc21a', 0.95, wall(10.8, 0, -90, 8, 8, 28), [
    [0, 1.3, 'jug'], [-0.8, 2, 'crimp'], [-1.6, 2.8, 'sloper'], [-0.8, 3.4, 'edge'], [0.1, 3.9, 'crimp'], [1.1, 4.3, 'sloper'], [1.8, 5.1, 'jug'], [0.9, 5.7, 'crimp'], [0, 6.3, 'sloper'], [-0.8, 6.9, 'crimp'], [-0.2, 7.5, 'jug']]),
];

// The wall's sideways, upwards and outwards directions.
export function frameOf({ yaw, tilt }) {
  const s = Math.sin(yaw), c = Math.cos(yaw), st = Math.sin(tilt), ct = Math.cos(tilt);
  return { right: [c, 0, -s], up: [s * st, ct, c * st], normal: [s * ct, -st, c * ct] };
}
// Where a hold is in the room, `lift` metres out from the wall.
export function holdAt(p, h, lift = 0) {
  const w = p.wall, f = frameOf(w), foot = [w.x, 0, w.z];
  return [0, 1, 2].map((k) => foot[k] + f.right[k] * h.u + f.up[k] * h.v + f.normal[k] * lift);
}

export class Climb {
  constructor(problem, rand = Math.random) { this.problem = problem; this.rand = rand; this.start(); this.at = null; }
  near(i, j) { return i !== j && this.apart(i, j) <= REACH; }
  apart(i, j) { const a = holdAt(this.problem, this.problem.holds[i]), b = holdAt(this.problem, this.problem.holds[j]); return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }
  canStart() { return holdAt(this.problem, this.problem.holds[0])[1] <= START_HIGH; }
  start() { Object.assign(this, { at: 0, grip: 1, cap: 1, chalk: 2, chalked: false, move: null, topped: false }); return true; }
  // The size of the target for catching a hold: smaller for bad holds, high grades and tired arms.
  width({ type }) { return TARGET[type] * (1 - 0.055 * this.problem.grade) * (0.55 + 0.45 * this.grip) * (this.chalked ? 1.4 : 1); }
  // Go for hold i. False if you are not on the wall, already reaching, or it is out of reach.
  reach(i) {
    if (this.at === null || this.move || !this.near(this.at, i)) return false;
    const width = this.width(this.problem.holds[i]);
    this.move = { to: i, t: 0, width, zone: width / 2 + this.rand() * (1 - width), speed: 0.55 + 0.07 * this.problem.grade };
    return true;
  }
  // Where the marker is, from 0 to 1 and back again.
  needle() { if (!this.move) return 0; const x = (this.move.t * this.move.speed) % 2; return x <= 1 ? x : 2 - x; }
  // Try to catch it now: 'caught', 'missed' or 'fell'.
  commit() {
    if (!this.move) return null;
    const { to, zone, width } = this.move, hit = Math.abs(this.needle() - zone) <= width / 2, far = this.apart(this.at, to);
    this.move = null;
    this.grip -= hit ? MOVE * far * this.problem.hard : MISS;
    if (!hit) this.cap = Math.max(0.35, this.cap - PUMP * this.problem.hard); // a slip pumps you too
    if (hit) { this.at = to; this.chalked = false; this.cap = Math.max(0.35, this.cap - PUMP * this.problem.hard); if (to === this.problem.holds.length - 1) this.topped = true; }
    if (this.grip <= 0 && !this.topped) { this.drop(); return 'fell'; }
    this.grip = Math.max(0, this.grip);
    return hit ? 'caught' : 'missed';
  }
  useChalk() {
    if (this.at === null || !this.chalk || this.move) return false;
    this.chalk--; this.chalked = true; this.grip = Math.min(this.cap, this.grip + 0.2);
    return true;
  }
  drop() { this.at = null; this.move = null; this.grip = Math.max(0, this.grip); }
  // Returns true the moment your grip gives out.
  tick(dt) {
    if (this.at === null) return false;
    if (this.move) this.move.t += dt;
    const rate = HOLDS[this.problem.holds[this.at].type];
    this.grip = rate > 0 ? this.grip - rate * this.problem.hard * dt : Math.max(this.grip, Math.min(this.cap, this.grip - rate * dt));
    if (this.grip > 0 || this.topped) { this.grip = Math.max(0, this.grip); return false; }
    this.drop();
    return true;
  }
}
