/* Aya Auto Editor — core: project model, timing, undo, events.
   The project (A.P) is plain JSON so Aya's Claude can read and edit project.json directly. */
window.A = window.A || {};
(() => {
const A = window.A;
A.$ = id => document.getElementById(id);
A.esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
A.fmt = s => { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
A.fmtT = s => { s = Math.max(0, s || 0); const m = Math.floor(s / 60), r = s - m * 60; return m + ':' + r.toFixed(1).padStart(4, '0'); };
A.uid = () => Math.random().toString(36).slice(2, 9);
A.clamp = (v, a, b) => Math.min(b, Math.max(a, v));
A.store = {
  get(k, d) { try { const v = localStorage.getItem('ayaEd.' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('ayaEd.' + k, JSON.stringify(v)); } catch (e) {} }
};
A.FPS = 30; A.W = 1080; A.H = 1920;

/* ---------- events ---------- */
const ev = {};
A.on = (n, f) => (ev[n] = ev[n] || []).push(f);
A.emit = (n, ...a) => (ev[n] || []).forEach(f => { try { f(...a); } catch (e) { console.error(n, e); } });

/* ---------- safe zones (px on 1080x1920: top, right, bottom, left) ---------- */
A.SAFE = {
  tiktok:  { n: 'TikTok',          z: [150, 140, 480, 60] },
  reels:   { n: 'Instagram Reels', z: [220, 120, 450, 65] },
  shorts:  { n: 'YouTube Shorts',  z: [288, 192, 672, 48] },
  fb:      { n: 'Facebook Reels',  z: [220, 120, 420, 35] },
};
A.SAFE.all = { n: 'All platforms', z: [0, 1, 2, 3].map(i => Math.max(...Object.values(A.SAFE).map(p => p.z[i]))) };

/* ---------- defaults ---------- */
A.DEFAULTS = {
  preset: 'Talking / kwento',
  autoCap: true, capLang: 'tagalog', capWords: 5, capStyle: 'classic', capSize: 68, capY: 0.615, capFont: '', capMove: '', capAccent: '',
  cut: true, retakes: true, sens: 50, gap: 0.4, zoom: true, fit: 'fill', color: 'bright', colorAmt: 1, colorAdj: {}, speed: 1, maxLen: 60, clean: 0, duck: 1,
  platform: 'tiktok', brand: '#ffd60a', zoomSmooth: false, hookText: '', hookStyle: 'box', hookSec: 3, ctaText: '', autoSfx: true, expRes: '1080', expFps: 30
};
A.newProject = name => ({
  app: 'aya-editor', version: 2, id: A.uid(), name: name || 'Untitled video',
  created: new Date().toISOString(), updated: new Date().toISOString(), updatedBy: 'aya',
  settings: { ...A.DEFAULTS },
  clips: [],      // {id, file, dur, w, h}
  cuts: [],       // {id, clip, in, out, zoom, z, x, y, rot, flip, keys, ease, trans, transDur}   timeline order = array order (source seconds)
  captions: [],   // {id, clip, a, z, t}         source seconds of that clip
  layers: [],     // {id, type:'text'|'card'|'media'|'sticker'|'filter'|'effect', role, text|title+sub, start, end (output seconds), x, y, size, style, anim, behind, autoColor, theme}
  sfx: [],        // {id, name, at (output seconds), vol}
  audios: [],     // extra audio tracks {id, file:'extras/x.mp3', start, end (output s), in (file s), vol, fadeIn, fadeOut}
  audio: { voice: 1, music: 0.12, musicFile: null },
  notes: [],      // {id, at, text, status:'open'|'sent'|'done'|'question', reply}
  log: [],        // {when, by, what}
  kind: 'video',  // 'video' | 'carousel'
  bin: [],        // photos and sounds waiting in the Media list ('extras/x.jpg')
  marks: [],      // {id, at} markers on the ruler (output seconds)
  rows: {},       // {video|cap|music|sfx: {hide, lock, mute}}
  spare: { v: 0, a: 0 },   // empty video / audio layers waiting on the timeline
  pages: [], car: {}   // carousel pages, see carousel.js
});
A.P = A.newProject();
A.media = {};     // runtime per clip id: {file, url, el, env, pcm, raw}
A.music = null;   // {file, el}

/* ---------- timing ---------- */
A.speed = () => +A.P.settings.speed || 1;
/* every cut has its own speed on top of the project speed. A freeze is a cut of 0.002 clip seconds that stays on screen for `freeze` seconds. */
A.FRZ = .002; A.CROPS = ['cropL', 'cropR', 'cropT', 'cropB'];
A.cutSpeed = c => c.freeze > 0 ? Math.max(1e-6, (c.out - c.in) / c.freeze) : A.clamp(A.speed() * (+c.speed || 1), .1, 8);
A.maxLen = () => +A.P.settings.maxLen || 9999;
A.timeline = () => {
  const max = A.maxLen(), out = []; let t = 0;
  for (const c of A.P.cuts) {
    if (t >= max - 1e-3) break;
    const sp = A.cutSpeed(c), len = Math.max(0, (c.out - c.in) / sp), end = Math.min(t + len, max);
    if (len > 0.01) out.push({ cut: c, start: t, end, srcEnd: c.in + (end - t) * sp });
    t = end;
  }
  return out;
};
A.total = () => { const tl = A.timeline(); return tl.length ? tl[tl.length - 1].end : 0; };
A.cutAt = t => { const tl = A.timeline(); for (let i = 0; i < tl.length; i++) if (t < tl[i].end - 1e-4 || i === tl.length - 1) return { ...tl[i], i, src: tl[i].cut.in + Math.max(0, t - tl[i].start) * A.cutSpeed(tl[i].cut) }; return null; };
/* every output range where a source range [a,z) of a clip is visible */
A.srcPieces = (clip, a, z) => {
  const r = [];
  for (const s of A.timeline()) if (s.cut.clip === clip) {
    const sp = A.cutSpeed(s.cut), x = Math.max(a, s.cut.in), y = Math.min(z, s.srcEnd);
    if (y - x > 0.02) r.push({ start: s.start + (x - s.cut.in) / sp, end: s.start + (y - s.cut.in) / sp, cut: s.cut });
  }
  return r;
};
/* the file behind an extra layer or sound: one of the main clips (src) or a file in extras/ */
A.fileOf = it => it.src ? A.media[it.src]?.file : A.xfiles[it.file];
/* text, stickers, sounds and notes stay on the moment they were placed on.
   const an = A.anchors(); …change cuts or speed…; A.follow(an) */
const fullLine = () => { let t = 0; return A.P.cuts.map(c => { const s = { c, start: t }; t += Math.max(0, (c.out - c.in) / A.cutSpeed(c)); s.end = t; return s; }); };
A.anchors = (skip = []) => {
  const L = fullLine(), out = []; if (!L.length) return out;
  // an unlinked sound moves only when other cuts push its own cut; it stays when its own cut is moved or trimmed
  const own = o => { const q = o.src && o.cut && L.filter(s => s.c.snd === o.cut), s = q && (q.find(s => s.c.id === o.cut) || q[0]); if (!s) return false; if (!q.some(s => skip.includes(s.c)) && !skip.includes(o)) out.push({ o, own: s.c.id, was: s.start, t: o.start, len: o.end - o.start }); return true; };
  const add = (o, k) => { if (skip.includes(o)) return; const t = o[k], i = L.findIndex(s => t < s.end - 1e-4), s = L[i]; if (!s || (k === 'start' && t < .02)) return; out.push({ o, k, len: k === 'start' ? o.end - o.start : 0, id: s.c.id, clip: s.c.clip, src: s.c.in + (t - s.start) * A.cutSpeed(s.c), hold: s.c.freeze > 0 ? (t - s.start) / Math.max(.01, s.end - s.start) : null, rest: L.slice(i + 1).map(x => x.c.id) }); };
  A.P.layers.forEach(o => add(o, 'start')); A.P.audios.forEach(o => own(o) || add(o, 'start')); A.P.sfx.forEach(o => add(o, 'at')); A.P.notes.forEach(o => add(o, 'at')); A.P.marks.forEach(o => add(o, 'at'));
  return out;
};
A.follow = an => {
  const L = fullLine(), tot = L.length ? L[L.length - 1].end : 0; if (!tot) return;
  for (const n of an) {
    if (n.own) { const s = L.find(s => s.c.id === n.own); if (s) { n.o.start = +Math.max(0, n.t + s.start - n.was).toFixed(3); n.o.end = +(n.o.start + n.len).toFixed(3); } continue; }
    const has = s => (n.hold != null ? s.c.id === n.id : !(s.c.freeze > 0)) && n.src >= s.c.in - 1e-3 && n.src < s.c.out + 1e-3, own = L.find(s => s.c.id === n.id); let t;
    const s = own && has(own) ? own : L.find(s => s.c.clip === n.clip && has(s));
    if (s) t = n.hold != null ? s.start + n.hold * (s.end - s.start) : s.start + (n.src - s.c.in) / A.cutSpeed(s.c);
    else if (own) t = n.src < own.c.in ? own.start : own.end;                                   // trimmed away: nearest edge
    else { const nx = n.rest.map(id => L.find(s => s.c.id === id)).find(Boolean); t = nx ? nx.start : tot - Math.max(n.len, .3); }   // its cut is gone: where the next one starts
    t = +A.clamp(t, 0, Math.max(0, tot - .1)).toFixed(3);
    n.o[n.k] = t; if (n.k === 'start') n.o.end = +(t + n.len).toFixed(3);
  }
};
A.hiddenTail = () => { const L = fullLine(); return L.length ? Math.max(0, L[L.length - 1].end - A.maxLen()) : 0; };
A.capAt = (clip, src) => A.P.captions.find(k => k.clip === clip && src >= k.a && src < k.z && k.t && k.t.trim());

/* ---------- undo ---------- */
const hist = [], fut = []; let lastSnap = 0;
A.snap = (label, force) => {
  if (A.locked && !A.lockPass) return;
  const now = Date.now(); if (!force && now - lastSnap < 400) return; lastSnap = now;
  hist.push(JSON.stringify(A.P)); if (hist.length > 80) hist.shift(); fut.length = 0; A.emit('history');
};
A.clearHistory = () => { hist.length = fut.length = 0; A.emit('history'); };   // another project was opened
A.canUndo = () => hist.length > 0; A.canRedo = () => fut.length > 0;
/* undo never takes back what was sent to the AI editor or what it answered */
const back = text => { const p = JSON.parse(text), now = A.P, m = new Map(now.notes.map(n => [n.id, n])); if (now.request) p.request = now.request; else delete p.request; p.notes.forEach(n => { const q = m.get(n.id); if (q) { n.status = q.status; if (q.reply) n.reply = q.reply; } }); return p; };
A.undo = () => { if (!hist.length || A.locked) return; fut.push(JSON.stringify(A.P)); A.P = back(hist.pop()); A.changed('undo'); A.emit('history'); };
A.redo = () => { if (!fut.length || A.locked) return; hist.push(JSON.stringify(A.P)); A.P = back(fut.pop()); A.changed('redo'); A.emit('history'); };

/* ---------- change ---------- */
A.changed = (what, quiet) => {
  if (A.locked && !A.lockPass && what !== 'outside') { A.P = JSON.parse(A.lockCopy); A.emit('change', 'lock'); A.emit('blocked'); return; }   // the AI is editing: nothing else may change
  A.P.updated = new Date().toISOString(); A.P.updatedBy = 'aya';
  A.emit('change', what);
  if (!quiet) A.emit('dirty');
};
A.addLog = (what, by = 'aya') => { A.P.log.push({ when: new Date().toISOString(), by, what }); if (A.P.log.length > 200) A.P.log.shift(); };

/* ---------- keyframes ----------
   keys = [{t, …values}] sorted by t. On a cut t = clip seconds (so they stay put when you trim or split);
   on a layer t = seconds after the layer starts. ease: '' = smooth, 'linear' = steady, 'hold' = jump. */
A.CUT_KEYS = { z: [.2, 5], x: [-1, 1], y: [-1, 1], rot: [-180, 180] };
A.layerKeys = l => l.type === 'filter' || l.type === 'effect' ? { amount: [0, 1] } : l.type === 'media' ? (l.full !== false ? { z: [1, 5], opacity: [0, 1] } : { x: [0, 1], y: [0, 1], scale: [.05, 2], opacity: [0, 1] }) : { x: [0, 1], y: [0, 1], size: l.type === 'sticker' ? [60, 1400] : [20, 200], rot: [-180, 180] };
const fixKeys = (o, F) => {
  o.ease = ['linear', 'hold'].includes(o.ease) ? o.ease : ''; if (!Array.isArray(o.keys) || !o.keys.length) { o.keys = []; return; }
  o.keys = o.keys.filter(k => k && isFinite(+k.t)).map(k => { const n = { t: +(+k.t).toFixed(3) }; for (const f in F) if (k[f] != null && isFinite(+k[f])) n[f] = A.clamp(+k[f], ...F[f]); return n; }).sort((a, b) => a.t - b.t);
};
A.keyAt = (o, f, t) => {
  const K = (o.keys || []).filter(k => k[f] != null); if (!K.length) return o[f]; if (t <= K[0].t) return K[0][f]; const i = K.findIndex(k => k.t > t); if (i < 0) return K[K.length - 1][f];
  const a = K[i - 1], b = K[i]; let k = (t - a.t) / Math.max(1e-6, b.t - a.t); if (o.ease === 'hold') k = 0; else if (o.ease !== 'linear') k = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; return a[f] + (b[f] - a[f]) * k;
};
/* the layer as it looks at output time t */
A.layerAt = (l, t) => { if (!l.keys || !l.keys.length) return l; const n = { ...l }; for (const f in A.layerKeys(l)) n[f] = A.keyAt(l, f, t - l.start); return n; };
A.keyTime = o => { if (!o) return 0; if ('clip' in o && 'in' in o) { const s = A.timeline().find(s => s.cut === o); return A.clamp(s ? o.in + (A.state.t - s.start) * A.cutSpeed(o) : o.in, o.in, o.out); } return A.clamp(A.state.t - o.start, 0, o.end - o.start); };
A.nearKey = (o, t = A.keyTime(o)) => (o.keys || []).find(k => Math.abs(k.t - t) < .04);
/* change a value: straight on the item, or on the key under the playhead when that value moves */
A.setVal = (o, f, v) => {
  const F = 'clip' in o && 'in' in o ? A.CUT_KEYS : A.layerKeys(o); if (!o.keys || !o.keys.length || !(f in F)) { o[f] = v; return; }
  A.addKey(o)[f] = v; if (!o.keys.some(k => k !== A.nearKey(o) && k[f] != null)) o[f] = v;
};
A.addKey = (o, t = A.keyTime(o)) => {
  const F = 'clip' in o && 'in' in o ? A.CUT_KEYS : A.layerKeys(o); let k = A.nearKey(o, t); if (k) return k;
  k = { t: +t.toFixed(3) }; for (const f in F) k[f] = +(+(A.keyAt(o, f, t) ?? (f === 'z' ? 1 : 0))).toFixed(4); o.keys = [...(o.keys || []), k].sort((a, b) => a.t - b.t); return k;
};

/* ---------- project validation (also used when Claude edits the file) ---------- */
A.normalize = p => {
  const d = A.newProject();
  p = Object.assign(d, p || {});
  p.settings = Object.assign({ ...A.DEFAULTS }, p.settings || {});
  ['clips', 'cuts', 'captions', 'layers', 'sfx', 'audios', 'notes', 'log'].forEach(k => { if (!Array.isArray(p[k])) p[k] = []; });
  p.audio = Object.assign({ voice: 1, music: 0.12, musicFile: null, fadeIn: 0, fadeOut: 0 }, p.audio || {}); ['fadeIn', 'fadeOut'].forEach(k => p.audio[k] = A.clamp(+p.audio[k] || 0, 0, 20));
  p.cuts.forEach(c => { c.id = c.id || A.uid(); c.in = +c.in || 0; c.freeze = A.clamp(+c.freeze || 0, 0, 30); c.out = c.freeze ? +(c.in + A.FRZ).toFixed(4) : Math.max(c.in + 0.05, +c.out || 0); c.zoom = !!c.zoom;
    c.speed = A.clamp(+c.speed || 1, .1, 8); c.vol = A.clamp(+(c.vol ?? 1), 0, 3); c.sIn = A.clamp(+c.sIn || 0, 0, 20); c.sOut = A.clamp(+c.sOut || 0, 0, 20); if (c.snd) c.snd = String(c.snd); else delete c.snd; A.CROPS.forEach(k => c[k] = A.clamp(+c[k] || 0, 0, .45));
    c.z = A.clamp(+c.z || 1, .2, 5); c.x = A.clamp(+c.x || 0, -1, 1); c.y = A.clamp(+c.y || 0, -1, 1); c.rot = A.clamp(+c.rot || 0, -180, 180); c.flip = !!c.flip;
    c.trans = A.TRANS && !A.TRANS[c.trans] ? '' : String(c.trans || ''); c.transDur = A.clamp(+c.transDur || .5, .1, 2); fixKeys(c, A.CUT_KEYS); });
  p.settings.clean = A.clamp(+p.settings.clean || 0, 0, 1); p.settings.duck = A.clamp(+(p.settings.duck ?? 1), 0, 1);
  p.settings.colorAmt = A.clamp(+(p.settings.colorAmt ?? 1), 0, 1); p.settings.colorAdj = A.cleanAdj ? A.cleanAdj(p.settings.colorAdj) : {};
  p.settings.expRes = String(p.settings.expRes) === '4k' ? '4k' : '1080'; p.settings.expFps = +p.settings.expFps === 60 ? 60 : 30;
  p.captions.forEach(c => { c.id = c.id || A.uid(); c.a = +c.a || 0; c.z = Math.max(c.a + 0.05, +c.z || 0); c.t = String(c.t ?? ''); });
  p.layers.forEach(l => {
    l.id = l.id || A.uid(); l.type = ['card', 'media', 'sticker', 'filter', 'effect'].includes(l.type) ? l.type : 'text';
    l.start = Math.max(0, +l.start || 0); l.end = Math.max(l.start + 0.1, +l.end || l.start + 2);
    l.x = A.clamp(+(l.x ?? 0.5), 0, 1); l.y = A.clamp(+(l.y ?? 0.5), 0, 1);
    l.size = l.type === 'sticker' ? A.clamp(+(l.size || 300), 60, 1400) : A.clamp(+(l.size || (l.type === 'card' ? 60 : 80)), 20, 200);
    l.rot = A.clamp(+l.rot || 0, -180, 180); fixKeys(l, A.layerKeys(l));
    if (l.type === 'filter' || l.type === 'effect') {
      l.amount = A.clamp(+(l.amount ?? 1), 0, 1); l.soft = A.clamp(+l.soft || 0, 0, 2); l.top = !!l.top; delete l.style; delete l.anim;
      if (l.type === 'filter') { l.look = A.LOOKS && A.LOOKS[l.look] ? l.look : ''; l.adj = A.cleanAdj ? A.cleanAdj(l.adj) : l.adj || {}; } else { l.fx = A.EFFECTS && !A.EFFECTS[l.fx] ? 'soften' : String(l.fx || ''); l.speed = A.clamp(+l.speed || 1, .25, 4); l.color = String(l.color || ''); }
      return;
    }
    if (l.type === 'sticker') { l.sticker = A.STICKERS && A.STICKERS[l.sticker] ? l.sticker : 'heart'; l.color = String(l.color || ''); l.text = String(l.text ?? ''); l.anim = 'pop'; delete l.style; return; }
    if (l.type === 'media') { l.file = String(l.file || ''); l.kind = l.kind === 'image' ? 'image' : 'video'; l.in = Math.max(0, +l.in || 0); l.full = l.full !== false; l.scale = A.clamp(+(l.scale || .6), .05, 2); l.z = A.clamp(+l.z || 1, 1, 5); l.opacity = A.clamp(+(l.opacity ?? 1), 0, 1); l.vol = A.clamp(+(l.vol ?? 0), 0, 1.5); l.anim = l.anim || 'none'; l.fadeIn = Math.max(0, +l.fadeIn || 0); l.fadeOut = Math.max(0, +l.fadeOut || 0); if (l.src) l.src = String(l.src); else delete l.src; delete l.style; }
    else { l.anim = l.anim || 'pop'; l.style = l.style || 'box'; if (l.type === 'text') { l.font = String(l.font || ''); l.move = String(l.move || ''); l.accent = String(l.accent || ''); if (l.sfx) { l.sfx = l.sfx === 'auto' || (A.SFX_NAMES && A.SFX_NAMES[l.sfx]) ? String(l.sfx) : 'none'; l.sfxVol = A.clamp(+(l.sfxVol ?? 1), 0, 2); } else { delete l.sfx; delete l.sfxVol; } } }
  });
  p.audios.forEach(a => { a.id = a.id || A.uid(); a.file = String(a.file || ''); a.start = Math.max(0, +a.start || 0); a.end = Math.max(a.start + 0.1, +a.end || a.start + 5); a.in = Math.max(0, +a.in || 0); ['src', 'cut'].forEach(k => { if (a[k]) a[k] = String(a[k]); else delete a[k]; }); a.speed = A.clamp(+a.speed || 1, .1, 8); a.vol = A.clamp(+(a.vol ?? 0.8), 0, a.src ? 3 : 1.5); a.fadeIn = Math.max(0, +a.fadeIn || 0); a.fadeOut = Math.max(0, +a.fadeOut || 0); });
  p.sfx.forEach(s => { s.id = s.id || A.uid(); s.at = Math.max(0, +s.at || 0); s.vol = A.clamp(+(s.vol ?? 0.8), 0, 1.5); });
  p.kind = p.kind === 'carousel' ? 'carousel' : 'video';
  ['bin', 'marks', 'pages'].forEach(k => { if (!Array.isArray(p[k])) p[k] = []; }); ['rows', 'car'].forEach(k => { if (!p[k] || typeof p[k] !== 'object' || Array.isArray(p[k])) p[k] = {}; });
  p.bin = [...new Set(p.bin.map(String))]; p.marks = p.marks.filter(m => m && isFinite(+m.at)).map(m => ({ id: m.id || A.uid(), at: Math.max(0, +m.at) }));
  p.spare = { v: A.clamp(Math.round(+p.spare?.v) || 0, 0, 5), a: A.clamp(Math.round(+p.spare?.a) || 0, 0, 5) };
  p.audios.forEach(a => { if (a.lane != null && isFinite(+a.lane)) a.lane = +a.lane; else delete a.lane; });
  if (A.fixPages) A.fixPages(p);
  p.notes.forEach(n => { n.id = n.id || A.uid(); n.at = Math.max(0, +n.at || 0); n.status = n.status || 'open'; });
  return p;
};
})();
