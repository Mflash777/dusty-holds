// Every surface in the gym is painted here in code: colour, bump and roughness.
import * as THREE from 'three';
import { rng } from './gym.js';
export { rng };

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

function speckle(ctx, w, h, amount, rand) {
  const img = ctx.getImageData(0, 0, w, h), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (rand() - 0.5) * amount; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  ctx.putImageData(img, 0, 0);
}
function blotches(ctx, w, h, n, color, max, rand) {
  for (let i = 0; i < n; i++) {
    const x = rand() * w, y = rand() * h, r = (0.2 + rand()) * max;
    // Draw wrapped copies so the texture tiles without a seam.
    for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
      if (x + ox + r < 0 || x + ox - r > w || y + oy + r < 0 || y + oy - r > h) continue;
      const g = ctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      g.addColorStop(0, color); g.addColorStop(1, 'rgba(128,128,128,0)');
      ctx.fillStyle = g; ctx.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    }
  }
}
function normalFrom(height, strength) {
  const { width: w, height: h } = height, src = height.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
  const c = canvas(w, h), ctx = c.getContext('2d', { willReadFrequently: true }), out = ctx.createImageData(w, h);
  const at = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (at(x - 1, y) - at(x + 1, y)) * strength, dy = (at(x, y + 1) - at(x, y - 1)) * strength, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    out.data[i] = (dx / l * 0.5 + 0.5) * 255; out.data[i + 1] = (dy / l * 0.5 + 0.5) * 255; out.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; out.data[i + 3] = 255;
  }
  ctx.putImageData(out, 0, 0);
  return c;
}
function tex(c, srgb, sx, sy) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / sx, 1 / sy); // texture coordinates are in metres
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Climbing plywood: 2.4 x 1.2 m sheets, screw heads, a grid of bolt holes, painted grit.
export function plywood({ base, grain = 0, grit = 14, holes = true }) {
  const w = 1024, h = 512, rand = rng(7), c = canvas(w, h), ctx = c.getContext('2d', { willReadFrequently: true }), b = canvas(w, h), bx = b.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
  bx.fillStyle = '#808080'; bx.fillRect(0, 0, w, h);
  if (grain) for (let y = 0; y < h; y += 2) {
    ctx.strokeStyle = `rgba(${rand() < 0.5 ? '90,50,20' : '255,225,180'},${rand() * grain})`; ctx.lineWidth = 1 + rand() * 2;
    ctx.beginPath(); const p = rand() * 9;
    for (let x = 0; x <= w; x += 32) ctx.lineTo(x, y + Math.sin((x / w) * Math.PI * 4 + p) * 5);
    ctx.stroke();
  }
  blotches(ctx, w, h, 60, 'rgba(255,255,255,0.07)', 120, rand);
  blotches(ctx, w, h, 40, 'rgba(0,0,0,0.07)', 110, rand);
  // black shoe-rubber scuffs
  for (let i = 0; i < 26; i++) {
    ctx.strokeStyle = `rgba(15,15,18,${0.05 + rand() * 0.16})`; ctx.lineWidth = 2 + rand() * 7; ctx.lineCap = 'round';
    const x = rand() * w, y = rand() * h; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rand() - 0.5) * 26, y + 8 + rand() * 40); ctx.stroke();
  }
  speckle(ctx, w, h, grit, rand); speckle(bx, w, h, grit * 3.2, rand);
  if (holes) for (let y = 0; y < 6; y++) for (let x = 0; x < 12; x++) {
    const px = (x + 0.5) * w / 12, py = (y + 0.5) * h / 6;
    ctx.fillStyle = '#17171a'; ctx.beginPath(); ctx.arc(px, py, 3.6, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(160,160,165,.5)'; ctx.lineWidth = 1; ctx.stroke();
    bx.fillStyle = '#000'; bx.beginPath(); bx.arc(px, py, 4.5, 0, 7); bx.fill();
  }
  for (const [cc, col] of [[ctx, 'rgba(10,10,12,.75)'], [bx, '#000']]) { cc.fillStyle = col; cc.fillRect(0, 0, w, 2); cc.fillRect(0, 0, 2, h); }
  for (let x = 40; x < w; x += 118) for (const y of [12, h - 10]) { ctx.fillStyle = 'rgba(70,70,75,.8)'; ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill(); }
  return { map: tex(c, true, 2.4, 1.2), normalMap: tex(normalFrom(b, 1.6), false, 2.4, 1.2) };
}

