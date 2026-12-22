/* Aya Editor connector for the Claude desktop app. No libraries, no internet, no keys.
   Claude <-stdio-> this file <-http on this computer only-> the Aya Editor page in Chrome.
   Claude may start more than one copy: the first one owns the port, the others pass their calls to it. */
'use strict';
const http = require('http');
const PORT = +process.env.AYA_PORT || 47831, VERSION = '1.0.0';
const PAGES = /^(https:\/\/jnthnlpz20-sudo\.github\.io|http:\/\/(127\.0\.0\.1|localhost)(:\d+)?)$/;
const RO = { readOnlyHint: true, openWorldHint: false };
const TOOLS = [
  { name: 'aya_get_request', annotations: { title: 'Read the request and the edit', ...RO }, description: 'START HERE for anything about the video or carousel open in Aya Editor (messages like "Aya AI Editor: do my request", "make the hook bigger", "fix my captions"). Returns what Aya asks, the current edit in short form, and how to change it. Also pauses her buttons until you call aya_edit.', inputSchema: { type: 'object', properties: {} } },
  { name: 'aya_look', annotations: { title: 'Look at the video', ...RO }, description: 'See pictures. "at": up to 4 moments of the edit in seconds (as viewers see it). "clip": a clip id, to see that whole raw clip as small pictures and read what is said in it. "page": carousel page number. Only look when you need to: pictures use more of her plan.', inputSchema: { type: 'object', properties: { at: { type: 'array', items: { type: 'number' }, maxItems: 4 }, clip: { type: 'string' }, page: { type: 'integer', minimum: 1 } } } },
  { name: 'aya_options', annotations: { title: 'Find a style, sticker or effect', ...RO }, description: 'Find the ids of things the editor can add. Search in English, e.g. {"kind":"stickers","search":"arrow"}.', inputSchema: { type: 'object', required: ['kind'], properties: { kind: { type: 'string', enum: ['stickers', 'looks', 'fonts', 'movements', 'transitions', 'filters', 'effects', 'sounds', 'page styles', 'settings'] }, search: { type: 'string' } } } },
  { name: 'aya_edit', annotations: { title: 'Change the edit', readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false }, description: 'Do all the changes in ONE call and finish. She sees it at once in Aya Editor and can undo it. To ask her something instead, send no changes and put the question in "answer".', inputSchema: { type: 'object', required: ['answer'], properties: {
    changes: { type: 'array', description: 'Done in order. set: change fields of an item. add: new item in a list. remove: take an item out. split: cut a video part at a second of the edit. order: new order of the video parts (or pages), all ids. settings: whole-video settings. audio: voice, music.', items: { type: 'object', required: ['op'], properties: { op: { type: 'string', enum: ['set', 'add', 'remove', 'split', 'order', 'settings', 'audio'] }, id: { type: 'string' }, to: { type: 'string', enum: ['layers', 'sfx', 'captions', 'cuts', 'audios', 'pages'] }, at: { type: 'number' }, ids: { type: 'array', items: { type: 'string' } }, values: { type: 'object', additionalProperties: true } } } },
    answer: { type: 'string', description: 'One or two short, warm sentences for Aya in simple English. No jargon.' },
    did: { type: 'array', description: 'Each change in plain words, with its second in the edit.', items: { type: 'object', required: ['what'], properties: { at: { type: ['number', 'null'] }, what: { type: 'string' } } } },
    learn: { type: 'array', items: { type: 'string' }, description: 'Only when the request is to learn her style: 3 to 8 short sentences about her taste.' } } } }
];
const HOW = 'Use these tools for anything about a video or carousel in the Aya Editor app. Usual way: aya_get_request once, then aya_edit once with every change. No folder or file access is needed. Reply to Aya in short, simple English.';

