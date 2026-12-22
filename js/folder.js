/* Aya Auto Editor — project folder on Aya's Mac (File System Access API).
   One folder per video: her clips + project.json + exports/ + ai/ (note snapshots for Claude). */
(() => {
const A = window.A;
const F = A.folder = { dir: null, name: '', private: false, id: '', base: '', lastText: '', lastMod: 0, saving: null, timer: null, supported: 'showDirectoryPicker' in window };

/* tiny IndexedDB for the last folder handle */
const idb = (mode, fn) => new Promise((res, rej) => { const r = indexedDB.open('aya-editor', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => { const tx = r.result.transaction('kv', mode); const q = fn(tx.objectStore('kv')); tx.oncomplete = () => res(q && q.result); tx.onerror = () => rej(tx.error); }; r.onerror = () => rej(r.error); });
const idbSet = (k, v) => idb('readwrite', s => s.put(v, k)).catch(() => {});
const idbGet = k => idb('readonly', s => s.get(k)).catch(() => null);

async function readText(name, dir = F.dir) { try { const fh = await dir.getFileHandle(name); const f = await fh.getFile(); return { text: await f.text(), mod: f.lastModified }; } catch (e) { return null; } }
async function writeFile(name, data, dir = F.dir) { const fh = await dir.getFileHandle(name, { create: true }); const w = await fh.createWritable(); await w.write(data); await w.close(); const f = await fh.getFile(); return f.lastModified; }
async function sub(name) { return F.dir.getDirectoryHandle(name, { create: true }); }
F.writeFile = writeFile; F.sub = sub;

F.pick = async () => {
  if (!F.supported) throw new Error('Use Chrome on your laptop to work with folders.');
  const dir = await window.showDirectoryPicker({ id: 'aya-editor', mode: 'readwrite' });
  await F.open(dir); idbSet('last', dir);
};
F.oldLast = () => idbGet('last');
F.real = () => !!F.dir && !F.private;   // a folder on the laptop; false for a video that is only saved inside the browser

async function listVideos() { const out = []; for await (const [name, h] of F.dir.entries()) if (h.kind === 'file' && A.isVideo({ name })) out.push(h); return out.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })); }
async function attachAll() {
  for (const c of A.P.clips) {
    if (A.media[c.id]?.file && A.media[c.id].file.name === c.file) continue;
    try { const fh = await F.dir.getFileHandle(c.file); await A.attachFile(c, await fh.getFile()); } catch (e) { A.media[c.id] = { missing: true }; }
  }
  if (A.P.audio.musicFile && (!A.music || A.music.file.name !== A.P.audio.musicFile)) { try { const fh = await F.dir.getFileHandle(A.P.audio.musicFile); const file = await fh.getFile(); A.setMusic(file); } catch (e) {} }
  A.emit('clips');
}
/* take the open video off the screen (its files stay where they are) */
F.attach = attachAll;
F.unload = () => {
  if (A.state.busy) A.stop();
  Object.values(A.media).forEach(m => { m.el && m.el.remove(); m.alt && m.alt.el.remove(); m.url && URL.revokeObjectURL(m.url); }); for (const k in A.media) delete A.media[k];
  for (const k in A.xel) { const e = A.xel[k].el; if (e?.pause) e.pause(); if (e?.remove) e.remove(); delete A.xel[k]; } for (const k in A.xfiles) delete A.xfiles[k];
  if (A.music?.el) { A.music.el.pause(); A.music.el.remove(); } A.music = null; A.clearHistory(); A.state.t = 0;
};
F.open = async (dir, o = {}) => {
  await F.flush(); clearInterval(F.poll);
  const pj = await readText('project.json', dir), rec = await F.reg.find(dir, o.id); let p = null, note = '';
  if (pj) try { p = JSON.parse(pj.text); } catch (e) {
    const old = rec && await F.reg.latest(rec.id); if (!old) throw new Error('project.json in this folder has an error, so it could not be opened. Ask Claude to fix it.');
    await writeFile('project-broken.json', pj.text, dir); p = JSON.parse(old); note = 'project.json was damaged, so your last saved version was opened.';
  }
  // the AI answered while the app was closed
  const req = p?.request, late = p?.updatedBy === 'claude' && req?.wait && !req.cancelled; let was = null;
  if (late) { p.request = { ...req, wait: false }; try { was = JSON.parse((await readText('before-' + req.id + '.json', await dir.getDirectoryHandle('ai'))).text); } catch (e) {} }
  const id = rec ? rec.id : await F.reg.freeId(p?.id), un = A.store.get('unsaved.' + id, null);
  // changes that did not reach the disk before the browser closed
  if (un?.text) { try { const q = JSON.parse(un.text); if (!p || un.base === p.updated) { if (!p || un.text !== JSON.stringify(p)) { p = q; note = 'Welcome back! Your last changes were saved.'; } } else await F.reg.keep(id, un.text, 'Unsaved changes'); } catch (e) {} }
  F.opening = true;
  try {
    F.away = !(await A.claim(id));
    F.unload(); F.dir = dir; F.private = !!o.priv; F.name = o.priv ? '' : dir.name; F.id = id; F.lastText = pj ? pj.text : ''; F.lastMod = pj ? pj.mod : 0; F.base = pj && p ? p.updated : '';
    if (p) {
      A.P = A.normalize({ ...p, id }); if (pj) await F.reg.keep(id, JSON.stringify(A.P), 'When you opened it');
      await attachAll(); await A.loadExtrasFromFolder();
      // new videos dropped into the folder since last time
      const known = new Set([...A.P.clips.map(c => c.file), ...(rec?.seen || [])]), fresh = o.priv ? [] : (await listVideos()).filter(h => !known.has(h.name));
      if (fresh.length && !rec?.seen && A.P.cuts.length) note = note || `This folder has ${fresh.length} more video${fresh.length > 1 ? 's' : ''} not used in this edit. Drop them in to add them.`;
      else if (fresh.length) await A.addFiles(await Promise.all(fresh.map(h => h.getFile())));
    } else {
      A.P = A.newProject(dir.name); A.P.id = id; A.emit('fresh');
      await A.addFiles(await Promise.all((await listVideos()).map(h => h.getFile())));
    }
    A.clearHistory();
  } finally { F.opening = false; }
  A.emit('project'); await F.save(true);
  F.watch(); if (note) A.emit('toast', note); A.emit('opened'); if (late) A.emit('claude', A.P, was, true); if (F.away) A.emit('away', 'open');
};
/* a video without a folder: everything is kept in the browser's own storage, laid out like a folder */
const drafts = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('projects', { create: true });
F.draftDir = async id => (await drafts()).getDirectoryHandle(id);
F.dropDraft = async id => { try { await (await drafts()).removeEntry(id, { recursive: true }); } catch (e) {} };
let making = null;
F.ensure = () => F.dir ? Promise.resolve() : making || (making = (async () => {
  try {
    const d = await (await drafts()).getDirectoryHandle(A.P.id, { create: true }); navigator.storage.persist?.().catch(() => {});
    if (/^Untitled/.test(A.P.name)) A.P.name = 'Video ' + new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
    await A.claim(A.P.id); F.away = false; F.dir = d; F.private = true; F.name = ''; F.id = A.P.id; F.lastText = ''; F.base = ''; A.emit('named'); await F.save(true); F.watch();
  } catch (e) { console.warn('no storage in this browser', e); } finally { making = null; }
})());
F.blank = async () => { await F.flush(); clearInterval(F.poll); F.unload(); A.unclaim(); F.away = false; F.dir = null; F.private = false; F.name = F.id = F.lastText = F.base = ''; A.P = A.newProject(); A.emit('fresh'); A.emit('project'); };
F.copying = 0;
F.copyIntoFolder = async files => {
  await F.ensure(); if (!F.dir) return; const dir = F.dir;
  for (const f of files) {
    F.copying++; A.emit('saving');
    try { let have = null; try { have = await (await dir.getFileHandle(f.name)).getFile(); } catch (e) {} if (!have || (F.private && have.size !== f.size)) await writeFile(f.name, f, dir); }
    catch (e) { A.emit('toast', e.name === 'QuotaExceededError' ? 'Not enough space to keep a copy of ' + f.name + '. Use Open video folder instead.' : 'Could not copy ' + f.name + ': ' + e.message); }
    finally { F.copying--; if (!F.copying) A.emit('saved'); }
  }
};
/* move a video from the browser to a real folder */
F.toFolder = async () => {
  const to = await window.showDirectoryPicker({ id: 'aya-editor', mode: 'readwrite' }); if (await readText('project.json', to)) throw new Error('That folder already has another video project. Make a new empty folder and pick that one.');
  await F.flush(); while (F.copying) await new Promise(r => setTimeout(r, 200)); const from = F.dir, id = F.id;
  const copy = async (a, b) => { for await (const [name, h] of a.entries()) { if (h.kind === 'directory') { await copy(h, await b.getDirectoryHandle(name, { create: true })); continue; } const f = await h.getFile(); let there = null; try { there = await (await b.getFileHandle(name)).getFile(); } catch (e) {} if (there && there.size === f.size && name !== 'project.json') continue; if (there) throw new Error('That folder already has a different file named ' + name + '. Pick an empty folder.'); await writeFile(name, f, b); if ((await (await b.getFileHandle(name)).getFile()).size !== f.size) throw new Error(name + ' was not copied completely. Your video is still safe in the browser.'); } };
  await copy(from, to); await F.reg.move(id, to); await F.open(to, { id }); await F.dropDraft(id);   // the browser copy goes only after every file was checked
};

