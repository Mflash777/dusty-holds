// Bodies: hands that really close round a handle, arms that bend at the elbow, and whole people for
// the helpers. Your own arms and theirs are the same parts, posed by the same code.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), M = new THREE.Matrix4(), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const flesh = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });

// ---- shapes ----
function paint(geo, color, shade) {
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, c = new THREE.Color(color), a = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const k = shade ? shade(p.getX(i), p.getY(i), p.getZ(i)) : 1; a.set([c.r * k, c.g * k, c.b * k], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); g.morphAttributes = {}; return g;
}
// A smooth tube through points [x, y, z, width, depth], rounded off at both ends.
export function tube(pts, color, { sides = 14, up = UP, shade } = {}) {
  const P = pts.map((p) => V(p[0], p[1], p[2])), n = P.length, rings = [];
  const frame = (i) => { const t = P[Math.min(n - 1, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize(), s = up.clone().cross(t); if (s.lengthSq() < 1e-6) s.set(1, 0, 0); s.normalize(); return [t, s, t.clone().cross(s)]; };
  const ring = (i, slide, k) => { const [t, s, b] = frame(i), w = pts[i][3] * k, d = (pts[i][4] ?? pts[i][3]) * k; rings.push(Array.from({ length: sides }, (_, j) => { const a = (j / sides) * 2 * Math.PI; return P[i].clone().addScaledVector(t, slide).addScaledVector(s, Math.cos(a) * w).addScaledVector(b, Math.sin(a) * d); })); };
  const cap = [0.02, 0.5, 0.86], r0 = Math.min(pts[0][3], pts[0][4] ?? 9), r1 = Math.min(pts[n - 1][3], pts[n - 1][4] ?? 9);
  for (const k of cap) ring(0, -r0 * Math.sqrt(1 - k * k), k); for (let i = 0; i < n; i++) ring(i, 0, 1); for (const k of [...cap].reverse()) ring(n - 1, r1 * Math.sqrt(1 - k * k), k);
  const g = new THREE.BufferGeometry(), idx = []; g.setAttribute('position', new THREE.Float32BufferAttribute(rings.flat().flatMap((v) => [v.x, v.y, v.z]), 3));
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + ((j + 1) % sides); idx.push(a, b, a + sides, b, b + sides, a + sides); }
  g.setIndex(idx); g.computeVertexNormals(); return paint(g, color, shade);
}
const ball = (x, y, z, rx, ry, rz, color, shade) => paint(new THREE.SphereGeometry(1, 16, 12).scale(rx, ry, rz).translate(x, y, z), color, shade);
const block = (w, h, d, r, x, y, z, color) => paint(new RoundedBoxGeometry(w, h, d, 2, r).translate(x, y, z), color);
function mirror(geo) { const g = geo.clone().scale(-1, 1, 1); for (const a of Object.values(g.attributes)) for (let i = 0; i < a.count; i += 3) { const [x, y, z] = [a.getX(i), a.getY(i), a.getZ(i)]; a.setXYZ(i, a.getX(i + 1), a.getY(i + 1), a.getZ(i + 1)); a.setXYZ(i + 1, x, y, z); } return g; }
const join = (...parts) => mergeGeometries(parts.flat());

// A right hand closed round a bar that runs along z. The thumb is on the +z side, the back of the hand
// faces +x and the wrist is at WRIST. Four fingers, each with its own knuckles, curl over the top.
export const WRIST = V(0.03, -0.074, 0);
export function hand(skin, r = 0.013) {
  const f = 0.0088, R = r + f, nail = new THREE.Color(skin).lerp(new THREE.Color(0xffe2da), 0.5).getHex(), parts = [];
  parts.push(tube([[0.031, -0.088, 0, 0.027, 0.02], [0.03, -0.066, 0, 0.031, 0.0195], [r + 0.017, -0.035, 0.001, 0.0385, 0.019], [r + 0.016, -0.005, 0.001, 0.041, 0.0165], [r + 0.014, 0.022, 0.001, 0.0395, 0.0125]], skin, { up: V(-1, 0, 0), sides: 18 }));
  for (let i = 0; i < 4; i++) {
    const z = 0.031 - i * 0.0207, s = [0.97, 1.05, 1, 0.84][i], w = f * [1, 1.03, 0.98, 0.86][i], q = (a, k = 1) => [Math.cos(a) * R * k, Math.sin(a) * R * k * (0.94 + 0.06 * s)], reach = [3.75, 3.95, 3.85, 3.55][i];
    const line = [[r + 0.015, 0.02, z * 0.98, w * 1.12]]; for (let k = 0; k <= 7; k++) { const a = 0.72 + ((reach - 0.72) * k) / 7, bend = k === 2 || k === 5 ? 1.1 : 1, [x, y] = q(a, k < 1 ? 1.32 : k < 2 ? 1.16 : 1.02); line.push([x, y, z, w * bend * (k > 6 ? 0.86 : 1), w * bend * (k > 6 ? 0.8 : 1)]); }
    parts.push(tube(line, skin, { up: V(0, 0, 1), sides: 10, shade: (x, y) => (Math.hypot(x, y) < R * 0.9 ? 0.72 : 1) }));
    parts.push(ball(r + 0.021, 0.021, z * 0.98, 0.0085, 0.0095, 0.0088, skin)); // knuckle
    const [nx, ny] = q(reach - 0.14, 1.36); parts.push(ball(nx, ny, z, 0.0032, 0.0058, 0.0052, nail));
  }
  // Thumb: from the heel of the hand, under the bar, and over the first finger.
  parts.push(tube([[0.028, -0.05, 0.014, 0.015, 0.014], [0.016, -R - 0.011, 0.034, 0.0132], [-0.002, -R - 0.0045, 0.049, 0.0108], [-R - 0.001, -0.008, 0.0535, 0.0104], [-R - 0.004, 0.012, 0.052, 0.0086]], skin, { up: V(0, 0, 1), sides: 11 }));
  parts.push(ball(-R - 0.0115, 0.01, 0.0535, 0.0025, 0.007, 0.006, nail));
  return join(parts);
}

const cache = new Map(), once = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };
export const UPPER = 0.29, FORE = 0.27;
// Limbs lie along +z from the joint, with +y on the outside of the bend.
const sleeveArm = (cloth) => join(tube([[0, 0, 0.0, 0.056, 0.057], [0, 0, 0.07, 0.059, 0.058], [0, 0.002, 0.17, 0.055, 0.053], [0, 0, 0.25, 0.051, 0.05], [0, 0, UPPER, 0.049, 0.048]], cloth, { shade: (x, y, z) => 0.93 + 0.07 * Math.sin(z * 60 + x * 30) }));
const foreArm = (cloth, skin) => join(
  tube([[0, 0, 0, 0.048, 0.047], [0, 0, 0.05, 0.052, 0.05], [0, 0, 0.105, 0.05, 0.047], [0, 0, 0.122, 0.0515, 0.0485]], cloth, { shade: (x, y, z) => (z > 0.112 ? 0.8 : 0.92 + 0.08 * Math.sin(z * 90 + x * 40)) }), // rolled sleeve
  tube([[0, 0, 0.09, 0.043, 0.04], [0, 0, 0.14, 0.04, 0.036], [0, 0, 0.2, 0.032, 0.027], [0, 0, 0.245, 0.0272, 0.021], [0, 0, FORE + 0.012, 0.027, 0.0205]], skin));

