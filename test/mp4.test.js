import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mp4 } from '../scripts/mp4.mjs';

test('the video file lists every frame and points at its bytes', () => {
  const video = [0, 1, 2].map((i) => ({ data: new Uint8Array([200 + i, 9]), key: i === 0 })), audio = [{ data: new Uint8Array([77]) }];
  const out = Buffer.from(mp4({ width: 16, height: 16, fps: 30, video, avcC: new Uint8Array([1]), audio, asc: new Uint8Array([1, 2]), rate: 48000 }));
  const sizes = out.indexOf('stsz'), places = out.indexOf('stco');
  assert.equal(out.readUInt32BE(sizes + 12), 3);
  assert.equal(out.readUInt32BE(places + 8), 3);
  [0, 1, 2].forEach((i) => assert.equal(out[out.readUInt32BE(places + 12 + i * 4)], 200 + i));
  assert.equal(out[out.readUInt32BE(out.indexOf('stco', places + 4) + 12)], 77);
  assert.ok(!out.includes('moof'));
});
