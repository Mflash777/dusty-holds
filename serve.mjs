// Test server. You do not need it to play: just double-click index.html.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';

const page = new URL('./index.html', import.meta.url);
createServer((req, res) => {
  if (req.url.split('?')[0] !== '/') return res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }).end(readFileSync(page));
}).listen(Number(process.argv[2] ?? 8791), '127.0.0.1');
