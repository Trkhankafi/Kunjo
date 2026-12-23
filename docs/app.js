{
const $ = s => document.querySelector(s), side = $('#side'), tag = $('#tag'), letter = $('#letter'), sheet = $('#sheet');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const wide = () => innerWidth > 820;
const S = { lang: Store.pref('lang') || (/^bn/.test(navigator.language) ? 'bn' : 'en'), view: 'home', tree: null, id: null, key: null, skyPick: null, last: null, err: '', busy: false, ask: false,
  mk: { name: '', occ: 'christmas', date: '', tree: 'flame', sky: 'day' }, gift: { kind: 'box', color: 'red', msg: '', from: '', hint: '', voice: null }, code: '', rec: '', vErr: '' }; // rec: '', 'ask' or 'on'
const t = (k, v = {}) => { const s = WORDS[S.lang][k] ?? WORDS.en[k] ?? k; return typeof s === 'string' ? s.replace(/\{(\w)\}/g, (_, x) => v[x] ?? '') : s; };
const h = (k, v = {}) => esc(t(k, v));
const loc = () => S.lang === 'bn' ? 'bn-BD' : 'en-GB', num = n => n.toLocaleString(loc());
const dateOf = ms => new Date(ms).toLocaleDateString(loc(), { day: 'numeric', month: 'long', ...(new Date(ms).getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) });
const isOpen = () => S.tree && Date.now() >= S.tree.openAt;
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const nextDay = (m, d) => { const n = new Date(), x = new Date(n.getFullYear(), m, d); if (x <= n) x.setFullYear(x.getFullYear() + 1); return iso(x); };
const plus = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };

const svg = (p, f) => `<svg viewBox="0 0 24 24" aria-hidden="true" ${f ? '' : 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"'}>${p}</svg>`;
const I = {
  x: svg('<path d="M6 6l12 12M18 6L6 18"/>'), eye: svg('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>'), list: svg('<path d="M4 6h16v11H10l-4 3v-3H4z"/><path d="M8 10h8M8 13h5"/>'), cam: svg('<path d="M4 8h3l1.5-2.5h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.2"/>'), brush: svg('<path d="M20 4l-9 9M11 13c-3-.5-4.5 1.5-4.5 3.5S5 19.5 3.5 19.5c3 1.5 9.5 1 9.5-3.5 0-1.5-1-2.5-2-3z"/>'), bin: svg('<path d="M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7"/>'),
  day: svg('<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.400 1.400M17.3 17.3l1.400 1.400M18.7 5.3l-1.400 1.400M6.7 17.3l-1.400 1.400"/>'), dusk: svg('<path d="M7.5 16a4.5 4.5 0 0 1 9 0M2.5 16h2M19.5 16h2M5.600 9.3L7 10.7M18.400 9.3L17 10.7M12 5v2.5M3 20h18"/>'), night: svg('<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.800 6.800 0 0 0 10.5 10.5z"/>'),
  on: svg('<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>'), off: svg('<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5"/>'),
  mic: svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>'), play: svg('<path d="M8 5.2v13.6a1 1 0 0 0 1.5.9l11-6.8a1 1 0 0 0 0-1.8l-11-6.8A1 1 0 0 0 8 5.2z" fill="currentColor"/>', 1), pause: svg('<path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z" fill="currentColor"/>', 1), stop: svg('<rect x="6.5" y="6.5" width="11" height="11" rx="2" fill="currentColor"/>', 1)
};
const shape = (k, c = 'currentColor') => `<svg viewBox="0 0 32 32" aria-hidden="true" fill="${c}">${{
  box: '<path d="M5 15h10v12H7a2 2 0 0 1-2-2zM17 15h10v10a2 2 0 0 1-2 2h-8zM3.5 9H15v4.5H3.5zM17 9h11.5v4.5H17z"/><path d="M16 8.5C12 8.5 8.5 7.5 9 5s5-2 7 3.5c2-5.5 6.5-6 7-3.5s-3 3.5-7 3.5z"/>',
  flower: '<circle cx="16" cy="6.5" r="4.2"/><circle cx="21.7" cy="10.7" r="4.2"/><circle cx="19.5" cy="17" r="4.2"/><circle cx="12.5" cy="17" r="4.2"/><circle cx="10.3" cy="10.7" r="4.2"/><circle cx="16" cy="12.2" r="3" fill="#efcb6a"/><path d="M15 20h2v10h-2z"/><path d="M17 28c1-4 4-5 7-5-.5 4-3 5.5-7 5z"/>',
  lantern: '<path d="M15.2 1h1.600v5h-1.600zM11 5.5h10v2.5H11zM11 22h10v2.5H11zM10.5 8.800C6 11.5 6 18.5 10.5 21.2h2C9.5 18 9.5 12 12.5 8.800zM14.5 8.800c-3 3.5-3 9 0 12.400h3c3-3.400 3-8.900 0-12.400zM19.5 8.800c3 3.2 3 9.2 0 12.400h2c4.5-2.7 4.5-9.7 0-12.400zM13 25.5h1.5V30H13zM17.5 25.5H19V30h-1.5z"/>',
  butterfly: '<path d="M15 15C13 8 7 4 3 5.5 1 9 4 16 9 17c-4 .5-5.5 4-4 7.5 3.5 2.5 9-1 10-6.5zM17 15c2-7 8-11 12-9.5C31 9 28 16 23 17c4 .5 5.5 4 4 7.5-3.5 2.5-9-1-10-6.5z"/><path d="M15.2 11.5h1.600v13h-1.600z"/>'
}[k]}</svg>`;
const KINDS = ['box', 'flower', 'lantern', 'butterfly'], HUES = ['red', 'gold', 'pink', 'violet', 'blue', 'leaf'];
const SAMPLE = [['box', 'red'], ['flower', 'pink'], ['box', 'gold'], ['lantern', 'gold'], ['box', 'blue'], ['lantern', 'red'], ['butterfly', 'violet'], ['butterfly', 'gold'], ['box', 'pink']];
let sample = SAMPLE.map(([kind, color], i) => ({ id: 's' + i, kind, color, opened: false }));
const sampleText = id => { const [from, hint, msg] = t('samples')[+id.slice(1)]; return { from, hint, msg }; };