// Two-bone reach: where the joint between a and b goes, bending towards `hint`.
export function bend(from, to, a, b, hint, out) {
  const d = out.copy(to).sub(from), len = d.length() || 1e-4, D = Math.min(len, (a + b) * 0.9995); d.divideScalar(len);
  const x = (a * a - b * b + D * D) / (2 * D), h = Math.sqrt(Math.max(0, a * a - x * x)), side = hint.clone().addScaledVector(d, -hint.dot(d)); if (side.lengthSq() < 1e-6) side.set(0, 0, 1); side.normalize();
  return out.multiplyScalar((x * len) / D).add(from).addScaledVector(side, h);
}
const bx = V(0, 0, 0), by = V(0, 0, 0), bz = V(0, 0, 0);
// Turn a mesh so its z runs along `z` and its y leans towards `y`.
export function face(mesh, z, y) { bz.copy(z).normalize(); bx.copy(y).cross(bz); if (bx.lengthSq() < 1e-8) bx.set(bz.z, 0, -bz.x || 1e-3); bx.normalize(); by.copy(bz).cross(bx); mesh.quaternion.setFromRotationMatrix(M.makeBasis(bx, by, bz)); }
function bone(mesh, from, to, len, y) { mesh.position.copy(from); face(mesh, by.copy(to).sub(from).clone(), y); mesh.scale.z = from.distanceTo(to) / len; }

