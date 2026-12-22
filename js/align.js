/* Aya Editor — align.js: puts every caption word on the moment it is really spoken.
   The caption engine only gives the start and end of a whole sentence, and that start can be seconds early after a silence.
   Here the words of a sentence are laid over the sound of the clip: long words take longer, word edges like quiet dips,
   and silences (or a cough before the sentence) are skipped. Whole sentence at once, so one bad guess cannot push the rest away. */
(() => {
const A = window.A, F = 0.02, R = 320;   // 20 ms steps at 16 kHz
/* loudness of the voice range only (about 200–3800 Hz), in dB per step */
A.voiceEnv = pcm => {
  const n = Math.floor(pcm.length / R), db = new Float32Array(n); let lp = 0, hp = 0, x1 = 0;
  for (let i = 0; i < n; i++) { let s = 0; for (let j = i * R, e = j + R; j < e; j++) { const x = pcm[j]; hp = .925 * (hp + x - x1); x1 = x; lp += .78 * (hp - lp); s += lp * lp; } db[i] = 10 * Math.log10(s / R + 1e-9); }
  return db;
};
const weight = w => { const t = w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''); const v = (t.match(/[aeiouyáéíóúàèìòùâêîôû]+/g) || []).length; return (/\d/.test(t) ? t.length * 2 : Math.max(1, v)) * .13 + t.length * .018 + .03; };
/* raw: [{a, z, t}] sentences → [{a, z, w, s}] words (s = sentence number) */
const K = A.alignK = { pre: .3, post: .3, first: .2, last: .11, skip: .3, len: 5, quiet: .25, dip: .55, hush: .16, low: .35, hold: .008 };
A.alignWords = (raw, pcm, dur) => {
  const db = pcm && pcm.length > R * 10 ? A.voiceEnv(pcm) : null, out = [];
  const seg = raw.map((c, i) => ({ a: c.a ?? 0, z: c.z ?? (raw[i + 1] ? raw[i + 1].a : dur), w: String(c.t || '').trim().split(/\s+/).filter(Boolean), wt: c.wt })).filter(s => s.w.length && s.z > s.a);
  let lastEnd = 0;
  seg.forEach((s, si) => {
    const nx = seg[si + 1], lo = Math.max(lastEnd, s.a - K.pre), hi = Math.min(dur || 1e9, nx ? Math.max(s.z, Math.min(s.z + K.post, nx.a + .1)) : s.z + K.post), W = s.w.map(weight), n = W.length;
    const f0 = Math.round(lo / F), T = Math.min(Math.round(hi / F), db ? db.length : 0) - f0;
    let res = Array.isArray(s.wt) && s.wt.length === n && s.wt[0][0] >= lastEnd - .3 ? s.wt.map(([a, z]) => [a, Math.min(z, a + 1.4)]) : null;   // exact word times from the timing model
    if (!res && db && T > n * 3) {
      // how loud is "speaking" here: compare with the seconds around the sentence
      const c0 = Math.max(0, f0 - 250), around = [...db.subarray(c0, f0 + T + 250)].sort((a, b) => a - b), q = p => around[Math.floor(p * (around.length - 1))], fl = q(.08), ld = q(.92), sp = Math.max(8, ld - fl);
      const v = new Float32Array(T), sum = new Float32Array(T + 1); for (let i = 0; i < T; i++) v[i] = Math.min(1, Math.max(0, (db[f0 + i] - fl) / sp * 1.7 - .35));
      // taps and clicks: under 0.1 s of sound with silence on both sides is not a word
      for (let i = 0; i < T;) { if (v[i] < .12) { i++; continue; } let e = i; while (e < T && v[e] >= .12) e++; if (e - i < 5 && i > 0) { let L = 0, H = 0; while (i - 1 - L >= 0 && v[i - 1 - L] < .12 && L < 9) L++; while (e + H < T && v[e + H] < .12 && H < 9) H++; if (L > 6 && H > 6) v.fill(0, i, e); } i = e; }
      for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < T; i++) sum[i + 1] = sum[i] + v[i];
      const voiced = sum[T] * F, need = W.reduce((a, b) => a + b, 0), rate = Math.min(1.7, Math.max(.55, voiced / need));
      // no silence inside: the engine's own start and end are good, so just share the time (below)
      let run = 0, hush = 0; for (let i = Math.max(0, Math.round((s.a - lo) / F)), e = Math.min(T, Math.round((s.z - lo) / F)); i < e; i++) { run = v[i] < K.low ? run + 1 : 0; hush = Math.max(hush, run); }
      if (hush * F >= K.hush) {
      const dip = i => i <= 0 || i >= T ? 0 : Math.min(v[i - 1], v[i]);
      // best[i][t]: the first i words are done and we are at step t (word just ended, or in the pause after it)
      const INF = 1e9, best = [new Float32Array(T + 1)], from = [], cont = [];
      for (let t = 1; t <= T; t++) best[0][t] = best[0][t - 1] + v[t - 1] * K.first;   // skipped sound before the first word
      for (let i = 1; i <= n; i++) {
        const e = Math.max(3, W[i - 1] * rate / F), mx = Math.min(T, Math.ceil(e * 3.2) + 6), P = best[i - 1], B = new Float32Array(T + 1).fill(INF), fr = new Int32Array(T + 1).fill(-1), ct = new Uint8Array(T + 1), skip = i === n ? K.last : K.skip;
        for (let t = i * 2; t <= T; t++) {
          let b = INF, k = -1;
          for (let d = 2; d <= mx && d <= t; d++) { const p = P[t - d]; if (p >= INF) continue; const l = Math.log(d / e), c = p + l * l * K.len + (d - (sum[t] - sum[t - d])) * K.quiet + dip(t - d) * K.dip; if (c < b) { b = c; k = t - d; } }
          b += dip(t) * K.dip * .5;
          const w = B[t - 1] + v[t - 1] * skip + (i < n ? K.hold : .002); if (w < b) { b = w; ct[t] = 1; }
          B[t] = b; fr[t] = k;
        }
        best.push(B); from[i] = fr; cont[i] = ct;
      }
      if (best[n][T] < INF) { res = []; let t = T; for (let i = n; i > 0; i--) { while (cont[i][t]) t--; const a = from[i][t]; res.unshift([lo + a * F, lo + t * F]); t = a; } }
      }
      // a first word that is mostly silence and then waits over a second: it sat on a noise, so clear that and try again
      if (!res || n < 2 || res[1][0] - res[0][1] < 1) break;
      const p = Math.round((res[0][0] - lo) / F), e = Math.round((res[0][1] - lo) / F); if ((sum[e] - sum[p]) * F > W[0] * .5) break;
      v.fill(0, 0, e);
      }
    }
    if (!res) { const L = s.w.map(x => x.length + 1), S = L.reduce((a, b) => a + b, 0); let t = Math.max(s.a, lastEnd); const D = Math.max(.05, s.z - t); res = L.map(l => { const a = t; t += D * l / S; return [a, t]; }); }
    res.forEach((r, i) => out.push({ a: +r[0].toFixed(3), z: +r[1].toFixed(3), w: s.w[i], s: si }));
    lastEnd = res[n - 1][1];
  });
  return out;
};
/* caption lines from groups of timed words. w = when each word starts (seconds after the caption starts), wd = length it was made for */
A.capLines = (groups, dur) => groups.map((g, i) => {
  const nx = groups[i + 1], a = Math.max(i ? groups[i - 1].at(-1).a + .05 : 0, g[0].a - .04), end = Math.max(g.at(-1).z, a + .25), next = nx ? Math.max(g.at(-1).a + .05, nx[0].a - .04) : dur || 1e9;
  const z = next - end < .45 ? next : end + .3, r = x => +x.toFixed(3);
  return { a: r(a), z: r(z), w: g.map((x, j) => j ? r(Math.max(0, x.a - a)) : 0), wd: r(r(z) - r(a)) };
});
/* word times for drawing; none when the caption was resized or its words were changed by hand (then the time is shared by word length) */
A.capStarts = (k, speed) => Array.isArray(k.w) && Math.abs(k.z - k.a - k.wd) < .02 && k.w.length === k.t.trim().split(/\s+/).length ? k.w.map(x => x / speed) : null;
/* captions made before v2.4.0: move them onto the voice. Text edits stay, and lines Aya moved herself are left alone. */
A.syncCaptions = clip => {
  const pcm = A.media[clip.id]?.pcm; if (!pcm || !Array.isArray(clip.raw)) return 0;
  const caps = A.P.captions.filter(k => k.clip === clip.id).sort((a, b) => a.a - b.a), near = (a, b) => Math.abs(a - b) < .03;
  const own = clip.raw.map((s, i) => { const z = s.z ?? (clip.raw[i + 1] ? clip.raw[i + 1].a : clip.dur), L = caps.filter(k => k.a >= s.a - .02 && k.z <= z + .02 && k.t.trim()); return L.length && near(L[0].a, s.a) && near(L.at(-1).z, z) ? L : null; });
  const words = A.alignWords(clip.raw.map((s, i) => own[i] ? { ...s, t: own[i].map(k => k.t).join(' ') } : s), pcm, clip.dur), of = clip.raw.map(() => []);
  // sentences without words are skipped by alignWords, so count only the ones it kept
  const kept = clip.raw.map((s, i) => i).filter(i => String((own[i] ? own[i].map(k => k.t).join(' ') : clip.raw[i].t) || '').trim() && (clip.raw[i].z ?? (clip.raw[i + 1] ? clip.raw[i + 1].a : clip.dur)) > (clip.raw[i].a ?? 0)); words.forEach(w => of[kept[w.s]].push(w));
  const L = [], G = []; own.forEach((o, i) => { let j = 0; (o || []).forEach(k => { const n = k.t.trim().split(/\s+/).length, g = of[i].slice(j, j + n); j += n; if (g.length === n) { L.push(k); G.push(g); } }); });
  const free = caps.filter(k => !L.includes(k)); A.capLines(G, clip.dur).forEach((c, i) => { if (!free.some(k => c.a < k.z && c.z > k.a)) Object.assign(L[i], c); });
  return L.length;
};
A.syncOld = () => {
  let n = 0, snapped = false;
  A.P.clips.forEach(c => { const m = A.media[c.id]; if (c.sync || !c.raw || !m?.pcm || m.synced) return; m.synced = 1;   // once per opening, so ⌘Z stays undone
    if (!snapped) { A.snap('caption timing', true); snapped = true; } c.sync = 1; n += A.syncCaptions(c); });
  if (n) { A.addLog('Matched ' + n + ' captions to the voice'); A.changed('captions'); A.emit('toast', 'Captions now follow your voice more closely.'); }
};
A.on('clips', () => A.syncOld());
})();