/* ---------- sound: soft plucks made in the browser ---------- */
const Snd = (() => {
  let ac, out, on = false, timer; const N = [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3, 659.3, 784, 880];
  function start() { ac = new (window.AudioContext || webkitAudioContext)(); out = ac.createGain(); out.gain.value = .5; const d = ac.createDelay(1), f = ac.createGain(), lp = ac.createBiquadFilter(); d.delayTime.value = .38; f.gain.value = .38; lp.type = 'lowpass'; lp.frequency.value = 2200; out.connect(ac.destination); out.connect(d); d.connect(lp); lp.connect(f); f.connect(d); f.connect(ac.destination); }
  function pluck(f, at = 0, v = .12, len = 1.6) { if (!on) return; const T = ac.currentTime + at; for (const [m, g] of [[1, 1], [2.01, .32], [5.4, .07]]) { const o = ac.createOscillator(), a = ac.createGain(); o.frequency.value = f * m; a.gain.setValueAtTime(0, T); a.gain.linearRampToValueAtTime(v * g, T + .006); a.gain.exponentialRampToValueAtTime(.0001, T + len / m); o.connect(a).connect(out); o.start(T); o.stop(T + len); } }
  function bird() { const T = ac.currentTime, o = ac.createOscillator(), a = ac.createGain(), b = 2300 + Math.random() * 1200; a.gain.value = 0; for (let i = 0; i < 3; i++) { const s = T + i * .13; o.frequency.setValueAtTime(b, s); o.frequency.exponentialRampToValueAtTime(b * 1.35, s + .07); a.gain.setValueAtTime(0, s); a.gain.linearRampToValueAtTime(.014, s + .02); a.gain.linearRampToValueAtTime(0, s + .09); } o.connect(a).connect(out); o.start(T); o.stop(T + .5); }
  let last = 4; function tick() { if (!on) return; if (!document.hidden) { last = Math.max(0, Math.min(9, last + (Math.random() * 5 | 0) - 2)); pluck(N[last], 0, .055, 2.4); if (Math.random() < .3) pluck(N[Math.max(0, last - 4)] / 2, .02, .06, 3); if (Math.random() < .12) bird(); } timer = setTimeout(tick, 420 + Math.random() * 1300); }
  return { get on() { return on; }, set(v) { try { if (v && !ac) start(); on = v; clearTimeout(timer); if (v) { ac.resume(); tick(); } else ac?.suspend(); } catch { on = false; } }, hush(v) { if (ac) out.gain.setTargetAtTime(v ? 0 : .5, ac.currentTime, .08); }, open() { [0, 2, 4, 5, 7, 9].forEach((n, i) => pluck(N[n], .3 + i * .085, .13, 2)); }, tap() { pluck(N[5 + Math.random() * 4 | 0], 0, .08); }, plant() { [0, 3, 5].forEach((n, i) => pluck(N[n], i * .12, .12)); } };
})();

/* ---------- small helpers ---------- */
let toastT; const toast = m => { const e = $('#toast'); e.textContent = m; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 2600); };
async function copy(text, btn) { try { await navigator.clipboard.writeText(text); } catch { const a = document.createElement('textarea'); a.value = text; document.body.append(a); a.select(); document.execCommand('copy'); a.remove(); } const o = btn.textContent; btn.textContent = t('copied'); setTimeout(() => btn.textContent = o, 1600); }
const link = () => `${location.origin}${location.pathname}#t-${S.id}`;
const errText = e => t(e.code === 'gone' && !Store.hosted ? 'goneLocal' : { gone: 'gone', full: 'full', busy: 'busy', big: 'vBig', noroom: 'vKeep', novoice: 'vGone' }[e.code] || 'net', { c: num(Store.LIMIT) });
function left() { let m = Math.floor((S.tree.openAt - Date.now()) / 6e4); if (m < 1) return t('soon'); const d = m / 1440 | 0, hr = m % 1440 / 60 | 0; m %= 60; return [d && t(d === 1 ? 'd1' : 'd', { c: num(d) }), hr && t('h', { c: num(hr) }), !d && m && t('m', { c: num(m) })].filter(Boolean).join(' '); }
const radios = (name, list, val, cls = '', inner) => `<div class="pick ${cls}">${list.map(k => `<label><input type="radio" name="${name}" value="${k}" ${k === val ? 'checked' : ''} ${cls === 'dots' ? `aria-label="${h(k)}"` : ''}>${inner(k)}</label>`).join('')}</div>`;

