// Accounts on our own server (server/worker.js), used by the itch.io copy. `shelf` looks like the
// document store in cloud.js, so the same code keeps the saves.
const TOKEN = 'dusty-holds-session', LOOK = 300000; // how often to look for changes made on another computer
const hex = (b) => [...new Uint8Array(b)].map((n) => n.toString(16).padStart(2, '0')).join('');

// The password stays on this computer. The server gets this instead, and it takes real work to guess one from it.
async function proofOf(name, password) {
  const enc = new TextEncoder(), key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('dusty-holds:' + name.trim().replace(/\s+/g, ' ').toLowerCase()), iterations: 310000 }, key, 256));
}

export class Account {
  constructor(server, store, look = LOOK) { Object.assign(this, { server: server.replace(/\/+$/, ''), store, look }); try { Object.assign(this, JSON.parse(store.get(TOKEN) ?? '{}')); } catch { /* log in again */ } }
  get here() { return !!this.token; }
  async ask(method, path, data) {
    let r, b;
    try { r = await fetch(this.server + path, { method, keepalive: method === 'PUT', headers: { 'Content-Type': 'application/json', ...(this.token ? { Authorization: 'Bearer ' + this.token } : {}) }, body: data && JSON.stringify(data) }); b = await r.json(); } catch { throw { code: 'unavailable', message: 'Could not reach the server. Check your internet and try again' }; }
    if (!r.ok) throw { code: r.status === 429 ? 'resource_exhausted' : r.status >= 500 && r.status !== 507 ? 'unavailable' : r.status, message: b.error, ...b };
    return b;
  }
  async enter(path, name, password) {
    const { token, name: called } = await this.ask('POST', path, { name, proof: await proofOf(name, password) });
    Object.assign(this, { token, name: called }); this.store.set(TOKEN, JSON.stringify({ token, name: called }));
  }
  signUp(name, password) { return this.enter('/signup', name, password); }
  logIn(name, password) { return this.enter('/login', name, password); }
  forget() { this.stop?.(); this.token = this.name = undefined; this.store.del(TOKEN); }
  async logOut() { try { await this.ask('POST', '/logout', {}); } catch { /* it runs out by itself */ } this.forget(); }
  async remove() { await this.ask('DELETE', '/account'); this.forget(); }

  get shelf() {
    const at = (k) => '/docs/' + encodeURIComponent(k), snap = (id, d) => ({ id, exists: !!d, data: () => ({ v: d.v, n: d.n }) });
    return {
      onSnapshot: (got, bad) => {
        this.stop?.(); let on = true, first = true;
        const look = async () => { if (!on || (!first && globalThis.document?.hidden)) return; try { const { docs } = await this.ask('GET', '/docs'); if (!on) return; first = false; got({ docs: docs.map((d) => snap(d.id, d)), metadata: { fromCache: false } }); } catch (e) { if (on && first) { this.stop(); bad(e); } } };
        const timer = setInterval(look, this.look); timer.unref?.(); globalThis.document?.addEventListener('visibilitychange', look);
        this.stop = () => { on = false; clearInterval(timer); globalThis.document?.removeEventListener('visibilitychange', look); this.stop = null; }; look();
      },
      doc: (k) => ({ get: async () => snap(k, (await this.ask('GET', at(k))).doc), set: (d) => this.ask('PUT', at(k), d), delete: () => this.ask('DELETE', at(k)) }),
      // Saves only if this computer opened the file last. Returns what is there instead if it did not.
      guarded: async (k, d, owner) => { try { await this.ask('PUT', at(k), { ...d, owner }); return null; } catch (e) { if (e.code === 409) return e; throw e; } },
    };
  }
}
