// All sound is made in code; there are no audio files.
import { Music } from './music.js';

export class Sound {
  constructor() { this.volume = 0.7; this.musicVolume = 0.5; this.nextTrack = () => 'open'; this.onTrack = () => {}; }
  sleep(hidden) { if (this.ctx) hidden ? this.ctx.suspend() : this.ctx.resume(); }
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const c = this.ctx = new AudioContext();
    this.out = c.createGain(); this.out.gain.value = this.volume; this.out.connect(c.destination);
    const buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;
    const loop = (type, f, q) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = buf; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(this.out); s.start(); return { b, g }; };
    this.scrubLoop = loop('bandpass', 2600, 0.8);
    this.body = loop('bandpass', 420, 0.9); // the soft woody part of each stroke
    this.room = loop('lowpass', 170, 0.4); this.room.g.gain.value = 0.05;
    this.music = new Music(c, buf, this.musicVolume, this.nextTrack, this.onTrack);
  }
  setVolume(v) { this.volume = v; if (this.out) this.out.gain.value = v; }
  setMusic(v) { this.musicVolume = v; this.music?.setVolume(v); }
  // Bristle strokes back and forth. The pitch rises as the hold under the brush comes clean.
  scrub(on, tier, t, clean = 0) {
    if (!this.ctx) return;
    const beat = tier === 3 ? 40 : tier ? 17 : 22, n = Math.floor((t * beat) / Math.PI); if (n !== this.nth) { this.nth = n; this.vary = 0.88 + Math.random() * 0.24; } // no two strokes sound quite the same
    const now = this.ctx.currentTime, stroke = Math.sin(t * beat), hand = tier < 3, wob = hand ? 0.25 + 0.75 * Math.abs(stroke) : 0.85 + 0.15 * stroke;
    this.scrubLoop.g.gain.setTargetAtTime(on ? [0.2, 0.2, 0.2, 0.16][tier] * wob * this.vary : 0, now, 0.012);
    this.scrubLoop.b.frequency.setTargetAtTime([2700, 2200, 1900, 700][tier] * (0.85 + clean * 0.6) * (hand ? this.vary : 1) * (hand ? 1 + 0.22 * Math.sign(stroke) : 1), now, 0.02);
    this.body.g.gain.setTargetAtTime(on ? (hand ? 0.1 * Math.abs(stroke) : 0.2) : 0, now, 0.015);
  }
  tone(f, at, len, vol, type = 'sine', to = f) {
    if (!this.ctx) return;
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(this.out); o.start(t); o.stop(t + len + 0.02);
  }
  thud(f, len, vol) {
    if (!this.ctx) return;
    const c = this.ctx, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime;
    s.buffer = this.noise; b.type = 'lowpass'; b.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(b).connect(g).connect(this.out); s.start(t, Math.random()); s.stop(t + len);
  }
  // A round pop with a puff of chalk and a little shine on top. Combos climb the scale.
  // Big holds sound deeper, and the vacuum swallows the last of the chalk with a gulp.
  pop(combo, size = 0.15, tier = 0) {
    const now = performance.now(); if (now - (this.lastPop ?? 0) < 28) return; this.lastPop = now;
    const f = 261.63 * 2 ** ([0, 2, 4, 7, 9][combo % 5] / 12 + Math.min(2, Math.floor(combo / 5) * 0.25 | 0)) * (0.99 + Math.random() * 0.02), low = 0.6 * Math.max(0.7, Math.min(1.15, 1.25 - size));
    if (tier === 3) this.tone(190, 0, 0.11, 0.1, 'sine', 620);
    this.tone(f * low, 0, 0.09, 0.2 + Math.min(0.12, size * 0.4), 'sine', f * low * 2);
    this.tone(f * 2, 0.03, 0.34, 0.07); this.tone(f * 4, 0.05, 0.22, 0.022);
    this.thud(3800, 0.13, 0.1 + Math.min(0.12, size * 0.4));
  }
  // A whole route: the pops you just heard, run up to the top.
  route(flash) { [523, 587, 659, 784, 880, 1047].forEach((f, i) => { this.tone(f, i * 0.07, 0.6, 0.085, 'triangle'); this.tone(f * 2, i * 0.07 + 0.02, 0.5, 0.03); }); if (flash) [1319, 1568, 2093].forEach((f, i) => this.tone(f, 0.46 + i * 0.07, 0.8, 0.06)); }
  trophy() { [392, 523, 659, 1047].forEach((f, i) => this.tone(f, i * 0.09, 0.7, 0.08, 'triangle')); }
  // A quarter of a room: a short climb that is not finished yet. A whole room: the full tune, with a soft chord under it.
  mark(n) { [523, 659, 784, 988].slice(0, n + 1).forEach((f, i) => { this.tone(f, i * 0.11, 0.7, 0.085, 'triangle'); this.tone(f * 2, i * 0.11 + 0.02, 0.5, 0.025); }); }
  spotless() { [131, 196, 262, 330].forEach((f) => this.tone(f, 0, 3.2, 0.07)); [523, 659, 784, 1047, 784, 1047, 1319, 1568].forEach((f, i) => { this.tone(f, 0.12 + i * 0.13, 0.9, 0.085, 'triangle'); this.tone(f * 2, 0.14 + i * 0.13, 0.7, 0.025); }); }
  step() { this.thud(260, 0.09, 0.14); }
  sell() { [880, 1175, 1568].forEach((f, i) => this.tone(f, i * 0.06, 0.25, 0.09, 'triangle')); this.thud(900, 0.25, 0.12); }
  buy() { [440, 660].forEach((f, i) => this.tone(f, i * 0.07, 0.2, 0.1, 'triangle')); }
  big() { [392, 523, 659, 784, 1047].forEach((f, i) => this.tone(f, i * 0.1, 0.55, 0.1, 'triangle')); }
  gold() { [1047, 1319, 1568, 2093].forEach((f, i) => this.tone(f, i * 0.045, 0.4, 0.08)); }
  silver() { [1047, 1319, 1568].forEach((f, i) => this.tone(f, i * 0.05, 0.32, 0.06)); }
  slam() { this.thud(220, 0.9, 1); this.thud(1400, 0.16, 0.5); this.tone(70, 0, 0.6, 0.4, 'sine', 38); this.tone(210, 0.28, 0.1, 0.12, 'square', 160); }
  creak() { for (let i = 0; i < 9; i++) this.tone(150 + i * 9, i * 0.09, 0.12, 0.018, 'sawtooth', 130 + i * 12); this.thud(500, 0.5, 0.08); }
  rattle() { [0, 0.1, 0.2, 0.32].forEach((t) => this.tone(190, t, 0.07, 0.09, 'square', 120)); this.thud(900, 0.4, 0.25); }
  click() { this.tone(1500, 0, 0.04, 0.1, 'square', 900); this.tone(700, 0.16, 0.07, 0.14, 'square', 420); this.thud(1800, 0.1, 0.2); }
  snow() { this.thud(2600, 0.16, 0.09); this.thud(700, 0.1, 0.1); }
  no() { this.tone(170, 0, 0.14, 0.1, 'square', 130); }
}
