// Films the 30-second trailer from the real game, one frame at a time, and packs it as an MP4.
// Runs in the page on localhost: const f = await import('/film'); await f.film(1080, 1920)
const { chalk } = window, { game: g, gym, me, view, sound } = chalk;
export const FPS = 30, LENGTH = 30;
const FONT = 'Bahnschrift, "Arial Narrow", Arial', BEAT = 0.5;
const area = (id) => gym.areas.find((a) => a.id === id), ease = (t) => t * t * (3 - 2 * t), clamp = (v) => Math.max(0, Math.min(1, v)), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
let clock = 0, W = 0, H = 0, free = false;

// ---- setting the stage ----
const quiet = (fn) => { const c = sound.ctx; sound.ctx = null; fn(); sound.ctx = c; };
function stage(levels, clean = 0, time = 200) {
  g.restart(); g.intro = 1; g.time = time; Object.assign(g.levels, levels); g.unlocked.fill(true); g.jobs = 999; g.checkTrophies(true); g.stats = g.statsWith(); g.stats.autoSell = true;
  if (clean) g.brush(gym.routes.filter((r, i) => (i * 7919) % 100 < clean * 100).flatMap((r) => r.holds), 1, 1e9, true);
  view.refreshChalk(); view.refreshAreas(); view.moveDoors(9); chalk.hold(false); chalk.setMode('play');
}
const settle = (x, z, y = 0) => { me.x = x; me.z = z; me.y = me.cam = y; me.vx = me.vz = 0; for (let i = 0; i < 90; i++) chalk.step(1 / 60); };
// A camera of our own, gliding from one place to another.
const glide = (from, to, fov) => (k) => { const [e, l] = [mix(from.slice(0, 3), to.slice(0, 3), k), mix(from.slice(3), to.slice(3), k)], c = view.camera; lens(fov); c.position.set(...e); c.lookAt(...l); c.updateMatrixWorld(); view.kit.hide(); view.ring.visible = false; };
function lens(fov) { const c = view.camera, v = W > H ? fov : Math.min(96, fov * 1.22); if (c.fov !== v) { c.fov = v; c.updateProjectionMatrix(); } }
// Playing for real: stand at a wall and scrub these holds, bottom to top.
function player(ids, back, side = 0) {
  const p = gym.panels[gym.holds[ids[0]].panel], h0 = gym.holds[ids[0]], n = [Math.sin(p.yaw), Math.cos(p.yaw)], floor = view.gym.panels[p.index].y;
  me.x = h0.x + n[0] * back + n[1] * side; me.z = h0.z + n[1] * back - n[0] * side; const at = { x: me.x, z: me.z };
  let yaw = null, pitch = 0;
  return (dt) => {
    const h = gym.holds[ids.find((id) => g.left[id] > 0) ?? ids.at(-1)], dx = h.x - at.x, dz = h.z - at.z, d = Math.hypot(dx, dz), y = Math.atan2(-dx, -dz), q = Math.atan2(h.y - (view.camera.position.y || 1.6), d), k = yaw === null ? 1 : 1 - Math.exp(-dt * 7);
    if (yaw === null) { yaw = y; pitch = q; } yaw += Math.atan2(Math.sin(y - yaw), Math.cos(y - yaw)) * k; pitch += (q - pitch) * k;
    Object.assign(me, at, { vx: 0, vz: 0, yaw, pitch });
  };
}
const longest = (id, test = () => true) => gym.routes.filter((r) => r.area === area(id).index && test(r, gym.panels[r.panel])).sort((a, b) => b.holds.length - a.holds.length);

