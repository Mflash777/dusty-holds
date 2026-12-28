import { test } from 'node:test';
import assert from 'node:assert/strict';
import { menuCamera } from '../src/menucam.js';
import { buildGym, keepOut, ROOM } from '../src/gym.js';

test('the home screen camera never goes into a boulder or a wall', () => {
  const gym = buildGym(), r = ROOM.front, islands = gym.islands.filter((q) => q.room === 'front');
  assert.ok(islands.length);
  for (let t = 0; t < Math.PI * 4; t += 0.02) {
    const c = menuCamera(t);
    assert.ok(c.x > r.x0 + 6 && c.x < r.x1 - 6 && c.z > r.z0 + 3 && c.z < r.z1 - 5, `near a wall at ${t}`);
    for (const isle of islands) assert.equal(keepOut(isle, c.x, c.z, 2, c.y), null, `in a boulder at ${t}`);
  }
});
