// The gym's clock. Ten minutes of day, then ten of night, for ever. It runs on the saved play time,
// so you come back to the same time of day you left.
export const DAY = 600;
const HEAD_START = 40; // a new game opens just after sunrise, in full light

const ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function daylight(time) {
  const a = ((time + HEAD_START) / DAY) * Math.PI, height = Math.sin(a), x = Math.cos(a), y = height * 0.8, z = 0.5, n = Math.hypot(x, y, z);
  // day: 1 in daylight, 0 at night, about a minute to change over. dusk: how red the sky is.
  return { day: ease(-0.16, 0.16, height), dusk: Math.exp(-((height / 0.17) ** 2)), sun: [x / n, y / n, z / n] };
}
