import { JOBS } from '../src/jobs.js';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { HALL, DESK, DROPS, canSell, buildGym, roomAt, groundY, ROOM, ROOMS, DOORS, doorInto, KINDS, relief, wallNormal, hitWall, keepOut } from '../src/gym.js';
import { UPGRADES, TOOLS, costOf, statsFor, reachAt, upgradeLevels, MAX_GRADE } from '../src/economy.js';
import { ACHIEVEMENTS } from '../src/achievements.js';
import { TRACKS, owned, nextTrack } from '../src/tracks.js';
import { icon } from '../src/icons.js';
import { daylight, DAY } from '../src/daylight.js';
import { WINDOWS, SKYLIGHTS, wallOf } from '../src/sky.js';
import { Players, SLOTS, OLD_SAVE, describe, pack, unpack } from '../src/players.js';
import { SCENES, along } from '../src/story.js';
import { collide } from '../src/body.js';
import { Game, STRETCH, GOLD_BONUS, SILVER_BONUS } from '../src/game.js';
import { simulate } from '../scripts/simulate.mjs';

const gym = buildGym();
const wipe = (g, area) => g.brush(gym.areas[area].panels.flatMap((p) => p.holds.map((h) => h.id)), 1, 1e9, true);

test('15,000 holds, the same every time', () => {
  assert.equal(gym.holds.length, 15000);
  assert.deepEqual(buildGym().holds[7777], gym.holds[7777]);
  assert.equal(new Set(gym.holds.filter((h) => h.gear >= 0).map((h) => h.gear)).size, 22);
});
test('every hold is above the mats and reachable with the longest vacuum', () => {
  const reach = statsFor(Object.fromEntries(UPGRADES.map((u) => [u.id, u.max]))).reach;
  for (const h of gym.holds) { const p = gym.panels[h.panel]; assert.ok(h.y - p.y > 0.2, `hold ${h.id} y ${h.y}`); assert.equal(roomAt(h.x, h.z).id, p.room); assert.ok(h.need < reach, `hold ${h.id} needs ${h.need}`); }
});
test('price curve only climbs, in whole numbers', () => {
  for (const u of UPGRADES) for (let l = 0; l < u.max; l++) {
    const p = costOf(u, l);
    assert.ok(Number.isInteger(p) && p > 0);
    if (l) assert.ok(p > costOf(u, l - 1), `${u.id} ${l}`);
  }
});
test('first hold takes about 2 seconds or more, bag fills and blocks, selling pays', () => {
  const g = new Game(gym);
  const id = gym.areas[0].panels[0].holds.find((h) => h.kind === 0 && !h.gold && !h.silver && h.gear < 0).id;
  g.brush([id], 1.9); assert.ok(g.left[id] > 0);
  g.brush([id], 0.2); assert.equal(g.left[id], 0);
  assert.equal(g.money, 0); assert.ok(g.sell() > 0); assert.ok(g.money > 0);
  g.bag = g.stats.bag;
  assert.equal(g.brush([id + 1], 100), 'full'); assert.ok(g.left[id + 1] > 0);
});
test('locked areas cannot be cleaned', () => {
  const g = new Game(gym); wipe(g, 3); assert.equal(g.remaining, 15000);
});
test('broke with nothing left to clean: a longer reach, then next area, is free', () => {
  const g = new Game(gym);
  const reachable = gym.areas[0].panels.flatMap((p) => p.holds).filter((h) => g.canReach(h)).map((h) => h.id);
  assert.ok(reachable.length > 300 && reachable.length < 700);
  g.brush(reachable, 1, 1e9, true); g.money = 0;
  assert.equal(g.price('tool'), 0); assert.ok(g.buy('tool')); 
  wipe(g, 0); g.money = 0;
  assert.ok(g.unlockNext()); assert.ok(g.unlocked[1]);
});
test('save and load round trip; damaged saves are refused', () => {
  const g = new Game(gym); wipe(g, 0); g.money = 1e4; g.buy('bristles'); g.unlockNext();
  const h = new Game(gym); assert.ok(h.load(g.save()));
  assert.deepEqual([h.remaining, h.money, h.levels, h.unlocked, h.gear, h.areaLeft], [g.remaining, g.money, g.levels, g.unlocked, g.gear, g.areaLeft]);
  for (const bad of ['', '{', 'null', '{"v":1}', g.save().replace('"v":6', '"v":99'), g.save().replace(/"money":[\d.e+]+/, '"money":null')]) {
    const f = new Game(gym); assert.equal(f.load(bad), false); assert.equal(f.remaining, 15000);
  }
});
test('new season resets the gym and keeps a permanent boost', () => {
  const g = new Game(gym); assert.equal(g.newSeason(), false);
  g.unlocked.fill(true); for (let a = 0; a < gym.areas.length; a++) wipe(g, a);
  assert.equal(g.remaining, 0); assert.ok(g.newSeason());
  assert.equal(g.remaining, 15000); assert.ok(g.stats.power > 1.5); assert.equal(g.gear.length, 22);
  const h = new Game(gym); assert.ok(h.load(g.save())); assert.equal(h.stats.power, g.stats.power);
});
test('helpers clean on their own', () => {
  const g = new Game(gym); g.levels.helpers = 3; g.stats = statsFor(g.levels);
  for (let i = 0; i < 1200; i++) g.tick(0.05);
  assert.ok(g.remaining < 15000); assert.ok(g.money > 0);
});
test('the whole game can be finished, at the intended pace', () => {
  const { g, marks } = simulate();
  assert.equal(g.remaining, 0); 
  assert.ok(marks.buys[0][0] < 240); assert.ok(marks.areas.kids < 20 * 60); assert.ok(marks.areas.training < 60 * 60);
  assert.ok(g.time > 5 * 3600 && g.time < 9 * 3600, `${g.time / 3600} h`);
});

