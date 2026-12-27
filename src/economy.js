// Upgrades, what they do and what they cost. Tune here, then run `npm run simulate`.
// The tools come in order. `grade` is the hardest route each one can finish as it comes; the last
// two can be made longer. The hand brush only does the lower holds.
export const TOOLS = [
  { name: 'Hand brush', power: 1, radius: 1, grade: -1, cost: 0 },
  { name: 'Stick brush', power: 1.6, radius: 1.1, grade: 0, cost: 40 },
  { name: 'Extendable brush', power: 3, radius: 1.3, grade: 1, cost: 160 },
  { name: 'Vacuum', power: 11, radius: 2.2, grade: 8, cost: 350000 },
];
export const HAND_REACH = 1.55;
export const MAX_GRADE = 14;
// How far a tool must reach to finish a route of each V-grade. The grade is that reach.
export const reachAt = (grade) => (grade < 0 ? HAND_REACH : 2 + 0.75 * grade);
export const gradeFor = (need) => Math.max(0, Math.ceil((need - 2) / 0.75));
// What to get to finish a route of this grade.
export const gearFor = (g) => (g <= 0 ? 'the stick brush' : g === 1 ? 'the extendable brush' : g < TOOLS[3].grade ? `your brush extended to V${g}` : g === TOOLS[3].grade ? 'the vacuum' : `a vacuum hose for V${g}`);

export const UPGRADES = [
  { id: 'bristles', name: 'Stiffer bristles', max: 26, base: 20, growth: 2.1, late: { from: 10, off: 0.25 }, blurb: 'Scrub 22% faster' },
  { id: 'size', name: 'Wider brush', max: 10, base: 45, growth: 3.1, blurb: 'Cover 12% more width' },
  { id: 'pay', name: 'Purer chalk', max: 18, base: 60, growth: 2.84, blurb: 'Chalk sells for 20% more' },
  { id: 'bag', name: 'Bigger chalk bag', max: 12, base: 30, growth: 2.73, blurb: 'Carry 35% more' },
  { id: 'shoes', name: 'Faster shoes', max: 8, base: 50, growth: 3.68, blurb: 'Walk 12% faster' },
  { id: 'pole', name: 'Extend the brush', max: 6, base: 320, growth: 3.3, blurb: 'Reach one grade higher and scrub 10% faster' },
  { id: 'hose', name: 'Extend the vacuum', max: 6, prices: [1.1e6, 3.74e6, 1.2716e7, 2.5e7, 5e7, 8.5e7], blurb: 'Reach one grade higher and scrub 10% faster' },
  { id: 'rhythm', name: 'Scrubbing rhythm', max: 8, base: 90, growth: 4.09, blurb: 'Combo bonus climbs 25% higher' },
  { id: 'tool', name: 'New tool', max: TOOLS.length - 1, prices: TOOLS.slice(1).map((t) => t.cost), blurb: 'A whole new way to clean' },
  { id: 'helpers', name: 'Hire a helper', max: 10, base: 1500, growth: 3.26, blurb: 'One more person cleaning with you' },
  { id: 'training', name: 'Helper training', max: 8, base: 6000, growth: 4.41, blurb: 'Helpers scrub 35% faster and hustle more' },
  { id: 'chute', name: 'Chalk chute', max: 1, base: 5e6, growth: 1, blurb: 'Chalk sells itself. No more trips' },
];
export const UPGRADE = Object.fromEntries(UPGRADES.map((u) => [u.id, u]));

// TODO(human): make this price curve your own. It works as it is: every level costs `growth` times
// the last one. `level` is how many you already own (0 for the first). Return a whole number.
export function priceFor(base, growth, level) {
  return Math.round(base * growth ** level);
}

// `late` makes an upgrade cheaper once you own `from` levels of it, about when the fourth room opens.
export const costOf = (u, level) => {
  if (u.prices) return u.prices[level];
  const p = priceFor(u.base, u.growth, level);
  return u.late && level >= u.late.from ? Math.round(p * (1 - u.late.off)) : p;
};

// Some upgrades wait for another one. Returns what to do first, or '' if it is for sale.
export function lockedBy(id, l) {
  if (id === 'pole' && l.tool < 2) return 'Get the extendable brush first';
  if (id === 'chute' && !l.chute && l.bag < UPGRADE.bag.max) return 'Max out the chalk bag first';
  if (id === 'hose' && l.tool < 3) return 'Get the vacuum first';
  if (id === 'tool' && l.tool === 2 && l.pole < UPGRADE.pole.max) return 'Fully extend your brush first';
  return '';
}
// Selling back: you get this share of what you paid. Things that others are built on have to wait.
export const RESALE = 0.8;
export function keptBy(id, l) {
  if (!l[id]) return 'Nothing to sell';
  if (id === 'bag' && l.chute) return 'Sell the chute first';
  if (id === 'pole' && l.tool > 2) return 'Sell the vacuum first';
  if (id === 'tool' && (l.tool === 3 ? l.hose : l.pole)) return 'Sell its extensions first';
  return '';
}
// The next thing to buy to reach higher.
export const nextReach = (l) => (l.tool === 2 && l.pole < UPGRADE.pole.max ? 'pole' : l.tool < 3 ? 'tool' : 'hose');

// Saves from before the tools were reordered had a pole (0 to 11), five other tools and a "vacuum" that sold chalk.
export function upgradeLevels({ vacuum = 0, tool = 0, pole = 0, ...rest }) {
  const max = UPGRADE.pole.max, last = tool >= 3 || pole >= TOOLS[3].grade;
  const now = last ? { tool: 3, pole: max, hose: Math.max(0, pole - TOOLS[3].grade) } : pole || tool > 1 ? { tool: 2, pole: Math.max(0, pole - 1), hose: 0 } : { tool: 1, pole: 0, hose: 0 };
  return { ...rest, ...now, chute: vacuum };
}

// Each finished season makes you permanently stronger and better paid.
export const SEASON_BOOST = 1.6;

export const TROPHY_PAY = 0.02; // extra pay for every achievement
export const TROPHY_CASH = 0.02; // and cash: this share of what the next room costs

export function statsFor(l, season = 1, trophies = 0) {
  const tool = TOOLS[l.tool], boost = SEASON_BOOST ** (season - 1), grade = tool.grade + (l.tool === 2 ? l.pole : l.tool === 3 ? l.hose : 0);
  return {
    tool,
    power: 1.22 ** l.bristles * tool.power * 1.1 ** (l.pole + l.hose) * boost,
    radius: 0.13 * 1.12 ** l.size * tool.radius,
    pay: 1.2 ** l.pay * boost * (1 + TROPHY_PAY * trophies),
    bag: 40 * 1.35 ** l.bag,
    speed: 4.6 * (1 + 0.12 * l.shoes),
    reach: reachAt(grade),
    grade,
    comboMax: 1.5 + 0.25 * l.rhythm,
    helpers: l.helpers,
    helperPower: 0.25 * 1.35 ** l.training,
    helperSpeed: 0.8 + 0.08 * l.training,
    autoSell: l.chute > 0,
  };
}
