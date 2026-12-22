/* Background noise cleaner for the preview (Aya Editor). Same maths as A.denoise in js/sound.js: 480-sample steps at 48 kHz. */
import './shim.js';
import { Rnnoise } from './rnnoise.js';
const N = 480, lib = Rnnoise.load();
registerProcessor('aya-clean', class extends AudioWorkletProcessor {
  constructor() {
    super(); this.k = 0; this.st = null; this.i = 0; this.ch = [0, 1].map(() => ({ in: new Float32Array(N), prev: new Float32Array(N), prev2: new Float32Array(N), out: new Float32Array(N) }));
    this.port.onmessage = e => { this.k = e.data; };
    lib.then(r => { this.st = [r.createDenoiseState(), r.createDenoiseState()]; this.port.postMessage('ready'); }, e => this.port.postMessage('fail ' + e));
  }
  process([inp], [out]) {
    const n = out[0].length;
    if (!this.k || !this.st) { for (let c = 0; c < out.length; c++) { const s = inp[c] || inp[0]; if (s) out[c].set(s); } return true; }
    for (let j = 0; j < n; j++) {
      for (let c = 0; c < 2; c++) { const b = this.ch[c], s = inp[c] || inp[0]; if (out[c]) out[c][j] = b.out[this.i]; b.in[this.i] = s ? s[j] : 0; }
      if (++this.i === N) {
        this.i = 0;
        for (let c = 0; c < 2; c++) { const b = this.ch[c], f = new Float32Array(N); for (let q = 0; q < N; q++) f[q] = b.in[q] * 32768; this.st[c].processFrame(f); for (let q = 0; q < N; q++) b.out[q] = b.prev2[q] * (1 - this.k) + f[q] / 32768 * this.k; b.prev2.set(b.prev); b.prev.set(b.in); }
      }
    }
    return true;
  }
});