// ---- what you hold ----
const mat = (color, roughness, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
let toolParts = null;
function makeTools() {
  const wood = mat(0xc08a52, 0.5), hair = mat(0x2b2018, 1), teal = mat(0x14a3a8, 0.35), orange = mat(0xee6a1a, 0.4), dark = mat(0x1d2024, 0.45), chrome = mat(0xc4cbd0, 0.25, 0.85), rubber = mat(0x16181b, 0.9);
  const rod = (a, b, from = 0, to = 1) => new THREE.CylinderGeometry(b, a, to - from, 16).rotateX(Math.PI / 2).translate(0, 0, (from + to) / 2);
  const at = (g, x, y, z) => g.translate(x, y, z), bristles = (w, h, d, y = 0) => { const g = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 9; j++) g.push(new THREE.CylinderGeometry(w * 0.13, w * 0.1, d, 7).rotateX(Math.PI / 2).translate((i - 1.5) * w * 0.25, y + (j - 4) * h * 0.112, 0)); return mergeGeometries(g); };
  // Heads point their bristles along -z, into the wall. Each entry is [shape, material].
  return {
    heads: [
      [[at(new RoundedBoxGeometry(0.066, 0.165, 0.024, 3, 0.011), 0, 0.055, 0.037), wood], [bristles(0.056, 0.15, 0.056, 0.055), hair], [at(new THREE.CapsuleGeometry(0.0125, 0.13, 6, 14).scale(1, 1, 0.85), 0, -0.085, 0.037), wood], [at(new THREE.TorusGeometry(0.006, 0.002, 6, 12), 0, -0.168, 0.037), chrome]],
      [[at(new RoundedBoxGeometry(0.05, 0.13, 0.022, 3, 0.01), 0, 0, 0.034), wood], [bristles(0.042, 0.115, 0.05), hair]],
      [[at(new RoundedBoxGeometry(0.062, 0.17, 0.026, 3, 0.012), 0, 0, 0.038), wood], [bristles(0.052, 0.152, 0.056), hair], [at(new RoundedBoxGeometry(0.07, 0.035, 0.034, 3, 0.008), 0, 0, 0.04), teal], [at(new THREE.CylinderGeometry(0.012, 0.016, 0.04, 14).rotateX(Math.PI / 2), 0, 0, 0.065), dark]],
      [[at(new RoundedBoxGeometry(0.34, 0.1, 0.07, 3, 0.02), 0, 0, 0.04), orange], [new THREE.BoxGeometry(0.32, 0.08, 0.03), hair], [at(new THREE.CylinderGeometry(0.03, 0.045, 0.08, 18).rotateX(Math.PI / 2), 0, 0, 0.1), dark]],
    ],
    // What joins hand and head: each is 1 m long and gets stretched to fit.
    poles: [[], [[rod(0.0115, 0.009), wood]], [[rod(0.007, 0.007), chrome], [rod(0.0095, 0.0095, 0, 0.72), chrome], [rod(0.0125, 0.0125, 0, 0.42), dark]], [[rod(0.0125, 0.0125), chrome], [rod(0.0165, 0.0165, 0, 0.45), chrome]]],
    // Soft grips where the hands go, so a long pole does not stretch them.
    grip: [[rod(0.0135, 0.0135, -0.1, 0.09), rubber]],
    motor: [[at(new RoundedBoxGeometry(0.13, 0.15, 0.24, 4, 0.05), 0, -0.02, 0.02), orange], [at(new THREE.CylinderGeometry(0.03, 0.05, 0.1, 20).rotateX(-Math.PI / 2), 0, 0, -0.13), dark], [at(new THREE.CylinderGeometry(0.052, 0.052, 0.03, 24).rotateX(Math.PI / 2), 0, -0.02, 0.145), dark], [at(new THREE.CapsuleGeometry(0.0135, 0.15, 6, 12), 0, 0, 0.215), rubber], [at(new THREE.CapsuleGeometry(0.012, 0.075, 6, 12).rotateX(Math.PI / 2), 0, 0.078, 0.17), dark], [at(new THREE.CapsuleGeometry(0.012, 0.075, 6, 12).rotateX(Math.PI / 2), 0, -0.078, 0.17), dark]],
  };
}

// A pair of arms and the full set of tools. `bare` is your own view: just the tool, no hands.
export class Kit {
  constructor(scene, { skin, cloth, key, bare = false }) {
    toolParts ??= makeTools(); this.all = [];
    const part = (geo, m = flesh) => { const k = new THREE.Mesh(geo, m); k.visible = false; k.receiveShadow = true; scene.add(k); this.all.push(k); return k; };
    const group = (list) => { const g = new THREE.Group(); for (const [geo, m] of list) { const k = new THREE.Mesh(geo, m); k.receiveShadow = true; g.add(k); } g.visible = false; scene.add(g); this.all.push(g); return g; };
    this.heads = toolParts.heads.map(group); this.poles = toolParts.poles.map(group); this.grips = [group(toolParts.grip), group(toolParts.grip)]; this.motor = group(toolParts.motor);
    const right = once('hand' + key, () => hand(skin)), left = once('left' + key, () => mirror(right)), up = once('up' + key, () => sleeveArm(cloth)), fore = once('fore' + key, () => foreArm(cloth, skin));
    this.arms = [[right, 1], [left, -1]].map(([h, side]) => ({ side, hand: part(h), fore: part(fore), upper: part(up), wrist: V(0, 0, 0), elbow: V(0, 0, 0) })); this.bare = bare;
    this.quat = new THREE.Quaternion();
  }
  hide() { for (const k of this.all) k.visible = false; }
  // Close a hand round a bar at `at` that runs along `dir`, and bend the arm to it. `back` is where the wrist wants to be.
  grab(arm, shoulder, at, dir, back, elbowTo) {
    const q = arm.hand, y = back.clone().multiplyScalar(-1); y.addScaledVector(dir, -y.dot(dir)); if (y.lengthSq() < 1e-5) y.copy(UP).cross(dir);
    q.position.copy(at); face(q, dir, y); arm.wrist.set(WRIST.x * arm.side, WRIST.y, WRIST.z).applyQuaternion(q.quaternion).add(at);
    bend(shoulder, arm.wrist, UPPER, FORE, elbowTo, arm.elbow);
    bone(arm.fore, arm.elbow, arm.wrist, FORE, UP); bone(arm.upper, shoulder, arm.elbow, UPPER, UP);
    q.visible = arm.fore.visible = true; arm.upper.visible = true;
  }
  // tier: which tool. grip: where the back hand holds it. head and quat: where the business end is.
  // shoulders: [right, left]. right and fwd: the body's own directions. free: where an empty left hand hangs.
  pose({ tier, grip, head, quat, shoulders, right, fwd, free, buzz = 0 }) {
    this.heads.forEach((h, i) => { h.visible = i === tier; }); this.poles.forEach((g, i) => { g.visible = i === tier; }); this.motor.visible = tier === 3; this.grips.forEach((g) => { g.visible = tier === 2; });
    const H = this.heads[tier], [R, L] = this.arms; H.position.copy(head); H.quaternion.copy(quat);
    const elbowR = right.clone().multiplyScalar(0.55).add(V(0, -1, 0)).addScaledVector(fwd, -0.25), elbowL = right.clone().multiplyScalar(-0.55).add(V(0, -1, 0)).addScaledVector(fwd, -0.25);
    const low = (s) => s.clone().add(V(0, -0.3, 0)).addScaledVector(fwd, -0.05);
    if (this.bare) for (const a of this.arms) a.hand.visible = a.fore.visible = a.upper.visible = false;
    if (tier === 0) {
      if (this.bare) return;
      const up = V(0, 1, 0).applyQuaternion(quat), at = V(0, -0.085, 0.037).applyQuaternion(quat).add(head);
      this.grab(R, shoulders[0], at, up, low(shoulders[0]).sub(at), elbowR);
      if (free) this.grab(L, shoulders[1], free, fwd.clone().addScaledVector(UP, 0.25).normalize(), V(0, 1, 0).addScaledVector(fwd, -0.1), fwd.clone().multiplyScalar(-1)); else L.hand.visible = L.fore.visible = L.upper.visible = false;
      return;
    }
    // The rod meets the back of the head, not the bristles.
    const joint = V(0, 0, [0, 0.035, 0.07, 0.13][tier]).applyQuaternion(quat).add(head), dir = joint.clone().sub(grip), len = dir.length(); dir.divideScalar(len || 1);
    const pole = this.poles[tier]; let back = grip, barDir = dir;
    if (tier === 3) {
      face(this.motor, dir.clone().negate(), UP); this.motor.position.copy(grip).addScaledVector(dir, 0.215).addScaledVector(UP, buzz);
      barDir = V(0, 1, 0).applyQuaternion(this.motor.quaternion); const nose = this.motor.position.clone().addScaledVector(dir, 0.15); pole.position.copy(nose); face(pole, dir, UP); pole.scale.z = Math.max(0.05, nose.distanceTo(joint));
    } else { const tail = tier === 1 ? 0.06 : 0.1; pole.position.copy(grip).addScaledVector(dir, -tail); face(pole, dir, UP); pole.scale.z = len + tail; }
    const front = grip.clone().addScaledVector(dir, tier === 3 ? Math.min(0.58, len * 0.7) : Math.min(0.4, len * 0.62));
    if (!this.bare) { this.grab(R, shoulders[0], back, barDir, low(shoulders[0]).sub(back), elbowR); this.grab(L, shoulders[1], front, dir, low(shoulders[1]).sub(front), elbowL); }
    if (tier === 2) { this.grips[0].position.copy(back); this.grips[1].position.copy(front); for (const g of this.grips) face(g, dir, UP); }
  }
}

