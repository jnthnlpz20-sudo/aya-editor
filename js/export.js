/* Fast export: reads every frame straight from the files, draws it with the same A.compose as the preview and encodes it.
   It does not play the video, so it is faster than real time and a hidden window cannot cut it short.
   Falls back to the old recorder (A.play record) when the browser can't do it. */
(() => {
const A = window.A, W = A.W, H = A.H, FPS = A.FPS, SR = 48000;
let MB = null; const lib = async () => MB || (MB = await import(new URL('lib/mediabunny/mediabunny.min.mjs', document.baseURI).href));

/* a canvas that looks like a <video> to the drawing code */
async function reader(file, orig, w, h, Q = 1) {
  const input = new MB.Input({ source: new MB.BlobSource(file), formats: MB.ALL_FORMATS }), v = await input.getPrimaryVideoTrack();
  if (!v || !(await v.canDecode())) throw new Error('cannot decode ' + file.name);
  const k = Math.min(1, Math.max(W * Q / w, H * Q / h)), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
  const g = c.getContext('2d'); c.videoWidth = c.width; c.videoHeight = c.height; c.readyState = 4; c.currentTime = 0; c._of = orig;
  const first = await v.getFirstTimestamp(), sink = new MB.VideoSampleSink(v); let it = null;
  const pic = () => { const q = document.createElement('canvas'); q.width = q.videoWidth = c.width; q.height = q.videoHeight = c.height; q.readyState = 4; q._of = orig; return q; };
  return { c, input,
    async still(t) { const q = pic(), s = await sink.getSample(Math.max(first, t)); q.currentTime = t; if (s) { s.draw(q.getContext('2d'), 0, 0, q.width, q.height); s.close(); } return q; },
    open(times) { if (it) it.return?.(); it = sink.samplesAtTimestamps(times.map(t => Math.max(first, t))); },
    async next(t) { const r = await it.next(), s = r.value; c.currentTime = t; if (s) { s.draw(g, 0, 0, c.width, c.height); s.close(); } },
    close() { try { it && it.return?.(); } catch (e) {} input.dispose?.(); } };
}

/* how close the edit ever zooms into this clip: keep that much detail */
const zoomMax = id => Math.min(3, Math.max(1.12, ...A.P.cuts.filter(c => c.clip === id).map(c => (c.zoom ? 1.1 : 1) / (1 - Math.max((c.cropL || 0) + (c.cropR || 0), (c.cropT || 0) + (c.cropB || 0))) * Math.max(c.z || 1, ...(c.keys || []).map(k => k.z || 1)))));
/* change speed without changing the pitch (WSOLA) */
A.stretch = (chs, sp) => {
  if (Math.abs(sp - 1) < .001) return chs;
  const n = chs[0].length, hop = 720, win = hop * 2, seek = 480, m = Math.floor(n / sp), out = chs.map(() => new Float32Array(m + win)), w = Float32Array.from({ length: win }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / win)), a = chs[0];
  let prev = 0;
  for (let o = 0, k = 0; o < m; o += hop, k++) {
    let p = Math.round(o * sp);
    if (k) { const want = prev + hop; let best = -Infinity, bp = p; for (let d = -seek; d <= seek; d += 4) { const q = p + d; if (q < 0 || q + hop >= n || want + hop >= n) continue; let c = 0, e = 1e-6; for (let i = 0; i < hop; i += 4) { c += a[q + i] * a[want + i]; e += a[q + i] * a[q + i]; } c /= Math.sqrt(e); if (c > best) { best = c; bp = q; } } p = bp; }
    prev = p;
    chs.forEach((c, x) => { const y = out[x]; for (let i = 0; i < win && p + i < n; i++) y[o + i] += c[p + i] * (k === 0 && i < hop ? 1 : w[i]); });
  }
  return out.map(y => y.subarray(0, m));
};

/* read [a,z) seconds of a file's sound */
async function pcm(track, a, z) {
  const sr = await track.getSampleRate(), ch = Math.min(2, await (track.getNumberOfChannels ? track.getNumberOfChannels() : track.numberOfChannels)), n = Math.max(1, Math.round((z - a) * sr)), out = Array.from({ length: ch }, () => new Float32Array(n));
  for await (const { buffer, timestamp } of new MB.AudioBufferSink(track).buffers(a, z)) {
    const at = Math.round((timestamp - a) * sr);
    for (let c = 0; c < ch; c++) { const d = buffer.getChannelData(c), s = Math.max(0, -at), e = Math.min(d.length, n - at); if (e > s) out[c].set(d.subarray(s, e), at + s); }
  }
  return { sr, out };
}
A.mixdown = async (tl, total) => {
  await lib();
  const oc = new OfflineAudioContext(2, Math.ceil(total * SR), SR), bus = v => { const g = oc.createGain(); g.gain.value = v; g.connect(oc.destination); return g; };
  const vc = new OfflineAudioContext(2, Math.ceil(total * SR), SR), clean = +A.P.settings.clean > 0, voice = clean ? vc.createGain() : bus(A.voiceVol()), mus = bus(A.musicVol()), fx = bus(1), tracks = new Map(), inputs = [];
  const open = async f => { if (tracks.has(f)) return tracks.get(f); const i = new MB.Input({ source: new MB.BlobSource(f), formats: MB.ALL_FORMATS }); inputs.push(i); let t = null; try { t = await i.getPrimaryAudioTrack(); if (t && !(await t.canDecode())) throw new Error('cannot decode the sound of ' + f.name); } catch (e) { if (!/unsupported|format/i.test(String(e))) throw e; } tracks.set(f, t); return t; };
  const put = (chs, sr, at, dest, gains) => { const len = chs[0].length; if (!len) return; const X = dest.context, b = X.createBuffer(chs.length, len, sr); chs.forEach((c, i) => b.copyToChannel(c, i)); const s = X.createBufferSource(), g = X.createGain(); s.buffer = b; gains(g.gain); s.connect(g); g.connect(dest); s.start(at); };
  for (const s of tl) {
    const m = A.media[s.cut.clip], v = A.cutGain(s.cut); if (!m || !m.file || s.cut.freeze > 0 || !v) continue; const t = await open(m.file); if (!t) continue;
    const p = await pcm(t, s.cut.in, s.srcEnd), r = Math.min(.004, (s.end - s.start) / 4);
    put(A.stretch(p.out, A.cutSpeed(s.cut)), p.sr, s.start, voice, g => { if (s.cut.sIn > 0 || s.cut.sOut > 0) { for (let q = s.start; q < s.end; q += .02) g.setValueAtTime(v * A.cutFade(s.cut, q, s.start, s.end), q); g.setValueAtTime(v * A.cutFade(s.cut, s.end - r, s.start, s.end), s.end - r); g.linearRampToValueAtTime(0, s.end); return; } g.setValueAtTime(0, s.start); g.linearRampToValueAtTime(v, s.start + r); g.setValueAtTime(v, Math.max(s.start + r, s.end - r)); g.linearRampToValueAtTime(0, s.end); });
  }
  /* an unlinked sound is still her voice: same volume and noise cleaning, at the speed of its part */
  for (const it of A.P.audios) {
    if (!it.src || it.hide || !+it.vol || it.start >= total) continue; const f = A.fileOf(it), t = f && await open(f); if (!t) continue; const sp = +it.speed || 1, cd = A.P.clips.find(c => c.id === it.src)?.dur || 1e9, end = Math.min(it.end, total, it.start + (cd - it.in) / sp); if (end - it.start < .02) continue;
    const p = await pcm(t, it.in, it.in + (end - it.start) * sp), r = Math.min(.004, (end - it.start) / 4); put(A.stretch(p.out, sp), p.sr, it.start, voice, g => { g.setValueAtTime(0, it.start); g.linearRampToValueAtTime(A.gainAt(it, it.start + r), it.start + r); for (let q = it.start + r + .02; q < end - r; q += .02) g.setValueAtTime(A.gainAt(it, q), q); g.setValueAtTime(A.gainAt(it, end - r), end - r); g.linearRampToValueAtTime(0, end); });
  }
  if (clean) {   // clean the voice on its own, before music and effects are added
    voice.gain.value = A.voiceVol(); voice.connect(vc.destination); const b = await A.denoise(await vc.startRendering(), +A.P.settings.clean), s = oc.createBufferSource(); s.buffer = b; s.connect(oc.destination); s.start(0);
  }
  if (+A.P.settings.duck < 1 || +A.P.audio.fadeIn > 0 || +A.P.audio.fadeOut > 0) { const L = +A.P.settings.duck < 1 ? A.talkLine(tl) : null, n = Math.max(2, Math.ceil(total * 50)); mus.gain.setValueCurveAtTime(Float32Array.from({ length: n }, (_, i) => A.musicVol() * A.duckAt(i * total / (n - 1), L) * A.musFade(i * total / (n - 1), total)), 0, total); }
  for (const it of [...A.P.layers.filter(l => l.type === 'media' && l.kind !== 'image' && +l.vol > 0 && !l.hide), ...A.P.audios.filter(a => !a.hide && !a.src)]) {
    const f = A.fileOf(it), x = A.xel[it.id]; if (!f || it.start >= total) continue; const t = await open(f); if (!t) continue;
    const a = +it.in || 0, end = Math.min(it.end, total, it.start + ((x && x.dur) || 1e9) - a); if (end <= it.start) continue; const p = await pcm(t, a, a + end - it.start);
    put(p.out, p.sr, it.start, fx, g => { for (let q = it.start; q < end; q += .02) g.setValueAtTime(A.gainAt(it, q), q); });
  }
  if (A.music && A.music.file && A.musicVol() > 0) { const t = await open(A.music.file); if (t) { const d = await A.music.el.duration || await t.computeDuration(), p = await pcm(t, 0, Math.min(d, total)); const b = oc.createBuffer(p.out.length, p.out[0].length, p.sr); p.out.forEach((c, i) => b.copyToChannel(c, i)); const s = oc.createBufferSource(); s.buffer = b; s.loop = true; s.connect(mus); s.start(0); } }
  await A.makeSfx(SR);
  if (!A.row('sfx').mute) for (const q of A.sfxFresh() || A.sfxAll()) if (q.at < total && A.sfxBuf[q.name]) { const s = oc.createBufferSource(), g = oc.createGain(); s.buffer = A.sfxBuf[q.name]; g.gain.value = q.vol; s.connect(g); g.connect(fx); s.start(q.at); }
  const r = await oc.startRendering(); inputs.forEach(i => i.dispose?.());
  // too loud would crackle: turn the whole mix down just enough
  let pk = 0; for (let c = 0; c < 2; c++) for (const v of r.getChannelData(c)) if (v > pk) pk = v; else if (-v > pk) pk = -v;
  if (pk > .97) for (let c = 0; c < 2; c++) { const d = r.getChannelData(c), k = .97 / pk; for (let i = 0; i < d.length; i++) d[i] *= k; }
  return r;
};

A.expSize = () => { const s = A.P.settings; return { K: s.expRes === '4k' ? 2 : 1, FPS: +s.expFps === 60 ? 60 : 30 }; };
A.fastExport = async ({ onProg } = {}) => {
  const st = A.state; if (st.busy) return null; const { K, FPS } = A.expSize(), VW = W * K, VH = H * K, rate = (K === 2 ? 45e6 : 12e6) * (FPS === 60 ? 1.5 : 1);
  if (!window.VideoEncoder) throw new Error('no encoder');
  st.busy = true; st.stop = false; A.emit('busy', true);
  const keep = [], reads = []; let out = null;
  try {
    await lib();
    const tl = A.timeline(), total = A.total(), N = Math.max(1, Math.round(total * FPS)), t0s = st.t;
    if (!(await MB.canEncodeVideo('avc', { width: VW, height: VH, bitrate: rate })) || !(await MB.canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: SR, bitrate: 192e3 }))) throw new Error(K === 2 ? 'NO4K' : 'cannot encode MP4');
    const seg = A.needSeg(); if (seg) await A.seg.init();
    const clips = {};
    for (const s of tl) { const id = s.cut.clip, m = A.media[id]; if (clips[id]) continue; if (!m || !m.file) throw new Error('missing clip'); const r = clips[id] = await reader(m.file, m.el, m.el.videoWidth, m.el.videoHeight, K * zoomMax(id)); reads.push(r); }
    const lays = [];
    for (const l of A.P.layers) { const x = A.xel[l.id]; if (l.type !== 'media' || l.kind === 'image' || !x || !x.ready || !A.fileOf(l) || l.start >= total) continue; const r = await reader(A.fileOf(l), x.el, x.w, x.h, K * 1.12); reads.push(r); lays.push({ l, x, r }); }
    const audio = await A.mixdown(tl, total); if (st.stop) return null;
    const cv = document.createElement('canvas'); cv.width = VW; cv.height = VH; const g = A.hiDpi(cv.getContext('2d', { alpha: false }), K);
    out = new MB.Output({ format: new MB.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new MB.BufferTarget() });
    const vs = new MB.CanvasSource(cv, { codec: 'avc', bitrate: rate, keyFrameInterval: 2 }), as = new MB.AudioBufferSource({ codec: 'aac', bitrate: 192e3 });
    out.addVideoTrack(vs, { frameRate: FPS }); out.addAudioTrack(as); await out.start();
    // the drawing code reads A.media[..].el and A.xel[..].el: point them at our frames while we export
    for (const id in clips) { const m = A.media[id]; keep.push([m, m.el]); m.el = clips[id].c; }
    for (const q of lays) { keep.push([q.x, q.x.el]); q.x.el = q.r.c; const ts = []; for (let i = 0; i < N; i++) { const t = i / FPS; if (t >= q.l.start && t < q.l.end) ts.push(Math.min((+q.l.in || 0) + t - q.l.start, Math.max(0, q.x.dur - .05))); } q.ts = ts; q.k = 0; q.r.open(ts); }
    const frames = tl.map(() => []); { let k = 0; for (let i = 0; i < N; i++) { const t = i / FPS; while (k < tl.length - 1 && t >= tl[k].end - 1e-4) k++; frames[k].push(i); } }
    const audioP = as.add(audio).then(() => as.close?.());
    let last = 0, pics = {};
    for (let k = 0; k < tl.length; k++) {
      const s = tl[k], r = clips[s.cut.clip], src = i => Math.min(s.srcEnd - .001, s.cut.in + Math.max(0, i / FPS - s.start) * A.cutSpeed(s.cut)); if (!frames[k].length) continue;
      r.open(frames[k].map(i => src(i) + .002));
      for (const i of frames[k]) {
        if (st.stop) { await out.cancel(); return null; }
        const t = i / FPS; await r.next(src(i));
        for (const q of lays) if (t >= q.l.start && t < q.l.end) await q.r.next(q.ts[q.k++]);
        if (seg) await A.seg.update(r.c);
        const x = A.transAt(t, tl); let other = null;
        if (x) { const n = A.otherOf(x), key = x.i + (x.before ? 'b' : 'a'); if (!pics[key]) pics = { [key]: await clips[n.cut.clip].still(n.src + .002) }; other = { el: pics[key], before: x.before }; }
        A.compose(g, t, { cut: s.cut, src: src(i), other }); await vs.add(t, 1 / FPS);
        const now = performance.now(); if (now - last > 150) { last = now; A.ctx.drawImage(cv, 0, 0, W, H); st.t = t; A.emit('time', t); onProg && onProg(i / N); }
      }
    }
    await audioP; await out.finalize(); st.t = t0s;
    return { blob: new Blob([out.target.buffer], { type: 'video/mp4' }), ext: 'mp4' };
  } catch (e) { try { out && out.state !== 'finalized' && await out.cancel(); } catch (x) {} throw e; }
  finally { keep.forEach(([o, el]) => o.el = el); reads.forEach(r => r.close()); st.busy = false; A.emit('busy', false); A.redraw(); }
};
/* what the Export button uses */
A.exportVideo = async o => {
  try { return await A.fastExport(o); } catch (e) { if (e.message === 'NO4K') { A.emit('toast', 'This Mac can\'t make a 4K file here, so this one is 1080p.'); const s = A.P.settings; s.expRes = '1080'; A.syncSettingsUI(); return A.exportVideo(o); } console.warn('fast export off, recording instead:', e); A.emit('toast', 'Using the slower export for this video. Keep this window open and visible.'); return A.play({ record: true, ...o }); }
};
})();
