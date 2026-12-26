// The front of the gym on a snowy evening. Only drawn during the opening and closing scenes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ENTRANCE, HALL, rng } from './gym.js';

const FONT = '"Arial Narrow", Bahnschrift, Arial', HOLDS = [0xf0283c, 0xffb21a, 0x1f8fff, 0x16b364, 0x9b4dff, 0xff7414, 0xff5fae];

export function buildOutside(view, sky, into) {
  const { x: X, w: W, h: H } = ENTRANCE, F = HALL.z + 0.3, TOP = 17.6, BASE = 4.6, a = X - W / 2, b = X + W / 2, rand = rng(77), V = (x, y, z) => new THREE.Vector3(x, y, z);
  const out = new THREE.Group(), add = into(out);
  const mat = (color, roughness = 0.8, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness }), glow = (color, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) });
  const box = (w, h, d, x, y, z, ry = 0) => new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), cyl = (r0, r1, h, x, y, z, n = 14) => new THREE.CylinderGeometry(r0, r1, h, n).translate(x, y, z);
  const picture = (w, h, draw, px = 64) => { const c = document.createElement('canvas'); c.width = Math.round(w * px); c.height = Math.round(h * px); const q = c.getContext('2d'); q.scale(px, px); draw(q, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const plane = (w, h, x, y, z, m) => add([new THREE.PlaneGeometry(w, h).translate(x, y, z)], m);
  const steel = mat(0x262b31, 0.45, 0.5), trim = mat(0x171c23, 0.55, 0.4), snow = new THREE.MeshStandardMaterial({ color: 0xb9c6d6, roughness: 1, side: THREE.DoubleSide }), chrome = mat(0xc4cbd0, 0.25, 0.85);
  const hills = (x, z) => 0.5 + 0.25 * Math.sin(x * 1.9 + z * 0.7) + 0.16 * Math.sin(x * 4.3 - z * 3.1) + 0.09 * Math.sin(z * 7.7 + x * 2.2);

  const dome = add([new THREE.SphereGeometry(95, 48, 32).translate(X, 0, 50)], sky.glass.material.clone()); dome.material.uniforms = sky.uniforms; dome.material.side = THREE.BackSide; dome.frustumCulled = false;
  // The snow is part of that painted view. This sheet repeats it up close, to hide what lies below ground.
  add([new THREE.PlaneGeometry(150, 62).rotateX(-Math.PI / 2).translate(X, -0.03, F + 31)], sky.glass.material);

  // ---- walls: brick below, dark standing-seam metal above, timber round the entrance ----
  const facing = (x0, x1, y0, y1, z, size = 1) => { const g = new THREE.PlaneGeometry(x1 - x0, y1 - y0).translate((x0 + x1) / 2, (y0 + y1) / 2, z), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, g.attributes.position.getX(i) / size, g.attributes.position.getY(i) / size); return g; };
  const T0 = X - 6.6, T1 = X + 4.4;
  add([facing(-62, T0, -0.3, BASE, F), facing(T1, 62, -0.3, BASE, F)], view.brick);
  add([facing(-62, 62, BASE, TOP, F)], mat(0x2f3d50, 0.55, 0.35)); add([box(0.1, TOP + 0.3, 80, 62, TOP / 2, F - 40)], mat(0x2f3d50, 0.55, 0.35));
  const seams = []; for (let x = -61.5; x < 62; x += 0.6) seams.push(box(0.05, TOP - BASE, 0.07, x, (TOP + BASE) / 2, F + 0.03)); add(seams, mat(0x3a4a60, 0.5, 0.4));
  add([box(124.4, 0.22, 0.22, 0, BASE, F + 0.08), box(124.4, 0.5, 0.5, 0, TOP, F), box(124.4, 0.3, 0.16, 0, 0.1, F + 0.05)], trim);
  const slats = [[], [], []]; for (let x = T0; x < T1; x += 0.19) { const open = x > a - 0.12 && x < b + 0.02, glass = x > X - 5.9 && x < X - 2.7; const cut = open ? H + 0.05 : 0; for (const [y0, y1] of glass ? [[0, 0.6], [3.3, BASE + 0.9]] : [[cut, BASE + 0.9]]) slats[Math.floor(rand() * 3)].push(box(0.165, y1 - y0, 0.12, x + 0.095, (y0 + y1) / 2, F + 0.06)); }
  slats.forEach((s, i) => add(s, mat([0x8a5530, 0x9c6338, 0x774827][i], 0.75))); add([facing(T0, a, 0, BASE + 0.9, F + 0.01), facing(b, T1, 0, BASE + 0.9, F + 0.01), facing(a, b, H, BASE + 0.9, F + 0.01)], mat(0x2a1a10, 1)); add([box(T1 - T0 + 0.3, 0.16, 0.34, (T0 + T1) / 2, BASE + 0.95, F + 0.12)], trim);

  // The Greenhouse, glowing at the far end.
  add([facing(62.1, 93, -0.3, 1.1, F)], view.brick); add([box(0.1, 13.4, 24, 93, 6.6, F - 12)], mat(0x8fa39a, 0.6)); plane(30.9, 12.1, 77.55, 7.1, F, new THREE.MeshBasicMaterial({ color: new THREE.Color(0.95, 0.95, 0.88), map: picture(30.9, 12.1, (q, w, h) => {
    const g = q.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#9fb9a0'); g.addColorStop(0.5, '#e8d9a0'); g.addColorStop(1, '#c79a58'); q.fillStyle = g; q.fillRect(0, 0, w, h); const r = rng(31);
    for (let i = 0; i < 90; i++) { q.fillStyle = ['#3f7a45', '#5b9a4c', '#2c5c3a', '#79ad58'][i % 4]; q.beginPath(); q.ellipse(r() * w, h - r() ** 1.6 * h * 0.7, 0.5 + r(), 0.35 + r() * 0.7, r() * 3, 0, 7); q.fill(); }
  }, 32) }));
  const frame = [box(31, 0.3, 0.3, 77.5, 13.2, F + 0.08), box(31, 0.2, 0.24, 77.5, 1.1, F + 0.08)]; for (let i = 0; i <= 14; i++) frame.push(box(0.12, 12.1, 0.16, 62.2 + i * 2.2, 7.1, F + 0.06)); for (const y of [4.2, 7.2, 10.2]) frame.push(box(31, 0.09, 0.14, 77.5, y, F + 0.06)); add(frame, mat(0xdfe6e4, 0.5));

  // A painted mountain range, like the ones inside.
  const ridge = (q, w, h, color, pts) => { q.fillStyle = color; q.beginPath(); q.moveTo(0, h); for (const [x, y] of pts) q.lineTo(x * w, h * (1 - y)); q.lineTo(w, h); q.fill(); };
  add([new THREE.PlaneGeometry(27, 11).translate(-2, BASE + 5.6, F + 0.075)], new THREE.MeshStandardMaterial({ roughness: 0.8, transparent: true, map: picture(27, 11, (q, w, h) => {
    q.fillStyle = '#f2a03d'; q.beginPath(); q.arc(w * 0.63, h * 0.42, 2.6, 0, 7); q.fill();
    ridge(q, w, h, '#d9594f', [[0, 0.3], [0.14, 0.62], [0.24, 0.5], [0.4, 0.93], [0.52, 0.66], [0.62, 0.78], [0.8, 0.46], [1, 0.6]]); q.fillStyle = '#f5efe2'; q.beginPath(); q.moveTo(w * 0.4, h * 0.07); q.lineTo(w * 0.345, h * 0.21); q.lineTo(w * 0.38, h * 0.19); q.lineTo(w * 0.4, h * 0.25); q.lineTo(w * 0.43, h * 0.19); q.lineTo(w * 0.462, h * 0.21); q.fill();
    ridge(q, w, h, '#6a3f9e', [[0, 0.2], [0.1, 0.4], [0.22, 0.28], [0.36, 0.55], [0.5, 0.34], [0.68, 0.6], [0.84, 0.3], [1, 0.42]]); ridge(q, w, h, '#1f8f96', [[0, 0.3], [0.12, 0.16], [0.3, 0.34], [0.46, 0.18], [0.6, 0.32], [0.78, 0.17], [0.92, 0.33], [1, 0.22]]); ridge(q, w, h, '#17294d', [[0, 0.12], [0.2, 0.2], [0.36, 0.1], [0.56, 0.2], [0.74, 0.08], [0.9, 0.17], [1, 0.1]]);
  }, 48) }));

  // ---- lit windows: you can see climbing walls inside ----
  const inside = (seed) => picture(6, 6.4, (q, w, h) => {
    const r = rng(seed), g = q.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#8a5a2c'); g.addColorStop(0.3, '#f2bd72'); g.addColorStop(1, '#d9924a'); q.fillStyle = g; q.fillRect(0, 0, w, h);
    q.strokeStyle = 'rgba(70,40,20,.5)'; q.lineWidth = 0.12; for (let i = 0; i < 4; i++) { q.beginPath(); q.moveTo(0, 0.5 + i * 0.35); q.lineTo(w, 0.2 + i * 0.42); q.stroke(); } q.fillStyle = '#fff6dc'; for (let i = 0; i < 5; i++) q.fillRect(0.3 + i * 1.2, 1.05 + (i % 2) * 0.35, 0.8, 0.07);
    for (const [x, ww, hh, c] of [[-0.4, 2.7, 3.6, '#caa070'], [2.1, 2.1, 4.3, '#b98a58'], [4.1, 2.6, 3.3, '#d8b384']]) { q.fillStyle = c; q.beginPath(); q.moveTo(x, h); q.lineTo(x + 0.2, h - hh); q.lineTo(x + ww - 0.3, h - hh - 0.4 * r()); q.lineTo(x + ww, h); q.fill(); q.fillStyle = 'rgba(60,30,10,.18)'; q.beginPath(); q.moveTo(x + ww * 0.55, h); q.lineTo(x + ww * 0.7, h - hh); q.lineTo(x + ww - 0.3, h - hh); q.lineTo(x + ww, h); q.fill(); for (let i = 0; i < 26; i++) { q.fillStyle = '#' + HOLDS[Math.floor(r() * 7)].toString(16).padStart(6, '0'); q.beginPath(); q.ellipse(x + 0.3 + r() * (ww - 0.7), h - r() * (hh - 0.4), 0.05 + r() * 0.08, 0.04 + r() * 0.05, r() * 3, 0, 7); q.fill(); } }
  }), pane = (map, k) => new THREE.MeshBasicMaterial({ map, color: new THREE.Color(k, k * 0.96, k * 0.88) });
  const bars = [], sills = []; for (const [i, x] of [-23.4, -16, 16, 23.4].entries()) { plane(6, 6.4, x, 9.8, F + 0.09, pane(inside(i + 3), 1.12)); for (let k = 0; k <= 4; k++) bars.push(box(k % 4 ? 0.07 : 0.16, 6.4, 0.14, x - 3 + k * 1.5, 9.8, F + 0.13)); for (const y of [6.6, 8.2, 9.8, 11.4, 13]) bars.push(box(6.1, y === 6.6 || y === 13 ? 0.16 : 0.07, 0.14, x, y, F + 0.13)); sills.push(box(6.3, 0.09, 0.3, x, 6.72, F + 0.22)); }
  plane(3.2, 2.7, X - 4.3, 1.95, F + 0.05, pane(inside(11), 1.2)); for (const x of [-5.9, -4.83, -3.77, -2.7]) bars.push(box(0.08, 2.75, 0.16, X + x, 1.95, F + 0.09)); for (const y of [0.6, 3.3]) bars.push(box(3.28, 0.09, 0.18, X - 4.3, y, F + 0.09)); add(bars, trim); add(sills, snow);

  // ---- the entrance: a deep timber portal with lights under it ----
  add([box(0.2, 3.7, 2.3, X - 2.35, 1.85, F + 1.15), box(0.2, 3.7, 2.3, X + 2.35, 1.85, F + 1.15)], mat(0x8a5530, 0.7)); add([box(5.3, 0.42, 2.7, X, 3.72, F + 1.3)], trim); add([box(4.5, 0.03, 2.2, X, 3.5, F + 1.15)], mat(0x9c6338, 0.7));
  add([-1.5, 0, 1.5].flatMap((x) => [0.8, 1.8].map((z) => cyl(0.09, 0.09, 0.02, X + x, 3.475, F + z))), glow(0xffe2ae, 2.6)); add([box(5.1, 0.035, 0.035, X, 3.5, F + 2.62)], glow(0xffc878, 1.7));
  const words = (text, size) => picture(size * text.length * 0.62, size * 1.15, (q, w, h) => { q.fillStyle = '#fff'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = `800 ${size}px ${FONT}`; q.fillText(text, w / 2, h * 0.54, w * 0.98); }, size > 1 ? 80 : 360);
  const sign = (text, size, w, x, y, z, deep) => { const map = words(text, size), h = size * 1.15; if (deep) for (let i = 0; i < 6; i++) plane(w, h, x, y, z - 0.02 - i * 0.045, new THREE.MeshStandardMaterial({ map, color: 0x99522a, alphaTest: 0.5, roughness: 0.6 })); plane(w, h, x, y, z + 0.01, new THREE.MeshBasicMaterial({ map, transparent: true, color: new THREE.Color(1.35, 1.28, 1.1), depthWrite: false })); };
  sign('TOPROCK CLIMBING', 1.75, 17, X - 8.5, 15.15, F + 0.5, true); sign('BOULDERING', 0.26, 1.61, X, 3.73, F + 2.665, false);
  // Paper notice on the door side: this is why nobody comes.
  plane(0.6, 0.84, X + 1.86, 1.62, F + 0.135, new THREE.MeshStandardMaterial({ roughness: 0.9, map: picture(0.6, 0.84, (q, w, h) => { q.fillStyle = '#f7f3e6'; q.fillRect(0, 0, w, h); q.fillStyle = '#c9283c'; q.fillRect(0, 0, w, 0.16); q.fillStyle = '#17191c'; q.textAlign = 'center'; q.font = `800 0.085px ${FONT}`; q.fillText('CLOSED FOR', w / 2, 0.33); q.fillText('WINTER BREAK', w / 2, 0.44); q.font = `600 0.06px ${FONT}`; q.fillText('Back in January.', w / 2, 0.6); q.fillText('Happy holidays!', w / 2, 0.7); }, 700) }));

  // ---- a line of giant holds climbing the wall ----
  const blobs = HOLDS.map(() => []), caps = [], bolts = [];
  [[X + 6, 5.8, 0.75], [X + 8.4, 7.2, 0.6], [X + 6.6, 9, 0.9], [X + 9.4, 10.4, 0.65], [X + 7.6, 12.2, 0.8], [X + 10.6, 13.6, 0.7], [X + 9, 15.4, 1], [X + 14, 6.4, 0.6], [X + 16.4, 8, 0.85], [X + 14.8, 10, 0.7], [X + 18, 11.4, 0.6], [X + 17, 13.4, 0.9], [X + 20.4, 15, 0.75], [X + 22.5, 6.2, 0.8], [X + 25, 8.4, 0.65], [X + 23.6, 10.8, 0.9], [X + 27, 12.6, 0.7], [X + 28, 15.2, 0.9]].forEach(([x, y, r], i) => {
    const g = new THREE.SphereGeometry(1, 26, 18), p = g.attributes.position, s = i * 2.3, ring = i % 4 === 1; for (let k = 0; k < p.count; k++) { const u = p.getX(k), v = p.getY(k), w = p.getZ(k), bump = 1 + 0.16 * Math.sin(u * 3 + s) * Math.cos(v * 2.6 + s * 1.7) + 0.07 * Math.sin(u * 7 + v * 6 + s), dip = ring ? 0.5 * Math.exp(-(u * u + v * v) * 9) : 0; p.setXYZ(k, u * r * bump * 1.15, v * r * bump * (0.72 + 0.2 * Math.sin(s)), w * r * (0.62 - dip)); }
    g.computeVertexNormals(); blobs[i < 7 ? 0 : i < 13 ? 1 : 2].push(g.translate(x, y, F + 0.1)); bolts.push(new THREE.CylinderGeometry(0.09 * r, 0.09 * r, 0.06, 12).rotateX(Math.PI / 2).translate(x, y, F + 0.1 + r * (ring ? 0.12 : 0.6)));
    caps.push(new THREE.SphereGeometry(1, 16, 8, 0, 6.3, 0, 1.5).scale(r * 0.82, r * 0.24, r * 0.4).translate(x, y + r * 0.5, F + 0.2));
  });
  blobs.forEach((l, i) => l.length && add(l, mat([0xf0402f, 0xffb21a, 0x2492ff][i], 0.6))); add(bolts, chrome); add(caps, snow);

  // ---- roof: a thick lip of snow, icicles, and plant ----
  const lip = (x0, x1, y, z, d, h) => { const n = Math.ceil((x1 - x0) / 0.35), g = new THREE.PlaneGeometry(x1 - x0, 1, n, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + (x0 + x1) / 2, t = (p.getY(i) + 0.5) * Math.PI, k = h * (0.6 + 0.8 * hills(x * 0.7, y)); p.setXYZ(i, x, y + Math.sin(t) * k - (Math.cos(t) > 0.8 ? 0.1 * hills(x * 2, 3) : 0), z + Math.cos(t) * d); } g.computeVertexNormals(); return g; };
  add([lip(-62.3, 62.3, TOP + 0.22, F + 0.02, 0.5, 0.4), lip(62, 93.2, 13.35, F + 0.02, 0.4, 0.4), lip(X - 2.75, X + 2.75, 3.9, F + 1.3, 1.45, 0.24), lip(T0 - 0.2, T1 + 0.2, BASE + 1.02, F + 0.12, 0.26, 0.13)], snow);
  const ice = []; for (let i = 0; i < 130; i++) { const l = 0.1 + rand() ** 3 * 0.75, near = i < 26; ice.push(new THREE.ConeGeometry(0.018 + l * 0.035, near ? l * 0.55 : l, 7).rotateX(Math.PI).translate(near ? X - 2.6 + rand() * 5.2 : -8 + rand() * 68, (near ? 3.5 : TOP - 0.25) - (near ? l * 0.27 : l / 2), F + (near ? 2.63 : 0.27))); } add(ice, new THREE.MeshStandardMaterial({ color: 0xcfe6f7, roughness: 0.1, transparent: true, opacity: 0.75 }));
  add([box(4, 1.7, 2.4, 4, TOP + 0.85, F - 4), box(3, 1.4, 2.4, 40, TOP + 0.7, F - 5), cyl(0.35, 0.35, 1.8, 46, TOP + 0.9, F - 4)], mat(0x8a949e, 0.5, 0.4)); add([box(4.2, 0.28, 2.6, 4, TOP + 1.82, F - 4), box(3.2, 0.26, 2.6, 40, TOP + 1.5, F - 5)], snow);

  // ---- light: wall lamps, and warm pools on the brick and the snow ----
  const pool = (w, h, draw) => new THREE.MeshBasicMaterial({ map: picture(w, h, draw, 64), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const fan = pool(3, 4, (q, w, h) => { const g = q.createRadialGradient(w / 2, 0.1, 0.05, w / 2, 0.4, 3.4); g.addColorStop(0, 'rgba(255,196,120,.85)'); g.addColorStop(0.35, 'rgba(255,170,90,.32)'); g.addColorStop(1, 'rgba(255,150,70,0)'); q.fillStyle = g; q.beginPath(); q.moveTo(w / 2 - 0.12, 0); q.lineTo(w / 2 + 0.12, 0); q.lineTo(w, h); q.lineTo(0, h); q.fill(); });
  const spill = pool(4, 4, (q, w) => { const g = q.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, 'rgba(255,180,96,.42)'); g.addColorStop(0.5, 'rgba(255,160,80,.16)'); g.addColorStop(1, 'rgba(255,150,70,0)'); q.fillStyle = g; q.fillRect(0, 0, w, w); });
  const lampX = [X - 28, X - 21, X - 14, X - 8.2, X + 6, X + 13, X + 20, X + 27]; add(lampX.map((x) => new THREE.PlaneGeometry(3, 4).translate(x, 2, F + 0.03)), fan); add(lampX.map((x) => box(0.22, 0.34, 0.2, x, 4.02, F + 0.12)), trim); add(lampX.map((x) => box(0.16, 0.03, 0.14, x, 3.84, F + 0.12)), glow(0xffd9a0, 2.6));
  const flat = (w, d, x, z, y = 0.03) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, y, z);
  add([flat(7, 9, X, F + 3.4, 0.045), flat(6, 6, X - 4.6, F + 2.4), ...lampX.map((x) => flat(5, 4, x, F + 1.6)), ...[4, 14, 24].map((z) => flat(6, 6, X + 2.1, F + z, 0.05))], spill);

  // ---- the ground: a trodden path between drifts ----
  const drift = (pts, w, h) => { const n = pts.length - 1, along = 1 + n * 14, across = 10, pos = [], idx = []; for (let i = 0; i < along; i++) { const t = Math.min(n - 1e-6, (i / (along - 1)) * n), k = Math.floor(t), f = t - k, [x0, z0] = pts[k], [x1, z1] = pts[k + 1], L = Math.hypot(x1 - x0, z1 - z0), nx = (z1 - z0) / L, nz = -(x1 - x0) / L, cx = x0 + (x1 - x0) * f, cz = z0 + (z1 - z0) * f, end = Math.min(1, i / 5, (along - 1 - i) / 5); for (let j = 0; j <= across; j++) { const u = (j / across) * 2 - 1, wide = w * (0.8 + 0.4 * hills(cx * 0.8, cz * 0.8)); const x = cx + nx * u * wide, z = cz + nz * u * wide; pos.push(x, -0.05 + (1 - u * u) ** 1.4 * h * end * (0.45 + 1.1 * hills(x, z)), z); if (i && j) { const q = i * (across + 1) + j; idx.push(q - across - 2, q - 1, q - across - 1, q - 1, q, q - across - 1); } } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  const line = (x0, z0, x1, z1, step = 2.2) => { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / step); return Array.from({ length: n + 1 }, (_, i) => [x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n]); };
  add([drift(line(X - 2.7, F + 3.2, X - 2.5, F + 32), 0.95, 0.42), drift(line(X + 2.7, F + 3.2, X + 2.5, F + 32), 0.95, 0.42), drift(line(-60, F + 0.9, X - 3.2, F + 0.9), 1.1, 0.5), drift(line(X + 3.2, F + 0.9, 60, F + 0.9), 1.1, 0.5), drift(line(X - 24, F + 13.5, X - 6, F + 14), 1.3, 0.4), drift(line(X + 7, F + 19, X + 24, F + 17), 1.6, 0.6)], snow);
  add([box(3.6, 0.04, 34, X, -0.012, F + 17)], mat(0x8f9cab, 1)); const steps = []; for (let i = 0; i < 40; i++) steps.push(new THREE.CircleGeometry(1, 14).scale(0.055, 0.14, 1).rotateX(-Math.PI / 2).translate(X + (i % 2 ? 0.13 : -0.13) + Math.sin(i * 0.4) * 0.12, 0.013, F + 1.2 + i * 0.72)); add(steps, mat(0x6d7988, 1));

  // ---- pines with snow lying on ragged branches ----
  const shades = [], paths = [[X - 15, 63], [X - 11, 60.5], [X - 7, 57.5], [X - 3, 54], [X, 50], [X, 43], [X - 5, 58], [X - 9, 63], [X - 13, 68]], bark = [], needles = [];
  const pine = (x, z, h) => {
    const pos = [], col = [], green = new THREE.Color(rand() < 0.5 ? 0x1f4534 : 0x28523a), dark = green.clone().multiplyScalar(0.5), white = new THREE.Color(0xc2cedb), n = 26, layers = Math.round(6 + h * 0.55), turn = rand() * 6;
    for (let l = 0; l < layers; l++) {
      const t = l / layers, y = h * (0.13 + 0.8 * t), r = h * 0.25 * (1 - t) ** 0.85 + 0.12, hang = r * 0.5 + 0.08, rise = (h * 0.95) / layers + r * 0.35;
      const outer = Array.from({ length: n }, (_, j) => { const an = turn + l * 1.3 + (j / n) * Math.PI * 2, R = r * (j % 2 ? 1.06 + rand() * 0.2 : 0.66 + rand() * 0.14); return [Math.cos(an) * R, y - hang * (j % 2 ? 1 : 0.55) - rand() * 0.06 * r, Math.sin(an) * R]; }), mid = outer.map((p) => [p[0] * 0.55, y + rise * 0.22, p[2] * 0.55]), tip = [0, y + rise, 0];
      const tri = (A, B, C, ca, cb, cc) => { pos.push(...A, ...B, ...C); for (const c of [ca, cb, cc]) col.push(c.r, c.g, c.b); };
      for (let j = 0; j < n; j++) { const k = (j + 1) % n, load = Math.sin(j * 1.7 + l * 2.1 + turn) + rand() * 0.9 > 0.05, c = load ? white : green, e = j % 2 && load && rand() < 0.55 ? white : dark, f = k % 2 && load && rand() < 0.55 ? white : dark; tri(tip, mid[k], mid[j], green, c, c); tri(mid[j], mid[k], outer[j], c, c, e); tri(mid[k], outer[k], outer[j], c, f, e); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); needles.push(g.translate(x, 0, z)); bark.push(cyl(0.05 * h * 0.35, 0.085 * h * 0.35, h * 0.3, x, h * 0.13, z, 9)); shades.push(flat(h * 0.75, h * 0.75, x, z, 0.02));
  };
  for (let i = 0; i < 70; i++) { const x = X + (i % 2 ? 1 : -1) * (8 + rand() * 50), z = F + 7 + rand() * 48, h = 4 + rand() * 6.5; if (paths.some(([px, pz]) => Math.hypot(px - x, pz - z) < 5.5) || (x < X - 5 && x > X - 26 && z < F + 14) || (x > X + 6 && x < X + 18 && z < F + 14) || x > 66 && z < F + 4 || (x > X - 32 && x < X + 6 && z < 64)) continue; pine(x, z, h); }
  add(needles, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide })); add(bark, mat(0x4a3524, 1));

  // ---- things people left: parked cars, a practice boulder, a bench and a bike rack ----
  const car = (x, z, ry, color) => {
    const put = (geos, m) => add(geos.map((g) => g.rotateY(ry).translate(x, 0, z)), m), shell = (pts, w, r) => { const s = new THREE.Shape(); pts.forEach(([u, v], i) => (i ? s.lineTo(u, v) : s.moveTo(u, v))); return new THREE.ExtrudeGeometry(s, { depth: w - r * 2, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: 4, curveSegments: 6 }).translate(0, 0, -w / 2 + r); };
    put([shell([[-2.05, 0.42], [-2.1, 0.86], [-1.75, 0.98], [1.0, 0.98], [1.95, 0.84], [2.12, 0.6], [2.08, 0.4]], 1.78, 0.09)], mat(color, 0.35, 0.3)); put([shell([[-1.75, 0.98], [-1.35, 1.46], [0.2, 1.5], [0.98, 0.98]], 1.56, 0.07)], mat(0x141a22, 0.12, 0.3));
    put([-1.3, 1.32].flatMap((u) => [-0.86, 0.86].map((v) => new THREE.CylinderGeometry(0.34, 0.34, 0.22, 22).rotateX(Math.PI / 2).translate(u, 0.34, v))), mat(0x14161a, 0.9)); put([-1.3, 1.32].flatMap((u) => [-0.98, 0.98].map((v) => new THREE.CylinderGeometry(0.19, 0.19, 0.02, 16).rotateX(Math.PI / 2).translate(u, 0.34, v))), chrome);
    const cap = (u, y, l, w, h) => { const g = new THREE.SphereGeometry(1, 22, 10, 0, 6.3, 0, 1.57), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const q = (v) => Math.sign(v) * Math.abs(v) ** 0.55; p.setXYZ(i, q(p.getX(i)) * l, p.getY(i) ** 0.6 * h * (0.75 + 0.5 * hills(p.getX(i) * 3 + x, p.getZ(i) * 3)) || 0, q(p.getZ(i)) * w); } g.computeVertexNormals(); return g.translate(u, y, 0); };
    put([cap(-0.55, 1.5, 0.95, 0.74, 0.24), cap(1.5, 0.92, 0.55, 0.78, 0.15), cap(-1.92, 0.92, 0.24, 0.76, 0.12)], snow); put([[2.13, -0.6], [2.13, 0.6]].map(([u, v]) => new THREE.SphereGeometry(0.1, 12, 8).scale(0.4, 0.8, 1.5).translate(u, 0.7, v)), mat(0xe9eef2, 0.1)); shades.push(new THREE.PlaneGeometry(6, 3.4).rotateX(-Math.PI / 2).rotateY(ry).translate(x, 0.022, z));
  };
  car(X - 11, F + 7.2, Math.PI / 2 + 0.04, 0xb8322f); car(X - 14.4, F + 7.5, Math.PI / 2 - 0.05, 0x2f6fb0); car(X - 20.5, F + 7.1, -Math.PI / 2 + 0.03, 0xd9b23a);
  { const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position, bx = X + 11.5, bz = F + 8.5; const at = (v) => { const k = 1 + 0.17 * Math.sin(v.x * 3.1 + 1) * Math.cos(v.y * 2.7) + 0.09 * Math.sin(v.z * 6 + v.y * 4); return V(v.x * 2.7 * k, v.y * 2.3 * k + 1.5, v.z * 2.1 * k); }; const rock = [], top = []; for (let i = 0; i < p.count; i += 3) { const t = [0, 1, 2].map((k) => at(V(p.getX(i + k), p.getY(i + k), p.getZ(i + k)))), up = t[1].clone().sub(t[0]).cross(t[2].clone().sub(t[0])).normalize().y; (up > 0.62 ? top : rock).push(...t.flatMap((v) => [v.x, v.y + (up > 0.62 ? 0.07 : 0), v.z])); }
    for (const [l, m] of [[rock, mat(0x7d756c, 0.95)], [top, snow]]) { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(l, 3)); q.computeVertexNormals(); add([q.translate(bx, 0, bz)], m); }
    const nubs = HOLDS.map(() => []); for (let i = 0; i < 30; i++) { const an = 1.1 + rand() * 4.6, v = V(Math.cos(an), -0.35 + rand() * 1, -Math.sin(an)); v.normalize(); const w = at(v); nubs[i % 7].push(new THREE.SphereGeometry(1, 10, 8).scale(0.13 + rand() * 0.09, 0.09 + rand() * 0.05, 0.11).rotateY(rand() * 3).translate(bx + w.x, w.y, bz + w.z)); } nubs.forEach((l, i) => add(l, mat(HOLDS[i], 0.6))); shades.push(flat(9, 7.5, bx, bz, 0.02)); }
  add([0, 1, 2, 3].map((i) => new THREE.TorusGeometry(0.42, 0.028, 8, 20, Math.PI).rotateY(Math.PI / 2).translate(X + 5.4 + i * 0.55, 0.42, F + 2.9)), chrome); add([box(2.2, 0.07, 0.5, X - 7.4, 0.46, F + 3), box(0.08, 0.45, 0.45, X - 8.3, 0.22, F + 3), box(0.08, 0.45, 0.45, X - 6.5, 0.22, F + 3)], mat(0x8a5530, 0.7)); add([lip(X - 8.5, X - 6.3, 0.5, F + 3, 0.26, 0.12)], snow);
  add(shades, new THREE.MeshBasicMaterial({ color: 0x1b2a44, map: view.puffDot(), transparent: true, opacity: 0.5, depthWrite: false }));

  // ---- lamp posts, with strings of bulbs hung over the path ----
  const bulbs = [], wire = []; for (const z of [4.6, 14, 24]) for (const s of [-1, 1]) { const x = X + s * 3; add([cyl(0.045, 0.07, 3.7, x, 1.85, F + z), cyl(0.13, 0.16, 0.25, x, 0.12, F + z), cyl(0.2, 0.06, 0.1, x, 3.98, F + z)], steel); add([new THREE.SphereGeometry(0.14, 16, 12).scale(1, 1.15, 1).translate(x, 3.82, F + z)], glow(0xffd08a, 2.2)); add([new THREE.SphereGeometry(0.22, 12, 6, 0, 6.3, 0, 1.5).scale(1, 0.45, 1).translate(x, 4.02, F + z)], snow); }
  const hang = (p, q, dip) => { const c = new THREE.QuadraticBezierCurve3(p, p.clone().add(q).multiplyScalar(0.5).add(V(0, -dip, 0)), q); wire.push(new THREE.TubeGeometry(c, 16, 0.009, 5)); const n = Math.round(p.distanceTo(q) / 0.75); for (let i = 1; i < n; i++) bulbs.push(new THREE.SphereGeometry(0.045, 8, 6).translate(...c.getPoint(i / n).add(V(0, -0.05, 0)).toArray())); };
  const posts = [4.6, 14, 24]; for (let i = 0; i < 3; i++) hang(V(X - 3, 3.75, F + posts[i]), V(X + 3, 3.75, F + posts[i]), 0.9); for (const s of [-1, 1]) for (let i = 0; i < 2; i++) hang(V(X + s * 3, 3.75, F + posts[i]), V(X + s * 3, 3.75, F + posts[i + 1]), 1.3); add(wire, trim); add(bulbs, glow(0xffcf80, 2.4));

  // Falling snow
  const n = 2600, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) pos.set([X - 24 + rand() * 48, rand() * 16, F + 2.8 + rand() * 42], i * 3);
  const fall = new THREE.BufferGeometry(); fall.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const dots = new THREE.Points(fall, new THREE.PointsMaterial({ color: 0xffffff, size: 0.07, map: view.puffDot(), transparent: true, depthWrite: false, opacity: 0.85 })); dots.frustumCulled = false; out.add(dots);
  return { group: out, fall, flakes: n };
}