test('helpers walk through doors and up stairs, never through partition walls', () => {
  const g = new Game(gym); g.unlocked.fill(true); g.levels.helpers = 1; g.stats = statsFor(g.levels);
  g.tick(0.01); const w = g.helpers[0];
  for (const area of gym.areas) for (let i = 0; i < 2; i++) {
    g.release(w); w.target = area.panels.at(-1 - i).holds[0].id; w.busy = 1e9;
    let inside = false;
    for (let t = 0; t < 4000 && !w.working; t++) {
      const before = roomAt(w.x, w.z); g.tick(0.05); const after = roomAt(w.x, w.z);
      if (before !== after) { const d = DOORS.find((q) => (q.a === before.id && q.b === after.id) || (q.b === before.id && q.a === after.id)); assert.ok(d && Math.abs((d.axis === 'x' ? w.z : w.x) - d.c) < 2.5, `${before.id} to ${after.id}`); }
      inside = after.id === area.room;
    }
    assert.ok(w.working && inside, area.id); assert.equal(w.y, ROOMS.find((r) => r.id === area.room).y);
    w.working = false;
  }
});
test('stairs climb in small steps', () => {
  for (const r of ROOMS.filter((q) => q.y)) for (let x = 29; x < 45; x += 0.1) assert.ok(Math.abs(groundY(r.side * (x + 0.1), doorInto(r.id).c) - groundY(r.side * x, doorInto(r.id).c)) < 0.25);
});
test('saves from both older layouts keep money, upgrades and progress', () => {
  const base = { bits: 'f'.repeat(62) + '3' + '0'.repeat(2437), money: 77, bag: 0, bagValue: 0, time: 900, earned: 500, best: 20, golds: 1, scrubbed: 250, season: 1, jobs: 6, gear: [0], levels: { bristles: 3, size: 0, pay: 0, bag: 0, shoes: 0, pole: 2, rhythm: 0, tool: 1, helpers: 0, training: 0, vacuum: 0 } };
  for (const old of [{ ...base, v: 1, unlocked: [true, true, true, false, false, false, false] }, { ...base, v: 2, sales: 4, unlocked: [true, true, true, true, false, false, false, false, false, false] }, { ...base, v: 3, sales: 4, routes: 12, unlocked: [true, true, true, false, false, false, false, false, false] }]) {
    const g = new Game(gym); assert.ok(g.load(JSON.stringify(old)));
    assert.deepEqual([g.money, g.levels.bristles, g.unlocked.lastIndexOf(true)], [77, 3, 2]);
    assert.ok(g.remaining < 14900 && g.remaining > 14600); assert.ok(g.jobs > 1);
  }
});
test('routes are one colour each, climb from low to high, and pay when finished', () => {
  for (const q of gym.routes) {
    const hs = q.holds.map((id) => gym.holds[id]);
    assert.ok(hs.length >= 7, `${q.name} has ${hs.length}`);
    assert.ok(hs.at(-1).v > gym.panels[q.panel].h * 0.55 && hs[0].v < 1.4, `${q.name} ${hs[0].v} ${hs.at(-1).v}`);
  }
  const g = new Game(gym), q = gym.routes[0]; g.levels.chute = 1; g.stats = statsFor(g.levels);
  let paid = 0; g.emit = (t, d) => { if (t === 'route') paid = d.bonus; };
  g.brush(q.holds, 1, 1e9); assert.ok(paid > 0); assert.equal(g.routes, 1);
});
test('holds barely overlap, and there is one moon board and one kilter board', () => {
  let bad = 0;
  for (const p of gym.panels) for (let i = 0; i < p.holds.length; i++) for (let j = i + 1; j < p.holds.length; j++) { const a = p.holds[i], b = p.holds[j]; if (Math.hypot(a.u - b.u, a.v - b.v) < (a.r + b.r) * 0.6) bad++; }
  assert.ok(bad < 60, `${bad} overlaps`);
  assert.deepEqual(gym.panels.filter((p) => p.board).map((p) => p.board), ['lunar', 'glow']);
});
test('every room can only be reached once the room before it is open', () => {
  const order = [...gym.areas.map((a) => a.id), 'office']; for (const d of DOORS) assert.ok(order.indexOf(d.a) < order.indexOf(d.b));
});
test('every kind of hold has a 3D shape', () => {
  const src = readFileSync(new URL('../src/view.js', import.meta.url), 'utf8');
  for (const k of KINDS) assert.ok(new RegExp(`^  '?${k.name}'?: \\(\\) =>`, 'm').test(src), k.name);
});
test('the grade of a route is exactly the reach it needs', () => {
  for (const q of gym.routes) {
    const need = Math.max(...q.holds.map((id) => gym.holds[id].need)), [lo, hi] = gym.areas[q.area].grades;
    assert.ok(need <= reachAt(q.grade), `${q.name}: V${q.grade} tool reaches it`);
    if (q.grade > 0) assert.ok(need > reachAt(q.grade - 1), `${q.name}: a V${q.grade - 1} tool does not`);
    assert.ok(q.grade >= lo && q.grade <= hi, `${q.name} V${q.grade} in ${gym.areas[q.area].id}`);
  }
  assert.equal(Math.max(...gym.routes.map((q) => q.grade)), MAX_GRADE);
});
test('rooms get harder in order: first rooms V0 to V2, the tower last and hardest', () => {
  const g = gym.path.map((a) => { const all = gym.routes.filter((q) => q.area === a.index).map((q) => q.grade); return [Math.min(...all), Math.max(...all)]; });
  assert.deepEqual([g[0], g[1]], [[0, 2], [0, 2]]); assert.equal(gym.path.at(-1).id, 'tower'); assert.equal(gym.path[6].id, 'garden'); assert.equal(new Set(gym.path.map((a) => a.step)).size, gym.areas.length);
  for (let i = 1; i < g.length; i++) assert.ok(g[i][0] >= g[i - 1][0] && g[i][1] >= g[i - 1][1], gym.path[i].id);
});
test('a flash pays more than the same route with a break', () => {
  const q = gym.routes[0], bonus = (pause) => { const g = new Game(gym); g.stats.bag = 1e9; let b; g.emit = (t, d) => { if (t === 'route') b = d; }; g.brush(q.holds.slice(0, 4), 1, 1e9); if (pause) g.tick(4); g.brush(q.holds.slice(4), 1, 1e9); return b; };
  const a = bonus(false), b = bonus(true); assert.ok(a.flash && !b.flash); assert.ok(a.bonus > b.bonus * 1.4 && b.bonus > 0);
});
test('achievements: unique, have icons, pay more, and survive a save', () => {
  assert.equal(new Set(ACHIEVEMENTS.map((a) => a.id)).size, ACHIEVEMENTS.length); assert.ok(ACHIEVEMENTS.length >= 45);
  for (const a of ACHIEVEMENTS) assert.ok(a.icon === 'hold' || icon(a.icon) !== icon('hold'), a.icon);
  const g = new Game(gym); assert.equal(g.checkTrophies().length, 0); const pay = g.stats.pay;
  wipe(g, 0); g.tick(1); assert.ok(g.trophies.includes('room-front')); assert.ok(g.stats.pay > pay);
  const h = new Game(gym); assert.ok(h.load(g.save())); assert.deepEqual(h.trophies, g.trophies); assert.equal(h.stats.pay, g.stats.pay);
  g.unlocked.fill(true); for (let a = 1; a < gym.areas.length; a++) wipe(g, a); for (const u of UPGRADES) g.levels[u.id] = u.max; Object.assign(g, { best: 500, flashes: 50, earned: 1e9, helped: 1e4, season: 2 }); g.golds = Math.max(50, g.golds); g.silvers = Math.max(100, g.silvers); g.free = 1; g.checkTrophies();
  assert.deepEqual(ACHIEVEMENTS.filter((a) => !g.trophies.includes(a.id)).map((a) => a.id), []);
});
test('walls have real shape, and a hold sits exactly on the surface you aim at', () => {
  let shaped = 0;
  for (const p of gym.panels) { if (p.holds.some((h) => relief(p, h.u, h.v)[0] > 0.1)) shaped++; }
  assert.ok(shaped > gym.panels.length * 0.85, `${shaped} of ${gym.panels.length}`);
  for (const h of gym.holds.filter((_, i) => i % 7 === 0)) {
    const p = gym.panels[h.panel], n = wallNormal(p, h.u, h.v), o = { x: h.x + n[0] * 0.8, y: h.y + n[1] * 0.8, z: h.z + n[2] * 0.8 }, hit = hitWall(p, o, { x: -n[0], y: -n[1], z: -n[2] });
    assert.ok(hit && Math.hypot(hit.u - h.u, hit.v - h.v) < 0.12, `hold ${h.id}`);
  }
});
test('islands are closed all the way round and nobody can stand inside one', () => {
  assert.ok(gym.islands.length >= 12);
  for (const a of gym.areas) assert.ok(gym.islands.some((i) => i.room === a.room), a.id);
  for (const isle of gym.islands) {
    isle.panels.forEach((p, i) => { const q = isle.panels[(i + 1) % isle.panels.length], end = (r, s) => [r.x + r.right[0] * s * r.w / 2, r.z + r.right[2] * s * r.w / 2], a = end(p, 1), b = end(q, -1); assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.01); });
    for (let k = 0; k < 20; k++) { const free = keepOut(isle, isle.x + Math.sin(k) * 1.2, isle.z + Math.cos(k) * 1.2, 0.38); assert.ok(free); assert.equal(roomAt(free.x, free.z).id, isle.room); assert.equal(keepOut(isle, free.x + (free.x - isle.x) * 0.001, free.z + (free.z - isle.z) * 0.001, 0.37), null); }
  }
});
test('music: basic tracks from the start, one more for each room, and it moves on', () => {
  assert.equal(owned(['front']).length, 3); assert.equal(owned(gym.areas.map((a) => a.id)).length, TRACKS.length);
  for (const a of gym.areas.slice(1)) assert.ok(TRACKS.some((t) => t.room === a.id), a.id);
  for (const t of TRACKS) { if (t.arp) assert.equal(t.arp.length, 8, t.id); assert.ok(t.chords.flat().concat(t.notes, t.arp ?? [], t.bar, t.cut, t.density).every(Number.isFinite), t.id); }
  for (let i = 0; i < 40; i++) { const id = nextTrack('open', ['front', 'kids'], ['rain']); assert.ok(['morning', 'kids'].includes(id), id); }
  assert.equal(nextTrack('open', ['front'], TRACKS.map((t) => t.id)), 'open');
});
test('tools come in order: hand, stick, extendable with lengths, then the vacuum with lengths', () => {
  const g = new Game(gym), seen = [g.stats.grade]; g.money = 1e12;
  assert.equal(TOOLS[g.levels.tool].name, 'Hand brush'); assert.equal(g.buy('pole'), false); assert.equal(g.buy('hose'), false);
  // The hand brush cleans the lower part of every V0 route but cannot finish one; the stick can.
  for (const q of gym.routes.filter((k) => k.grade === 0)) { const need = q.holds.map((id) => gym.holds[id].need); assert.ok(need.some((x) => x <= g.stats.reach) && Math.max(...need) > g.stats.reach, q.name); }
  const step = (id) => { const power = g.stats.power; assert.ok(g.buy(id), id); assert.ok(g.stats.power > power); seen.push(g.stats.grade); };
  step('tool'); step('tool'); assert.equal(g.buy('tool'), false, 'the vacuum waits for a fully extended brush');
  for (let i = 0; i < 6; i++) step('pole'); step('tool'); assert.equal(TOOLS[g.levels.tool].name, 'Vacuum'); for (let i = 0; i < 6; i++) step('hose');
  assert.deepEqual(seen, [-1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
});
test('older saves never lose reach when the tools change', () => {
  for (let pole = 0; pole <= 11; pole++) for (let tool = 0; tool <= 4; tool++) {
    const l = upgradeLevels({ ...Object.fromEntries(UPGRADES.map((u) => [u.id, 0])), pole, tool, vacuum: 1 }); assert.ok(statsFor(l).grade >= pole, `${pole} ${tool}`); assert.equal(l.chute, 1); assert.ok(!('vacuum' in l));
    for (const u of UPGRADES) assert.ok(l[u.id] >= 0 && l[u.id] <= u.max, u.id);
  }
});
test('silver holds: more common than gold, worth less, and old saves still load', () => {
  const gold = gym.holds.filter((h) => h.gold), silver = gym.holds.filter((h) => h.silver);
  assert.ok(silver.length > gold.length * 1.5 && !gold.some((h) => h.silver)); assert.ok(SILVER_BONUS > 1 && SILVER_BONUS < GOLD_BONUS);
  for (const a of gym.areas) assert.ok(silver.some((h) => h.area === a.index), a.id);
  const g = new Game(gym), h = silver.find((q) => q.area === 0); g.stats.bag = 1e9; g.brush([h.id], 1, 1e9); assert.equal(g.silvers, 1); assert.equal(g.golds, 0);
  const s = JSON.parse(g.save()); delete s.silvers; const f = new Game(gym); assert.ok(f.load(JSON.stringify(s))); assert.equal(f.silvers, 0); assert.equal(f.remaining, g.remaining);
});
test('there is no way to jump', () => { assert.ok(!/vy = [1-9]/.test(readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'))); });
test('no silent refusals: pointing at any chalky hold either cleans it or says it is too high', () => {
  for (const levels of [{ tool: 0 }, { tool: 1 }, { tool: 2, pole: 2 }, { tool: 3, pole: 6, hose: 3 }, { tool: 3, pole: 6, hose: 6 }]) for (const size of [0, 10]) {
    const g = new Game(gym); Object.assign(g.levels, levels, { size }); g.stats = g.statsWith();
    for (const h of gym.holds) { const { ids, blocked } = g.under(gym.panels[h.panel], h.u, h.v); if (g.canReach(h)) assert.ok(ids.includes(h.id) || blocked, `hold ${h.id}`); else assert.ok(blocked && !ids.length, `hold ${h.id}`); if (blocked) assert.ok(!g.canReach(blocked)); }
  }
});
test('the little stretch never lets a tool finish a harder grade', () => {
  for (const q of gym.routes) assert.ok(Math.max(...q.holds.map((id) => gym.holds[id].need)) > reachAt(q.grade - 1) + STRETCH, `${q.name} V${q.grade}`);
});
test('ten minutes of day, then ten of night', () => {
  let light = 0; const flips = []; let was = null;
  for (let t = 0; t < 4 * DAY; t++) { const up = daylight(t).sun[1] > 0; if (up) light++; if (was !== null && up !== was) flips.push(t); was = up; }
  assert.equal(DAY, 600); assert.ok(Math.abs(light - 2 * DAY) <= 2); for (let i = 1; i < flips.length; i++) assert.ok(Math.abs(flips[i] - flips[i - 1] - DAY) <= 1);
  assert.equal(daylight(0).day, 1); assert.equal(daylight(DAY * 1.5).day, 0);
});
test('every room has a view out, and no climbing wall covers a window', () => {
  for (const r of ROOMS) assert.ok(r.id === 'mid' ? SKYLIGHTS.length : WINDOWS.some((w) => w[0] === r.id), r.id);
  for (const spec of WINDOWS) {
    const [id, axis, c, w, y0, y1] = spec;
    const r = ROOMS.find((q) => q.id === id), { at } = wallOf(spec);
    assert.ok(axis === 'x' ? c - w / 2 > r.z0 && c + w / 2 < r.z1 : c - w / 2 > r.x0 && c + w / 2 < r.x1, `${id} ${c} fits its wall`); assert.ok(y1 < r.ceil && y0 > r.y, id);
    for (const p of gym.panels) {
      if (p.room !== id || Math.abs((axis === 'x' ? p.x : p.z) - at) > 3.5) continue;
      const mid = axis === 'x' ? p.z : p.x, half = Math.abs(axis === 'x' ? Math.sin(p.yaw) : Math.cos(p.yaw)) * p.w / 2;
      if (Math.abs(mid - c) < half + w / 2 - 0.1) assert.ok(p.y + p.h * Math.cos(p.tilt) < y0 + 0.3, `${id} window at ${c}`);
    }
  }
});
const shelf = (m = new Map()) => ({ m, get: (k) => m.get(k) ?? null, set: (k, v) => { m.set(k, v); return true; }, del: (k) => m.delete(k) });
test('players: names, passwords, separate files, and the old save moves in', async () => {
  const g = new Game(gym); g.money = 321; const st = shelf(new Map([[OLD_SAVE, g.save()]])), p = new Players(st);
  const a = await p.add('  Ana ', 'chalk123'), b = await p.add('Bo');
  assert.ok((await p.add('ana')).error && (await p.add('  ')).error);
  assert.equal(await p.check(a.id, 'chalk123'), true); assert.equal(await p.check(a.id, 'nope'), false); assert.equal(await p.check(b.id, ''), true); assert.equal(await p.check('p99', ''), false);
  assert.ok(![...st.m.values()].some((v) => v.includes('chalk123')), 'the password itself is never stored');
  assert.equal(describe(p.best(a.id, 1)).money, 321); assert.equal(p.best(b.id, 1), null); assert.equal(st.get(OLD_SAVE), st.get(p.key(a.id, 1)));
  p.keep(b.id, SLOTS, g.save()); p.remove(a.id); assert.deepEqual(p.list().map((q) => q.name), ['Bo']); assert.equal(p.best(a.id, 1), null); assert.ok(p.best(b.id, SLOTS));
  const c = await p.add('Cy'); assert.ok(![a.id, b.id].includes(c.id)); assert.equal(p.best(c.id, 1), null, 'the old save is only handed out once');
  st.set('chalk-gym-players', '{broken'); assert.equal(p.list().length, 2);
});
test('only the window that opened a file last can save it', () => {
  const st = shelf(), one = new Players(st), two = new Players(st); one.claim('p1', 1); assert.ok(one.mine('p1', 1)); two.claim('p1', 1); assert.ok(two.mine('p1', 1) && !one.mine('p1', 1));
});
test('save files download and load again; other files are refused', () => {
  const g = new Game(gym); g.money = 55; g.brush([0, 1, 2], 1, 1e9); const back = unpack(pack('Ana', g.save())), n = new Game(gym);
  assert.ok(n.load(back)); assert.equal(n.money, 55); assert.equal(describe(back).clean, 3);
  for (const bad of ['', '{}', 'null', '[1]', '{"game":"chalk-gym"}', '{"game":"other","save":{}}']) assert.equal(unpack(bad), null);
  for (const bad of ['null', '5', '[]', '{}', '"x"']) assert.equal(new Game(gym).load(bad), false);
});
test('progress survives an update that changes the gym', () => {
  // A save from a gym with a smaller Front Room, one room that no longer exists, and no Kids' Room yet.
  const g = new Game(gym); g.money = 9000; g.levels.bristles = 4; const s = JSON.parse(g.save());
  s.layout = [['front', 400], ['sauna', 200], ['training', 400], ['mid', 1000]]; s.unlocked = [true, true, true, false]; s.bits = 'f'.repeat(50) + '0'.repeat(450); s.trophies = []; delete s.silvers; delete s.levels.hose; s.gear = [0, 2];
  const n = new Game(gym); assert.ok(n.load(JSON.stringify(s))); assert.equal(n.updated, true);
  assert.deepEqual([n.money, n.levels.bristles, n.levels.hose, n.silvers], [9000, 4, 0, 0]); assert.equal(n.areaLeft[0], gym.areas[0].count / 2);
  assert.equal(n.unlocked.lastIndexOf(true), gym.areas.findIndex((a) => a.id === 'training')); assert.deepEqual(n.gear, [0]);
  const again = new Game(gym); assert.ok(again.load(n.save())); assert.equal(again.updated, false); assert.equal(again.remaining, n.remaining);
});
test('nobody can slip past a shut door, from any side or angle', () => {
  const g = new Game(gym);
  for (const d of DOORS) for (const s of [-1, 1]) for (let o = -2.4; o <= 2.4; o += 0.6) for (let a = -1.4; a <= 1.4; a += 0.2) {
    const b = d.axis === 'x' ? { x: d.x + s * 1.5, z: d.z + o } : { x: d.x + o, z: d.z + s * 1.5 }, from = roomAt(b.x, b.z).id, f = -s * Math.cos(a) * 0.06, q = Math.sin(a) * 0.06;
    for (let i = 0; i < 250; i++) { if (d.axis === 'x') { b.x += f; b.z += q; } else { b.z += f; b.x += q; } collide(b, g); }
    assert.equal(roomAt(b.x, b.z).id, from, `${d.a} to ${d.b}, from ${from} at ${o.toFixed(1)}, angle ${a.toFixed(1)}`);
  }
});
test('the next room stays shut until 75% of the one before it is clean, however rich you are', () => {
  const g = new Game(gym); g.money = 1e12;
  for (const a of gym.path.slice(1)) {
    const b = g.before(a), ids = b.panels.flatMap((p) => p.holds.map((h) => h.id)), need = Math.ceil(b.count * 0.75); assert.equal(g.nextArea(), a);
    g.brush(ids.slice(0, need - 1), 1, 1e9, true); assert.equal(g.short(a), 1); assert.equal(g.unlockNext(), false, a.id);
    g.brush([ids[need - 1]], 1, 1e9, true); assert.equal(g.short(a), 0); assert.ok(g.unlockNext(), a.id);
  }
});
test('selling an upgrade pays back 80% of what it really cost, in a sensible order', () => {
  const g = new Game(gym); g.money = 1e9; for (const id of ['tool', 'tool', 'pole', 'pole', 'bag', 'helpers', 'helpers']) assert.ok(g.buy(id), id);
  g.tick(0.01); assert.equal(g.helpers.length, 2); const earned = g.earned, was = g.money, paid = g.spent.pole[1], reach = g.stats.reach;
  assert.equal(g.sellBack('tool'), false); assert.ok(g.sellBack('pole')); assert.equal(g.money, was + Math.floor(paid * 0.8)); assert.ok(g.stats.reach < reach); assert.equal(g.earned, earned);
  assert.ok(g.sellBack('helpers')); assert.equal(g.helpers.length, 1); assert.ok(g.sellBack('pole')); assert.ok(g.sellBack('tool')); assert.equal(g.levels.tool, 1); assert.equal(g.sellBack('chute'), false);
  const n = new Game(gym); assert.ok(n.load(g.save())); assert.equal(n.resale('bag'), g.resale('bag'));
  const s = JSON.parse(g.save()); delete s.spent; const old = new Game(gym); assert.ok(old.load(JSON.stringify(s))); assert.equal(old.resale('bag'), 24);
});
test('the chalk chute needs a full chalk bag, and one bought at the old price sells for the old price', () => {
  const g = new Game(gym), max = UPGRADES.find((u) => u.id === 'bag').max; g.money = 1e9;
  for (let i = 0; i < max; i++) { assert.equal(g.buy('chute'), false); assert.ok(g.buy('bag')); }
  assert.ok(g.buy('chute')); assert.equal(g.sellBack('bag'), false); assert.ok(g.stats.autoSell);
  const s = JSON.parse(g.save()); delete s.spent; s.levels.bag = 3; const old = new Game(gym); assert.ok(old.load(JSON.stringify(s))); assert.ok(old.stats.autoSell); assert.equal(old.resale('chute'), 32000);
});
test('nothing you were given can be sold for money', () => {
  const g = new Game(gym); g.brush(gym.holds.filter((h) => h.area === 0 && g.canReach(h)).map((h) => h.id), 1, 1e9, true); g.bag = g.bagValue = 0; g.money = 0;
  assert.equal(g.price('tool'), 0); assert.ok(g.buy('tool')); assert.equal(g.resale('tool'), 0); assert.ok(g.sellBack('tool')); assert.equal(g.money, 0);
});
test('rewards keep up with what rooms cost', () => {
  for (const a of gym.path.slice(1)) { const j = JOBS.find((q) => q.of === a.id && q.icon === 'door'); assert.equal(j.pay, a.cost / 5, a.id); }
  const g = new Game(gym), before = g.trophyPrize(); g.unlocked[gym.path[1].index] = true; assert.ok(g.trophyPrize() > before); g.unlocked.fill(true); assert.ok(g.trophyPrize() > 1e6);
});
test('a room you cleaned completely but cannot pay for takes all you have, and is never simply free', () => {
  const g = new Game(gym), kids = gym.path[1]; g.levels.tool = 1; g.stats = statsFor(g.levels);
  g.brush(gym.path[0].panels.flatMap((p) => p.holds.map((h) => h.id)), 1, 1e9, true); g.bag = g.bagValue = 0; g.money = 900;
  assert.equal(g.areaPrice(kids), 900); assert.ok(g.unlockNext()); assert.equal(g.money, 0); assert.ok(g.unlocked[kids.index]);
});
test('every room has somewhere to sell, that you can walk up to', () => {
  const g = new Game(gym); g.unlocked.fill(true); assert.ok(canSell(DESK.x, DESK.z + 2));
  assert.deepEqual([...DROPS.map((d) => d.room), 'front'].sort(), gym.areas.map((a) => a.id).sort());
  for (const d of DROPS) {
    assert.equal(roomAt(d.x, d.z).id, d.room); const b = { x: d.x + Math.sin(d.yaw) * 1.2, z: d.z + Math.cos(d.yaw) * 1.2 }, was = { ...b }; b.y = groundY(b.x, b.z); collide(b, g);
    assert.ok(Math.hypot(b.x - was.x, b.z - was.z) < 0.05, `${d.room} is blocked`); assert.ok(canSell(b.x, b.z));
    for (const q of DOORS) assert.ok(Math.hypot(d.x - q.x, d.z - q.z) > 2.9, `${d.room} blocks a door`);
  }
});
// The walls people have already brushed never change. To make the game bigger, add a new room after the last one.
const print = (room) => {
  const near = (n) => Math.round(n * 1000), a = gym.areas.find((q) => q.id === room), h = createHash('sha256');
  for (const p of gym.panels) if (p.room === room) h.update(JSON.stringify([p.x, p.y, p.z, p.w, p.h, p.yaw, p.tilt].map(near)));
  for (const q of gym.holds.slice(a.first, a.first + a.count)) h.update(JSON.stringify([q.id, q.kind, q.color, q.route, q.gold, q.silver, q.gear, ...[q.x, q.y, q.z, q.r, q.need].map(near)]));
  return h.digest('hex').slice(0, 12);
};
const WALLS = { front: '8474aabb7cc4', kids: '365dfbc325e3', training: '37f5d7f925d1', mid: '4b285090bb19', loft: 'e49f73e04394', night: '2e66fc9824f1', great: '61bced89d9cf', pit: 'c0c671174c98', cave: 'ef3214bcc97e', tower: 'bf2bfa7b5b7d' };
test('existing walls are locked: extend the game with new rooms, never by changing these', () => {
  assert.deepEqual(gym.areas.slice(0, 10).map((a) => a.id), Object.keys(WALLS));
  for (const id in WALLS) assert.equal(print(id), WALLS[id], `the walls in "${id}" changed`);
});
test('adding a room keeps every hold in the old rooms exactly as it was', () => {
  const g = new Game(gym), some = gym.holds.filter((h) => h.id % 7 === 3).map((h) => h.id); g.unlocked.fill(true); g.brush(some, 1, 1e9);
  const s = JSON.parse(g.save()), last = gym.areas.at(-1), cut = last.first / 4; assert.equal(last.first % 4, 0);
  s.layout.pop(); s.bits = s.bits.slice(0, cut); s.unlocked.pop(); // as if saved before the last room was built
  const n = new Game(gym); assert.ok(n.load(JSON.stringify(s)));
  for (const h of gym.holds) assert.equal(n.left[h.id] <= 0, h.id < last.first && h.id % 7 === 3);
  assert.equal(n.unlocked.at(-1), false); assert.ok(n.unlocked.slice(0, -1).every(Boolean));
});
test('a save from before The Tower keeps every hold, and gets the new jobs', () => {
  const g = new Game(gym); g.unlocked.fill(true); for (let a = 0; a < 9; a++) wipe(g, a); g.money = 5e8; g.levels.tool = 3; g.levels.pole = 6; g.levels.hose = 3;
  const s = JSON.parse(g.save()); s.bits = s.bits.slice(0, 3000); s.unlocked.length = 9; s.jobs = 35;
  for (const layout of [undefined, s.layout.slice(0, 9)]) { // with and without the room list, which older saves lack
    const n = new Game(gym); assert.ok(n.load(JSON.stringify({ ...s, layout }))); assert.equal(n.updated, true);
    assert.equal(n.remaining, 3000); assert.equal(n.unlocked[9], false); assert.equal(n.nextArea().id, 'garden'); assert.equal(n.money, 5e8);
    assert.match(n.job().text, /Greenhouse/); assert.ok(n.unlockNext()); assert.equal(n.nextArea().id, 'tower'); assert.ok(n.unlockNext()); assert.equal(n.price('hose') < Infinity, true);
  }
  const early = new Game(gym); assert.ok(early.load(JSON.stringify({ ...s, jobs: 4, layout: undefined }))); assert.equal(early.jobs, 4);
});
test('a save from just before The Greenhouse keeps every hold, and is never paid twice for a job', () => {
  const g = new Game(gym); g.unlocked.fill(true); for (let a = 0; a < 10; a++) wipe(g, a); Object.assign(g.levels, { tool: 3, pole: 6, hose: 6, helpers: 3, chute: 1, bristles: 1 }); g.best = 500; g.helpers = []; g.levels.helpers = 0;
  const s = JSON.parse(g.save()); s.bits = s.bits.slice(0, 3375); s.unlocked.pop(); s.layout.pop(); delete s.paid; delete s.owed; s.jobs = 35; s.money = 1e6;
  const n = new Game(gym); assert.ok(n.load(JSON.stringify(s))); assert.equal(n.remaining, 1500); assert.equal(n.nextArea().id, 'garden'); assert.match(n.job().text, /Greenhouse/);
  n.checkTrophies(true); const was = n.money; assert.ok(n.unlockNext()); n.tick(0.01); n.tick(0.01); assert.ok(Math.abs(n.money - (was - 900000 + 1.8e5)) < 1, `${n.money}`); assert.match(n.job().text, /leaf to root/);
  const again = new Game(gym); assert.ok(again.load(n.save())); assert.deepEqual([again.jobs, again.paid, again.owed], [n.jobs, n.paid, n.owed]);
});
test('the way out: every hold, then the office, then the key, then the doors', () => {
  const g = new Game(gym), events = []; g.emit = (t) => events.push(t); g.unlocked.fill(true);
  assert.equal(g.isOpen('office'), false); assert.equal(g.takeKey(), false); assert.equal(g.escape(), false);
  for (let a = 0; a < gym.areas.length; a++) wipe(g, a);
  assert.equal(g.isOpen('office'), true); assert.equal(g.escape(), false, 'not without the key'); assert.ok(g.takeKey()); assert.equal(g.takeKey(), false);
  const half = new Game(gym); assert.ok(half.load(g.save())); assert.equal(half.key, 1); assert.equal(half.free, 0);
  assert.ok(g.escape()); assert.ok(g.trophies.includes('escape')); assert.ok(g.newSeason()); assert.deepEqual([g.key, g.free, g.intro, g.isOpen('office')], [0, 0, 0, false]);
});
test('scenes: lines do not overlap, events are in order, and the camera moves smoothly', () => {
  const g = new Game(gym);
  for (const [name, c] of Object.entries(SCENES)) for (const season of [1, 2]) {
    g.season = season; const lines = c.lines(g);
    lines.forEach(([a, b, text], i) => { assert.ok(b > a && b <= c.length && (!i || a >= lines[i - 1][1]), text); assert.ok(b - a >= Math.min(1.8, text.length / 22) && b - a >= text.length / 24, `time to read: ${text}`); });
    c.events.forEach((e, i) => assert.ok(!i || e[0] >= c.events[i - 1][0], `${name} event at ${e[0]}`)); assert.equal(c.path.at(-1)[0], c.length);
    let was = along(c.path, 0).eye; for (let t = 0.05; t <= c.length; t += 0.05) { const { eye } = along(c.path, t); assert.ok(Math.hypot(...eye.map((v, k) => v - was[k])) < 0.35, `${name} jumps at ${t}`); assert.ok(eye[1] > 1.4); was = eye; }
  }
});

// ---- saves online: two computers, one account ----
function account() {
  const docs = new Map(), ears = new Set(), snap = (id) => ({ id, exists: docs.has(id), data: () => docs.get(id), metadata: { fromCache: false } });
  const tell = () => ears.forEach((f) => f({ docs: [...docs.keys()].map(snap), metadata: { fromCache: false } }));
  return { docs, down: false, computer() { const box = this; let on = null; return {
    sleep() { ears.delete(on); }, wake() { ears.add(on); tell(); },
    onSnapshot(f) { on = f; ears.add(f); tell(); },
    doc: (id) => { const go = async (fn) => { await null; if (box.down) throw { code: 'unavailable' }; return fn(); }; return { get: () => go(() => snap(id)), set: (d) => go(() => { docs.set(id, { ...d }); tell(); }), delete: () => go(() => { docs.delete(id); tell(); }) }; },
  }; } };
}
const settled = () => new Promise((r) => setTimeout(r, 30));

test('online: log in on a second computer and carry on, and an old computer cannot overwrite it', async () => {
  const { Cloud } = await import('../src/cloud.js'), box = account(), g = new Game(gym), line = [box.computer(), box.computer()], [a, b] = line.map((q) => new Cloud(q, 0));
  await a.listen(); const one = new Players(a), { id } = await one.add('goat', 'secret'); one.claim(id, 1); g.money = 100; one.keep(id, 1, g.save()); await settled();
  await b.listen(); const two = new Players(b); assert.equal(two.list()[0].name, 'goat'); assert.ok(await two.check(id, 'secret')); assert.ok(!(await two.check(id, 'nope')));
  assert.equal(describe(two.best(id, 1)).money, 100);
  line[0].sleep(); two.claim(id, 1); g.money = 900; two.keep(id, 1, g.save()); await settled(); // the first laptop is asleep and hears nothing
  g.money = 101; one.keep(id, 1, g.save()); await settled();
  assert.equal(JSON.parse(box.docs.get(`${OLD_SAVE}:${id}:1`).v).money, 900); assert.ok(!one.mine(id, 1)); assert.ok(two.mine(id, 1));
  line[0].wake(); assert.equal(describe(one.best(id, 1)).money, 900); two.erase(id, 1); await settled(); assert.equal(one.best(id, 1), null);
});

test('online: the first player gets the old progress, saves are spaced out, and a dropped line is retried', async () => {
  const { Cloud } = await import('../src/cloud.js'), box = account(), g = new Game(gym); g.money = 77; box.docs.set(OLD_SAVE, { v: g.save(), n: 0 });
  const c = new Cloud(box.computer(), 1e6); await c.listen(); const p = new Players(c); const { id } = await p.add('goat'); assert.equal(describe(p.best(id, 1)).money, 77); await settled();
  const k = `${OLD_SAVE}:${id}:1`, stored = () => JSON.parse(box.docs.get(k).v).money; p.claim(id, 1); g.money = 78; p.keep(id, 1, g.save()); await settled(); assert.equal(stored(), 77);
  c.pump(true); await settled(); assert.equal(stored(), 78);
  box.down = true; g.money = 79; p.keep(id, 1, g.save()); c.pump(true); await settled(); assert.equal(stored(), 78); assert.ok(c.dirty.has(k)); box.down = false; await new Promise((r) => setTimeout(r, 4300)); assert.equal(stored(), 79); clearTimeout(c.later);
});

test('when a room pays more after an update, chalk already sold there is topped up, once', () => {
  const g = new Game(gym), mid = gym.areas.findIndex((a) => a.id === 'mid'), rate = gym.areas[mid].pay; g.unlocked.fill(true); g.levels.pay = 3; g.stats = g.statsWith();
  g.brush(gym.holds.filter((h) => h.area === mid).slice(0, 300).map((h) => h.id), 1, 1e9); g.sell(); g.brush([0, 1, 2], 1, 1e9); g.sell();
  assert.ok(g.income.mid > 0 && g.income.front > 0); const s = JSON.parse(g.save()), same = new Game(gym); assert.ok(same.load(g.save())); assert.equal(same.backPay, 0); assert.equal(same.money, g.money);
  const n = new Game(gym); s.rates.mid = rate / 1.5; assert.ok(n.load(JSON.stringify(s))); assert.equal(n.backPay, Math.round(s.income.mid * 0.5)); assert.ok(Math.abs(n.money - g.money - n.backPay) < 1e-6);
  const again = new Game(gym); assert.ok(again.load(n.save())); assert.equal(again.backPay, 0); assert.equal(again.money, n.money);
  const lower = new Game(gym); s.rates.mid = rate * 2; assert.ok(lower.load(JSON.stringify(s))); assert.equal(lower.money, g.money); // never takes money away
  delete s.rates; delete s.income; const old = new Game(gym); assert.ok(old.load(JSON.stringify(s))); assert.ok(old.backPay > 0 && old.backPay < g.earned * 0.3); assert.equal(old.levels.pay, 3); assert.equal(old.remaining, g.remaining);
});

test('every quarter of a big room pays once and makes scrubbing there faster, and a save brings that back without paying again', () => {
  const g = new Game(gym), seen = []; g.emit = (t, d) => { if (t === 'mark') seen.push([d.area.id, d.mark, d.bonus]); };
  g.unlocked.fill(true);
  const clean = (a, share) => { const ids = a.panels.flatMap((p) => p.holds.map((h) => h.id)); g.brush(ids.slice(0, Math.ceil(a.count * share)), 1, 1e9, true); };
  for (const a of gym.path.slice(0, 3)) { clean(a, 0.9); assert.equal(g.knowHow(a), 1); } // the early rooms keep their pace
  assert.equal(seen.length, 0);
  for (const a of gym.path.slice(3)) {
    seen.length = 0; let last = g.knowHow(a); assert.equal(last, 1);
    for (const share of [0.25, 0.5, 0.75]) { clean(a, share); assert.ok(g.knowHow(a) > last); last = g.knowHow(a); }
    assert.deepEqual(seen.map((m) => [m[0], m[1]]), [[a.id, 1], [a.id, 2], [a.id, 3]]); assert.ok(seen.every((m) => m[2] > 0));
  }
  for (let i = 0; i < 40; i++) g.tick(0.1); // let achievements and jobs pay out first
  seen.length = 0; const n = new Game(gym); n.emit = g.emit; assert.ok(n.load(g.save())); n.tick(0.1);
  assert.equal(seen.length, 0); assert.equal(n.money, g.money); for (const a of gym.areas) assert.equal(n.knowHow(a), g.knowHow(a));
  const h = gym.path[3].panels.flatMap((p) => p.holds).find((q) => n.left[q.id] > 1), was = n.left[h.id]; n.brush([h.id], 1, 1, true); assert.ok(Math.abs(was - n.left[h.id] - n.knowHow(gym.path[3])) < 1e-3);
});
test('a room cleaned before its bonuses existed pays them once, when you walk in', () => {
  const g = new Game(gym), mid = gym.path[3], loft = gym.path[4], ids = (a) => a.panels.flatMap((p) => p.holds.map((h) => h.id)), seen = [];
  const watch = (x) => { x.emit = (t, d) => { if (t === 'area-done' || t === 'mark') seen.push([t, d.area.id, d.bonus, !!d.late]); }; return x; };
  watch(g); g.unlocked.fill(true); g.jobs = 999; g.brush(ids(gym.path[0]), 1, 1e9, true); g.brush(ids(mid), 1, 1e9, true); g.brush(ids(loft).slice(0, Math.ceil(loft.count * 0.6)), 1, 1e9, true);
  const quarters = seen.filter((e) => e[0] === 'mark' && e[1] === mid.id).reduce((n, e) => n + e[2], 0), finish = seen.find((e) => e[0] === 'area-done' && e[1] === mid.id)[2]; assert.ok(quarters > 0);
  // Cleaned with these bonuses in the game: nothing is owed, now or after loading.
  seen.length = 0; assert.ok(!g.enter(mid) && !g.enter(gym.path[0])); const same = watch(new Game(gym)); assert.ok(same.load(g.save())); assert.ok(!same.enter(mid)); assert.equal(same.money, g.money); assert.equal(seen.length, 0);
  // The same save from before they existed.
  const s = JSON.parse(g.save()); delete s.got; const old = watch(new Game(gym)); assert.ok(old.load(JSON.stringify(s))); assert.equal(old.money, g.money);
  assert.ok(old.enter(mid)); assert.ok(Math.abs(old.money - g.money - quarters) < 1e-6 * g.money); assert.equal(seen.length, 1); assert.ok(seen[0][3]);
  const paid = old.money; assert.ok(!old.enter(mid)); const again = watch(new Game(gym)); assert.ok(again.load(old.save())); assert.ok(!again.enter(mid)); assert.equal(again.money, paid);
  assert.ok(old.enter(gym.path[0])); const front = old.money - paid; assert.ok(front > 0); assert.ok(!old.enter(gym.path[0])); // the first rooms pay an old save too
  s.got = { [gym.path[0].id]: 4 }; const day = watch(new Game(gym)); assert.ok(day.load(JSON.stringify(s))); assert.ok(day.enter(gym.path[0])); assert.ok(Math.abs(day.money - g.money - front) < 1e-6 * g.money); assert.ok(!day.enter(gym.path[0])); // marked done for a day without being paid
  const kept = new Game(gym); assert.ok(kept.load(day.save())); assert.ok(!kept.enter(gym.path[0]));
  // A room that was part clean waits until it is spotless, then pays everything in one go.
  assert.ok(!old.enter(loft)); seen.length = 0; old.brush(ids(loft), 1, 1e9, true); const done = seen.filter((e) => e[0] === 'area-done'); assert.equal(done.length, 1); assert.ok(!old.enter(loft));
  const all = seen.reduce((n, e) => n + e[2], 0); assert.ok(Math.abs(all / loft.worth / old.stats.pay - finish / mid.worth / g.stats.pay - quarters / mid.worth / g.stats.pay) < 1e-9);
  // Junk in the save is ignored, and a new season starts clean.
  s.got = { mid: 'x', loft: 99, nope: 2 }; const junk = new Game(gym); assert.ok(junk.load(JSON.stringify(s))); assert.deepEqual(junk.got, { loft: 4 }); junk.fresh(); assert.deepEqual(junk.got, {});
});
test('no room is a sudden wall: chalk never gets more than 3.9 times tougher from one to the next', () => {
  gym.path.slice(1).forEach((a, i) => assert.ok(a.tough / gym.path[i].tough <= 3.9, a.id));
});

test('desktop app: sets its icon and window, and elsewhere offers to install or open it', async () => {
  globalThis.DUSTY_ICON = 'data:image/png;base64,x'; const { setUpDesktop } = await import('../src/desktop.js'), did = [], button = () => ({ hidden: true });
  const app = { window: { setOptions: async (o) => { did.push(o); } }, app: { dock: { setIcon: async (i) => { did.push(i); } } } }, b0 = button();
  assert.equal(await setUpDesktop({ use: async () => app }, b0), 'app'); assert.equal(did[0], globalThis.DUSTY_ICON); assert.ok(did[1].width >= 900); assert.ok(b0.hidden);
  const page = (state) => ({ use: async () => ({ install: { state: async () => state, request: async () => 'installed', open: async () => 'opened' } }) });
  const b1 = button(); await setUpDesktop(page('available'), b1); assert.ok(!b1.hidden); assert.match(b1.textContent, /Install/); await b1.onclick(); assert.match(b1.textContent, /Open/);
  const b2 = button(); await setUpDesktop(page('unavailable'), b2); assert.ok(b2.hidden);
  const b3 = button(); await setUpDesktop({ use: async () => null }, b3); assert.ok(b3.hidden); await setUpDesktop(undefined, b3); assert.ok(b3.hidden);
});

test('bristles are 25% cheaper from the fourth room on', () => {
  const u = UPGRADES.find((q) => q.id === 'bristles'), full = (l) => Math.round(20 * 2.1 ** l);
  assert.equal(costOf(u, 9), full(9));
  for (const l of [10, 18, 25]) assert.equal(costOf(u, l), Math.round(full(l) * 0.75));
});

test('a receipt from before the cut cannot be sold back for more than the new price', () => {
  const gym = buildGym(), g = new Game(gym), u = UPGRADES.find((q) => q.id === 'bristles');
  const s = JSON.parse(g.save()); s.levels.bristles = 11; s.spent = { bristles: Array.from({ length: 11 }, (_, l) => Math.round(20 * 2.1 ** l)) };
  const old = new Game(gym); assert.ok(old.load(JSON.stringify(s))); assert.equal(old.resale('bristles'), Math.floor(costOf(u, 10) * 0.8));
  assert.ok(old.resale('bristles') < costOf(u, 10));
});
