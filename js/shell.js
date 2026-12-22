/* Aya Editor — the frame around the editor: left tabs with their lists, menus, right tabs, icons on buttons,
   "What do you want to make?". The things themselves live in the other files. */
(() => {
const A = window.A, $ = A.$, esc = A.esc, store = A.store, lm = $('lm'), subs = $('subs');

/* ---------- icons ---------- */
for (const [id, ic] of Object.entries({ bUndo: 'undo', bRedo: 'redo', bSplit: 'split', bTrimL: 'triml', bTrimR: 'trimr', bDel: 'del', bFrz: 'freeze', bMir: 'mirror', bCrop: 'crop', bNote: 'note', bVoice: 'mic', bSnap: 'snap', chatMic: 'mic' })) $(id).innerHTML = A.icon(ic, id === 'chatMic' ? 14 : 18);
$('bTrimL').onclick = () => A.trimTo('l'); $('bTrimR').onclick = () => A.trimTo('r'); $('bFrz').onclick = () => A.freezeAt(A.state.t); $('bMir').onclick = A.mirrorAt; $('bCrop').onclick = A.cropAt; $('bNote2').onclick = () => A.openNote();

/* ---------- left tabs ---------- */
const TABS = [['media', 'Media'], ['audio', 'Audio'], ['text', 'Text'], ['stickers', 'Stickers'], ['effects', 'Effects'], ['transitions', 'Transitions'], ['captions', 'Captions'], ['filters', 'Filters'], ['ai', 'AI edit']];
$('ltabs').innerHTML = TABS.map(([k, n]) => `<button role="tab" data-tab="${k}" aria-selected="false">${A.icon(k, 20)}<span>${n}</span></button>`).join('');
const secs = [...lm.querySelectorAll('section')], last = {}; let cur = '', sub = '';
secs.filter(s => s.dataset.grid).forEach(s => { s.insertAdjacentHTML('beforeend', '<input type="text" class="gq" placeholder="Search" aria-label="Search" style="margin-bottom:10px"><div class="gb"></div>'); });
A.showTab = (tab, want) => {
  cur = tab; const mine = secs.filter(s => s.dataset.tab === tab), grid = mine.find(s => s.dataset.grid), plain = mine.filter(s => s.dataset.sub);
  $('ltabs').querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === tab));
  const G = grid ? GRID[tab] : null, L = [...(G ? [['all', 'All'], ['fav', 'Favorites'], ...Object.entries(G.groups())] : []), ...plain.map(s => [s.dataset.sub, s.dataset.n])];
  sub = L.some(x => x[0] === (want || last[tab])) ? want || last[tab] : L[0]?.[0] || ''; last[tab] = sub; subs.style.display = L.length > 1 ? '' : 'none';
  subs.innerHTML = L.map(([k, n]) => `<button role="tab" data-sub="${k}" aria-selected="${k === sub}">${esc(n)}</button>`).join('');
  const pl = plain.find(s => s.dataset.sub === sub); secs.forEach(s => s.hidden = pl ? s !== pl : s !== grid); lm.scrollTop = 0;
  if (!pl && grid) fill(grid, tab); else tiles = [];
  if (pl?.dataset.go === 'sound') { A.wholeTab = 'sound'; A.select(null); showRight('edit'); pl.innerHTML = '<h3>Volume</h3><p class="hint">The volume of your voice and the music, noise cleaning and "lower the music while someone is talking" are on the right side now.</p>'; }
  A.emit('tab', tab, sub);
};
$('ltabs').onclick = e => { const b = e.target.closest('button'); if (b) A.showTab(b.dataset.tab); };
subs.onclick = e => { const b = e.target.closest('button'); if (b) A.showTab(cur, b.dataset.sub); };

