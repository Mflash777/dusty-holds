// The story, told in two short scenes. Each is a camera path (seconds, where you are, where you look),
// lines of text (from, to, words) and things that happen at a set time.
import { ENTRANCE } from './gym.js';
const X = ENTRANCE.x, count = (g) => g.gym.holds.length.toLocaleString();

export const SCENES = {
  intro: {
    time: 545, // the light: just before sunset
    length: 41,
    path: [[0, [X - 15, 3.2, 63], [X - 7, 5, 36]], [6, [X - 3, 1.9, 54], [X - 3, 3.6, 36]], [10.5, [X, 1.65, 41], [X, 1.7, 36]], [12.5, [X, 1.65, 38.6], [X - 0.1, 1.7, 30]], [16, [X - 0.15, 1.65, 32.5], [X - 3, 2, 24]], [18.5, [X - 0.6, 1.65, 29], [8, 3.4, 23]], [22.4, [X - 0.9, 1.65, 28.4], [-6, 4.5, 26]],
      [23.6, [X - 0.7, 1.65, 28.6], [X, 1.7, 36]], [26.5, [X, 1.65, 33.4], [X, 1.5, 36]], [31, [X, 1.65, 33.7], [X, 1.45, 36]], [35, [X - 0.3, 1.65, 31], [X - 8, 3, 22]], [41, [X - 1, 1.65, 29], [2, 3.2, 24]]],
    lines: (g) => g.season > 1
      ? [[0.8, 6, 'One year later. Same gym, same winter break.'], [6.6, 11.6, 'They were so happy with your work that they hired you again.'], [13, 20.5, `The note on the desk says: "All ${count(g)} again, please. Mind the doors!"`], [22.8, 25, 'Clunk.'], [25.6, 30.5, 'You did not mind the doors.'], [31, 40, 'The spare key is back in the office behind The Tower. You know what to do.']]
      : [[0.8, 6, 'December 23. The last evening before the gym shuts for winter break.'], [6.6, 11.6, 'You are the new cleaner. One quick shift, then home for the holidays.'], [13, 20.5, `The note on the desk says: "Every hold, please. All ${count(g)} of them. See you in January!"`], [22.8, 25, 'Clunk.'], [25.6, 30.5, 'The doors have locked themselves for the whole break. Nobody is coming back until January.'], [31, 36, 'There is one spare key, in the office behind The Tower. The office only opens when every single hold is clean.'], [36.5, 40.4, 'So you had better start brushing.']],
    events: [
      [9.6, (s) => s.door(1, 1.4)], [10, (s) => s.sound.creak()], ...[12.6, 13.2, 13.8, 14.4, 15, 15.6, 16.2, 17, 17.8].map((t) => [t, (s) => s.sound.step()]),
      [22.2, (s) => s.door(0, 0.28)], [22.5, (s) => { s.sound.slam(); s.flicker = 1.6; s.view.entrance.locked(true); }],
      ...[24.4, 25, 25.6].map((t) => [t, (s) => s.sound.step()]), [27.2, (s) => { s.shake = 0.5; s.sound.rattle(); }], [28.6, (s) => { s.shake = 0.7; s.sound.rattle(); }],
    ],
    start: (s) => s.view.entrance.locked(false),
  },
  ending: {
    time: 1177, // sunrise
    length: 34,
    path: [[0, [X, 1.65, 33.2], [X, 1.4, 36]], [3, [X, 1.65, 33.6], [X, 1.4, 36]], [6, [X, 1.65, 34.4], [X, 1.8, 42]], [11, [X, 1.65, 41], [X + 4, 2.6, 60]], [15.5, [X, 1.65, 46.5], [X + 20, 6, 62]], [20, [X - 0.5, 1.8, 49], [X + 26, 7.5, 64]], [25, [X - 5, 6, 58], [X - 4, 5, 36]], [34, [X - 13, 10, 68], [X - 7, 5, 36]]],
    lines: (g) => [[0.6, 3.6, 'The key fits.'], [6.4, 11, 'Cold air. Snow. The sun coming up.'], [12.5, 18.5, `${count(g)} holds, and every one of them is clean.`], [20, 25.5, 'They are going to be very surprised in January.'], [27, 33, 'You are free.']],
    events: [[1.4, (s) => { s.sound.click(); s.view.entrance.locked(false); }], [3.2, (s) => { s.door(1, 2.2); s.sound.creak(); }], ...[6.6, 7.3, 8, 8.7, 9.4, 10.1, 10.8, 11.6, 12.4, 13.2, 14, 14.8].map((t) => [t, (s) => s.sound.snow()]), [15.6, (s) => s.sound.big()], [27, (s) => s.sound.route(true)]],
  },
};

