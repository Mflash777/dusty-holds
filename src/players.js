// Players and their save files. Everything stays in this browser's own storage: nothing is sent anywhere.
// A password keeps other people who share this computer out of your files. It is not strong security.
export const SLOTS = 3;
export const OLD_SAVE = 'chalk-gym-save'; // the single save from before there were players
const ROSTER = 'chalk-gym-players', COLORS = ['blue', 'red', 'green', 'purple', 'orange', 'teal', 'pink'];

const hex = (b) => [...new Uint8Array(b)].map((n) => n.toString(16).padStart(2, '0')).join('');
async function scramble(password, salt) {
  const c = globalThis.crypto, enc = new TextEncoder(), key = await c.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(await c.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 150000 }, key, 256));
}
export const canLock = () => !!globalThis.crypto?.subtle;

// What a save holds, for its card on the start screen. null if it cannot be read.
export function describe(text) {
  try {
    const s = JSON.parse(text); let clean = 0;
    for (const c of s.bits) for (let n = parseInt(c, 16); n; n >>= 1) clean += n & 1;
    if (!Number.isFinite(s.money) || !Number.isFinite(s.time)) return null;
    return { clean, share: clean / (s.bits.length * 4), rooms: s.unlocked.filter(Boolean).length, money: s.money, time: s.time, season: s.season ?? 1, at: s.at ?? 0 };
  } catch { return null; }
}
// A downloaded save file, and back again. Returns the save's text, or null if the file is something else.
export const pack = (name, text) => JSON.stringify({ game: 'chalk-gym', player: name, save: JSON.parse(text) });
export function unpack(file) { try { const f = JSON.parse(file); return f.game === 'chalk-gym' && f.save ? JSON.stringify(f.save) : null; } catch { return null; } }

export class Players {
  constructor(store) { this.store = store; this.me = Math.random().toString(36).slice(2); }
  // Always read afresh, so two open windows do not undo each other's changes.
  roster() {
    for (const k of [ROSTER, ROSTER + '-backup']) { try { const r = JSON.parse(this.store.get(k)); if (Array.isArray(r?.list)) return r; } catch { /* damaged: try the copy */ } }
    return { list: [], next: 1, last: null, adopted: false };
  }
  write(r) { const t = JSON.stringify(r); this.store.set(ROSTER, t); this.store.set(ROSTER + '-backup', t); }
  list() { return this.roster().list.map((p) => ({ id: p.id, name: p.name, color: p.color, locked: !!p.hash })); }
  get last() { return this.list().find((p) => p.id === this.roster().last) ?? null; }
  set last(id) { this.write({ ...this.roster(), last: id }); }

  oldSave() { return this.roster().adopted ? null : this.store.get(OLD_SAVE) ?? this.store.get(OLD_SAVE + '-backup'); }

  // Returns { id } or { error }.
  async add(name, password = '') {
    name = name.trim().replace(/\s+/g, ' ').slice(0, 16);
    if (!name) return { error: 'Type a name first' };
    const taken = () => this.list().some((p) => p.name.toLowerCase() === name.toLowerCase());
    if (taken()) return { error: 'That name is taken. Pick another' };
    const salt = hex(globalThis.crypto.getRandomValues(new Uint8Array(12))), hash = password ? await scramble(password, salt) : null;
    if (taken()) return { error: 'That name is taken. Pick another' };
    const old = this.oldSave(), r = this.roster(), id = 'p' + (r.next ?? r.list.length + 1);
    // Whoever signs up first takes over the progress from before there were players. The original stays put as a spare.
    if (old) this.store.set(this.key(id, 1), old);
    this.write({ ...r, next: +id.slice(1) + 1, last: id, adopted: r.adopted || !!old, list: [...r.list, { id, name, color: COLORS[r.list.length % COLORS.length], ...(hash ? { salt, hash } : {}) }] });
    return { id };
  }
  async check(id, password) {
    const p = this.roster().list.find((q) => q.id === id);
    return !!p && (!p.hash || (await scramble(password, p.salt)) === p.hash);
  }
  remove(id) {
    for (let n = 1; n <= SLOTS; n++) this.erase(id, n);
    const r = this.roster(); this.write({ ...r, last: r.last === id ? null : r.last, list: r.list.filter((p) => p.id !== id) });
  }

  key(id, slot) { return `${OLD_SAVE}:${id}:${slot}`; }
  read(id, slot) { const k = this.key(id, slot); return { text: this.store.get(k), spare: this.store.get(k + '-backup') }; }
  // The newest readable copy, for its card and for downloading.
  best(id, slot) { const { text, spare } = this.read(id, slot); return describe(text) ? text : describe(spare) ? spare : text ?? spare; }
  keep(id, slot, text, tag = '') { return this.store.set(this.key(id, slot) + tag, text); }
  erase(id, slot) { for (const t of ['', '-backup', '-owner', '-unreadable', '-before-update']) this.store.del(this.key(id, slot) + t); }

  // Only the window that opened a file last may save it, so a forgotten old window cannot overwrite newer progress.
  claim(id, slot) { this.keep(id, slot, this.me, '-owner'); }
  mine(id, slot) { return this.store.get(this.key(id, slot) + '-owner') === this.me; }
}
