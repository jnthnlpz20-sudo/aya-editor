/* The sound thread of the browser has no URL or TextDecoder, but rnnoise.js expects them. */
globalThis.WorkerGlobalScope ??= function () {};
globalThis.URL ??= class { constructor(a) { this.href = String(a); } };
globalThis.TextDecoder ??= class { decode(b) { let s = ''; const u = new Uint8Array(b.buffer || b, b.byteOffset || 0, b.byteLength); for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return s; } };
