// Packs the code and three.js into one index.html you can double-click, and online/index.html, whose saves live in your account.
import { build } from 'esbuild';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const out = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, write: false, format: 'esm', target: 'es2022', legalComments: 'inline' });
const code = out.outputFiles[0].text.replaceAll('</script', '<\\/script');
const pack = (flag) => readFileSync('src/page.html', 'utf8').replace('<!--SCRIPT-->', () => `<script type="module">${flag}${code}</script>`);
const page = pack('');
writeFileSync('index.html', page);
mkdirSync('online', { recursive: true }); writeFileSync('online/index.html', pack(`globalThis.DUSTY_ONLINE = 1; globalThis.DUSTY_ICON = 'data:image/png;base64,${readFileSync('src/icon.png', 'base64')}';`));
// The itch.io copy. server/address.txt holds the server's address; without it players can only save in their browser.
const address = existsSync('server/address.txt') ? readFileSync('server/address.txt', 'utf8').trim() : '';
if (address && !/^https:\/\/[\w.-]+$|^http:\/\/127\.0\.0\.1:\d+$/.test(address)) throw new Error('server/address.txt should hold one https:// address');
mkdirSync('itch/game', { recursive: true }); writeFileSync('itch/game/index.html', pack(address ? `globalThis.DUSTY_SERVER = ${JSON.stringify(address)};` : ''));
console.log(`index.html ${(page.length / 1e6).toFixed(2)} MB`);
