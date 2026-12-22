/* Aya Editor — projects.js: the list of all videos, older versions of each one, and the Projects window.
   The list lives in this browser (IndexedDB "aya-projects"); the videos themselves stay in their folders, or in browser storage when no folder was picked. */
(() => {
const A = window.A, $ = A.$, esc = A.esc, F = A.folder, KEEP = 25, EVERY = 5 * 60000;
let dbp = null;
const db = () => dbp || (dbp = new Promise((res, rej) => { const r = indexedDB.open('aya-projects', 1); r.onupgradeneeded = () => { r.result.createObjectStore('projects', { keyPath: 'id' }); r.result.createObjectStore('versions'); }; r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); dbp = null; }; res(r.result); }; r.onerror = () => { dbp = null; rej(r.error); }; }));
const run = async (store, mode, fn) => { const d = await db(); return new Promise((res, rej) => { const tx = d.transaction(store, mode), q = fn(tx.objectStore(store)); tx.oncomplete = () => res(q && q.result); tx.onerror = tx.onabort = () => rej(tx.error); }); };
const range = id => IDBKeyRange.bound([id, 1], [id, Infinity]);
const R = F.reg = {
  all: async () => (await run('projects', 'readonly', s => s.getAll()).catch(() => [])).sort((a, b) => b.updated - a.updated),
  get: id => run('projects', 'readonly', s => s.get(id)).catch(() => null),
  put: r => run('projects', 'readwrite', s => s.put(r)),
  find: async (dir, id) => { if (id) return R.get(id); for (const r of await R.all()) if (r.dir) { try { if (await r.dir.isSameEntry(dir)) return r; } catch (e) {} } return null; },
  /* the id in project.json, unless another folder already uses it (a copied folder must not share a card). A moved folder keeps its card. */
  freeId: async id => { const r = id && await R.get(id); if (!r) return id || A.uid(); if (!r.dir) return A.uid(); try { await r.dir.getFileHandle('project.json'); return A.uid(); } catch (e) { return e.name === 'NotFoundError' ? id : A.uid(); } },
  move: async (id, dir) => { const r = await R.get(id); if (r) await R.put({ ...r, dir, priv: false, folder: dir.name }); },
  latest: id => run('versions', 'readonly', s => s.get([id, 0])).then(v => v?.text).catch(() => null),
  versions: async id => { const k = await run('versions', 'readonly', s => s.getAllKeys(range(id))), v = await run('versions', 'readonly', s => s.getAll(range(id))); return v.map((x, i) => ({ ...x, when: k[i][1] })).reverse(); },
  keep: async (id, text, why = '') => {
    const L = await R.versions(id), body = t => t.replace(/"updated(By)?":"[^"]*",?/g, ''); if (L[0] && body(L[0].text) === body(text)) return;
    const p = JSON.parse(text); await run('versions', 'readwrite', s => { s.put({ text, why, cuts: p.cuts.length, caps: p.captions.length, layers: p.layers.length }, [id, Math.max(Date.now(), (L[0]?.when || 0) + 1)]); L.slice(KEEP - 1).forEach(v => s.delete([id, v.when])); });
  },
  update: async (id, text) => {
    if (id !== A.P.id) { await run('versions', 'readwrite', s => s.put({ text }, [id, 0])); return; }
    const old = await R.get(id) || { id, made: Date.now() }, r = { ...old, name: A.P.name, dir: F.private ? null : F.dir, priv: F.private, folder: F.name, updated: Date.now(), len: A.total(), kind: A.P.kind, pages: A.P.pages.length, car: A.carLook ? A.carLook() : null, clips: A.P.clips.length, seen: [...new Set([...(old.seen || []), ...A.P.clips.map(c => c.file), ...await names()])] };
    if (!F.shot || F.shot.id !== id || Date.now() - F.shot.at > 15000) { const t = shot(); if (t) { r.thumb = t; F.shot = { id, at: Date.now() }; } }
    await R.put(r); await run('versions', 'readwrite', s => s.put({ text }, [id, 0]));
    const last = (await R.versions(id))[0]; if (!last || Date.now() - last.when > EVERY) await R.keep(id, text);
  },
  remove: async r => { await run('projects', 'readwrite', s => s.delete(r.id)); await run('versions', 'readwrite', s => s.delete(IDBKeyRange.bound([r.id, 0], [r.id, Infinity]))); localStorage.removeItem('ayaEd.unsaved.' + r.id); if (r.priv) await F.dropDraft(r.id); }
};
const names = async () => { const out = []; if (F.dir && !F.private) try { for await (const [n, h] of F.dir.entries()) if (h.kind === 'file' && A.isVideo({ name: n })) out.push(n); } catch (e) {} return out; };
const shot = () => { if (A.P.kind === 'carousel') return A.carThumb ? A.carThumb() : ''; if (!A.P.clips.length || A.state.busy || !A.allReady()) return ''; try { const c = document.createElement('canvas'); c.width = 162; c.height = 288; c.getContext('2d').drawImage(A.cv, 0, 0, 162, 288); return c.toDataURL('image/jpeg', .7); } catch (e) { return ''; } };