/* ---------- the page ---------- */
const pages = new Map(), calls = new Map(); let n = 0, owner = false;
const best = () => { const now = Date.now(), L = [...pages.values()].filter(p => now - p.seen < 40000); return L.sort((a, b) => b.wait - a.wait || b.focus - a.focus)[0]; };
const give = p => { if (p.res && p.queue.length) { const c = p.queue.shift(), r = p.res; p.busy = c.n; p.res = null; clearTimeout(p.t); r.writeHead(200, { 'Content-Type': 'application/json' }); r.end(JSON.stringify(c)); } };
const NONE = 'Aya Editor is not connected. Ask Aya to open her video in Aya Editor (in Chrome) and press the Claude button at the top of AI chat, then try again.';
const ask = async (tool, args) => {
  let p = best(); for (let i = 0; !p && i < 12; i++) { await new Promise(r => setTimeout(r, 500)); p = best(); } if (!p) throw new Error(NONE);
  return new Promise((ok, no) => { const id = ++n, t1 = Date.now(), t = setTimeout(() => { calls.delete(id); p.queue = p.queue.filter(c => c.n !== id); no(new Error('Aya Editor did not answer. Ask Aya to click on its window, then try again.')); }, 90000); calls.set(id, { ok, no, t }); p.queue.push({ n: id, tool, args }); give(p);
    // the page went away (closed or reloaded) and did not come back: say so soon
    const w = setInterval(() => { if (!calls.has(id) || !p.queue.some(c => c.n === id)) return clearInterval(w); if (p.res || calls.has(p.busy)) return; if (Date.now() - t1 > 7000) { clearInterval(w); clearTimeout(t); calls.delete(id); p.queue = p.queue.filter(c => c.n !== id); pages.forEach((x, k) => { if (x === p) pages.delete(k); }); no(new Error(NONE)); } }, 500); });
};
const body = q => new Promise((ok, no) => { let b = [], s = 0; q.on('data', c => { s += c.length; if (s > 3e7) { no(new Error('too big')); q.destroy(); } else b.push(c); }); q.on('end', () => { try { ok(JSON.parse(Buffer.concat(b).toString() || '{}')); } catch (e) { no(e); } }); q.on('error', no); });
const web = http.createServer(async (q, r) => {
  const o = q.headers.origin, u = new URL(q.url, 'http://x'), end = (c, j) => { r.writeHead(c, { 'Content-Type': 'application/json' }); r.end(j ? JSON.stringify(j) : ''); };
  try {
    if (!/^(127\.0\.0\.1|localhost):\d+$/.test(q.headers.host || '')) return end(403);
    if (u.pathname === '/call' && !o && q.method === 'POST' && q.headers['x-aya-peer']) { const b = await body(q); try { return end(200, { result: await ask(b.tool, b.args) }); } catch (e) { return end(200, { error: e.message }); } }
    if (!o || !PAGES.test(o)) return end(403);
    r.setHeader('Access-Control-Allow-Origin', o); r.setHeader('Vary', 'Origin'); r.setHeader('Cache-Control', 'no-store');
    if (q.method === 'OPTIONS') { r.setHeader('Access-Control-Allow-Methods', 'GET, POST'); r.setHeader('Access-Control-Allow-Headers', 'content-type'); r.setHeader('Access-Control-Allow-Private-Network', 'true'); r.setHeader('Access-Control-Max-Age', '600'); return end(204); }
    if (u.pathname === '/hello') return end(200, { app: 'aya-connector', version: VERSION });
    if (u.pathname === '/next') {
      const id = String(u.searchParams.get('id')).slice(0, 40), p = pages.get(id) || { queue: [] }; pages.set(id, p); if (p.res) { clearTimeout(p.t); p.res.writeHead(204); p.res.end(); }
      p.seen = Date.now(); p.wait = +u.searchParams.get('wait') || 0; p.focus = +u.searchParams.get('focus') || 0; p.res = r;
      p.t = setTimeout(() => { if (p.res === r) { p.res = null; p.seen = Date.now(); r.writeHead(204); r.end(); } }, 25000);
      r.on('close', () => { if (p.res === r) { p.res = null; clearTimeout(p.t); p.seen = Date.now() - 36000; } }); return give(p);
    }
    if (u.pathname === '/bye' && q.method === 'POST') { const id = u.searchParams.get('id'); pages.delete(id); return end(200, {}); }
    if (u.pathname === '/done' && q.method === 'POST') { const b = await body(q), c = calls.get(b.n); if (c) { calls.delete(b.n); clearTimeout(c.t); b.error ? c.no(new Error(b.error)) : c.ok(b.result); } return end(200, {}); }
    end(404);
  } catch (e) { try { end(400); } catch (x) {} }
});
let trying = null;
const listen = () => trying || (trying = new Promise(ok => { const no = () => { web.removeListener('listening', yes); trying = null; ok(false); }, yes = () => { web.removeListener('error', no); owner = true; trying = null; ok(true); }; web.once('error', no); web.once('listening', yes); web.listen(PORT, '127.0.0.1'); }));
const peer = (tool, args) => new Promise((ok, no) => { const q = http.request({ host: '127.0.0.1', port: PORT, path: '/call', method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Aya-Peer': '1' } }, async r => { try { const b = await body(r); b.error ? no(new Error(b.error)) : ok(b.result); } catch (e) { no(e); } }); q.on('error', no); q.end(JSON.stringify({ tool, args })); });
const call = async (tool, args) => { if (owner) return ask(tool, args); try { return await peer(tool, args); } catch (e) { if (e.code !== 'ECONNREFUSED' && e.code !== 'ECONNRESET') throw e; if (await listen()) return ask(tool, args); return peer(tool, args); } };
listen(); setInterval(() => { if (!owner) listen(); }, 5000).unref();

/* ---------- Claude ---------- */
const say = m => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...m }) + '\n');
const on = async m => {
  if (m.id === undefined) return; const p = m.params || {};
  if (m.method === 'initialize') return say({ id: m.id, result: { protocolVersion: p.protocolVersion || '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'aya-editor', title: 'Aya Editor', version: VERSION }, instructions: HOW } });
  if (m.method === 'ping') return say({ id: m.id, result: {} });
  if (m.method === 'tools/list') return say({ id: m.id, result: { tools: TOOLS } });
  if (m.method === 'tools/call') {
    if (!TOOLS.some(t => t.name === p.name)) return say({ id: m.id, error: { code: -32602, message: 'Unknown tool' } });
    try { const x = await call(p.name, p.arguments || {}), content = [{ type: 'text', text: String(x.text || 'Done.') }]; for (const i of x.images || []) content.push({ type: 'image', data: i, mimeType: 'image/jpeg' }); return say({ id: m.id, result: { content, ...(x.bad ? { isError: true } : {}) } }); }
    catch (e) { return say({ id: m.id, result: { content: [{ type: 'text', text: e.message }], isError: true } }); }
  }
  say({ id: m.id, error: { code: -32601, message: 'Not supported' } });
};
let buf = ''; process.stdin.setEncoding('utf8');
process.stdin.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (l) { let m; try { m = JSON.parse(l); } catch (e) { continue; } on(m); } } });
process.stdin.on('end', () => process.exit(0));
