/* Aya Editor — the page side of the Claude connector (connector/src). Claude asks through 127.0.0.1:47831; this file answers.
   aya_get_request reads, aya_edit writes the new project.json as "claude", so the lock, See before, Undo and Wrap up work as always. */
(() => {
const A = window.A, $ = A.$, esc = A.esc, F = A.folder, URL0 = 'http://127.0.0.1:' + (A.store.get('claudePort', 0) || 47831), ME = A.uid() + A.uid();
let state = 'off', loop = 0, ctl = null, focus = Date.now(), fails = 0;
const car = () => A.P.kind === 'carousel', r2 = n => +(+n).toFixed(2), thing = () => car() ? 'carousel' : 'video';
A.claudeOn = () => state === 'on';

/* ---------- what Claude reads ---------- */
const DEF = { x: .5, y: .5, rot: 0, font: '', move: '', accent: '', behind: false, autoColor: false, anim: 'pop', color: '', text: '', soft: 0, top: false, adj: {}, amount: 1, speed: 1, vol: 1, z: 1, flip: false, keys: [], ease: '', trans: '', transDur: .5, freeze: 0, cropL: 0, cropR: 0, cropT: 0, cropB: 0, fadeIn: 0, fadeOut: 0, sIn: 0, sOut: 0, zoom: false, track: null, w: null, wd: null };
const short = (o, drop = []) => JSON.stringify(Object.fromEntries(Object.entries(o).filter(([k, v]) => !drop.includes(k) && k !== 'track' && v !== undefined && v !== '' && !(k in DEF && JSON.stringify(v) === JSON.stringify(DEF[k]))).map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(3) : v])));
const cutXY = c => ({ ...c, x: c.x || undefined, y: c.y || undefined });
const capsOut = P => { const L = []; for (const s of A.timeline()) for (const k of P.captions) if (k.clip === s.cut.clip && k.z > s.cut.in && k.a < s.cut.out && k.t.trim()) { const sp = A.cutSpeed(s.cut); L.push(`${k.id} ${r2(Math.max(s.start, s.start + (k.a - s.cut.in) / sp))} ${k.t.replace(/\s+/g, ' ')}`); } return L; };
const SETS = ['capStyle', 'capFont', 'capMove', 'capAccent', 'capSize', 'capY', 'capWords', 'autoCap', 'speed', 'maxLen', 'color', 'colorAmt', 'fit', 'brand', 'clean', 'duck', 'zoomSmooth'];
const RULES = `Rules: do only what she asks, with the smallest change. Keep what she changed herself. Never rewrite her words; fix only typos. On-screen words stay in the language she speaks. Leave hidden or locked things alone. Use only her clips and files.`;
const HOWV = `How to change it (aya_edit). Times are seconds of the edit unless it says clip seconds. Screen: x, y 0 to 1 = center of the item; keep text between y 0.10 and 0.72 and away from her face. Text, sounds and notes follow by themselves when parts are cut, moved or sped up, so do not shift them.
- set {id, values}: any item below. Caption words: values {"t":"new words"}. Part: in, out (clip seconds), speed, vol 0-3, z (zoom, 1 = normal), x, y (-1 to 1), rot, flip, zoom true/false, trans + transDur (transition into this part), sIn / sOut = seconds her sound fades in / out. Only when she asks to move sound and picture apart: values {"sound":"unlink"} makes its sound an item of Sounds (get the request again for its id), {"sound":"link"} puts it back.
- split {id, at}, remove {id}, order {ids}.
- add to layers: text {"type":"text","text","start","end","x","y","size" 70-110,"style","anim" pop|slide|fade|blur|words|type|none,"font","move","behind","sfx"} ("sfx":"auto" = a sound that fits the movement and gets softer under talking; or a name from sfx, or "none"; it follows the text, so do not add a separate one); card {"type":"card","title","sub","theme" dark|light|brand|yellow|mint,…}; sticker {"type":"sticker","sticker","start","end","x","y","size" 250-450,"text","color"}; filter {"type":"filter","look","amount","start","end"}; effect {"type":"effect","fx","amount","start","end"}; photo or b-roll {"type":"media","kind":"image"|"video","file","start","end","full":true}.
- add to sfx {"name","at","vol"}: whoosh, pop, ding, click, boom, rise, swipe, sparkle. add to audios {"file","start","end","vol","fadeIn","fadeOut"}; "src": clip id instead of file = the sound of a clip. media layers can use src too (b-roll from a clip, with in = clip second). add to cuts {"clip","in","out"} plus "at" = place in the order.
- settings {values}: capStyle, capFont, capMove, capSize 58-90, capY 0.4-0.75, capWords 1|2|3|5|8, speed, maxLen, color, colorAmt, clean 0|0.6|1, duck 0.35|1. audio {values}: voice, music 0-1, fadeIn, fadeOut (seconds, the music).
Ids of styles, stickers, transitions and so on: aya_options.`;
const HOWC = `How to change it (aya_edit): set {id, values}, add to pages, remove {id}, order {ids}. Page fields: head, text, photo, photo2 (small second photo, scrap only), bg (hex), style, font, size (0 = automatic), y (null = automatic), dark 0-1, look, amt, px, py -1 to 1, pz 1-4. Leave size and y automatic when you can. One idea per page. Style check lists the headlines of the middle pages by itself. Style time: start head with the time, "6:30 am Coffee first". Style review: text lines that start with + (love) or - (not so), 4/5 for stars, Yes or No alone on the last page. Never invent a time or a rating. At most 35 pages. Ids of page styles, fonts and filters: aya_options.`;
const mdPart = async () => { const r = F.dir && await F.readText('AI_REQUEST.md'); if (!r) return ''; return r.text.split(/\n(?=## )/).slice(1).filter(s => !/^## (When you are done|Pictures of all|What Aya asks)/.test(s)).join('\n').replace(/^\s*picture: .*$/gm, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, 9000); };
const working = async what => { if (!F.dir) return; try { const d = await F.sub('ai'), w = what ? { at: new Date().toISOString(), what } : { done: true }; await F.writeFile('working.json', JSON.stringify(w), d); F.working = what ? w : null; A.judgeLock(); } catch (e) {} };
const busy = async () => { if (A.exporting) throw new Error('Aya is exporting right now. Try again when the export is done.'); if (A.peeking) await A.peek(null); if (A.state.busy) { A.stop(); await new Promise(r => setTimeout(r, 250)); } };
const need = () => { if (!F.dir || !(A.P.clips.length || A.P.pages.length)) throw new Error('No video or carousel is open in Aya Editor. Ask Aya to open one first.'); if (F.away) throw new Error('This video is open in another window. Ask Aya to press "Use it here".'); };
let seen = '';   // the edit Claude read last; changes are made on that one only
const getRequest = async () => {
  need(); await busy(); await F.flush(); const P = A.P, r = P.request && P.request.wait ? P.request : null, L = []; await working('Reading your request'); seen = P.id;
  L.push(`${car() ? 'Carousel' : 'Video'} "${P.name}"${car() ? `, ${P.pages.length} pages` : `, ${r2(A.total())} seconds`}.`);
  const md = r ? await mdPart() : '', x = r && /## What Aya asks[\s\S]*?(?=\n## |$)/.exec((await F.readText('AI_REQUEST.md'))?.text || '');
  L.push(r ? (r.text ? `Aya asks: "${r.text}"` : 'Aya asks: do the notes below.') + (x && /She means this moment: (\S+)/.test(x[0]) ? ` She means the moment ${/She means this moment: (.+)/.exec(x[0])[1]}${/on screen: (.+)/.test(x[0]) ? ` (on screen: ${/on screen: (.+)/.exec(x[0])[1]})` : ''}.` : '') : A.P.request?.cancelled && F.stopAt && Date.now() - F.stopAt < 6e5 ? 'She canceled her last Send. If her message in Claude only says to do that request, stop and tell her it is canceled. If she wrote something new, do that.' : 'She did not press Send in the app: do what she wrote to you in Claude.');
  if (r?.kind === 'learn') L.push('Do NOT change the edit. Look at what she changed herself and answer with "learn" in aya_edit.');
  if (!r) { const le = A.learnText && A.learnText(); if (le) L.push(le); } if (md) L.push(md); L.push(RULES);
  if (car()) { L.push('Pages, in order:\n' + P.pages.map((p, i) => `${i + 1}. ` + short(p, ['ok', 'stickers']) + (p.stickers?.length ? ' stickers: ' + p.stickers.map(s => s.sticker).join(', ') : '')).join('\n')); const ph = A.binFiles().filter(f => /\.(jpe?g|png|webp|gif)$/i.test(f)); if (ph.length) L.push('Photos: ' + ph.join(', ')); L.push(HOWC); }
  else {
    const tl = new Map(A.timeline().map(s => [s.cut.id, s])), used = new Set(P.cuts.map(c => c.clip));
    L.push('Clips: ' + P.clips.map(c => `${c.id} = ${c.file} (${r2(c.dur || 0)}s${used.has(c.id) ? '' : ', not used yet'})`).join('; ') + (A.binFiles().length ? '\nPhotos, sounds and b-roll: ' + A.binFiles().join(', ') : ''));
    L.push('Parts, in order (at = second in the edit):\n' + P.cuts.map(c => { const s = tl.get(c.id); return (s ? `at ${r2(s.start)}-${r2(s.end)} ` : 'after the end ') + short(cutXY(c)); }).join('\n'));
    const cp = capsOut(P); if (cp.length) L.push('Captions (id, second, words):\n' + cp.slice(0, 220).join('\n') + (cp.length > 220 ? `\n(and ${cp.length - 220} more)` : ''));
    for (const [n, k] of [['Text, stickers, filters, effects', 'layers'], ['Sound effects', 'sfx'], ['Sounds', 'audios']]) if (P[k].length) L.push(n + ':\n' + P[k].map(o => short(o)).join('\n'));
    L.push('Settings: ' + short(Object.fromEntries(SETS.map(k => [k, P.settings[k]]))) + ' Audio: ' + JSON.stringify(P.audio)); L.push(HOWV);
  }
  return { text: L.join('\n\n') };
};

/* ---------- pictures ---------- */
const b64 = async c => { const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .72)), u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
const look = async o => {
  need(); await busy();
  if (car()) { const i = Math.max(1, Math.min(A.P.pages.length, o.page || 1)) - 1, c = document.createElement('canvas'); c.width = 540; c.height = 960; const g = c.getContext('2d'); g.scale(.5, .5); await A.drawPage(g, A.P.pages[i]); return { text: `Page ${i + 1}`, images: [await b64(c)] }; }
  if (o.clip) { const c = A.P.clips.find(c => c.id === o.clip); if (!c) throw new Error('No clip with that id.'); const f = await A.clipSheet(c), said = (c.raw || []).map(x => `${r2(x.a)} ${x.t}`).join('\n').slice(0, 6000); return { text: `${c.file}: the number on each picture is the clip second.${said ? '\nWhat is said (clip second, words):\n' + said : ''}`, images: f ? [f] : [] }; }
  const T = (o.at?.length ? o.at : [A.state.t]).slice(0, 4).map(t => A.clamp(+t || 0, 0, Math.max(0, A.total() - .05))), c = document.createElement('canvas'), t0 = A.state.t; c.width = 360 * T.length; c.height = 640; const g = c.getContext('2d');
  for (let i = 0; i < T.length; i++) { await A.seek(T[i]); g.drawImage(A.cv, i * 360, 0, 360, 640); } await A.seek(t0);
  return { text: 'Seconds, left to right: ' + T.map(r2).join(', '), images: [await b64(c)] };
};

/* ---------- ids ---------- */
const nm = o => Object.entries(o).map(([k, v]) => [k, v.n || k, `${k} ${v.n || ''} ${v.k || ''} ${v.g || ''}`]);
const KINDS = { stickers: () => nm(A.STICKERS), looks: () => nm(A.STY), fonts: () => nm(A.FONTS), movements: () => nm(A.MOVES), transitions: () => nm(A.TRANS), filters: () => nm(A.LOOKS), effects: () => nm(A.EFFECTS), 'page styles': () => nm(A.PSTYLES), sounds: () => ['whoosh', 'pop', 'ding', 'click', 'boom', 'rise', 'swipe', 'sparkle'].map(x => [x, x, x]) };
const options = o => {
  if (o.kind === 'settings') return { text: JSON.stringify(A.P.settings) }; const all = KINDS[o.kind]?.(); if (!all) throw new Error('Unknown kind.'); const q = String(o.search || '').toLowerCase().split(/\s+/).filter(Boolean); let L = q.length ? all.filter(x => q.some(w => x[2].toLowerCase().includes(w))) : all, note = '';
  if (!L.length) { L = all; note = 'Nothing found for that word. All of them:\n'; } return { text: note + L.map(x => `${x[0]} (${x[1]})`).join(', ') };
};

/* ---------- changes ---------- */
const LISTS = ['layers', 'cuts', 'captions', 'sfx', 'audios', 'notes', 'pages'];
const KNOWN = { style: 'STY', look: 'LOOKS', fx: 'EFFECTS', sticker: 'STICKERS', trans: 'TRANS', font: 'FONTS', move: 'MOVES', capStyle: 'STY', capFont: 'FONTS', capMove: 'MOVES', color: 'LOOKS' };
/* works on a copy: nothing is touched when one of the changes is wrong */
A.applyAI = (P0, list) => {
  const real = A.P, bad = []; A.P = A.normalize(JSON.parse(JSON.stringify(P0))); const P = A.P;
  const find = id => { for (const k of LISTS) { const o = P[k].find(o => o.id === id); if (o) return [k, o]; } return []; }, moved = f => { const an = A.anchors(); f(); A.follow(an); };
  const okVals = (v, k, type) => { for (const [f, m] of Object.entries(KNOWN)) if (typeof v[f] === 'string' && v[f] && A[m] && !(f === 'color' && k !== 'settings') && !(k === 'settings' && f === 'color' && /^(none|match)$/.test(v[f]))) { const M = k === 'pages' && f === 'style' ? A.PSTYLES : A[m]; if (!M[v[f]] && !/^(copied|copiedHook|insp)$/.test(v[f])) throw new Error(`there is no ${f} "${v[f]}". Use aya_options to find one`); } if ('sticker' in v && type === 'sticker' && !v.sticker) throw new Error('sticker needs an id'); if (v.src) { const cl = P.clips.find(x => x.id === v.src); if (!cl) throw new Error('src needs a clip id'); v.file = cl.file; } else if (v.file && !A.binFiles().includes(v.file)) throw new Error(`there is no file "${v.file}"`); };
  try {
    (list || []).forEach((c, i) => { try {
      const v = c.values && typeof c.values === 'object' ? { ...c.values } : {}; delete v.id;
      if (c.op === 'settings') { okVals(v, 'settings'); moved(() => Object.assign(P.settings, v)); return; }
      if (c.op === 'audio') { for (const k of ['voice', 'music', 'fadeIn', 'fadeOut']) if (k in v) P.audio[k] = +v[k]; return; }
      if (c.op === 'order') { const k = car() ? 'pages' : 'cuts', by = new Map(P[k].map(o => [o.id, o])), ids = (c.ids || []).filter(x => by.has(x)); if (!ids.length) throw new Error('order needs the ids'); moved(() => { P[k] = [...ids.map(x => by.get(x)), ...P[k].filter(o => !ids.includes(o.id))]; }); return; }
      if (c.op === 'add') {
        const k = c.to; if (!LISTS.includes(k) || k === 'notes') throw new Error('add needs "to"'); okVals(v, k, v.type); delete v.cut; delete v.snd; const o = { ...v, id: A.uid() };
        if (k === 'layers') { if (!['text', 'card', 'sticker', 'filter', 'effect', 'media'].includes(v.type)) throw new Error('a layer needs a type'); if (!(+v.end > +v.start)) throw new Error('needs start and end'); if (v.type === 'text' && !String(v.text || '').trim()) throw new Error('the text is empty'); if (v.track == null) o.track = -1; }
        if (k === 'sfx' && !KINDS.sounds().some(x => x[0] === v.name)) throw new Error(`there is no sound "${v.name}"`);
        if (k === 'cuts') { const cl = P.clips.find(x => x.id === v.clip); if (!cl) throw new Error('no clip with that id'); o.in = A.clamp(+v.in || 0, 0, cl.dur); o.out = A.clamp(+(v.out ?? cl.dur), 0, cl.dur); if (!(o.out > o.in)) throw new Error('out must be after in'); moved(() => P.cuts.splice(c.at == null ? P.cuts.length : A.clamp(Math.round(c.at), 0, P.cuts.length), 0, o)); return; }
        if (k === 'pages') { P.pages.splice(c.at == null ? P.pages.length : A.clamp(Math.round(c.at), 0, P.pages.length), 0, o); return; } P[k].push(o); return;
      }
      const [k, o] = find(c.id); if (!o) throw new Error(`no item with id "${c.id}"`); const row = { cuts: 'video', captions: 'cap', sfx: 'sfx' }[k]; if (o.lock || (row && P.rows[row]?.lock)) throw new Error('Aya locked this. Leave it, or ask her to unlock it');
      if (c.op === 'set' && k === 'cuts' && v.sound) { if (v.sound === 'unlink' ? !A.detach(o) : !A.attach(o.snd)) throw new Error(v.sound === 'unlink' ? 'this part has no sound to unlink, or it is unlinked already' : 'this part is not unlinked'); delete v.sound; if (!Object.keys(v).length) return; }
      if (c.op === 'set') { okVals(v, k, o.type); delete v.cut; delete v.snd; if (k === 'captions' && ('t' in v || 'a' in v || 'z' in v)) { delete o.w; delete o.wd; } if (k === 'cuts') { const cl = P.clips.find(x => x.id === o.clip); delete v.clip; if ('in' in v) v.in = A.clamp(+v.in, 0, cl.dur); if ('out' in v) v.out = A.clamp(+v.out, 0, cl.dur); if (!((v.out ?? o.out) > (v.in ?? o.in))) throw new Error('out must be after in'); moved(() => Object.assign(o, v)); } else { if (o.keys?.length && ['x', 'y', 'size', 'rot', 'z', 'amount', 'scale'].some(f => f in v) && !('keys' in v)) o.keys = []; Object.assign(o, v); } return; }
      if (c.op === 'remove') { if (k === 'notes') throw new Error('keep her notes'); if (k === 'captions') { o.t = ''; return; } moved(() => { P[k] = P[k].filter(x => x !== o); }); return; }
      if (c.op === 'split') { const s = A.timeline().find(s => s.cut === o); if (k !== 'cuts' || !s || !(c.at > s.start + .03 && c.at < s.end - .03)) throw new Error('split needs a second inside that part'); const m = o.in + (c.at - s.start) * A.cutSpeed(o), b = { ...JSON.parse(JSON.stringify(o)), id: A.uid(), in: m, trans: '', sIn: 0 }; moved(() => { o.out = m; o.sOut = 0; P.cuts.splice(P.cuts.indexOf(o) + 1, 0, b); }); return; }
      throw new Error('unknown op');
    } catch (e) { bad.push(`change ${i + 1} (${c && c.op}): ${e.message}`); } });
    A.P = A.normalize(P); if (!bad.length && !car() && P0.cuts.length && !A.P.cuts.length) bad.push('this would leave no video at all');
    return { P: A.P, bad, total: car() ? 0 : A.total() };
  } finally { A.P = real; }
};
const edit = async o => {
  need(); const r0 = A.P.request; if (r0?.cancelled && !seen) throw new Error('Aya pressed Cancel. Change nothing, and tell her it is okay.');
  if (seen !== A.P.id) throw new Error('Call aya_get_request first.'); if (!String(o.answer || '').trim()) throw new Error('"answer" is missing.');
  await busy(); await working('Changing your ' + thing()); const got = A.applyAI(A.P, o.changes); if (got.bad.length) return { bad: true, text: 'Nothing was changed. Fix this and send all the changes again:\n' + got.bad.join('\n') };
  const p = got.P, r = p.request && p.request.wait ? p.request : null, now = new Date().toISOString(), did = (o.did || []).filter(d => d && d.what).slice(0, 40).map(d => ({ at: d.at != null && isFinite(+d.at) ? +d.at : null, what: String(d.what).slice(0, 200) }));
  if (r) p.notes.forEach(n => { if (n.status === 'sent' && r.notes?.includes(n.id)) { n.status = o.changes?.length ? 'done' : 'question'; n.reply = n.reply || String(o.answer); } });
  p.answer = { ...(r ? { request: r.id } : {}), text: String(o.answer).slice(0, 1200), did, ...(o.learn?.length ? { learn: o.learn.map(String).slice(0, 12) } : {}) }; if (r) p.request = { ...r, wait: true }; p.updatedBy = 'claude'; p.updated = now; p.log.push({ when: now, by: 'claude', what: String(o.answer).slice(0, 160) });
  while (F.checking || F.saving) await new Promise(q => setTimeout(q, 60)); F.checking = true; try { await F.writeFile('project.json', JSON.stringify(p, null, 1)); await F.check(); } finally { F.checking = false; } await working(''); seen = '';
  return { text: `Done. Aya sees it now${car() ? '' : `; the video is ${r2(A.total())} seconds`}. Tell her in one short sentence, and that Undo is under your answer in AI chat.` };
};
const RUN = { aya_get_request: getRequest, aya_look: look, aya_options: options, aya_edit: edit };
A.bridgeRun = async (tool, args) => { if (!RUN[tool]) throw new Error('Unknown tool'); return RUN[tool](args || {}); };

/* ---------- the line to Claude ---------- */
const set = s => { if (s === state) return; state = s; draw(); A.emit('claudeLine', s); };
const post = (path, o) => fetch(URL0 + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(o), keepalive: !o.result?.images });
const run = async my => {
  while (my === loop) {
    try {
      if (F.away) { await new Promise(r => setTimeout(r, 1500)); continue; }
      if (state !== 'on') { const h = await (await fetch(URL0 + '/hello', { cache: 'no-store' })).json(); if (h.app !== 'aya-connector') throw new Error('other'); if (my !== loop) return; fails = 0; set('on'); }
      ctl = new AbortController(); const r = await fetch(`${URL0}/next?id=${ME}&focus=${focus}&wait=${A.P.request?.wait ? 1 : 0}`, { signal: ctl.signal, cache: 'no-store' }); if (r.status !== 200) { if (r.status !== 204) throw new Error('closed'); continue; }
      const c = await r.json(); let a; try { a = { n: c.n, result: await A.bridgeRun(c.tool, c.args) }; } catch (e) { a = { n: c.n, error: e.message }; } await post('/done', a);
    } catch (e) { if (my !== loop) return; if (e.name === 'AbortError') continue; set('wait'); fails++; await new Promise(r => setTimeout(r, fails < 20 ? 3000 : 10000)); }
  }
};
const again = () => { if (state === 'on') ctl?.abort(); };
A.connectClaude = () => { A.store.set('claudeLine', true); fails = 0; set('wait'); run(++loop); };
A.disconnectClaude = () => { A.store.set('claudeLine', false); loop++; ctl?.abort(); post('/bye?id=' + ME, {}).catch(() => {}); set('off'); };
addEventListener('focus', () => { focus = Date.now(); again(); }); A.on('sent', again); A.on('cancelled', () => { seen = ''; again(); }); addEventListener('pagehide', () => { if (state === 'on') navigator.sendBeacon?.(URL0 + '/bye?id=' + ME, ''); });

/* ---------- where the chats go ----------
   Claude can open a new chat with a typed message, but only outside projects. For a project (or one chat) the message is copied, and she pastes it. */
A.claudeSpot = () => { const s = A.store.get('claudeSpot', null); return s && /^(project|chat)$/.test(s.kind) && /^[0-9a-f-]{36}$/i.test(s.id) ? s : null; };
A.setClaudeSpot = t => { t = String(t || '').trim(); if (!t) { A.store.set('claudeSpot', null); return true; } const m = /^(?:https:\/\/|claude:\/\/)?claude\.ai\/(project|chat)\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:[/?#].*)?$/i.exec(t); if (!m) return false; A.store.set('claudeSpot', { kind: m[1].toLowerCase(), id: m[2] }); return true; };
A.tellClaude = async (msg, whole = true) => {
  const s = A.claudeSpot(); if (!s) { A.goTo('claude://claude.ai/new?q=' + encodeURIComponent(msg)); A.emit('toast', whole ? 'Claude is opening. Press Enter there to start.' : 'Claude is opening. Type what you want there, then press Enter.'); return; }
  let ok = false; if (whole) try { await navigator.clipboard.writeText(msg); ok = true; } catch (e) {}
  A.goTo(`claude://claude.ai/${s.kind}/${s.id}`); A.emit('toast', !whole ? `Your ${s.kind} is opening in Claude. Type what you want there.` : ok ? `Your ${s.kind} is opening in Claude. Press ⌘V, then Enter.` : `Your ${s.kind} is opening in Claude. Type: ${msg}`);
};

/* ---------- the button ---------- */
const btn = $('claudeB');
const draw = () => { btn.dataset.s = state; btn.innerHTML = `${A.icon('effects', 16)}<b>Claude</b><i></i><span>${state === 'on' ? 'Connected' : state === 'wait' ? 'Not open' : 'Connect'}</span>`; btn.title = state === 'on' ? 'Claude can edit this ' + thing() + '. Click to talk to Claude.' : 'Connect Claude to Aya Editor'; const s = $('clState'); if (s) say(s); };
const say = s => { s.className = state === 'on' ? 'okc' : 'hint'; s.textContent = state === 'on' ? 'Connected. You can close this window.' : 'Waiting for Claude… Open the Claude app and install the connector.'; };
A.showConnect = () => {
  if (state === 'off') A.connectClaude();
  A.modal(`<h2>Connect Claude</h2><p>You do this once. After that: press <b>Send</b> here, then <b>Enter</b> in Claude.</p><p>1. <a class="go dl" id="clDl" href="connector/aya-editor.mcpb" download="Aya Editor for Claude.mcpb">Download the connector</a><br>2. Open the downloaded file. In Claude, press <b>Install</b>.<br>3. If Chrome asks to connect to apps on this computer, press <b>Allow</b>.</p><p id="clState" role="status"></p><p class="hint">It works only on this laptop. Claude can edit what is open here, not your other files. <button class="lnk" id="clOff">Disconnect</button></p><h3 style="margin-top:20px">Where the chats go</h3><div class="its" role="tablist"><button id="spN">New chat each time</button><button id="spP">In one project</button></div><div id="spB"></div><div class="row2b"><button id="mdX">Close</button></div>`);
  let one = !!A.claudeSpot(); const spot = () => { $('spN').setAttribute('aria-selected', !one); $('spP').setAttribute('aria-selected', one); const s = A.claudeSpot(); $('spB').innerHTML = one ? `<p>1. In Claude, make a project and name it <b>Aya Editor</b>.<br>2. Open that project on claude.ai, copy its web address, and paste it here.</p><input type="text" id="spI" placeholder="https://claude.ai/project/…" aria-label="Web address of your Claude project" spellcheck="false" value="${s ? `https://claude.ai/${s.kind}/${s.id}` : ''}"><p class="hint" id="spS" role="status">${s ? 'Saved. After Send, press ⌘V and Enter in Claude.' : 'After Send you press ⌘V, then Enter. Claude cannot fill in the message by itself inside a project.'}</p>` : '<p class="hint">Fastest: your message is already typed. You only press Enter.</p>'; if (one) $('spI').oninput = e => { const v = e.target.value.trim(), ok = v && A.setClaudeSpot(v); $('spS').textContent = ok ? 'Saved. After Send, press ⌘V and Enter in Claude.' : v ? 'That is not the address of a Claude project. It starts with https://claude.ai/project/' : 'Paste the address of your project.'; }; };
  $('spN').onclick = () => { one = false; A.setClaudeSpot(''); spot(); }; $('spP').onclick = () => { one = true; spot(); $('spI').focus(); }; spot();
  say($('clState')); $('mdX').onclick = () => $('modal').classList.remove('on'); $('clOff').onclick = () => { A.disconnectClaude(); $('modal').classList.remove('on'); };
};
btn.onclick = () => { if (state !== 'on') return A.showConnect(); if (A.P.request?.wait) return A.openClaude(); A.tellClaude(`In Aya Editor, "${A.P.name}": `, false); };
$('claudeS').innerHTML = A.icon('gear', 15); $('claudeS').onclick = () => A.showConnect();
if (A.store.get('claudeLine', false)) A.connectClaude(); else draw();
})();
