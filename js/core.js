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
  autoCap: true, capLang: 'tagalog', capWords: 5, capStyle: 'classic', capSize: 68, capY: 0.615,
  cut: true, retakes: true, sens: 50, gap: 0.4, zoom: true, fit: 'fill', color: 'bright', speed: 1, maxLen: 60,
  platform: 'tiktok', brand: '#ffd60a', zoomSmooth: false, hookText: '', hookStyle: 'box', hookSec: 3, ctaText: '', autoSfx: true
};
A.newProject = name => ({
  app: 'aya-editor', version: 2, name: name || 'Untitled video',
  created: new Date().toISOString(), updated: new Date().toISOString(), updatedBy: 'aya',
  settings: { ...A.DEFAULTS },
  clips: [],      // {id, file, dur, w, h}
  cuts: [],       // {id, clip, in, out, zoom}   timeline order = array order (source seconds)
  captions: [],   // {id, clip, a, z, t}         source seconds of that clip
  layers: [],     // {id, type:'text'|'card', role, text|title+sub, start, end (output seconds), x, y, size, style, anim, behind, autoColor, theme}
  sfx: [],        // {id, name, at (output seconds), vol}
  audios: [],     // extra audio tracks {id, file:'extras/x.mp3', start, end (output s), in (file s), vol, fadeIn, fadeOut}
  audio: { voice: 1, music: 0.12, musicFile: null },
  notes: [],      // {id, at, text, status:'open'|'sent'|'done'|'question', reply}
  log: []         // {when, by, what}
});
A.P = A.newProject();
A.media = {};     // runtime per clip id: {file, url, el, env, pcm, raw}
A.music = null;   // {file, el}

/* ---------- timing ---------- */
A.speed = () => +A.P.settings.speed || 1;
A.maxLen = () => +A.P.settings.maxLen || 9999;
A.timeline = () => {
  const sp = A.speed(), max = A.maxLen(), out = []; let t = 0;
  for (const c of A.P.cuts) {
    if (t >= max - 1e-3) break;
    const len = Math.max(0, (c.out - c.in) / sp), end = Math.min(t + len, max);
    if (len > 0.01) out.push({ cut: c, start: t, end, srcEnd: c.in + (end - t) * sp });
    t = end;
  }
  return out;
};
A.total = () => { const tl = A.timeline(); return tl.length ? tl[tl.length - 1].end : 0; };
A.cutAt = t => { const tl = A.timeline(); for (let i = 0; i < tl.length; i++) if (t < tl[i].end - 1e-4 || i === tl.length - 1) return { ...tl[i], i, src: tl[i].cut.in + Math.max(0, t - tl[i].start) * A.speed() }; return null; };
/* every output range where a source range [a,z) of a clip is visible */
A.srcPieces = (clip, a, z) => {
  const sp = A.speed(), r = [];
  for (const s of A.timeline()) if (s.cut.clip === clip) {
    const x = Math.max(a, s.cut.in), y = Math.min(z, s.srcEnd);
    if (y - x > 0.02) r.push({ start: s.start + (x - s.cut.in) / sp, end: s.start + (y - s.cut.in) / sp, cut: s.cut });
  }
  return r;
};
A.capAt = (clip, src) => A.P.captions.find(k => k.clip === clip && src >= k.a && src < k.z && k.t && k.t.trim());

/* ---------- undo ---------- */
const hist = [], fut = []; let lastSnap = 0;
A.snap = (label, force) => {
  const now = Date.now(); if (!force && now - lastSnap < 400) return; lastSnap = now;
  hist.push(JSON.stringify(A.P)); if (hist.length > 80) hist.shift(); fut.length = 0; A.emit('history');
};
A.canUndo = () => hist.length > 0; A.canRedo = () => fut.length > 0;
A.undo = () => { if (!hist.length) return; fut.push(JSON.stringify(A.P)); A.P = JSON.parse(hist.pop()); A.changed('undo', true); A.emit('history'); };
A.redo = () => { if (!fut.length) return; hist.push(JSON.stringify(A.P)); A.P = JSON.parse(fut.pop()); A.changed('redo', true); A.emit('history'); };

/* ---------- change ---------- */
A.changed = (what, quiet) => {
  A.P.updated = new Date().toISOString(); A.P.updatedBy = 'aya';
  A.emit('change', what);
  if (!quiet) A.emit('dirty');
};
A.addLog = (what, by = 'aya') => { A.P.log.push({ when: new Date().toISOString(), by, what }); if (A.P.log.length > 200) A.P.log.shift(); };

/* ---------- project validation (also used when Claude edits the file) ---------- */
A.normalize = p => {
  const d = A.newProject();
  p = Object.assign(d, p || {});
  p.settings = Object.assign({ ...A.DEFAULTS }, p.settings || {});
  ['clips', 'cuts', 'captions', 'layers', 'sfx', 'audios', 'notes', 'log'].forEach(k => { if (!Array.isArray(p[k])) p[k] = []; });
  p.audio = Object.assign({ voice: 1, music: 0.12, musicFile: null }, p.audio || {});
  p.cuts.forEach(c => { c.id = c.id || A.uid(); c.in = +c.in || 0; c.out = Math.max(c.in + 0.05, +c.out || 0); c.zoom = !!c.zoom; });
  p.captions.forEach(c => { c.id = c.id || A.uid(); c.a = +c.a || 0; c.z = Math.max(c.a + 0.05, +c.z || 0); c.t = String(c.t ?? ''); });
  p.layers.forEach(l => {
    l.id = l.id || A.uid(); l.type = ['card', 'media'].includes(l.type) ? l.type : 'text';
    l.start = Math.max(0, +l.start || 0); l.end = Math.max(l.start + 0.1, +l.end || l.start + 2);
    l.x = A.clamp(+(l.x ?? 0.5), 0, 1); l.y = A.clamp(+(l.y ?? 0.5), 0, 1);
    l.size = A.clamp(+(l.size || (l.type === 'card' ? 60 : 80)), 20, 200);
    if (l.type === 'media') { l.file = String(l.file || ''); l.kind = l.kind === 'image' ? 'image' : 'video'; l.in = Math.max(0, +l.in || 0); l.full = l.full !== false; l.scale = A.clamp(+(l.scale || .6), .05, 2); l.opacity = A.clamp(+(l.opacity ?? 1), 0, 1); l.vol = A.clamp(+(l.vol ?? 0), 0, 1.5); l.anim = l.anim || 'none'; delete l.style; }
    else { l.anim = l.anim || 'pop'; l.style = l.style || 'box'; }
  });
  p.audios.forEach(a => { a.id = a.id || A.uid(); a.file = String(a.file || ''); a.start = Math.max(0, +a.start || 0); a.end = Math.max(a.start + 0.1, +a.end || a.start + 5); a.in = Math.max(0, +a.in || 0); a.vol = A.clamp(+(a.vol ?? 0.8), 0, 1.5); a.fadeIn = Math.max(0, +a.fadeIn || 0); a.fadeOut = Math.max(0, +a.fadeOut || 0); });
  p.sfx.forEach(s => { s.id = s.id || A.uid(); s.at = Math.max(0, +s.at || 0); s.vol = A.clamp(+(s.vol ?? 0.8), 0, 1.5); });
  p.notes.forEach(n => { n.id = n.id || A.uid(); n.at = Math.max(0, +n.at || 0); n.status = n.status || 'open'; });
  return p;
};
})();
