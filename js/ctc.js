/* Aya Editor — ctc.js (used by asr-worker.js): finds when each caption word is spoken.
   A small speech model (wav2vec2, Apache-2.0) says which letter is heard every 0.02 s; here the known words are laid over those letters. */
const V = { "'": 27, A: 7, B: 24, C: 19, D: 14, E: 5, F: 20, G: 21, H: 11, I: 10, J: 29, K: 26, L: 15, M: 17, N: 9, O: 8, P: 23, Q: 30, R: 13, S: 12, T: 6, U: 16, V: 25, W: 18, X: 28, Y: 22, Z: 31 };
const ONE = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), TEN = '  twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const say = n => n.length > 2 ? [...n].map(d => ONE[+d]).join('') : +n < 20 ? ONE[+n] : TEN[+n / 10 | 0] + (+n % 10 ? ONE[+n % 10] : '');
export const letters = w => String(w).replace(/\d+/g, say).replace(/&/g, 'and').replace(/%/g, 'percent').toUpperCase().normalize('NFD').replace(/[^A-Z']/g, '').replace(/^'+|'+$/g, '');
/* lp: per 0.02 s step, 32 log-probabilities. sents: [{w:[words], lo, hi}] in steps. → [[start,end],…] per word in steps, or null when it does not fit */
export const layWords = (lp, sents, free = 1.5) => {
  const tok = [], words = []; sents.forEach(s => s.w.forEach(w => { const i = words.push(w) - 1, L = letters(w) || 'E'; [...L].forEach((c, j) => tok.push({ v: V[c], i, first: !j, lo: s.lo, hi: s.hi })); }));
  const T = lp.length, S = tok.length, N = 2 * S + 1, INF = -1e9; if (!S || T < S) return null;
  let P = new Float32Array(N).fill(INF); P[0] = 0; const back = [];
  for (let t = 0; t < T; t++) {
    const L = lp[t]; let mx = -99; for (let i = 5; i < 32; i++) if (L[i] > mx) mx = L[i]; const gap = Math.max(L[0], L[4], mx - free);
    const C = new Float32Array(N).fill(INF), b = new Uint8Array(N);
    for (let s = 0; s < N; s++) {
      let v = P[s], k = 0; if (s && P[s - 1] > v) { v = P[s - 1]; k = 1; }
      if (s % 2) { const q = tok[(s - 1) / 2]; if (s > 1 && q.v !== tok[(s - 3) / 2].v && P[s - 2] > v) { v = P[s - 2]; k = 2; } if (t < q.lo || t > q.hi) continue; v += L[q.v]; }
      else v += s === 0 || s === N - 1 || tok[s / 2].first ? gap : L[0];     // between words any sound may pass, inside a word only a pause
      if (v > INF / 2) { C[s] = v; b[s] = k; }
    }
    P = C; back.push(b);
  }
  let s = P[N - 1] > P[N - 2] ? N - 1 : N - 2; if (P[s] < INF / 2) return null;
  // third value: how well the word fits the sound (0 = every letter was heard, below about -4 = probably not said)
  const out = words.map(() => [0, 0, 0]), hits = words.map(() => 0); for (let t = T - 1; t >= 0; t--) { if (s % 2) { const o = out[tok[(s - 1) / 2].i]; const L = lp[t]; let mx = -99; for (let i = 5; i < 32; i++) if (L[i] > mx) mx = L[i]; o[0] = t; if (!o[1]) o[1] = t + 1; o[2] += Math.max(-12, L[tok[(s - 1) / 2].v] - Math.max(mx, L[0])); hits[tok[(s - 1) / 2].i]++; } s -= back[t][s]; }
  out.forEach((o, i) => o[2] /= hits[i] || 1); return out;
};