/* ---------- voice messages ---------- */
const clock = s => `${num(Math.floor(s / 60))}:${Math.floor(s % 60).toLocaleString(loc(), { minimumIntegerDigits: 2 })}`;
const player = (id, secs, wave, more = '', focus = '') => `<div class="voice" data-v="${esc(id)}"><button type="button" class="round" data-do="play" data-id="${esc(id)}" aria-label="${h('vPlay')}" ${focus}>${I.play}</button><span class="bars" aria-hidden="true">${[...String(wave)].map(n => `<i style="height:${12 + (+n || 0) * 9.7}%"></i>`).join('')}</span><output>${clock(secs)}</output>${more}</div>`;
function voiceBox() {
  const v = S.gift.voice;
  if (S.rec === 'ask') return `<div class="voice"><span class="round">${I.mic}</span><span role="status">${h('vAsk')}</span></div>`;
  if (S.rec === 'on') return `<div class="voice on"><button type="button" class="round" data-do="recStop" aria-label="${h('vStop')}">${I.stop}</button><span class="bars" id="live" aria-hidden="true">${'<i></i>'.repeat(40)}</span><output id="recT">${clock(0)}</output></div><p class="small" role="status">${h('vRec')}</p>`;
  if (v) return player('draft', v.secs, v.wave, `<button type="button" class="icon" data-do="recDrop" aria-label="${h('vDrop')}">${I.bin}</button>`) + (v.quiet ? `<p class="small" role="status">${h('vQuiet')}</p>` : '');
  if (!Voice.can()) return window.claude ? `<p class="small">${h('vSite')} <a href="https://trkhankafi.github.io/Kunjo/" target="_blank" rel="noopener">trkhankafi.github.io/Kunjo</a></p>` : `<p class="small">${h('vNo')}</p>`;
  return `<button type="button" class="btn rec" data-do="rec">${I.mic}${h('vAdd')}</button>${S.vErr ? `<p class="err" role="alert">${esc(S.vErr)}</p>` : `<p class="small">${h('vMax', { n: S.tree.name })}</p>`}`;
}
function drawVoice(focus) { const e = $('#voice'); if (!e) return; e.innerHTML = voiceBox(); if (focus) e.querySelector('button')?.focus({ preventScroll: true }); fit(); }
let turn = null, recording = null; // turn: the recording this form is waiting for
function live(s, all) {
  const b = $('#live'), o = $('#recT'); if (!b) return; const last = all.slice(-40), gap = 40 - last.length;
  [...b.children].forEach((e, i) => { e.style.height = 8 + 92 * (i < gap ? 0 : Math.min(1, last[i - gap] * 5) ** .7) + '%'; });
  o.textContent = clock(s); o.classList.toggle('late', s >= Voice.MAX - 10); if (glOk) Garden.say('draft', Math.min(1, all.at(-1) * 5));
}
// Keeps every copy of a player in step with the sound, and lets the gift in the garden move to it.
const shown = (id, secs, wave) => (st, at) => {
  const on = st === 'play' || st === 'wait', k = Math.min(1, at / secs), n = Math.round(k * 40); Snd.hush(on); if (glOk) Garden.say(id, st === 'play' ? (+String(wave)[Math.min(39, k * 40 | 0)] || 0) / 9 : 0);
  for (const e of document.querySelectorAll(`.voice[data-v="${CSS.escape(id)}"]`)) {
    if (e.dataset.st !== st) { e.dataset.st = st; const b = e.querySelector('.round'); b.innerHTML = on ? I.pause : I.play; b.setAttribute('aria-label', t(on ? 'vPause' : 'vPlay')); }
    if (e.dataset.n !== String(n)) { e.dataset.n = n; e.querySelectorAll('.bars i').forEach((x, i) => x.classList.toggle('d', i < n)); }
    e.querySelector('output').textContent = clock(st === 'stop' ? secs : at);
  }
};
function dropRecording() { turn = null; if (S.rec) Snd.hush(false); S.rec = ''; Voice.cancel(); }

