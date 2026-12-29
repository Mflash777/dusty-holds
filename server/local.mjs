// Runs the same server on this computer for testing: node server/local.mjs [port] [file to keep accounts in]
import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';

// Just enough of Cloudflare's D1, on top of SQLite.
export function d1(file = ':memory:') {
  const db = new DatabaseSync(file);
  const prepare = (sql) => { let args = []; const run = (how) => { const s = db.prepare(sql); return s[how](...(/\?\d/.test(sql) ? [Object.fromEntries(args.map((a, i) => ['?' + (i + 1), a]))] : args)); };
    return { bind(...a) { args = a; return this; }, first: async () => run('get') ?? null, all: async () => ({ results: run('all') }), run: async () => run('run') }; };
  return { prepare, batch: async (list) => { const out = []; for (const s of list) out.push(await s.run()); return out; } };
}
if (process.argv[1]?.endsWith('local.mjs')) {
  const { default: worker } = await import('./worker.js'), { beta } = await import('../scripts/build-beta.mjs'), env = { DB: d1(process.argv[3]), GAME: beta() }, port = Number(process.argv[2] ?? 8790);
  createServer(async (q, r) => {
    const chunks = []; for await (const c of q) chunks.push(c);
    const a = await worker.fetch(new Request(`http://localhost:${port}${q.url}`, { method: q.method, headers: q.headers, body: ['GET', 'HEAD'].includes(q.method) ? undefined : Buffer.concat(chunks) }), env);
    r.writeHead(a.status, Object.fromEntries(a.headers)).end(Buffer.from(await a.arrayBuffer()));
  }).listen(port, '127.0.0.1', () => console.log(`Dusty Holds server on http://127.0.0.1:${port}`));
}
