// Makes server/worker-beta.js, the file to paste into the Worker's editor: the server with the game inside.
// Run after node scripts/package-itch.mjs.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = (p) => fileURLToPath(new URL('../' + p, import.meta.url));
// The game talks to whichever server handed it out.
export const beta = () => readFileSync(root('itch/game/index.html'), 'utf8').replace(/globalThis\.DUSTY_SERVER = "[^"]*";/, 'globalThis.DUSTY_SERVER = location.origin;');

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const worker = readFileSync(root('server/worker.js'), 'utf8'), slot = "const GAME = '';";
  if (!worker.includes(slot)) throw new Error('server/worker.js has no place for the game');
  writeFileSync(root('server/worker-beta.js'), worker.replace(slot, () => `const GAME = ${JSON.stringify(beta())};`));
  console.log('server/worker-beta.js is ready to paste into the Worker');
}
