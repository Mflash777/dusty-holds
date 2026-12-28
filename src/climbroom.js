// The climbing room: its own space behind a door on the Boulder Hall's back wall. It is built far
// off to the side, so none of the gym's walls, holds or saves know it is there.
import * as THREE from 'three';
import * as T from './textures.js';
import { EYE, rng } from './gym.js';
import { PROBLEMS, PRIZES, SIZE, Climb, frameOf, holdAt } from './climb.js';

export const CLIMB_DOOR = { x: -20, z: -14 };
const AT = { x: 200, z: 0 }; // where the room really is
const HOLD = { jug: [0.19, 0.11, 0.14], edge: [0.17, 0.07, 0.09], crimp: [0.11, 0.05, 0.06], sloper: [0.17, 0.14, 0.07] };
const LAMPS = [[-6, 7, 0, 0xfff0dc, 40], [6, 8, 0, 0xe6f0ff, 40], [0, 9.5, -3, 0xffffff, 30]];
const $ = (id) => document.getElementById(id);
const dollars = (id) => '$' + PRIZES[id].toLocaleString('en-US');

export class ClimbRoom {
  constructor(view, game, { sound, banner, save }) {
    Object.assign(this, { view, game, sound, banner, save });
    this.inside = false; this.climb = null; this.aim = null; this.falling = 0;
    this.dir = new THREE.Vector3(); this.goal = new THREE.Vector3();
    this.build();
  }