/* ---------- lists with moving samples ---------- */
let tiles = [], opt = null, raf = 0, t0 = performance.now(), tick0 = 0, seq = 0, picAt = -1;
const nearCut = t => { const L = A.timeline().slice(1); if (!L.length) return null; const s = A.sel?.type === 'cut' && L.find(s => s.cut.id === A.sel.id); return t == null && s ? s.cut : L.reduce((a, b) => Math.abs(b.start - (t ?? A.state.t)) < Math.abs(a.start - (t ?? A.state.t)) ? b : a).cut; };
const need = () => { if (A.P.cuts.length) return false; A.emit('toast', 'Put a clip on the timeline first.'); return true; };
const at = async (t, fn) => { A.sels = []; if (t != null) await A.seek(t); fn(); };
const GRID = {
  stickers: { groups: () => A.STICKER_GROUPS, opt: () => A.optSticker('', null), add: (id, t) => at(t, () => A.addSticker(id)), four: 1 },
  effects: { groups: () => A.FX_GROUPS, opt: () => A.optEffect('', null), add: (id, t) => t != null ? at(t, () => A.addEffect(id)) : A.addEffect(id) },
  filters: { groups: () => A.LOOK_GROUPS, opt: () => A.optLook('', null, {}), add: (id, t) => t != null ? at(t, () => A.addFilter(id)) : A.addFilter(id) },
  transitions: { groups: () => A.TRANS_GROUPS, opt: async () => { const c = nearCut(); return c ? { ...await A.optTrans(c), cut: c } : null; }, add: (id, t) => { const c = nearCut(t); if (!c) return; if (A.row('video').lock) return A.lockedMsg(); A.select('cut', c.id); A.inspTab = 'anim'; A.setTrans(id); A.renderInspector(); const s = A.timeline().find(s => s.cut === c); if (s && !A.state.busy) A.playTo(Math.max(0, s.start - .8), Math.min(A.total(), s.start + .8)).then(() => A.seek(s.start)); } }
};
async function fill(sec, tab) {
  const my = ++seq, box = sec.querySelector('.gb'), q = sec.querySelector('.gq').value.trim().toLowerCase(), o = opt && opt.tab === tab && picAt === A.state.t && tab !== 'transitions' ? opt : await GRID[tab].opt(); if (my !== seq || cur !== tab) return; picAt = A.state.t;
  if (!o) { opt = null; tiles = []; box.innerHTML = '<p class="hint">Transitions go between two clips. Add a second clip, or split your clip first (the split button is above the timeline).</p>'; return; }
  opt = o; o.tab = tab; const fv = store.get('fav_' + o.key, []), G = o.groups, now = o.cut?.trans;
  const L = o.items.filter(x => q ? (x.n + ' ' + (x.k || '') + ' ' + (G[x.g] || '')).toLowerCase().includes(q) : sub === 'all' ? true : sub === 'fav' ? fv.includes(x.id) : x.g === sub);
  if (tab === 'transitions' && !q) L.unshift({ id: '', n: 'None' });
  box.innerHTML = L.length ? `<div class="gt${GRID[tab].four ? ' s4' : ''}">${L.map(x => `<div class="w"><button type="button" class="ti" data-id="${esc(x.id)}" title="${esc(x.n)}"${tab === 'transitions' ? ` aria-pressed="${(now || '') === x.id}"` : ''}><canvas width="${o.w}" height="${o.h}"></canvas><b>${esc(x.n)}</b></button>${x.id ? `<button type="button" class="fv" data-fav="${esc(x.id)}" aria-pressed="${fv.includes(x.id)}" aria-label="Favorite: ${esc(x.n)}">${fv.includes(x.id) ? '★' : '☆'}</button>` : ''}${x.del ? `<button type="button" class="fv dl" data-del="${esc(x.id)}" aria-label="Delete the preset ${esc(x.n)}">✕</button>` : ''}</div>`).join('')}</div>`
    : `<p class="hint">${q ? 'Nothing found. Try another word.' : sub === 'fav' ? 'Nothing here yet. Press the star on something you like.' : 'No presets yet. Click a filter on the timeline, change it, then press Save as my preset.'}</p>`;
  const by = new Map(L.map(x => [x.id, x])); tiles = [...box.querySelectorAll('canvas')].map(c => ({ c, g: c.getContext('2d'), x: by.get(c.parentNode.dataset.id), n: 0 })); A.loadFonts(); if (!raf) raf = requestAnimationFrame(tick);
}
function tick(now) {
  if (!tiles.length) { raf = 0; return; } raf = requestAnimationFrame(tick); if (now - tick0 < 45 || document.hidden || !opt) return; tick0 = now;
  const quiet = A.state.busy || A.locked || document.querySelector('dialog[open]'), b = lm.getBoundingClientRect(), t = (now - t0) / 1000 + .9;   // samples rest while the video plays
  for (const q of tiles) { if (quiet && q.n) continue; const r = q.c.getBoundingClientRect(); if (!r.width || r.bottom < b.top || r.top > b.bottom) continue; q.n++; q.g.setTransform(1, 0, 0, 1, 0, 0); q.g.clearRect(0, 0, opt.w, opt.h); q.g.save(); try { opt.draw(q.g, q.x, t); } catch (e) {} q.g.restore(); }
}
const again = () => { const s = secs.find(s => !s.hidden && s.dataset.grid); if (s) fill(s, cur); };
lm.addEventListener('input', e => { if (e.target.classList.contains('gq')) again(); });
lm.addEventListener('click', e => {
  const f = e.target.closest('[data-fav]'), d = e.target.closest('[data-del]'), b = e.target.closest('.ti'); if (f) { const k = 'fav_' + opt.key, L = store.get(k, []), id = f.dataset.fav; store.set(k, L.includes(id) ? L.filter(x => x !== id) : [...L, id]); again(); return; }
  if (d) { opt.drop(d.dataset.del); opt = null; again(); return; }
  if (b && b.closest('.gb')) { if (need()) return; const p = GRID[cur].add(b.dataset.id); if (cur === 'transitions') Promise.resolve(p).then(again); }
});
lm.addEventListener('pointerdown', e => {
  const b = e.target.closest('.gb .ti'), c = e.target.closest('#clips .cd'), t = e.target.closest('#txtG .ti'), s = e.target.closest('#sfxL>div'); if (e.target.closest('.fv,.mo,.ad') || !A.P.cuts.length && !c) return;
  if (b) { const id = b.dataset.id, tab = cur; if (id) A.dragFrom(e, b.textContent, t => GRID[tab].add(id, t)); }
  else if (t) A.dragFrom(e, 'Text', x => at(x, () => addLook(t.dataset.id)));
  else if (s) A.dragFrom(e, s.dataset.n, x => at(x, () => A.addSfx(s.dataset.id)));
  else if (c) { const id = c.dataset.id, k = c.dataset.kind; A.dragFrom(e, c.title, (x, on, ev) => k === 'clip' ? A.dropClip(id, x, on, ev) : A.dropExtra(id, x, on, ev), k !== 'audio' && A.P.cuts.length, true); }
});
/* the samples show the picture at the playhead: refresh them when it moves to another place */
let seekT = 0; A.on('time', () => { if (A.state.busy || !tiles.length || A.locked) return; clearTimeout(seekT); seekT = setTimeout(() => { if (!A.state.busy && Math.abs(A.state.t - picAt) > .4 && !lm.matches(':hover')) again(); }, 900); });
A.on('project', () => { opt = null; if (cur) A.showTab(cur, sub); });
A.on('change', w => { if (cur === 'transitions' && w === 'transition') again(); });

