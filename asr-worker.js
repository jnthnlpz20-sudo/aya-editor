// Auto-caption worker: runs Whisper large-v3 turbo in the browser (Transformers.js).
// Messages in:  {type:'run', id, audio:Float32Array(16 kHz mono), lang}
// Messages out: {type:'progress', file, loaded, total} | {type:'status', text} | {type:'done', id, chunks} | {type:'error', id, message}
import { pipeline, env } from './lib/transformers.min.js';

env.allowLocalModels = false;
env.backends.onnx.wasm.wasmPaths = new URL('./lib/', self.location.href).href;
const MODEL = 'onnx-community/whisper-large-v3-turbo';
let asrP = null;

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

self.onmessage = async e => {
  const m = e.data;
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
