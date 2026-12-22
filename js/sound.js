/* Aya Editor — sound.js: background noise cleaner (RNNoise) and "lower the music while someone talks".
   settings.clean: 0 off, .6 light, 1 strong (voice / clip audio only).  settings.duck: how much of the music stays under the voice (1 = off). */
(() => {
const A = window.A, N = 480, C = A.clamp;
/* ---------- noise cleaner for the export: same steps as lib/rnnoise/worklet.js ---------- */
let libP = null; const lib = () => libP || (libP = import(new URL('lib/rnnoise/rnnoise.js', document.baseURI).href).then(m => m.Rnnoise.load()).catch(e => { libP = null; throw e; }));
A.denoise = async (buf, k) => {   // AudioBuffer at 48 kHz, changed in place
  const r = await lib();
  const same = buf.numberOfChannels > 1 && buf.getChannelData(0).every((v, i, a) => i % 97 || Math.abs(v - buf.getChannelData(1)[i]) < 1e-5);
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c); if (c && same) { d.set(buf.getChannelData(0)); break; }
    const st = r.createDenoiseState(), f = new Float32Array(N), src = d.slice(), D = 2 * N;   // the cleaned sound comes out two steps late: write it back two steps earlier
    for (let i = 0, n = 0; i < d.length + D; i += N) {
      f.fill(0); if (i < src.length) f.set(src.subarray(i, i + N)); for (let q = 0; q < N; q++) f[q] *= 32768;
      st.processFrame(f);
      if (i >= D) for (let q = 0, p = i - D; q < N && p < d.length; q++, p++) d[p] = src[p] * (1 - k) + f[q] / 32768 * k;
      if (++n % 400 === 0) await new Promise(r => setTimeout(r));
    }
    st.destroy();
  }
  return buf;
};
/* ---------- the same cleaner while playing ---------- */
let node = null;
A.cleanNode = async (actx, from, to) => {
  if (node) return node;
  try { await actx.audioWorklet.addModule(new URL('lib/rnnoise/worklet.js', document.baseURI).href); node = new AudioWorkletNode(actx, 'aya-clean', { outputChannelCount: [2], channelCount: 2, channelCountMode: 'explicit' }); node.port.onmessage = e => { A.cleanState = e.data; }; from.disconnect(); from.connect(node); to.forEach(d => node.connect(d)); A.setClean(); }
  catch (e) { console.warn('noise cleaner off in the preview', e); node = null; }
  return node;
};
A.setClean = () => { if (node) node.port.postMessage(+A.P.settings.clean || 0); };
/* ---------- where someone is talking ---------- */
A.talkParts = clip => {
  const m = A.media[clip.id]; if (!m?.pcm) return []; if (m.talk) return m.talk;
  const db = A.voiceEnv(m.pcm), s = [...db].sort((a, b) => a - b), q = p => s[Math.floor(p * (s.length - 1))], fl = q(.1), ld = q(.95), out = [];
  if (ld < -58) return m.talk = [];                              // a silent clip
  const thr = ld - fl < 9 ? ld - 12 : fl + (ld - fl) * .45; let st = -1;
  for (let i = 0; i <= db.length; i++) { const on = i < db.length && db[i] > thr; if (on && st < 0) st = i; if (!on && st >= 0) { const l = out.at(-1), a = st * .02, z = i * .02; if (l && a - l[1] < .7) l[1] = z; else out.push([a, z]); st = -1; } }
  return m.talk = out.filter(([a, b]) => b - a > .18);
};
/* talking ranges of the finished video, in seconds */
A.talkLine = (tl = A.timeline()) => {
  const r = [];
  for (const s of tl) { if (s.cut.freeze > 0 || !A.cutGain(s.cut)) continue; const c = A.P.clips.find(c => c.id === s.cut.clip), sp = A.cutSpeed(s.cut); if (!c) continue; for (const [a, z] of A.talkParts(c)) { const x = Math.max(a, s.cut.in), y = Math.min(z, s.srcEnd); if (y - x > .05) { const p = s.start + (x - s.cut.in) / sp, e = s.start + (y - s.cut.in) / sp, l = r.at(-1); if (l && p - l[1] < .7) l[1] = Math.max(l[1], e); else r.push([p, e]); } } }
  const U = A.P.audios.filter(a => a.src && !a.hide && +a.vol > 0); if (!U.length) return r;
  for (const a of U) { const c = A.P.clips.find(c => c.id === a.src), sp = +a.speed || 1; if (c) for (const [x, z] of A.talkParts(c)) { const p = Math.max(a.start, a.start + (x - a.in) / sp), e = Math.min(a.end, a.start + (z - a.in) / sp); if (e - p > .05) r.push([p, e]); } }
  return r.sort((a, b) => a[0] - b[0]).reduce((L, q) => { const l = L.at(-1); if (l && q[0] - l[1] < .7) l[1] = Math.max(l[1], q[1]); else L.push([...q]); return L; }, []);
};
/* music level at second t: goes down 0.25 s before a voice and comes back slowly after it */
A.duckAt = (t, line) => {
  const k = C(+(A.P.settings.duck ?? 1), 0, 1); if (k >= 1 || !line) return 1; let g = 1;
  for (const [a, b] of line) { if (t < a - .25) break; if (t > b + .7) continue; const v = t < a ? (a - t) / .25 : t > b ? (t - b) / .7 : 0; g = Math.min(g, k + (1 - k) * v * v * (3 - 2 * v)); }
  return g;
};
})();