export function concrete(base, size = 6, joints = true, dirt = 0.6) {
  const w = 1024, rand = rng(11), c = canvas(w, w), ctx = c.getContext('2d', { willReadFrequently: true }), r = canvas(w, w), rx = r.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, w); rx.fillStyle = 'rgb(0,120,0)'; rx.fillRect(0, 0, w, w);
  blotches(ctx, w, w, 110, `rgba(255,255,255,${0.08 * dirt})`, 200, rand); blotches(ctx, w, w, 110, `rgba(0,0,0,${0.09 * dirt})`, 180, rand);
  blotches(rx, w, w, 70, 'rgba(0,210,0,0.35)', 170, rand);
  ctx.strokeStyle = 'rgba(0,0,0,.16)'; ctx.lineWidth = 1;
  for (let i = 0; i < 7; i++) { let x = rand() * w, y = rand() * w; ctx.beginPath(); ctx.moveTo(x, y); for (let k = 0; k < 16; k++) ctx.lineTo(x += (rand() - 0.5) * 50, y += rand() * 24); ctx.stroke(); }
  speckle(ctx, w, w, 14, rand);
  if (joints) { ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(0, 0, w, 3); ctx.fillRect(0, 0, 3, w); }
  return { map: tex(c, true, size, size), roughnessMap: tex(r, false, size, size) };
}

export function vinyl(base) {
  const w = 512, rand = rng(5), c = canvas(w, w), ctx = c.getContext('2d', { willReadFrequently: true }), b = canvas(w, w), bx = b.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, w); bx.fillStyle = '#808080'; bx.fillRect(0, 0, w, w);
  blotches(ctx, w, w, 46, 'rgba(235,238,245,0.09)', 70, rand); // chalk dust ground into the mat
  blotches(bx, w, w, 40, 'rgba(60,60,60,0.5)', 90, rand);
  speckle(ctx, w, w, 9, rand); speckle(bx, w, w, 12, rand);
  for (const [cc, col] of [[ctx, 'rgba(0,0,0,.6)'], [bx, '#111']]) { cc.fillStyle = col; cc.fillRect(0, 0, w, 5); cc.fillRect(0, 0, 5, w); }
  return { map: tex(c, true, 2, 2), normalMap: tex(normalFrom(b, 2), false, 2, 2) };
}

export function brick() {
  const w = 1024, rand = rng(3), c = canvas(w, w), ctx = c.getContext('2d', { willReadFrequently: true }), b = canvas(w, w), bx = b.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#8d8880'; ctx.fillRect(0, 0, w, w); bx.fillStyle = '#303030'; bx.fillRect(0, 0, w, w);
  const bw = w / 8, bh = w / 24;
  for (let y = 0; y < 24; y++) for (let x = -1; x < 8; x++) {
    const px = x * bw + (y % 2) * bw / 2, l = 128 + rand() * 40;
    for (const ox of [0, x === -1 ? w : 0]) {
      ctx.fillStyle = `rgb(${l + 26},${l + 20},${l + 10})`; ctx.fillRect(px + ox + 2.5, y * bh + 2.5, bw - 5, bh - 5);
      bx.fillStyle = `rgb(${150 + rand() * 40},0,0)`; bx.fillRect(px + ox + 3, y * bh + 3, bw - 6, bh - 6);
    }
  }
  speckle(ctx, w, w, 26, rand); speckle(bx, w, w, 30, rand);
  return { map: tex(c, true, 2.4, 2.4), normalMap: tex(normalFrom(b, 1.8), false, 2.4, 2.4) };
}

export function puff() {
  const c = canvas(128, 128), ctx = c.getContext('2d', { willReadFrequently: true }), rand = rng(9);
  for (let i = 0; i < 46; i++) {
    const a = rand() * 7, d = Math.sqrt(rand()) * 34, r = 8 + rand() * 22, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,255,255,.2)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  }
  return new THREE.CanvasTexture(c);
}