// ---- the crew ----
const LOOKS = [
  { skin: 0xd9a37c, hair: 0x2a1c12, shirt: 0xe8651a, pants: 0x2f3b4d, shoe: 0x1f9a9f, style: 'cap', hat: 0x1f2b44 }, { skin: 0x7c4c31, hair: 0x100d0c, shirt: 0x1f6fd0, pants: 0x3a3d40, shoe: 0xe8b21a, style: 'bun' },
  { skin: 0xecc19c, hair: 0xa0673a, shirt: 0x178a57, pants: 0x5b4a38, shoe: 0xd8452f, style: 'beanie', hat: 0xd8452f, beard: true }, { skin: 0x5a3826, hair: 0x0c0a0a, shirt: 0x7a3fd0, pants: 0x2b2f36, shoe: 0xe8651a, style: 'short', beard: true },
  { skin: 0xc68b62, hair: 0x1a1210, shirt: 0xc9283c, pants: 0x39465a, shoe: 0x2f7d5b, style: 'tail' }, { skin: 0xf0cdb0, hair: 0xc9a05a, shirt: 0x14868a, pants: 0x44403c, shoe: 0x7a3fd0, style: 'bun' },
];
const NECK = 0.13, NAPE = V(0, -0.075, -0.022); // the head turns on the top of the neck, not about its own middle
const WAIST = 0.995, THIGH = 0.43, SHIN = 0.43, SHOULDER = V(0.163, 0.402, -0.004);
// The shirt as rings [height, half width, half depth, forward].
const SHIRT = [[-0.1, 0.188, 0.146, 0], [-0.02, 0.174, 0.13, 0], [0.06, 0.148, 0.106, 0.002], [0.16, 0.15, 0.104, 0.006], [0.27, 0.168, 0.113, 0.008], [0.36, 0.177, 0.108, 0.002], [0.418, 0.168, 0.09, -0.006], [0.456, 0.118, 0.072, -0.012], [0.488, 0.062, 0.057, -0.01]];
// A patch of cloth just above the shirt, for a printed logo.
function patch(y0, y1, spread, back) {
  const at = (y) => { let i = 0; while (i < SHIRT.length - 2 && y > SHIRT[i + 1][0]) i++; const [a, b] = [SHIRT[i], SHIRT[i + 1]], k = (y - a[0]) / (b[0] - a[0]); return a.map((v, j) => v + (b[j] - v) * k); }, g = new THREE.PlaneGeometry(1, 1, 10, 6), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const [y, w, d, z] = at(y0 + (p.getY(i) + 0.5) * (y1 - y0)), a = p.getX(i) * spread; p.setXYZ(i, Math.sin(a) * (w + 0.004) * (back ? -1 : 1), y, z + Math.cos(a) * (d + 0.004) * (back ? -1 : 1)); }
  g.computeVertexNormals(); return g;
}
let badge = null;
function crewBadge() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 300; const q = c.getContext('2d'); q.fillStyle = '#fff'; q.textAlign = 'center';
  q.beginPath(); q.moveTo(176, 150); q.lineTo(236, 40); q.lineTo(262, 84); q.lineTo(284, 56); q.lineTo(336, 150); q.fill(); q.font = '800 92px Bahnschrift, "Arial Narrow", Arial'; q.fillText('DUSTY HOLDS', 256, 236, 490); q.font = '700 48px Bahnschrift, "Arial Narrow", Arial'; q.fillText('CREW', 256, 288);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false });
}
function headOf(k) {
  const parts = [], dark = (h, a) => new THREE.Color(h).multiplyScalar(a).getHex();
  const skull = (grow, keep, color, shade) => { const g = new THREE.SphereGeometry(1, 30, 24), p = g.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const jaw = Math.max(0, -y), front = Math.max(0, z); const X = x * 0.077 * (1 - jaw * jaw * 0.42), Y = y * 0.117 + (z < 0 ? -0.004 * z : 0), Z = z * 0.098 * (1 - jaw * 0.12 * (z < 0 ? 2.6 : 0)) - (front > 0.75 ? (front - 0.75) * 0.03 : 0); const e = keep(x, y, z) ? grow : -0.012; p.setXYZ(i, X + x * e, Y + y * e, Z + z * e); } g.computeVertexNormals(); return paint(g, color, shade); };
  parts.push(skull(0, () => true, k.skin, (x, y, z) => (z > 0.05 && y < -0.02 && y > -0.055 && Math.abs(x) > 0.03 ? 1.06 : 1)));
  parts.push(tube([[0, 0.022, 0.09, 0.0075], [0, 0, 0.1, 0.0085], [0, -0.017, 0.108, 0.0115], [0, -0.026, 0.1, 0.011]], k.skin, { sides: 10, up: V(1, 0, 0) }), ball(0.009, -0.025, 0.098, 0.006, 0.005, 0.007, k.skin), ball(-0.009, -0.025, 0.098, 0.006, 0.005, 0.007, k.skin));
  for (const s of [-1, 1]) {
    parts.push(ball(s * 0.03, 0.016, 0.0795, 0.0135, 0.0095, 0.009, 0xf4f1ec), ball(s * 0.03, 0.016, 0.0865, 0.0058, 0.0058, 0.0032, k.eye ?? 0x3a2417), ball(s * 0.03, 0.016, 0.0888, 0.0028, 0.0028, 0.0016, 0x080808));
    parts.push(tube([[s * 0.0165, 0.0235, 0.087, 0.0033], [s * 0.03, 0.0275, 0.0885, 0.0042], [s * 0.044, 0.022, 0.081, 0.0032]], k.skin, { sides: 8, shade: () => 0.82 })); // eyelid
    parts.push(tube([[s * 0.014, 0.0375, 0.0925, 0.0036], [s * 0.03, 0.0425, 0.0895, 0.0042], [s * 0.048, 0.037, 0.078, 0.0026]], dark(k.hair, 0.9), { sides: 8 }));
    parts.push(ball(s * 0.078, 0.002, -0.004, 0.009, 0.026, 0.0155, k.skin, () => 0.94), ball(s * 0.0845, 0.003, 0.001, 0.0045, 0.016, 0.0085, k.skin, () => 0.7));
  }
  const lip = new THREE.Color(k.skin).lerp(new THREE.Color(0xa23b3b), 0.38).getHex(); parts.push(tube([[-0.022, -0.052, 0.0815, 0.0022], [-0.008, -0.0495, 0.0905, 0.0036], [0.008, -0.0495, 0.0905, 0.0036], [0.022, -0.052, 0.0815, 0.0022]], lip, { sides: 8 }), tube([[-0.018, -0.0545, 0.082, 0.0022], [0, -0.0585, 0.089, 0.0048], [0.018, -0.0545, 0.082, 0.0022]], lip, { sides: 8 }));
  const strand = (x, y, z) => 0.78 + 0.3 * Math.abs(Math.sin(Math.atan2(x, z) * 23 + y * 40)), top = (x, y, z) => y > 0.52 - (z < 0.35 ? 0.95 : 0) + (z < -0.2 ? -0.35 : 0) && !(z > 0.3 && y < 0.5);
  if (k.beard) parts.push(skull(0.0065, (x, y, z) => y < -0.3 && z > -0.1 && !(z > 0.72 && y > -0.56 && Math.abs(x) < 0.34), k.hair, strand));
  if (k.style !== 'beanie') parts.push(skull(k.style === 'cap' ? 0.006 : 0.0155, top, k.hair, strand));
  if (k.style === 'bun') parts.push(ball(0, 0.085, -0.095, 0.036, 0.034, 0.032, k.hair, strand));
  if (k.style === 'tail') parts.push(tube([[0, 0.05, -0.1, 0.018], [0, 0.03, -0.132, 0.026], [0, -0.05, -0.142, 0.027, 0.022], [0, -0.14, -0.122, 0.012]], k.hair, { shade: strand, up: V(1, 0, 0) }), ball(0, 0.044, -0.108, 0.021, 0.021, 0.012, k.shirt));
  if (k.style === 'cap') { parts.push(skull(0.0175, (x, y) => y > 0.36, k.hat), tube([[-0.066, 0.041, 0.07, 0.004, 0.02], [-0.036, 0.047, 0.122, 0.004, 0.034], [0, 0.049, 0.137, 0.0045, 0.04], [0.036, 0.047, 0.122, 0.004, 0.034], [0.066, 0.041, 0.07, 0.004, 0.02]], k.hat, { up: V(0, 0, 1) }), ball(0, 0.136, 0, 0.007, 0.004, 0.007, k.hat)); }
  if (k.style === 'beanie') { const knit = (x, y, z) => 0.8 + 0.25 * Math.abs(Math.sin(Math.atan2(x, z) * 26)); parts.push(skull(0.02, (x, y, z) => y > 0.3 - (z < 0 ? 0.25 : 0), k.hat, knit), skull(0.027, (x, y, z) => y > 0.24 - (z < 0 ? 0.25 : 0) && y < 0.56 - (z < 0 ? 0.25 : 0), k.hat, knit), ball(0, 0.142, -0.006, 0.022, 0.02, 0.022, 0xf2ece0)); }
  return join(parts);
}
function body(k) {
  const fold = (x, y, z) => 0.94 + 0.06 * Math.sin(y * 46 + x * 22 + z * 9), dark = new THREE.Color(k.pants).multiplyScalar(0.6).getHex();
  const torso = join(tube(SHIRT.map(([y, w, d, z]) => [0, y, z, w, d]), k.shirt, { sides: 26, up: V(0, 0, 1), shade: fold }), tube([[-0.05, 0.482, -0.02, 0.006], [-0.03, 0.474, 0.04, 0.006], [0, 0.468, 0.052, 0.006], [0.03, 0.474, 0.04, 0.006], [0.05, 0.482, -0.02, 0.006]], new THREE.Color(k.shirt).multiplyScalar(0.7).getHex(), { sides: 7 }));
  // Hips, belt, and a chalk bag hanging at the back.
  const hips = join(tube([[0, -0.13, 0, 0.142, 0.1], [0, -0.07, -0.002, 0.154, 0.109], [0, 0, 0, 0.143, 0.1], [0, 0.05, 0, 0.125, 0.085]], k.pants, { sides: 24, up: V(0, 0, 1), shade: fold }), 
    tube([[0.05, -0.1, -0.165, 0.04, 0.036], [0.05, -0.03, -0.168, 0.052, 0.044], [0.05, 0.022, -0.166, 0.05, 0.043]], k.shoe, { sides: 16, up: V(0, 0, 1) }), tube([[0.05, 0.012, -0.166, 0.054, 0.047], [0.05, 0.028, -0.166, 0.054, 0.047]], 0xe9e4d8, { sides: 16, up: V(0, 0, 1) }), ball(0.05, 0.03, -0.166, 0.043, 0.01, 0.036, 0xffffff));
  const thigh = tube([[0, 0, 0, 0.07, 0.076], [0, 0, 0.1, 0.079, 0.085], [0, 0, 0.25, 0.066, 0.07], [0, 0, 0.36, 0.058, 0.062], [0, 0, THIGH, 0.057, 0.06]], k.pants, { shade: (x, y, z) => 0.93 + 0.07 * Math.sin(z * 34 + x * 30) });
  const shin = join(tube([[0, 0, 0, 0.056, 0.06], [0, -0.006, 0.1, 0.057, 0.062], [0, -0.006, 0.2, 0.051, 0.054], [0, 0, 0.33, 0.045, 0.047], [0, 0, 0.375, 0.047, 0.049]], k.pants, { shade: (x, y, z) => (z > 0.36 ? 0.75 : 0.92 + 0.08 * Math.sin(z * 52 + x * 20)) }), tube([[0, 0, 0.35, 0.032, 0.035], [0, 0, SHIN, 0.031, 0.036]], k.skin));
  const shoe = join(tube([[0, 0.012, -0.052, 0.033, 0.036], [0, 0.004, -0.02, 0.037, 0.045], [0, -0.014, 0.05, 0.041, 0.034], [0.002, -0.028, 0.115, 0.043, 0.024], [0.002, -0.034, 0.16, 0.032, 0.017]], k.shoe, { sides: 16 }), tube([[0, -0.05, -0.06, 0.034, 0.012], [0, -0.05, 0.03, 0.041, 0.012], [0.002, -0.05, 0.12, 0.045, 0.013], [0.002, -0.049, 0.168, 0.034, 0.012]], 0x17181a, { sides: 14 }), tube([[0, 0.03, -0.03, 0.036, 0.018], [0, 0.034, 0.004, 0.036, 0.016]], dark, { sides: 14 }), ...[0.03, 0.062].map((z) => block(0.07, 0.012, 0.022, 0.005, 0, 0.018 - (z - 0.03) * 0.45, z, 0xf0ebe0)));
  const neck = tube([[0, 0, 0, 0.062, 0.058], [0, 0, 0.045, 0.053, 0.051], [0, 0, 0.09, 0.05, 0.05], [0, 0, NECK, 0.05, 0.051]], k.skin, { sides: 20, shade: () => 0.94 });
  return { torso, hips, thigh, shin, shoe, neck, head: headOf(k) };
}

