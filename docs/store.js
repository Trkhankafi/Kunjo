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

  const local = {
    all: () => ls.get('kunjo.trees', {}), has(id) { return !!(mem || this.all())[id]; }, save(id, t) { const a = mem || this.all(); if (t) a[id] = t; else delete a[id]; if (!ls.set('kunjo.trees', a)) mem = a; }, find(id) { const t = (mem || this.all())[id]; if (!t) throw fail('gone'); return t; },
    async create(b) { const id = rand(8), key = rand(10); this.save(id, { ...b, key, gifts: [] }); return { id, key }; },
    async read(id, key) { const t = this.find(id), owner = t.key === key, open = Date.now() >= t.openAt; return { id, shared: false, name: t.name, occasion: t.occasion, openAt: t.openAt, tree: t.tree, sky: t.sky, owner, gifts: t.gifts.map(g => ({ id: g.id, kind: g.kind, color: g.color, opened: g.opened, ...(owner && { from: g.from, hint: g.hint }), ...(owner && open && { msg: g.msg }) })) }; },
    async gift(id, g) { const t = this.find(id); if (t.gifts.length >= LIMIT) throw fail('full'); const n = { ...g, id: rand(8), opened: false }; t.gifts.push(n); this.save(id, t); return { id: n.id }; },
    own(id, key) { const t = this.find(id); if (t.key !== key) throw fail('gone'); return t; },
    async edit(id, key, b) { const t = this.own(id, key); Object.assign(t, b); this.save(id, t); }, async opened(id, key, gid) { const t = this.own(id, key), g = t.gifts.find(g => g.id === gid); if (g && Date.now() >= t.openAt) { g.opened = true; this.save(id, t); } },
    async drop(id, key, gid) { const t = this.own(id, key); t.gifts = t.gifts.filter(g => g.id !== gid); this.save(id, t); }, async destroy(id, key) { this.own(id, key); this.save(id, null); }
  };
  let mem = null;

  async function call(method, path, key, body) {
    let r; try { r = await fetch(SERVER + '/api' + path, { method, headers: { ...(key && { 'x-key': key }), ...(body && { 'content-type': 'application/json' }) }, body: body && JSON.stringify(body) }); } catch { throw fail('net'); }
    const j = await r.json().catch(() => ({})); if (!r.ok) throw fail(j.error || 'net'); return j;
  }
  const remote = {
    create: b => call('POST', '/trees', null, b), read: async (id, key) => ({ ...await call('GET', '/trees/' + id, key), shared: true }), gift: (id, g) => call('POST', `/trees/${id}/gifts`, null, g), edit: (id, key, b) => call('PATCH', '/trees/' + id, key, b),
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