const ease = (t) => t * t * (3 - 2 * t);
// Smooth path through the points: no jerks at a stop, no overshoot.
export function along(path, t, stills = false) {
  let i = 0; while (i < path.length - 2 && t >= path[i + 1][0]) i++;
  const [a, b] = [path[i], path[i + 1]], n = path.length, k = stills ? 0 : Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))), len = b[0] - a[0];
  const speed = (j, w, c) => { if (j <= 0 || j >= n - 1) return 0; const d0 = (path[j][w][c] - path[j - 1][w][c]) / (path[j][0] - path[j - 1][0]), d1 = (path[j + 1][w][c] - path[j][w][c]) / (path[j + 1][0] - path[j][0]); return d0 * d1 <= 0 ? 0 : (2 * d0 * d1) / (d0 + d1); };
  const at = (w) => [0, 1, 2].map((c) => { const p = a[w][c], q = b[w][c], m = speed(i, w, c) * len, o = speed(i + 1, w, c) * len, k2 = k * k, k3 = k2 * k; return p * (2 * k3 - 3 * k2 + 1) + m * (k3 - 2 * k2 + k) + q * (3 * k2 - 2 * k3) + o * (k3 - k2); });
  return { eye: at(1), look: at(2) };
}

export class Scene {
  constructor(name, { view, sound, game, say, done, stills }) {
    Object.assign(this, { name, view, sound, game, say, done, stills, t: 0, next: 0, flicker: 0, shake: 0, swing: null, over: false, ...SCENES[name] });
    this.text = this.lines(game); view.entrance.outside.visible = true; view.entrance.set(0); view.hideTool(); this.start?.(this); this.step(0);
  }
  door(to, time) { this.swing = { from: this.view.entrance.open, to, time, t: 0 }; }
  step(dt) {
    if (this.over) return;
    this.t += dt; const { view, t } = this;
    while (this.next < this.events.length && this.events[this.next][0] <= t) this.events[this.next++][1](this);
    if (this.swing) { const s = this.swing; s.t = Math.min(s.time, s.t + dt); this.now = s.from + (s.to - s.from) * ease(s.t / s.time); if (s.t >= s.time) this.swing = null; }
    this.shake = Math.max(0, this.shake - dt); this.flicker = Math.max(0, this.flicker - dt);
    view.entrance.set(this.now ?? 0, this.shake ? Math.sin(t * 55) * 0.012 : 0); view.dim = this.flicker && Math.sin(t * 37) + Math.sin(t * 23) > 0.1 ? 0.25 : 1;
    const { eye, look } = along(this.path, t, this.stills); view.camera.position.set(...eye); view.camera.lookAt(...look); view.camera.updateMatrixWorld();
    const line = this.text.find(([a, b]) => t >= a && t < b); this.say(line?.[2] ?? '', Math.min(1, Math.max(t < 1 ? 1 - t : 0, (t - this.length + 1) / 1)));
    if (t >= this.length) this.end();
  }
  end() { if (this.over) return; this.over = true; const e = this.view.entrance; this.view.dim = 1; e.outside.visible = false; e.set(0); e.locked(true); this.done(); }
}
