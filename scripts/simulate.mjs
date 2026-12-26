// A bot plays the real rules like a steady human would, and prints how the game is paced.
import { buildGym, DESK, DROPS } from '../src/gym.js';
import { UPGRADES } from '../src/economy.js';
import { Game } from '../src/game.js';

export function simulate({ aim = 0.45, slack = 1.25, log = () => {} } = {}) {
  const gym = buildGym();
  const g = new Game(gym);
  const marks = { buys: [], areas: { front: 0 }, done: {} };
  let here = 0;
  const walls = gym.path.flatMap((a) => a.panels); // in the order the rooms open
  g.emit = (t, d) => {
    if (t === 'buy') marks.buys.push([g.time, d.id, g.levels[d.id]]);
    if (t === 'unlock') marks.areas[d.area.id] = g.time;
    if (t === 'area-done') marks.done[d.area.id] = g.time;
  };
  const pass = (s) => { s *= slack; while (s > 0) { const dt = Math.min(0.1, s); g.tick(dt); s -= dt; } };
  const shop = () => {
    for (;;) {
      const n = g.nextArea(), a = n && !g.short(n) ? n : null;
      let best = null, cost = Infinity;
      for (const u of UPGRADES) if (g.price(u.id) < cost) { cost = g.price(u.id); best = u.id; }
      // Someone playing wants the new room, so once it can be opened they save for it and only buy what is cheap next to it.
      if (a && g.areaPrice(a) <= g.money) { g.unlockNext(); continue; }
      if (a && cost > a.cost * 0.1 && !g.rescue()) return;
      if (best === null || !g.buy(best)) return;
    }
  };
  let stuck = 0, looked = 0, sold = 0, slowest = [0];
  while (g.remaining > 0 && g.time < 60 * 3600 && stuck < 5) {
    // A person does not wait for a huge bag to fill: they drop their chalk off every few minutes.
    if (g.bagFull() || (g.bagValue > 0 && g.time - sold > 180)) {
      const h = gym.holds[here];
      const d = DROPS.find((q) => q.room === gym.panels[h.panel].room) ?? DESK; pass((2 * Math.hypot(h.x - d.x, h.z - d.z)) / g.stats.speed + 1);
      g.sell(); sold = g.time; shop();
    } else if (g.stats.autoSell && g.time - looked > 45) { looked = g.time; shop(); }
    let next = -1;
    for (const p of walls) {
      if (!g.unlocked[p.area] || g.areaLeft[p.area] === 0) continue;
      const h = p.holds.find((q) => g.left[q.id] > 0 && g.canReach(q));
      if (h) { next = h.id; break; }
    }
    if (next < 0) { g.sell(); shop(); stuck++; pass(1); continue; }
    stuck = 0;
    const a = gym.holds[here], b = gym.holds[next];
    pass(Math.hypot(a.x - b.x, a.z - b.z) > 3 ? Math.hypot(a.x - b.x, a.z - b.z) / g.stats.speed : aim);
    here = next;
    const near = gym.panels[b.panel].holds.filter((q) => Math.hypot(q.u - b.u, q.v - b.v) <= g.stats.radius + q.r * 0.5 && g.canReach(q)).map((q) => q.id);
    const began = g.time;
    // Humans linger until most of what is under the brush is done.
    for (let i = 0; i < 6000 && g.left[next] > 0 && !g.bagFull(); i++) { g.tick(0.05); g.brush(near, 0.05); }
    if (g.time - began > slowest[0]) slowest = [g.time - began, b.area, g.time / 60];
  }
  log(g);
  marks.slowest = slowest;
  return { g, marks };
}

if (process.argv[1]?.endsWith('simulate.mjs')) {
  const { g, marks } = simulate();
  const m = (s) => (s / 60).toFixed(1).padStart(6) + ' min';
  console.log('Finished:', g.remaining === 0, m(g.time));
  for (const [k, v] of Object.entries(marks.areas)) console.log('open', k.padEnd(9), m(v), ' done', marks.done[k] ? m(marks.done[k]) : '-');
  console.log('upgrades bought', marks.buys.length, ' longest gap', m(Math.max(...marks.buys.map((b, i) => b[0] - (marks.buys[i - 1]?.[0] ?? 0)))));
  console.log('jobs done', g.jobs, ' slowest single hold (s, area, at min):', marks.slowest.map((x) => x.toFixed(1)).join(', '));
  console.log(marks.buys.map((b) => `${(b[0] / 60).toFixed(0)}:${b[1]}${b[2]}`).join(' '));
}
