/* Aya Editor — sound that is separate from its picture (unlink / link again), fades, and the "+ Video layer" / "+ Audio layer" buttons.
   An unlinked sound is an item of A.P.audios with src (the clip it comes from), cut (the part it belongs to) and speed; its parts keep snd = that part's id and vol 0. */
(() => {
const A = window.A, $ = A.$, esc = A.esc, tl = $('tl');

/* ---------- unlink / link again ---------- */
const partsOf = key => A.P.cuts.filter(c => c.snd === key);
/* no undo step and no drawing here: the AI connector uses these on a copy */
A.detach = c => {
  if (c.freeze > 0 || c.snd) return null; const s = A.timeline().find(s => s.cut === c), cl = A.P.clips.find(x => x.id === c.clip); if (!s || !cl) return null;
  const a = { id: A.uid(), src: c.clip, cut: c.id, file: cl.file, start: +s.start.toFixed(3), end: +s.end.toFixed(3), in: c.in, speed: A.cutSpeed(c), vol: +(c.vol ?? 1) || 1, fadeIn: +c.sIn || 0, fadeOut: +c.sOut || 0 };
  A.P.audios.push(a); c.snd = c.id; c.vol = 0; c.sIn = c.sOut = 0; return a;
};
A.attach = key => {
  const P = partsOf(key), L = A.P.audios.filter(a => a.cut === key).sort((a, b) => a.start - b.start); if (!P.length) return 0; A.P.audios = A.P.audios.filter(a => a.cut !== key);
  P.forEach((c, i) => { c.vol = L[0] ? L[0].vol : 1; c.sIn = i || !L[0] ? 0 : L[0].fadeIn || 0; c.sOut = i < P.length - 1 || !L.length ? 0 : L.at(-1).fadeOut || 0; delete c.snd; }); return P.length;
};
/* where an unlinked sound belongs to match the lips; null = its part is gone */
A.syncOff = a => { if (!a?.cut || !a.src) return null; for (const s of A.timeline()) { const c = s.cut; if (c.snd !== a.cut || c.clip !== a.src || c.freeze > 0) continue; const sp = A.cutSpeed(c); if (c.id !== a.cut && !(a.in >= c.in - .01 && a.in < c.out)) continue; return { at: s.start + (a.in - c.in) / sp, sp }; } return null; };
const fresh = () => { A.setGains(); A.renderTimeline(); A.renderInspector(); A.redraw(); };
A.unlinkSel = () => {
  if (A.row('video').lock) return A.lockedMsg(); const L = A.sel?.type === 'cut' ? A.selObjs().map(x => x.o) : [A.cutAt(A.state.t)?.cut].filter(Boolean), ok = L.filter(c => !c.snd && !(c.freeze > 0)); if (!ok.length) { A.emit('toast', L.some(c => c.snd) ? 'The sound of this clip is already separate.' : 'Pick a clip on the Video track first.'); return; }
  A.snap('unlink', true); const n = ok.map(A.detach).filter(Boolean); A.changed('unlink'); A.sels = n.map(a => ({ type: 'aud', id: a.id })); fresh(); A.emit('toast', 'Sound unlinked. It is on its own Audio track now: drag it, and the picture stays. Drag the picture, and the sound stays.');
};
A.relinkSel = () => {
  const keys = [...new Set(A.selObjs().map(({ s, o }) => s.type === 'cut' ? o.snd : s.type === 'aud' ? o.cut : '').filter(Boolean))].filter(k => partsOf(k).length); if (!keys.length) { A.emit('toast', 'Pick an unlinked sound or its clip first.'); return; }
  if (A.row('video').lock) return A.lockedMsg(); A.snap('link', true); const ids = keys.flatMap(k => partsOf(k).map(c => c.id)); keys.forEach(A.attach); A.changed('link'); A.sels = ids.map(id => ({ type: 'cut', id })); fresh(); A.emit('toast', 'Sound and picture are linked again.');
};
A.linkKey = () => { if (A.locked) return A.emit('blocked'); const L = A.selObjs(); L.some(({ s, o }) => (s.type === 'cut' && o.snd) || (s.type === 'aud' && o.cut)) ? A.relinkSel() : A.unlinkSel(); };
A.resync = () => { const L = A.selObjs().filter(x => x.s.type === 'aud').map(x => x.o).filter(o => A.syncOff(o)); if (!L.length) return; A.snap('sync', true); L.forEach(o => { const q = A.syncOff(o), len = (o.end - o.start) * o.speed; o.speed = q.sp; o.start = q.at; o.end = q.at + len / q.sp; if (o.start < 0) { o.in -= o.start * o.speed; o.start = 0; } }); A.changed('sync'); fresh(); };

/* ---------- fades ---------- */
/* level of a part's own sound at second t of the video */
A.cutFade = (c, t, a, z) => { let k = 1; if (c.sIn > 0) k = Math.min(k, (t - a) / c.sIn); if (c.sOut > 0) k = Math.min(k, (z - t) / c.sOut); return A.clamp(k, 0, 1); };
A.musFade = (t, tot) => { const a = A.P.audio; let k = 1; if (a.fadeIn > 0) k = Math.min(k, t / a.fadeIn); if (a.fadeOut > 0) k = Math.min(k, (tot - t) / a.fadeOut); return A.clamp(k, 0, 1); };
/* the dark corners on a block, and round handles to drag */
A.fadeMarks = (i, o, len, pps, grab) => { const w = v => Math.min(len, v || 0) * pps; return `${i ? `<s class="fs l" style="width:${w(i)}px"></s>` : ''}${o ? `<s class="fs r" style="width:${w(o)}px"></s>` : ''}${grab ? `<u class="fd l" title="Drag: fade in" style="left:${Math.max(9, w(i) - 5)}px"></u><u class="fd r" title="Drag: fade out" style="right:${Math.max(9, w(o) - 5)}px"></u>` : ''}`; };

/* ---------- a main clip used again, as a layer on top or as sound only ---------- */
A.addClipLayer = (id, at, kind = 'video', track = -1) => {
  const c = A.P.clips.find(x => x.id === id), m = c && A.media[id]; if (!c) return; if (!m?.file || !(c.dur > 0)) { A.emit('toast', m?.missing ? 'This clip is missing from the folder.' : 'Still reading this clip. Try again in a moment.'); return; } if (!A.P.cuts.length) return A.addClipCut(id);
  at = +at.toFixed(2); A.snap('add layer', true); let o;
  if (kind === 'audio') { o = { id: A.uid(), src: id, file: c.file, start: at, end: +(at + Math.min(c.dur, Math.max(1, A.total() - at))).toFixed(2), in: 0, speed: 1, vol: 1, fadeIn: 0, fadeOut: 0 }; if (track >= 0) o.lane = track; else A.useSpare('a', o); A.P.audios.push(o); }
  else { o = { id: A.uid(), type: 'media', kind: 'video', src: id, file: c.file, start: at, end: +(at + Math.min(c.dur, 5)).toFixed(2), in: 0, full: true, x: .5, y: .3, scale: .6, opacity: 1, vol: 0, anim: 'none', track }; if (track < 0) A.useSpare('v', o); A.P.layers.push(o); }
  A.changed('add layer'); A.select(kind === 'audio' ? 'aud' : 'layer', o.id); A.redraw(); A.emit('toast', kind === 'audio' ? 'The sound of this clip is on its own Audio track.' : 'Video layer added over your main video. Untick "Fill the whole screen" to make it small.'); return o;
};
/* the row under the pointer decides what a file or clip becomes: as = 'video' | 'audio' | 'cut', to = its row (-1 = a new one) */
A.dropRow = (e, t, len = 5) => {
  const r = A.P.cuts.length ? document.elementsFromPoint(e.clientX, e.clientY).find(n => n.classList?.contains('row')) : null, k = r?.dataset.r, hit = l => l.start < t + len && l.end > t; if (!k) return { as: '', to: -1 };
  if (k === 'aud') { A.pinLanes(); const n = [...r.parentNode.querySelectorAll('[data-r="aud"]')].indexOf(r); return { as: 'audio', to: A.P.audios.some(a => a.lane === n && hit(a)) ? -1 : n }; }
  if (k === 'spareA' || k === 'music' || k === 'sfx') return { as: 'audio', to: -1 };
  if (k === 'media') { const n = +r.dataset.track; return { as: 'video', to: A.P.layers.some(l => l.track === n && hit(l)) ? -1 : n }; }
  if (k === 'spareV' || k === 'layer' || k === 'ruler' || k === 'cap') return { as: 'video', to: -1 };
  return { as: 'cut', to: -1 };
};
A.dropClip = (id, t, on, e) => { const q = on === 'tl' ? A.dropRow(e, t, Math.min(5, A.P.clips.find(c => c.id === id)?.dur || 5)) : { as: '' }; return q.as === 'audio' || q.as === 'video' ? A.addClipLayer(id, t, q.as, q.to) : A.addClipCut(id, q.as ? t : null); };
A.dropExtra = (path, t, on, e) => { const f = A.xfiles[path], q = f && on === 'tl' ? A.dropRow(e, t) : { as: '', to: -1 }, snd = f && A.kindOf(f) === 'audio'; return A.addFromBin(path, t, q.as === 'audio' && !snd ? 'audio' : '', snd === (q.as === 'audio') ? q.to : -1); };

/* ---------- + Video layer / + Audio layer: only an empty row, next to the video or the sounds ---------- */
A.addLayerRow = k => {
  if (A.locked) return A.emit('blocked'); if (A.P.spare[k] >= 5) { A.emit('toast', 'You already have 5 empty layers. Fill one first.'); return; }
  A.snap('add layer', true); A.P.spare[k]++; A.changed('add layer'); A.renderTimeline(); tl.querySelector(`[data-r="${k === 'v' ? 'spareV' : 'spareA'}"]`)?.scrollIntoView({ block: 'nearest' });
};
A.spareRows = k => Array.from({ length: A.P.spare[k] }, (_, i) => { const v = k === 'v', n = v ? new Set(A.P.layers.filter(l => l.type === 'media').map(l => l.track)).size + 1 + A.P.spare.v - i : A.audLanes().length + 1 + i; return `<div class="row aw spare" data-r="${v ? 'spareV' : 'spareA'}"><em><span>${v ? 'Video' : 'Audio'} ${n}</span><button data-spare="${k}" title="Remove this empty layer" aria-label="Remove this empty layer">×</button></em><span class="sh">${v ? 'Drag a clip or photo here' : 'Drag a sound here'}</span></div>`; }).join('');
$('bAddV').onclick = () => A.addLayerRow('v'); $('bAddA').onclick = () => A.addLayerRow('a');
$('bLink').innerHTML = A.icon('unlink', 18); $('bLink').onclick = () => A.linkKey();
})();