/* ---------- auto save ----------
   1. a quick note of the whole edit in localStorage (at once, survives a crash)  2. project.json (under a second later)  3. older versions (projects.js) */
let quick = null;
const jot = () => { clearTimeout(quick); quick = null; if (!F.id || F.opening || F.away || A.peeking || F.id !== A.P.id) return; const text = JSON.stringify(A.P); if (text !== F.quickText) { F.quickText = text; A.store.set('unsaved.' + F.id, { base: F.base, text }); } };
const write = async force => {
  if (F.saving) { F.again = true; return F.saving; } if (!F.dir || F.opening || F.away || A.peeking || (A.locked && !A.lockPass)) return;
  const dir = F.dir, id = F.id, was = A.P.updated, plain = JSON.stringify(A.P), text = JSON.stringify(A.P, null, 1); if (text === F.lastText) { localStorage.removeItem('ayaEd.unsaved.' + id); if (!await F.reg.get(id)) await F.reg.update(id, plain).catch(e => console.warn('project list', e)); return; }
  F.saving = (async () => {
    try {
      // someone else (Claude) changed the file since we last read it: load that first, never write over it
      if (!force && F.lastText) { let f = null; try { f = await (await dir.getFileHandle('project.json')).getFile(); } catch (e) {} if (f && f.lastModified !== F.lastMod && F.id === id && await f.text() !== F.lastText) { F.clash = true; return; } }
      const mod = await writeFile('project.json', text, dir); if (F.id === id) { F.lastMod = mod; F.lastText = text; F.base = was; } if (JSON.stringify(A.P) === plain) localStorage.removeItem('ayaEd.unsaved.' + id); F.failed = false; A.emit('saved'); }
    catch (e) { if (!F.failed) A.emit('toast', 'Could not save to the folder (' + e.message + '). Your edit is kept in the browser. Open the folder again from Projects.'); F.failed = true; }
    await F.reg.update(id, plain).catch(e => console.warn('project list', e));
  })();
  try { await F.saving; } finally { F.saving = null; } if (F.clash) { F.clash = false; if (!F.checking) { F.checking = true; try { await F.check(); } finally { F.checking = false; } } return; } if (F.again) { F.again = false; return write(); }
};
F.save = async now => { if (!F.dir || F.opening) return; clearTimeout(F.timer); if (now) return write(); F.timer = setTimeout(write, 700); };
F.flush = async () => { clearTimeout(F.timer); if (quick) jot(); if (F.saving) await F.saving; await write(); };
A.on('dirty', () => { if (F.opening) return; if (!F.dir) { if (A.P.clips.length || A.P.bin.length || A.P.pages.length) F.ensure(); return; } if (!quick) quick = setTimeout(jot, 150); A.emit('saving'); F.save(); });
const leaving = () => { if (!F.dir) return; if (JSON.stringify(A.P, null, 1) !== F.lastText) { jot(); F.save(true); } };
addEventListener('pagehide', leaving); document.addEventListener('visibilitychange', () => { if (document.hidden) leaving(); });
addEventListener('beforeunload', e => { leaving(); if (F.copying || A.exporting) e.preventDefault(); });