/* ---------- text looks, sounds, music, captions ---------- */
const addLook = id => { A.addText(); const l = A.findSel(); if (l) { l.style = id; A.changed('add text'); A.renderInspector(); A.redraw(); } };
const drawLooks = () => { $('txtG').innerHTML = Object.entries(A.STY).filter(([k]) => k !== 'copied' && k !== 'copiedHook').map(([k, x]) => `<div class="w"><button type="button" class="ti" data-id="${k}" title="${esc(x.n)}"><canvas width="240" height="130"></canvas><b>${esc(x.n)}</b></button></div>`).join(''); $('txtG').querySelectorAll('.ti').forEach(b => { const g = b.querySelector('canvas').getContext('2d'); g.fillStyle = '#3f4a56'; g.fillRect(0, 0, 240, 130); A.styled(g, 'Your text', 34, 120, 65, 220, b.dataset.id, { prog: .55, dur: 1 }); }); };
$('txtG').onclick = e => { const b = e.target.closest('.ti'); if (b && !need()) addLook(b.dataset.id); };
$('sfxL').innerHTML = Object.entries(A.SFX_NAMES).map(([k, n]) => `<div data-id="${k}" data-n="${esc(n)}"><button data-p="${k}" aria-label="Hear ${esc(n)}">▶</button><span>${esc(n)}</span><button data-add="${k}" aria-label="Add ${esc(n)}">+</button></div>`).join('');
$('sfxL').onclick = e => { const d = e.target.dataset; if (d.p) A.previewSfx(d.p); if (d.add && !need()) A.addSfx(d.add); };
const music = () => { const f = A.P.audio.musicFile; $('musName').textContent = f ? (A.music ? 'Now playing under your video: ' : 'Missing from the folder: ') + f : 'It plays under the whole video, on repeat.'; $('musOff').hidden = !f; };
$('musOff').onclick = () => { A.snap('music', true); if (A.music?.el) { A.music.el.pause(); A.music.el.remove(); } A.setMusic(null); A.renderInspector(); A.emit('toast', 'Music removed. The file stays in your folder.'); };
const caps = () => {
  if (cur !== 'captions' || sub !== 'words' || $('capL').contains(document.activeElement)) return;
  const L = A.P.captions.map(c => ({ c, p: A.srcPieces(c.clip, c.a, c.z)[0] })).filter(x => x.p).sort((a, b) => a.p.start - b.p.start);
  $('capL').innerHTML = L.length ? L.map(({ c, p }) => `<div data-id="${c.id}" style="grid-template-columns:auto 1fr"><button data-t="${p.start}">${A.fmtT(p.start)}</button><input type="text" value="${esc(c.t)}" aria-label="Caption at ${A.fmtT(p.start)}"></div>`).join('') : '<p class="hint">No captions yet. Press Redo captions, or Make my edit in AI edit.</p>';
};
$('capL').onclick = e => { if (e.target.dataset.t) A.seek(+e.target.dataset.t + .05); };
$('capL').addEventListener('change', e => { const c = A.P.captions.find(c => c.id === e.target.closest('[data-id]')?.dataset.id); if (!c || c.t === e.target.value) return; A.snap('caption', true); c.t = e.target.value; A.changed('caption'); A.redraw(); });
let ct = 0; A.on('change', () => { music(); clearTimeout(ct); ct = setTimeout(caps, 250); }); A.on('project', () => { music(); caps(); }); A.on('tab', (t, s) => { if (t === 'text' && s === 'add' && !$('txtG').children.length) A.loadFonts().then(drawLooks); caps(); }); music();

