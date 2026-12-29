// The online server for Dusty Holds: accounts and save files. It runs on Cloudflare Workers with a D1
// database bound as DB. Paste this whole file into the Worker's editor; it makes its own tables.
// The game never sends a password, only a "proof" worked out from it, and even that is stored scrambled.
const DAY = 86400, SESSION = 90 * DAY, WINDOW = 900; // seconds
const MAX_DOC = 32000, MAX_DOCS = 24; // a save is about 6 KB, and an account holds about 18 documents
const LIMIT = { pair: 10, name: 100, ip: 60, signups: 20 }; // wrong passwords per 15 minutes; new accounts per day from one address
const TESTERS = 75; // how many people get into the beta
const GAME = ''; // scripts/build-beta.mjs puts the game here
const KEY = /^chalk-gym-[a-z0-9:-]{1,60}$/;
const TABLES = [
  'CREATE TABLE IF NOT EXISTS players (id INTEGER PRIMARY KEY, name TEXT NOT NULL, lower TEXT NOT NULL UNIQUE, salt TEXT NOT NULL, hash TEXT NOT NULL, made INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, player INTEGER NOT NULL, ends INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS sessions_player ON sessions (player)',
  'CREATE TABLE IF NOT EXISTS docs (player INTEGER NOT NULL, id TEXT NOT NULL, v TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (player, id))',
  'CREATE TABLE IF NOT EXISTS beta (player INTEGER PRIMARY KEY)',
  'CREATE TABLE IF NOT EXISTS tries (who TEXT PRIMARY KEY, count INTEGER NOT NULL, ends INTEGER NOT NULL)',
];
const HEADERS = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '86400' };
const page = (html) => new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
// The invite page. It works out the same proof from the password as src/account.js, then asks for a spot and the game.
const INVITE = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Dusty Holds beta</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#171a22;color:#eef;font:16px system-ui,sans-serif}form{width:min(320px,90vw);display:grid;gap:12px}h1{margin:0}p{margin:0;color:#c3cddd}input,button{font:inherit;padding:12px;border-radius:8px;border:0}button{background:#ffb02e;color:#1b1b1b;font-weight:700;cursor:pointer}</style>
<form><h1>Dusty Holds beta</h1><p>The first ${TESTERS} testers get in. Make a name and password, or use yours to come back.</p>
<input name="who" placeholder="Name" maxlength="16" autocomplete="username" required><input name="pass" type="password" placeholder="Password (8 or more)" minlength="8" autocomplete="current-password" required>
<button name="new">Get my spot</button><button name="back">I already have one</button><p id="say"></p></form>
<script>
const form = document.querySelector('form'), say = document.getElementById('say');
const hex = (b) => [...new Uint8Array(b)].map((n) => n.toString(16).padStart(2, '0')).join('');
async function proofOf(name, password) {
  const enc = new TextEncoder(), key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('dusty-holds:' + name.trim().replace(/ +/g, ' ').toLowerCase()), iterations: 310000 }, key, 256));
}
async function ask(method, path, token, data) {
  const r = await fetch(path, { method, headers: token ? { Authorization: 'Bearer ' + token } : {}, body: data && JSON.stringify(data) });
  if (!r.ok) throw new Error((await r.json()).error);
  return r;
}
async function play(token) {
  await ask('POST', '/join', token);
  const game = await (await ask('GET', '/game', token)).text();
  document.open(); document.write(game); document.close();
}
form.onsubmit = async (e) => {
  e.preventDefault(); say.textContent = 'One moment...';
  try {
    const name = form.who.value, proof = await proofOf(name, form.pass.value);
    const who = await (await ask('POST', e.submitter.name === 'back' ? '/login' : '/signup', '', { name, proof })).json();
    localStorage.setItem('dusty-holds-session', JSON.stringify(who));
    await play(who.token);
  } catch (err) { say.textContent = err.message; }
};
</script>`;
const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: HEADERS });
class Stop extends Error { constructor(status, error, more) { super(error); this.reply = reply(status, { error, ...more }); } }

const hex = (b) => [...new Uint8Array(b)].map((n) => n.toString(16).padStart(2, '0')).join('');
const random = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha = async (t) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
const same = (a, b) => { let d = a.length ^ b.length; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const now = () => Math.floor(Date.now() / 1000);

let ready; // the tables are made once each time the server wakes
const setUp = (db) => (ready ??= db.batch(TABLES.map((t) => db.prepare(t))).catch((e) => { ready = null; throw e; }));

async function body(req) {
  const text = await req.text(); if (text.length > MAX_DOC * 1.5) throw new Stop(413, 'Too big');
  try { const b = JSON.parse(text); if (b && typeof b === 'object') return b; } catch { /* below */ }
  throw new Stop(400, 'Not understood');
}
const count = async (db, who) => (await db.prepare('SELECT count FROM tries WHERE who = ? AND ends > ?').bind(who, now()).first())?.count ?? 0;
const bump = (db, who, span) => db.prepare('INSERT INTO tries (who, count, ends) VALUES (?1, 1, ?2) ON CONFLICT (who) DO UPDATE SET count = CASE WHEN ends > ?3 THEN count + 1 ELSE 1 END, ends = CASE WHEN ends > ?3 THEN ends ELSE ?2 END').bind(who, now() + span, now()).run();

function credentials({ name, proof }) {
  name = typeof name === 'string' ? name.trim().replace(/\s+/g, ' ') : '';
  if (!/^[\p{L}\p{N}][\p{L}\p{N} _.-]{0,15}$/u.test(name)) throw new Stop(400, 'Use 1 to 16 letters or numbers for the name');
  if (typeof proof !== 'string' || !/^[0-9a-f]{64}$/.test(proof)) throw new Stop(400, 'Not understood');
  return { name, lower: name.toLowerCase(), proof };
}
async function session(db, player, name) {
  const token = random(32); await db.prepare('INSERT INTO sessions (token, player, ends) VALUES (?, ?, ?)').bind(await sha(token), player, now() + SESSION).run();
  return reply(200, { token, name });
}
async function signUp(req, db, ip) {
  const { name, lower, proof } = credentials(await body(req)), who = 'new:' + ip;
  if (await count(db, who) >= LIMIT.signups) throw new Stop(429, 'Too many new accounts from here today. Try again tomorrow');
  const salt = random(16), made = await db.prepare('INSERT INTO players (name, lower, salt, hash, made) VALUES (?, ?, ?, ?, ?) ON CONFLICT (lower) DO NOTHING RETURNING id').bind(name, lower, salt, await sha(salt + proof), now()).first();
  if (!made) throw new Stop(409, 'That name is taken. Pick another');
  await bump(db, who, DAY); return session(db, made.id, name);
}
// Wrong guesses are counted per name, per address, and per both together.
async function prove(db, ip, { lower, proof }) {
  const pair = await sha(ip + lower), marks = [['pair:' + pair, LIMIT.pair], ['name:' + lower, LIMIT.name], ['ip:' + ip, LIMIT.ip]];
  for (const [who, most] of marks) if (await count(db, who) >= most) throw new Stop(429, 'Too many wrong tries. Wait 15 minutes');
  const p = await db.prepare('SELECT id, name, salt, hash FROM players WHERE lower = ?').bind(lower).first();
  if (!same(await sha((p?.salt ?? '') + proof), p?.hash ?? '')) { for (const [who] of marks) await bump(db, who, WINDOW); throw new Stop(401, 'Wrong name or password'); }
  return p;
}
async function logIn(req, db, ip) {
  const p = await prove(db, ip, credentials(await body(req)));
  await db.batch([db.prepare('DELETE FROM sessions WHERE ends < ?').bind(now()), db.prepare('DELETE FROM tries WHERE ends < ?').bind(now())]);
  return session(db, p.id, p.name);
}

const tester = (db, player) => db.prepare('SELECT 1 AS yes FROM beta WHERE player = ?').bind(player).first();
async function join(db, player) {
  // One statement, so two people arriving together cannot both take the last spot.
  await db.prepare('INSERT INTO beta (player) SELECT ?1 WHERE (SELECT COUNT(*) FROM beta) < ?2 ON CONFLICT (player) DO NOTHING').bind(player, TESTERS).run();
  if (!(await tester(db, player))) throw new Stop(403, 'Sorry, the beta is full');
  return reply(200, {});
}

async function docs(req, db, player, id) {
  if (!id) { const { results } = await db.prepare('SELECT id, v, n FROM docs WHERE player = ?').bind(player).all(); return reply(200, { docs: results }); }
  if (!KEY.test(id)) throw new Stop(400, 'Not understood');
  const read = (k) => db.prepare('SELECT v, n FROM docs WHERE player = ? AND id = ?').bind(player, k).first();
  if (req.method === 'GET') return reply(200, { doc: await read(id) });
  if (req.method === 'DELETE') { await db.prepare('DELETE FROM docs WHERE player = ? AND id = ?').bind(player, id).run(); return reply(200, {}); }
  if (req.method !== 'PUT') throw new Stop(405, 'Not understood');
  const { v, n, owner } = await body(req);
  if (typeof v !== 'string' || !Number.isSafeInteger(n) || n < 0) throw new Stop(400, 'Not understood');
  if (v.length > MAX_DOC) throw new Stop(413, 'Too big');
  // One statement, so two computers saving at the same moment cannot slip past the owner or the size check.
  const done = await db.prepare(`INSERT INTO docs (player, id, v, n) SELECT ?1, ?2, ?3, ?4
    WHERE (?5 IS NULL OR NOT EXISTS (SELECT 1 FROM docs WHERE player = ?1 AND id = ?2 || '-owner' AND v <> ?5))
      AND (EXISTS (SELECT 1 FROM docs WHERE player = ?1 AND id = ?2) OR (SELECT COUNT(*) FROM docs WHERE player = ?1) < ?6)
    ON CONFLICT (player, id) DO UPDATE SET v = excluded.v, n = excluded.n RETURNING n`).bind(player, id, v, n, typeof owner === 'string' ? owner : null, MAX_DOCS).first();
  if (done) return reply(200, {});
  const boss = await read(id + '-owner');
  if (typeof owner === 'string' && boss && boss.v !== owner) throw new Stop(409, 'Opened somewhere else', { owner: boss, doc: await read(id) });
  throw new Stop(507, 'This account is full');
}

async function handle(req, env) {
  const db = env.DB, [, what, id] = new URL(req.url).pathname.split('/').map(decodeURIComponent);
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: HEADERS });
  if (what === 'beta' && req.method === 'GET') return page(INVITE);
  if (!db) throw new Stop(500, 'The database is not connected yet. Add a D1 binding called DB');
  await setUp(db);
  if (!what) { await db.prepare('SELECT 1').first(); return reply(200, { ok: true, game: 'Dusty Holds' }); }
  const ip = (await sha('dusty' + (req.headers.get('CF-Connecting-IP') ?? ''))).slice(0, 32); // addresses are never stored as they are
  if (req.method === 'POST' && what === 'signup') return signUp(req, db, ip);
  if (req.method === 'POST' && what === 'login') return logIn(req, db, ip);
  const token = await sha((req.headers.get('Authorization') ?? '').replace(/^Bearer /, ''));
  const me = await db.prepare('SELECT s.player AS id, p.lower FROM sessions s JOIN players p ON p.id = s.player WHERE s.token = ? AND s.ends > ?').bind(token, now()).first();
  if (!me) throw new Stop(401, 'Log in again');
  if (req.method === 'POST' && what === 'join') return join(db, me.id);
  if (req.method === 'GET' && what === 'game') {
    if (!(await tester(db, me.id))) throw new Stop(403, 'You are not in the beta');
    return page(env.GAME ?? GAME);
  }
  if (what === 'docs') return docs(req, db, me.id, id);
  if (req.method === 'POST' && what === 'logout') { await db.prepare('DELETE FROM sessions WHERE token = ?').bind(token).run(); return reply(200, {}); }
  if (req.method === 'DELETE' && what === 'account') { await db.batch(['docs', 'sessions', 'beta'].map((t) => db.prepare(`DELETE FROM ${t} WHERE player = ?`).bind(me.id)).concat(db.prepare('DELETE FROM players WHERE id = ?').bind(me.id))); return reply(200, {}); }
  throw new Stop(404, 'Nothing here');
}
export default {
  async fetch(req, env) {
    try { return await handle(req, env); } catch (e) {
      if (e instanceof Stop) return e.reply;
      console.error(e); return reply(e instanceof URIError ? 400 : 503, { error: 'The server had a problem. Try again soon' });
    }
  },
};
