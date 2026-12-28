// The first few minutes: one lesson at a time, each finished by doing it.
export const STEPS = [
  { title: 'Walk around', text: 'Walk with W A S D and look with the mouse', done: (g, now) => now.walked >= 4 },
  { title: 'Scrub a hold', text: 'Aim at a chalky hold and hold the click', done: (g) => g.scrubbed >= 1 },
  { title: 'Keep going', text: 'Clean 10 holds. F scrubs by itself', done: (g) => g.scrubbed >= 10 },
  { title: 'Sell your chalk', text: 'Follow the green marker to get paid', done: (g) => g.sales >= 1 },
  { title: 'Spend it', text: 'Press Q to open the upgrade wall', done: (g, now) => now.shop },
];
export const lesson = (g) => (STEPS[g.tut - 1] ? { ...STEPS[g.tut - 1], at: g.tut, of: STEPS.length } : null);
// Moves on when the lesson has been done. True when it did.
export function advance(g, now) {
  const step = lesson(g);
  if (!step || !step.done(g, now)) return false;
  g.tut = step.at === step.of ? 0 : step.at + 1;
  return true;
}