// ---- the shots: [start, caption, set up, each frame (0 to 1 through the shot)] ----
export const SHOTS = [
  { at: 0, text: 'One dirty hold.', setup() {
    stage({ tool: 0, bristles: 0 }); const h = gym.holds.filter((q) => q.area === 0 && q.r > 0.13 && q.y > 1.35 && q.y < 1.7 && !q.gold && !q.silver).sort((a, b) => b.r - a.r)[0];
    quiet(() => settle(0, 24)); this.drive = player([h.id], 1.25); quiet(() => { this.drive(1 / 60); for (let i = 0; i < 40; i++) { this.drive(1 / 60); chalk.step(1 / 60); } }); g.stats.power = g.hardness(h) / 2.5; this.h = h;
  }, step(dt, t) { chalk.hold(t > 0.5 && t < 3.6); this.drive(dt); }, frame() { lens(52); } },
  { at: 4, text: '14,999 to go.', setup() { quiet(() => { stage({}); settle(0, -24); }); this.cam = glide([-7.5, 1.9, -23.5, -14, 2.6, -25.6], [9.4, 4.4, -21.5, -14, 4.6, -28], 62); }, frame(k) { this.cam(ease(k)); } },
  { at: 6, text: ['And the doors just locked.', 2.2], early: 'You\'re the new cleaner.', scene: ['intro', 20.5] , fov: 60 },
  { at: 10, text: 'Start with a brush.', setup() { quiet(() => { stage({ tool: 1, bristles: 7, size: 3 }, 0, 700); settle(0, 24); }); const r = longest('front', (q, p) => q.grade <= 0 && !p.island)[0]; this.drive = player(r.holds.filter((id) => gym.holds[id].v > 0.7), 1.35, 0.1); quiet(() => { for (let i = 0; i < 40; i++) { this.drive(1 / 60); chalk.step(1 / 60); } }); }, step(dt, t) { chalk.hold(t > 0.1); this.drive(dt); }, frame() { lens(60); } },
  { at: 12, text: 'Make it longer.', setup() { quiet(() => { stage({ tool: 2, pole: 3, bristles: 12, size: 4 }, 0, 300); settle(0, 0); }); const r = longest('mid', (q, p) => q.grade === 4 && !p.board && p.tilt < 0.2)[0]; const ids = r.holds.slice(2); this.power = ids.reduce((n, id) => n + g.hardness(gym.holds[id]), 0) / 2.2; this.drive = player(ids, 2.6, 0.3); quiet(() => { for (let i = 0; i < 40; i++) { this.drive(1 / 60); chalk.step(1 / 60); } }); }, step(dt, t) { g.stats.power = this.power; chalk.hold(t > 0.1); this.drive(dt); }, frame() { lens(64); } },
  { at: 14, text: 'Or get a vacuum.', setup() { quiet(() => { stage({ tool: 3, pole: 6, hose: 4, bristles: 24, size: 10 }, 0, 300); settle(-20, -25); }); const p = gym.panels.filter((q) => q.room === 'great' && !q.island && q.tilt > 0.1)[0], ids = p.holds.filter((q) => q.v > 0.8 && q.v < 7).sort((a, b) => Math.round(a.v / 1.5) - Math.round(b.v / 1.5) || a.u - b.u).map((q) => q.id); this.drive = player(ids, 3.4); quiet(() => { for (let i = 0; i < 40; i++) { this.drive(1 / 60); chalk.step(1 / 60); } }); }, step(dt, t) { chalk.hold(t > 0.1); this.drive(dt); }, frame() { lens(68); } },
  { at: 17, text: 'Hire a crew.', setup() {
    quiet(() => { stage({ tool: 1, helpers: 7, bristles: 3, size: 2, training: 0 }, 0, 200); settle(0, 24); g.brush(gym.holds.filter((h) => gym.panels[h.panel].z < 31 || h.y > 2.2 || Math.abs(h.x) > 9.5).map((h) => h.id), 1, 1e9, true); g.tick(0.01); g.helpers.forEach((w, i) => { const x = -8 + i * 1.5, h = gym.holds.filter((q) => g.left[q.id] > 0 && !g.claimed.has(q.id) && q.y > (i % 2 ? 1.3 : 0.7) && q.y < (i % 2 ? 2.1 : 1.4)).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x) - (b.r - a.r))[0]; g.release(w); w.target = h.id; g.claimed.add(h.id); w.busy = 0.3; w.x = x; w.z = 30.4; }); me.x = 0; me.z = 22; view.refreshChalk(); g.stats.power = 3; for (let i = 0; i < 150; i++) chalk.step(1 / 60); });
    const xs = g.helpers.map((w) => w.x).sort((a, b) => a - b), mid = xs[2], z = Math.min(...g.helpers.map((w) => w.z)); this.xs = xs; this.cam = glide([mid - 4.2, 1.7, z - 1.6, mid + 0.6, 1.3, z + 0.9], [mid - 2.6, 1.7, z - 3, mid + 0.8, 1.3, z + 0.9], 56); }, step() { me.x = 0; me.z = 20; me.vx = me.vz = 0; }, frame(k) { this.cam(k); } },
  ...[['night', 'Night Room', [41.5, 1.8, 5.8, 50, 4.4, -4], [40.2, 2.6, 4, 50, 5, -6], 45], ['garden', 'The Greenhouse', [64, 1.8, 17, 82, 4, 29], [66, 3, 18.5, 82, 5.4, 30], 300], ['cave', 'The Cave', [-34, 1.8, -20, -50, 4.4, -24], [-36, 2.6, -18, -52, 5.6, -26], 300], ['tower', 'The Tower', [-37.6, 1.5, -43, -46, 4, -53], [-38.6, 2.4, -44.5, -47, 11, -53], 300]].map(([id, name, a, b, time], i) => ({
    at: 19.5 + i * 1.5, text: name, small: '11 rooms. 15,000 holds.', setup() { quiet(() => { stage({}, 0.72, time); settle(a[0], a[2]); }); this.cam = glide(a, b, 66); }, step() { me.vx = me.vz = 0; }, frame(k) { this.cam(k); } })),
  { at: 25.5, text: 'Clean them all. Get out.', scene: ['ending', 9.5], fov: 60 },
  { at: 27.5, title: true, setup() { quiet(() => { stage({}, 0.9, 300); settle(-37.6, -43); }); this.cam = glide([-38.6, 2.4, -44.5, -47, 6, -53], [-37.4, 2.6, -43.2, -47, 6.4, -53], 66); }, step() { me.vx = me.vz = 0; }, frame(k) { this.cam(k); } },
];
SHOTS.forEach((s, i) => { s.end = SHOTS[i + 1]?.at ?? LENGTH; });

