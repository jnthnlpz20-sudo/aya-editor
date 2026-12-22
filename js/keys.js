/* Aya Editor — keyboard shortcuts. ACT = everything a key can do, SETS = ready-made keys (the same choices as CapCut's two layouts), MY = what Aya changed.
   A key is written like "Cmd+Shift+B". Change them in More, Keyboard shortcuts. */
(() => {
const A = window.A, $ = A.$, esc = A.esc, store = A.store, vid = () => A.P.kind !== 'carousel';
/* id: [group, name, what it does, works while the AI is editing] */
const nudge = d => () => A.seek(Math.max(0, A.state.t + d));
const ACT = {
  play: ['Play', 'Play / pause', () => A.togglePlay(), 1], stop: ['Play', 'Stop', () => A.stop(), 1], playOn: ['Play', 'Play from here', () => A.state.busy || A.togglePlay(), 1], back: ['Play', 'Go back one second', nudge(-1), 1],
  prevF: ['Play', 'One frame back', nudge(-1 / 30), 1], nextF: ['Play', 'One frame forward', nudge(1 / 30), 1], prevS: ['Play', 'One second back', nudge(-1), 1], nextS: ['Play', 'One second forward', nudge(1), 1],
  prevC: ['Play', 'Go to the cut before', () => A.goCut(-1), 1], nextC: ['Play', 'Go to the next cut', () => A.goCut(1), 1], home: ['Play', 'Go to the start', () => A.seek(0), 1], end: ['Play', 'Go to the end', () => A.seek(A.total()), 1], full: ['Play', 'Full screen player', () => { const p = document.querySelector('.phone'); document.fullscreenElement ? document.exitFullscreen() : p.requestFullscreen().catch(() => {}); }, 1],
  split: ['Edit', 'Split', () => A.splitSel()], splitAll: ['Edit', 'Split everything at the playhead', () => A.splitAll()], trimL: ['Edit', 'Cut away the part before the playhead', () => A.trimTo('l')], trimR: ['Edit', 'Cut away the part after the playhead', () => A.trimTo('r')], del: ['Edit', 'Delete', () => A.deleteSel()],
  undo: ['Edit', 'Undo', () => A.undo()], redo: ['Edit', 'Redo', () => A.redo()], copy: ['Edit', 'Copy', () => A.copySel()], cut: ['Edit', 'Cut (copy and remove)', () => { if (A.copySel()) A.deleteSel(); }], paste: ['Edit', 'Paste at the playhead', () => A.paste()], dup: ['Edit', 'Duplicate', () => A.duplicate()], all: ['Edit', 'Pick everything', () => A.selectAll()],
  copyLook: ['Edit', 'Copy the look', () => A.copyLook()], pasteLook: ['Edit', 'Paste the look', () => A.pasteLook()], group: ['Edit', 'Group / ungroup', () => A.groupSel()], ungroup: ['Edit', 'Ungroup', () => { if (A.findSel()?.group) { A.sels = [A.sel]; A.groupSel(); } }], hide: ['Edit', 'Hide / show', () => A.hideSel()], link: ['Edit', 'Unlink / link the sound', () => A.linkKey()], freeze: ['Edit', 'Freeze the picture', () => A.freezeAt(A.state.t)], speed: ['Edit', 'Open speed', () => { const c = A.cutAt(A.state.t)?.cut; if (!c) return; if (A.sel?.type !== 'cut') A.select('cut', c.id); A.inspTab = 'speed'; A.renderInspector(); A.showRight('edit'); }], none: ['Edit', 'Pick nothing', () => A.select(null)],
  text: ['Add', 'Add text', () => A.addText()], note: ['Add', 'Add a note for the AI editor', () => A.openNote()], voice: ['Add', 'Say a note (press again to stop)', () => $('bVoice').click()], marker: ['Add', 'Marker on / off', () => A.addMark()], imp: ['Add', 'Import files', () => $('fileIn').click()],
  snap: ['Timeline', 'Snap on / off', () => { A.setSnap(!A.snapOn); A.emit('toast', 'Snap is ' + (A.snapOn ? 'on' : 'off')); }], zin: ['Timeline', 'Zoom in', () => A.zoomTl(1.35), 1], zout: ['Timeline', 'Zoom out', () => A.zoomTl(1 / 1.35), 1], fit: ['Timeline', 'See the whole video', () => $('tlFit').click(), 1], exp: ['Timeline', 'Open Export', () => A.openExport()]
};
const BASE = { play: 'Space', stop: 'K', playOn: 'L', back: 'J', prevF: 'Left', nextF: 'Right', prevS: 'Shift+Left', nextS: 'Shift+Right', prevC: 'Up', nextC: 'Down', home: 'Home', end: 'End', full: 'Cmd+Shift+F', trimL: 'Q', trimR: 'W', del: 'Backspace', undo: 'Cmd+Z', redo: 'Cmd+Shift+Z', copy: 'Cmd+C', cut: 'Cmd+X', paste: 'Cmd+V', dup: 'Cmd+D', all: 'Cmd+A', group: 'Cmd+G', ungroup: 'Cmd+Shift+G', freeze: 'F', speed: 'Cmd+R', link: 'Cmd+Shift+S', none: 'Escape', text: 'T', note: 'Shift+N', voice: 'Shift+V', marker: 'M', imp: 'Cmd+I' };
const SETS = {
  capcut: ['CapCut (default keys)', { ...BASE, split: 'Cmd+B', splitAll: 'Cmd+Shift+B', copyLook: 'Cmd+Shift+C', pasteLook: 'Cmd+Shift+V', hide: 'V', snap: 'N', zin: 'Cmd++', zout: 'Cmd+-', fit: 'Shift+Z', exp: 'Cmd+E' }],
  premiere: ['CapCut (Premiere keys)', { ...BASE, split: 'Cmd+K', splitAll: 'Cmd+Shift+K', copyLook: 'Cmd+Alt+C', pasteLook: 'Cmd+Alt+V', hide: 'Shift+E', snap: 'S', zin: '+', zout: '-', fit: 'Shift+Z', exp: 'Cmd+M' }],
  old: ['Aya Editor (the old keys)', { ...BASE, split: 'S', splitAll: 'Shift+S', copyLook: 'Cmd+Shift+C', pasteLook: 'Cmd+Shift+V', hide: 'H', snap: 'Shift+M', note: 'N', voice: 'V', zin: 'Cmd++', zout: 'Cmd+-', fit: 'Shift+Z', exp: 'Cmd+E' }]
};
/* Chrome keeps these for itself; a page never gets them */
const TAKEN = ['Cmd+W', 'Cmd+T', 'Cmd+N', 'Cmd+Q', 'Cmd+Shift+N', 'Cmd+Shift+T', 'Cmd+Shift+W', 'Cmd+H', 'Cmd+Tab', 'Cmd+Space'];
let MY = {}, map = {};
const load = () => { const s = store.get('keys', {}); MY = { set: SETS[s.set] ? s.set : 'capcut', own: s.own && typeof s.own === 'object' ? s.own : {} }; map = { ...SETS[MY.set][1], ...MY.own }; look = new Map(Object.entries(map).filter(([k, v]) => v && ACT[k]).map(([k, v]) => [v, k])); tips(); };
let look = new Map(); const save = () => { store.set('keys', MY); load(); };
A.keyOf = id => show(map[id]);
const show = k => k ? k.replace('Cmd+', '⌘').replace('Ctrl+', '⌃').replace('Alt+', '⌥').replace('Shift+', '⇧').replace('Left', '←').replace('Right', '→').replace('Up', '↑').replace('Down', '↓').replace('Backspace', '⌫').replace('Escape', 'Esc') : 'none';
const NAME = { ' ': 'Space', ArrowLeft: 'Left', ArrowRight: 'Right', ArrowUp: 'Up', ArrowDown: 'Down', Delete: 'Backspace', Esc: 'Escape' }, CODE = { Equal: '+', NumpadAdd: '+', Minus: '-', NumpadSubtract: '-', Backquote: '`', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', Space: 'Space' };
const keyName = e => { if (['Shift', 'Meta', 'Control', 'Alt', 'CapsLock', 'Dead'].includes(e.key) && !/^Key/.test(e.code)) return ''; const c = e.code || '', k = /^Key[A-Z]$/.test(c) ? c[3] : /^Digit\d$/.test(c) ? c[5] : CODE[c] || NAME[e.key] || (e.key.length === 1 ? e.key.toUpperCase() : e.key); return (e.metaKey || e.ctrlKey ? 'Cmd+' : '') + (e.altKey ? 'Alt+' : '') + (e.shiftKey && c !== 'Equal' ? 'Shift+' : '') + k; };
A.keyName = keyName;
const typing = e => { const t = e.target; return t.isContentEditable || (/INPUT|TEXTAREA|SELECT/.test(t.tagName) && t.type !== 'checkbox' && t.type !== 'range'); };
addEventListener('keydown', e => {
  if (waitFor || typing(e) || document.body.classList.contains('std') || $('noteBox').classList.contains('on') || $('modal').classList.contains('on') || !$('cover').hidden || document.querySelector('dialog[open]')) return;
  const n = keyName(e), id = look.get(n); if (!id) return;
  // keyboard users: Space and Enter still press the button or tab they moved to with Tab
  if (n === 'Space' && e.target.matches?.('button:focus-visible,[role=button]:focus-visible') && tabbed) return;
  if (!vid()) { if (['undo', 'redo'].includes(id)) { e.preventDefault(); if (!A.locked) ACT[id][2](); } else if (A.carKey) A.carKey(id, e); return; }
  if (id === 'copy' && !A.sels.length) return;
  e.preventDefault(); if (A.locked && !ACT[id][3]) { A.emit('blocked'); return; } if (e.repeat && !['prevF', 'nextF', 'prevS', 'nextS', 'zin', 'zout', 'undo', 'redo', 'prevC', 'nextC'].includes(id)) return; ACT[id][2]();
});
let tabbed = false; addEventListener('keydown', e => { if (e.key === 'Tab') tabbed = true; }, true); addEventListener('pointerdown', () => { tabbed = false; }, true);
/* the keys show on the buttons */
const TIP = { bUndo: ['Undo', 'undo'], bRedo: ['Redo', 'redo'], bSplit: ['Split at the playhead', 'split'], bTrimL: ['Cut away the part before the playhead', 'trimL'], bTrimR: ['Cut away the part after the playhead', 'trimR'], bDel: ['Delete', 'del'], bFrz: ['Freeze the picture', 'freeze'], bNote: ['Add a note here for the AI editor', 'note'], bLink: ['Unlink the sound from the picture, or link it again', 'link'], bVoice: ['Say a note for the AI editor', 'voice'], bSnap: ['Snap: things jump to the edges of other things', 'snap'], tlFit: ['See the whole video', 'fit'], bPlay: ['Play / pause', 'play'], bExpMenu: ['Export', 'exp'] };
const tips = () => { for (const [i, [t, k]] of Object.entries(TIP)) $(i).title = t + (map[k] ? ` (${show(map[k])})` : ''); };

/* ---------- things only keys do ---------- */
A.selectAll = () => { A.sels = [...A.P.cuts.map(o => ['cut', o]), ...A.P.layers.map(o => ['layer', o]), ...A.P.audios.map(o => ['aud', o]), ...A.P.sfx.map(o => ['sfx', o])].filter(([t, o]) => !A.isLocked(t, o)).map(([type, o]) => ({ type, id: o.id })); A.renderTimeline(); A.renderInspector(); };
const splitObj = (type, o, t) => { if (t - o.start < .1 || o.end - t < .1 || A.isLocked(type, o)) return null; const b = JSON.parse(JSON.stringify(o)); b.id = A.uid(); delete b.role; b.start = +t.toFixed(3); if ('in' in o) b.in = +((o.in || 0) + (t - o.start) * (+o.speed || 1)).toFixed(3); if (o.fadeOut) o.fadeOut = 0; if (b.fadeIn) b.fadeIn = 0; if (b.sfx) b.sfx = 'none'; if (o.keys?.length) { b.keys = o.keys.map(k => ({ ...k, t: +(k.t - (t - o.start)).toFixed(3) })); } o.end = +t.toFixed(3); A.P[type === 'aud' ? 'audios' : 'layers'].push(b); return b; };
A.splitSel = () => { const o = A.findSel(), k = A.sel?.type, t = A.state.t; if (!o || (k !== 'layer' && k !== 'aud')) { A.splitAt(t); return; } if (t <= o.start || t >= o.end) { A.splitAt(t); return; } if (A.isLocked(k, o)) return A.lockedMsg(); if (t - o.start < .1 || o.end - t < .1) return; A.snap('split', true); const b = splitObj(k, o, t); A.changed('split'); if (b) A.select(k, b.id); A.redraw(); };
A.splitAll = () => { const t = A.state.t; A.splitAt(t); A.P.layers.filter(l => l.start < t && l.end > t).forEach(l => splitObj('layer', l, t)); A.P.audios.filter(l => l.start < t && l.end > t).forEach(l => splitObj('aud', l, t)); A.changed('split'); A.redraw(); };
$('bSplit').onclick = A.splitSel;

/* ---------- the window where she changes them ---------- */
let waitFor = '', msg = '';
const draw = () => {
  const dup = k => Object.entries(map).filter(([, v]) => v === k && v).length > 1;
  A.openDlg(`<h2>Keyboard shortcuts</h2><p class="hint">Start with the keys you know, then change any key: click it and press the new one.</p><label for="kSet">Keys to start with</label><select id="kSet">${Object.entries(SETS).map(([k, [n]]) => `<option value="${k}"${MY.set === k ? ' selected' : ''}>${n}</option>`).join('')}</select><p class="hint" id="kMsg" role="status" style="min-height:18px;color:#7fd8cd">${esc(msg)}</p>
  <div class="kt">${[...new Set(Object.values(ACT).map(x => x[0]))].map(g => `<h3>${g}</h3>` + Object.entries(ACT).filter(([, x]) => x[0] === g).map(([id, x]) => `<div><span>${esc(x[1])}</span>${MY.own[id] !== undefined ? `<button class="rs" data-rs="${id}">Reset</button>` : '<span></span>'}<button class="ky${waitFor === id ? ' w' : ''}" data-ky="${id}" aria-label="${esc(x[1])}: ${show(map[id])}. Press to change">${waitFor === id ? 'Press a key…' : show(map[id]) + (dup(map[id]) ? ' !' : '')}</button></div>`).join('')).join('')}</div>
  <div class="ft"><button id="kAll">Reset all</button><span class="sp"></span><button id="kOk" class="go">Done</button></div>`);
  $('kSet').onchange = e => { MY = { set: e.target.value, own: {} }; msg = 'You are using: ' + SETS[MY.set][0]; waitFor = ''; save(); redraw(); }; $('kAll').onclick = () => { MY.own = {}; msg = 'All keys are back to the start.'; save(); redraw(); }; $('kOk').onclick = () => A.dlg.close();
};
const redraw = () => { const y = A.dlg.scrollTop; draw(); A.dlg.scrollTop = y; if (waitFor) A.dlg.querySelector(`[data-ky="${waitFor}"]`)?.focus(); };
A.showKeys = () => {
  waitFor = msg = ''; draw(); A.dlg.onchange = null;
  A.dlg.onclick = e => { const d = e.target.dataset; if (d.ky) { waitFor = waitFor === d.ky ? '' : d.ky; msg = waitFor ? 'Press the new key. Esc = cancel, ⌫ = no key.' : ''; redraw(); } if (d.rs) { delete MY.own[d.rs]; msg = 'Back to the start key.'; save(); redraw(); } };
  A.dlg.onclose = () => { waitFor = ''; A.dlg.onclick = A.dlg.onclose = null; };
};
addEventListener('keydown', e => {
  if (!waitFor) return; e.preventDefault(); e.stopPropagation(); const n = keyName(e); if (!n) return; const id = waitFor;
  if (n === 'Escape') { waitFor = ''; msg = ''; redraw(); return; } if (n === 'Backspace') { MY.own[id] = id === 'del' ? 'Backspace' : ''; msg = id === 'del' ? '' : 'This one has no key now.'; waitFor = ''; save(); redraw(); return; }
  if (TAKEN.includes(n)) { msg = `Chrome uses ${show(n)} itself, so it cannot be used here. Press another one.`; redraw(); return; }
  const o = look.get(n); MY.own[id] = n; msg = `${ACT[id][1]}: ${show(n)}`; if (o && o !== id) { MY.own[o] = ''; msg += `. "${ACT[o][1]}" had this key, so it has none now.`; } waitFor = ''; save(); redraw();
}, true);
$('mKeys').onclick = A.showKeys; A.on('keys', load); load(); A.ACT = ACT; A.KEYSETS = SETS;
})();