/* watch project.json: when Claude edits it, load the changes */
F.readText = readText;
F.check = async () => {
  const id = F.id, pj = await readText('project.json'); if (!pj || F.id !== id || pj.mod === F.lastMod) return false;
  F.lastMod = pj.mod; if (pj.text === F.lastText) return false;
  let p; try { p = A.normalize({ ...JSON.parse(pj.text), id }); } catch (e) { A.emit('toast', 'project.json was changed but has an error. Ask Claude to fix it.'); return false; }
  const byClaude = p.updatedBy === 'claude', req = A.P.request, before = JSON.stringify(A.P);
  // an answer to something Aya canceled: keep it as an older version, do not touch the edit
  if (byClaude && req && req.cancelled && p.request && p.request.id === req.id && !p.request.cancelled) { await F.reg.keep(id, JSON.stringify(p), 'AI answer you canceled'); F.lastText = ''; await write(true); A.emit('toast', 'Claude finished the request you canceled. It is saved in Older versions, and your edit did not change.'); return false; }
  await F.reg.keep(id, before, byClaude ? 'Before the AI edit' : 'Before an outside change');
  if (byClaude) { const r = p.request || req; if (r) p.request = { ...r, wait: false }; }
  const t0 = A.state.t; A.lockPass = true;
  try { A.snap('outside change', true); A.P = p; F.lastText = pj.text; F.base = p.updated; await attachAll(); await A.loadExtrasFromFolder(); A.emit('project'); A.changed('outside', true); } finally { A.lockPass = false; }
  const last = p.log[p.log.length - 1];
  A.emit('toast', ((byClaude ? 'Claude is done' : 'Project updated') + (byClaude ? (p.answer?.text ? ': ' + String(p.answer.text).slice(0, 120) : '') : last ? ': ' + last.what : '')).replace(/[.!]$/, '') + '. Press ⌘Z to undo.');
  if (t0 > 0) A.seek(Math.min(t0, A.total()));
  A.emit('claude', p, JSON.parse(before), byClaude); return true;
};
F.watch = () => {
  clearInterval(F.poll);
  F.poll = setInterval(async () => { if (!F.dir || F.saving || F.away || A.peeking || A.state.busy) return; if (F.checking) return; F.checking = true; try { await F.check(); A.emit('tick'); } finally { F.checking = false; } }, 2000);
};