export class Person {
  constructor(scene, i, shade) {
    const k = LOOKS[i % LOOKS.length], g = once('body' + (i % LOOKS.length), () => body(k)); this.look = k;
    const part = (geo, m = flesh) => { const q = new THREE.Mesh(geo, m); q.receiveShadow = true; scene.add(q); this.parts.push(q); return q; }; this.parts = [];
    this.torso = part(g.torso); this.hips = part(g.hips); this.head = part(g.head); this.neck = part(g.neck); this.legs = [-1, 1].map((s) => ({ s, thigh: part(g.thigh), shin: part(g.shin), shoe: part(g.shoe), ankle: V(0, 0, 0), knee: V(0, 0, 0) }));
    badge ??= crewBadge(); for (const geo of [once('back', () => patch(0.17, 0.36, 1.5, true)), once('front', () => patch(0.27, 0.34, 0.5, false))]) { const q = new THREE.Mesh(geo, badge); q.receiveShadow = true; this.torso.add(q); }
    this.shade = part(once('shade', () => new THREE.PlaneGeometry(1.1, 1.1).rotateX(-Math.PI / 2)), shade); this.shade.receiveShadow = false;
    this.kit = new Kit(scene, { skin: k.skin, cloth: k.shirt, key: i % LOOKS.length });
    Object.assign(this, { yaw: 0, phase: i * 1.7, pace: 0, work: 0, crouch: 0, press: 0, mat: 0, swing: i, off: V(0, 0.6, 0.4), quat: new THREE.Quaternion(), look3: V(0, 1.6, 1), at: null });
  }
  hide() { for (const p of this.parts) p.visible = false; this.kit.hide(); this.at = null; }