/* ---------- screens ---------- */
const V = {
  home() {
    const ks = Object.entries(Store.keys()); return `<div class="sky home"><div id="title"><h1>${h('title')}</h1><p class="sub">${h('sub')}</p></div>
    <div class="row"><button class="btn main" data-do="make">${h('make')}</button>${Store.hosted === false ? '' : `<button class="btn" data-do="code">${h('code')}</button>`}</div>
    ${ks.length ? `<div class="mine"><b>${h('yours')}</b><div class="row">${ks.map(([id, k]) => `<button class="btn" data-do="mine" data-id="${esc(id)}">${esc(k.name)}</button>`).join('')}</div></div>` : ''}
    <p class="note">${h('tryit')}</p></div>`;
  },
  make() {
    const m = S.mk; return `<section class="card"><button class="icon x" data-do="home" aria-label="${h('close')}">${I.x}</button><h2>${h('mkTitle')}</h2><form data-form="make" novalidate>
    <div><label class="l" for="name">${h('name')}</label><input type="text" id="name" name="name" maxlength="30" autocomplete="given-name" placeholder="${h('namePh')}" value="${esc(m.name)}"></div>
    <fieldset><legend>${h('occ')}</legend>${radios('occ', ['christmas', 'newyear', 'birthday', 'other'], m.occ, '', k => `<span>${h(k)}</span>`)}</fieldset>
    <div ${m.occ === 'christmas' || m.occ === 'newyear' ? 'hidden' : ''}><label class="l" for="date">${h('date')}</label><input type="date" id="date" name="date" min="${plus(1)}" max="${plus(366)}" value="${esc(m.date)}"></div>
    <fieldset><legend>${h('kind')}</legend>${radios('tree', Object.keys(Garden.TREES), m.tree, '', k => `<span><i style="background:${Garden.TREES[k].fir ? Garden.TREES[k].leaves[0] : Garden.TREES[k].petals[0]}"></i>${h(k)}</span>`)}</fieldset>
    <fieldset><legend>${h('skyL')}</legend>${radios('sky', ['day', 'dusk', 'night'], m.sky, '', k => `<span>${h(k)}</span>`)}</fieldset>
    <p class="err" role="alert" ${S.err ? '' : 'hidden'}>${esc(S.err)}</p>
    <div><button class="btn main wide" ${S.busy ? 'disabled' : ''}>${h(S.busy ? 'planting' : 'plant')}</button><p class="small" style="margin-top:10px">${h('opensOn', { d: m.date || m.occ === 'christmas' || m.occ === 'newyear' ? dateOf(new Date(pickDate() + 'T00:00').getTime()) : '…' })}. ${h('dateNote')}</p></div></form></section>`;
  },
  code() { return `<section class="card"><button class="icon x" data-do="home" aria-label="${h('close')}">${I.x}</button><h2>${h('codeT')}</h2><form data-form="code" novalidate><div><label class="l" for="codeIn">${h('codeL')}</label><input type="text" id="codeIn" name="code" autocapitalize="none" autocomplete="off" spellcheck="false" maxlength="40" placeholder="${h('codePh')}" value="${esc(S.code)}"></div><p class="err" role="alert" ${S.err ? '' : 'hidden'}>${esc(S.err)}</p><button class="btn main wide" ${S.busy ? 'disabled' : ''}>${h('codeGo')}</button></form></section>`; },
  owner() {
    const T = S.tree, n = T.gifts.length, o = T.gifts.filter(g => g.opened).length, open = isOpen();
    if (S.ask) return `<section class="card"><h2>${h('del')}</h2><p class="lead">${h('delSure')}</p><div class="btns two"><button class="btn" data-do="askNo">${h('keep')}</button><button class="btn main" data-do="destroy">${h('delYes')}</button></div></section>`;
    return `<section class="card"><h2>${h('owned', { n: T.name })}</h2>
    ${open ? `<p class="lead">${h(!n ? 'noGifts' : o < n ? 'openNow' : 'allOpen')}</p>` : `<p class="big" id="left">${h('opensIn', { t: left() })}</p>`}
    ${n ? `<p class="lead"><b>${n === 1 ? h('gifts1') : h('giftsN', { c: num(n) })}</b>${open ? `, ${h('openedN', { c: num(o) })}` : `. ${h('opensOn', { d: dateOf(T.openAt) })}.`}</p>` : open ? '' : `<p class="lead">${h('opensOn', { d: dateOf(T.openAt) })}.</p>`}
    ${!n && !open ? `<p class="lead">${h('noGifts')}${T.shared ? ' ' + h('noGiftsShare') : ''}</p>` : ''}
    <div class="btns">${open && o < n ? `<button class="btn main" data-do="next">${h(o ? 'openNext' : 'openFirst')}</button>` : ''}
    ${T.shared ? `<button class="btn ${open && o < n ? '' : 'main'}" data-do="copyLink">${h('copy')}</button><a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(t('waText', { d: dateOf(T.openAt), u: link() }))}">${h('wa')}</a>` : `<button class="btn ${open && o < n ? '' : 'main'}" data-do="asFriend">${h('asFriend')}</button>`}</div>
    ${T.shared ? `<p class="small" style="margin-top:12px">${h('shareNote')}</p>` : `<p class="local">${h('local')}</p>`}
    <hr><div class="links">${T.shared ? `<button data-do="asFriend">${I.eye}${h('asFriend')}</button>` : ''}<button data-do="all">${I.list}${h('readAll')}</button><button data-do="photo">${I.cam}${h('photo')}</button><button data-do="look">${I.brush}${h('look')}</button><button data-do="ask">${I.bin}${h('del')}</button></div>
    ${T.shared ? `<hr><b style="font-weight:600">${h('mycode')}</b><div class="code"><output>${esc(S.id)}-${esc(S.key)}</output><button class="btn" data-do="copyCode">${h('copyCode')}</button></div><p class="small">${h('codeNote')}</p>` : ''}</section>`;
  },
  look() { const T = S.tree; return `<section class="card"><h2>${h('look')}</h2><form data-form="look"><fieldset><legend>${h('kind')}</legend>${radios('tree', Object.keys(Garden.TREES), T.tree, '', k => `<span><i style="background:${Garden.TREES[k].fir ? Garden.TREES[k].leaves[0] : Garden.TREES[k].petals[0]}"></i>${h(k)}</span>`)}</fieldset><fieldset><legend>${h('skyL')}</legend>${radios('sky', ['day', 'dusk', 'night'], T.sky, '', k => `<span>${h(k)}</span>`)}</fieldset><button class="btn main wide">${h('done')}</button></form></section>`; },
  guest() {
    const T = S.tree, n = T.gifts.length; return `<section class="card"><h2>${h('owned', { n: T.name })}</h2><p class="lead">${h(isOpen() ? 'guestOpen' : 'guest', { n: T.name, d: dateOf(T.openAt) })}</p>${isOpen() ? '' : `<p class="big" id="left">${h('opensIn', { t: left() })}</p>`}<p class="lead"><b>${n === 1 ? h('gifts1') : h('giftsN', { c: num(n) })}</b></p>
    <div class="btns"><button class="btn main" data-do="give">${h('leave')}</button>${S.key ? `<button class="btn" data-do="asOwner">${h('asOwner')}</button>` : `<button class="btn" data-do="make">${h('mine')}</button>`}</div></section>`;
  },
  give() {
    const g = S.gift, n = S.tree.name; return `<section class="card"><button class="icon x" data-do="guest" aria-label="${h('close')}">${I.x}</button><h2>${h('gTitle', { n })}</h2><form data-form="give" novalidate>
    <fieldset><legend>${h('shape')}</legend>${radios('kind', KINDS, g.kind, 'shape', k => `<span>${shape(k)}${h(k)}</span>`)}</fieldset>
    <fieldset><legend>${h('colour')}</legend>${radios('color', HUES, g.color, 'dots', k => `<span style="--c:${Garden.COLORS[k]}"></span>`)}</fieldset>
    <div><label class="l" for="msg">${h('msg')} <span class="count" id="cnt">${num(600 - g.msg.length)}</span></label><textarea id="msg" name="msg" maxlength="600" placeholder="${h('msgPh', { n })}">${esc(g.msg)}</textarea><div id="voice">${voiceBox()}</div></div>
    <div class="two"><div><label class="l" for="from">${h('from')}</label><input type="text" id="from" name="from" maxlength="30" placeholder="${h('fromPh')}" value="${esc(g.from)}"></div><div><label class="l" for="hint">${h('hint')}</label><input type="text" id="hint" name="hint" maxlength="50" placeholder="${h('hintPh')}" value="${esc(g.hint)}"></div></div>
    <p class="small" style="margin-top:-8px">${h('hintNote', { n })}</p><p class="err" role="alert" ${S.err ? '' : 'hidden'}>${esc(S.err)}</p><button class="btn main wide" ${S.busy ? 'disabled' : ''}>${h(S.busy ? 'sending' : 'send')}</button></form></section>`;
  },
  sent() { const n = S.tree.name; return `<section class="card"><h2>${h('sentT')}</h2><p class="lead">${h('sentB', { n, d: dateOf(Math.max(S.tree.openAt, Date.now())) })}</p><div class="btns"><button class="btn main" data-do="give">${h('another')}</button>${S.key ? `<button class="btn" data-do="asOwner">${h('asOwner')}</button>` : `<button class="btn" data-do="make">${h('mine')}</button>`}</div></section>`; },
  gone() { return `<section class="card"><h2>${h('codeT')}</h2><p class="lead">${esc(S.err || t('gone'))}</p><div class="btns"><button class="btn main" data-do="home">${h('home')}</button></div></section>`; }
};

function draw() {
  document.documentElement.lang = S.lang; document.body.dataset.view = S.view;
  const keep = document.activeElement?.id, sc = side.querySelector('.card')?.scrollTop, same = side.dataset.v === S.view;
  side.innerHTML = V[S.view](); side.dataset.v = S.view;
  if (same) { if (sc) side.querySelector('.card').scrollTop = sc; if (keep) document.getElementById(keep)?.focus({ preventScroll: true }); }
  $('#lang').textContent = t('lang'); $('#helpBtn').ariaLabel = t('help'); $('#soundBtn').innerHTML = Snd.on ? I.on : I.off; $('#soundBtn').ariaLabel = t(Snd.on ? 'soundOff' : 'soundOn');
  const sk = skyNow(); $('#skyBtn').innerHTML = I[sk]; $('#skyBtn').ariaLabel = `${t('sky')}: ${t(sk)}`; document.documentElement.dataset.sky = sk; near(); fit(); sync();
}
const skyNow = () => S.skyPick || (S.view === 'make' ? S.mk.sky : S.tree ? S.tree.sky : 'day');
function pickDate() { const m = S.mk; return m.occ === 'christmas' ? nextDay(11, 25) : m.occ === 'newyear' ? nextDay(0, 1) : m.date; }

let glOk = true;
function fit() {
  if (!glOk) return; const top = 66;
  if (wide()) { const solo = S.last && S.view === 'home', r = letter.open ? letter.offsetWidth + 30 : 0; Garden.setInset({ l: solo ? 0 : side.offsetLeft + side.offsetWidth * .92, r: solo ? r : r * .7, t: top, b: 24 }); }
  else { const low = letter.open ? letter.offsetHeight + 16 : S.view === 'home' ? innerHeight - (side.querySelector('.row')?.getBoundingClientRect().top ?? innerHeight) + 34 : side.offsetHeight, ti = S.view === 'home' && !letter.open ? $('#title').getBoundingClientRect().bottom : top; Garden.setInset({ l: 0, r: 0, t: ti, b: Math.min(low, innerHeight * .62) }); }
}
let animate = false;
function sync() {
  if (!glOk) return; Garden.setSky(skyNow()); let list;
  if (S.view === 'make') { Garden.setTree(S.mk.tree); list = []; }
  else if (S.tree) { Garden.setTree(S.tree.tree); list = S.tree.gifts.slice(); if (S.view === 'give') list.push({ id: 'draft', kind: S.gift.kind, color: S.gift.color, opened: false }); }
  else { Garden.setTree('flame'); list = sample; }
  Garden.setGifts(list, animate); animate = true; if (S.view === 'give') Garden.focus('draft'); else if (!S.last) Garden.focus(null);
}
function go(v) { dropRecording(); Voice.stop(); S.vErr = ''; S.last = null; S.view = v; S.err = ''; S.busy = false; S.ask = false; Garden.hot && glOk && Garden.hot(null); draw(); }
const setHash = x => { if (location.hash !== x) { mute = true; history.replaceState ? (() => { try { history.replaceState(null, '', x || location.pathname + location.search); mute = false; } catch { location.hash = x; } })() : location.hash = x; } }; let mute = false;

async function openTree(id, key, guest) {
  try { const T = await Store.read(id, key); S.tree = T; S.id = id; S.key = T.owner ? key : null; S.skyPick = null; if (T.owner) Store.remember(id, { key, name: T.name }); setHash('#t-' + id); go(T.owner && !guest ? 'owner' : 'guest'); return true; }
  catch (e) { if (e.code === 'gone' && key && Store.hosted) Store.remember(id, null); throw e; }
}
async function refresh() { if (document.hidden || !S.tree || S.busy || !['owner', 'guest'].includes(S.view) || letter.open || S.ask) return; try { const T = await Store.read(S.id, S.key); if (JSON.stringify(T.gifts) !== JSON.stringify(S.tree.gifts)) { S.tree = T; draw(); } } catch { } }

/* ---------- opening ---------- */
const giftOf = id => S.tree ? S.tree.gifts.find(g => g.id === id) : sample.find(g => g.id === id);
const canRead = () => !S.tree || (S.view === 'owner' && isOpen());
async function openGift(id) {
  const g = giftOf(id); if (!g || !canRead()) return; const isNew = !g.opened, c = S.tree ? g : { ...g, ...sampleText(id) };
  if (S.tree && c.msg === undefined) { try { S.tree = await Store.read(S.id, S.key); } catch (e) { return toast(errText(e)); } return giftOf(id)?.msg !== undefined && openGift(id); }
  S.last = id; letter.open && letter.close(); tag.classList.remove('on'); near(); fit(); if (glOk) { Garden.focus(id); Garden.open(id); } if (isNew) { Snd.open(); g.opened = true; if (S.tree) Store.opened(S.id, S.key, id).catch(() => { }); } else Snd.tap();
  const list = S.tree ? S.tree.gifts : sample, more = list.find(x => !x.opened);
  if (S.tree && c.voice) Voice.load(id, () => Store.voice(S.id, S.key, id)).catch(() => { }); // ready before it is tapped, or iPhones refuse to play it
  $('#letterIn').innerHTML = `<button class="icon x" data-do="shut" aria-label="${h('close')}" style="position:absolute;right:12px;top:14px">${I.x}</button><h2 class="who" id="who"></h2><p class="hint"></p>${c.msg ? '<p class="text"></p>' : ''}${c.voice ? player(id, c.voice, c.wave, '', 'autofocus') : ''}<div class="two">${more ? `<button class="btn main" data-do="nextIn">${h('openNext')}</button>` : ''}<button class="btn" data-do="shut">${h('close')}</button></div>${S.tree ? '' : `<p class="small" style="margin-top:12px">${h('sampleTag')}</p>`}`;
  letter.querySelector('.who').textContent = c.from ? t('fromN', { n: c.from }) : t('anon'); letter.querySelector('.hint').textContent = c.hint || ''; if (c.msg) letter.querySelector('.text').textContent = c.msg;
  const show = () => { if (S.last !== id) return; letter.showModal(); fit(); }; matchMedia('(prefers-reduced-motion: reduce)').matches || !isNew ? show() : setTimeout(show, 1150);
}
// S.last is the gift being opened or read. While it is set, the camera stays with it and the start text steps aside.
const near = () => document.body.classList.toggle('near', !!S.last || S.view === 'give');
letter.addEventListener('cancel', () => { S.last = null; });
letter.addEventListener('close', () => { Voice.stop(); S.last ? fit() : draw(); });
sheet.addEventListener('close', () => Voice.stop());
letter.addEventListener('click', e => { if (e.target === letter) shut(); });
sheet.addEventListener('click', e => { if (e.target === sheet) sheet.close(); });
function shut() { S.last = null; letter.close(); }
function next() { const g = (S.tree ? S.tree.gifts : sample).find(x => !x.opened); if (g) openGift(g.id); }

function showList(ask) {
  const L = S.tree.gifts, open = isOpen(); $('#sheetIn').innerHTML = `<button class="icon x" data-do="closeSheet" aria-label="${h('close')}">${I.x}</button><h2>${h('readAll')}</h2>${L.length ? `<ul class="msgs">${L.map(g => `<li>${shape(g.kind, Garden.COLORS[g.color] || Garden.COLORS.red)}<div><b>${g.from ? h('fromN', { n: g.from }) : h('anon')}</b>${g.hint ? `<p class="small">${esc(g.hint)}</p>` : ''}${g.opened && open ? `${g.msg ? `<p>${esc(g.msg)}</p>` : ''}${g.voice ? player(g.id, g.voice, g.wave) : ''}` : `<p class="small">${open ? h('sealed') : h('wait', { d: dateOf(S.tree.openAt) })}${g.voice ? `. ${h('vInside')}` : ''}</p>`}${open && !g.opened ? `<button class="btn" style="margin-top:8px" data-do="openFrom" data-id="${esc(g.id)}">${h('codeGo')}</button>` : ''}</div>${ask === g.id ? `<button class="btn main" data-do="drop" data-id="${esc(g.id)}">${h('removeSure')}</button>` : `<button class="icon" data-do="askDrop" data-id="${esc(g.id)}" aria-label="${h('remove')}">${I.bin}</button>`}</li>`).join('')}</ul>` : `<p>${h('none')}</p>`}`;
  if (!sheet.open) sheet.showModal();
}
const showHelp = () => { $('#sheetIn').innerHTML = `<button class="icon x" data-do="closeSheet" aria-label="${h('close')}">${I.x}</button><h2>${h('help')}</h2>${Store.hosted ? '' : `<p class="local" style="margin:0 0 14px">${h('local')}</p>`}${t('faq').filter(f => Store.hosted || !f[2]).map(([q, a], i) => `<details ${i ? '' : 'open'}><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}`; if (!sheet.open) sheet.showModal(); };

/* ---------- actions ---------- */
const DO = {
  home() { S.tree = S.id = S.key = null; S.skyPick = null; sample.forEach(g => g.opened = false); animate = false; setHash(''); go('home'); },
  make() { S.tree = S.id = S.key = null; S.skyPick = null; setHash(''); go('make'); if (wide()) $('#name').focus(); }, code() { go('code'); $('#codeIn').focus(); },
  async mine(b) { try { await openTree(b.dataset.id, Store.keys()[b.dataset.id].key); } catch (e) { toast(errText(e)); draw(); } },
  copyLink: b => copy(link(), b), copyCode: b => copy(`${S.id}-${S.key}`, b),
  async asFriend() { try { const k = S.key; S.tree = await Store.read(S.id, null); S.key = k; go('guest'); } catch (e) { toast(errText(e)); } }, async asOwner() { try { await openTree(S.id, S.key); } catch (e) { toast(errText(e)); } },
  rec() {
    return recording = (async () => {
      if (S.rec) return; const me = turn = {}; S.rec = 'ask'; S.vErr = S.err = ''; const x = side.querySelector('form > .err'); if (x) x.hidden = true; Voice.forget('draft'); S.gift.voice = null; Snd.hush(true); drawVoice(); let v = null;
      try { v = await Voice.record((s, all) => { if (turn !== me) return; if (S.rec !== 'on') { S.rec = 'on'; drawVoice(true); } live(s, all); }); }
      catch (e) { S.vErr = t({ NotAllowedError: 'vBlocked', SecurityError: 'vBlocked', NotFoundError: 'vNone' }[e?.name] || 'vFail'); }
      if (turn !== me) return; turn = null; Snd.hush(false); S.rec = ''; if (glOk) Garden.say('draft', 0);
      if (v?.short) S.vErr = t('vShort'); else if (v) S.gift.voice = v; drawVoice(true);
    })();
  },
  recStop: () => Voice.finish(), recDrop() { Voice.forget('draft'); S.gift.voice = null; drawVoice(true); },
  play(b) {
    const id = b.dataset.id, d = S.gift.voice, g = id === 'draft' ? d && { voice: d.secs, wave: d.wave } : giftOf(id); if (!g) return;
    Voice.toggle(id, { secs: g.voice, get: () => id === 'draft' ? d.blob : Store.voice(S.id, S.key, id), show: shown(id, g.voice, g.wave) }).catch(e => toast(e.code ? errText(e) : t('vBad')));
  },
  guest: () => go('guest'), give() { go('give'); }, all: () => showList(), look: () => go('look'), ask() { S.ask = true; draw(); }, askNo() { S.ask = false; draw(); },
  async destroy() { try { await Store.destroy(S.id, S.key); Store.remember(S.id, null); toast(t('deleted')); DO.home(); } catch (e) { toast(errText(e)); } },
  next, nextIn() { S.last = null; letter.close(); next(); }, shut, closeSheet: () => sheet.close(), openFrom(b) { sheet.close(); openGift(b.dataset.id); }, askDrop: b => showList(b.dataset.id),
  async drop(b) { try { await Store.drop(S.id, S.key, b.dataset.id); S.tree.gifts = S.tree.gifts.filter(g => g.id !== b.dataset.id); toast(t('removed')); draw(); showList(); } catch (e) { toast(errText(e)); } },
  async photo() {
    if (!glOk) return toast(t('noSave')); const blob = await Garden.photo(), filename = 'kunjo-tree.png';
    try { if (window.claude) { const d = await claude.use('downloads'); if (!d) throw 0; await d.save({ filename, data: blob }); } else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5e3); } toast(t('saved')); } catch { toast(t('noSave')); }
  }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b) { if (!/^(rec|play)/.test(b.dataset.do)) Snd.tap(); DO[b.dataset.do](b); } });
