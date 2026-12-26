// Saves kept online, so you can log in on any computer. Used by the copies of the game on the web.
// It looks like the browser's own storage (get, set, del), but every value is also a document in your account.
const GAP = 12000; // a save file goes up at most this often; everything else goes at once
const SAVE = /^chalk-gym-save:[^:]+:\d+$/, plain = (v) => v?.replace(/"at":\d+/, '');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export async function connect(claude) {
  const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]), id = db && (await user?.id());
  if (!id) return null;
  const c = new Cloud(db.collection(`data/users/${id}`)); await c.listen(); return c;
}

export class Cloud {
  constructor(shelf, gap = GAP) { Object.assign(this, { shelf, gap, map: new Map(), seen: new Set(), dirty: new Set(), sent: new Map(), claims: new Map(), busy: null, failed: false, pumping: false }); }

  // ---- what the game sees: answers come straight from memory ----
  get(k) { return this.map.get(k)?.v ?? null; }
  set(k, v) {
    if (k.endsWith('-owner')) this.claims.set(k, v);
    if (plain(this.get(k)) === plain(v)) return !this.failed;
    this.map.set(k, { v, n: (this.map.get(k)?.n ?? 0) + 1 }); this.dirty.add(k); this.pump(); return !this.failed;
  }
  del(k) { if (!this.map.has(k)) return; this.map.set(k, { v: null, n: this.map.get(k).n + 1 }); this.dirty.add(k); this.pump(); }

  // ---- hearing about changes from your other computers ----
  listen() {
    return new Promise((ready, fail) => {
      const go = () => this.shelf.onSnapshot((s) => { if (s.metadata.fromCache) return; this.take(s.docs); ready(); }, (e) => { if (e.code === 'unavailable') setTimeout(go, 3000); else { this.failed = true; fail(e); } });
      go();
    });
  }
  take(docs) {
    const here = new Set();
    for (const d of docs) {
      const { v, n = 0 } = d.data(); here.add(d.id); this.seen.add(d.id);
      if (this.dirty.has(d.id) || this.busy === d.id || n < (this.map.get(d.id)?.n ?? 0)) continue;
      this.map.set(d.id, { v, n });
    }
    for (const k of this.seen) if (!here.has(k) && !this.dirty.has(k) && this.busy !== k) { this.seen.delete(k); this.map.delete(k); }
  }

  // Send what is left, then stop for good.
  async close() { for (let i = 0; i < 40 && (this.dirty.size || this.pumping) && !this.failed; i++) { this.pump(true); await wait(100); } this.closed = true; clearTimeout(this.later); }

  // ---- sending, one document at a time ----
  due(k, now) { return now || !SAVE.test(k) || Date.now() - (this.sent.get(k) ?? 0) >= this.gap; }
  async pump(now = false) {
    this.rush ||= now; if (this.pumping) return; this.pumping = true; clearTimeout(this.later);
    try {
      for (;;) {
        // Claims first: a file may only be written by the computer that opened it last.
        const k = [...this.dirty].sort((a, b) => b.endsWith('-owner') - a.endsWith('-owner')).find((q) => this.due(q, this.rush)); if (!k) break;
        this.busy = k; this.dirty.delete(k); const { v, n } = this.map.get(k), doc = this.shelf.doc(k);
        try {
          const claim = SAVE.test(k) && this.claims.get(k + '-owner');
          if (claim && v !== null && this.shelf.guarded) { // our own server checks the owner itself, in one go
            const lost = await this.shelf.guarded(k, { v, n }, claim);
            if (lost) { this.map.set(k + '-owner', { ...lost.owner }); if (lost.doc) this.map.set(k, { ...lost.doc }); this.dirty.delete(k); continue; }
            this.sent.set(k, Date.now()); this.failed = false; continue;
          }
          if (claim) { const o = await this.shelf.doc(k + '-owner').get(); if (o.exists && o.data().v !== claim) { this.map.set(k + '-owner', { ...o.data() }); const s = await doc.get(); if (s.exists) this.map.set(k, { ...s.data() }); this.dirty.delete(k); continue; } }
          if (v === null) { await doc.delete(); if (!this.dirty.has(k)) this.map.delete(k); } else await doc.set({ v, n });
          this.sent.set(k, Date.now()); this.failed = false;
        } catch (e) {
          this.dirty.add(k); if (!['unavailable', 'resource_exhausted'].includes(e?.code)) { this.failed = true; break; }
          if (++this.tries > 3) this.failed = true; await wait(e.code === 'unavailable' ? 2000 + Math.random() * 2000 : 15000);
        } finally { this.busy = null; }
      }
    } finally { this.pumping = this.rush = false; this.tries = 0; }
    if (this.dirty.size && !this.closed) this.later = setTimeout(() => this.pump(), this.failed ? 20000 : 2000);
  }
}
