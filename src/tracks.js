// The music collection. Every track is a recipe that music.js plays live. All of them stay in
// C major / A minor, so the pops from your brush always fit.
const n = { calm: [72, 74, 76, 79, 81, 84, 86, 88], low: [57, 60, 62, 64, 67, 69, 72, 74], high: [84, 86, 88, 91, 93, 96] };
export const TRACKS = [
  { id: 'open', name: 'Open gym', about: 'Warm chords and soft bells', icon: 'hold', color: 'orange', bar: 7.5, notes: n.calm, density: 0.42, voice: 'bell', pad: 'triangle', cut: 850,
    chords: [[36, 52, 55, 59, 62], [33, 52, 55, 60, 64], [41, 52, 57, 60, 64], [43, 50, 55, 59, 64], [40, 50, 55, 59, 62], [33, 52, 57, 60, 67], [38, 53, 57, 60, 64], [43, 50, 55, 60, 62]] },
  { id: 'morning', name: 'Slow morning', about: 'Mellow keys, hardly awake', icon: 'star', color: 'yellow', bar: 6.4, notes: n.low, density: 0.5, voice: 'keys', pad: 'sine', cut: 700,
    chords: [[41, 57, 60, 64, 67], [40, 55, 59, 62, 67], [38, 53, 57, 60, 64], [43, 53, 57, 59, 62]] },
  { id: 'rain', name: 'Rainy window', about: 'Rain outside, chalk inside', icon: 'sparkle', color: 'teal', bar: 9, notes: n.calm, density: 0.26, voice: 'glass', pad: 'triangle', cut: 620, rain: true,
    chords: [[33, 52, 57, 60, 64], [41, 53, 57, 60, 64], [36, 52, 55, 60, 62], [40, 52, 55, 59, 62]] },
  { id: 'kids', room: 'kids', name: 'Music box', about: 'Tiny bells for the Kids\' Room', icon: 'gift', bar: 4.8, notes: n.high, density: 0.62, voice: 'box', pad: 'sine', cut: 900,
    chords: [[48, 60, 64, 67], [43, 59, 62, 67], [45, 60, 64, 69], [41, 60, 65, 69]] },
  { id: 'training', room: 'training', name: 'Steady reps', about: 'A gentle pulse to work to', icon: 'training', bar: 5.33, notes: n.low, density: 0.5, voice: 'keys', pad: 'triangle', cut: 800, beat: 0.8,
    chords: [[33, 52, 57, 60, 64], [36, 52, 55, 60, 64], [41, 53, 57, 60, 65], [43, 50, 55, 59, 62]] },
  { id: 'mid', room: 'mid', name: 'Sunlit hall', about: 'Picked strings going round and round', icon: 'route', bar: 4.8, arp: [0, 2, 1, 3, 2, 1, 3, 2], notes: n.calm, density: 0.16, voice: 'string', pad: 'triangle', cut: 750,
    chords: [[36, 55, 60, 64, 67], [43, 55, 59, 62, 67], [33, 52, 57, 60, 64], [41, 53, 57, 60, 65]] },
  { id: 'loft', room: 'loft', name: 'Wooden beams', about: 'Lazy late-night keys and a soft beat', icon: 'door', bar: 5.6, notes: n.low, density: 0.44, voice: 'keys', pad: 'sine', cut: 650, beat: 1,
    chords: [[38, 53, 57, 60, 64], [43, 53, 57, 59, 64], [36, 52, 55, 59, 62], [33, 52, 55, 60, 64]] },
  { id: 'night', room: 'night', name: 'Blacklight', about: 'Glowing synths in the dark', icon: 'rhythm', bar: 4.36, arp: [0, 1, 2, 3, 1, 2, 3, 2], notes: n.calm, density: 0.1, voice: 'synth', pad: 'sawtooth', cut: 480, beat: 0.7,
    chords: [[33, 57, 60, 64, 69], [41, 57, 60, 65, 69], [36, 55, 60, 64, 67], [43, 55, 59, 62, 67]] },
  { id: 'garden', room: 'garden', name: 'Glasshouse', about: 'Bright plucked strings and slow sun', icon: 'sparkle', bar: 6.4, arp: [0, 2, 3, 1, 2, 3, 2, 1], notes: n.high, density: 0.2, voice: 'string', pad: 'sine', cut: 850,
    chords: [[41, 53, 60, 64, 69], [36, 52, 60, 64, 67], [38, 53, 57, 60, 65], [43, 55, 59, 62, 69]] },
  { id: 'great', room: 'great', name: 'Big air', about: 'Wide, slow strings for tall walls', icon: 'pole', bar: 10, notes: n.calm, density: 0.2, voice: 'glass', pad: 'sawtooth', cut: 560,
    chords: [[36, 48, 55, 64, 71], [41, 48, 57, 64, 69], [33, 52, 60, 67, 71], [43, 50, 59, 64, 69]] },
  { id: 'pit', room: 'pit', name: 'Deep down', about: 'Low drones from under the floor', icon: 'bag', bar: 11, notes: n.low, density: 0.18, voice: 'bell', pad: 'triangle', cut: 380,
    chords: [[33, 45, 52, 57], [31, 43, 50, 55], [29, 45, 48, 53], [31, 43, 52, 55]] },
  { id: 'cave', room: 'cave', name: 'Echo cave', about: 'Water drops and long echoes', icon: 'lock', bar: 10, notes: n.high, density: 0.14, voice: 'glass', pad: 'sine', cut: 500, drips: true,
    chords: [[33, 52, 57, 64], [41, 52, 57, 60], [38, 53, 57, 62], [40, 52, 55, 59]] },
  { id: 'tower', room: 'tower', name: 'Above the clouds', about: 'High bells over slow, open chords', icon: 'star', bar: 9, arp: [0, 1, 2, 3, 2, 3, 1, 2], notes: n.high, density: 0.2, voice: 'bell', pad: 'sawtooth', cut: 520,
    chords: [[41, 48, 57, 64, 67], [43, 50, 59, 62, 67], [36, 52, 55, 64, 67], [33, 52, 59, 60, 64]] },
];
// Tracks you own: the basic ones, plus one for every room you have opened.
export const owned = (rooms) => TRACKS.filter((t) => !t.room || rooms.includes(t.room));
// Pick what plays next: something else from your mix, with room tracks twice as likely.
export function nextTrack(current, rooms, off = [], rand = Math.random) {
  const mix = owned(rooms).filter((t) => !off.includes(t.id)), other = mix.filter((t) => t.id !== current), from = other.length ? other : mix;
  if (!from.length) return current ?? 'open';
  const bag = from.flatMap((t) => (t.room ? [t.id, t.id] : [t.id]));
  return bag[Math.floor(rand() * bag.length)];
}