$('#logo').onclick = () => DO.home(); $('#helpBtn').onclick = showHelp;
$('#lang').onclick = () => { S.lang = S.lang === 'en' ? 'bn' : 'en'; Store.pref('lang', S.lang); draw(); };
$('#skyBtn').onclick = () => { const k = ['day', 'dusk', 'night']; S.skyPick = k[(k.indexOf(skyNow()) + 1) % 3]; if (S.view === 'make') { S.mk.sky = S.skyPick; S.skyPick = null; } draw(); };
$('#soundBtn').onclick = () => { Snd.set(!Snd.on); if (Snd.on) Snd.plant(); draw(); };

side.addEventListener('input', e => {
  const { name, value } = e.target, f = e.target.form?.dataset.form; if (S.err) { S.err = ''; const x = side.querySelector('form > .err'); if (x) x.hidden = true; }
  if (f === 'make') { S.mk[name] = value; if (name === 'sky') S.skyPick = null; if (e.target.type === 'radio' || name === 'date') { if (name === 'occ' && !S.mk.date) S.mk.date = plus(7); const v = document.activeElement; draw(); if (v?.name === name) side.querySelector(`[name=${name}]${e.target.type === 'radio' ? ':checked' : ''}`)?.focus({ preventScroll: true }); } }
  else if (f === 'give') { S.gift[name] = value; if (name === 'msg') $('#cnt').textContent = num(600 - value.length); if (e.target.type === 'radio') sync(); }
  else if (f === 'look') { S.tree[name] = value; S.skyPick = null; draw(); side.querySelector(`[name=${name}]:checked`)?.focus({ preventScroll: true }); }
  else if (f === 'code') S.code = value;
});
side.addEventListener('submit', async e => {
  e.preventDefault(); if (S.busy) return; const f = e.target.dataset.form, stop = m => { S.busy = false; S.err = m; draw(); };
  if (f === 'make') {
    const name = S.mk.name.trim(), d = pickDate(), at = new Date(d + 'T00:00').getTime(); if (!name) { stop(t('needName')); return $('#name').focus(); } if (!(at > Date.now())) return stop(t('needDate'));
    S.busy = true; S.err = ''; draw(); try { const { id, key } = await Store.create({ name, occasion: S.mk.occ, openAt: at, tree: S.mk.tree, sky: S.mk.sky }); Store.remember(id, { key, name }); S.busy = false; await openTree(id, key); Snd.plant(); } catch (x) { stop(errText(x)); }
  } else if (f === 'code') {
    const m = S.code.toLowerCase().replace(/[^a-z0-9]/g, ''); if (m.length !== 18) return stop(t('codeBad')); S.busy = true; try { const id = m.slice(0, 8), key = m.slice(8), T = await Store.read(id, key); if (!T.owner) return stop(t('codeBad')); S.code = ''; await openTree(id, key); } catch (x) { stop(x.code === 'gone' ? t('codeBad') : errText(x)); }
  } else if (f === 'look') { const { tree, sky } = S.tree; go('owner'); Store.edit(S.id, S.key, { tree, sky }).catch(x => toast(errText(x))); }
  else if (f === 'give') {
    if (S.rec === 'on') { S.busy = true; Voice.finish(); await recording; S.busy = false; } else if (S.rec) { dropRecording(); drawVoice(); } Voice.stop();
    const g = { ...S.gift, msg: S.gift.msg.trim(), from: S.gift.from.trim(), hint: S.gift.hint.trim() }; if (!g.msg && !g.voice) { stop(t('needMsg')); return $('#msg').focus(); }
    S.busy = true; S.err = ''; draw(); try { const { id } = await Store.gift(S.id, g); S.tree.gifts.push({ id, kind: g.kind, color: g.color, opened: false }); S.gift = { ...S.gift, msg: '', hint: '', voice: null }; Voice.forget('draft'); animate = false; go('sent'); if (glOk) { Garden.focus(id); Garden.burst(id); setTimeout(() => S.view === 'sent' && Garden.focus(null), 2600); } Snd.open(); } catch (x) { stop(errText(x)); }
  }
});