  build() {
    const v = this.view, mat = (color, more = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...more });
    const mesh = (g, m, x, y, z, ry = 0) => { const k = v.mesh(g, m, AT.x + x, y, AT.z + z, false); k.rotation.y = ry; this.parts.push(k); return k; };
    this.parts = [];
    const paint = new THREE.MeshStandardMaterial({ ...T.concrete('#33476b', 5, false, 0.2), roughness: 0.95 });
    const ply = new THREE.MeshStandardMaterial({ ...T.plywood({ base: '#c79c68', grain: 0.3, grit: 10 }), roughness: 0.65, side: THREE.DoubleSide });
    const { w: W, d: D, h: H } = SIZE, flat = (w, h) => { const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, (u.getX(i) * w) / 2, (u.getY(i) * h) / 2); return g; };
    mesh(flat(W, H), paint, 0, H / 2, -D / 2);
    mesh(flat(W, H), paint, 0, H / 2, D / 2, Math.PI);
    mesh(flat(D, H), paint, -W / 2, H / 2, 0, Math.PI / 2);
    mesh(flat(D, H), paint, W / 2, H / 2, 0, -Math.PI / 2);
    mesh(flat(W, D), mat(0x1d2430), 0, H, 0).rotation.x = Math.PI / 2;
    mesh(flat(W, D), new THREE.MeshStandardMaterial({ ...T.vinyl('#2b63b8'), roughness: 0.85 }), 0, 0.01, 0).rotation.x = -Math.PI / 2;
    const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.75, 1.65) });
    for (const x of [-7.5, 0, 7.5]) mesh(new THREE.BoxGeometry(0.3, 0.08, D - 4), glow, x, H - 0.1, 0);

    const lump = new THREE.SphereGeometry(1, 14, 10), trim = mat(0x20252d);
    this.signs = [];
    for (const p of PROBLEMS) {
      const q = p.wall, f = frameOf(q), basis = new THREE.Matrix4().makeBasis(new THREE.Vector3(...f.right), new THREE.Vector3(...f.up), new THREE.Vector3(...f.normal));
      const face = mesh(flat(q.w, q.h), ply, q.x + f.up[0] * q.h / 2, f.up[1] * q.h / 2, q.z + f.up[2] * q.h / 2);
      face.quaternion.setFromRotationMatrix(basis); face.castShadow = false;
      for (const side of [-1, 1]) { // a dark edge down each side, so the walls stand apart
        const edge = mesh(new THREE.BoxGeometry(0.1, q.h, 0.16), trim, 0, 0, 0);
        edge.position.set(...holdAt(p, { u: (side * q.w) / 2, v: q.h / 2 })).add(new THREE.Vector3(AT.x, 0, AT.z)); edge.quaternion.setFromRotationMatrix(basis);
      }
      const skin = mat(new THREE.Color(p.color), { roughness: 0.6 });
      p.holds.forEach((h, i) => {
        const [x, y, z] = holdAt(p, h, 0.05), m = mesh(lump, skin, x, y, z);
        m.quaternion.setFromRotationMatrix(basis); m.rotateZ(Math.sin(i * 7) * 0.5); m.scale.set(...HOLD[h.type]);
        if (i === 0 || i === p.holds.length - 1) { // tape under the start and the finish
          const [tx, ty, tz] = holdAt(p, { u: h.u, v: h.v - 0.22 }, 0.02), tape = mesh(new THREE.PlaneGeometry(0.34, 0.07), mat(i ? 0xffd21f : 0xf7f8f6), tx, ty, tz);
          tape.quaternion.setFromRotationMatrix(basis);
        }
      });
      // A card on the mat in front of each wall.
      const [sx, , sz] = holdAt(p, { u: q.w / 2 - 0.9, v: 0 }, 1.1);
      this.signs.push(v.textSign(2.2, 0.66, (c, w, h) => v.tag(c, w, h, p.name, `V${p.grade}  ·  ${this.game.prizes.includes(p.id) ? 'Topped' : dollars(p.id)}`, p.color), AT.x + sx, 0.5, AT.z + sz, [q.yaw]));
    }
    this.dress(mesh, mat, ply, trim);
    // The way back out, and the way in from the Boulder Hall.
    const door = mat(0xff7414, { roughness: 0.55 });
    const doorway = (x, z, ry, title, sub) => {
      const out = [Math.sin(ry), Math.cos(ry)];
      v.mesh(new THREE.BoxGeometry(2.3, 3, 0.12), trim, x + out[0] * 0.24, 1.5, z + out[1] * 0.24).rotation.y = ry;
      v.mesh(new THREE.BoxGeometry(1.9, 2.75, 0.06), door, x + out[0] * 0.3, 1.38, z + out[1] * 0.3).rotation.y = ry;
      v.mesh(new THREE.SphereGeometry(0.07, 12, 8), trim, x + out[0] * 0.38 + out[1] * 0.7, 1.3, z + out[1] * 0.38 - out[0] * 0.7);
      v.textSign(2.6, 0.75, (c, w, h) => v.tag(c, w, h, title, sub, '#ff7414'), x + out[0] * 0.3, 3.45, z + out[1] * 0.3, [ry]);
    };
    doorway(CLIMB_DOOR.x, CLIMB_DOOR.z, 0, 'Climbing Room', 'Press E and climb');
    doorway(AT.x, AT.z + D / 2, Math.PI, 'Way out', 'Back to the Boulder Hall');

    const ring = new THREE.TorusGeometry(0.25, 0.018, 8, 32), shine = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }), green = new THREE.MeshBasicMaterial({ color: 0x3dff8a, fog: false });
    this.rings = Array.from({ length: 16 }, () => { const m = mesh(ring, shine, 0, 0, 0); m.visible = false; m.receiveShadow = false; return m; });
    this.ringSkins = { shine, green };
    this.show(false);
  }

  // Nothing in here is drawn while you are out in the gym.
  show(on) { for (const m of this.parts) m.visible = on; }

  // What makes it a climbing gym and not a box: crash pads, holds from other routes, volumes, chalk
  // and the clutter people leave about.
  dress(mesh, mat, ply, trim) {
    const v = this.view, rand = rng(5150), { d: D, h: H, w: W } = SIZE;
    const chalk = document.createElement('canvas'); chalk.width = chalk.height = 64;
    const q2 = chalk.getContext('2d'), g = q2.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); q2.fillStyle = g; q2.fillRect(0, 0, 64, 64);
    const smudge = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(chalk), transparent: true, depthWrite: false, opacity: 0.55 });
    const dot = new THREE.PlaneGeometry(1, 1), lump = new THREE.DodecahedronGeometry(1, 0), bolt = new THREE.CircleGeometry(1, 8), dark = mat(0x14161a);
    const others = [0x8f45ff, 0xff5fae, 0x8d939b, 0x2b2f36, 0xe8e4da].map((c) => mat(c, { roughness: 0.65, flatShading: true }));
    for (const p of PROBLEMS) {
      const w = p.wall, f = frameOf(w), basis = new THREE.Matrix4().makeBasis(new THREE.Vector3(...f.right), new THREE.Vector3(...f.up), new THREE.Vector3(...f.normal));
      const put = (geo, m, u, vv, lift, sx, sy = sx, sz = sx, spin = 0) => { const [x, y, z] = holdAt(p, { u, v: vv }, lift), k = mesh(geo, m, x, y, z); k.quaternion.setFromRotationMatrix(basis); k.rotateZ(spin); k.scale.set(sx, sy, sz); return k; };
      for (const h of p.holds) {
        for (let n = 0; n < 3; n++) put(dot, smudge, h.u + (rand() - 0.5) * 0.3, h.v + (rand() - 0.6) * 0.3, 0.012 + n * 0.001, 0.2 + rand() * 0.25);
        put(bolt, dark, h.u, h.v, 0.05 + HOLD[h.type][2], 0.018);
      }
      // Other people's routes: the colours to ignore.
      const taken = p.holds.map((h) => [h.u, h.v]);
      for (let n = 0, made = 0; n < 400 && made < w.w * w.h * 0.45; n++) {
        const u = (rand() - 0.5) * (w.w - 0.4), vv = 0.7 + rand() * (w.h - 1);
        if (taken.some(([a, b]) => Math.hypot(a - u, b - vv) < 0.55)) continue;
        taken.push([u, vv]); made++;
        put(lump, others[Math.floor(rand() * others.length)], u, vv, 0.03, 0.05 + rand() * 0.09, 0.04 + rand() * 0.06, 0.04 + rand() * 0.05, rand() * 6);
      }
      // Volumes: the big plywood wedges bolted on real walls.
      const volume = new THREE.ConeGeometry(1, 1, 3).rotateX(Math.PI / 2).translate(0, 0, 0.5);
      const skin = mat(0x4a515c, { roughness: 0.8, flatShading: true });
      for (let n = 0, made = 0; n < 300 && made < 3; n++) {
        const u = (rand() - 0.5) * (w.w - 1.4), vv = 1 + rand() * (w.h - 2), r = 0.35 + rand() * 0.3;
        if (taken.slice(0, p.holds.length).some(([a, b]) => Math.hypot(a - u, b - vv) < r + 0.35)) continue;
        taken.push([u, vv]); made++; put(volume, skin, u, vv, 0, r, r, 0.14 + rand() * 0.1, rand() * 6);
      }
      // A kickboard, a top rail with anchors, and a thick crash pad underneath.
      put(new THREE.BoxGeometry(1, 1, 1), trim, 0, 0.14, 0.02, w.w, 0.28, 0.04);
      put(new THREE.BoxGeometry(1, 1, 1), trim, 0, w.h + 0.05, 0.02, w.w + 0.15, 0.16, 0.22);
      const pads = Math.max(2, Math.round(w.w / 2.2)), blues = [mat(0x1d3f80, { roughness: 0.75 }), mat(0xb8322f, { roughness: 0.75 })];
      for (let n = 0; n < pads; n++) {
        const [x, , z] = holdAt(p, { u: ((n + 0.5) / pads - 0.5) * w.w, v: 0 }, 1.15);
        mesh(new THREE.BoxGeometry(w.w / pads - 0.06, 0.26, 2.1), blues[n % 2], x, 0.13, z, w.yaw);
      }
    }
    // A rope from the top of the tall one.
    const tall = PROBLEMS.find((p) => p.id === 'tall'), [ax, ay, az] = holdAt(tall, { u: -2.4, v: tall.wall.h }, 0.2);
    mesh(new THREE.CylinderGeometry(0.025, 0.025, ay - 0.4, 8), mat(0xffc21a), ax, ay / 2 + 0.2, az);
    const coil = mesh(new THREE.TorusGeometry(0.28, 0.035, 8, 24), mat(0xffc21a), ax, 0.34, az); coil.rotation.x = Math.PI / 2;
    // Roof trusses, benches by the door, chalk buckets and shoes.
    for (const z of [-6, -2, 2, 6]) mesh(new THREE.BoxGeometry(W, 0.22, 0.18), dark, 0, H - 0.3, z);
    const wood = mat(0xb98a5a, { roughness: 0.6 });
    for (const x of [-6, 6]) { mesh(new THREE.BoxGeometry(3, 0.09, 0.55), wood, x, 0.48, D / 2 - 1.2); for (const s of [-1.3, 1.3]) mesh(new THREE.BoxGeometry(0.1, 0.45, 0.5), dark, x + s, 0.23, D / 2 - 1.2); }
    for (const [x, z, c] of [[-9, -2.6, 0xf0283c], [-3.6, -3.4, 0x1f7fff], [3.6, -3.6, 0x16b364], [8, 3.6, 0x8f45ff], [-4.6, 7.8, 0xffc21a]]) { mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.32, 18), mat(c), x, 0.16, z); mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.02, 18), mat(0xf4f3ee), x, 0.31, z); }
    for (const [x, c] of [[-6.7, 0xf0283c], [-5.3, 0x16b364], [5.6, 0x1f7fff], [6.8, 0x2b2f36]]) for (const s of [-0.1, 0.1]) mesh(new THREE.CapsuleGeometry(0.075, 0.2, 4, 8).rotateX(Math.PI / 2), mat(c), x + s, 0.08, D / 2 - 1.75);
    // Signs on the walls.
    const board = (w, h, x, y, z, ry, title, sub, color) => v.textSign(w, h, (c, cw, ch) => v.tag(c, cw, ch, title, sub, color), AT.x + x, y, AT.z + z, [ry]);
    board(5.4, 1.4, -4, 10.5, -D / 2, 0, 'CLIMB ON', 'Falling is part of climbing', '#f0283c');
    board(3.4, 1.5, -6, 2.6, D / 2, Math.PI, 'How to climb', 'Click a hold, then click again on the green', '#16b364');
    board(3.4, 1.5, 6, 2.6, D / 2, Math.PI, 'Pumped?', 'Rest on a jug. C chalks up, twice a climb', '#1f7fff');
    // Painted shapes high on the end walls.
    for (const [x, ry] of [[-W / 2 + 0.03, Math.PI / 2], [W / 2 - 0.03, -Math.PI / 2]]) [[0xff7414, -5, 7.5, 3], [0x8f45ff, -1, 9, 2.2], [0x00b3bf, 4, 8, 3.4]].forEach(([c, z, y, r]) => mesh(new THREE.CircleGeometry(r, 3), mat(c), x, y, x < 0 ? z : -z, ry));
  }

  nearDoor(me) { return !this.inside && Math.hypot(me.x - CLIMB_DOOR.x, me.z - CLIMB_DOOR.z) < 2.6; }
  nearExit(me) { return this.inside && !this.climb && Math.hypot(me.x - AT.x, me.z - (AT.z + SIZE.d / 2)) < 2.6; }

  enter(me) {
    this.inside = true; this.climb = null; this.falling = 0; this.show(true);
    Object.assign(me, { x: AT.x, z: AT.z + SIZE.d / 2 - 2.2, y: 0, cam: 0, vx: 0, vz: 0, yaw: 0, pitch: 0.12 });
    this.view.camera.position.set(me.x, EYE, me.z);
    $('hud').classList.add('climbing'); this.view.hideTool(); this.sound.creak();
  }

  leave(me) {
    Object.assign(me, { x: CLIMB_DOOR.x, z: CLIMB_DOOR.z + 2, y: 0, vx: 0, vz: 0, yaw: Math.PI, pitch: 0 });
    this.reset(); this.sound.creak();
  }

  // Also used when another save is opened.
  reset() {
    this.inside = false; this.climb = null; this.aim = null; this.falling = 0; this.view.room = null; // the hall sets its own lamps again
    this.show(false);
    $('hud').classList.remove('climbing'); $('grip').hidden = true; $('catch').hidden = true; this.noteTime = 0;
    for (const paint of this.signs) paint();
  }

  // True if the key was for the climbing room.
  key(code, me) {
    if (code === 'KeyE' && this.nearDoor(me)) { this.enter(me); return true; }
    if (!this.inside) return false;
    if (this.climb && (code === 'KeyE' || code === 'KeyS')) { this.letGo(); return true; }
    if (this.climb && code === 'KeyC') { if (this.climb.useChalk()) this.sound.pop(1, 0.3, 0); else this.sound.no(); return true; }
    if (code === 'KeyE' && this.nearExit(me)) { this.leave(me); return true; }
    return code === 'KeyE' || code === 'KeyF'; // nothing to scrub in here
  }

  letGo() { this.climb = null; this.falling = 0.001; this.sound.step(); }

  click(me) {
    if (this.climb?.move) { this.commit(); return; } // the second click catches, wherever you are looking
    const a = this.aim; if (!a) return;
    if (!this.climb) {
      const c = new Climb(a.problem);
      if (a.i === 0 && c.canStart() && a.far < 3.2) { c.start(); this.climb = c; this.falling = 0; this.sound.click(); } else this.sound.no();
      return;
    }
    if (a.problem !== this.climb.problem || !this.climb.reach(a.i)) this.sound.no(); else this.sound.click();
  }

  commit() {
    const c = this.climb, p = c.problem, result = c.commit();
    if (result === 'fell') { this.letGo(); this.sound.no(); return; }
    if (result === 'missed') { this.sound.no(); this.note = 'Slipped!'; this.noteTime = 1.2; return; }
    this.sound.pop(1, 0.15, 0);
    if (c.topped) {
      const prize = this.game.topClimb(p.id);
      this.sound.route(false); this.save();
      this.banner('V' + p.grade, p.color, `Topped ${p.name}!`, prize ? 'Your prize for the first time up. Press E to drop to the mat' : 'Press E to drop to the mat', prize, 1);
      for (const paint of this.signs) paint();
    }
  }

  // What the crosshair is on: the nearest hold within a hand's width of where you look.
  findAim(me) {
    const o = this.view.camera.position, d = this.view.camera.getWorldDirection(this.dir);
    let best = null, bt = Infinity;
    for (const problem of PROBLEMS) problem.holds.forEach((h, i) => {
      const [x, y, z] = holdAt(problem, h, 0.1), dx = x + AT.x - o.x, dy = y - o.y, dz = z + AT.z - o.z, t = dx * d.x + dy * d.y + dz * d.z;
      if (t > 0 && t < bt && Math.hypot(dx - d.x * t, dy - d.y * t, dz - d.z * t) < 0.3) { bt = t; best = { problem, i, far: Math.hypot(x + AT.x - me.x, z + AT.z - me.z) }; }
    });
    return best;
  }

  // Walking about on the mat.
  walk(me, keys, dt) {
    const f = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0), r = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0), l = Math.hypot(f, r) || 1;
    const s = Math.sin(me.yaw), c = Math.cos(me.yaw), sp = Math.min(6, this.game.stats.speed) / l, k = 1 - Math.exp(-dt * 11);
    me.vx += ((-s * f + c * r) * sp - me.vx) * k; me.vz += ((-c * f - s * r) * sp - me.vz) * k;
    let x = me.x - AT.x + me.vx * dt, z = me.z - AT.z + me.vz * dt;
    let least = -SIZE.d / 2 + 0.4;
    for (const { wall: q } of PROBLEMS) if (!q.yaw && Math.abs(x - q.x) < q.w / 2 + 0.3) least = q.z + Math.max(0, Math.tan(q.tilt) * EYE) + 0.45;
    let most = SIZE.w / 2 - 0.4;
    for (const { wall: q } of PROBLEMS) if (q.yaw < 0 && Math.abs(z - q.z) < q.w / 2 + 0.3) most = q.x - Math.max(0, Math.tan(q.tilt) * EYE) - 0.45;
    x = Math.max(-10.2, Math.min(most, x)); z = Math.max(least, Math.min(SIZE.d / 2 - 0.5, z));
    me.x = AT.x + x; me.z = AT.z + z;
  }

  update(dt, me, keys, mouseKeys = true) {
    const cam = this.view.camera;
    if (mouseKeys) {
      me.yaw += ((keys.has('ArrowLeft') ? 1 : 0) - (keys.has('ArrowRight') ? 1 : 0)) * dt * 1.8;
      me.pitch = Math.max(-1.5, Math.min(1.5, me.pitch + ((keys.has('ArrowUp') ? 1 : 0) - (keys.has('ArrowDown') ? 1 : 0)) * dt * 1.4));
    }
    if (this.climb && this.climb.tick(dt)) { this.letGo(); this.sound.no(); }
    if (this.climb?.move && this.climb.move.t * this.climb.move.speed > 4) this.commit(); // hang there too long and it goes on its own
    this.noteTime = Math.max(0, (this.noteTime ?? 0) - dt);
    const c = this.climb;
    if (c) {
      // You hang just out from the hold, a little below it.
      const h = c.problem.holds[c.at], n = frameOf(c.problem.wall).normal, l = Math.hypot(n[0], n[2]) || 1, [x, y, z] = holdAt(c.problem, h);
      this.goal.set(AT.x + x + (n[0] / l) * 1.35, Math.max(1.05, y - 0.15), AT.z + z + (n[2] / l) * 1.35);
      cam.position.lerp(this.goal, 1 - Math.exp(-dt * 7));
      me.x = cam.position.x; me.z = cam.position.z; me.vx = me.vz = 0;
    } else if (this.falling) { // a soft drop to the mat
      this.falling += dt * 14; cam.position.y -= this.falling * dt;
      if (cam.position.y <= EYE) { this.falling = 0; this.sound.thud(120, 0.25, 0.5); }
    } else {
      this.walk(me, keys, dt); cam.position.set(me.x, EYE, me.z);
    }
    cam.rotation.set(me.pitch, me.yaw, 0, 'YXZ'); cam.updateMatrixWorld();
    this.view.lamps.forEach((lamp, i) => { const [x, y, z, col, power] = LAMPS[i]; lamp.position.set(AT.x + x, y, AT.z + z); lamp.color.setHex(col); lamp.intensity = power; });
    this.aim = this.findAim(me);
    this.drawRings(); this.drawPanel(me);
  }

  // Green rings on what you can reach; white on the places to start.
  drawRings() {
    const c = this.climb, list = c ? c.problem.holds.map((_, i) => [c.problem, i]).filter(([, i]) => c.near(c.at, i)) : PROBLEMS.map((p) => [p, 0]);
    this.rings.forEach((ring, k) => {
      ring.visible = k < list.length; if (!ring.visible) return;
      const [p, i] = list[k], [x, y, z] = holdAt(p, p.holds[i], 0.04), f = frameOf(p.wall), on = this.aim?.problem === p && this.aim.i === i;
      ring.position.set(AT.x + x, y, AT.z + z); ring.lookAt(AT.x + x + f.normal[0], y + f.normal[1], AT.z + z + f.normal[2]); // flat on the wall
      ring.material = c ? this.ringSkins.green : this.ringSkins.shine; ring.scale.setScalar(on ? 1.35 : 1);
    });
  }

  drawPanel(me) {
    const c = this.climb, a = this.aim, p = c?.problem ?? a?.problem;
    $('grip').hidden = !p;
    if (p) {
      $('gripname').textContent = `${p.name}  V${p.grade}`;
      const on = c && p.holds[c.at].type, look = a && a.problem === p && p.holds[a.i].type;
      $('gripwhat').textContent = [on && `Holding ${/^[aeiou]/.test(on) ? 'an' : 'a'} ${on}${on === 'jug' ? ', resting' : ''}`, look && `Looking at: ${look}`].filter(Boolean).join('  ·  ') || (this.game.prizes.includes(p.id) ? 'You have topped this one' : `Top it for ${dollars(p.id)}`);
      $('gripbar').style.width = (c ? c.grip : 1) * 100 + '%'; $('grippump').style.width = (c ? 1 - c.cap : 0) * 100 + '%';
      $('gripchalk').textContent = c ? `Chalk ×${c.chalk} (C)${c.chalked ? ' · chalked up' : ''}` : '';
      $('grip').classList.toggle('low', !!c && c.grip < 0.3);
    }
    const m = c?.move; $('catch').hidden = !m;
    if (m) { $('catchzone').style.left = (m.zone - m.width / 2) * 100 + '%'; $('catchzone').style.width = m.width * 100 + '%'; $('catchneedle').style.left = c.needle() * 100 + '%'; }
    $('hint').textContent = c ? (c.topped ? 'You made it. Press E to drop down' : m ? (c.at === 0 ? 'Click when the white line is on the green' : '') : this.noteTime ? this.note : c.at === 0 ? 'Click a ringed hold to reach for it. Press E to let go' : c.grip < 0.3 ? 'Your arms are going. Find a jug, or press C to chalk up' : '')
      : this.nearExit(me) ? 'Press E to go back to the Boulder Hall' : a?.i === 0 ? (a.far < 3.2 ? 'Click to get on the wall' : 'Walk closer to start') : a ? 'Start on the ringed hold, with the white tape' : '';
  }
}
