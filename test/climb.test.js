import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PROBLEMS, PRIZES, SIZE, REACH, Climb, holdAt } from '../src/climb.js';
import { Game } from '../src/game.js';
import { buildGym } from '../src/gym.js';

// The fewest grabs from the start hold to the top.
function path(p) {
  const top = p.holds.length - 1, from = new Map([[0, null]]), queue = [0];
  for (const i of queue) for (let j = 0; j <= top; j++) if (!from.has(j) && new Climb(p).near(i, j)) { from.set(j, i); queue.push(j); }
  if (!from.has(top)) return null;
  const way = []; for (let i = top; i; i = from.get(i)) way.unshift(i);
  return way;
}
// Climb hold by hold: think `wait` seconds (`rest` on jugs), reach, then catch when the marker is in
// the middle of the target. `sloppy` clicks at the worst moment instead.
function climb(p, wait, rest = wait, sloppy = false) {
  const c = new Climb(p, () => 0.3); c.start();
  for (let i = 1, tries = 0; i < p.holds.length && c.at !== null && tries < 60; tries++) {
    const pause = p.holds[c.at].type === 'jug' ? rest : wait;
    for (let t = 0; t < pause; t += 0.05) c.tick(0.05);
    if (c.at === null) break;
    assert.ok(c.reach(i), `${p.name}: hold ${i} is out of reach`);
    const off = () => Math.abs(c.needle() - c.move.zone);
    for (let t = 0; c.move && (sloppy ? off() <= c.move.width : off() > c.move.width / 4) && t < 6; t += 0.002) c.tick(0.002);
    if (c.commit() === 'caught') i++;
  }
  return c;
}

test('every problem can be topped with good timing and rests on the jugs', () => {
  assert.equal(PROBLEMS.length, 5);
  for (const p of PROBLEMS) { assert.ok(path(p), p.name); assert.ok(climb(p, 0.7, 4).topped, p.name); }
});

test('bad timing throws you off every climb, even the slab', () => {
  for (const p of PROBLEMS) { const c = climb(p, 0.5, 2, true); assert.ok(!c.topped, p.name); }
});

test('dawdling on the harder problems pumps you off', () => {
  for (const p of PROBLEMS.slice(2)) assert.ok(!climb(p, 9).topped, p.name);
});

test('you can only reach for what is in reach, and only from a hold', () => {
  const c = new Climb(PROBLEMS[0]);
  assert.ok(!c.reach(1)); c.start(); assert.ok(!c.reach(PROBLEMS[0].holds.length - 1)); assert.equal(c.at, 0); assert.ok(c.reach(path(PROBLEMS[0])[0]));
});

test('worse holds, harder grades and tired arms all make the target smaller', () => {
  const size = (p, type, grip = 1) => { const c = new Climb(p); c.start(); c.grip = grip; return c.width({ type }); };
  const [slab, , , , project] = PROBLEMS;
  assert.ok(size(slab, 'jug') > size(slab, 'edge') && size(slab, 'edge') > size(slab, 'crimp') && size(slab, 'crimp') > size(slab, 'sloper'));
  assert.ok(size(slab, 'edge') > size(project, 'edge'));
  assert.ok(size(slab, 'edge') > size(slab, 'edge', 0.2));
});

test('a jug rests you, but never all the way back after hard moves', () => {
  const c = climb(PROBLEMS[3], 0.7, 0);
  const p = PROBLEMS[3], jug = p.holds.findIndex((h, i) => i && h.type === 'jug'), bad = p.holds.findIndex((h) => h.type === 'sloper');
  const d = new Climb(p); d.start(); d.at = jug; d.grip = 0.4; d.tick(1); assert.ok(d.grip > 0.4);
  d.at = bad; d.grip = 0.4; d.tick(1); assert.ok(d.grip < 0.4);
  assert.ok(c.cap < 1);
});

test('chalking up gives some grip and a bigger target, twice a climb', () => {
  const c = new Climb(PROBLEMS[0]); assert.ok(!c.useChalk()); c.start(); c.grip = 0.4;
  const before = c.width({ type: 'edge' }); assert.ok(c.useChalk()); assert.ok(c.grip > 0.4); assert.ok(c.width({ type: 'edge' }) > before);
  assert.ok(c.useChalk()); assert.ok(!c.useChalk()); assert.equal(c.chalk, 0);
});

test('every hold is inside its wall, and the walls stay inside the room', () => {
  for (const p of PROBLEMS) for (const h of p.holds) {
    const [x, y, z] = holdAt(p, h);
    assert.ok(Math.abs(h.u) < p.wall.w / 2 && h.v > 0 && h.v < p.wall.h, p.name);
    assert.ok(Math.abs(x) < SIZE.w / 2 && Math.abs(z) < SIZE.d / 2 && y < SIZE.h, p.name);
  }
  assert.ok(REACH < 2);
});

test('topped climbs are saved, and a save from before the climbing room still loads', () => {
  const gym = buildGym(), g = new Game(gym); g.climbs.push(PROBLEMS[0].id);
  const next = new Game(gym); assert.ok(next.load(g.save())); assert.deepEqual(next.climbs, [PROBLEMS[0].id]);
  const old = JSON.parse(g.save()); delete old.climbs; assert.ok(next.load(JSON.stringify(old))); assert.deepEqual(next.climbs, []);
});

test('each climb pays its prize once, and harder climbs pay more', () => {
  const pays = PROBLEMS.map((p) => PRIZES[p.id]);
  assert.ok(pays[0] > 0); for (let i = 1; i < pays.length; i++) assert.ok(pays[i] > pays[i - 1]);
  const gym = buildGym(), g = new Game(gym), had = g.money;
  for (const p of PROBLEMS) { assert.equal(g.topClimb(p.id), PRIZES[p.id]); assert.equal(g.topClimb(p.id), 0); }
  const all = pays.reduce((a, b) => a + b); assert.equal(g.money, had + all);
  const next = new Game(gym); assert.ok(next.load(g.save())); assert.equal(next.topClimb(PROBLEMS[0].id), 0); assert.equal(next.money, had + all);
});

test('a climb topped before there were prizes pays when you top it again', () => {
  const gym = buildGym(), g = new Game(gym); g.climbs.push('slab');
  const old = JSON.parse(g.save()); delete old.prizes;
  const next = new Game(gym); assert.ok(next.load(JSON.stringify(old)));
  assert.equal(next.topClimb('slab'), PRIZES.slab); assert.deepEqual(next.climbs, ['slab']);
});
