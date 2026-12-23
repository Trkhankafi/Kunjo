// Where trees live: on the gift server (worker.js) when there is one, otherwise only in this browser.
window.Store = (() => {
  // Address of the gift server. Empty means the same address as this page, which is right when Cloudflare serves the whole site.
  // GitHub Pages can only serve files, so to switch on sharing there, put the Worker's address here, such as 'https://kunjo.example.workers.dev'.
  const SERVER = '';
  const ls = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } } };
  const AZ = 'abcdefghjkmnpqrstuvwxyz23456789', rand = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => AZ[b % AZ.length]).join('');
  const LIMIT = 150, fail = c => Object.assign(new Error(c), { code: c });
  let hosted = null; // null: not known yet
  // Asked once, before the heavy 3D work. No answer at all means a bad connection, not a missing server, so that still counts as having one.
  const filesOnly = !/^https?:$/.test(location.protocol) || /\.github\.io$/.test(location.hostname);
  const probe = window.claude ? false : SERVER ? true : filesOnly ? false : fetch('/api/health').then(r => r.ok ? r.json().then(j => j.kunjo === true, () => false) : false, () => true);

  // Recordings are too big for localStorage, so without a server they go in the browser's own database.
  const db = {
    open: () => db.p ||= new Promise((ok, no) => { const r = indexedDB.open('kunjo', 1); r.onupgradeneeded = () => r.result.createObjectStore('voices'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }),
    async run(mode, f) { const d = await db.open(); return new Promise((ok, no) => { const x = d.transaction('voices', mode), q = f(x.objectStore('voices')); x.oncomplete = () => ok(q?.result); x.onerror = x.onabort = () => no(x.error); }); },
    drop: ids => ids.length ? db.run('readwrite', s => { ids.forEach(i => s.delete(i)); }).catch(() => { }) : null
  };

  const local = {
    all: () => ls.get('kunjo.trees', {}), has(id) { return !!(mem || this.all())[id]; }, save(id, t) { const a = mem || this.all(); if (t) a[id] = t; else delete a[id]; if (!ls.set('kunjo.trees', a)) mem = a; }, find(id) { const t = (mem || this.all())[id]; if (!t) throw fail('gone'); return t; },
    async create(b) { const id = rand(8), key = rand(10); this.save(id, { ...b, key, gifts: [] }); return { id, key }; },
    async read(id, key) { const t = this.find(id), owner = t.key === key, open = Date.now() >= t.openAt; return { id, shared: false, name: t.name, occasion: t.occasion, openAt: t.openAt, tree: t.tree, sky: t.sky, owner, gifts: t.gifts.map(g => ({ id: g.id, kind: g.kind, color: g.color, opened: g.opened, ...(owner && { from: g.from, hint: g.hint, voice: g.voice || 0 }), ...(owner && open && { msg: g.msg, wave: g.wave }) })) }; },
    async gift(id, { voice, ...g }) {
      const n = { ...g, id: rand(8), opened: false, ...(voice && { voice: voice.secs, wave: voice.wave }) }; if (this.find(id).gifts.length >= LIMIT) throw fail('full');
      if (voice) try { const data = await voice.blob.arrayBuffer(); await db.run('readwrite', s => s.put({ type: voice.blob.type, data }, n.id)); } catch { throw fail('noroom'); }
      const t = this.find(id); t.gifts.push(n); this.save(id, t); return { id: n.id };
    },
    async voice(id, key, gid) { if (Date.now() < this.own(id, key).openAt) throw fail('gone'); const v = await db.run('readonly', s => s.get(gid)).catch(() => null); if (!v) throw fail('novoice'); return new Blob([v.data], { type: v.type }); },
    own(id, key) { const t = this.find(id); if (t.key !== key) throw fail('gone'); return t; },
    async edit(id, key, b) { const t = this.own(id, key); Object.assign(t, b); this.save(id, t); }, async opened(id, key, gid) { const t = this.own(id, key), g = t.gifts.find(g => g.id === gid); if (g && Date.now() >= t.openAt) { g.opened = true; this.save(id, t); } },
    async drop(id, key, gid) { const t = this.own(id, key); t.gifts = t.gifts.filter(g => g.id !== gid); this.save(id, t); await db.drop([gid]); }, async destroy(id, key) { const v = this.own(id, key).gifts.filter(g => g.voice).map(g => g.id); this.save(id, null); await db.drop(v); }
  };
  let mem = null;

  async function call(method, path, key, body, blob) {
    const form = body instanceof FormData; let r; try { r = await fetch(SERVER + '/api' + path, { method, headers: { ...(key && { 'x-key': key }), ...(body && !form && { 'content-type': 'application/json' }) }, body: form ? body : body && JSON.stringify(body) }); if (blob && r.ok) return await r.blob(); } catch { throw fail('net'); }
    const j = await r.json().catch(() => ({})); if (!r.ok) throw fail(j.error || 'net'); return j;
  }
  const remote = {
    create: b => call('POST', '/trees', null, b), read: async (id, key) => ({ ...await call('GET', '/trees/' + id, key), shared: true }), 
    gift(id, { voice, ...g }) { if (!voice) return call('POST', `/trees/${id}/gifts`, null, g); const f = new FormData(); f.append('gift', JSON.stringify({ ...g, secs: voice.secs, wave: voice.wave })); f.append('voice', voice.blob, 'voice'); return call('POST', `/trees/${id}/gifts`, null, f); },
    voice: (id, key, g) => call('GET', `/trees/${id}/gifts/${g}/voice`, key, null, true),
    edit: (id, key, b) => call('PATCH', '/trees/' + id, key, b),
    opened: (id, key, g) => call('PATCH', `/trees/${id}/gifts/${g}`, key, {}), drop: (id, key, g) => call('DELETE', `/trees/${id}/gifts/${g}`, key), destroy: (id, key) => call('DELETE', '/trees/' + id, key)
  };
  const api = {
    LIMIT, get hosted() { return hosted; },
    async ready() { hosted = await probe; },
    keys: () => ls.get('kunjo.keys', {}), remember(id, v) { const k = this.keys(); if (v) k[id] = v; else delete k[id]; ls.set('kunjo.keys', k); },
    pref: (k, v) => v === undefined ? ls.get('kunjo.' + k, null) : ls.set('kunjo.' + k, v)
  };
  // A tree planted before the server was switched on stays reachable in its own browser.
  for (const f of Object.keys(remote)) api[f] = (...a) => hosted && (f === 'create' || !local.has(a[0])) ? remote[f](...a) : local[f](...a);
  return api;
})();
