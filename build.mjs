// Packs the code and three.js into one index.html you can double-click, and online/index.html, whose saves live in your account.
import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const out = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, write: false, format: 'esm', target: 'es2022', legalComments: 'inline' });
const code = out.outputFiles[0].text.replaceAll('</script', '<\\/script');
const pack = (flag) => readFileSync('src/page.html', 'utf8').replace('<!--SCRIPT-->', () => `<script type="module">${flag}${code}</script>`);
const page = pack('');
writeFileSync('index.html', page);
mkdirSync('online', { recursive: true }); writeFileSync('online/index.html', pack(`globalThis.DUSTY_ONLINE = 1; globalThis.DUSTY_ICON = 'data:image/png;base64,${readFileSync('src/icon.png', 'base64')}';`));
console.log(`index.html ${(page.length / 1e6).toFixed(2)} MB`);