/* ---------- the garden talks back ---------- */
let over = null;
const cbs = {
  hover(id) { over = id; if (!id) return tag.classList.remove('on'); const g = giftOf(id); if (!g) return; const c = S.tree ? g : sampleText(id), known = !S.tree || S.view === 'owner'; tag.textContent = ''; const b = document.createElement('b'), s = document.createElement('span'); b.textContent = known ? (c.from ? t('fromN', { n: c.from }) : t('anon')) : t(g.kind); s.textContent = canRead() ? t(g.opened ? 'tapRead' : 'tapOpen') : c.hint || t(c.voice ? 'vInside' : 'sealed'); tag.append(b, s); tag.classList.add('on'); },
  pick(id) { if (id === 'draft') return; if (canRead()) return openGift(id); const g = giftOf(id); if (!g) return; Snd.tap(); if (S.view === 'owner') { cbs.hover(id); toast(t('wait', { d: dateOf(S.tree.openAt) })); setTimeout(() => over === id && cbs.hover(null), 2600); } else toast(t('sealed')); },
  ground: () => Snd.tap(),
  frame() { if (!over) return; const p = Garden.screen(over); if (!p) return; tag.style.transform = `translate(${Math.min(innerWidth - tag.offsetWidth - 10, Math.max(10, p.x - tag.offsetWidth / 2))}px,${Math.max(64, p.y - tag.offsetHeight - 8)}px)`; }
};
addEventListener('resize', () => { if (glOk) Garden.resize(); fit(); });
document.fonts?.ready.then(fit);
document.addEventListener('visibilitychange', () => !document.hidden && refresh()); setInterval(refresh, 30000);
setInterval(() => { const e = $('#left'); if (!e) return; if (isOpen()) S.view === 'owner' ? openTree(S.id, S.key).catch(() => { }) : draw(); else e.textContent = t('opensIn', { t: left() }); }, 15000);
async function route() { const m = /^#t-([a-z0-9]{8})$/.exec(location.hash); if (!m) return S.tree && DO.home(); if (S.id === m[1]) return; try { await openTree(m[1], Store.keys()[m[1]]?.key); } catch (e) { S.tree = S.id = S.key = null; go('gone'); S.err = errText(e); draw(); } }
addEventListener('hashchange', () => { if (mute) return mute = false; route(); });

async function boot(d) {
  if (d?.mk) { Object.assign(S.mk, d.mk); Object.assign(S.gift, d.gift); }
  try { Garden.init($('#scene'), cbs); } catch (e) { console.error(e); glOk = false; toast(t('noGl')); }
  draw(); await Store.ready(); if (!Store.hosted) draw(); animate = false;
  if (d?.id) { try { await openTree(d.id, d.key ?? Store.keys()[d.id]?.key); if (d.view === 'give') { S.key = Store.keys()[d.id]?.key || null; go('give'); } } catch { } } else if (d?.view === 'make') go('make'); else await route();
}
const hotApi = window.claude?.hot; hotApi?.snapshot?.(() => ({ view: S.view, id: S.id, mk: S.mk, gift: { ...S.gift, voice: null } }));
hotApi?.ready ? hotApi.ready(boot) : boot(hotApi?.data ?? {});
window.Kunjo = { S, draw, openGift };
}
