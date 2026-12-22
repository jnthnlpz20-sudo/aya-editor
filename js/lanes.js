/* Aya Editor — timeline tracks: names, hide / lock / mute, small pictures and sound waves on the blocks,
   snapping, trimming at the playhead, copy a look, markers, drag from the left panel, voice-over. */
(() => {
const A = window.A, $ = A.$, esc = A.esc, tl = $('tl');

/* ---------- track names and buttons ---------- */
const KIND = l => l.type === 'text' || l.type === 'card' ? 'Text' : l.type === 'sticker' ? 'Stickers' : l.type === 'effect' ? 'Effects' : l.type === 'filter' ? 'Filters' : 'B-roll';
A.trackName = (L, tr) => { const k = [...new Set(L.map(KIND))]; return k.length === 1 ? k[0] : 'Layer ' + (tr + 1); };
/* sounds keep the row they were put on (lane); the others take the first free row */
const meet = (a, b) => a.start < b.end - 1e-3 && b.start < a.end - 1e-3;
A.audLanes = () => {
  const all = [...A.P.audios].sort((a, b) => a.start - b.start), ids = [...new Set(all.map(a => a.lane).filter(v => v != null))].sort((a, b) => a - b), lanes = ids.map(() => []), rest = [];
  all.forEach(a => { const L = a.lane != null && lanes[ids.indexOf(a.lane)]; if (L && !L.some(b => meet(a, b))) L.push(a); else rest.push(a); });
  rest.forEach(a => { let L = lanes.find(L => !L.some(b => meet(a, b))); if (!L) lanes.push(L = []); L.push(a); });
  return lanes;
};
A.pinLanes = () => A.audLanes().forEach((L, i) => L.forEach(a => a.lane = i));
/* a new thing goes on the empty layer that is waiting, if there is one */
A.useSpare = (k, o) => { if (!(A.P.spare[k] > 0)) return; A.P.spare[k]--; if (k === 'a') { A.pinLanes(); o.lane = A.audLanes().length; } };
const itemsOf = k => k.startsWith('track:') ? A.P.layers.filter(l => l.track === +k.slice(6)) : k.startsWith('aud:') ? A.audLanes()[+k.slice(4)] || [] : null;
A.rowState = k => { const L = itemsOf(k); return L ? { hide: L.length > 0 && L.every(o => o.hide), lock: L.length > 0 && L.every(o => o.lock) } : A.row(k); };
const SOUND = k => k.startsWith('aud:') || k === 'music' || k === 'sfx';
A.rowHead = (k, name) => {
  const s = A.rowState(k), b = (f, on, ic, t) => `<button data-row="${k}" data-f="${f}" class="${on ? 'on' : ''}" aria-pressed="${!!on}" title="${t}" aria-label="${t}: ${esc(name)}">${A.icon(ic, 13)}</button>`;
  const mute = k.startsWith('aud:') ? 'hide' : 'mute', m = !!s[mute];
  return `<em><span title="${esc(name)}">${esc(name)}</span>${k === 'video' || SOUND(k) ? b(mute, m, m ? 'mute' : 'sound', m ? 'Turn the sound on' : 'Mute') : ''}${SOUND(k) ? '' : b('hide', s.hide, s.hide ? 'eyeoff' : 'eye', s.hide ? 'Show' : 'Hide')}${b('lock', s.lock, s.lock ? 'lock' : 'unlock', s.lock ? 'Unlock' : 'Lock')}</em>`;
};
A.toggleRow = (k, f) => {
  if (A.locked) return; A.snap('track ' + f, true); const v = !A.rowState(k)[f], L = itemsOf(k);
  if (L) L.forEach(o => { if (v) o[f] = true; else delete o[f]; }); else { const r = A.P.rows[k] = { ...A.row(k) }; if (v) r[f] = true; else delete r[f]; }
  if (f === 'lock' && v) A.sels = A.sels.filter(s => !A.isLocked(s.type, A.findSel(s)));
  A.setGains(); A.changed('track ' + f); A.renderInspector(); A.redraw();
};
tl.addEventListener('click', e => { const x = e.target.closest('[data-spare]'); if (x) { if (A.locked) return A.emit('blocked'); A.snap('remove layer', true); A.P.spare[x.dataset.spare]--; A.changed('remove layer'); return A.renderTimeline(); } const b = e.target.closest('[data-row]'); if (b) A.toggleRow(b.dataset.row, b.dataset.f); });
A.isLocked = (type, o) => !!(type === 'cut' ? A.row('video').lock : type === 'cap' ? A.row('cap').lock : type === 'sfx' ? A.row('sfx').lock : o && o.lock);
let told = 0; A.lockedMsg = () => { if (Date.now() - told < 1500) return; told = Date.now(); A.emit('toast', 'This track is locked. Press its lock on the left to change it.'); };
/* hide the selected things (or show them again) */
A.hideSel = () => { const L = A.selObjs().filter(x => x.s.type === 'layer' || x.s.type === 'aud'); if (!L.length) { A.emit('toast', 'Pick a text, sticker, filter, effect or sound first.'); return; } A.snap('hide', true); const v = !L.every(x => x.o.hide); L.forEach(({ o }) => { if (v) o.hide = true; else delete o.hide; }); A.changed('hide'); A.redraw(); A.emit('toast', v ? 'Hidden. Press the same key to show it again.' : 'Shown again.'); };

/* ---------- snapping ---------- */
A.snapOn = A.store.get('snap', true);
A.setSnap = v => { A.snapOn = v; A.store.set('snap', v); $('bSnap').classList.toggle('on', v); $('bSnap').setAttribute('aria-pressed', v); };
A.snapPoints = (skip, onlyFixed) => {
  const s = new Set([0, A.state.t, ...A.P.marks.map(m => m.at)]); if (onlyFixed) return [...s];   // trimming a cut moves everything after it
  A.timeline().forEach(q => { s.add(q.start); s.add(q.end); });
  [...A.P.layers, ...A.P.audios].forEach(o => { if (!skip.includes(o)) { s.add(o.start); s.add(o.end); } }); [...A.P.sfx, ...A.P.notes].forEach(o => { if (!skip.includes(o)) s.add(o.at); });
  return [...s];
};
A.snapEdges = (type, o, mode) => {
  if (!o) return []; let a, z;
  if (type === 'cut') { const s = A.timeline().find(q => q.cut === o); if (!s) return []; return mode === 'r' ? [s.end] : []; }
  if (type === 'cap') { const p = A.srcPieces(o.clip, o.a, o.z); if (!p.length) return []; a = p[0].start; z = p[p.length - 1].end; }
  else if (type === 'sfx' || type === 'note') return [o.at]; else { a = o.start; z = o.end; }
  return mode === 'l' ? [a] : mode === 'r' ? [z] : [a, z];
};
A.snapTo = (base, dt, cand, pps) => { if (!A.snapOn || !base || !cand) return null; let best = null, d = 8 / pps; for (const b of base) for (const c of cand) { const q = Math.abs(b + dt - c); if (q < d) { d = q; best = { dt: c - b, at: c }; } } return best; };

/* ---------- at the playhead ---------- */
A.trimTo = side => {
  const info = A.cutAt(A.state.t); if (!info || info.cut.freeze > 0) return; if (A.row('video').lock) return A.lockedMsg(); const c = info.cut, s = +info.src.toFixed(3);
  if (side === 'l' ? s - c.in < .04 || c.out - s < .1 : c.out - s < .04 || s - c.in < .1) return;
  A.snap('trim', true); const an = A.anchors([c]), t0 = info.start; if (side === 'l') c.in = s; else c.out = s; A.follow(an); A.changed('trim'); A.select('cut', c.id); if (side === 'l') A.seek(t0 + .001); else A.redraw();
};
A.goCut = d => { const p = [...new Set([0, ...A.timeline().map(s => +s.end.toFixed(3))])], t = A.state.t, n = d > 0 ? p.find(x => x > t + .03) : p.filter(x => x < t - .03).pop(); if (n != null) A.seek(n >= A.total() ? A.total() - .02 : n + .001); };
A.addMark = () => { if (!A.P.cuts.length) return; const m = A.P.marks.find(m => Math.abs(m.at - A.state.t) < .05); A.snap('marker', true); if (m) A.P.marks = A.P.marks.filter(x => x !== m); else A.P.marks.push({ id: A.uid(), at: +A.state.t.toFixed(3) }); A.changed('marker'); };
A.mirrorAt = () => { const c = A.sel?.type === 'cut' ? A.selObjs().map(x => x.o) : [A.cutAt(A.state.t)?.cut].filter(Boolean); if (!c.length) return; if (A.row('video').lock) return A.lockedMsg(); A.snap('mirror', true); c.forEach(o => o.flip = !o.flip); A.changed('mirror'); A.renderInspector(); A.redraw(); };
A.cropAt = () => { const c = A.cutAt(A.state.t)?.cut; if (A.sel?.type !== 'cut') { if (!c) return; A.select('cut', c.id); } A.inspTab = 'video'; A.renderInspector(); A.emit('select', 'cut'); $('cropHead')?.scrollIntoView({ block: 'start' }); };
/* copy only how a thing looks, then put it on others */
const LOOKF = { text: ['style', 'font', 'move', 'accent', 'size', 'anim', 'rot', 'autoColor'], card: ['theme', 'size', 'anim'], sticker: ['size', 'rot', 'color'], filter: ['look', 'amount', 'adj', 'soft'], effect: ['fx', 'amount', 'speed', 'color', 'soft'], media: ['full', 'scale', 'opacity', 'border', 'anim', 'z'], cut: ['z', 'x', 'y', 'rot', 'flip', 'zoom', 'speed', 'vol', ...A.CROPS] };
let look = null;
A.copyLook = () => { const o = A.findSel(), k = A.sel && (A.sel.type === 'cut' ? 'cut' : o?.type); if (!o || !LOOKF[k]) { A.emit('toast', 'Click a text, sticker, filter, effect or clip first.'); return; } look = { k, v: JSON.parse(JSON.stringify(Object.fromEntries(LOOKF[k].filter(f => f in o).map(f => [f, o[f]])))) }; A.emit('toast', 'Look copied. Click another one and paste the look.'); };
A.pasteLook = () => { if (!look) return; const L = A.selObjs().filter(x => (x.s.type === 'cut' ? 'cut' : x.o.type) === look.k); if (!L.length) { A.emit('toast', 'This look fits only on another ' + (look.k === 'cut' ? 'clip' : look.k) + '.'); return; } A.snap('paste look', true); const an = look.k === 'cut' ? A.anchors() : null; L.forEach(({ o }) => Object.assign(o, JSON.parse(JSON.stringify(look.v)))); if (an) A.follow(an); A.changed('paste look'); A.renderInspector(); A.redraw(); };

/* ---------- small pictures of the clips ---------- */
const TH = 86, strips = {};   // clip id -> {w, step, pics: [canvas]}
let making = false, paintT = 0;
const later = () => { if (!paintT) paintT = requestAnimationFrame(() => { paintT = 0; A.paintLanes(); }); };
async function makeStrips() {
  if (making) return; making = true;
  try {
    for (const c of A.P.clips) {
      const m = A.media[c.id]; if (!m || !m.url || m.error || !(c.dur > 0) || strips[c.id]?.url === m.url) continue;
      const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = m.url;
      const n = Math.min(90, Math.max(1, Math.ceil(c.dur / .8))), S = strips[c.id] = { url: m.url, step: c.dur / n, w: Math.max(24, Math.round(TH * Math.min(1.8, (c.w || 9) / (c.h || 16)))), pics: Array(n).fill(null) };
      if (await Promise.race([new Promise(r => { v.onloadeddata = () => r(false); v.onerror = () => r(true); }), new Promise(r => setTimeout(() => r(true), 8000))])) { v.removeAttribute('src'); continue; }
      // coarse first, so the whole clip has pictures quickly
      const order = []; for (let k = 8; k >= 1; k >>= 1) for (let i = 0; i < n; i += k) if (!order.includes(i)) order.push(i);
      for (const i of order) {
        while (A.state.busy || document.hidden) { await new Promise(r => setTimeout(r, 400)); if (A.media[c.id] !== m) break; }
        if (A.media[c.id] !== m) break;
        await new Promise(r => { const t = setTimeout(r, 2500); v.onseeked = () => { clearTimeout(t); r(); }; v.currentTime = Math.min(c.dur - .05, (i + .5) * S.step); });
        const k = document.createElement('canvas'); k.width = S.w; k.height = TH; k.getContext('2d').drawImage(v, 0, 0, S.w, TH); S.pics[i] = k; later();
      }
      v.removeAttribute('src'); v.load();
    }
  } catch (e) { console.warn('small pictures', e); } finally { making = false; }
}
let stripT = 0; const wantStrips = () => { clearTimeout(stripT); stripT = setTimeout(makeStrips, 500); };
A.on('clips', wantStrips); A.on('project', () => { for (const k in strips) if (!A.media[k]) delete strips[k]; wantStrips(); });

/* ---------- sound waves ---------- */
const waves = new WeakMap();   // File -> Float32Array of 0..1 per 20 ms (or 'wait')
const fromDb = db => Float32Array.from(db, v => A.clamp((v + 55) / 50, 0, 1));
const waveOf = file => {
  if (!file) return null; const w = waves.get(file); if (w) return w === 'wait' ? null : w; waves.set(file, 'wait');
  file.arrayBuffer().then(b => new OfflineAudioContext(1, 8000, 8000).decodeAudioData(b)).then(a => { const d = a.getChannelData(0), n = Math.ceil(d.length / 160), o = new Float32Array(n); for (let i = 0; i < n; i++) { let s = 0; const z = Math.min(d.length, (i + 1) * 160); for (let j = i * 160; j < z; j++) s += d[j] * d[j]; o[i] = A.clamp((10 * Math.log10(s / 160 + 1e-10) + 55) / 50, 0, 1); } waves.set(file, o); later(); }).catch(() => waves.set(file, new Float32Array(1)));
  return null;
};
const clipWave = m => m._wave || (m.env ? m._wave = fromDb(m.env) : null);
const drawWave = (g, wave, w, h, y0, tAt, amp, loop) => { g.beginPath(); for (let x = 0; x < w; x += 2) { let i = Math.floor(tAt(x) / .02); if (loop) i %= wave.length; const v = wave[i] || 0, y = Math.max(.5, v * v * h * amp); g.rect(x, y0 - y, 1.4, y); } g.fill(); };
A.paintLanes = () => {
  const D = Math.min(2, devicePixelRatio || 1), pps = A.pps(), v0 = tl.scrollLeft - 40, v1 = tl.scrollLeft + tl.clientWidth, tlx = new Map(A.timeline().map(s => [s.cut.id, s]));
  const prep = (b, h) => { const L = parseFloat(b.style.left) || 0, W = parseFloat(b.style.width) || 0, a = Math.max(0, v0 - L), z = Math.min(W, v1 - L), c = b.querySelector('canvas'); if (!c || z <= a) return null; c.style.cssText = `left:${a}px;width:${z - a}px`; c.width = Math.max(1, Math.round((z - a) * D)); c.height = h * D; const g = c.getContext('2d'); g.scale(D, D); return { g, a, w: z - a }; };
  tl.querySelectorAll('.blk.cut').forEach(b => {
    const s = tlx.get(b.dataset.id), q = s && prep(b, 43); if (!q) return; const { g, a, w } = q, c = s.cut, sp = A.cutSpeed(c), S = strips[c.clip], src = x => c.in + (a + x) / pps * sp;
    if (S) { const tw = S.w / 2, k0 = Math.floor(a / tw); for (let k = k0; k * tw < a + w; k++) { let i = A.clamp(Math.floor((c.in + (k + .5) * tw / pps * sp) / S.step), 0, S.pics.length - 1), p = S.pics[i]; for (let d = 1; !p && d < 9; d++) p = S.pics[i - d] || S.pics[i + d]; if (p) g.drawImage(p, k * tw - a, 0, tw + .5, 43); } }
    const m = A.media[c.clip], wv = m && !c.freeze && clipWave(m); if (wv) { g.fillStyle = 'rgba(8,38,35,.72)'; g.fillRect(0, 29, w, 14); g.fillStyle = '#7fd8cd'; drawWave(g, wv, w, 13, 43, src, Math.min(1, c.vol ?? 1)); }
  });
  tl.querySelectorAll('.blk.aud').forEach(b => { const o = A.P.audios.find(x => x.id === b.dataset.id), m = o?.src && A.media[o.src], wv = m ? clipWave(m) : o && waveOf(A.fileOf(o)), q = wv && prep(b, 30); if (q) { q.g.fillStyle = '#7fd8cd'; drawWave(q.g, wv, q.w, 28, 30, x => (o.in || 0) + (q.a + x) / pps * (+o.speed || 1), Math.min(1.2, o.vol ?? 1)); } });
  const mb = tl.querySelector('.blk.mus'), wv = mb && A.music && waveOf(A.music.file), q = wv && prep(mb, 30); if (q) { q.g.fillStyle = '#7fd8cd'; drawWave(q.g, wv, q.w, 28, 30, x => (q.a + x) / pps, 1, true); }
};
tl.addEventListener('scroll', later);

/* ---------- drag from the left panel to the timeline or the video ---------- */
let dg = null;
A.dragFrom = (e, label, drop, lay, rows) => { if (e.button || A.locked) return; dg = { x: e.clientX, y: e.clientY, label, drop, lay, rows, id: e.pointerId }; };
addEventListener('pointermove', e => {
  if (!dg) return; if (!dg.g) { if (Math.hypot(e.clientX - dg.x, e.clientY - dg.y) < 7) return; dg.g = document.createElement('div'); dg.g.className = 'sk-ghost'; dg.g.textContent = dg.label; document.body.append(dg.g); document.body.style.cursor = 'grabbing'; }
  dg.g.style.left = e.clientX + 'px'; dg.g.style.top = e.clientY + 'px'; const on = document.elementFromPoint(e.clientX, e.clientY); dg.on = on?.closest('#tl') ? 'tl' : on?.closest('.phone') ? 'pv' : ''; tl.classList.toggle('snapdrop', dg.on === 'tl');
  if (dg.on === 'tl') { let n = $('snapL'); if (!n) { n = document.createElement('div'); n.id = 'snapL'; tl.querySelector('.tin')?.append(n); } n.style.left = dropT(e) * A.pps() + 'px'; } else $('snapL')?.remove(); if (dg.rows) { tl.querySelectorAll('.row.over').forEach(r => r.classList.remove('over')); const r = on?.closest('.row'); if (r && dg.on === 'tl') { r.classList.add('over'); if (dg.lay && /^(cap|layer|ruler)$/.test(r.dataset.r)) r.dataset.hint = 'New video layer'; } }
});
const dropT = e => { const t = A.tlTimeAt(e), q = A.snapTo([t], 0, A.snapPoints([]), A.pps()); return q ? t + q.dt : t; };
const dend = e => { if (!dg) return; const q = dg; dg = null; $('snapL')?.remove(); tl.querySelectorAll('.row.over').forEach(r => r.classList.remove('over')); tl.classList.remove('snapdrop'); document.body.style.cursor = ''; if (!q.g) return; q.g.remove(); const kill = c => { c.stopPropagation(); c.preventDefault(); }; addEventListener('click', kill, { capture: true, once: true }); setTimeout(() => removeEventListener('click', kill, true), 60);
  if (e.type === 'pointerup' && q.on) q.drop(q.on === 'tl' ? Math.min(dropT(e), Math.max(0, A.total() - .05)) : A.state.t, q.on, e); };
addEventListener('pointerup', dend); addEventListener('pointercancel', dend); addEventListener('dragstart', e => { if (dg) e.preventDefault(); });

/* ---------- voice-over ---------- */
const wav = (d, sr) => { const b = new DataView(new ArrayBuffer(44 + d.length * 2)), s = (o, t) => [...t].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0))); s(0, 'RIFF'); b.setUint32(4, 36 + d.length * 2, true); s(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, sr, true); b.setUint32(28, sr * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); s(36, 'data'); b.setUint32(40, d.length * 2, true); for (let i = 0; i < d.length; i++) b.setInt16(44 + i * 2, A.clamp(d[i], -1, 1) * 32767, true); return b; };
let vo = null;
const voSay = t => { $('voMsg').textContent = t; };
A.voStart = async () => {
  if (vo || A.locked) return; if (!A.P.cuts.length) { voSay('Put a clip on the timeline first.'); return; } if (A.state.busy) { A.stop(); await new Promise(r => setTimeout(r, 200)); }
  voSay('Allow the microphone if Chrome asks.'); let st; try { st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } }); } catch (e) { voSay('Microphone not allowed. Press the lock beside the web address, allow the microphone, then try again.'); return; }
  let from = A.state.t; if (from >= A.total() - .1) from = 0; await A.audio();
  const rec = new MediaRecorder(st), ch = []; vo = { rec, st, from, off: 0 }; rec.ondataavailable = e => e.data.size && ch.push(e.data);
  const mine = vo; A.monMute = $('voMute').checked; A.setGains(); $('bVo').textContent = '■ Stop'; $('bVo').classList.add('warn'); voSay('Recording… talk now. Press Stop when you are done.');
  await new Promise(r => { rec.onstart = r; rec.start(200); }); const t0 = performance.now();
  A.on('time', () => { if (vo === mine && A.state.busy && !mine.off) mine.off = (performance.now() - t0) / 1000; });
  try { await A.play({ from }); } catch (e) { voSay(e.message); }
  const stop = new Promise(r => rec.onstop = r); rec.stop(); await stop; st.getTracks().forEach(t => t.stop()); A.monMute = false; A.setGains(); $('bVo').textContent = '● Start recording'; $('bVo').classList.remove('warn'); vo = null;
  try {
    const a = await new OfflineAudioContext(1, 48000, 48000).decodeAudioData(await new Blob(ch).arrayBuffer()), d = a.getChannelData(0).subarray(Math.round(mine.off * 48000)); if (d.length < 9600) { voSay('That was too short. Try again.'); return; }
    let n = 1; while (A.xfiles['extras/voice-over ' + n + '.wav']) n++; const f = new File([wav(d, 48000)], 'voice-over ' + n + '.wav', { type: 'audio/wav' }), it = await A.addMediaFile(f, from);
    if (it) { it.vol = 1; it.fadeOut = 0; A.changed('voice-over'); A.renderInspector(); } voSay('Saved as "' + f.name + '" on its own track. Press Start to record another one.');
  } catch (e) { voSay('Could not save the recording: ' + e.message); }
};
$('bVo').onclick = () => { if (vo) A.stop(); else A.voStart(); };
$('bSnap').onclick = () => A.setSnap(!A.snapOn); A.setSnap(A.snapOn);
})();
