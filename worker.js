// Kunjo server: a Cloudflare Worker. Each tree is one Durable Object, so nothing needs setting up by hand.
import { DurableObject } from 'cloudflare:workers';
const AZ = 'abcdefghjkmnpqrstuvwxyz23456789', LIMIT = 150, DAY = 864e5;
const rand = n => { let s = ''; while (s.length < n) for (const b of crypto.getRandomValues(new Uint8Array(n))) if (b < 248 && s.length < n) s += AZ[b % 31]; return s; };
// Any page may call this server, so the site can also run on GitHub Pages. Nothing here relies on cookies: owners prove themselves with their key.
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, PATCH, DELETE', 'access-control-allow-headers': 'content-type, x-key', 'access-control-max-age': '86400' };
const json = (b, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, 'content-type': 'application/json', 'cache-control': 'no-store' } }), no = (error, status) => json({ error }, status);
const pick = (v, list) => list.includes(v) ? v : list[0], text = (v, n) => typeof v === 'string' ? v.trim().slice(0, n) : '';
const TREES = ['flame', 'jarul', 'golden', 'cherry', 'fir'], SKIES = ['day', 'dusk', 'night'], KINDS = ['box', 'flower', 'lantern', 'butterfly'], HUES = ['red', 'gold', 'pink', 'violet', 'blue', 'leaf'];
const hash = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');

export default {
  async fetch(req, env) {
    const { pathname } = new URL(req.url); if (!pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (pathname === '/api/health') return json({ kunjo: true });
    let body = {}; if (req.method === 'POST' || req.method === 'PATCH') { const s = await req.text(); if (s.length > 8192) return no('big', 413); try { body = JSON.parse(s) || {}; } catch { return no('bad', 400); } }
    const [, id, , gid] = /^\/api\/trees(?:\/([a-z0-9]{8})(\/gifts(?:\/([a-z0-9]{8}))?)?)?$/.exec(pathname) || [], gifts = pathname.includes('/gifts');
    const tree = i => env.TREE.get(env.TREE.idFromName(i)), key = req.headers.get('x-key') || '';
    if (pathname === '/api/trees' && req.method === 'POST') {
      const name = text(body.name, 30), openAt = Number(body.openAt), now = Date.now(); if (!name || !(openAt > now) || openAt > now + 370 * DAY) return no('bad', 400);
      const i = rand(8), k = rand(10); await tree(i).plant({ id: i, name, openAt, occasion: text(body.occasion, 20), tree: pick(body.tree, TREES), sky: pick(body.sky, SKIES), key: await hash(k) }); return json({ id: i, key: k }, 201);
    }
    if (!id) return no('gone', 404);
    const T = tree(id), k = key ? await hash(key) : '', m = req.method; let r;
    if (!gifts) r = m === 'GET' ? await T.read(k) : m === 'PATCH' ? await T.edit(k, { tree: pick(body.tree, TREES), sky: pick(body.sky, SKIES) }) : m === 'DELETE' ? await T.destroy(k) : { error: 'bad' };
    else if (!gid && m === 'POST') { const msg = text(body.msg, 600); if (!msg) return no('bad', 400); r = await T.give({ id: rand(8), kind: pick(body.kind, KINDS), color: pick(body.color, HUES), msg, from: text(body.from, 30), hint: text(body.hint, 50) }, req.headers.get('cf-connecting-ip') || ''); }
    else r = gid && m === 'PATCH' ? await T.opened(k, gid) : gid && m === 'DELETE' ? await T.drop(k, gid) : { error: 'bad' };
    return r.error ? no(r.error, { gone: 404, busy: 429, full: 409 }[r.error] || 400) : json(r);
  }
};

export class Tree extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.s = ctx.storage; this.hits = new Map(); }
  async plant(t) { await this.s.put('tree', t); }
  async all() { return [...(await this.s.list({ prefix: 'g:' })).values()].sort((a, b) => a.at - b.at); }
  async mine(k) { const t = await this.s.get('tree'); return t && k && t.key === k ? t : null; }
  // The seal lives here: messages leave the server only for the owner, only once the day has come.
  async read(k) { const t = await this.s.get('tree'); if (!t) return { error: 'gone' }; const { key, ...pub } = t, owner = !!k && key === k, open = Date.now() >= t.openAt; return { ...pub, owner, gifts: (await this.all()).map(g => ({ id: g.id, kind: g.kind, color: g.color, opened: !!g.opened, ...(owner && { from: g.from, hint: g.hint }), ...(owner && open && { msg: g.msg }) })) }; }
  async give(g, ip) {
    if (!await this.s.get('tree')) return { error: 'gone' }; const now = Date.now(), h = (this.hits.get(ip) || []).filter(x => now - x < 6e4); if (h.length >= 6) return { error: 'busy' }; h.push(now); this.hits.set(ip, h); if (this.hits.size > 500) this.hits.clear();
    if ((await this.s.list({ prefix: 'g:' })).size >= LIMIT) return { error: 'full' }; await this.s.put('g:' + g.id, { ...g, at: now, opened: false }); return { id: g.id };
  }
  async edit(k, b) { const t = await this.mine(k); if (!t) return { error: 'gone' }; await this.s.put('tree', { ...t, ...b }); return { ok: true }; }
  async opened(k, id) { const t = await this.mine(k), g = t && await this.s.get('g:' + id); if (!g || Date.now() < t.openAt) return { error: 'gone' }; await this.s.put('g:' + id, { ...g, opened: true }); return { ok: true }; }
  async drop(k, id) { if (!await this.mine(k)) return { error: 'gone' }; await this.s.delete('g:' + id); return { ok: true }; }
  async destroy(k) { if (!await this.mine(k)) return { error: 'gone' }; await this.s.deleteAll(); return { ok: true }; }
}