// ---- words on top ----
const page = document.createElement('canvas'), q = page.getContext('2d'), chalky = document.createElement('canvas');
function plate(text, y, size, alpha, rise = 0) {
  q.save(); q.globalAlpha = alpha; q.font = `800 ${size}px ${FONT}`; q.textAlign = 'center'; q.textBaseline = 'middle'; let w = q.measureText(text).width; const most = W * 0.86; if (w > most) { size *= most / w; w = most; q.font = `800 ${size}px ${FONT}`; }
  const px = size * 0.42, h = size * 1.5, Y = y + rise; q.fillStyle = '#1c2b47'; q.beginPath(); q.roundRect(W / 2 - w / 2 - px, Y - h / 2, w + px * 2, h, size * 0.24); q.fill(); q.fillStyle = '#f7f8f6'; q.fillText(text, W / 2, Y + size * 0.05); q.restore();
}
function title(t) {
  const tall = H > W, size = tall ? W * 0.3 : H * 0.25, lines = tall ? ['Dusty', 'Holds'] : ['Dusty Holds'], cy = H * (tall ? 0.44 : 0.46), step = size * 0.92;
  q.fillStyle = `rgba(16,24,42,${0.72 * clamp(t / 0.3)})`; q.fillRect(0, 0, W, H);
  const letters = (c, color) => { c.font = `800 ${size}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = color; lines.forEach((l, i) => c.fillText(l, W / 2, cy + (i - (lines.length - 1) / 2) * step)); };
  // The name starts caked in chalk, and one stroke of the brush cleans it.
  const edge = W * (-0.1 + 1.2 * ease(clamp((t - 0.35) / 0.8))); q.save(); q.globalAlpha = clamp(t / 0.2); letters(q, '#ffc21a');
  chalky.width = W; chalky.height = H; const c = chalky.getContext('2d'); letters(c, '#eef0ec'); c.globalCompositeOperation = 'source-atop'; let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${r() < 0.5 ? '190,196,200' : '255,255,255'},${r() * 0.5})`; c.beginPath(); c.arc(r() * W, cy + (r() - 0.5) * step * 2.4, r() * size * 0.09, 0, 7); c.fill(); }
  c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; c.fillRect(0, 0, edge, H); for (let i = 0; i < 160; i++) { c.beginPath(); c.arc(edge + r() * size * 0.3, cy + (r() - 0.5) * step * 2.6, r() * size * 0.08, 0, 7); c.fill(); }
  q.drawImage(chalky, 0, 0); q.restore();
  if (edge > 0 && edge < W) for (let i = 0; i < 70; i++) { q.fillStyle = `rgba(255,255,255,${Math.random() * 0.5})`; q.beginPath(); q.arc(edge + (Math.random() - 0.35) * size * 0.8, cy + (Math.random() - 0.5) * step * 2.4, Math.random() * size * 0.035, 0, 7); q.fill(); }
  if (t > 1.15) plate('Coming soon', cy + step * (lines.length / 2 + 0.55), size * 0.27, clamp((t - 1.15) / 0.2));
}
function compose(s, t) {
  q.drawImage(view.renderer.domElement, 0, 0, W, H);
  if (s.title) { title(t); return; }
  const [text, wait] = Array.isArray(s.text) ? s.text : [s.text, 0.1], a = clamp((t - wait) / 0.12), size = H > W ? W * 0.088 : H * 0.075, y = H * (H > W ? 0.2 : 0.86);
  if (s.early && t > 0.1 && t < 1.95) plate(s.early, y, size, clamp((t - 0.1) / 0.12));
  if (a > 0) plate(text, y, size, a, (1 - a) * size * 0.3);
  if (s.small && a > 0) plate(s.small, y + size * 1.35, size * 0.55, a);
}

