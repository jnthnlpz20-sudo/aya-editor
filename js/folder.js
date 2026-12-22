/* Aya Auto Editor — project folder on Aya's Mac (File System Access API).
   One folder per video: her clips + project.json + exports/ + ai/ (note snapshots for Claude). */
(() => {
const A = window.A;
const F = A.folder = { dir: null, name: '', lastText: '', lastMod: 0, saving: false, timer: null, supported: 'showDirectoryPicker' in window };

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
F.reopenLast = async () => {
  const dir = await idbGet('last'); if (!dir) return false;
  const ok = (await dir.queryPermission({ mode: 'readwrite' })) === 'granted' || (await dir.requestPermission({ mode: 'readwrite' })) === 'granted';
  if (!ok) return false; await F.open(dir); return true;
};
F.lastName = async () => { const d = await idbGet('last'); return d ? d.name : ''; };

async function listVideos() { const out = []; for await (const [name, h] of F.dir.entries()) if (h.kind === 'file' && A.isVideo({ name })) out.push(h); return out.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })); }
async function attachAll() {
  for (const c of A.P.clips) {
    if (A.media[c.id]?.file && A.media[c.id].file.name === c.file) continue;
    try { const fh = await F.dir.getFileHandle(c.file); await A.attachFile(c, await fh.getFile()); } catch (e) { A.media[c.id] = { missing: true }; }
  }
  if (A.P.audio.musicFile && (!A.music || A.music.file.name !== A.P.audio.musicFile)) { try { const fh = await F.dir.getFileHandle(A.P.audio.musicFile); const file = await fh.getFile(); A.setMusic(file); } catch (e) {} }
  A.emit('clips');
}
F.open = async dir => {
  F.dir = dir; F.name = dir.name;
  const pj = await readText('project.json');
  Object.values(A.media).forEach(m => m.el && m.el.remove()); for (const k in A.media) delete A.media[k];
  if (pj) {
    A.P = A.normalize(JSON.parse(pj.text)); F.lastText = pj.text; F.lastMod = pj.mod;
    await attachAll(); await A.loadExtrasFromFolder();
    // new videos dropped into the folder since last time
    const known = new Set(A.P.clips.map(c => c.file)), fresh = (await listVideos()).filter(h => !known.has(h.name));
    if (fresh.length) await A.addFiles(await Promise.all(fresh.map(h => h.getFile())));
  } else {
    A.P = A.newProject(dir.name);
    const vids = await listVideos();
    await A.addFiles(await Promise.all(vids.map(h => h.getFile())));
    await F.save(true);
  }
  A.emit('project'); A.changed('open', true);
  F.watch();
};
F.copyIntoFolder = async files => { if (!F.dir) return; for (const f of files) { try { await F.dir.getFileHandle(f.name); } catch (e) { await writeFile(f.name, f); } } };

F.save = async now => {
  if (!F.dir) return;
  clearTimeout(F.timer);
  const go = async () => { if (F.saving) { F.timer = setTimeout(go, 300); return; } F.saving = true; try { const text = JSON.stringify(A.P, null, 1); if (text !== F.lastText) { F.lastMod = await writeFile('project.json', text); F.lastText = text; A.emit('saved'); } } catch (e) { A.emit('toast', 'Could not save to the folder: ' + e.message); } finally { F.saving = false; } };
  if (now) return go(); F.timer = setTimeout(go, 700);
};
A.on('dirty', () => F.save());

/* watch project.json: when Claude edits it, load the changes */
F.watch = () => {
  clearInterval(F.poll);
  F.poll = setInterval(async () => {
    if (!F.dir || F.saving || A.state.busy) return;
    const pj = await readText('project.json'); if (!pj || pj.mod === F.lastMod) return;
    F.lastMod = pj.mod; if (pj.text === F.lastText) return;
    let p; try { p = A.normalize(JSON.parse(pj.text)); } catch (e) { A.emit('toast', 'project.json was changed but has an error. Ask Claude to fix it.'); return; }
    const byClaude = p.updatedBy === 'claude';
    A.snap('outside change', true); A.P = p; F.lastText = pj.text;
    await attachAll(); await A.loadExtrasFromFolder(); A.emit('project'); A.changed('outside', true);
    const last = p.log[p.log.length - 1];
    A.emit('toast', (byClaude ? 'Claude updated your edit' : 'Project updated') + (last ? ': ' + last.what : '') + '. Press ⌘Z to undo.');
    A.emit('claude', p);
  }, 2000);
};

/* exports go straight into the folder */
F.saveExport = async (name, blob) => { const d = await sub('exports'); await writeFile(name, blob, d); return 'exports/' + name; };

/* ---------- Send to AI editor ---------- */
F.sendToAI = async () => {
  if (!F.dir) throw new Error('Choose a project folder first.');
  const open = A.P.notes.filter(n => n.status === 'open' || n.status === 'question');
  if (!open.length) throw new Error('No notes to send. Press N on the timeline to add one.');
  A.snap('send to AI', true);
  const ai = await sub('ai');
  const lines = [];
  for (const n of open) {
    n.status = 'sent';
    try { await A.seek(n.at); const blob = await new Promise(r => A.cv.toBlob(r, 'image/jpeg', .8)); await writeFile('note-' + n.id + '.jpg', blob, ai); n.image = 'ai/note-' + n.id + '.jpg'; } catch (e) {}
    const info = A.cutAt(n.at), cap = info && A.capAt(info.cut.clip, info.src), lay = A.visibleLayers(n.at).map(l => l.type === 'card' ? 'card "' + l.title + '"' : '"' + l.text + '"');
    lines.push(`- [${n.id}] at ${A.fmtT(n.at)} — "${n.text}"\n  on screen: clip ${info ? A.P.clips.find(c => c.id === info.cut.clip)?.file : '-'} (cut ${info ? info.cut.id : '-'})${cap ? `, caption "${cap.t}"` : ''}${lay.length ? ', text ' + lay.join(', ') : ''}\n  picture: ${n.image || '(none)'}`);
  }
  A.P.request = { id: A.uid(), at: new Date().toISOString(), notes: open.map(n => n.id) };
  A.addLog('Sent ' + open.length + ' note(s) to the AI editor');
  const md = `# Aya AI Editor request\n\nProject: ${A.P.name}\nSent: ${new Date().toLocaleString()}\nVideo length: ${A.fmtT(A.total())}\n\n## Notes (do each one, then set its status to "done" and write a short reply)\n\n${lines.join('\n')}\n\nRules: edit only project.json in this folder (see the aya-ai-editor skill). Never change or delete Aya's video files.\n`;
  await writeFile('AI_REQUEST.md', md);
  A.changed('send to AI'); await F.save(true);
  return open.length;
};
})();