/* exports go straight into the folder */
F.saveExport = async (name, blob) => { const d = await sub('exports'); await writeFile(name, blob, d); return 'exports/' + name; };

/* ---------- Send to AI editor ---------- */
/* o.text = what Aya typed in the chat, o.at = the moment she means, o.md = more parts for AI_REQUEST.md (plan, learnings, pictures) */
F.sendToAI = async (o = {}) => {
  if (!F.real()) throw new Error('Choose a project folder first.');
  if (A.locked) throw new Error('Claude is still working on the last one.');
  const open = A.P.notes.filter(n => n.status === 'open' || n.status === 'question');
  if (!open.length && !o.text) throw new Error('No notes to send. Pause where you want a change and press + Note.');
  A.snap('send to AI', true);
  const ai = await sub('ai'), id = A.uid(), t0 = A.state.t, snapAt = async (t, name) => { try { await A.seek(t); await writeFile(name, await new Promise(r => A.cv.toBlob(r, 'image/jpeg', .8)), ai); return 'ai/' + name; } catch (e) { return ''; } };
  const screen = t => { const info = A.cutAt(t), cap = info && A.capAt(info.cut.clip, info.src), lay = A.visibleLayers(t).map(l => l.type === 'card' ? 'card "' + l.title + '"' : l.type === 'sticker' ? 'sticker ' + l.sticker : l.type === 'media' ? (l.kind || 'video') + ' ' + l.file : l.type === 'filter' ? 'color filter ' + (l.look || 'custom') : l.type === 'effect' ? 'effect ' + l.fx : '"' + l.text + '"'); return `clip ${info ? A.P.clips.find(c => c.id === info.cut.clip)?.file : '-'} (cut ${info ? info.cut.id : '-'})${cap ? `, caption "${cap.t}"` : ''}${lay.length ? ', text ' + lay.join(', ') : ''}`; };
  const video = A.P.kind !== 'carousel', lines = [];
  for (const n of open) { n.status = 'sent'; if (video) n.image = await snapAt(n.at, 'note-' + n.id + '.jpg') || n.image; lines.push(`- [${n.id}] at ${A.fmtT(n.at)} — "${n.text}"${video ? `\n  on screen: ${screen(n.at)}\n  picture: ${n.image || '(none)'}` : ''}`); }
  let ask = '';
  if (o.text) { ask = `## What Aya asks\n\n"${o.text}"\n`; if (video && o.at != null) { const im = await snapAt(o.at, 'ask-' + id + '.jpg'); ask += `\nShe means this moment: ${A.fmtT(o.at)}\n  on screen: ${screen(o.at)}\n  picture: ${im || '(none)'}\n`; } }
  if (video) A.seek(t0);
  A.P.request = { id, at: new Date().toISOString(), notes: open.map(n => n.id), wait: true, ...(o.text ? { text: o.text } : {}), ...(o.kind ? { kind: o.kind } : {}) }; delete A.P.answer;
  A.addLog(o.text ? 'Asked the AI editor: ' + o.text.slice(0, 80) : 'Sent ' + open.length + ' note(s) to the AI editor');
  const md = `# Aya AI Editor request\n\nRequest id: ${id}\nProject: ${A.P.name}\nKind: ${A.P.kind}\nSent: ${new Date().toLocaleString()}\n${video ? `Video length: ${A.fmtT(A.total())}\n` : `Pages: ${A.P.pages.length}\n`}\n${ask}${lines.length ? `\n## Notes (do each one, then set its status to "done" and write a short reply)\n\n${lines.join('\n')}\n` : ''}${o.md ? '\n' + o.md + '\n' : ''}\n## When you are done\n\nWrite your answer in project.json as "answer": {"request": "${id}", "text": "one or two short sentences for Aya", "did": [{"at": seconds or null, "what": "one change in plain words"}]} and set "updatedBy": "claude". If project.json says request.cancelled, stop and change nothing.\n\nRules: edit only project.json in this folder (see the aya-ai-editor skill). Never change or delete Aya's video files.\n`;
  await writeFile('AI_REQUEST.md', md); await writeFile('before-' + id + '.json', JSON.stringify(A.P), ai);
  try { const w = await readText('working.json', ai); if (w) await writeFile('working.json', JSON.stringify({ done: true }), ai); } catch (e) {}
  A.changed('send to AI'); await F.save(true); A.emit('sent', { id, text: o.text || '', at: o.at, notes: open.map(n => n.text), kind: o.kind });
  return open.length;
};
})();
