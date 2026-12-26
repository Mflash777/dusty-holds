// Makes itch/dusty-holds-itch.zip, the file to upload to itch.io: node scripts/package-itch.mjs
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { crc32, deflateRawSync, inflateRawSync } from 'node:zlib';

execFileSync(process.execPath, ['build.mjs'], { stdio: 'inherit' });
const address = existsSync('server/address.txt') ? readFileSync('server/address.txt', 'utf8').trim() : '';
if (address.startsWith('http:')) throw new Error('server/address.txt is a test address. itch.io needs the https:// one');
if (address) { const r = await fetch(address).then((q) => q.json()).catch(() => null); if (!r?.ok) throw new Error(`The server at ${address} did not answer properly: ${r?.error ?? 'no reply'}`); }
const parts = [], index = []; let at = 0;
for (const [name, file] of [['index.html', 'itch/game/index.html'], ['LICENSE.txt', 'LICENSE']]) {
  const raw = readFileSync(file), body = deflateRawSync(raw, { level: 9 }), id = Buffer.from(name), head = Buffer.alloc(30), entry = Buffer.alloc(46);
  if (!inflateRawSync(body).equals(raw)) throw new Error('Bad zip');
  const common = (b, o) => { b.writeUInt16LE(20, o); b.writeUInt16LE(0x800, o + 2); b.writeUInt16LE(8, o + 4); b.writeUInt16LE(0, o + 6); b.writeUInt16LE(0x5d99, o + 8); b.writeUInt32LE(crc32(raw), o + 10); b.writeUInt32LE(body.length, o + 14); b.writeUInt32LE(raw.length, o + 18); b.writeUInt16LE(id.length, o + 22); };
  head.writeUInt32LE(0x04034b50, 0); common(head, 4); entry.writeUInt32LE(0x02014b50, 0); entry.writeUInt16LE(20, 4); common(entry, 6); entry.writeUInt32LE(at, 42);
  parts.push(head, id, body); index.push(entry, id); at += 30 + id.length + body.length;
}
const list = Buffer.concat(index), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(2, 8); end.writeUInt16LE(2, 10); end.writeUInt32LE(list.length, 12); end.writeUInt32LE(at, 16);
writeFileSync('itch/dusty-holds-itch.zip', Buffer.concat([...parts, list, end]));
console.log(address ? `Ready to upload, with accounts on ${address}` : 'Ready to upload. No server yet, so saves stay in each player\'s browser');
