import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PRACTICE } from '../src/coach.js';

const nothing = () => ({ walked: 0, mode: 'play', next: false, auto: false });
const game = () => ({ scrubbed: 0, sales: 0, levels: { bristles: 0 } });

test('no lesson finishes by itself', () => {
  for (const s of PRACTICE) if (s.title !== 'Back to the gym') assert.equal(s.done(game(), nothing()), false, s.title);
});

test('every part of the screen a lesson points at is on the page', () => {
  const page = readFileSync('src/page.html', 'utf8');
  for (const s of PRACTICE) if (s.at) assert.ok(page.includes(`id="${s.at.match(/#([\w-]+)/)[1]}"`), s.at);
});

test('reading lessons wait for Next, doing lessons wait for the action', () => {
  for (const s of PRACTICE.filter((q) => q.read)) assert.equal(s.done(game(), { ...nothing(), next: true }), true, s.title);
  for (const s of PRACTICE.filter((q) => !q.read && q.title !== 'Back to the gym')) assert.equal(s.done(game(), { ...nothing(), next: true }), false, s.title);
});