  // w: the helper {x, y, z, vx, vz, heading, working}. target: { point, normal, right, up, lift(du, dv) } or null.
  update(dt, w, tier, target, radius, mat) {
    this.mat += (mat - this.mat) * (1 - Math.exp(-dt * 14)); const P = V(w.x, w.y + this.mat, w.z); if (this.at && this.at.distanceTo(P) > 3) this.at = null;
    for (const p of this.parts) p.visible = true;
    const ease = (r) => 1 - Math.exp(-dt * r), speed = Math.hypot(w.vx ?? 0, w.vz ?? 0), on = w.working && !!target;
    if (w.heading !== undefined) { const d = Math.atan2(Math.sin(w.heading - this.yaw), Math.cos(w.heading - this.yaw)); this.yaw += this.at ? d * ease(8) : d; }
    this.pace += (speed - this.pace) * ease(10); this.work += ((on ? 1 : 0) - this.work) * ease(7);
    // Step length grows with speed. A planted foot stays put on the floor while the body passes over it.
    const run = clamp((this.pace - 2.4) / 3, 0, 1), stride = 0.42 + Math.min(this.pace, 6) * 0.115, go = clamp(this.pace / 0.7, 0, 1); this.phase += (speed * dt) / (2 * stride); this.at = P.clone();
    const F = V(Math.sin(this.yaw), 0, Math.cos(this.yaw)), R = V(-Math.cos(this.yaw), 0, Math.sin(this.yaw)), way = speed > 0.1 ? V(w.vx / speed, 0, w.vz / speed) : F;
    // Bend the knees for a low hold; step in close when only a hand brush will do.
    const high = on ? target.point.y - P.y : 1.4; this.crouch += ((on ? clamp((1.05 - high) * 0.55, 0, 0.36) : 0) - this.crouch) * ease(6);
    let use = tier;
    if (tier === 0 && on && (high > 1.95 || Math.hypot(target.point.x - P.x, target.point.z - P.z) > 1.05)) use = 1; // too far for an arm: borrow the stick
    this.press += ((on && use === 0 ? Math.max(0, Math.hypot(target.point.x - P.x, target.point.z - P.z) - 0.52) : 0) - this.press) * ease(6);
    const drop = 0.7 * (0.855 - Math.sqrt(0.855 ** 2 - (stride / 2) ** 2)), bob = -go * drop * (0.5 + 0.5 * Math.cos(this.phase * 4 * Math.PI)), // lowest with the feet furthest apart
      breath = Math.sin(this.swing * 0.35) * 0.004, base = P.clone().addScaledVector(F, this.press);
    const C = base.clone().add(V(0, WAIST - this.crouch - 0.008 - run * 0.03 + bob, 0)).addScaledVector(F, -this.crouch * 0.28).addScaledVector(R, Math.sin(this.phase * 2 * Math.PI) * 0.014 * go);
    this.swing += dt;
    // Torso: leans into a run, tips back to look up a tall wall, twists against the legs.
    const lean = go * (0.04 + run * 0.17) + this.crouch * 0.95 + this.work * clamp((1.5 - high) * 0.16, -0.13, 0.12), twist = go * Math.sin(this.phase * 2 * Math.PI) * 0.13 - this.work * (use ? 0.3 : -0.18);
    const spin = new THREE.Quaternion().setFromAxisAngle(UP, this.yaw + twist), tq = spin.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), lean));
    this.hips.position.copy(C); this.hips.quaternion.setFromAxisAngle(UP, this.yaw - twist * 0.5).slerp(tq, 0.92); this.torso.position.copy(C).y += breath; this.torso.quaternion.copy(tq);
    const put = (x, y, z) => V(x, y, z).applyQuaternion(tq).add(this.torso.position), shoulders = [put(-SHOULDER.x, SHOULDER.y, SHOULDER.z), put(SHOULDER.x, SHOULDER.y, SHOULDER.z)];
    // Legs
    for (const leg of this.legs) {
      const t = (((this.phase + (leg.s > 0 ? 0.5 : 0)) % 1) + 1) % 1, stance = 0.5, planted = t < stance, k = planted ? t / stance : (t - stance) / (1 - stance), along = planted ? 0.5 - k : -0.5 + k * k * (3 - 2 * k), lift = planted ? 0 : Math.sin(k * Math.PI) * (0.075 + run * 0.17);
      const stand = this.work * (leg.s < 0 ? 0.13 : -0.12) + this.crouch * (leg.s < 0 ? 0.24 : -0.2), foot = base.clone().addScaledVector(R, -leg.s * (0.095 + 0.03 * this.work)).addScaledVector(way, along * stride * go).addScaledVector(F, stand); foot.y += 0.062 + lift * go;
      const hip = C.clone().addScaledVector(R, -leg.s * 0.082).add(V(0, -0.075, 0)); const far = foot.clone().sub(hip); if (far.length() > 0.855) { const keep = Math.sqrt(Math.max(0, 0.855 ** 2 - far.x ** 2 - far.z ** 2)); foot.y = Math.max(foot.y, hip.y - keep); }
      bend(hip, foot, THIGH, SHIN, F.clone().addScaledVector(R, -leg.s * 0.12), leg.knee); bone(leg.thigh, hip, leg.knee, THIGH, F); bone(leg.shin, leg.knee, foot, SHIN, F);
      const toe = go * (planted ? Math.max(0, k - 0.6) * 1.2 : (1 - k) * 0.7 - Math.max(0, k - 0.6) * 0.7) + (stand < -0.1 ? this.crouch * 1.4 : 0); leg.shoe.position.copy(foot); face(leg.shoe, F.clone().addScaledVector(R, -leg.s * 0.14).normalize().addScaledVector(UP, -toe), UP);
    }
    // The tool. The same strokes as yours, riding over the holds.
    const goal = V(0, 0, 0), turn = new THREE.Quaternion(), grip = base.clone().add(V(0, 1.03 - this.crouch * 0.85 + bob, 0)).addScaledVector(F, use === 3 ? 0.14 : 0.21).addScaledVector(R, 0.15), beat = Math.sin(this.phase * 4 * Math.PI) * 0.02 * go;
    if (on) {
      const r = Math.min(radius * 0.6, 0.2), a = this.swing * [22, 20, 17, 8][use] * 0.8, du = Math.cos(a) * r * 0.7, dv = Math.sin(a * 0.83) * r;
      goal.copy(target.point).addScaledVector(target.right, du).addScaledVector(target.up, dv).addScaledVector(target.normal, 0.04 + target.lift(du, dv)); face(this.kit.heads[use], target.normal, UP); turn.copy(this.kit.heads[use].quaternion);
    } else if (use === 0) { const s = Math.sin(this.phase * 2 * Math.PI) * 0.24 * go; goal.copy(shoulders[0]).add(V(0, -0.42 + Math.abs(s) * 0.12, 0)).addScaledVector(F, 0.13 + s).addScaledVector(R, 0.07); face(this.kit.heads[0], R, F); turn.copy(this.kit.heads[0].quaternion); }
    else { const n = [0, 0.5, 0.95, 0.95][use]; goal.copy(grip).addScaledVector(F, n * 0.42).addScaledVector(R, -n * 0.42).add(V(0, n * 0.8 + beat, 0)); face(this.kit.heads[use], goal.clone().sub(grip).negate(), UP); turn.copy(this.kit.heads[use].quaternion); }
    const f = ease(on ? 20 : 9); this.off.lerp(goal.sub(P), f); this.quat.slerp(turn, f); const head = this.off.clone().add(P);
    const sway = -Math.sin(this.phase * 2 * Math.PI) * 0.22 * go, free = shoulders[1].clone().add(V(0, -0.46 + Math.abs(sway) * 0.14, 0)).addScaledVector(F, 0.05 + sway).addScaledVector(R, -0.06);
    this.kit.pose({ tier: use, grip, head, quat: this.quat, shoulders, right: R, fwd: F, free, buzz: on ? Math.sin(this.swing * 60) * 0.002 : 0 });
    // Eyes on the work, or on where they are going.
    const neck = put(0, 0.6, 0.012), see = on ? head : neck.clone().addScaledVector(F, 3).add(V(0, -0.35, 0)), d = see.clone().sub(neck).normalize(); d.y = clamp(d.y, -0.65, 0.72); if (d.dot(F) < 0.35) d.addScaledVector(F, 0.6);
    this.look3.lerp(d.normalize(), ease(7)); face(this.head, this.look3, UP);
    const root = put(0, 0.445, -0.012), top = put(0, 0.562, -0.004); this.head.position.copy(top).sub(NAPE.clone().applyQuaternion(this.head.quaternion)); bone(this.neck, root, top.clone().addScaledVector(top.clone().sub(root).normalize(), 0.012), NECK, F); this.shade.position.copy(base); this.shade.position.y = P.y + 0.012;
    return { head, on };
  }
}
