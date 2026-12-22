/* Aya Auto Editor — layered timeline (every graphic on its own layer), multi-select, groups,
   copy/paste, inspector sliders, notes panel. */
(() => {
const A = window.A, $ = A.$, esc = A.esc;
const tl = $('tl'), insp = $('insp');
A.sels = [];                     // [{type,id}] ; A.sel = last selected
Object.defineProperty(A, 'sel', { get: () => A.sels[A.sels.length - 1] || null, set: v => { A.sels = v ? [v] : []; } });
let pps = 40, fit = true;
const PAL = ['#ff3b6b', '#2f9e8f', '#7a5cff', '#e8892b', '#3b82f6', '#c2410c', '#0f766e', '#a21caf'];
const clipColor = id => PAL[Math.max(0, A.P.clips.findIndex(c => c.id === id)) % PAL.length];
const clipNo = id => A.P.clips.findIndex(c => c.id === id) + 1;
const LIST = { cut: 'cuts', cap: 'captions', layer: 'layers', sfx: 'sfx', aud: 'audios', note: 'notes' };
const fname = p => String(p || '').split('/').pop();
const layLabel = l => l.type === 'card' ? l.title : l.type === 'media' ? (l.kind === 'image' ? '🖼 ' : '🎬 ') + fname(l.file) : l.text;
const isSel = (t, id) => A.sels.some(s => s.type === t && s.id === id);

/* ---------- graphic tracks: each layer has its own track number; empty tracks clean themselves up ---------- */
A.fixTracks = () => {
  const L = A.P.layers;
  L.filter(l => l.track == null).forEach(l => { l.track = L.reduce((m, x) => Math.max(m, x.track ?? -1), -1) + 1; });
  const used = [...new Set(L.map(l => l.track))].sort((a, b) => a - b), map = new Map(used.map((t, i) => [t, i]));
  L.forEach(l => l.track = map.get(l.track));
  return used.length;
};

A.renderTimeline = () => {
  const total = Math.max(A.total(), 1), wrapW = tl.clientWidth || 800, keep = tl.scrollLeft;
  if (fit) pps = Math.max(8, (wrapW - 90) / total);
  $('tlZoom').value = Math.round(pps);
  const Wd = Math.ceil(total * pps) + 60, x = t => (t * pps).toFixed(1) + 'px', w = (a, b) => Math.max(3, (b - a) * pps).toFixed(1) + 'px';
  const sc = (t, id) => isSel(t, id) ? ' sel' : '';
  const step = pps > 60 ? 1 : pps > 25 ? 2 : pps > 12 ? 5 : 10;
  let ruler = ''; for (let s = 0; s <= total + 0.01; s += step) ruler += `<i style="left:${x(s)}">${A.fmt(s)}</i>`;
  const tlx = A.timeline();
  const cuts = tlx.map(s => `<b class="blk cut${sc('cut', s.cut.id)}" data-t="cut" data-id="${s.cut.id}" style="left:${x(s.start)};width:${w(s.start, s.end)};--c:${clipColor(s.cut.clip)}" title="Clip ${clipNo(s.cut.clip)} ${A.fmtT(s.cut.in)}–${A.fmtT(s.cut.out)}"><span>${clipNo(s.cut.clip)}${s.cut.zoom ? ' ⤢' : ''}${s.cut.group ? ' ⛓' : ''}</span><u class="hl"></u><u class="hr"></u></b>`).join('');
  const caps = A.P.captions.flatMap(k => A.srcPieces(k.clip, k.a, k.z).map(p => `<b class="blk cap${sc('cap', k.id)}" data-t="cap" data-id="${k.id}" style="left:${x(p.start)};width:${w(p.start, p.end)}"><span>${esc(k.t)}</span><u class="hl"></u><u class="hr"></u></b>`)).join('');
  const nT = A.fixTracks();
  const trackRows = Array.from({ length: nT }, (_, tr) => `<div class="row lay" data-r="layer" data-track="${tr}"><em>Layer ${tr + 1}</em>${A.P.layers.filter(l => l.track === tr).map(l => `<b class="blk lay ${l.type}${l.type === 'media' && !A.xfiles[l.file] ? ' miss' : ''}${sc('layer', l.id)}" data-t="layer" data-id="${l.id}" style="left:${x(l.start)};width:${w(l.start, l.end)}"><span>${l.group ? '⛓ ' : ''}${l.behind ? '◐ ' : ''}${esc(layLabel(l))}</span><u class="hl"></u><u class="hr"></u></b>`).join('')}</div>`).join('');
  const sfx = A.P.sfx.map(s => `<b class="pin sfx${sc('sfx', s.id)}" data-t="sfx" data-id="${s.id}" style="left:${x(s.at)}" title="${esc(A.SFX_NAMES[s.name] || s.name)}">♪</b>`).join('');
  const lanes = []; [...A.P.audios].sort((a, b) => a.start - b.start).forEach(a => { let i = lanes.findIndex(L => L.end <= a.start + 1e-3); if (i < 0) { lanes.push({ end: 0, items: [] }); i = lanes.length - 1; } lanes[i].items.push(a); lanes[i].end = a.end; });
  const audRows = lanes.map((L, i) => `<div class="row" data-r="aud"><em>Audio ${i + 1}</em>${L.items.map(a => `<b class="blk aud${A.xfiles[a.file] ? '' : ' miss'}${sc('aud', a.id)}" data-t="aud" data-id="${a.id}" style="left:${x(a.start)};width:${w(a.start, a.end)}" title="${esc(fname(a.file))}"><span>♫ ${esc(fname(a.file))}</span><u class="hl"></u><u class="hr"></u></b>`).join('')}</div>`).join('');
  const musRow = A.P.audio.musicFile ? `<div class="row short" data-r="music"><em>Music</em><b class="blk mus" style="left:0;width:${w(0, total)}" title="Background music: change its volume in Sound (click an empty spot)"><span>♫ ${esc(A.P.audio.musicFile)}</span></b></div>` : '';
  const notes = A.P.notes.map(n => `<b class="pin note st-${n.status}${sc('note', n.id)}" data-t="note" data-id="${n.id}" style="left:${x(n.at)}" title="${esc(n.text)}">✎</b>`).join('');
  tl.innerHTML = `<div class="tin" style="width:${Wd}px">
    <div class="row ruler" data-r="ruler">${ruler}</div>
    <div class="row newtrack" data-r="newtrack"><em>+ layer</em><span>Drag text here for a new layer</span></div>
    ${trackRows || '<div class="row lay empty" data-r="layer" data-track="0"><em>Text</em><span class="hint">Add text or a card with the buttons above</span></div>'}
    <div class="row" data-r="cap"><em>Captions</em>${caps}</div>
    <div class="row main" data-r="video"><em>Video</em>${cuts}</div>
    <div class="row short" data-r="sfx"><em>SFX</em>${sfx}</div>
    ${audRows}${musRow}
    <div class="row short" data-r="note"><em>Notes</em>${notes}</div>
    <div id="ph" style="left:${x(A.state.t)}"></div></div>`;
  tl.scrollLeft = keep;                         // timeline stays where you are
  $('tTot').textContent = A.fmtT(A.total());
};
A.on('time', t => { const ph = $('ph'); if (ph) ph.style.left = (t * pps) + 'px'; $('tNow').textContent = A.fmtT(t); const px = t * pps; if (A.state.busy && (px < tl.scrollLeft || px > tl.scrollLeft + tl.clientWidth - 40)) tl.scrollLeft = px - 60; });
$('tlZoom').oninput = () => { fit = false; pps = +$('tlZoom').value; A.renderTimeline(); };
$('tlFit').onclick = () => { fit = true; A.renderTimeline(); };
new ResizeObserver(() => fit && A.renderTimeline()).observe(tl);

/* ---------- selection ---------- */
A.findSel = (s = A.sel) => { if (!s) return null; const l = A.P[LIST[s.type]]; return l ? l.find(o => o.id === s.id) : null; };
A.selObjs = () => A.sels.map(s => ({ s, o: A.findSel(s) })).filter(x => x.o);
const withGroup = (type, id) => { const o = A.P[LIST[type]].find(x => x.id === id); if (!o || !o.group) return [{ type, id }]; const out = []; for (const [t, k] of Object.entries(LIST)) A.P[k].forEach(x => { if (x.group === o.group) out.push({ type: t, id: x.id }); }); return out; };
A.select = (type, id, add) => {
  if (!type) A.sels = [];
  else if (add) { if (isSel(type, id)) A.sels = A.sels.filter(s => !(s.type === type && s.id === id)); else A.sels.push(...withGroup(type, id).filter(s => !isSel(s.type, s.id))); }
  else { A.sels = withGroup(type, id); const i = A.sels.findIndex(s => s.id === id); if (i >= 0) A.sels.push(A.sels.splice(i, 1)[0]); }
  A.renderTimeline(); A.renderInspector();
};
A.deleteSel = () => {
  const objs = A.selObjs(); if (!objs.length) return; A.snap('delete', true);
  objs.forEach(({ s, o }) => { A.P[LIST[s.type]] = A.P[LIST[s.type]].filter(x => x !== o); });
  A.sels = []; A.changed('delete'); A.renderInspector();
};
A.splitAt = t => {
  const info = A.cutAt(t); if (!info) return; const c = info.cut, s = info.src;
  if (s - c.in < 0.15 || c.out - s < 0.15) return;
  A.snap('split', true);
  const i = A.P.cuts.indexOf(c), b = { id: A.uid(), clip: c.clip, in: +s.toFixed(3), out: c.out, zoom: !c.zoom, gain: c.gain };
  c.out = +s.toFixed(3); A.P.cuts.splice(i + 1, 0, b); A.changed('split'); A.select('cut', b.id);
};
/* group / ungroup (⌘G) */
A.groupSel = () => {
  const objs = A.selObjs(); if (objs.length < 2) { const o = objs[0]?.o; if (o && o.group) { A.snap('ungroup', true); const g = o.group; for (const k of Object.values(LIST)) A.P[k].forEach(x => { if (x.group === g) delete x.group; }); A.changed('ungroup'); A.emit('toast', 'Ungrouped'); } return; }
  A.snap('group', true); const g = 'g' + A.uid(); objs.forEach(({ o }) => o.group = g); A.changed('group'); A.emit('toast', objs.length + ' items grouped. ⌘G again to ungroup.');
};
/* copy / paste / duplicate */
let clip = null;
A.copySel = () => { const objs = A.selObjs().filter(x => ['layer', 'sfx', 'aud', 'note', 'cut'].includes(x.s.type)); if (!objs.length) return false; clip = objs.map(x => ({ type: x.s.type, o: JSON.parse(JSON.stringify(x.o)) })); A.emit('toast', 'Copied ' + clip.length); return true; };
const tOf = (type, o) => type === 'layer' || type === 'aud' ? o.start : type === 'cut' ? 0 : o.at;
A.paste = (at = A.state.t) => {
  if (!clip) return; A.snap('paste', true);
  const t0 = Math.min(...clip.filter(c => c.type !== 'cut').map(c => tOf(c.type, c.o)), Infinity), ns = [], gmap = {};
  clip.forEach(({ type, o }) => {
    const n = JSON.parse(JSON.stringify(o)); n.id = A.uid(); delete n.role;
    if (n.group) n.group = gmap[n.group] = gmap[n.group] || 'g' + A.uid();
    if (type === 'layer') { const d = n.end - n.start; n.start = at + (o.start - t0); n.end = n.start + d; n.track = (n.track ?? 0) + 0.5; }
    else if (type === 'aud') { const d = n.end - n.start; n.start = at + (o.start - t0); n.end = n.start + d; }
    else if (type === 'sfx' || type === 'note') { n.at = at + (o.at - t0); if (type === 'note') n.status = 'open'; }
    if (type === 'cut') { const info = A.cutAt(at), i = info ? A.P.cuts.indexOf(info.cut) + 1 : A.P.cuts.length; A.P.cuts.splice(i, 0, n); }
    else A.P[LIST[type]].push(n);
    ns.push({ type, id: n.id });
  });
  A.changed('paste'); A.sels = ns; A.renderTimeline(); A.renderInspector();
};
A.duplicate = () => { const objs = A.selObjs(); if (!objs.length) return; const end = Math.max(...objs.map(({ s, o }) => s.type === 'layer' || s.type === 'aud' ? o.end : s.type === 'cut' ? A.state.t : o.at + .3)); if (A.copySel()) A.paste(end); };

/* ---------- pointer: select, move, trim many at once, change layer, seek ---------- */
let drag = null;
const tAt = e => { const r = tl.querySelector('.tin').getBoundingClientRect(); return Math.max(0, (e.clientX - r.left) / pps); };
tl.addEventListener('pointerdown', e => {
  const blk = e.target.closest('.blk,.pin');
  if (!blk) { if (e.target.closest('.row')) { if (!e.shiftKey) A.sels = []; A.seek(tAt(e)); drag = { seek: true }; tl.setPointerCapture(e.pointerId); A.renderInspector(); } return; }
  const type = blk.dataset.t, id = blk.dataset.id;
  if (e.shiftKey || e.metaKey || e.ctrlKey) A.select(type, id, true);
  else if (!isSel(type, id)) A.select(type, id);
  const mode = e.target.classList.contains('hl') ? 'l' : e.target.classList.contains('hr') ? 'r' : 'move';
  const objs = A.selObjs();
  drag = { type, mode, x0: e.clientX, y0: e.clientY, items: objs.map(x => ({ t: x.s.type, o: x.o, g: JSON.parse(JSON.stringify(x.o)) })), moved: false };
  tl.setPointerCapture(e.pointerId); A.renderInspector();
  const o = A.findSel({ type, id });
  if (o) { if (type === 'cut') { const s = A.timeline().find(x => x.cut === o); if (s) A.seek(s.start + 0.02); } else A.seek(type === 'cap' ? (A.srcPieces(o.clip, o.a, o.z)[0]?.start ?? A.state.t) : type === 'layer' ? o.start + 0.05 : o.at); }
});
tl.addEventListener('pointermove', e => {
  if (!drag) return;
  if (drag.seek) { A.seek(tAt(e)); return; }
  const dt = (e.clientX - drag.x0) / pps;
  if (!drag.moved && Math.abs(e.clientX - drag.x0) < 3 && Math.abs(e.clientY - drag.y0) < 6) return;
  if (!drag.moved) { A.snap('drag', true); drag.moved = true; }
  const sp = A.speed();
  // vertical move of graphics → other layer (row under the pointer)
  let toTrack = null;
  if (drag.type === 'layer' && drag.mode === 'move') { const row = document.elementsFromPoint(e.clientX, e.clientY).find(n => n.classList && n.classList.contains('row')); if (row && row.dataset.r === 'newtrack') toTrack = -1; else if (row && row.dataset.track != null) toTrack = +row.dataset.track; }
  for (const it of drag.items) {
    const o = it.o, g = it.g, cd = o.clip ? (A.P.clips.find(c => c.id === o.clip)?.dur || 1e9) : 1e9;
    if (it.t === 'cut') { if (drag.mode === 'l') o.in = A.clamp(g.in + dt * sp, 0, o.out - .1); else if (drag.mode === 'r') o.out = A.clamp(g.out + dt * sp, o.in + .1, cd); }
    else if (it.t === 'cap') { if (drag.mode === 'move') { const d = A.clamp(dt * sp, -g.a, cd - g.z); o.a = g.a + d; o.z = g.z + d; } else if (drag.mode === 'l') o.a = A.clamp(g.a + dt * sp, 0, o.z - .1); else o.z = A.clamp(g.z + dt * sp, o.a + .1, cd); }
    else if (it.t === 'aud' || (it.t === 'layer' && o.type === 'media')) { const x = A.xel[o.id], dur = x && x.dur > 0 ? x.dur : 1e9, len = g.end - g.start; if (drag.mode === 'move') { o.start = Math.max(0, g.start + dt); o.end = o.start + len; if (it.t === 'layer' && toTrack != null && it.o === A.findSel({ type: drag.type, id: A.sel.id })) o.track = toTrack; } else if (drag.mode === 'l') { const d = A.clamp(dt, -Math.min(g.start, g.in || 0), len - .1); o.start = g.start + d; o.in = (g.in || 0) + d; } else o.end = A.clamp(g.end + dt, o.start + .1, o.start + Math.max(.1, dur - (o.in || 0))); if (o.kind === 'image') o.end = Math.max(o.start + .1, drag.mode === 'r' ? g.end + dt : o.end); }
    else if (it.t === 'layer') { const len = g.end - g.start; if (drag.mode === 'move') { o.start = Math.max(0, g.start + dt); o.end = o.start + len; if (toTrack != null && it.o === A.findSel({ type: drag.type, id: A.sel.id })) o.track = toTrack === -1 ? -1 : toTrack; } else if (drag.mode === 'l') o.start = A.clamp(g.start + dt, 0, o.end - .1); else o.end = Math.max(o.start + .1, g.end + dt); }
    else if (it.t === 'sfx' || it.t === 'note') o.at = Math.max(0, g.at + dt);
  }
  A.renderTimeline(); A.redraw();
});
A.tlTimeAt = tAt;
tl.addEventListener('pointerup', () => { if (drag && drag.moved) { A.changed('drag'); A.renderInspector(); } drag = null; });

/* ---------- inspector ---------- */
const field = (k, label, html) => `<label for="i_${k}">${label}</label>${html}`;
const rng = (k, v, min, max, step, label, fmt = x => x) => `<label for="i_${k}">${label} <span class="hint" id="iv_${k}">${fmt(v)}</span></label><input type="range" id="i_${k}" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${v}">`;
const sel = (k, v, opts, label) => field(k, label, `<select id="i_${k}" data-k="${k}">${Object.entries(opts).map(([a, b]) => `<option value="${a}"${String(v) === a ? ' selected' : ''}>${esc(b)}</option>`).join('')}</select>`);
const txt = (k, v, label, ph = '') => field(k, label, `<input type="text" id="i_${k}" data-k="${k}" value="${esc(v)}" placeholder="${esc(ph)}">`);
const chk = (k, v, label) => `<label class="chk"><input type="checkbox" id="i_${k}" data-k="${k}"${v ? ' checked' : ''}> ${label}</label>`;
const num = (k, v, label, step = .1) => field(k, label, `<input type="number" id="i_${k}" data-k="${k}" value="${(+v).toFixed(2)}" step="${step}" min="0">`);
A.renderInspector = () => {
  const o = A.findSel(), t = A.sel && A.sel.type, many = A.sels.length > 1;
  let h = '';
  if (!o) {
    const a = A.P.audio;
    h = `<h3>Sound</h3>${rng('voice', a.voice, 0, 1.6, .05, 'Voice / clip audio', v => Math.round(v * 100) + '%')}${rng('music', a.music, 0, 1, .02, 'Music', v => Math.round(v * 100) + '%')}
     <button data-act="norm" class="wide">Normalize loudness (even out all clips)</button>
     <p class="hint">${A.music ? 'Music: ' + esc(A.music.file.name) : a.musicFile ? 'Music file missing: ' + esc(a.musicFile) : 'No music yet. Add it in Footage.'}</p>
     <h3>Tips</h3><p class="hint">Click anything on the timeline to change it here. Shift-click to pick many, then drag one edge and they all follow. Drag text up to the "+ layer" row for a new layer. Keys: Space play · S split · ⌫ delete · ⌘C/⌘V copy-paste · ⌘D duplicate · ⌘G group · N note · V voice note · ⌘Z undo.</p>`;
  } else if (many && !A.sels.every(s => s.type === t)) {
    h = `<h3>${A.sels.length} items selected</h3><p class="hint">Drag one edge on the timeline and they all follow. ⌘G groups them so they always move together.</p><div class="row2b"><button data-act="group">Group (⌘G)</button><button data-act="del" class="warn">Delete all</button></div>`;
  } else if (t === 'cut') {
    const c = A.P.clips.find(x => x.id === o.clip);
    h = `<h3>Video cut${many ? 's (' + A.sels.length + ')' : ''}</h3><p class="hint">Clip ${clipNo(o.clip)}: ${esc(c?.file)}</p>${num('in', o.in, 'Starts at (clip seconds)')}${num('out', o.out, 'Ends at (clip seconds)')}${chk('zoom', o.zoom, 'Punch-in zoom')}
     <div class="row2b"><button data-act="split">Split at playhead</button><button data-act="del" class="warn">Delete</button></div>`;
  } else if (t === 'cap') {
    h = `<h3>Caption</h3>${txt('t', o.t, 'Text')}${num('a', o.a, 'Starts (clip seconds)')}${num('z', o.z, 'Ends (clip seconds)')}
     <p class="hint">Caption look and size are in Caption look (left).</p><div class="row2b"><button data-act="del" class="warn">Delete caption</button></div>`;
  } else if (t === 'layer') {
    const common = `${rng('x', o.x, 0, 1, .01, 'Left ↔ right', v => Math.round(v * 100) + '%')}${rng('y', o.y, 0, 1, .01, 'Up ↕ down', v => Math.round(v * 100) + '%')}${rng('size', o.size, 24, 160, 1, 'Size', v => v + 'px')}${sel('anim', o.anim, A.ANIMS, 'Animation')}${num('start', o.start, 'Starts (seconds)')}${num('end', o.end, 'Ends (seconds)')}`;
    if (o.type === 'media') { const xx = A.xel[o.id]; h = `<h3>${o.kind === 'image' ? 'Photo' : 'Video'} layer</h3><p class="hint">${esc(fname(o.file))}${A.xfiles[o.file] ? '' : ' — file missing. Put it back in the extras folder.'}</p>${chk('full', o.full, 'Fill the whole screen (b-roll)')}${o.full ? '' : rng('scale', o.scale, .1, 1, .01, 'Size', v => Math.round(v * 100) + '%') + rng('x', o.x, 0, 1, .01, 'Left ↔ right', v => Math.round(v * 100) + '%') + rng('y', o.y, 0, 1, .01, 'Up ↕ down', v => Math.round(v * 100) + '%') + chk('border', o.border, 'White border + shadow')}${rng('opacity', o.opacity ?? 1, 0, 1, .02, 'Opacity', v => Math.round(v * 100) + '%')}${o.kind === 'video' ? rng('vol', o.vol ?? 0, 0, 1.5, .05, 'Its sound', v => Math.round(v * 100) + '%') + num('in', o.in || 0, 'Starts from (video seconds)') : ''}${sel('anim', o.anim || 'none', { none: 'No animation', fade: 'Fade', pop: 'Pop in', slide: 'Slide up' }, 'Animation')}${num('start', o.start, 'Starts (seconds)')}${num('end', o.end, 'Ends (seconds)')}${xx && xx.dur ? `<p class="hint">Video length ${A.fmtT(xx.dur)}</p>` : ''}`; }
    else if (o.type === 'card') h = `<h3>Card</h3>${txt('title', o.title, 'Title')}${txt('sub', o.sub || '', 'Small line (optional)')}${sel('theme', o.theme || 'dark', A.CARD_THEMES, 'Card color')}${common}`;
    else h = `<h3>Text${o.role ? ' · ' + o.role : ''}</h3>${txt('text', o.text, 'Text')}${sel('style', o.style, Object.fromEntries(Object.entries(A.STY).map(([k, v]) => [k, v.n])), 'Look')}${common}${chk('behind', o.behind, 'Put text behind me (person)')}${chk('autoColor', o.autoColor, 'Auto color (dark/light background)')}`;
    h += `<div class="row2b"><button data-act="dup">Duplicate (⌘D)</button><button data-act="del" class="warn">Delete</button></div>`;
  } else if (t === 'aud') {
    const xx = A.xel[o.id];
    h = `<h3>Audio track</h3><p class="hint">${esc(fname(o.file))}${A.xfiles[o.file] ? '' : ' — file missing. Put it back in the extras folder.'}</p>${rng('vol', o.vol, 0, 1.5, .05, 'Volume', v => Math.round(v * 100) + '%')}${num('fadeIn', o.fadeIn || 0, 'Fade in (seconds)')}${num('fadeOut', o.fadeOut || 0, 'Fade out (seconds)')}${num('start', o.start, 'Starts (seconds)')}${num('end', o.end, 'Ends (seconds)')}${num('in', o.in || 0, 'Starts from (file seconds)')}${xx && xx.dur ? `<p class="hint">File length ${A.fmtT(xx.dur)}</p>` : ''}<div class="row2b"><button data-act="dup">Duplicate (⌘D)</button><button data-act="del" class="warn">Delete</button></div>`;
  } else if (t === 'sfx') {
    h = `<h3>Sound effect</h3>${sel('name', o.name, A.SFX_NAMES, 'Sound')}${rng('vol', o.vol, 0, 1.5, .05, 'Volume', v => Math.round(v * 100) + '%')}${num('at', o.at, 'Plays at (seconds)')}<div class="row2b"><button data-act="hear">▶ Hear it</button><button data-act="del" class="warn">Delete</button></div>`;
  } else if (t === 'note') {
    h = `<h3>Note · ${A.fmtT(o.at)}</h3>${txt('text', o.text, 'What to change')}${sel('status', o.status, { open: 'Not sent yet', sent: 'Sent to AI', done: 'Done', question: 'AI has a question' }, 'Status')}
     ${o.reply ? `<p class="reply"><b>AI editor:</b> ${esc(o.reply)}</p>` : ''}<div class="row2b"><button data-act="del" class="warn">Delete note</button></div>`;
  }
  insp.innerHTML = h;
  A.renderNotes();
};
let editing = false;
insp.addEventListener('input', e => {
  const k = e.target.dataset.k; if (!k) return;
  if (!editing) { A.snap('edit', true); editing = true; }
  const el = e.target;
  let v = el.type === 'checkbox' ? el.checked : el.type === 'range' || el.type === 'number' ? +el.value : el.value;
  const objs = A.selObjs().filter(x => x.s.type === (A.sel && A.sel.type));
  if (!objs.length) { A.P.audio[k] = v; A.setGains(); }
  else objs.forEach(({ o }) => { if (k in o || ['behind', 'autoColor', 'sub', 'theme', 'border', 'fadeIn', 'fadeOut'].includes(k)) { if ((k === 'text' || k === 't' || k === 'title' || k === 'in' || k === 'out' || k === 'a' || k === 'z' || k === 'start' || k === 'end' || k === 'at') && o !== A.findSel()) return; o[k] = v; } if (k === 'out' && o.clip) o.out = Math.max(o.in + .1, o.out); });
  const prim = A.findSel(); if (prim && A.sel.type === 'note' && k === 'text' && prim.status === 'question') { prim.status = 'open'; }
  const lab = $('iv_' + k); if (lab) lab.textContent = el.type === 'range' ? (k === 'size' ? v + 'px' : Math.round(v * 100) + '%') : '';
  A.changed('inspector'); A.renderTimeline(); A.redraw();
  if (k === 'full') A.renderInspector();
});
insp.addEventListener('change', () => { editing = false; });
insp.addEventListener('click', e => {
  const a = e.target.dataset.act; if (!a) return; const o = A.findSel();
  if (a === 'del') A.deleteSel();
  else if (a === 'split') A.splitAt(A.state.t);
  else if (a === 'hear') A.previewSfx(o.name);
  else if (a === 'dup') A.duplicate();
  else if (a === 'group') A.groupSel();
  else if (a === 'norm') A.normalizeLoudness();
});

/* ---------- add things at the playhead ---------- */
const topTrack = () => -1;
A.addText = (text = 'Your text') => { A.snap('add text', true); const t = A.state.t, l = { id: A.uid(), type: 'text', text, start: t, end: t + 2.5, x: .5, y: .3, size: 84, style: 'box', anim: 'pop', behind: false, autoColor: false, track: topTrack() }; A.P.layers.push(l); A.changed('add text'); A.select('layer', l.id); setTimeout(() => { const i = $('i_text'); i && i.select(); }, 30); };
A.addCard = () => { A.snap('add card', true); const t = A.state.t, l = { id: A.uid(), type: 'card', title: 'Title here', sub: 'small line', theme: 'dark', start: t, end: t + 3, x: .5, y: .42, size: 60, anim: 'slide', track: topTrack() }; A.P.layers.push(l); A.changed('add card'); A.select('layer', l.id); };
A.addSfx = name => { A.snap('add sfx', true); const s = { id: A.uid(), name, at: A.state.t, vol: .8 }; A.P.sfx.push(s); A.changed('add sfx'); A.select('sfx', s.id); A.previewSfx(name); };
A.addNote = text => { A.snap('add note', true); const n = { id: A.uid(), at: +A.state.t.toFixed(2), text: text || '', status: 'open' }; A.P.notes.push(n); A.changed('add note'); A.select('note', n.id); return n; };

/* ---------- notes panel ---------- */
A.renderNotes = () => {
  const N = [...A.P.notes].sort((a, b) => a.at - b.at), open = N.filter(n => n.status === 'open').length;
  const lab = { open: 'not sent', sent: 'with AI', done: 'done', question: 'question' };
  $('notesList').innerHTML = N.length ? N.map(n => `<li class="st-${n.status}" data-id="${n.id}"><button class="nt">${A.fmtT(n.at)}</button><div><div>${esc(n.text) || '<i>empty note</i>'}</div>${n.reply ? `<div class="reply">AI: ${esc(n.reply)}</div>` : ''}</div><span class="tag">${lab[n.status] || esc(n.status)}</span></li>`).join('') : '<li class="hint">No notes yet. Pause where you want a change, press N and type it (or V to say it).</li>';
  $('bSend').disabled = !open; $('bSend').textContent = open ? `Send ${open} note${open > 1 ? 's' : ''} to AI editor` : 'Send to AI editor';
};
$('notesList').addEventListener('click', e => { const li = e.target.closest('li[data-id]'); if (!li) return; const n = A.P.notes.find(x => x.id === li.dataset.id); if (n) { A.seek(n.at); A.select('note', n.id); } });
})();
