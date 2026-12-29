// The online server and the accounts that use it, run against a real SQL database in memory.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../server/worker.js';
import { d1 } from '../server/local.mjs';
import { Account } from '../src/account.js';
import { Cloud } from '../src/cloud.js';
import { Players, describe, OLD_SAVE } from '../src/players.js';
import { buildGym } from '../src/gym.js';
import { Game } from '../src/game.js';

const env = { DB: d1() }; let ip = '1.1.1.1', down = false;
globalThis.fetch = async (url, o = {}) => { if (down) throw new TypeError('offline'); const { keepalive, ...rest } = o; const r = new Request(url, rest); r.headers.set('CF-Connecting-IP', ip); return worker.fetch(r, env); };
const box = () => { const m = new Map(); return { get: (k) => m.get(k) ?? null, set: (k, v) => { m.set(k, v); return true; }, del: (k) => m.delete(k) }; };
const at = 'https://server.test', user = (store = box()) => new Account(at, store), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const proof = (c) => c.repeat(64), call = async (method, path, data, token) => { const r = await fetch(at + path, { method, headers: { Authorization: 'Bearer ' + (token ?? '') }, body: data && (typeof data === 'string' ? data : JSON.stringify(data)) }); return { status: r.status, ...(await r.json()) }; };
const rows = (sql) => env.DB.prepare(sql).all().then((r) => r.results);

test('sign up, log in from another computer, and only with the right password', async () => {
  const a = user(); await a.signUp(' Goat  Boy ', 'chalk-dust-1'); assert.equal(a.name, 'Goat Boy');
  const b = user(); await assert.rejects(b.logIn('goat boy', 'wrong-one'), { code: 401 }); await b.logIn('GOAT BOY', 'chalk-dust-1'); assert.ok(b.here); assert.notEqual(a.token, b.token);
  await assert.rejects(user().signUp('goat boy', 'something-else'), { code: 409 }); await assert.rejects(user().signUp('<b>', 'something-else'), { code: 400 });
  await assert.rejects(user().logIn('nobody', 'chalk-dust-1'), (e) => e.code === 401 && e.message === 'Wrong name or password'); // does not say which was wrong
  const kept = JSON.stringify([await rows('SELECT * FROM players'), await rows('SELECT * FROM sessions'), await rows('SELECT * FROM tries')]);
  for (const secret of ['chalk-dust-1', a.token, b.token, '1.1.1.1']) assert.ok(!kept.includes(secret));
  const token = a.token; await a.logOut(); assert.ok(!a.here); assert.equal((await call('GET', '/docs', null, token)).status, 401); assert.equal((await call('GET', '/docs', null, b.token)).status, 200);
});

test('guessing passwords and mass sign-ups are stopped', async () => {
  ip = '2.2.2.2'; await call('POST', '/signup', { name: 'target', proof: proof('a') });
  for (let i = 0; i < 10; i++) assert.equal((await call('POST', '/login', { name: 'target', proof: proof('b') })).status, 401);
  assert.equal((await call('POST', '/login', { name: 'target', proof: proof('a') })).status, 429);
  ip = '3.3.3.3'; assert.equal((await call('POST', '/login', { name: 'target', proof: proof('a') })).status, 200); // the real owner, at home, still gets in
  ip = '4.4.4.4'; const got = []; for (let i = 0; i < 22; i++) got.push((await call('POST', '/signup', { name: 'bot' + i, proof: proof('c') })).status);
  assert.equal(got.filter((s) => s === 200).length, 20); assert.equal(got.at(-1), 429); ip = '1.1.1.1';
});

test('nobody can touch another account, and bad requests are refused', async () => {
  const a = (await call('POST', '/signup', { name: 'ann', proof: proof('1') })).token, b = (await call('POST', '/signup', { name: 'bob', proof: proof('2') })).token, k = '/docs/chalk-gym-save:p1:1';
  assert.equal((await call('PUT', k, { v: 'mine', n: 1 }, a)).status, 200); assert.equal((await call('GET', k, null, b)).doc, null);
  await call('PUT', k, { v: 'bobs', n: 1 }, b); await call('DELETE', k, null, b); assert.equal((await call('GET', k, null, a)).doc.v, 'mine');
  for (const [m, p, d, s] of [['GET', '/docs', null, 401], ['PUT', k, { v: 'x', n: 1 }, 401]]) assert.equal((await call(m, p, d)).status, s);
  for (const [p, d, s] of [['/docs/other', { v: 'x', n: 1 }, 400], [k, 'not json', 400], [k, { v: 5, n: 1 }, 400], [k, { v: 'x', n: -1 }, 400], [k, { v: 'x'.repeat(33000), n: 1 }, 413], [k, { v: 'x'.repeat(90000), n: 1 }, 413], ['/docs/%', { v: 'x', n: 1 }, 400]]) assert.equal((await call('PUT', p, d, a)).status, s, p);
  for (let i = 0; i < 30; i++) await call('PUT', '/docs/chalk-gym-x' + i, { v: 'x', n: 1 }, a); assert.equal((await call('GET', '/docs', null, a)).docs.length, 24);
  assert.equal((await call('PUT', '/docs/chalk-gym-more', { v: 'x', n: 1 }, a)).status, 507); assert.equal((await call('PUT', k, { v: 'newer', n: 2 }, a)).status, 200);
  await env.DB.prepare('UPDATE sessions SET ends = 1').run(); assert.equal((await call('GET', '/docs', null, a)).status, 401);
});

