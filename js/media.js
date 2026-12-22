/* Aya Auto Editor — footage, audio analysis, auto edit, captions engine, voice notes, music. */
(() => {
const A = window.A;
const hid = A.$('hidden');
const VIDEO_RE = /\.(mp4|mov|m4v|webm)$/i;
A.isVideo = f => (f.type || '').startsWith('video') || VIDEO_RE.test(f.name);

/* ---------- clips ---------- */
A.attachFile = (clip, file) => new Promise(res => {
  const m = A.media[clip.id] = A.media[clip.id] || {};
  if (m.el) { m.el.remove(); }
  m.file = file; m.url = URL.createObjectURL(file);
  const el = document.createElement('video'); el.src = m.url; el.preload = 'auto'; el.playsInline = true; el.crossOrigin = 'anonymous'; hid.appendChild(el); m.el = el; m.node = null;
  el.addEventListener('loadedmetadata', () => {
    clip.dur = el.duration; clip.w = el.videoWidth; clip.h = el.videoHeight;
    el.currentTime = Math.min(.3, clip.dur / 2); res(true); A.analyze(clip).then(() => A.emit('clips'));
  }, { once: true });
  el.addEventListener('error', () => { m.error = true; res(false); A.emit('clips'); }, { once: true });
});
A.addFiles = async files => {
  const vids = [...files].filter(A.isVideo); if (!vids.length) return [];
  A.snap('add clips', true);
  const added = [];
  for (const f of vids) {
    if (A.P.clips.some(c => c.file === f.name && A.media[c.id]?.file)) continue;
    const clip = { id: A.uid(), file: f.name, dur: 0, w: 0, h: 0 }; A.P.clips.push(clip); added.push(clip);
    await A.attachFile(clip, f);
  }
  A.emit('clips'); A.changed('clips');
  return added;
};
A.removeClip = id => { A.snap('remove clip', true); A.P.clips = A.P.clips.filter(c => c.id !== id); A.P.cuts = A.P.cuts.filter(c => c.clip !== id); A.P.captions = A.P.captions.filter(c => c.clip !== id); const m = A.media[id]; if (m?.el) m.el.remove(); delete A.media[id]; A.emit('clips'); A.changed('clips'); };
A.clipReady = c => !!(A.media[c.id] && A.media[c.id].analyzed);
A.allReady = () => A.P.clips.length > 0 && A.P.clips.every(c => A.media[c.id]?.analyzed || A.media[c.id]?.error);
A.missingClips = () => A.P.clips.filter(c => !A.media[c.id]?.file);

/* ---------- audio analysis ---------- */
A.analyze = async clip => {
  const m = A.media[clip.id]; if (!m || m.analyzed) return;
  try {
    const ab = await new OfflineAudioContext(1, 16000, 16000).decodeAudioData(await m.file.arrayBuffer());
    const d = ab.getChannelData(0), win = 320, n = Math.floor(d.length / win), db = new Float32Array(n);
    for (let i = 0; i < n; i++) { let s = 0; for (let j = i * win; j < (i + 1) * win; j++) s += d[j] * d[j]; db[i] = 10 * Math.log10(s / win + 1e-10); }
    m.env = db; m.pcm = new Float32Array(d);
  } catch (e) { m.env = null; m.pcm = null; }
  m.analyzed = true;
};
A.speechParts = clip => {
  const m = A.media[clip.id], s = A.P.settings, whole = [[0, clip.dur]];
  if (!s.cut || !m?.env) return whole;
  const db = m.env, sorted = [...db].sort((a, b) => a - b), q = p => sorted[Math.floor(p * (sorted.length - 1))];
  const floor = q(.1), loud = q(.9); if (loud - floor < 8) return whole;
  const thr = floor + (loud - floor) * (0.55 - (+s.sens) / 100 * 0.4);
  const step = 0.02, gap = +s.gap, pad = 0.12, out = []; let st = -1;
  for (let i = 0; i <= db.length; i++) { const on = i < db.length && db[i] > thr; if (on && st < 0) st = i; if (!on && st >= 0) { out.push([st * step, i * step]); st = -1; } }
  const mg = []; out.forEach(x => { if (mg.length && x[0] - mg[mg.length - 1][1] < gap) mg[mg.length - 1][1] = x[1]; else mg.push(x.slice()); });
  const r = mg.map(([a, b]) => [Math.max(0, a - pad), Math.min(clip.dur, b + pad)]).filter(([a, b]) => b - a > 0.3);
  for (let i = 1; i < r.length; i++) if (r[i][0] < r[i - 1][1]) r[i][0] = r[i - 1][1];
  return r.length ? r : whole;
};

/* ---------- auto edit: builds cuts, captions grouping, hook/cta layers, sfx ---------- */
A.buildCuts = () => {
  const cuts = []; let i = 0;
  for (const c of A.P.clips) { if (!c.dur) continue; for (const [a, b] of A.speechParts(c)) cuts.push({ id: A.uid(), clip: c.id, in: +a.toFixed(3), out: +b.toFixed(3), zoom: !!A.P.settings.zoom && (i++ % 2 === 1) }); }
  return cuts;
};
A.autoEdit = async ({ captions = true, onMsg = () => {} } = {}) => {
  A.snap('auto edit', true);
  const s = A.P.settings;
  A.P.cuts = A.buildCuts();
  // hook + cta text layers (keep other layers)
  A.P.layers = A.P.layers.filter(l => l.role !== 'hook' && l.role !== 'cta');
  const tot = A.total();
  if (s.hookText && s.hookText.trim()) A.P.layers.push({ id: A.uid(), type: 'text', role: 'hook', text: s.hookText.trim(), start: 0, end: Math.min(+s.hookSec || 3, tot || 3), x: .5, y: .22, size: 84, style: s.hookStyle || 'box', anim: 'pop', behind: false, autoColor: false });
  if (s.ctaText && s.ctaText.trim() && tot > 6) A.P.layers.push({ id: A.uid(), type: 'text', role: 'cta', text: s.ctaText.trim(), start: Math.max(0, tot - 2.5), end: tot, x: .5, y: .5, size: 76, style: 'box', anim: 'slide', behind: false, autoColor: false });
  if (s.autoSfx) {
    A.P.sfx = A.P.sfx.filter(x => !x.auto);
    A.P.layers.forEach(l => A.P.sfx.push({ id: A.uid(), name: l.role === 'cta' ? 'ding' : 'whoosh', at: Math.max(0, l.start), vol: .55, auto: true }));
  }
  A.addLog('Auto edit: ' + A.P.cuts.length + ' cuts, ' + A.fmt(tot) + ' long');
  A.changed('auto edit');
  if (captions && s.autoCap) await A.makeCaptions({ onMsg });
};

/* ---------- captions engine (Whisper large-v3 turbo, in-browser) ---------- */
let worker = null; const dl = {};
A.capBusy = false;
function getWorker(onMsg) {
  if (worker) return worker;
  worker = new Worker('asr-worker.js', { type: 'module' });
  worker.addEventListener('message', e => { const m = e.data; if (m.type === 'progress') { dl[m.file] = m; const L = Object.values(dl), lo = L.reduce((p, x) => p + x.loaded, 0), to = L.reduce((p, x) => p + x.total, 0); A.emit('capprog', lo / to, 'Downloading caption engine (one time only): ' + (lo / 1048576).toFixed(0) + ' of ' + (to / 1048576).toFixed(0) + ' MB'); } });
  return worker;
}
A.transcribe = (pcm, lang) => new Promise((res, rej) => {
  const w = getWorker(), id = A.uid();
  const on = e => { const m = e.data; if (m.id !== id) return; w.removeEventListener('message', on); m.type === 'done' ? res(m.chunks) : rej(new Error(m.message)); };
  w.addEventListener('message', on); w.addEventListener('error', ev => rej(new Error(ev.message || 'caption engine failed')), { once: true });
  w.postMessage({ type: 'run', id, audio: pcm, lang });
});
A.splitCaps = (raw, dur, clipId) => {
  const N = +A.P.settings.capWords || 5, out = [];
  raw.forEach((ch, i) => {
    const a = ch.a ?? 0, z = ch.z ?? (raw[i + 1] ? raw[i + 1].a : dur); const words = String(ch.t || '').trim().split(/\s+/).filter(Boolean); if (!words.length || !(z > a)) return;
    const groups = []; let g = []; words.forEach(w => { g.push(w); if (g.length >= N || (g.length >= 2 && /[.,?!;:]$/.test(w))) { groups.push(g); g = []; } }); if (g.length) groups.push(g);
    const len = groups.map(x => x.join(' ').length), sum = len.reduce((p, q) => p + q, 0); let t = a;
    groups.forEach((x, j) => { const d = (z - a) * len[j] / sum; out.push({ id: A.uid(), clip: clipId, a: +t.toFixed(3), z: +(t + d).toFixed(3), t: x.join(' ').replace(/[.,;:]+$/, '') }); t += d; });
  });
  return out;
};
A.regroupCaptions = () => { A.snap('caption words', true); A.P.clips.forEach(c => { const raw = A.media[c.id]?.raw || c.raw; if (raw) { A.P.captions = A.P.captions.filter(k => k.clip !== c.id).concat(A.splitCaps(raw, c.dur, c.id)); } }); A.changed('captions'); };
A.makeCaptions = async ({ onMsg = () => {}, force = false } = {}) => {
  if (A.capBusy) return false;
  const todo = A.P.clips.filter(c => A.media[c.id]?.pcm && (force || !A.P.captions.some(k => k.clip === c.id)));
  if (!todo.length) { onMsg(A.P.clips.length ? 'Captions are ready.' : 'Add a clip first.'); return true; }
  A.capBusy = true; A.emit('capbusy', true);
  try {
    for (let i = 0; i < todo.length; i++) {
      const c = todo[i]; onMsg(`Writing captions for clip ${A.P.clips.indexOf(c) + 1}${todo.length > 1 ? ` (${i + 1} of ${todo.length})` : ''}… about as long as the clip.`);
      const raw = await A.transcribe(A.media[c.id].pcm, A.P.settings.capLang);
      A.media[c.id].raw = raw; c.raw = raw;
      A.P.captions = A.P.captions.filter(k => k.clip !== c.id).concat(A.splitCaps(raw, c.dur, c.id));
      A.changed('captions');
    }
    A.addLog('Captions written for ' + todo.length + ' clip(s)');
    onMsg('Captions ready. Check them in the timeline or the captions list.'); return true;
  } catch (err) {
    onMsg(/fetch|network|Failed to|CSP|Content Security/i.test(err.message) ? 'Could not download the caption engine. Check the internet, then try again.' : 'Captions failed: ' + err.message);
    if (worker) { worker.terminate(); worker = null; } return false;
  } finally { A.capBusy = false; A.emit('capbusy', false); }
};

/* ---------- voice notes (mic → caption engine → text) ---------- */
A.voice = { rec: null, chunks: [], stream: null };
A.voiceStart = async () => {
  const st = await navigator.mediaDevices.getUserMedia({ audio: true });
  const rec = new MediaRecorder(st); A.voice = { rec, chunks: [], stream: st };
  rec.ondataavailable = e => e.data.size && A.voice.chunks.push(e.data); rec.start();
};
A.voiceStop = async () => {
  const v = A.voice; if (!v.rec) return '';
  const p = A.once(v.rec, 'stop'); v.rec.stop(); await p; v.stream.getTracks().forEach(t => t.stop());
  const blob = new Blob(v.chunks, { type: v.rec.mimeType }); A.voice = { rec: null, chunks: [] };
  const ab = await new OfflineAudioContext(1, 16000, 16000).decodeAudioData(await blob.arrayBuffer());
  const chunks = await A.transcribe(ab.getChannelData(0), A.P.settings.capLang);
  return chunks.map(c => c.t).join(' ').trim();
};

/* ---------- normalize loudness: every clip's voice to the same level ---------- */
A.normalizeLoudness = () => {
  A.snap('normalize', true); let n = 0;
  A.P.clips.forEach(c => { const env = A.media[c.id]?.env; if (!env) return; const s = [...env].sort((a, b) => a - b), med = s[Math.floor(s.length / 2)], loud = s.filter(x => x > med); if (!loud.length) return;
    const speech = 10 * Math.log10(loud.reduce((p, x) => p + Math.pow(10, x / 10), 0) / loud.length), peak = s[Math.floor(s.length * .995)];
    let g = Math.pow(10, (-20 - speech) / 20); g = Math.min(g, Math.pow(10, (-1 - peak) / 20)); c.gain = +A.clamp(g, .25, 4).toFixed(3); n++; });
  A.setGains(); A.addLog('Normalized loudness on ' + n + ' clip(s)'); A.changed('normalize'); A.emit('toast', 'Loudness evened out on ' + n + ' clip' + (n === 1 ? '' : 's') + '.');
};

/* ---------- music ---------- */
A.setMusic = file => {
  if (A.music?.el) A.music.el.remove();
  if (!file) { A.music = null; A.P.audio.musicFile = null; A.changed('music'); return; }
  const el = document.createElement('audio'); el.src = URL.createObjectURL(file); el.loop = true; hid.appendChild(el);
  A.music = { file, el }; A.P.audio.musicFile = file.name; A.changed('music');
};

/* ---------- laptop power (lite mode) ---------- */
A.lite = false;
A.detectPower = async () => {
  let gpu = false; try { gpu = !!(navigator.gpu && await navigator.gpu.requestAdapter()); } catch (e) {}
  const mem = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 4;
  A.lite = !gpu || mem < 8 || cores < 6;
  A.power = { gpu, mem, cores };
  return A.lite;
};
})();
