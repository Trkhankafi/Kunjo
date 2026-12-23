// Voice messages: record up to a minute from the microphone, and play one recording at a time.
window.Voice = (() => {
  const MAX = 60, BARS = 40, AC = window.AudioContext || window.webkitAudioContext;
  // MP4 with AAC plays on every phone and computer, so it comes first. Firefox and some Android browsers can only make Opus.
  const TYPES = ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4;codecs=opus', 'audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4', 'audio/webm'];

  /* ---------- recording ---------- */
  let rec = null;
  const free = r => { clearInterval(r.timer); r.stream?.getTracks().forEach(t => { t.onended = null; t.stop(); }); r.ac?.close().catch(() => { }); r.ac = null; if (rec === r) rec = null; };

  // The outline of the sound as 40 digits, small enough to travel with the gift.
  function outline(levels) {
    const n = levels.length, top = Math.max(.03, ...levels); if (!n) return '3'.repeat(BARS);
    return Array.from({ length: BARS }, (_, i) => { const a = Math.floor(i * n / BARS), b = Math.max(a + 1, Math.floor((i + 1) * n / BARS)); return Math.round(9 * (Math.max(...levels.slice(a, b)) / top) ** .7); }).join('');
  }

  // Resolves with the recording, or null when it was cancelled. tick(seconds, levels so far) runs while it records.
  async function record(tick) {
    cancel(); stop(); const r = rec = { levels: [], chunks: [], secs: 0 };
    if (AC) r.ac = new AC(); // made during the tap: later, an iPhone would keep it silent
    try { r.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch (e) { free(r); throw e; }
    if (rec !== r) { free(r); return null; } // left the form while the browser was asking
    let read = null;
    try { r.ac.resume(); const an = r.ac.createAnalyser(), d = new Uint8Array(an.fftSize = 1024); r.ac.createMediaStreamSource(r.stream).connect(an); read = () => { an.getByteTimeDomainData(d); let s = 0; for (const x of d) s += (x - 128) ** 2; return Math.sqrt(s / d.length) / 128; }; } catch { }
    const type = TYPES.find(x => MediaRecorder.isTypeSupported(x));
    try { r.mr = new MediaRecorder(r.stream, { ...(type && { mimeType: type }), audioBitsPerSecond: 48000 }); } catch (e) { free(r); throw e; }
    r.mr.ondataavailable = e => { if (e.data.size) r.chunks.push(e.data); };
    const out = new Promise((ok, no) => {
      r.mr.onerror = e => { free(r); no(e.error || e); };
      r.mr.onstop = () => {
        free(r); if (!r.keep) return ok(null); if (r.secs < .7 || !r.chunks.length) return ok({ short: true });
        ok({ blob: new Blob(r.chunks, { type: (r.mr.mimeType || type || r.chunks[0].type || 'audio/webm').split(';')[0] }), secs: Math.max(1, Math.round(r.secs)), wave: outline(r.levels), quiet: !!read && Math.max(0, ...r.levels) < .008 });
      };
    });
    r.stream.getAudioTracks()[0].onended = finish; // microphone unplugged: keep what there is
    r.mr.start(); const t0 = performance.now();
    r.timer = setInterval(() => { r.secs = Math.min(MAX, (performance.now() - t0) / 1000); r.levels.push(read ? read() : .1); tick(r.secs, r.levels); if (r.secs >= MAX) finish(); }, 60);
    return out;
  }
  function end(keep) { const r = rec; if (!r) return; r.keep = keep; clearInterval(r.timer); if (r.mr && r.mr.state !== 'inactive') r.mr.stop(); else free(r); }
  const finish = () => end(true), cancel = () => end(false);

  /* ---------- playing ---------- */
  const au = new Audio(), files = new Map(); let ctx = null, now = null;
  const load = (id, get) => { if (!files.has(id)) files.set(id, Promise.resolve(get()).then(b => ({ b, url: URL.createObjectURL(b) })).catch(e => { files.delete(id); throw e; })); return files.get(id); };
  function forget(id) { if (now?.id === id) stop(); files.get(id)?.then(f => URL.revokeObjectURL(f.url), () => { }); files.delete(id); }
  const time = m => Math.min(m.secs, m.node ? ctx.currentTime - m.t0 : au.currentTime);
  function quiet(m) { m.on = false; au.pause(); const n = m.node; m.node = null; if (n) { n.onended = null; n.stop(); } }
  function stop() { const m = now; if (!m) return; now = null; quiet(m); m.show('stop', 0); }

  // Plays, or pauses if it is already playing. show(state, seconds) is called on every change and every frame.
  async function toggle(id, { get, secs, show }) {
    if (now?.id === id && now.on) { const at = time(now); quiet(now); now.at = at; return now.show('pause', at); }
    if (now?.id !== id) { stop(); now = { id, secs, show, at: 0 }; }
    const m = now; m.show = show; m.on = true; show('wait', m.at);
    if (AC) { ctx ||= new AC(); ctx.resume(); } // unlocked during the tap, in case the second way below is needed
    try {
      const f = await load(id, get); if (now !== m || !m.on) return;
      if (!m.buf) try { if (au.src !== f.url) au.src = f.url; au.currentTime = m.at; await au.play(); }
      catch (e) { if (e.name === 'AbortError') return; if (e.name === 'NotAllowedError') throw e; m.buf = await ctx.decodeAudioData(await f.b.arrayBuffer()); } // Safari can decode some recordings that its player refuses
      if (now !== m || !m.on) { if (now !== m && !now?.on) au.pause(); return; }
      if (m.buf) { const n = m.node = ctx.createBufferSource(); n.buffer = m.buf; n.connect(ctx.destination); n.onended = stop; m.t0 = ctx.currentTime - m.at; n.start(0, m.at); }
      const step = () => { if (now !== m || !m.on) return; m.show('play', time(m)); requestAnimationFrame(step); }; step();
    } catch (e) { if (now === m) stop(); throw e; }
  }
  au.onended = stop;

  // Inside the Claude preview there is no microphone, so recording is offered only on the real site.
  return { MAX, record, finish, cancel, load, forget, toggle, stop, can: () => !window.claude && !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder) };
})();
