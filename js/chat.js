/* Aya Editor — My plan and the AI chat. The AI is Aya's own Claude: the app writes AI_REQUEST.md, Claude opens with the message and the folder,
   Claude edits project.json and leaves "answer". The chat and the plan live in ai/chat.json, outside the project, so undo never erases them. */
(() => {
const A = window.A, $ = A.$, esc = A.esc, F = A.folder;
const EMPTY = () => ({ v: 1, plan: { flow: [], music: '', sfx: '', text: '', other: '' }, msgs: [], lessons: [] });
let C = EMPTY(), of = '', T = 0;
A.chat = () => C;
const save = () => { clearTimeout(T); const id = F.id, d = F.dir; T = setTimeout(async () => { if (!d || F.id !== id || F.away) return; try { const ai = await d.getDirectoryHandle('ai', { create: true }); await F.writeFile('chat.json', JSON.stringify(C, null, 1), ai); } catch (e) {} }, 400); };
A.saveChat = save;
let ready = Promise.resolve();
const load = () => ready = (async () => { const id = F.id; if (of === id) return; let c = null; if (F.dir) try { const r = await F.readText('chat.json', await F.dir.getDirectoryHandle('ai')); c = r && JSON.parse(r.text); } catch (e) {} if (F.id !== id) return; const e = EMPTY(); C = c && typeof c === 'object' ? { ...e, ...c, plan: { ...e.plan, ...c.plan }, msgs: Array.isArray(c.msgs) ? c.msgs : [], lessons: Array.isArray(c.lessons) ? c.lessons : [] } : e; of = id; drawPlan(); draw(); })();
A.on('opened', load); A.on('fresh', () => { C = EMPTY(); of = ''; drawPlan(); draw(); });
/* a video that had no place yet just got one: keep what was typed */
A.on('named', () => { if (F.id && of !== F.id) { of = F.id; save(); } });

/* ---------- the chat ---------- */
const rest = m => m.did && m.did.length ? `<small>${m.did.length} change${m.did.length > 1 ? 's' : ''}${m.before ? ` · <button data-m="see" data-i="${m.id}">See before</button> · <button data-m="undo" data-i="${m.id}">${m.undone ? 'Put it back' : 'Undo'}</button>` : ''}</small><ul>${m.did.slice(0, 8).map(d => `<li>${d.at != null ? `<u data-at="${+d.at}">${A.fmt(d.at)}</u>` : ''}${esc(d.what)}</li>`).join('')}${m.did.length > 8 ? `<li>and ${m.did.length - 8} more</li>` : ''}</ul>` : '';
function draw() {
  const L = $('chatL'), wait = A.P.request && A.P.request.wait;
  L.innerHTML = (C.msgs.length ? '' : `<div class="ms sys">Tell your AI editor what you want, in your own words. It edits this ${A.P.kind === 'carousel' ? 'carousel' : 'video'}, and you can see how it was before or undo it.<br><br>It uses your own Claude: press Send, and Claude opens with your message ready.</div>`)
    + C.msgs.map(m => m.from === 'aya' ? `<div class="ms me">${m.at != null ? `<u data-at="${m.at}">${A.fmt(m.at)}</u>` : ''}${esc(m.text)}</div>${m.state === 'cancelled' ? '<div class="ms sys">Canceled</div>' : ''}` : `<div class="ms ai">${esc(m.text)}${rest(m)}</div>`).join('')
    + (wait ? '<div class="ms sys">⏳ Waiting for Claude… <button data-m="open">Open Claude</button></div>' : ''); L.scrollTop = 1e9;
}
A.drawChat = draw; A.on('right', k => { if (k === 'chat') { draw(); at(); } }); A.on('project', draw); A.on('unlocked', draw); A.on('sent', () => setTimeout(draw)); A.on('tick', () => { const w = !!(A.P.request && A.P.request.wait); if (w !== draw.w) { draw.w = w; draw(); } });
const QUICK = ['Shorter', 'Add a sound here', 'Fix the captions', 'Zoom in here', 'New hook'], QC = ['Shorter text', 'Another style', 'Fix my grammar'];
const quick = () => { $('chatQ').innerHTML = (A.P.kind === 'carousel' ? QC : QUICK).map(q => `<button>${q}</button>`).join(''); }; quick(); A.on('project', quick);
$('chatQ').onclick = e => { if (e.target.tagName !== 'BUTTON') return; const i = $('chatIn'), t = e.target.textContent; i.value = i.value.trim() ? i.value.trim() + '. ' + t : t; if (/here/.test(t)) $('chatAt').checked = true; i.focus(); };
const at = () => { $('chatAtT').textContent = 'At ' + A.fmtT(A.state.t); }; A.on('time', () => { if (!$('chat').hidden) at(); });
$('chatL').addEventListener('click', async e => {
  const d = e.target.dataset; if (d.at) { A.seek(+d.at); return; } if (d.m === 'open') return A.openClaude(); const m = C.msgs.find(m => m.id === d.i); if (!m || A.locked) return;
  const read = async n => { try { return (await F.readText(n, await F.dir.getDirectoryHandle('ai'))).text; } catch (x) { A.emit('toast', 'This older version is gone. Look in Projects, Older versions.'); return ''; } };
  if (d.m === 'see') { const t = await read(m.before); if (t) A.peek(t); }
  if (d.m === 'undo') { if (!m.undone) { const t = await read(m.before); if (!t) return; const ai = await F.sub('ai'); m.after = 'after-' + m.id + '.json'; await F.writeFile(m.after, JSON.stringify(A.P), ai); await put(t, 'The AI changes are gone. Press "Put it back" if you want them again.'); m.undone = true; } else { const t = await read(m.after); if (!t) return; await put(t, 'The AI changes are back.'); m.undone = false; } save(); draw(); }
});
const put = async (text, msg) => { const now = A.P; A.snap('undo AI', true); const p = A.normalize({ ...JSON.parse(text), id: now.id, name: now.name }); p.request = now.request; const st = new Map(now.notes.map(n => [n.id, n])); p.notes = p.notes.map(n => st.get(n.id) || n); A.P = p; A.sels = []; await F.attach(); await A.loadExtrasFromFolder(); A.emit('project'); A.changed('undo AI'); A.redraw(); A.emit('toast', msg); };

/* ---------- sending ---------- */
/* pictures of every clip with the seconds on them, so the AI can see all the footage in a few files */
A.clipSheet = async c => { const ai = await F.sub('ai'); await sheets(ai, c.id); try { const f = await (await ai.getFileHandle('clip-' + c.id + '.jpg')).getFile(), u = new Uint8Array(await f.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); } catch (e) { return ''; } };
const sheets = async (ai, only) => {
  const out = []; if (A.P.kind === 'carousel') return out;
  for (const c of A.P.clips) {
    if (only && c.id !== only) continue; const m = A.media[c.id], name = 'clip-' + c.id + '.jpg'; if (!m?.url || !(c.dur > 0)) continue; const n = Math.min(24, Math.max(4, Math.ceil(c.dur / 2))); out.push(`- ${c.file}: ai/${name} (${n} pictures, one every ${(c.dur / n).toFixed(1)}s, clip seconds written on each)`);
    try { await ai.getFileHandle(name); continue; } catch (e) {}
    const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.src = m.url; if (await Promise.race([new Promise(r => { v.onloadeddata = () => r(0); v.onerror = () => r(1); }), new Promise(r => setTimeout(() => r(1), 6000))])) { out.pop(); continue; }
    const w = 180, h = Math.round(w * Math.min(2, (c.h || 16) / (c.w || 9))), col = 6, k = document.createElement('canvas'); k.width = w * col; k.height = h * Math.ceil(n / col); const g = k.getContext('2d'); g.font = 'bold 20px sans-serif';
    for (let i = 0; i < n; i++) { const t = (i + .5) * c.dur / n; await new Promise(r => { const q = setTimeout(r, 2500); v.onseeked = () => { clearTimeout(q); r(); }; v.currentTime = t; }); const x = i % col * w, y = Math.floor(i / col) * h; g.drawImage(v, x, y, w, h); g.fillStyle = '#000b'; g.fillRect(x, y, 70, 26); g.fillStyle = '#fff'; g.fillText(t.toFixed(1) + 's', x + 6, y + 20); }
    await F.writeFile(name, await new Promise(r => k.toBlob(r, 'image/jpeg', .75)), ai); v.removeAttribute('src'); v.load();
  } return out;
};
A.planText = () => { const p = C.plan, L = []; if (p.flow.some(x => x.text)) L.push('Story flow:\n' + p.flow.filter(x => x.text).map((x, i) => `${i + 1}. ${x.text}${x.at ? ` (around ${x.at})` : ''}`).join('\n')); for (const [k, n] of [['music', 'Music'], ['sfx', 'Sound effects'], ['text', 'Text and captions'], ['other', 'Other notes']]) if (p[k].trim()) L.push(`${n}: ${p[k].trim()}`); return L.join('\n\n'); };
let sending = false;
A.askAI = async (text, o = {}) => {
  if (sending) return; if (A.locked) { A.emit('blocked'); return; } text = (text || '').trim();
  if (!F.real()) { A.modal(`<h2>One step first</h2><p>Your AI editor works inside a folder on your laptop, so this ${A.P.kind === 'carousel' ? 'carousel' : 'video'} needs one.</p><div class="row2b"><button class="go" id="mdFold">Choose a folder</button><button id="mdX">Not now</button></div>`); $('mdX').onclick = () => $('modal').classList.remove('on'); $('mdFold').onclick = async () => { $('modal').classList.remove('on'); try { if (F.dir) await F.toFolder(); else await F.pick(); await ready; A.askAI(text, o); } catch (e) { if (e.name !== 'AbortError') A.emit('toast', e.message); } }; return; }
  sending = true; $('chatSend').disabled = true;
  try {
    if (A.state.busy) { A.stop(); await new Promise(r => setTimeout(r, 200)); } A.emit('toast', 'Getting it ready for Claude…'); await F.flush(); const ai = await F.sub('ai'), md = [], base = C.base ? await F.readText(C.base, ai) : null;
    // what she did herself since the last time the AI edited: Claude must keep it, and Wrap up learns from it
    if (base) { const b = JSON.parse(base.text), ch = A.changesOf(b, A.P); C.lessons = merge(C.lessons, A.lessonsOf(b, A.P)); if (ch.length) md.push('## What Aya changed herself after the last AI edit (keep these)\n\n' + ch.slice(0, 40).map(x => `- ${x.at != null ? A.fmtT(x.at) + ' ' : ''}${x.what}`).join('\n')); }
    const plan = A.planText(); if (plan) md.push('## Aya\'s plan\n\n' + plan); const le = A.learnText && A.learnText(); if (le) { md.push(le); await F.writeFile('learnings.md', le, ai); }
    const sh = A.claudeOn() ? [] : await sheets(ai); if (sh.length) md.push('## Pictures of all the clips\n\n' + sh.join('\n')); const talk = C.msgs.slice(-6).map(m => `- ${m.from === 'aya' ? 'Aya' : 'You'}: ${m.text}`); if (talk.length) md.push('## Earlier in this chat\n\n' + talk.join('\n')); if (o.md) md.push(o.md);
    await F.sendToAI({ text, at: o.at, kind: o.kind, md: md.join('\n\n') }); showSend({ sent: true }); return true;
  } catch (e) { A.emit('toast', e.message); } finally { sending = false; $('chatSend').disabled = false; }
};
const merge = (a, b) => { const m = new Map(a.map(x => [x.key, x])); b.forEach(x => m.set(x.key, x)); return [...m.values()]; }; A.mergeLessons = merge;
A.on('sent', o => { C.msgs.push({ id: o.id, from: 'aya', text: o.text || (o.notes.length === 1 ? 'My note: ' : 'My notes: ') + o.notes.join(' · '), when: new Date().toISOString(), ...(o.at != null ? { at: +o.at.toFixed(2) } : {}) }); save(); draw(); });
A.on('cancelled', r => { const m = r && C.msgs.find(m => m.id === r.id && m.from === 'aya'); if (m) { m.state = 'cancelled'; save(); } draw(); });
/* after Send: Claude opens by itself when the place of the folder is known; the window says what is left to do */
const showSend = A.showSend = (o = {}) => {
  if (A.claudeOn()) { if (o.sent && navigator.userActivation?.isActive) { A.openClaude(); return; } A.modal(`<h2>One step left</h2><p>Open Claude. ${A.claudeSpot() ? 'Press <b>⌘V</b>, then <b>Enter</b>.' : 'Your message is already typed: press <b>Enter</b>.'}</p><div class="row2b"><button class="go" id="mdOpen">Open Claude</button><button id="mdX">Close</button></div>`); $('mdOpen').onclick = () => { A.openClaude(); $('modal').classList.remove('on'); }; $('mdX').onclick = () => $('modal').classList.remove('on'); return; }
  const at = A.folderPath(), ask = !at || o.change, close = () => $('modal').classList.remove('on');
  if (ask) {
    A.modal(`<h2>Where is this folder?</h2><p>You do this once. Then Claude opens with your folder ready. Easier: <button class="lnk" id="mdConn" style="font-size:inherit">connect Claude</button>, and you never need this.</p><p>1. In Finder, find the folder <b>${esc(F.name)}</b> and right-click it.<br>2. Hold the <b>Option</b> key and click <b>Copy “${esc(F.name)}” as Pathname</b>.<br>3. Paste it here (⌘V).</p><input type="text" id="mdPath" placeholder="/Users/…/${esc(F.name)}" value="${esc(at?.path || '')}" aria-label="Place of the folder" spellcheck="false"><p class="hint" id="mdSay" role="status"></p><div class="row2b"><button class="go" id="mdGo">Open Claude</button><button id="mdSkip">Skip, I will add the folder in Claude</button><button id="mdX">Close</button></div>`);
    const go = () => { if (!A.setFolderPath($('mdPath').value)) { $('mdSay').textContent = $('mdPath').value.trim() ? `That is not the place of “${F.name}”. It should start with / and end with ${F.name}.` : 'Paste the place of the folder first.'; $('mdPath').focus(); return; } A.openClaude(); showSend(); };
    $('mdGo').onclick = go; $('mdPath').onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') go(); }; $('mdSkip').onclick = () => { A.goTo(A.claudeLink()); close(); A.emit('toast', `In Claude, add the folder “${F.name}”, then press Enter.`); }; $('mdX').onclick = close; $('mdConn').onclick = () => A.showConnect(); $('mdPath').focus(); return;
  }
  A.modal(`<h2>Two steps left in Claude</h2><p>1. Press <b>Allow</b> when Claude asks about the folder <b>${esc(F.name)}</b>.<br>2. Your message is already typed. Press <b>Enter</b>.</p><p class="hint">Your edit changes here by itself when Claude is done. Until then the buttons rest, so nothing gets mixed up.</p><div class="row2b"><button class="go" id="mdOpen">Open Claude</button><button id="mdX">Close</button></div><p class="hint">Folder: ${esc(at.path)} <button class="lnk" id="mdChange">Change</button> · Claude did not open? <button class="lnk" id="mdCopy">Copy the message</button></p>`);
  $('mdOpen').onclick = () => A.openClaude(); $('mdX').onclick = close; $('mdChange').onclick = () => showSend({ change: true });
  $('mdCopy').onclick = async () => { try { await navigator.clipboard.writeText(A.claudeMsg()); A.emit('toast', 'Message copied. Paste it in Claude and press Enter.'); } catch (e) { A.emit('toast', 'Could not copy. Please type it: ' + A.claudeMsg()); } };
  if (o.sent && navigator.userActivation?.isActive) A.openClaude();
};
const go = async () => { const t = $('chatIn').value; if (!t.trim()) { $('chatIn').focus(); return; } if (await A.askAI(t, $('chatAt').checked && A.P.kind !== 'carousel' ? { at: A.state.t } : {})) { $('chatIn').value = ''; $('chatAt').checked = false; } };
$('chatSend').onclick = go; $('chatIn').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); go(); } }); $('bSend').onclick = () => A.askAI('');
let mic = false; $('chatMic').onclick = async () => { const b = $('chatMic'); if (!mic) { try { await A.voiceStart(); mic = true; b.style.color = '#ff5c85'; A.emit('toast', '● Listening… press the microphone again when you are done.'); } catch (e) { A.emit('toast', 'Microphone not allowed. Allow it in Chrome, or type it.'); } return; } mic = false; b.style.color = ''; A.emit('toast', 'Writing what you said…'); try { const t = await A.voiceStop(); if (t) { $('chatIn').value = ($('chatIn').value + ' ' + t).trim(); $('chatIn').focus(); } } catch (e) { A.emit('toast', e.message); } };

