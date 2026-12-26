// Writes ready-made saves to test-saves/, for trying the late game without playing up to it.
// In the game: start screen, pick an empty file, load one of these.
import { mkdirSync, writeFileSync } from 'node:fs';
import { buildGym } from '../src/gym.js';
import { Game } from '../src/game.js';
import { UPGRADES } from '../src/economy.js';
import { pack, unpack } from '../src/players.js';
const gym = buildGym(), last = gym.areas.findIndex((a) => a.id === 'tower');
const ids = (a) => gym.areas[a].panels.flatMap((p) => p.holds.map((h) => h.id));
function make(file, hose, keep, tweak) {
  const g = new Game(gym); g.unlocked.fill(true); g.unlocked[last] = keep !== null; g.intro = 1; g.sales = 1; g.time = 340 * 60;
  for (const u of UPGRADES) g.levels[u.id] = Math.min(u.max ?? 20, keep === null ? { bristles: 20, bag: 12, hose }[u.id] ?? 9 : 99);
  Object.assign(g.levels, { tool: 3, pole: 6, hose, helpers: keep === null ? 9 : 0 }); // helpers would finish the last holds before you got there
  for (let a = 0; a < gym.areas.length; a++) if (a !== last) g.brush(ids(a), 1, 1e9, true);
  if (keep !== null) { const left = new Set(ids(last).filter((id) => gym.holds[id].need < 2.2).slice(0, keep)); g.brush(ids(last).filter((id) => !left.has(id)), 1, 1e9, true); }
  while (g.job() && g.job().now(g) >= g.job().goal) g.jobs++;
  g.money = 9e7; tweak?.(g);
  const text = pack('test', g.save()), check = new Game(gym); if (!check.load(unpack(text))) throw new Error(file);
  mkdirSync('test-saves', { recursive: true }); writeFileSync(`test-saves/${file}.json`, text); console.log(file, check.remaining, 'holds left', check.unlocked[last] ? 'Tower open' : 'Tower closed', check.job()?.text);
}
make('at-the-tower-door', 3, null);
make('five-holds-from-freedom', 6, 5);
