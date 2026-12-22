// Auto-caption worker: runs Whisper large-v3 turbo in the browser (Transformers.js).
// Messages in:  {type:'run', id, audio:Float32Array(16 kHz mono), lang}
//               {type:'words', id, audio, parts:[{a, b, sents:[{w, lo, hi}]}]} (steps of 0.02 s) → {type:'done', id, chunks:[[[start,end],…] | null per part]}
// Messages out: {type:'progress', file, loaded, total} | {type:'status', text} | {type:'done', id, chunks} | {type:'error', id, message}
import { pipeline, env, AutoModelForCTC, Tensor } from './lib/transformers.min.js';
import { layWords } from './js/ctc.js?v=3.0.0';

env.allowLocalModels = false;
env.backends.onnx.wasm.wasmPaths = new URL('./lib/', self.location.href).href;
const MODEL = 'onnx-community/whisper-large-v3-turbo';
let asrP = null, ctcP = null;

async function getAsr() {
  if (asrP) return asrP;
  const gpu = !!(self.navigator && navigator.gpu && await navigator.gpu.requestAdapter().catch(() => null));
  const seen = {};
  asrP = pipeline('automatic-speech-recognition', MODEL, {
    device: gpu ? 'webgpu' : 'wasm',
    dtype: { encoder_model: 'q4', decoder_model_merged: 'q4' },
    progress_callback: p => {
      if (p.status === 'progress' && p.total > 1e6) { seen[p.file] = p; postMessage({ type: 'progress', file: p.file, loaded: p.loaded, total: p.total }); }
    }
  }).then(a => { postMessage({ type: 'status', text: gpu ? 'gpu' : 'cpu' }); return a; });
  asrP.catch(() => { asrP = null; });
  return asrP;
}

/* word timing model (about 90 MB): hears letters, so it knows when each word starts */
const getCtc = () => ctcP || (ctcP = (async () => {
  const gpu = !!(self.navigator && navigator.gpu && await navigator.gpu.requestAdapter().catch(() => null));
  return AutoModelForCTC.from_pretrained('Xenova/wav2vec2-base-960h', { device: gpu ? 'webgpu' : 'wasm', dtype: 'q4', progress_callback: p => { if (p.status === 'progress' && p.total > 1e6) postMessage({ type: 'progress', file: 'words/' + p.file, loaded: p.loaded, total: p.total }); } });
})().catch(e => { ctcP = null; throw e; }));
async function wordTimes(m) {
  const model = await getCtc(), out = [];
  for (const { a, b, sents } of m.parts) {
    const x = m.audio.slice(Math.max(0, a - 25) * 320, (b + 25) * 320), pre = a - Math.max(0, a - 25); if (x.length < 4000) { out.push(null); continue; }
    let mu = 0, sd = 0; for (const v of x) mu += v; mu /= x.length; for (const v of x) sd += (v - mu) ** 2; sd = Math.sqrt(sd / x.length + 1e-7); for (let i = 0; i < x.length; i++) x[i] = (x[i] - mu) / sd;
    const { logits } = await model({ input_values: new Tensor('float32', x, [1, x.length]) }), [, F, K] = logits.dims, d = logits.data, lp = [];
    for (let i = pre; i < Math.min(F, pre + b - a); i++) { const r = d.slice(i * K, (i + 1) * K); let mx = -1e9, s = 0; for (const v of r) if (v > mx) mx = v; for (const v of r) s += Math.exp(v - mx); const z = mx + Math.log(s); for (let j = 0; j < K; j++) r[j] -= z; lp.push(r); }
    logits.dispose?.(); out.push(layWords(lp, sents, 2));
  }
  return out;
}

self.onmessage = async e => {
  const m = e.data;
  if (m.type === 'words') { try { postMessage({ type: 'done', id: m.id, chunks: await wordTimes(m) }); } catch (err) { postMessage({ type: 'error', id: m.id, message: String(err && err.message || err) }); } return; }
  if (m.type !== 'run') return;
  try {
    const asr = await getAsr();
    const out = await asr(m.audio, {
      language: m.lang || 'tagalog', task: 'transcribe',
      return_timestamps: true, chunk_length_s: 30, stride_length_s: 5
    });
    postMessage({ type: 'done', id: m.id, chunks: (out.chunks || []).map(c => ({ a: c.timestamp[0], z: c.timestamp[1], t: c.text })) });
  } catch (err) {
    postMessage({ type: 'error', id: m.id, message: String(err && err.message || err) });
  }
};