/* ---------- the answer ---------- */
A.on('claude', async (p, was, byClaude) => {
  if (!byClaude) return; await ready; const r = p.request, a = p.answer, mine = a && r && (!a.request || a.request === r.id), id = A.uid(), last = p.log[p.log.length - 1], N = p.notes.filter(n => r?.notes?.includes(n.id) && n.reply).map(n => n.reply);
  let did = mine && Array.isArray(a.did) ? a.did.filter(d => d && d.what).map(d => ({ at: d.at != null && isFinite(+d.at) ? +d.at : null, what: String(d.what) })) : []; if (!did.length && was) did = A.changesOf(was, p);
  const m = { id, from: 'ai', when: new Date().toISOString(), text: String((mine && a.text) || N.join(' ') || last?.what || 'Done.'), did };
  try { const ai = await F.sub('ai'); if (was) { m.before = 'before-' + id + '.json'; await F.writeFile(m.before, JSON.stringify(was), ai); } C.base = 'base.json'; await F.writeFile('base.json', JSON.stringify(p), ai); } catch (e) { delete m.before; }
  if (mine && Array.isArray(a.learn) && a.learn.length) C.found = a.learn.map(String).slice(0, 12);
  C.msgs.push(m); save(); draw(); A.showRight('chat'); if (C.found) A.emit('found');
});
/* Make my edit is also "made for her": her changes after it are what we learn from */
A.setBase = async () => { try { const ai = await F.sub('ai'); C.base = 'base.json'; await F.writeFile('base.json', JSON.stringify(A.P), ai); save(); } catch (e) {} };