/* ---------- right side ---------- */
function showRight(k) { const chat = k === 'chat'; $('insp').hidden = chat; $('chat').hidden = !chat; $('rtEdit').setAttribute('aria-selected', !chat); $('rtChat').setAttribute('aria-selected', chat); A.emit('right', k); }
A.showRight = showRight; $('rtEdit').onclick = () => showRight('edit'); $('rtChat').onclick = () => showRight('chat');
A.on('select', t => { if (t) showRight('edit'); });
A.on('inspect', (o, t, many) => { $('rtEdit').textContent = many ? A.sels.length + ' picked' : !o ? 'Whole video' : 'Edit this ' + (t === 'cut' ? 'clip' : t === 'cap' ? 'caption' : t === 'layer' ? (o.type === 'media' ? (o.kind === 'image' ? 'photo' : 'video') : o.type) : t === 'aud' || t === 'sfx' ? 'sound' : 'note'); });
$('bCheck').addEventListener('click', () => showRight('edit'));

/* ---------- menus ---------- */
const menus = [['bMore', 'moreMenu'], ['bExpMenu', 'expMenu']], close = () => menus.forEach(([b, m]) => { $(m).hidden = true; $(b).setAttribute('aria-expanded', false); });
menus.forEach(([b, m]) => $(b).addEventListener('click', e => { e.stopPropagation(); const open = $(m).hidden; close(); if (open && !(b === 'bExpMenu' && A.P.kind === 'carousel')) { $(m).hidden = false; $(b).setAttribute('aria-expanded', true); } }));
A.closeMenus = close; A.openExport = () => { if ($('expMenu').hidden) $('bExpMenu').click(); };
document.addEventListener('pointerdown', e => { if (!e.target.closest('.menu,#bMore,#bExpMenu') && !A.exporting) close(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
$('moreMenu').addEventListener('click', e => { if (e.target.closest('.it')) close(); });
const std = id => { A.showStd(true); $(id).closest('.pane').scrollIntoView({ block: 'start' }); };
$('mUpd').onclick = () => std('bCheckUpd'); $('mBk').onclick = () => std('bkCopy'); $('mVer').textContent = 'v' + A.VERSION;
document.querySelectorAll('.segd').forEach(s => { const d = document.createElement('span'); d.className = 'seg'; d.innerHTML = [...s.options].map(o => `<button type="button" data-v="${o.value}">${esc(o.text)}</button>`).join(''); s.after(d); s.style.display = 'none'; const show = () => d.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === s.value)); d.onclick = e => { const v = e.target.dataset.v; if (!v) return; s.value = v; s.dispatchEvent(new Event('input')); s.dispatchEvent(new Event('change')); show(); }; A.on('project', show); A.on('change', show); show(); });
/* the export runs from the menu: keep the button honest */
A.on('say', t => { $('bExpMenu').textContent = /^Exporting…/.test(t) ? t : 'Export ▾'; }); 

/* ---------- a new project: video or carousel ---------- */
const dlg = $('dlg'); A.dlg = dlg; dlg.addEventListener('keydown', e => e.stopPropagation());
A.openDlg = html => { dlg.innerHTML = html; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; };
A.askKind = () => new Promise(res => {
  A.openDlg(`<h2>What do you want to make?</h2><p class="hint">You can always start another one from Projects.</p><div class="two"><button data-k="video"><svg width="80" height="110" viewBox="0 0 80 110"><rect x="8" y="4" width="64" height="102" rx="9" fill="#3a3a41"/><circle cx="40" cy="55" r="17" fill="#dd1a50"/><path d="M35 46l14 9-14 9z" fill="#fff"/></svg><b>Video</b><span>Clips, captions, music and effects.<br>Exports one MP4.</span></button><button data-k="carousel"><svg width="150" height="110" viewBox="0 0 150 110"><rect x="4" y="18" width="46" height="76" rx="6" fill="#3a3a41"/><rect x="100" y="18" width="46" height="76" rx="6" fill="#3a3a41"/><rect x="43" y="4" width="64" height="102" rx="8" fill="#f2c94c"/><path d="M54 62h42M54 74h30" stroke="#222" stroke-width="7" stroke-linecap="round"/></svg><b>Carousel</b><span>Photos and text only. People swipe.<br>Exports one image per page.</span></button></div>`);
  const done = k => { dlg.onclose = null; dlg.onclick = null; if (dlg.open) dlg.close(); res(k); };
  dlg.onclose = () => done(''); dlg.onclick = e => { const b = e.target.closest('[data-k]'); if (b) done(b.dataset.k); };
});
A.newProjectFlow = async () => { const k = await A.askKind(); if (!k) return false; while (A.folder.copying) await new Promise(r => setTimeout(r, 200)); await A.folder.blank(); if (k === 'carousel') { A.P.kind = 'carousel'; A.P.name = 'Carousel ' + new Date().toLocaleString('en-US', { month: 'short', day: 'numeric' }); A.emit('project'); } else { A.showTab('media'); A.emit('toast', 'New video. Import your clips on the left. It saves by itself.'); } return true; };
A.on('project', () => { const c = A.P.kind === 'carousel'; document.body.classList.toggle('car', c); $('kind').hidden = !c; $('bFolder').textContent = c ? 'Open folder' : 'Open video folder'; $('bWrap').title = 'Save what the AI should remember from this ' + (c ? 'carousel' : 'video'); if (!c) $('bExpMenu').textContent = 'Export ▾'; });
A.showTab('media', 'project');
})();