/* a project that was only opened, not edited, gets its picture too */
let picT = null; A.on('clips', () => { clearTimeout(picT); picT = setTimeout(async () => { const id = F.id, r = id && !F.opening && await R.get(id); if (!r || r.thumb) return; const t = shot(); if (t && F.id === id) await R.put({ ...r, thumb: t }); }, 900); });

/* ---------- the Projects window ---------- */
const dlg = $('proj'), box = $('projList'); let list = [];
const ago = t => { const m = Math.round((Date.now() - t) / 60000); if (m < 1) return 'just now'; if (m < 60) return m + ' min ago'; const d = new Date(t), now = new Date(), h = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); if (d.toDateString() === now.toDateString()) return 'today, ' + h; if (d.toDateString() === new Date(now - 864e5).toDateString()) return 'yesterday, ' + h; return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' }) + ', ' + h; };
const draw = () => {
  const q = $('projQ').value.trim().toLowerCase(), L = list.filter(r => (r.name + ' ' + (r.folder || '')).toLowerCase().includes(q));
  box.innerHTML = L.length ? L.map((r, i) => `<article class="pc${r.id === F.id ? ' now' : ''}" data-id="${r.id}"><button class="op" data-a="open" aria-label="Open ${esc(r.name)}">${r.thumb ? `<img src="${r.thumb}" alt="">` : '<i>No preview yet</i>'}${r.kind === 'carousel' ? `<em>${r.pages || 0} page${r.pages === 1 ? '' : 's'}</em>` : r.len ? `<em>${A.fmt(r.len)}</em>` : ''}</button><b title="${esc(r.name)}">${esc(r.name)}</b><small>${r.id === F.id ? 'Open now' : r.updated ? 'Edited ' + ago(r.updated) : 'Not opened yet'}</small><small>${r.priv ? 'Saved in this browser' : 'Folder: ' + esc(r.folder || r.name)}</small><div><button data-a="vers">Older versions</button><button data-a="rm" aria-label="Remove ${esc(r.name)}">Remove</button></div></article>`).join('') : `<p class="hint">${q ? 'No project with that name.' : 'No projects yet. Drop your clips in the editor, or open a video folder. Every video you edit shows up here by itself.'}</p>`;
};
const refresh = async () => { list = await R.all(); draw(); };
A.showProjects = async () => { if (A.state.busy) A.stop(); $('projQ').value = ''; $('projVers').hidden = true; box.hidden = false; await F.flush(); await refresh(); $('projSave').hidden = !F.private; if (!dlg.open) dlg.showModal(); };
const wrap = fn => async (...a) => { try { await fn(...a); } catch (e) { if (e.name !== 'AbortError') A.emit('toast', e.message); } };
const openRec = async r => {
  if (r.id === F.id) { dlg.close(); return; }
  let dir = r.dir; try {
    if (r.priv) dir = await F.draftDir(r.id);
    else { if ((await dir.queryPermission?.({ mode: 'readwrite' })) !== 'granted' && (await dir.requestPermission({ mode: 'readwrite' })) !== 'granted') throw new Error('Allow the folder in Chrome to open this video.'); for await (const x of dir.keys()) break; }
  } catch (e) { throw e.name === 'NotFoundError' ? new Error(r.priv ? 'The browser data of this video was cleared, so it cannot be opened.' : `The folder "${r.folder}" was moved, renamed or deleted. Press Open video folder and pick it again.`) : e; }
  box.classList.add('wait'); try { await F.open(dir, { id: r.id, priv: r.priv }); dlg.close(); } finally { box.classList.remove('wait'); }
};
A.openProject = openRec;
box.addEventListener('click', wrap(async e => {
  const b = e.target.closest('[data-a]'), r = b && list.find(r => r.id === b.closest('.pc').dataset.id); if (!r) return;
  if (b.dataset.a === 'open') return openRec(r); if (b.dataset.a === 'vers') return versions(r);
  if (!b.dataset.sure) { b.dataset.sure = 1; b.classList.add('sure'); b.textContent = r.priv ? 'Delete this video for good?' : 'Remove from list? (files stay)'; setTimeout(() => { if (b.isConnected) draw(); }, 5000); return; }
  if (r.id === F.id) { if (r.priv) while (F.copying) await new Promise(r => setTimeout(r, 200)); await F.blank(); } await R.remove(r); await refresh();
}));
async function versions(r) {
  const L = await R.versions(r.id), v = $('projVers'); box.hidden = true; v.hidden = false;
  v.innerHTML = `<button id="vBack">← All projects</button><h3>${esc(r.name)}: older versions</h3><p class="hint">Saved by itself about every 5 minutes while you edit. Opening one does not lose what you have now: ⌘Z brings it back.</p>${L.length ? `<ul>${L.map((x, i) => `<li><span><b>${ago(x.when)}</b>${x.why ? ' · ' + esc(x.why) : ''}<br><small>${[[x.cuts, 'cut'], [x.caps, 'caption'], [x.layers, 'layer']].map(([n, w]) => n + ' ' + w + (n === 1 ? '' : 's')).join(', ')}</small></span><button data-i="${i}">Use this version</button></li>`).join('')}</ul>` : '<p>No older versions yet.</p>'}`;
  $('vBack').onclick = () => { v.hidden = true; box.hidden = false; };
  v.querySelectorAll('[data-i]').forEach(b => b.onclick = wrap(async () => { await openRec(r); await A.useVersion(L[+b.dataset.i]); dlg.close(); }));
}
A.useVersion = async v => { await R.keep(F.id, JSON.stringify(A.P), 'Before going back'); A.snap('older version', true); A.P = A.normalize({ ...JSON.parse(v.text), id: F.id, name: A.P.name }); await F.attach(); await A.loadExtrasFromFolder(); A.emit('project'); A.changed('older version'); A.emit('toast', 'This is your version from ' + ago(v.when) + '. ⌘Z brings the newer one back.'); };