// ---- sound: the game's own effects, plus a beat written for the trailer ----
function studio() {
  const off = new OfflineAudioContext(2, 48000 * LENGTH, 48000), fake = new Proxy(off, { get(o, k) { if (k === 'currentTime') return clock; const v = o[k]; return typeof v === 'function' ? v.bind(o) : v; } });
  const real = window.AudioContext; sound.ctx = null; sound.musicVolume = 0; window.AudioContext = function () { return fake; }; delete sound.start; sound.start(); sound.start = () => {}; window.AudioContext = real; clearInterval(sound.music.timer); sound.music = null; sound.out.gain.value = 1.15;
  return off;
}
function beat(c) {
  const out = c.createGain(), hz = (m) => 440 * 2 ** ((m - 69) / 12), lim = c.createDynamicsCompressor(); out.gain.value = 0.62; out.connect(lim).connect(c.destination);
  const note = (f, t, len, vol, type, cut) => { const o = c.createOscillator(), a = c.createGain(), b = c.createBiquadFilter(); o.type = type; o.frequency.value = f; b.type = 'lowpass'; b.frequency.value = cut; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(vol, t + 0.008); a.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(b).connect(a).connect(out); o.start(t); o.stop(t + len + 0.02); };
  const buf = c.createBuffer(1, 48000, 48000), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const hit = (t, len, vol, type, f) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain(); s.buffer = buf; b.type = type; b.frequency.value = f; a.gain.setValueAtTime(vol, t); a.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(b).connect(a).connect(out); s.start(t, (t * 0.37) % 0.5); s.stop(t + len); };
  const kick = (t) => { const o = c.createOscillator(), a = c.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.13); a.gain.setValueAtTime(0.85, t); a.gain.exponentialRampToValueAtTime(0.0001, t + 0.32); o.connect(a).connect(out); o.start(t); o.stop(t + 0.34); };
  const chords = [[57, 60, 64, 69], [53, 57, 60, 65], [48, 55, 60, 64], [55, 59, 62, 67]];
  for (let i = 0; i < LENGTH / BEAT * 2; i++) { // eighth notes
    const t = i * BEAT / 2, bar = Math.floor(t / 2), ch = chords[bar % 4], drop = t >= 10 && t < 27.5, hush = t >= 7.5 && t < 10; if (hush || t >= 28.2) continue;
    if (t >= 3.5 || i % 4 === 0) note(hz(ch[[0, 2, 1, 3, 2, 3, 1, 2][i % 8]] + 12), t, 0.5, drop ? 0.13 : 0.1, 'triangle', 3200);
    if (!drop) continue;
    if (i % 2 === 0) kick(t); if (i % 4 === 2) hit(t, 0.16, 0.34, 'bandpass', 1900); hit(t, 0.045, i % 2 ? 0.16 : 0.07, 'highpass', 7500);
    note(hz(ch[0] - 24 + (i % 8 === 7 ? 12 : 0)), t, 0.24, 0.34, 'sawtooth', 420); if (t >= 19.5 && i % 2 === 0) note(hz(ch[3] + 12), t, 0.4, 0.07, 'square', 2400);
    if (i % 8 === 0) for (const m of ch) note(hz(m), t, 1.9, 0.05, 'sawtooth', 1100);
  }
  for (let i = 0; i < 10; i++) hit(9 + i * 0.1, 0.1, 0.03 + i * 0.018, 'highpass', 3500); // a run up to the beat
  for (const m of [45, 57, 64, 69, 76]) note(hz(m), 27.5, 2.4, 0.15, 'triangle', 2600); kick(27.5); hit(27.5, 0.9, 0.2, 'highpass', 5000);
}

