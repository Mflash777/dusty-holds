// Plays the tracks: slow chords, a wandering melody, and per-track touches like rain or a soft beat.
import { TRACKS } from './tracks.js';

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
const FADE = 5, TURN = 170; // seconds to blend two tracks, and how long each one plays

export class Music {
  // next() returns the id to play; changed(id) is called whenever the track changes.
  constructor(ctx, noise, volume, next, changed) {
    const c = this.ctx = ctx;
    Object.assign(this, { noise, next, changed });
    this.out = c.createGain(); this.out.gain.value = 0; this.out.connect(c.destination);
    const len = c.sampleRate * 3.5, buf = c.createBuffer(2, len, c.sampleRate); // echo made from fading noise
    for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); let low = 0; for (let i = 0; i < len; i++) { low += (Math.random() * 2 - 1 - low) * 0.25; d[i] = low * (1 - i / len) ** 2.6; } }
    this.hall = c.createConvolver(); this.hall.buffer = buf; this.hall.connect(this.out);
    this.setVolume(volume, 4);
    this.play(next(null), true);
    this.timer = setInterval(() => this.plan(), 1000);
  }
  setVolume(v, fade = 0.2) { this.out.gain.setTargetAtTime(v * v * 1.8, this.ctx.currentTime, fade / 3); }
  play(id, first = false) {
    const t = TRACKS.find((q) => q.id === id) ?? TRACKS[0], c = this.ctx, now = c.currentTime;
    if (this.now) {
      const old = this.now; old.dry.gain.setTargetAtTime(0, now, FADE / 4); old.wet.gain.setTargetAtTime(0, now, FADE / 4);
      setTimeout(() => { for (const s of old.loops) s.stop(); old.dry.disconnect(); old.wet.disconnect(); }, (FADE + 4) * 1000);
    }
    const dry = c.createGain(), wet = c.createGain(), warm = c.createBiquadFilter();
    dry.connect(this.out); wet.connect(this.hall); warm.type = 'lowpass'; warm.frequency.value = t.cut; warm.connect(dry); warm.connect(wet);
    for (const g of [dry, wet]) { g.gain.value = 0; g.gain.setTargetAtTime(1, now, first ? 0.5 : FADE / 4); }
    this.now = { t, dry, wet, warm, bar: 0, next: now + 0.3, step: 3, since: now, loops: [] };
    if (t.rain) { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 0.3; g.gain.value = 0.02; s.connect(f).connect(g).connect(dry); s.start(); this.now.loops.push(s); }
    this.plan();
    if (!first) this.changed(t.id);
  }
  get id() { return this.now.t.id; }
  plan() {
    const time = this.ctx.currentTime;
    if (time - this.now.since > TURN) { const id = this.next(this.id); if (id !== this.id) { this.play(id); return; } this.now.since = time; }
    if (time > this.now.next) this.now.next = time + 0.1; // the tab was asleep
    while (this.now.next < time + 2.5) { this.playBar(this.now, this.now.next); this.now.next += this.now.t.bar; }
  }
  note(f, at, attack, hold, release, vol, type, to) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(), end = at + attack + hold;
    o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + attack);
    g.gain.setValueAtTime(vol, end); g.gain.exponentialRampToValueAtTime(0.0001, end + release);
    o.connect(g); for (const t of [].concat(to)) g.connect(t);
    o.start(at); o.stop(end + release + 0.05);
    return o;
  }
  voice(m, kind, midi, at, v) {
    const f = hz(midi), both = [m.dry, m.wet];
    if (kind === 'bell') { this.note(f, at, 0.012, 0, 1.9, v, 'sine', both); this.note(f * 3, at, 0.004, 0, 0.35, v * 0.18, 'sine', both); }
    if (kind === 'box') { this.note(f, at, 0.003, 0, 1.1, v * 0.8, 'sine', both); this.note(f * 4, at, 0.002, 0, 0.18, v * 0.2, 'sine', both); }
    if (kind === 'keys') { this.note(f, at, 0.012, 0.05, 1.6, v * 1.5, 'sine', both); this.note(f * 2, at, 0.008, 0, 0.6, v * 0.35, 'sine', both); this.note(f, at, 0.01, 0, 0.8, v, 'triangle', m.warm); }
    if (kind === 'string') { this.note(f, at, 0.005, 0, 1.1, v * 1.7, 'triangle', [m.warm, m.dry]); this.note(f * 2, at, 0.003, 0, 0.3, v * 0.25, 'sine', both); }
    if (kind === 'glass') this.note(f, at, 0.35, 0.3, 2.8, v * 0.75, 'sine', both);
    if (kind === 'synth') this.note(f, at, 0.01, 0.05, 0.5, v * 1.8, 'sawtooth', m.warm);
  }
  playBar(m, at) {
    const { t } = m, [bass, ...pad] = t.chords[m.bar++ % t.chords.length], b = t.bar, soft = t.pad === 'sawtooth' ? 0.4 : t.pad === 'sine' ? 1.3 : 1, rnd = Math.random;
    this.note(hz(bass), at, b * 0.12, b * 0.5, b * 0.5, 0.1, 'sine', m.warm);
    if (bass < 34) this.note(hz(bass + 12), at, b * 0.12, b * 0.5, b * 0.5, 0.045, 'sine', m.warm); // small speakers miss the lowest notes
    for (const k of pad) for (const cents of [-5, 5]) this.note(hz(k), at, b * 0.34, b * 0.34, b * 0.6, 0.028 * soft, t.pad, m.warm).detune.value = cents;
    for (let i = 0; i < 8; i++) {
      const when = at + (i * b) / 8 + rnd() * 0.02;
      if (t.arp) this.voice(m, t.voice, pad[t.arp[i] % pad.length] + 12, when, 0.02 + rnd() * 0.01);
      if (t.beat) {
        if (i % 4 === 0) this.note(82, when, 0.004, 0, 0.22, 0.13 * t.beat, 'sine', m.dry).frequency.exponentialRampToValueAtTime(44, when + 0.16);
        if (i % 2) this.tick(m, when, 0.018 * t.beat);
      }
      if (t.drips && rnd() < 0.2) this.note(900 + rnd() * 900, when + rnd(), 0.003, 0, 0.09, 0.05, 'sine', m.wet).frequency.exponentialRampToValueAtTime(2400, when + rnd() + 1.1);
      if (rnd() > t.density) continue;
      // The melody wanders a step or two at a time and often rests.
      m.step = Math.max(0, Math.min(t.notes.length - 1, m.step + Math.round(rnd() * 4 - 2)));
      this.voice(m, t.arp ? 'bell' : t.voice, t.notes[m.step], when, 0.026 + rnd() * 0.028);
    }
  }
  tick(m, at, vol) {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; f.type = 'highpass'; f.frequency.value = 6500; g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.06);
    s.connect(f).connect(g).connect(m.dry); s.start(at, Math.random()); s.stop(at + 0.07);
  }
}