/* find projects made before this list existed */
const findOld = async () => {
  const root = await showDirectoryPicker({ id: 'aya-find', mode: 'readwrite' }); A.emit('toast', 'Looking for projects…'); A.emit('toast', `Found ${await A.scanProjects(root)} new project(s) in "${root.name}".`); await refresh();
};
A.scanProjects = async root => {
  let n = 0; const look = async (d, deep) => {
    try { const f = await (await d.getFileHandle('project.json')).getFile(), p = JSON.parse(await f.text()); if (p.app === 'aya-editor' && !await R.find(d)) { const id = await R.freeId(p.id); await R.put({ id, name: p.name || d.name, dir: d, priv: false, folder: d.name, made: Date.now(), updated: +new Date(p.updated) || f.lastModified, clips: (p.clips || []).length, len: 0 }); n++; } return; } catch (e) {}
    if (deep < 3) for await (const [k, h] of d.entries()) if (h.kind === 'directory' && !/^[.]|^(node_modules|Library)$/.test(k)) await look(h, deep + 1);
  }; await look(root, 0); return n;
};

/* ---------- buttons ---------- */
$('bProjects').onclick = A.showProjects; $('projX').onclick = () => dlg.close(); $('projQ').oninput = draw;
$('projNew').onclick = wrap(async () => { if (await A.newProjectFlow()) dlg.close(); });
$('projOpen').onclick = wrap(async () => { await F.pick(); dlg.close(); });
$('projFind').onclick = wrap(findOld);
$('projSave').onclick = wrap(async () => { await F.toFolder(); await refresh(); $('projSave').hidden = true; A.emit('toast', 'Saved to the folder "' + F.name + '".'); });
const nm = $('projName'), showName = () => { nm.textContent = F.dir || A.P.clips.length || A.P.kind === 'carousel' ? A.P.name : 'New video'; nm.title = 'Click to rename' + (F.name ? ' (folder: ' + F.name + ')' : ''); $('saveState').textContent = ''; };
A.on('project', showName); A.on('named', showName);
nm.onclick = () => { if (nm.querySelector('input')) return; const i = document.createElement('input'); i.type = 'text'; i.value = A.P.name; i.maxLength = 80; i.setAttribute('aria-label', 'Project name'); nm.textContent = ''; nm.append(i); i.select(); let off = false; const end = ok => { if (off) return; off = true; const v = i.value.trim(), st = $('saveState').textContent; if (ok && v && v !== A.P.name) { A.snap('rename', true); A.P.name = v; A.changed('rename'); } showName(); $('saveState').textContent = st; }; i.onblur = () => end(true); i.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') end(true); if (e.key === 'Escape') { e.preventDefault(); end(false); } }; };
A.on('saving', () => { $('saveState').textContent = 'Saving…'; });
A.on('saved', () => { $('saveState').textContent = F.copying ? 'Saving…' : 'Saved ' + new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); });

/* ---------- when the app opens: show the projects, newest first ---------- */
(async () => {
  let L = await R.all(); const old = !L.length && await F.oldLast();
  if (old) { await R.put({ id: A.uid(), name: old.name, dir: old, priv: false, folder: old.name, made: Date.now(), updated: 0, clips: 0, len: 0 }); L = await R.all(); }
  if (L.length && !F.dir && !A.P.clips.length && location.hash !== '#standards') A.showProjects(); else if (!L.length && !F.dir && !A.P.clips.length && location.hash !== '#standards' && !navigator.webdriver && !A.quiet) A.newProjectFlow();
})().catch(e => console.warn('projects', e));
})();