// ---- running it ----
export function size(w, h) {
  W = page.width = w; H = page.height = h; const r = view.renderer; r.setPixelRatio(1); r.setSize(w, h, false); view.composer?.setPixelRatio(1); view.composer?.setSize(w, h); view.camera.aspect = w / h; view.camera.updateProjectionMatrix();
  view.ptMat.uniforms.px.value = h / (2 * Math.tan((view.camera.fov * Math.PI) / 360));
}
function begin(s) {
  if (s.scene) { quiet(() => { stage({}, s.scene[0] === 'ending' ? 0.999 : 0); chalk.play(s.scene[0], () => {}); while (chalk.scene.t < s.scene[1] - 1e-6) chalk.step(1 / 60); }); } else { if (chalk.scene) quiet(() => chalk.scene.end()); s.setup(); }
}
function advance(s, t) { const dt = 1 / FPS / 2; for (let i = 0; i < 2; i++) { s.step?.(dt, t + i * dt); chalk.step(dt); clock += 0; } if (s.scene) lens(s.fov); else s.frame(clamp(t / (s.end - s.at))); }
export async function still(i, t) { const s = SHOTS[i]; begin(s); quiet(() => { for (let k = 0; k <= t * FPS; k++) advance(s, k / FPS); }); view.render(); await new Promise((r) => setTimeout(r, 120)); view.render(); compose(s, t); return page; }

export const status = { frame: 0, done: false, error: '' };
export async function film(w, h, name) {
  try {
    if (!view.composer) view.setQuality('high'); size(w, h); clock = 0; const off = studio(), video = [], audio = []; let vcfg, acfg;
    const enc = new VideoEncoder({ output: (c, m) => { vcfg ??= m?.decoderConfig; const b = new Uint8Array(c.byteLength); c.copyTo(b); video.push({ t: c.timestamp, key: c.type === 'key', b }); }, error: (e) => { status.error = String(e); } });
    enc.configure({ codec: 'avc1.640028', width: w, height: h, framerate: FPS, bitrate: 14e6, latencyMode: 'quality', avc: { format: 'avc' } });
    let on = null;
    for (let f = 0; f < LENGTH * FPS; f++) {
      const t = f / FPS, s = SHOTS.findLast((x) => t >= x.at - 1e-6); clock = t; if (s !== on) { on = s; begin(s); size(w, h); view.render(); await new Promise((r) => setTimeout(r, 150)); }
      if (f === 9 * 0 + Math.round(27.85 * FPS)) sound.scrub(true, 0, 1.5, 0.3); if (s.title && t > 27.85 && t < 28.65) sound.scrub(true, 0, t * 1.4, 0.4); else if (s.title) sound.scrub(false, 0, 0);
      advance(s, t - s.at); if (s.title && t > 27.85 && t < 28.65) sound.scrub(true, 0, t * 1.4, 0.4); view.render(); compose(s, t - s.at);
      const v = new VideoFrame(page, { timestamp: Math.round(t * 1e6), duration: Math.round(1e6 / FPS) }); enc.encode(v, { keyFrame: f % 60 === 0 }); v.close(); status.frame = f + 1;
      while (enc.encodeQueueSize > 4) await new Promise((r) => setTimeout(r, 5)); if (f % 3 === 0) await new Promise((r) => setTimeout(r, 0)); if (status.error) throw status.error;
    }
    await enc.flush(); if (chalk.scene) quiet(() => chalk.scene.end()); beat(off); const pcm = await off.startRendering(); sound.ctx = null;
    let peak = 0; for (let c = 0; c < 2; c++) for (const x of pcm.getChannelData(c)) peak = Math.max(peak, Math.abs(x)); const gain = 0.89 / peak; status.peak = peak;
    const ae = new AudioEncoder({ output: (c, m) => { acfg ??= m?.decoderConfig; const b = new Uint8Array(c.byteLength); c.copyTo(b); audio.push({ t: c.timestamp, key: true, b }); }, error: (e) => { status.error = String(e); } });
    ae.configure({ codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, bitrate: 192000 });
    for (let i = 0; i < pcm.length; i += 4800) { const n = Math.min(4800, pcm.length - i), d = new Float32Array(n * 2); for (let c = 0; c < 2; c++) { const x = pcm.getChannelData(c); for (let k = 0; k < n; k++) d[c * n + k] = x[i + k] * gain * Math.min(1, (pcm.length - i - k) / 14400); } const a = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(i / 0.048), data: d }); ae.encode(a); a.close(); }
    await ae.flush(); if (video.some((s, i) => i && s.t <= video[i - 1].t)) throw 'frames out of order';
    const out = mp4(w, h, video, new Uint8Array(vcfg.description), audio, new Uint8Array(acfg.description)); await fetch('/' + name, { method: 'POST', body: out }); status.size = out.size; status.done = true;
  } catch (e) { status.error = String(e?.stack ?? e); }
}

