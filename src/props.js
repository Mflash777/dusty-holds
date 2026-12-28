// Everything that makes it feel like a real gym: murals, benches, shelves, plants, signs and clutter.
// Solid things have a footprint in SOLID, so you walk round them.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { rng, TOWER, COLUMNS, DROPS, ROOM, KEY, groundY, wallPoint } from './gym.js';

const FONT = 'Bahnschrift, "Arial Narrow", Arial';
export function decorate(view) {
  const rand = rng(77), bins = new Map(), mats = {};
  const mat = (color, rough = 0.8, metal = 0, glow = 0) => (mats[[color, rough, metal, glow]] ??= new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, emissive: glow ? color : 0, emissiveIntensity: glow }));
  const put = (g, m, x = 0, y = 0, z = 0, ry = 0) => { const q = (g.index ? g.toNonIndexed() : g).rotateY(ry).translate(x, y, z); if (!bins.has(m)) bins.set(m, []); bins.get(m).push(q); };
  // Build something around its own origin, then set it down at x, y, z facing ry.
  const at = (x, y, z, ry, build) => { const c = Math.cos(ry), s = Math.sin(ry); build((g, m, a = 0, b = 0, d = 0, r = 0) => put(g, m, x + a * c + d * s, y + b, z - a * s + d * c, ry + r)); };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), soft = (w, h, d, r = 0.05) => new RoundedBoxGeometry(w, h, d, 2, r), tube = (r, h, n = 16, r2 = r) => new THREE.CylinderGeometry(r, r2, h, n), ball = (r) => new THREE.SphereGeometry(r, 18, 12);
  const wood = mat(0xb98a5a, 0.6), pale = mat(0xd8b88a, 0.65), steel = mat(0x2c3136, 0.4, 0.7), chrome = mat(0xb9c0c4, 0.25, 0.9), black = mat(0x1c1e22, 0.7), white = mat(0xf1f0ea, 0.8), leaf = mat(0x3f8a4b, 0.8), pot = mat(0xc56a43, 0.9);
  const hues = [0xf0283c, 0x1f7fff, 0x16b364, 0xffc21a, 0x8f45ff, 0xff5fae, 0x00b3bf, 0xff7414];

  const picture = (w, h, x, y, z, ry, draw, glow = 0.05, clear = false) => {
    const c = document.createElement('canvas'), k = Math.min(256, 2048 / w); c.width = w * k; c.height = h * k; const q = c.getContext('2d'); q.scale(k, k); draw(q, w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, transparent: clear, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: glow }));
    m.position.set(x, y, z); m.rotation.y = ry; m.receiveShadow = true; view.scene.add(m);
  };
  // Painted mountains in bold flat colours, straight onto the brick.
  const mural = (w, h, x, y, z, ry, colors, seed, words) => picture(w, h, x, y, z, ry, (q) => {
    const r = rng(seed); q.globalAlpha = 0.94;
    colors.forEach((col, i) => {
      const base = h * (0.1 + (i / colors.length) * 0.72); q.fillStyle = col; q.beginPath(); q.moveTo(0, h);
      for (let u = 0; u <= w + 3; u += 1.6 + r() * 2.2) q.lineTo(u, base + r() * h * 0.36);
      q.lineTo(w, h); q.fill();
    });
    if (words) { q.fillStyle = '#fff'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = `800 ${h * 0.34}px ${FONT}`; q.fillText(words, w / 2, h * 0.68, w * 0.86); }
  }, 0.04, true);
  const poster = (x, y, z, ry, color, big, small) => picture(1.1, 1.5, x, y, z, ry, (q, w, h) => {
    q.fillStyle = color; q.fillRect(0, 0, w, h); q.fillStyle = 'rgba(255,255,255,.22)'; const r = rng(big.length * 31 + small.length);
    for (let i = 0; i < 5; i++) { q.beginPath(); q.ellipse(r() * w, r() * h * 0.55, 0.1 + r() * 0.14, 0.08 + r() * 0.1, r() * 3, 0, 7); q.fill(); }
    q.fillStyle = '#fff'; q.textAlign = 'center'; const words = big.split('|'); words.forEach((t, i) => { q.font = `800 0.2px ${FONT}`; q.fillText(t, w / 2, h * 0.66 + (i - words.length + 1) * 0.21, w * 0.88); }); q.font = `600 0.085px ${FONT}`; q.fillText(small, w / 2, h * 0.84, w * 0.88);
  }, 0.08);

  const bench = (x, z, ry, y = 0) => at(x, y, z, ry, (p) => { for (let i = 0; i < 3; i++) p(soft(2.6, 0.06, 0.15, 0.02), wood, 0, 0.47, (i - 1) * 0.18); for (const s of [-1, 1]) p(box(0.06, 0.45, 0.46), steel, s * 1.05, 0.22, 0); });
  const plant = (x, z, size = 1, y = 0) => at(x, y, z, 0, (p) => {
    p(tube(0.3 * size, 0.5 * size, 18, 0.22 * size), pot, 0, 0.25 * size, 0);
    for (let i = 0; i < 16; i++) { const a = i * 2.4, tilt = 0.25 + (i % 5) * 0.2, len = (0.9 + rand() * 0.6) * size; p(new THREE.SphereGeometry(0.5, 8, 6).scale(0.16 * size, len, 0.035 * size).translate(0, len / 2, 0).rotateX(tilt).rotateY(a), leaf, 0, 0.45 * size, 0); }
  });
  // Cubbies with shoes, bags and bottles poking out.
  const cubbies = (x, z, ry, cols = 5, y = 0) => at(x, y, z, ry, (p) => {
    const w = cols * 0.42, rows = 4; for (let i = 0; i <= cols; i++) p(box(0.03, rows * 0.42, 0.38), pale, i * 0.42 - w / 2, rows * 0.21, 0); for (let j = 0; j <= rows; j++) p(box(w, 0.03, 0.38), pale, 0, j * 0.42, 0); p(box(w, rows * 0.42, 0.02), wood, 0, rows * 0.21, -0.19);
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const k = rand(), u = (i + 0.5) * 0.42 - w / 2, v = j * 0.42 + 0.02, m = mat(hues[Math.floor(rand() * 8)], 0.7); if (k < 0.45) for (const s of [-1, 1]) p(new THREE.CapsuleGeometry(0.045, 0.16, 4, 8).rotateX(Math.PI / 2), m, u + s * 0.07, v + 0.05, 0.04); else if (k < 0.7) p(soft(0.28, 0.26, 0.24, 0.08), m, u, v + 0.14, 0); else if (k < 0.8) p(tube(0.04, 0.24), m, u, v + 0.13, 0.05); }
  });
  const chalkBucket = (x, z, y = 0) => at(x, y, z, 0, (p) => { p(tube(0.2, 0.3, 20, 0.16), mat(hues[Math.floor(rand() * 8)], 0.75), 0, 0.15, 0); p(tube(0.18, 0.02, 20), white, 0, 0.27, 0); for (let i = 0; i < 5; i++) p(box(0.07, 0.05, 0.05), white, (rand() - 0.5) * 0.2, 0.3, (rand() - 0.5) * 0.2, rand() * 3); });
  const crate = (x, z, ry, y = 0) => at(x, y, z, ry, (p) => { for (const s of [-1, 1]) { p(box(0.8, 0.36, 0.03), wood, 0, 0.2, s * 0.27); p(box(0.03, 0.36, 0.54), wood, s * 0.4, 0.2, 0); } p(box(0.8, 0.03, 0.54), wood, 0, 0.03, 0); for (let i = 0; i < 16; i++) p(ball(0.08 + rand() * 0.06).scale(1.2, 0.75, 1), mat(hues[i % 8], 0.75), (rand() - 0.5) * 0.6, 0.3 + rand() * 0.14, (rand() - 0.5) * 0.36, rand() * 3); });
  const pads = (x, z, ry, n = 4, y = 0) => at(x, y, z, ry, (p) => { for (let i = 0; i < n; i++) p(soft(1.5, 0.17, 1.05, 0.05), mat([0x24406b, 0xb8322f, 0x2a2d33, 0x2f7d5b][i % 4], 0.6), (rand() - 0.5) * 0.12, 0.09 + i * 0.18, 0, (rand() - 0.5) * 0.12); });
  // A folding stepladder: legs apart on the floor and together at the top, flat steps up the front.
  const ladder = (x, z, ry, y = 0, h = 3) => at(x, y, z, ry, (p) => {
    const yellow = mat(0xffc21a, 0.5), foot = h * 0.2, top = 0.09, lean = Math.atan((foot - top) / h), deep = (v) => foot - ((foot - top) * v) / h;
    for (const f of [-1, 1]) for (const s of [-1, 1]) {
      p(box(0.07, h / Math.cos(lean), 0.05).rotateX(-f * lean), yellow, s * 0.3, h / 2, (f * (foot + top)) / 2);
      p(box(0.1, 0.05, 0.09), black, s * 0.3, 0.025, f * foot);
    }
    for (let v = 0.3; v < h - 0.2; v += 0.3) p(box(0.55, 0.04, 0.17), chrome, 0, v, deep(v)); // the steps
    for (const v of [h * 0.28, h * 0.66]) p(box(0.55, 0.05, 0.03), yellow, 0, v, -deep(v)); // braces at the back
    for (const s of [-1, 1]) p(box(0.02, 0.03, deep(h * 0.5) * 2), steel, s * 0.3, h * 0.5, 0); // the spreader that stops it folding
    p(soft(0.7, 0.08, 0.34, 0.02), yellow, 0, h + 0.03, 0);
  });
  const sofa = (x, z, ry, color, y = 0) => at(x, y, z, ry, (p) => { const m = mat(color, 0.95); p(soft(2, 0.32, 0.85, 0.1), m, 0, 0.28, 0); p(soft(2, 0.55, 0.24, 0.1), m, 0, 0.6, -0.34); for (const s of [-1, 1]) { p(soft(0.24, 0.5, 0.85, 0.1), m, s * 0.95, 0.42, 0); p(soft(0.8, 0.16, 0.62, 0.07), m, s * 0.42, 0.48, 0.05); } });
  const table = (x, z, y = 0) => at(x, y, z, 0, (p) => { p(tube(0.55, 0.04, 28), pale, 0, 0.44, 0); p(tube(0.04, 0.42), steel, 0, 0.22, 0); p(tube(0.28, 0.03, 20), steel, 0, 0.015, 0); p(tube(0.045, 0.1), white, 0.15, 0.51, 0.1); p(tube(0.045, 0.1), mat(0x1f7fff), -0.2, 0.51, -0.05); p(box(0.3, 0.02, 0.22), mat(0xf0283c), 0.05, 0.47, -0.25, 0.4); });
  const beanbag = (x, z, color, y = 0) => put(ball(0.5).scale(1, 0.62, 1), mat(color, 0.95), x, y + 0.28, z, 0);
  const rock = (x, z, r, color, y = 0) => { const g = new THREE.DodecahedronGeometry(r, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.16 * Math.sin(p.getX(i) * 7 / r + x) * Math.cos(p.getY(i) * 6 / r + z); p.setXYZ(i, p.getX(i) * k * 1.2, p.getY(i) * k * 0.75, p.getZ(i) * k); } g.computeVertexNormals(); put(g, mat(color, 0.95), x, y + r * 0.35, z, rand() * 6); };
  const spike = (x, y, z, len, r, up) => put(new THREE.ConeGeometry(r, len, 9).rotateX(up ? 0 : Math.PI), mat(0x5b4d42, 0.95), x, y + (up ? len / 2 : -len / 2), z, rand() * 6);
  const flags = (x0, z0, x1, z1, y) => { const len = Math.hypot(x1 - x0, z1 - z0), n = Math.round(len / 0.7), ry = -Math.atan2(z1 - z0, x1 - x0); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.22, 0, 0, 0.22, 0, 0, 0, -0.5, 0, 0.22, 0, 0, -0.22, 0, 0, 0, -0.5, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(12).fill(0), 2)); g.computeVertexNormals(); put(g, mat(hues[i % 8], 0.9), x0 + (x1 - x0) * t, y - Math.sin(t * Math.PI) * 1.1, z0 + (z1 - z0) * t, ry); } };
  const bulbs = (x0, z0, x1, z1, y, n, color) => { for (let i = 0; i <= n; i++) { const t = i / n; put(ball(0.06), mat(color, 0.4, 0, 1.6), x0 + (x1 - x0) * t, y - Math.sin(t * Math.PI * 3) ** 2 * 0.45, z0 + (z1 - z0) * t); } };
  const fan = (x, y, z) => at(x, y, z, rand() * 3, (p) => { p(tube(0.05, 1.6), steel, 0, 0.9, 0); p(tube(0.28, 0.24, 20), chrome, 0, 0, 0); for (let i = 0; i < 6; i++) p(box(2.7, 0.03, 0.26).translate(1.55, 0, 0).rotateY((i * Math.PI) / 3), chrome, 0, 0, 0); });
  const neon = (points, x, y, z, ry, color) => { const curve = new THREE.CatmullRomCurve3(points.map(([a, b]) => new THREE.Vector3(a, b, 0)), false, 'catmullrom', 0.05), m = new THREE.Mesh(new THREE.TubeGeometry(curve, points.length * 10, 0.035, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2) })); m.position.set(x, y, z); m.rotation.y = ry; view.scene.add(m); };

  // Front Room
  mural(24.5, 8.4, 0, 9.6, 35.9, Math.PI, ['#ffd98a', '#ff9d5c', '#f0586a', '#8c4a9e', '#2b3d78'], 5, 'Dusty Holds');
  for (const s of [-1, 1]) mural(20, 6.5, s * 16.5, 6.6, 10.24, 0, s < 0 ? ['#bfe6e0', '#4fb8b2', '#1d7f8c', '#1b4a6b'] : ['#ffe2a0', '#ffb13d', '#f07a3a', '#a8413f'], 8 + s);
  cubbies(-11, 10.5, 0, 9); cubbies(11.5, 10.5, 0, 9); bench(-11, 11.9, 0); bench(11.5, 11.9, 0); bench(-26, 16, Math.PI / 2); bench(26, 16, Math.PI / 2);
  plant(-4, 11, 1.3); plant(4, 11, 1.3); plant(-29, 20.5, 1.2); plant(29, 19.5, 1.2); plant(3.4, 19.5, 0.7);
  sofa(24.5, 11.2, 0, 0x2f6f73); sofa(28.6, 13.4, -Math.PI / 2, 0x2f6f73); table(26.2, 13.2);
  poster(-29.75, 1.9, 13.5, Math.PI / 2, '#1f7fff', 'Brush|your holds', 'Your friends will thank you'); poster(-29.75, 1.9, 15.2, Math.PI / 2, '#16b364', 'Shoes off|the sofa', 'You know who you are'); poster(29.75, 1.9, 17.4, -Math.PI / 2, '#8f45ff', 'Look before|you drop', 'Mats are for landing');
  flags(-28, 14, 28, 14, 9.5); flags(-28, 28, 28, 28, 10.5); fan(-10, 11.5, 21); fan(10, 11.5, 21);
  crate(-5.2, 28.6, 0.4); chalkBucket(-8.5, 29.2); chalkBucket(9, 29.2); chalkBucket(-13, 16.2); chalkBucket(22.5, 21.5); pads(-27.6, 30.2, 0.1);
  // Kids' Room
  picture(25, 4.6, -45, 4.2, 14.25, 0, (q, w, h) => { q.fillStyle = '#7fd0e8'; q.fillRect(0, 0, w, h); q.fillStyle = '#ffe27a'; q.beginPath(); q.arc(21, 1.3, 0.8, 0, 7); q.fill(); q.fillStyle = '#fff'; for (const [x, y] of [[4, 1], [10, 1.6], [16, 0.9]]) for (let i = 0; i < 4; i++) { q.beginPath(); q.arc(x + i * 0.6, y - (i % 2) * 0.25, 0.5, 0, 7); q.fill(); } ['#6cc06b', '#49a65a', '#2f8a4e'].forEach((c, i) => { q.fillStyle = c; q.beginPath(); q.moveTo(0, h); for (let x = 0; x <= w; x += 0.4) q.lineTo(x, 2.6 + i * 0.65 + Math.sin(x * 0.6 + i * 2) * 0.45); q.lineTo(w, h); q.fill(); }); }, 0.1);
  beanbag(-34, 16.2, 0xff5fae); beanbag(-35.6, 15.6, 0x1f7fff); beanbag(-37, 16.4, 0xffc21a); beanbag(-33, 17.8, 0x16b364); flags(-58, 19, -32, 19, 6.1); flags(-58, 30, -32, 30, 6.1);
  for (let i = 0; i < 14; i++) put(soft(0.42, 0.42, 0.42, 0.04), mat(hues[i % 8], 0.7), -55 + (i % 5) * 0.5 + rand() * 0.1, 0.22 + Math.floor(i / 5) * 0.42, 15.4 + rand() * 0.1, rand() * 0.4);
  for (let i = 0; i < 60; i++) put(ball(0.09), mat(hues[i % 8], 0.4), -47.5 + rand() * 2.6, 0.1 + rand() * 0.22, 15 + rand() * 1.6); put(new THREE.TorusGeometry(1.7, 0.16, 10, 28).rotateX(Math.PI / 2), mat(0x1f7fff, 0.6), -46.2, 0.18, 15.8);
  // Training Room: weights, hangboards and a campus board
  at(33, 0, 31.5, Math.PI, (p) => { for (let j = 0; j < 3; j++) { p(box(2.6, 0.06, 0.45), steel, 0, 0.35 + j * 0.42, 0); for (let i = 0; i < 6; i++) { const x = -1.05 + i * 0.42, r = 0.07 + j * 0.02; p(tube(0.02, 0.26).rotateX(Math.PI / 2), chrome, x, 0.48 + j * 0.42, 0); for (const s of [-1, 1]) p(tube(r, 0.09, 6).rotateX(Math.PI / 2), black, x, 0.48 + j * 0.42, s * 0.13); } } for (const s of [-1, 1]) p(box(0.06, 1.4, 0.45), steel, s * 1.3, 0.7, 0); });
  for (const z of [19.5, 17.6]) at(30.5, 0, z, Math.PI / 2, (p) => { p(box(1.6, 0.9, 0.08), pale, 0, 2.5, 0); p(soft(0.9, 0.26, 0.1, 0.03), wood, 0, 2.45, 0.08); for (const s of [-0.3, 0, 0.3]) p(box(0.16, 0.05, 0.04), black, s, 2.42, 0.13); });
  at(35.5, 0, 12.7, 0, (p) => { p(box(2.2, 3.2, 0.08).rotateX(0.22), pale, 0, 2.4, 0.3); for (let i = 0; i < 9; i++) p(box(1.9, 0.045, 0.05), wood, 0, 1.15 + i * 0.32, 0.1 + i * 0.07); });
  for (const [x, z, c] of [[33, 28.8, 0xf0283c], [34.4, 28.4, 0x1f7fff]]) put(ball(0.36), mat(c, 0.45), x, 0.36, z); pads(53.4, 13, 0.1, 5); bench(34, 21, Math.PI / 2); chalkBucket(44, 19.2); chalkBucket(52.5, 18.6);
  poster(30.3, 2, 27.8, Math.PI / 2, '#f0283c', 'One more|try', 'Then one more after that');
  // Boulder Hall
  for (const [z, ry] of [[9.76, Math.PI], [-13.76, 0]]) for (const s of [-1, 1]) mural(22, 8, s * 16, 6.8, z, ry, z > 0 ? ['#e8f0c8', '#a7cf7c', '#4f9e6a', '#22605a'] : ['#ffd6c2', '#f59a86', '#c95a76', '#5d3a72'], 20 + s + z);
  bench(-6, 8.7, 0); bench(6, 8.7, 0); cubbies(-9.5, 9.45, Math.PI, 6); plant(9.5, 9, 1.4); plant(-29, 6.8, 1.2); fan(0, 11.5, -2); flags(-28, -2, 28, -2, 10.6); chalkBucket(-7, 0); chalkBucket(7.2, 0.6); chalkBucket(20, 0); crate(3.8, -12.8, 0.2); ladder(26.8, -1.6 - 1.8, 0.4, 0, 3.4); pads(-27.4, 8.4, 0.1); pads(24.5, 9, 0, 3);
  // The Loft: a place to sit
  sofa(-33, 11.6, Math.PI, 0xb5563c, 3); sofa(-31.2, 9, -Math.PI / 2, 0xb5563c, 3); table(-33.2, 9.4, 3); plant(-31, 12.6, 1.4, 3); plant(-31, -6.8, 1.3, 3); cubbies(-34.5, -7.55, 0, 6, 3); bench(-34.5, -6, 0, 3);
  bulbs(-59, -1.5, -31, -1.5, 11.6, 34, 0xffd08a); bulbs(-59, 7.5, -31, 7.5, 11.6, 34, 0xffd08a); chalkBucket(-41.5, 7.4, 3); put(tube(1.6, 0.03, 40), mat(0x8f3f38, 1), -33.2, 3.03, 9.6);
  // Night Room
  neon([[-1.6, -0.6], [-0.7, 0.8], [-0.2, 0.1], [0.5, 1.1], [1.7, -0.6], [-1.6, -0.6]], 30.32, 6.2, 6.6, Math.PI / 2, 0xff35d0); neon([[0.35, 1], [-0.5, 0], [0.15, 0], [-0.35, -1]], 30.32, 6.2, -6.6, Math.PI / 2, 0x18e0ff);
  for (const [x, z, c] of [[33, 9.6, 0x8f45ff], [34.6, 9.9, 0x00b3bf], [33, -9.8, 0xff5fae]]) beanbag(x, z, c); chalkBucket(40.4, 2.6); chalkBucket(40.6, -2.8);
  // The Great Hall
  for (const s of [-1, 1]) mural(12, 6, s * 8.6, 7.4, -14.24, Math.PI, ['#cfe3ef', '#7fb0cc', '#3f7598', '#25425f'], 40 + s);
  bench(-4.6, -25, Math.PI / 2); bench(4.6, -25, Math.PI / 2); plant(-3.6, -15, 1.4); plant(3.6, -15, 1.4); fan(0, 11.8, -25); flags(-28, -21, 28, -21, 12); flags(-28, -28, 28, -28, 12.2); chalkBucket(-8, -29.6); chalkBucket(7, -29.4); chalkBucket(20.5, -22); ladder(28.4, -29.5, 0.3, 0, 4.4); crate(26.6, -30.4, 0.5); pads(-28.4, -28.4, 0.1, 6);
  // The Pit
  for (const [x, z, r] of [[32, -34, 1.1], [34, -34.8, 0.7], [31.8, -31.8, 0.6], [32.2, -14, 1], [34.4, -13.4, 0.7], [58.8, -34.6, 0.9], [58.6, -13.4, 0.8]]) rock(x, z, r, 0x77716a, -3); chalkBucket(43, -20.5, -3); chalkBucket(43.2, -27.8, -3); pads(35.4, -31, 0.4, 5, -3); ladder(36.5, -16, 0.6, -3, 4);
  // The Cave
  for (let i = 0; i < 26; i++) spike(-58 + rand() * 26, 13, -35 + rand() * 26, 0.7 + rand() * 2, 0.16 + rand() * 0.3, false);
  for (const [x, z, h] of [[-32, -9.6, 1.5], [-33.4, -9.2, 0.9], [-58.8, -34.8, 1.6], [-58.8, -9.4, 1.3]]) spike(x, 0, z, h, h * 0.3, true);
  for (const [x, z, r] of [[-35, -9.8, 0.7], [-31.4, -31, 0.6], [-31.6, -13, 0.5]]) rock(x, z, r, 0x5b4d42); for (const [x, z] of [[-31.2, -25.6], [-31.2, -18.4]]) at(x, 0, z, 0, (p) => { p(tube(0.13, 0.32), steel, 0, 0.16, 0); p(tube(0.1, 0.18), mat(0xffa84a, 0.4, 0, 2), 0, 0.2, 0); });

  // The Tower: long banners between the columns, lanterns, and somewhere to sit and stare up
  COLUMNS.forEach(([x, z], i) => {
    const a = Math.atan2(TOWER.x - x, TOWER.z - z), lx = x + Math.sin(a) * 0.95, lz = z + Math.cos(a) * 0.95;
    put(box(0.16, 0.34, 0.16), mat(0xffc070, 0.4, 0, 2), lx, 3.1, lz, a); put(box(0.24, 0.05, 0.24), steel, lx, 3.3, lz, a); put(box(0.24, 0.05, 0.24), steel, lx, 2.9, lz, a);
    picture(1.1, 6.6, x + Math.sin(a) * 0.86, 10.6, z + Math.cos(a) * 0.86, a, (q, w, h) => { q.fillStyle = i % 2 ? '#5b3f8c' : '#c9921a'; q.beginPath(); q.moveTo(0, 0); q.lineTo(w, 0); q.lineTo(w, h - 0.6); q.lineTo(w / 2, h); q.lineTo(0, h - 0.6); q.fill(); q.fillStyle = 'rgba(255,255,255,.9)'; q.beginPath(); q.moveTo(0.18, 1.5); q.lineTo(0.46, 0.8); q.lineTo(0.6, 1.08); q.lineTo(0.72, 0.9); q.lineTo(0.94, 1.5); q.fill(); q.fillRect(0.12, h - 1.5, w - 0.24, 0.07); }, 0.06, true);
  });
  bench(-33.6, -44.7, 0); plant(-31.1, -44.7, 1.5); plant(-39.6, -37.1, 1.4); pads(-31.4, -37.6, 0.1, 4); chalkBucket(-38.4, -44.4); chalkBucket(-51.6, -47); crate(-39.8, -56.6, 0.5); ladder(-53.6, -50.4, 1.3, 0, 4.4);

  // The Greenhouse: trees in planters, vines from the arches, and bulbs for the evenings
  const soil = mat(0x4a3626, 1), bark = mat(0x7a5a3c, 0.95), leaves = [mat(0x4f9a4a, 0.85), mat(0x6fb04f, 0.85), mat(0x38783f, 0.85)];
  const clump = (r) => { const g = new THREE.IcosahedronGeometry(r, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.2 * Math.sin(p.getX(i) * 6 / r + p.getY(i) * 4 / r) * Math.cos(p.getZ(i) * 5 / r); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.72, p.getZ(i) * k); } g.computeVertexNormals(); return g; };
  const tree = (x, z, h, w) => at(x, 0, z, rand() * 6, (p) => { p(tube(0.09, h * 0.72, 10, 0.16), bark, 0, 0.6 + h * 0.36, 0); for (let i = 0; i < 13; i++) { const a = i * 2.4, k = i / 13, d = w * (0.85 - k * 0.6); p(clump(0.55 + rand() * 0.4), leaves[i % 3], Math.cos(a) * d, h * (0.6 + k * 0.42), Math.sin(a) * d, a); } });
  for (const [x, z, h, w, s] of [[61.7, 20.6, 6.2, 1.2, 1], [61.7, 29.6, 7.2, 1.3, 1], [86.6, 13.7, 5.6, 1, 0.9]]) { for (const k of [-1, 1]) { put(box(s * 2, 0.62, 0.08), wood, x, 0.31, z + k * s); put(box(0.08, 0.62, s * 2), wood, x + k * s, 0.31, z); } put(box(s * 1.95, 0.05, s * 1.95), soil, x, 0.55, z); tree(x, z, h, w); for (let i = 0; i < 9; i++) put(clump(0.2 + rand() * 0.12), leaves[i % 3], x + (rand() - 0.5) * 1.5 * s, 0.66, z + (rand() - 0.5) * 1.5 * s); }
  for (const x of [61.2, 71, 81, 91]) for (let i = 0; i < 7; i++) { const z = 13.4 + i * 3.5 + rand(), len = 0.7 + rand() * 1.7; put(tube(0.012, len, 5), leaves[2], x, 12.5 - len / 2, z); for (let j = 0; j < len * 6; j++) put(new THREE.SphereGeometry(0.11, 6, 4).scale(1, 0.35, 0.7).rotateZ((j % 2 ? 1 : -1) * 0.6), leaves[j % 3], x + (j % 2 ? 0.09 : -0.09), 12.4 - j / 6, z, rand() * 6); }
  bench(61.2, 25.1, Math.PI / 2); plant(63.4, 13.2, 1.1); plant(90.6, 13.4, 1.5); plant(90.4, 34.8, 1.6); chalkBucket(66, 21); chalkBucket(76, 20.4); chalkBucket(85, 27.6); crate(75.2, 28.4, 0.3);
  bulbs(61.2, 19, 91, 19, 11.4, 34, 0xffd08a); bulbs(61.2, 29, 91, 29, 11.4, 34, 0xffd08a);

  // Chalk drops: a green bin with a steel funnel and a scale, under a sign
  const go = mat(0x16b364, 0.55), lit = mat(0x5dffa8, 0.4, 0, 1.3);
  for (const { x, z, yaw } of DROPS) {
    const y = groundY(x, z);
    at(x, y, z, yaw, (p) => {
      p(soft(0.84, 0.86, 0.7, 0.05), go, 0, 0.47, 0); p(soft(0.9, 0.07, 0.76, 0.03), steel, 0, 0.92, 0); p(box(0.5, 0.05, 0.012), lit, 0, 0.72, 0.352);
      p(new THREE.CylinderGeometry(0.33, 0.14, 0.24, 28, 1, true), chrome, 0, 1.07, 0); p(new THREE.TorusGeometry(0.33, 0.018, 8, 28).rotateX(Math.PI / 2), chrome, 0, 1.19, 0); p(clump(0.22), white, 0, 1.03, 0);
      p(tube(0.13, 0.05, 24).rotateX(Math.PI / 2), white, 0, 0.45, 0.36); p(box(0.012, 0.1, 0.01).rotateZ(-0.7), mat(0xf0283c), 0.03, 0.48, 0.39);
      for (const s of [-1, 1]) { p(tube(0.022, 1.5), steel, s * 0.38, 1.65, -0.3); p(tube(0.07, 0.06), black, s * 0.32, 0.03, 0.26); }
    });
    view.textSign(1.15, 0.46, (c, w, h) => view.tag(c, w, h, 'Chalk drop', 'Sell your chalk here', '#16b364'), x + Math.sin(yaw) * -0.28, y + 2.25, z + Math.cos(yaw) * -0.28, [yaw]);
  }

  // Top ropes on the tall walls: doubled through an anchor on an arm, tied off at the bottom, with the spare end coiled on the mat.
  const cords = [0xff7a1a, 0x2f8dff, 0xe8f04a, 0xff4f8b, 0x35c46a].map((c) => mat(c, 0.75)), UPY = new THREE.Vector3(0, 1, 0);
  let nth = 0;
  for (const p of view.gym.panels) {
    const top = p.h * Math.cos(p.tilt); if (top < 8.9 || p.tilt > 0.28 || (p.island && nth++ % 2)) continue;
    const u = p.w * (p.index ?? view.gym.panels.indexOf(p)) % 2 ? p.w * 0.17 : -p.w * 0.17, a = wallPoint(p, u, p.h - 0.12), nx = Math.sin(p.yaw), nz = Math.cos(p.yaw), rx = nz, rz = -nx;
    // Far enough out to hang clear of every bulge and hold below.
    let out = 0.4; for (let v = 0.2; v < p.h; v += 0.4) { const q = wallPoint(p, u, v); out = Math.max(out, (q[0] - a[0]) * nx + (q[2] - a[2]) * nz + 0.36); }
    const m = cords[view.gym.panels.indexOf(p) % 5], ax = a[0] + nx * out, az = a[2] + nz * out, ay = a[1], floor = p.y + 0.12, len = ay - floor;
    put(box(0.07, 0.07, out + 0.3), steel, a[0] + nx * (out / 2 - 0.12), ay + 0.06, a[2] + nz * (out / 2 - 0.12), p.yaw);
    for (const s of [-1, 1]) put(new THREE.TorusGeometry(0.045, 0.011, 8, 18).scale(0.8, 1.25, 1), chrome, ax + rx * s * 0.03, ay - 0.05, az + rz * s * 0.03, p.yaw + s * 0.5);
    const strand = (pts) => put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 26, 0.013, 6), m);
    const at3 = (side, y, o = 0) => new THREE.Vector3(ax + rx * side + nx * o, y, az + rz * side + nz * o);
    strand([at3(-0.03, ay - 0.1), at3(-0.05, ay - len * 0.35), at3(-0.08, ay - len * 0.7), at3(-0.1, floor + 0.95)]);
    put(new THREE.TorusKnotGeometry(0.035, 0.014, 40, 6, 2, 3), m, ax - rx * 0.1, floor + 0.93, az - rz * 0.1); put(new THREE.TorusGeometry(0.05, 0.01, 8, 18).scale(0.7, 1.2, 1), chrome, ax - rx * 0.1, floor + 0.82, az - rz * 0.1, p.yaw);
    strand([at3(0.03, ay - 0.1), at3(0.07, ay - len * 0.35), at3(0.13, ay - len * 0.7), at3(0.18, floor + 0.5), at3(0.24, floor + 0.05, 0.05), at3(0.4, floor + 0.02, 0.1)]);
    for (let i = 0; i < 5; i++) put(new THREE.TorusGeometry(0.21 - i * 0.012, 0.014, 6, 26).rotateX(Math.PI / 2 + (i % 2 ? 0.05 : -0.05)), m, ax + rx * 0.5 + (i % 2) * 0.02, floor + 0.015 + i * 0.02, az + rz * 0.5 + nz * 0.12, i);
  }

  // The Office, all dressed up for a party nobody came to
  const o = ROOM.office, red = mat(0xc22b32, 0.85), cream = mat(0xf3ead6, 0.9), pine = mat(0x1f5a35, 0.9), pine2 = mat(0x2d7444, 0.9), gold = mat(0xe8b53a, 0.3, 0.8), dim = mat(0x7a5230, 0.6), bright = [0xff4a3d, 0xffc64a, 0x4adf7a, 0x4aa8ff].map((c) => mat(c, 0.4, 0, 1.8));
  { // panelling round the bottom of the walls, and garlands of bulbs round the top
    const dado = mat(0x2c5a43, 0.75), L = o.x1 - o.x0, D = o.z1 - o.z0;
    for (const s of [-1, 1]) { const z = s < 0 ? o.z0 + 0.05 : o.z1 - 0.05; put(box(L, 0.95, 0.05), dado, o.cx, 0.475, z); put(box(L, 0.06, 0.09), dim, o.cx, 0.97, z); }
    put(box(0.05, 0.95, D), dado, o.x1 - 0.05, 0.475, o.cz); put(box(0.09, 0.06, D), dim, o.x1 - 0.05, 0.97, o.cz);
    for (const s of [-1, 1]) { put(box(0.05, 0.95, 2.5), dado, o.x0 + 0.26, 0.475, o.cz + s * 3.75); put(box(0.09, 0.06, 2.5), dim, o.x0 + 0.26, 0.97, o.cz + s * 3.75); }
    const run = (x0, z0, x1, z1) => { const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.2); for (let i = 0; i <= n; i++) { const t = i / n, y = 3.34 - Math.abs(Math.sin(t * Math.PI * n / 10)) * 0.24, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; put(clump(0.085), i % 2 ? pine : pine2, x, y, z, i); if (i % 2) put(ball(0.03), bright[(i >> 1) % 4], x, y - 0.075, z); } };
    run(o.x0 + 0.35, o.z0 + 0.13, o.x1 - 0.1, o.z0 + 0.13); run(o.x0 + 0.35, o.z1 - 0.13, o.x1 - 0.1, o.z1 - 0.13); run(o.x1 - 0.13, o.z0 + 0.1, o.x1 - 0.13, o.z1 - 0.1);
  }
  at(-19.4, 0, -37.4, 0, (p) => { // the tree
    p(tube(0.09, 0.5), bark, 0, 0.35, 0); p(tube(0.3, 0.32, 20, 0.24), red, 0, 0.16, 0); p(tube(0.31, 0.05, 20), gold, 0, 0.31, 0);
    for (let k = 0; k < 5; k++) { const r = 0.95 - k * 0.17, y = 0.62 + k * 0.42; for (let i = 0; i < 15 - k * 2; i++) { const a = (i / (15 - k * 2)) * Math.PI * 2 + k; p(new THREE.ConeGeometry(0.17 - k * 0.012, r, 6).rotateZ(-Math.PI / 2 - 0.42).translate(r * 0.42, 0, 0).rotateY(a), (i + k) % 2 ? pine : pine2, 0, y + 0.12, 0); } p(new THREE.ConeGeometry(r * 0.72, 0.62, 12), pine, 0, y + 0.22, 0); }
    for (let i = 0; i < 42; i++) { const t = i / 42, a = i * 2.4, r = 0.9 * (1 - t) + 0.1, y = 0.62 + t * 1.95; if (i % 3) p(ball(0.028), bright[i % 4], Math.cos(a) * r, y, Math.sin(a) * r); else p(ball(0.062), [red, gold, chrome][(i / 3) % 3], Math.cos(a) * r, y - 0.04, Math.sin(a) * r); }
    for (let i = 0; i < 5; i++) p(new THREE.ConeGeometry(0.055, 0.17, 4).translate(0, 0.09, 0).rotateZ((i / 5) * Math.PI * 2), mat(0xffd34d, 0.3, 0, 1.5), 0, 2.93, 0, Math.PI * 0.75);
  });
  [[-20.5, -38.0, 0.36, 0.3, red, gold], [-20.1, -38.6, 0.3, 0.22, pine2, cream], [-19.3, -38.6, 0.42, 0.34, cream, red], [-18.6, -38.5, 0.3, 0.42, mat(0x2b62b8, 0.6), gold], [-20.6, -37.3, 0.26, 0.2, gold, red], [-19.3, -38.6, 0.26, 0.2, mat(0x8a3fb0, 0.6), cream, 0.34]].forEach(([x, z, w, h, m, r, y = 0], i) => at(x, y, z, i * 0.5, (p) => { p(box(w, h, w), m, 0, h / 2, 0); p(box(w + 0.01, h + 0.01, 0.05), r, 0, h / 2, 0); p(box(0.05, h + 0.01, w + 0.01), r, 0, h / 2, 0); for (const s of [-1, 1]) p(new THREE.TorusGeometry(0.05, 0.014, 6, 14).scale(1.2, 0.8, 1), r, s * 0.055, h + 0.035, 0); }));
  at(-22.4, 0, -36.35, Math.PI, (p) => { // fireplace, stockings and all
    const stone = mat(0xa8543c, 0.95), soot = mat(0x17110e, 1);
    for (const s of [-1, 1]) for (let j = 0; j < 8; j++) for (let i = 0; i < 2; i++) p(box(0.17, 0.125, 0.4), j % 2 === i ? stone : mat(0x964632, 0.95), s * (0.68 + i * 0.18), 0.075 + j * 0.135, 0.05);
    p(box(1.8, 0.16, 0.42), stone, 0, 1.17, 0.05); p(box(1.2, 1.1, 0.04), soot, 0, 0.55, -0.12); p(box(1.2, 0.04, 0.4), soot, 0, 0.03, 0.05); p(soft(2.1, 0.09, 0.54, 0.02), dim, 0, 1.3, 0.06);
    for (const [x, y, r] of [[-0.15, 0.13, 0.2], [0.15, 0.13, -0.25], [0, 0.24, 1.2]]) p(tube(0.065, 0.62, 10).rotateZ(Math.PI / 2), bark, x, y, 0.04, r * 0.4);
    for (let i = 0; i < 11; i++) p(new THREE.ConeGeometry(0.06 + rand() * 0.04, 0.26 + rand() * 0.3, 7), mat(i % 3 ? 0xff7a1f : 0xffd04a, 0.5, 0, 2.2), -0.3 + i * 0.06, 0.36 + rand() * 0.06, 0.02 + rand() * 0.08);
    for (let i = 0; i < 4; i++) { const x = -0.66 + i * 0.44, m = [red, pine2, red, pine2][i]; p(soft(0.15, 0.3, 0.07, 0.03), m, x, 1.05, 0.33); p(soft(0.24, 0.13, 0.07, 0.03), m, x + 0.05, 0.89, 0.33); p(soft(0.18, 0.08, 0.09, 0.03), white, x, 1.21, 0.33); }
    for (const s of [-1, 1]) { p(tube(0.035, 0.2), cream, s * 0.85, 1.44, 0.08); p(new THREE.ConeGeometry(0.016, 0.06, 7), mat(0xffd04a, 0.5, 0, 2.2), s * 0.85, 1.57, 0.08); }
    for (let i = 0; i < 16; i++) { p(clump(0.075), i % 2 ? pine : pine2, -0.68 + i * 0.09, 1.38, 0.1); if (i % 3 === 1) p(ball(0.028), red, -0.68 + i * 0.09, 1.43, 0.16); }
    for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2; p(clump(0.08), i % 2 ? pine : pine2, Math.cos(a) * 0.3, 2.15 + Math.sin(a) * 0.3, -0.05); if (i % 4 === 0) p(ball(0.034), i % 8 ? red : gold, Math.cos(a) * 0.3, 2.15 + Math.sin(a) * 0.3, 0.03); }
    for (const s of [-1, 1]) p(new THREE.TorusGeometry(0.075, 0.025, 6, 14).scale(1.3, 0.8, 1), red, s * 0.09, 1.84, 0.04); p(ball(0.035), red, 0, 1.84, 0.06);
  });
  { // a round rug, an armchair by the window, and a snack left out for someone
    put(tube(1.9, 0.02, 48), red, -23.6, 0.012, -40.6); put(new THREE.TorusGeometry(1.62, 0.05, 4, 48).rotateX(Math.PI / 2).scale(1, 0.12, 1), cream, -23.6, 0.024, -40.6); put(new THREE.TorusGeometry(1.1, 0.03, 4, 40).rotateX(Math.PI / 2).scale(1, 0.12, 1), gold, -23.6, 0.024, -40.6);
    at(-28.2, 0, -44.7, 0.75, (p) => { p(soft(0.95, 0.34, 0.85, 0.1), pine2, 0, 0.3, 0); p(soft(0.95, 0.85, 0.24, 0.1), pine2, 0, 0.7, -0.36); for (const s of [-1, 1]) p(soft(0.2, 0.55, 0.85, 0.08), pine2, s * 0.44, 0.42, 0); p(soft(0.42, 0.36, 0.14, 0.06), red, 0.05, 0.66, -0.16); p(soft(0.24, 0.62, 0.9, 0.05), cream, 0.45, 0.45, 0.01); });
    at(-26.9, 0, -45.2, 0, (p) => { p(tube(0.26, 0.03, 24), dim, 0, 0.55, 0); p(tube(0.03, 0.55), dim, 0, 0.27, 0); p(tube(0.18, 0.02, 20), dim, 0, 0.01, 0); p(tube(0.05, 0.1), red, 0.08, 0.61, 0.05); for (let i = 0; i < 3; i++) p(ball(0.024), white, 0.06 + i * 0.02, 0.665, 0.04 + (i % 2) * 0.03); });
    const y = 0.8; put(tube(0.13, 0.012, 24), white, KEY.x + 0.5, y + 0.006, KEY.z + 0.25); for (let i = 0; i < 4; i++) put(tube(0.045, 0.014, 14), mat(0xb87a3e, 0.9), KEY.x + 0.46 + (i % 2) * 0.09, y + 0.02 + (i > 2 ? 0.014 : 0), KEY.z + 0.21 + (i >> 1) * 0.08); put(tube(0.035, 0.12, 16), white, KEY.x + 0.72, y + 0.06, KEY.z + 0.3);
    put(ball(0.11), mat(0xcfe6f2, 0.08, 0.1), KEY.x - 0.35, y + 0.13, KEY.z - 0.3); put(tube(0.09, 0.05, 20, 0.11), red, KEY.x - 0.35, y + 0.025, KEY.z - 0.3);
    at(KEY.x + 1.02, y, KEY.z + 0.3, 0, (p) => { p(new THREE.ConeGeometry(0.11, 0.26, 16), pine, 0, 0.15, 0); p(ball(0.02), bright[1], 0, 0.29, 0); });
    put(new THREE.ConeGeometry(0.15, 0.3, 18).rotateZ(0.35), red, KEY.x, 1.36, KEY.z - 1.26); put(new THREE.TorusGeometry(0.14, 0.035, 8, 20).rotateX(Math.PI / 2).rotateZ(0.2), white, KEY.x + 0.03, 1.22, KEY.z - 1.26); put(ball(0.045), white, KEY.x - 0.06, 1.5, KEY.z - 1.26); // a hat on the chair
    for (let i = 0; i < 3; i++) at(o.x1 - 0.4, 1.35, o.z0 + 0.6 + i * 0.66, 0.4 * i, (p) => { p(box(0.34, 0.24, 0.3), [mat(0xb98a5a), red, cream][i], 0, 0.12, 0); if (i) p(box(0.35, 0.25, 0.05), gold, 0, 0.12, 0); });
  }
  // Paper snowflakes on the window, a banner, and pictures of the crew
  for (const [x, yy, r] of [[-26.2, 2.4, 0.2], [-25.5, 1.6, 0.14], [-24.4, 2.3, 0.17], [-23.8, 1.5, 0.2]]) for (let i = 0; i < 3; i++) { put(box(r * 2, 0.018, 0.006).rotateZ((i * Math.PI) / 3), white, x, yy, o.z0 + 0.17); for (const s of [-1, 1]) for (const k of [-1, 1]) put(box(r * 0.5, 0.014, 0.006).translate(-r * 0.2, 0, 0).rotateZ(k * 0.8).translate(s * r * 0.75, 0, 0).rotateZ((i * Math.PI) / 3 + (s < 0 ? 0 : 0)), white, x, yy, o.z0 + 0.17); }
  picture(3.2, 0.62, o.x1 - 0.04, 2.75, -42.4, -Math.PI / 2, (q, w, h) => { q.fillStyle = '#b8272f'; q.fillRect(0, 0, w, h); q.strokeStyle = '#f3ead6'; q.lineWidth = 0.03; q.strokeRect(0.06, 0.06, w - 0.12, h - 0.12); q.fillStyle = '#f3ead6'; q.font = `800 0.32px ${FONT}`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('Happy holidays, crew!', w / 2, h / 2, w * 0.9); }, 0.12);
  [['#3f7598', '#cfe3ef', '#f3ead6'], ['#c95a76', '#ffd6c2', '#5d3a72'], ['#4f9e6a', '#e8f0c8', '#22605a']].forEach((cs, i) => { const z = -44 + i * 1.05; put(box(0.04, 0.72, 0.92), dim, o.x1 - 0.05, 1.85, z); picture(0.8, 0.6, o.x1 - 0.075, 1.85, z, -Math.PI / 2, (q, w, h) => { q.fillStyle = cs[1]; q.fillRect(0, 0, w, h); q.fillStyle = cs[0]; q.beginPath(); q.moveTo(0, h); q.lineTo(w * 0.35, h * 0.25); q.lineTo(w * 0.6, h * 0.6); q.lineTo(w * 0.8, h * 0.35); q.lineTo(w, h); q.fill(); q.fillStyle = cs[2]; for (let k = 0; k < 3; k++) { q.beginPath(); q.arc(w * (0.3 + k * 0.2), h * 0.72, 0.045, 0, 7); q.fill(); q.fillRect(w * (0.3 + k * 0.2) - 0.045, h * 0.79, 0.09, 0.14); } }); });

  for (const [m, list] of bins) {
    for (const g of list) for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    const k = new THREE.Mesh(mergeGeometries(list), m); k.castShadow = k.receiveShadow = !m.emissiveIntensity || !m.emissive.getHex(); view.scene.add(k);
  }
}
