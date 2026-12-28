import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STEPS, lesson, advance } from '../src/tutorial.js';
import { Game } from '../src/game.js';
import { buildGym } from '../src/gym.js';

const fresh = () => ({ tut: 1, scrubbed: 0, sales: 0 });

test('each lesson waits for its own action, then the tutorial ends', () => {
  const g = fresh(), now = { walked: 0, shop: false };
  const acts = [() => { now.walked = 5; }, () => { g.scrubbed = 1; }, () => { g.scrubbed = 10; }, () => { g.sales = 1; }, () => { now.shop = true; }];
  assert.equal(acts.length, STEPS.length);
  acts.forEach((act, i) => {
    assert.equal(advance(g, now), false);
    assert.equal(lesson(g).at, i + 1);
    act();
    assert.equal(advance(g, now), true);
  });
  assert.equal(g.tut, 0);
  assert.equal(lesson(g), null);
});

test('the lesson is saved, and saves without one have no tutorial', () => {
  const gym = buildGym(), a = new Game(gym), b = new Game(gym);
  const old = a.save();
  a.tut = 3;
  assert.equal(b.load(a.save()), true);
  assert.equal(b.tut, 3);
  assert.equal(b.load(old), true);
  assert.equal(b.tut, 0);
});