// ---- a small MP4 writer: one video track, one sound track, index first so it starts playing at once ----
function mp4(w, h, video, avcC, audio, asc) {
  const u8 = (...v) => new Uint8Array(v), u16 = (...v) => u8(...v.flatMap((x) => [(x >> 8) & 255, x & 255])), u32 = (...v) => u8(...v.flatMap((x) => [(x >>> 24) & 255, (x >>> 16) & 255, (x >>> 8) & 255, x & 255])), str = (s) => new TextEncoder().encode(s);
  const join = (l) => { const o = new Uint8Array(l.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of l) { o.set(x, i); i += x.length; } return o; }, big = (list) => { const o = new Uint8Array(list.length * 4), d = new DataView(o.buffer); list.forEach((v, i) => d.setUint32(i * 4, v)); return o; };
  const box = (name, ...parts) => { const b = join(parts); return join([u32(b.length + 8), str(name), b]); }, zero = (n) => new Uint8Array(n), unity = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000), ms = LENGTH * 1000;
  const all = [...video.map((s) => ({ ...s, v: 1 })), ...audio.map((s) => ({ ...s, v: 0 }))].sort((a, b) => a.t - b.t || b.v - a.v);
  const trak = (id, isV, list, offs) => {
    const scale = isV ? FPS * 512 : 48000, each = isV ? 512 : 1024;
    const entry = isV ? box('avc1', zero(6), u16(1), zero(16), u16(w, h), u32(0x480000, 0x480000, 0), u16(1), zero(32), u16(24, 0xffff), box('avcC', avcC), box('colr', str('nclx'), u16(1, 1, 1), u8(0)))
      : box('mp4a', zero(6), u16(1), zero(8), u16(2, 16, 0, 0), u32(48000 * 65536), box('esds', u32(0), u8(3, 23 + asc.length, 0, 2, 0, 4, 15 + asc.length, 64, 21, 0, 0, 0), u32(192000, 192000), u8(5, asc.length), asc, u8(6, 1, 2)));
    const stbl = box('stbl', box('stsd', u32(0, 1), entry), box('stts', u32(0, 1, list.length, each)), ...(isV ? [box('stss', u32(0, list.filter((s) => s.key).length), big(list.flatMap((s, i) => (s.key ? [i + 1] : []))))] : []), box('stsc', u32(0, 1, 1, 1, 1)), box('stsz', u32(0, 0, list.length), big(list.map((s) => s.b.length))), box('stco', u32(0, list.length), big(offs)));
    return box('trak', box('tkhd', u32(3, 0, 0, id, 0, ms, 0, 0), u16(0, 0, isV ? 0 : 0x100, 0), unity, u32(isV ? w * 65536 : 0, isV ? h * 65536 : 0)),
      box('mdia', box('mdhd', u32(0, 0, 0, scale, list.length * each), u16(0x55c4, 0)), box('hdlr', u32(0, 0), str(isV ? 'vide' : 'soun'), zero(12), str(isV ? 'Video\0' : 'Sound\0')), box('minf', isV ? box('vmhd', u32(1), zero(8)) : box('smhd', u32(0), zero(4)), box('dinf', box('dref', u32(0, 1), box('url ', u32(1)))), stbl)));
  };
  const head = box('ftyp', str('isom'), u32(512), str('isomiso2avc1mp41')), moov = (vo, ao) => box('moov', box('mvhd', u32(0, 0, 0, 1000, ms, 0x10000), u16(0x100, 0), zero(8), unity, zero(24), u32(3)), trak(1, true, video, vo), trak(2, false, audio, ao));
  let pos = head.length + moov(video.map(() => 0), audio.map(() => 0)).length + 8; const vo = [], ao = []; for (const s of all) { (s.v ? vo : ao).push(pos); pos += s.b.length; }
  const body = all.map((s) => s.b), n = body.reduce((a, b) => a + b.length, 8);
  return new Blob([head, moov(vo, ao), u32(n), str('mdat'), ...body], { type: 'video/mp4' });
}
