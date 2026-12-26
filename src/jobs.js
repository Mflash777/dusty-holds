// The manager's job list. Done in order; `now` reads progress from the game, `pay` is cash,
// `icon` is a picture from icons.js.
import { AREAS } from './gym.js';

const at = (g, id) => g.gym.areas.findIndex((a) => a.id === id);
const size = Object.fromEntries(AREAS.map((a) => [a.id, a.count]));
const finish = (id, text, pay) => ({ of: id, text, goal: size[id], now: (g) => size[id] - g.areaLeft[at(g, id)], pay, icon: 'sparkle' });
// Opening a room pays back a fifth of its price, so this follows the prices in gym.js.
const open = (id, text, pay = AREAS.find((a) => a.id === id).cost / 5) => ({ of: id, text, goal: 1, now: (g) => (g.unlocked[at(g, id)] ? 1 : 0), pay, icon: 'door' });
const has = (id, goal, text, pay, icon = id) => ({ text, goal, now: (g) => g.levels[id], pay, icon });
const brush = (goal, text, pay) => ({ text, goal, now: (g) => g.scrubbed, pay, icon: 'hold' });
const combo = (goal, pay) => ({ text: `Hit a ${goal}-hold combo`, goal, now: (g) => g.best, pay, icon: 'rhythm' });
const routes = (goal, text, pay) => ({ text, goal, now: (g) => g.routes, pay, icon: 'route' });
export const JOBS = [
  brush(10, 'Brush your first 10 holds', 10),
  { text: 'Sell chalk at the front desk or a chalk drop', goal: 1, now: (g) => g.sales, pay: 10, icon: 'bag' },
  has('bristles', 1, 'Buy stiffer bristles', 20),
  combo(15, 40),
  has('tool', 1, 'Get the stick brush for the V0 tops', 30, 'tool1'),
  routes(1, 'Clean one whole route', 60),
  has('tool', 2, 'Get the extendable brush', 100, 'tool2'),
  open('kids', 'Open the Kids\' Room'),
  routes(10, 'Clean 10 routes', 600),
  has('pole', 1, 'Extend your brush to reach V2', 700),
  { text: 'Find a golden hold', goal: 1, now: (g) => g.golds, pay: 800, icon: 'star' },
  open('training', 'Open the Training Room'),
  brush(800, 'Brush 800 holds', 2500),
  combo(50, 3000),
  has('helpers', 1, 'Hire your first helper', 3500),
  { text: 'Find 3 lost items', goal: 3, now: (g) => g.gear.length, pay: 4000, icon: 'gift' },
  open('mid', 'Open the Boulder Hall'),
  routes(60, 'Clean 60 routes', 12000),
  has('pole', 4, 'Extend your brush to reach V5', 15000),
  open('loft', 'Climb the stairs to The Loft'),
  brush(3000, 'Brush 3,000 holds', 40000),
  has('helpers', 3, 'Run a crew of 3 helpers', 50000),
  open('night', 'Open the Night Room'),
  { text: 'Upgrade your chalk bag 9 times', goal: 9, now: (g) => (g.levels.chute ? 9 : g.levels.bag), pay: 90000, icon: 'bag' }, // the chute comes much later
  combo(120, 1e5),
  finish('night', 'Light up the whole Night Room', 2e5),
  open('garden', 'Open The Greenhouse'),
  open('great', 'Open The Great Hall'),
  has('tool', 3, 'Get the vacuum', 4.5e5, 'tool3'),
  finish('garden', 'Clean The Greenhouse, leaf to root', 5e5),
  routes(300, 'Clean 300 routes', 7e5),
  open('pit', 'Head down to The Pit'),
  has('hose', 1, 'Extend the vacuum to reach V9', 2e6),
  open('cave', 'Enter The Cave'),
  has('hose', 3, 'Extend the vacuum to reach V11', 4e6),
  open('tower', 'Open The Tower, the hardest room'),
  { ...has('hose', 6, 'Extend the vacuum all the way to V14', 4e7), of: 'tower' },
  finish('tower', 'Clean The Tower from top to bottom', 1e8),
  { text: 'Find all 22 lost items', goal: 22, now: (g) => g.gear.length, pay: 5e7, icon: 'gift' },
  { text: 'Clean the entire gym', goal: 1, now: (g) => (g.remaining === 0 ? 1 : 0), pay: 1e8, icon: 'sparkle' },
  { text: 'Start a new season', goal: 2, now: (g) => g.season, pay: 100, icon: 'star' },
];
// A room added in an update brings new jobs. Go back for the ones you missed, but never pay a job twice:
// `paid` is how far you had got, and `owed` lists the new jobs before that point.
export function jobAfterUpdate({ jobs, paid = 0, owed = [] }, rooms) {
  const fresh = (j) => !!j.of && !rooms.includes(j.of), old = JOBS.filter((j) => !fresh(j)), now = (i) => (i < old.length ? JOBS.indexOf(old[i]) : JOBS.length);
  const reached = now(Math.max(jobs, paid)), due = [...owed.filter((i) => i >= jobs).map(now), ...JOBS.flatMap((j, i) => (fresh(j) && i < reached ? [i] : []))].sort((a, b) => a - b);
  return { jobs: due[0] ?? reached, paid: reached, owed: due };
}