test('saves follow the account, and the computer that opened a file last wins', async () => {
  const gym = buildGym(), g = new Game(gym), one = user(), two = user(); g.money = 100; await one.signUp('pair', 'chalk-dust-2'); await two.logIn('pair', 'chalk-dust-2');
  const a = new Cloud(one.shelf, 0); await a.listen(); const pa = new Players(a); a.set(OLD_SAVE, g.save()); const { id } = await pa.add('pair'); assert.equal(describe(pa.best(id, 1)).money, 100); pa.claim(id, 1); await a.close(); a.closed = false;
  const b = new Cloud(two.shelf, 0); await b.listen(); const pb = new Players(b); assert.equal(pb.list()[0].name, 'pair'); assert.equal(describe(pb.best(id, 1)).money, 100);
  pb.claim(id, 1); g.money = 900; pb.keep(id, 1, g.save()); await sleep(60); g.money = 5; pa.keep(id, 1, g.save()); await sleep(60);
  const there = (await two.ask('GET', `/docs/${encodeURIComponent(pb.key(id, 1))}`)).doc; assert.equal(JSON.parse(there.v).money, 900); assert.ok(!pa.mine(id, 1)); assert.equal(describe(pa.best(id, 1)).money, 900);
  down = true; g.money = 950; pb.keep(id, 1, g.save()); await sleep(30); down = false; await sleep(4300); assert.equal(JSON.parse((await two.ask('GET', `/docs/${encodeURIComponent(pb.key(id, 1))}`)).doc.v).money, 950); // sent once the internet is back
  await b.close(); await two.remove(); assert.equal((await rows("SELECT * FROM players WHERE lower = 'pair'")).length, 0); await assert.rejects(one.ask('GET', '/docs'), { code: 401 }); one.forget(); a.closed = true; clearTimeout(a.later);
});

test('without a database the server says what is missing', async () => {
  const r = await worker.fetch(new Request(at), {}); assert.equal(r.status, 500); assert.match((await r.json()).error, /binding called DB/); assert.equal((await call('GET', '/')).ok, true);
});

test('the beta lets in the first 75 testers and nobody else', async () => {
  const env2 = { ...env, GAME: '<title>the game</title>' };
  const ask = async (method, path, token, data, from = '9.9.9.9') => { const r = await worker.fetch(new Request(at + path, { method, headers: { 'CF-Connecting-IP': from, Authorization: 'Bearer ' + (token ?? '') }, body: data && JSON.stringify(data) }), env2); return { status: r.status, type: r.headers.get('Content-Type'), text: await r.text() }; };
  const join = async (i) => { const { text } = await ask('POST', '/signup', '', { name: 'tester ' + i, proof: proof('a') }, '10.0.0.' + i); const { token } = JSON.parse(text); return { token, ...(await ask('POST', '/join', token)) }; };
  const page = await ask('GET', '/beta'); assert.equal(page.status, 200); assert.match(page.type, /text\/html/); assert.ok(!page.text.includes('the game</title>'));
  assert.equal((await ask('GET', '/game')).status, 401);
  const first = await join(1); assert.equal(first.status, 200);
  for (let i = 2; i <= 75; i++) assert.equal((await join(i)).status, 200);
  const late = await join(76); assert.equal(late.status, 403); assert.match(late.text, /full/);
  assert.equal((await ask('GET', '/game', late.token)).status, 403);
  assert.equal((await ask('POST', '/join', first.token)).status, 200); // coming back does not use another spot
  const game = await ask('GET', '/game', first.token); assert.equal(game.status, 200); assert.equal(game.text, env2.GAME);
});
