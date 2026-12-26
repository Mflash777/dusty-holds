// Where the story happens: the front doors, the office with the spare key, and the snowy world
// outside. The outside is only drawn during the opening and closing scenes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildOutside } from './outside.js';
import { ENTRANCE, KEY, ROOM, HALL, rng } from './gym.js';

export class Entrance {
  constructor(view, sky) {
    const { x: X, w: W, h: H } = ENTRANCE, Z = HALL.z, scene = view.scene;
    const mat = (color, roughness = 0.8, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness }), glow = (color, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) });
    const box = (w, h, d, x, y, z, ry = 0) => new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), cyl = (a, b, h, x, y, z, n = 14) => new THREE.CylinderGeometry(a, b, h, n).translate(x, y, z);
    const steel = mat(0x262b31, 0.45, 0.5), chrome = mat(0xc4cbd0, 0.25, 0.85), dark = mat(0x3b4654, 0.4);
    const into = (parent) => (geos, m) => { const k = new THREE.Mesh(geos.length > 1 ? mergeGeometries(geos) : geos[0], m); parent.add(k); return k; };

    // ---- front doors ----
    const inside = into(scene);
    inside([box(0.16, H + 0.1, 0.5, X - W / 2 - 0.08, H / 2, Z), box(0.16, H + 0.1, 0.5, X + W / 2 + 0.08, H / 2, Z), box(W + 0.32, 0.18, 0.5, X, H + 0.09, Z)], steel);
    view.textSign(1.1, 0.4, (c, w, h) => { c.fillStyle = '#0d7a43'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 ${h * 0.72}px Bahnschrift, Arial`; c.fillText('EXIT', w / 2, h * 0.54); }, X, H + 0.45, Z - 0.1, [Math.PI]);
    inside([box(W, 0.1, 0.7, X, -0.045, Z + 0.25)], steel); // doorstep
    inside([box(2.4, 0.025, 1.3, X, 0.012, Z - 0.95)], mat(0x2b2f33, 1));
    this.leaves = [-1, 1].map((s) => {
      const hinge = new THREE.Group(), add = into(hinge), w = W / 2; hinge.position.set(X + s * w, 0, Z); scene.add(hinge);
      const mid = -s * w / 2, bar = [[w, 0.14, H - 0.07], [w, 0.3, 0.15]].map(([bw, bh, y]) => box(bw, bh, 0.07, mid, y, 0));
      add([...bar, box(0.1, H, 0.07, mid - w / 2 + 0.05, H / 2, 0), box(0.1, H, 0.07, mid + w / 2 - 0.05, H / 2, 0)], steel);
      add([box(w - 0.3, 0.07, 0.05, mid, 1.05, -0.09), cyl(0.02, 0.02, 1.1, mid - s * (w / 2 - 0.16), 1.3, 0.1)], chrome);
      const pane = add([new THREE.PlaneGeometry(w - 0.2, H - 0.44)], sky.glass.material); pane.rotation.y = Math.PI; pane.position.set(mid, H / 2 + 0.08, -0.01); // the view out
      const back = add([new THREE.PlaneGeometry(w - 0.2, H - 0.44)], new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffc070, emissiveIntensity: 0.35, roughness: 0.15 })); back.position.set(mid, H / 2 + 0.08, 0.01); // the glow from outside
      return { hinge, s };
    });
    // The lock is bolted to one door and its catch to the other, so both swing with them.
    const [catchSide, lockSide] = this.leaves.map(({ hinge, s: side }) => ({ add: into(hinge), x: -side * W / 2, side }));
    lockSide.add([box(0.17, 0.3, 0.07, lockSide.x + 0.09, 1.32, -0.075)], dark); lockSide.add([cyl(0.022, 0.022, 0.02, 0, 0, 0).rotateX(Math.PI / 2).translate(lockSide.x + 0.09, 1.25, -0.118)], chrome);
    this.light = lockSide.add([new THREE.SphereGeometry(0.02, 10, 8).translate(lockSide.x + 0.09, 1.4, -0.112)], glow(0xff2a2a, 2.5));
    catchSide.add([box(0.09, 0.22, 0.05, catchSide.x - 0.05, 1.32, -0.065)], chrome);

    // ---- the office ----
    const r = ROOM.office, cx = r.cx, cz = r.cz, L = r.x1 - r.x0, D = r.z1 - r.z0, paint = mat(0xc9b48c, 0.95), wood = mat(0x7a5230, 0.6), paper = mat(0xf4efe2, 0.9), green = mat(0x2f5a48, 0.6);
    const wall = (w, h, x, y, z, ry) => { const m = view.mesh(new THREE.PlaneGeometry(w, h), paint, x, y, z, false); m.rotation.y = ry; };
    wall(L, r.ceil, cx, r.ceil / 2, r.z0 + 0.02, 0); wall(L, r.ceil, cx, r.ceil / 2, r.z1 - 0.02, Math.PI); wall(D, r.ceil, r.x1 - 0.02, r.ceil / 2, cz, -Math.PI / 2);
    for (const s of [-1, 1]) wall(2.5, r.ceil, r.x0 + 0.23, r.ceil / 2, cz + s * 3.75, Math.PI / 2);
    view.mesh(new THREE.BoxGeometry(L, 0.1, D), mat(0x8f8a80, 0.95), cx, r.ceil + 0.05, cz); view.mesh(new THREE.PlaneGeometry(L, D).rotateX(-Math.PI / 2), mat(0x5d4636, 0.75), cx, 0.003, cz, false);
    inside([box(2.6, 0.08, 1.1, KEY.x, 0.76, KEY.z), box(0.6, 0.72, 1, KEY.x - 0.95, 0.37, KEY.z), box(0.08, 0.72, 1, KEY.x + 1.22, 0.37, KEY.z)], wood);
    inside([0, 1, 2].map((i) => box(0.6, 1.35, 0.62, r.x1 - 0.4, 0.68, r.z0 + 0.6 + i * 0.66)), green); inside([box(3, 0.05, 0.3, cx - 2, 1.7, r.z1 - 0.18), box(3, 0.05, 0.3, cx - 2, 2.15, r.z1 - 0.18)], wood);
    const rand = rng(31), books = [0xb8322f, 0x24406b, 0xc9921a, 0x2f7d5b].map(() => []); for (let i = 0; i < 44; i++) { const h = 0.2 + rand() * 0.14; books[i % 4].push(box(0.05, h, 0.2, cx - 3.4 + (i % 22) * 0.13, (i < 22 ? 1.725 : 2.175) + h / 2, r.z1 - 0.18)); } books.forEach((b, i) => inside(b, mat([0xb8322f, 0x24406b, 0xc9921a, 0x2f7d5b][i])));
    inside([box(0.55, 0.08, 0.55, KEY.x, 0.48, KEY.z - 1), box(0.55, 0.6, 0.07, KEY.x, 0.85, KEY.z - 1.26), cyl(0.04, 0.04, 0.46, KEY.x, 0.23, KEY.z - 1), cyl(0.3, 0.3, 0.04, KEY.x, 0.03, KEY.z - 1)], dark);
    inside([box(0.3, 0.01, 0.42, KEY.x - 0.75, 0.806, KEY.z + 0.1, 0.2), box(0.3, 0.012, 0.42, KEY.x - 0.68, 0.812, KEY.z + 0.05, -0.15)], paper);
    inside([cyl(0.045, 0.04, 0.1, KEY.x + 0.9, 0.85, KEY.z - 0.2)], mat(0xf0283c, 0.4)); inside([box(1.6, 0.05, 0.3, cx, r.ceil - 0.05, cz)], glow(0xfff0d0, 2));
    view.textSign(2.4, 1.5, (c, w, h) => { c.fillStyle = '#fbf7ea'; c.fillRect(0, 0, w, h); c.fillStyle = '#b8322f'; c.fillRect(0, 0, w, h * 0.2); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 ${h * 0.12}px Bahnschrift, Arial`; c.fillText('December', w / 2, h * 0.105);
      c.font = `600 ${h * 0.07}px Bahnschrift, Arial`; for (let d = 1; d <= 31; d++) { const x = w * (0.1 + ((d + 1) % 7) * 0.133), y = h * (0.31 + Math.floor((d + 1) / 7) * 0.135); c.fillStyle = d > 23 ? '#b8322f' : '#17191c'; c.fillText(d, x, y); if (d <= 22) { c.strokeStyle = 'rgba(23,25,28,.6)'; c.lineWidth = 4; c.beginPath(); c.moveTo(x - 22, y + 18); c.lineTo(x + 22, y - 18); c.stroke(); } } c.textAlign = 'left'; }, r.x1 - 0.03, 1.9, cz + 1.6, [-Math.PI / 2]);
    // The spare key, standing on the desk where you cannot miss it.
    this.key = new THREE.Group(); const gold = new THREE.MeshStandardMaterial({ color: 0xffc933, metalness: 0.9, roughness: 0.25, emissive: 0x9a6200, emissiveIntensity: 0.7 });
    into(this.key)([new THREE.TorusGeometry(0.085, 0.022, 10, 28).translate(0, 0.2, 0), new THREE.CylinderGeometry(0.018, 0.018, 0.27, 12).translate(0, -0.02, 0), new THREE.BoxGeometry(0.075, 0.03, 0.025).translate(0.045, -0.13, 0), new THREE.BoxGeometry(0.055, 0.03, 0.025).translate(0.035, -0.075, 0)].map((g) => (g.index ? g.toNonIndexed() : g)), gold);
    this.key.position.set(KEY.x, 1.05, KEY.z); scene.add(this.key);

    // ---- outside ----
    const { group, fall, flakes } = buildOutside(view, sky, into); Object.assign(this, { outside: group, fall, flakes }); group.visible = false; scene.add(group);
    this.time = 0; this.set(0);
  }
  // 0 is shut, 1 is wide open. They swing outwards.
  set(open, shake = 0) { this.open = open; for (const { hinge, s } of this.leaves) hinge.rotation.y = s * (open * 1.75 + shake); }
  locked(on) { this.light.material.color.set(on ? 0xff2a2a : 0x2aff6a).multiplyScalar(2.5); }
  step(dt, hasKey) {
    this.time += dt; this.key.visible = !hasKey; this.key.rotation.y = this.time * 1.4; this.key.position.y = 1.08 + Math.sin(this.time * 2) * 0.03;
    if (!this.outside.visible) return;
    const p = this.fall.attributes.position; for (let i = 0; i < this.flakes; i++) { let y = p.getY(i) - dt * (0.8 + (i % 7) * 0.09); if (y < 0) y += 16; p.setY(i, y); p.setX(i, p.getX(i) + Math.sin(this.time + i) * dt * 0.25); } p.needsUpdate = true;
  }
}