/* ---------- My plan ---------- */
const box = $('planB'), FLD = [['music', 'Music', 'e.g. Happy and soft. Lower it while I talk.'], ['sfx', 'Sound effects', 'e.g. Pop when text shows, ding on the price.'], ['text', 'Text and captions', 'e.g. Yellow highlight, 3 words at a time.'], ['other', 'Other notes', 'e.g. Keep the part where baby laughs.']];
function drawPlan() {
  const f = C.plan.flow.length ? C.plan.flow : [{ text: '', at: '' }, { text: '', at: '' }, { text: '', at: '' }], ph = ['Hook: baby reaction first', 'Show the product, close up', 'Follow for more'];
  box.innerHTML = `<div class="box"><h3>Story flow</h3>${f.map((x, i) => `<div style="display:grid;grid-template-columns:20px 1fr 44px 20px;gap:6px;align-items:center"><span class="hint">${i + 1}</span><input type="text" data-p="text" data-i="${i}" value="${esc(x.text)}" placeholder="${ph[i] ? 'e.g. ' + ph[i] : 'What happens here'}" aria-label="Part ${i + 1}"><input type="text" data-p="at" data-i="${i}" value="${esc(x.at || '')}" placeholder="0:00" aria-label="Time of part ${i + 1}"><button class="lnk" data-x="${i}" aria-label="Remove part ${i + 1}" style="text-decoration:none">✕</button></div>`).join('')}<button class="lnk" id="planAdd">+ Add part</button></div>${FLD.map(([k, n, h]) => `<div class="box"><h3>${n}</h3><textarea rows="1" data-p="${k}" placeholder="${h}" aria-label="${n}">${esc(C.plan[k])}</textarea></div>`).join('')}<button id="planGo" class="go wide">Send plan to AI editor</button><p class="hint">Your plan saves by itself. The AI also reads your notes and what it learned about your style.</p>`;
}
const read = () => { const f = []; box.querySelectorAll('[data-i]').forEach(e => { (f[+e.dataset.i] = f[+e.dataset.i] || { text: '', at: '' })[e.dataset.p] = e.value; }); C.plan.flow = f.filter(Boolean); box.querySelectorAll('textarea').forEach(e => C.plan[e.dataset.p] = e.value); save(); };
box.addEventListener('input', read); box.addEventListener('keydown', e => e.stopPropagation());
box.addEventListener('click', e => { if (e.target.id === 'planAdd') { read(); C.plan.flow.push({ text: '', at: '' }); drawPlan(); box.querySelector(`[data-i="${C.plan.flow.length - 1}"]`).focus(); } if (e.target.dataset.x) { read(); C.plan.flow.splice(+e.target.dataset.x, 1); drawPlan(); save(); } if (e.target.id === 'planGo') { read(); if (!A.planText()) { A.emit('toast', 'Write something in your plan first.'); return; } A.askAI('Here is my plan. Please edit my video with it.'); } });
drawPlan(); draw();
})();
