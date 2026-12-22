/* Aya Auto Editor — layered timeline (every graphic on its own layer), multi-select, groups,
   copy/paste, inspector sliders, notes panel. */
(() => {
const A = window.A, $ = A.$, esc = A.esc;
const tl = $('tl'), insp = $('insp');
A.sels = [];                     // [{type,id}] ; A.sel = last selected
Object.defineProperty(A, 'sel', { get: () => A.sels[A.sels.length - 1] || null, set: v => { A.sels = v ? [v] : []; } });
let pps = 40, fit = true; const LAB = 124; A.pps = () => pps;
const PAL = ['#ff3b6b', '#2f9e8f', '#7a5cff', '#e8892b', '#3b82f6', '#c2410c', '#0f766e', '#a21caf'];
const clipColor = id => PAL[Math.max(0, A.P.clips.findIndex(c => c.id === id)) % PAL.length];
const clipNo = id => A.P.clips.findIndex(c => c.id === id) + 1;
const LIST = { cut: 'cuts', cap: 'captions', layer: 'layers', sfx: 'sfx', aud: 'audios', note: 'notes' };
const fname = p => String(p || '').split('/').pop();
const layLabel = l => l.type === 'filter' ? '🎨 ' + (A.LOOKS[l.look]?.n || 'Color') : l.type === 'effect' ? '✦ ' + (A.EFFECTS[l.fx]?.n || 'Effect') : l.type === 'sticker' ? '✨ ' + (A.STICKERS[l.sticker]?.n || 'Sticker') : l.type === 'card' ? l.title : l.type === 'media' ? (l.kind === 'image' ? '🖼 ' : '🎬 ') + fname(l.file) : l.text;
const isSel = (t, id) => A.sels.some(s => s.type === t && s.id === id);

/* ---------- graphic tracks: each layer has its own track number; empty tracks clean themselves up ---------- */
A.fixTracks = () => {
  const L = A.P.layers;
  L.filter(l => l.track == null).forEach(l => { l.track = L.reduce((m, x) => Math.max(m, x.track ?? -1), -1) + 1; });
  // videos and photos have their own tracks, next to the main video
  const md = l => l.type === 'media', mix = new Set(L.filter(l => !md(l)).map(l => l.track)); L.filter(l => md(l) && mix.has(l.track)).forEach(l => l.track += .5);
  const used = [...new Set(L.map(l => l.track))].sort((a, b) => a - b), map = new Map(used.map((t, i) => [t, i]));
  L.forEach(l => l.track = map.get(l.track));
  return used.length;
};

/* diamonds of the selected item's keyframes */
const keyDots = (type, tlx, x) => {
  const o = A.sel && A.sel.type === type && A.findSel(); if (!o || !o.keys?.length) return '';
  const s = type === 'cut' ? tlx.find(s => s.cut === o) : null; if (type === 'cut' && !s) return '';
  return o.keys.filter(k => type === 'layer' || (k.t >= o.in - .001 && k.t <= s.srcEnd + .001)).map(k => { const at = type === 'cut' ? s.start + (k.t - o.in) / A.cutSpeed(o) : o.start + k.t; return `<button class="kf" data-kf="${at}" style="left:${x(at)}" title="Keyframe at ${A.fmtT(at)}" aria-label="Go to keyframe at ${A.fmtT(at)}"></button>`; }).join('');
};
A.renderTimeline = () => {
  const total = Math.max(A.total(), 1), wrapW = tl.clientWidth || 800, keep = tl.scrollLeft;
  if (fit) pps = Math.max(8, (wrapW - LAB - 24) / total);
  $('tlZoom').value = Math.round(pps);
  const Wd = Math.ceil(total * pps) + 60, x = t => (t * pps).toFixed(1) + 'px', w = (a, b) => Math.max(3, (b - a) * pps).toFixed(1) + 'px';
  const sc = (t, id) => isSel(t, id) ? ' sel' : '';
  const step = pps > 60 ? 1 : pps > 25 ? 2 : pps > 12 ? 5 : 10;
  let ruler = ''; for (let s = 0; s <= total + 0.01; s += step) ruler += `<i style="left:${x(s)}">${A.fmt(s)}</i>`;
  const tlx = A.timeline();
  const cuts = tlx.map(s => `<b class="blk cut${sc('cut', s.cut.id)}" data-t="cut" data-id="${s.cut.id}" style="left:${x(s.start)};width:${w(s.start, s.end)};--c:${clipColor(s.cut.clip)}" title="Clip ${clipNo(s.cut.clip)} ${A.fmtT(s.cut.in)}–${A.fmtT(s.cut.out)}"><canvas></canvas>${A.fadeMarks(s.cut.sIn, s.cut.sOut, s.end - s.start, pps)}<span>${clipNo(s.cut.clip)} · ${esc(A.P.clips.find(c => c.id === s.cut.clip)?.file || '')}${s.cut.zoom || s.cut.z > 1 ? ' ⤢' : ''}${s.cut.keys?.length ? ' ◆' : ''}${s.cut.freeze ? ' ❄' : s.cut.speed && s.cut.speed !== 1 ? ' ' + +s.cut.speed.toFixed(2) + 'x' : ''}${s.cut.snd ? ' · sound unlinked' : s.cut.vol === 0 ? ' 🔇' : ''}${s.cut.group ? ' ⛓' : ''}</span><u class="hl"></u><u class="hr"></u></b>`).join('')
    + tlx.slice(1).map(s => { const T = A.TRANS[s.cut.trans]; return `<button class="tr${T ? ' on' : ''}" data-tr="${s.cut.id}" style="left:${x(s.start)}" title="${T ? 'Transition: ' + esc(T.n) : 'Add a transition here'}" aria-label="${T ? 'Transition: ' + esc(T.n) : 'Add a transition'} at ${A.fmtT(s.start)}">${T ? '⧓' : '+'}</button>`; }).join('')
    + keyDots('cut', tlx, x);
  const caps = A.P.captions.flatMap(k => A.srcPieces(k.clip, k.a, k.z).map(p => `<b class="blk cap${sc('cap', k.id)}" data-t="cap" data-id="${k.id}" style="left:${x(p.start)};width:${w(p.start, p.end)}"><span>${esc(k.t)}</span><u class="hl"></u><u class="hr"></u></b>`)).join('');
  const nT = A.fixTracks(), layDots = keyDots('layer', null, x), H = A.rowHead;
  const medTr = [...new Set(A.P.layers.filter(l => l.type === 'media').map(l => l.track))].sort((p, q) => p - q), rowOf = tr => { const L = A.P.layers.filter(l => l.track === tr), k = 'track:' + tr, mi = medTr.indexOf(tr); return `<div class="row lay${mi < 0 ? '' : ' aw'}${A.rowState(k).hide ? ' off' : ''}" data-r="${mi < 0 ? 'layer' : 'media'}" data-track="${tr}">${H(k, mi < 0 ? A.trackName(L, tr) : 'Video ' + (medTr.length - mi + 1))}${L.map(l => `<b class="blk lay ${l.type}${l.type === 'media' && !A.fileOf(l) ? ' miss' : ''}${sc('layer', l.id)}" data-t="layer" data-id="${l.id}" style="left:${x(l.start)};width:${w(l.start, l.end)}"><span>${l.group ? '⛓ ' : ''}${l.behind ? '◐ ' : ''}${esc(layLabel(l))}</span><u class="hl"></u><u class="hr"></u></b>`).join('')}${layDots && A.findSel()?.track === tr ? layDots : ''}</div>`; }, trackRows = Array.from({ length: nT }, (_, i) => i).filter(i => !medTr.includes(i)).map(rowOf).join(''), mediaRows = medTr.map(rowOf).join('');
  const sfx = A.P.sfx.map(s => `<b class="pin sfx${sc('sfx', s.id)}" data-t="sfx" data-id="${s.id}" style="left:${x(s.at)}" title="${esc(A.SFX_NAMES[s.name] || s.name)}">♪ ${esc(A.SFX_NAMES[s.name] || s.name)}</b>`).join('') + [...new Map((A.textSounds ? A.textSounds() : []).map(q => [q.of, q]).reverse())].map(([id, q]) => { const l = A.P.layers.find(o => o.id === id), k = l.sfx === 'auto' ? A.autoSound(l) : l.sfx; return `<b class="tsx" data-tx="${id}" style="left:${x(q.at)}" title="Sound of the text: ${esc(l.text)}. Click to change it.">♪ ${esc(A.soundName(k))}</b>`; }).join('');
  const audRows = A.audLanes().map((L, i) => { const k = 'aud:' + i; return `<div class="row aw${A.rowState(k).hide ? ' off' : ''}" data-r="aud">${H(k, 'Audio ' + (i + 1))}${L.map(a => `<b class="blk aud${a.src ? ' vo' : ''}${A.fileOf(a) ? '' : ' miss'}${sc('aud', a.id)}" data-t="aud" data-id="${a.id}" style="left:${x(a.start)};width:${w(a.start, a.end)}" title="${esc(fname(a.file))}"><canvas></canvas>${A.fadeMarks(a.fadeIn, a.fadeOut, a.end - a.start, pps, true)}<span>♫ ${esc(fname(a.file))}</span><u class="hl"></u><u class="hr"></u></b>`).join('')}</div>`; }).join('');
  const musRow = A.P.audio.musicFile ? `<div class="row aw${A.rowState('music').mute ? ' off' : ''}" data-r="music">${H('music', 'Music')}<b class="blk mus" style="left:0;width:${w(0, total)}" title="Background music: change its volume in Sound (click an empty spot)"><canvas></canvas><span>♫ ${esc(A.P.audio.musicFile)}</span></b></div>` : '';
  const notes = A.P.notes.map(n => `<b class="pin note st-${n.status}${sc('note', n.id)}" data-t="note" data-id="${n.id}" style="left:${x(n.at)}" title="${esc(n.text)}">${esc(n.text || 'Note')}${n.status === 'done' ? ' ✓' : n.status === 'question' ? ' ?' : ''}</b>`).join('');
  const marks = A.P.marks.map(m => `<button class="mk" data-mk="${m.id}" style="left:${x(m.at)}" title="Marker at ${A.fmtT(m.at)}. Double-click to remove." aria-label="Marker at ${A.fmtT(m.at)}"></button>`).join('');
  const RS = k => A.rowState(k), offC = k => RS(k).hide || RS(k).mute && k === 'sfx' ? ' off' : '';
  tl.innerHTML = `<div class="tin" style="width:calc(${Wd}px + var(--lab))">
    <div class="row ruler" data-r="ruler"><em></em>${ruler}${marks}</div>
    ${trackRows}
    <div class="row${offC('cap')}" data-r="cap">${H('cap', 'Captions')}${caps}</div>
    ${A.spareRows('v')}${mediaRows}
    <div class="row main${offC('video')}" data-r="video">${H('video', 'Video')}${cuts}</div>
    ${audRows}${A.spareRows('a')}${musRow}
    <div class="row${offC('sfx')}" data-r="sfx">${H('sfx', 'SFX')}${sfx}</div>
    <div class="row" data-r="note"><em><span>Notes</span></em>${notes}</div>
    <div id="ph" style="left:${x(A.state.t)}"></div></div>`;
  tl.scrollLeft = keep;                         // timeline stays where you are
  A.paintLanes();
  const tail = A.hiddenTail(); $('tTot').textContent = A.fmtT(A.total()) + (tail > .05 ? ` (last ${A.fmtT(tail)} not used: over Max length)` : ''); $('tTot').classList.toggle('over', tail > .05);
};
A.on('time', t => { const ph = $('ph'); if (ph) ph.style.left = (t * pps) + 'px'; $('tNow').textContent = A.fmtT(t); const px = t * pps; if (A.state.busy && (px < tl.scrollLeft || px > tl.scrollLeft + tl.clientWidth - LAB - 40)) tl.scrollLeft = px - 60; });
A.zoomTl = k => { const t = A.state.t, off = t * pps - tl.scrollLeft; fit = false; pps = A.clamp(pps * k, 8, 300); A.renderTimeline(); tl.scrollLeft = t * pps - off; };
$('tlZoom').oninput = () => { fit = false; pps = +$('tlZoom').value; A.renderTimeline(); };
$('tlFit').onclick = () => { fit = true; A.renderTimeline(); };
new ResizeObserver(() => fit && A.spareRows && A.renderTimeline()).observe(tl);

/* ---------- selection ---------- */
A.findSel = (s = A.sel) => { if (!s) return null; const l = A.P[LIST[s.type]]; return l ? l.find(o => o.id === s.id) : null; };
A.selObjs = () => A.sels.map(s => ({ s, o: A.findSel(s) })).filter(x => x.o);
const withGroup = (type, id) => { const o = A.P[LIST[type]].find(x => x.id === id); if (!o || !o.group) return [{ type, id }]; const out = []; for (const [t, k] of Object.entries(LIST)) A.P[k].forEach(x => { if (x.group === o.group) out.push({ type: t, id: x.id }); }); return out; };
A.select = (type, id, add) => {
  if (!type) A.sels = [];
  else if (add) { if (isSel(type, id)) A.sels = A.sels.filter(s => !(s.type === type && s.id === id)); else A.sels.push(...withGroup(type, id).filter(s => !isSel(s.type, s.id))); }
  else { A.sels = withGroup(type, id); const i = A.sels.findIndex(s => s.id === id); if (i >= 0) A.sels.push(A.sels.splice(i, 1)[0]); }
  A.renderTimeline(); A.renderInspector(); A.emit('select', type);
};
A.deleteSel = () => {
  const all = A.selObjs(), objs = all.filter(x => !A.isLocked(x.s.type, x.o)); if (!objs.length) { if (all.length) A.lockedMsg(); return; } A.snap('delete', true);
  const an = objs.some(x => x.s.type === 'cut') ? A.anchors(objs.map(x => x.o)) : null;
  objs.forEach(({ s, o }) => { A.P[LIST[s.type]] = A.P[LIST[s.type]].filter(x => x !== o); });
  if (an) A.follow(an);
  A.sels = []; A.changed('delete'); A.renderInspector();
};
A.splitAt = t => {
  const info = A.cutAt(t); if (!info) return; if (A.row('video').lock) return A.lockedMsg(); const c = info.cut, s = info.src;
  if (s - c.in < 0.15 || c.out - s < 0.15) return;
  A.snap('split', true);
  const i = A.P.cuts.indexOf(c), b = { id: A.uid(), clip: c.clip, in: +s.toFixed(3), out: c.out, zoom: c.keys?.length ? c.zoom : !c.zoom, gain: c.gain, z: c.z || 1, x: c.x || 0, y: c.y || 0, rot: c.rot || 0, flip: !!c.flip, keys: JSON.parse(JSON.stringify(c.keys || [])), ease: c.ease || '', trans: '', transDur: .5, speed: c.speed || 1, vol: c.vol ?? 1, sIn: 0, sOut: c.sOut || 0, ...(c.snd ? { snd: c.snd } : {}), freeze: 0, ...Object.fromEntries(A.CROPS.map(k => [k, c[k] || 0])) };
  c.out = +s.toFixed(3); c.sOut = 0; A.P.cuts.splice(i + 1, 0, b); A.changed('split'); A.select('cut', b.id);
};
/* hold this picture for a moment (no sound from the clip) */
A.freezeAt = (t, sec = 1.5) => {
  const info = A.cutAt(t); if (!info || info.cut.freeze) return; if (A.row('video').lock) return A.lockedMsg(); const c = info.cut, s = A.clamp(info.src, c.in, Math.max(c.in, c.out - .04));
  A.snap('freeze', true); const an = A.anchors([c]), i = A.P.cuts.indexOf(c), v = f => +(A.keyAt(c, f, s) || (f === 'z' ? 1 : 0)).toFixed(4);
  const f = { ...c, id: A.uid(), in: +s.toFixed(3), out: +(s + A.FRZ).toFixed(4), freeze: sec, speed: 1, keys: [], z: v('z'), x: v('x'), y: v('y'), rot: v('rot'), trans: '', transDur: .5 }; delete f.group;
  if (s - c.in < .15) { f.trans = c.trans; f.transDur = c.transDur; c.trans = ''; A.P.cuts.splice(i, 0, f); }
  else if (c.out - s < .15) A.P.cuts.splice(i + 1, 0, f);
  else { const b = { ...c, id: A.uid(), in: +s.toFixed(3), keys: JSON.parse(JSON.stringify(c.keys || [])), trans: '', transDur: .5, sIn: 0 }; c.out = +s.toFixed(3); c.sOut = 0; A.P.cuts.splice(i + 1, 0, f, b); }
  A.follow(an); A.changed('freeze'); A.select('cut', f.id);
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
  const an = clip.some(c => c.type === 'cut') ? A.anchors() : null;
  const t0 = Math.min(...clip.filter(c => c.type !== 'cut').map(c => tOf(c.type, c.o)), Infinity), ns = [], gmap = {};
  clip.forEach(({ type, o }) => {
    const n = JSON.parse(JSON.stringify(o)); n.id = A.uid(); delete n.role; delete n.cut; if (n.snd) { n.vol = A.P.audios.find(a => a.cut === n.snd)?.vol || 1; delete n.snd; }   // a copy of an unlinked clip has its sound again
    if (n.group) n.group = gmap[n.group] = gmap[n.group] || 'g' + A.uid();
    if (type === 'layer') { const d = n.end - n.start; n.start = at + (o.start - t0); n.end = n.start + d; n.track = (n.track ?? 0) + 0.5; }
    else if (type === 'aud') { const d = n.end - n.start; n.start = at + (o.start - t0); n.end = n.start + d; }
    else if (type === 'sfx' || type === 'note') { n.at = at + (o.at - t0); if (type === 'note') n.status = 'open'; }
    if (type === 'cut') { const info = A.cutAt(at), i = info ? A.P.cuts.indexOf(info.cut) + 1 : A.P.cuts.length; A.P.cuts.splice(i, 0, n); }
    else A.P[LIST[type]].push(n);
    ns.push({ type, id: n.id });
  });
  if (an) A.follow(an);
  A.changed('paste'); A.sels = ns; A.renderTimeline(); A.renderInspector();
};
A.duplicate = () => { const objs = A.selObjs(); if (!objs.length) return; const end = Math.max(...objs.map(({ s, o }) => s.type === 'layer' || s.type === 'aud' ? o.end : s.type === 'cut' ? A.state.t : o.at + .3)); if (A.copySel()) A.paste(end); };

/* ---------- pointer: select, move, trim many at once, change layer, seek ---------- */
let drag = null;
const tAt = e => { const r = tl.querySelector('.tin').getBoundingClientRect(); return Math.max(0, (e.clientX - r.left - LAB) / pps); };
tl.addEventListener('pointerdown', e => {
  if (e.button || e.target.closest('.row em')) return;
  if (A.locked) { if (e.target.closest('.tin')) { A.seek(tAt(e)); drag = { seek: true }; tl.setPointerCapture(e.pointerId); } return; }
  const mk = e.target.closest('.mk'); if (mk) { e.preventDefault(); const m = A.P.marks.find(q => q.id === mk.dataset.mk); if (m) A.seek(m.at); return; }
  const tx = e.target.closest('.tsx'); if (tx) { e.preventDefault(); A.select('layer', tx.dataset.tx); $('i_sfx')?.scrollIntoView({ block: 'center' }); return; }
  const tr = e.target.closest('.tr'), kf = e.target.closest('.kf');
  if (tr) { e.preventDefault(); const c = A.P.cuts.find(q => q.id === tr.dataset.tr), s = A.timeline().find(q => q.cut === c); A.select('cut', c.id); if (s) A.seek(s.start); A.pickTrans(c); return; }
  if (kf) { e.preventDefault(); A.seek(+kf.dataset.kf + .001); A.renderInspector(); return; }
  const blk = e.target.closest('.blk,.pin');
  if (!blk) { if (e.target.closest('.row')) { if (!e.shiftKey) A.sels = []; A.seek(tAt(e)); drag = { seek: true }; tl.setPointerCapture(e.pointerId); A.renderInspector(); } return; }
  const type = blk.dataset.t, id = blk.dataset.id; if (!type) { A.wholeTab = 'sound'; A.select(null); A.seek(tAt(e)); return; }
  if (A.isLocked(type, A.findSel({ type, id }))) { A.lockedMsg(); A.seek(tAt(e)); return; }
  if (e.shiftKey || e.metaKey || e.ctrlKey) A.select(type, id, true);
  else if (!isSel(type, id)) A.select(type, id);
  const mode = e.target.classList.contains('fd') ? (e.target.classList.contains('l') ? 'fadeIn' : 'fadeOut') : e.target.classList.contains('hl') ? 'l' : e.target.classList.contains('hr') ? 'r' : 'move';
  const objs = A.selObjs().filter(x => !A.isLocked(x.s.type, x.o));
  drag = { type, mode, x0: e.clientX, y0: e.clientY, items: objs.map(x => ({ t: x.s.type, o: x.o, g: JSON.parse(JSON.stringify(x.o)) })), moved: false };
  if (type === 'cut') { if (mode === 'move') drag.order = true; else drag.an = A.anchors(objs.map(x => x.o)); }
  drag.cand = A.snapPoints(objs.map(x => x.o), mode !== 'move' && type === 'cut'); drag.base = mode.startsWith('fade') ? null : A.snapEdges(type, A.findSel({ type, id }), mode);
  tl.setPointerCapture(e.pointerId); A.renderInspector();
  const o = A.findSel({ type, id });
  if (o) { if (type === 'cut') { const s = A.timeline().find(x => x.cut === o); if (s) A.seek(s.start + 0.02); } else A.seek(type === 'cap' ? (A.srcPieces(o.clip, o.a, o.z)[0]?.start ?? A.state.t) : type === 'layer' || type === 'aud' ? o.start + 0.05 : o.at); }
});
tl.addEventListener('pointermove', e => {
  if (!drag) return;
  if (drag.seek) { A.seek(tAt(e)); return; }
  let dt = (e.clientX - drag.x0) / pps;
  if (!drag.moved && Math.abs(e.clientX - drag.x0) < 3 && Math.abs(e.clientY - drag.y0) < 6) return;
  if (!drag.moved) { A.snap('drag', true); drag.moved = true; if (drag.mode === 'move' && drag.type === 'aud') A.pinLanes(); }
  let line = null; if (!drag.order && !e.altKey) { const q = A.snapTo(drag.base, dt, drag.cand, pps); if (q) { dt = q.dt; line = q.at; } }
  if (drag.order) { // move cuts to another place: a line shows where they will land
    const t = tAt(e), rest = A.timeline().filter(s => !drag.items.some(i => i.o === s.cut)), i = rest.findIndex(s => t < (s.start + s.end) / 2), at = i < 0 ? rest.length : i;
    drag.before = rest[at] ? rest[at].cut : null; drag.after = rest.length ? rest[Math.max(0, at - 1)].cut : null; let m = $('ins'); if (!m) { m = document.createElement('div'); m.id = 'ins'; tl.querySelector('.tin').appendChild(m); }
    m.style.left = ((rest[at] ? rest[at].start : A.total()) * pps) + 'px'; return;
  }
  // up or down to another row: it lands there when the mouse is released
  let over = null; const main = drag.mode === 'move' && (drag.type === 'layer' || drag.type === 'aud') ? A.findSel() : null; drag.to = null;
  if (main && Math.abs(e.clientY - drag.y0) > 12) { const row = document.elementsFromPoint(e.clientX, e.clientY).find(n => n.classList?.contains('row')), k = row?.dataset.r, md = main.type === 'media', ok = drag.type === 'aud' ? ['aud', 'spareA'] : md ? ['media', 'spareV', 'cap'] : ['layer', 'ruler']; if (ok.includes(k)) { const i = [...tl.querySelectorAll('.row')].indexOf(row); drag.to = { o: main, k, n: k === 'aud' ? [...tl.querySelectorAll('[data-r="aud"]')].indexOf(row) : +row.dataset.track }; over = i; } }
  if (drag.mode.startsWith('fade')) { const k = drag.mode; for (const it of drag.items) if (it.t === 'aud') it.o[k] = +A.clamp((it.g[k] || 0) + (k === 'fadeIn' ? dt : -dt), 0, Math.min(20, it.o.end - it.o.start)).toFixed(2); A.renderTimeline(); return; }
  for (const it of drag.items) {
    const o = it.o, g = it.g, sp = it.t === 'cut' ? A.cutSpeed(o) : it.t === 'cap' ? A.cutSpeed(A.P.cuts.find(c => c.clip === o.clip && !c.freeze && c.in < g.z && c.out > g.a) || {}) : 1, cd = o.clip ? (A.P.clips.find(c => c.id === o.clip)?.dur || 1e9) : 1e9;
    if (it.t === 'cut' && o.freeze) { if (drag.mode !== 'move') o.freeze = +A.clamp(g.freeze + (drag.mode === 'l' ? -dt : dt), .1, 30).toFixed(2); }
    else if (it.t === 'cut') { if (drag.mode === 'l') o.in = A.clamp(g.in + dt * sp, 0, o.out - .1); else if (drag.mode === 'r') o.out = A.clamp(g.out + dt * sp, o.in + .1, cd); }
    else if (it.t === 'cap') { if (drag.mode === 'move') { const d = A.clamp(dt * sp, -g.a, cd - g.z); o.a = g.a + d; o.z = g.z + d; } else if (drag.mode === 'l') o.a = A.clamp(g.a + dt * sp, 0, o.z - .1); else o.z = A.clamp(g.z + dt * sp, o.a + .1, cd); }
    else if (it.t === 'aud' || (it.t === 'layer' && o.type === 'media')) { const x = A.xel[o.id], dur = x && x.dur > 0 ? x.dur : 1e9, len = g.end - g.start, as = +o.speed || 1; if (drag.mode === 'move') { o.start = Math.max(0, g.start + dt); o.end = o.start + len; } else if (drag.mode === 'l') { const d = A.clamp(dt, -Math.min(g.start, (g.in || 0) / as), len - .1); o.start = g.start + d; o.in = (g.in || 0) + d * as; } else o.end = A.clamp(g.end + dt, o.start + .1, o.start + Math.max(.1, (dur - (o.in || 0)) / as)); if (o.kind === 'image') o.end = Math.max(o.start + .1, drag.mode === 'r' ? g.end + dt : o.end); }
    else if (it.t === 'layer') { const len = g.end - g.start; if (drag.mode === 'move') { o.start = Math.max(0, g.start + dt); o.end = o.start + len; } else if (drag.mode === 'l') o.start = A.clamp(g.start + dt, 0, o.end - .1); else o.end = Math.max(o.start + .1, g.end + dt); }
    else if (it.t === 'sfx' || it.t === 'note') o.at = Math.max(0, g.at + dt);
  }
  // trimming the left edge: keyframes stay on their moment
  if (drag.mode === 'l') for (const it of drag.items) if (it.t === 'layer' && it.g.keys?.length) it.o.keys = it.g.keys.map(k => ({ ...k, t: +(k.t - (it.o.start - it.g.start)).toFixed(3) }));
  if (drag.an) A.follow(drag.an);
  A.renderTimeline();
  if (main) { if (over != null) { const r = tl.querySelectorAll('.row')[over]; r?.classList.add('over'); if (r && (drag.to.k === 'cap' || drag.to.k === 'ruler')) r.dataset.hint = drag.to.k === 'cap' ? 'New video layer' : 'New layer'; } const b = Math.abs(e.clientY - drag.y0) > 12 && tl.querySelector(`.blk[data-id="${main.id}"]`); if (b) { const r = b.getBoundingClientRect(); b.style.transform = `translateY(${e.clientY - r.top - r.height / 2}px)`; b.style.zIndex = 5; b.style.pointerEvents = 'none'; } }
  if (line != null) { const n = document.createElement('div'); n.id = 'snapL'; n.style.left = line * pps + 'px'; tl.querySelector('.tin').append(n); } A.redraw();
});
A.tlTimeAt = tAt;
A.moveCuts = (cuts, before, after) => {
  const an = A.anchors(cuts), mv = A.P.cuts.filter(c => cuts.includes(c)), rest = A.P.cuts.filter(c => !cuts.includes(c));
  const i = before ? rest.indexOf(before) : after ? rest.indexOf(after) + 1 : rest.length; rest.splice(i, 0, ...mv); A.P.cuts = rest; A.follow(an);
};
tl.addEventListener('dblclick', e => { const k = e.target.closest('.mk'); if (!k || A.locked) return; A.snap('marker', true); A.P.marks = A.P.marks.filter(m => m.id !== k.dataset.mk); A.changed('marker'); });
/* put the dragged thing on the row it was dropped on */
const land = ({ o, k, n }) => {
  if (k === 'spareV' || k === 'cap' || k === 'ruler') { o.track = -1; if (k === 'spareV') A.P.spare.v--; } else if (k === 'spareA') { A.P.spare.a--; o.lane = Math.max(...A.P.audios.map(a => a.lane ?? 0)) + 1; }
  else if (k === 'aud') { const L = A.audLanes()[n], id = L?.find(a => a.lane != null)?.lane; if (id != null && !L.some(a => a !== o && a.start < o.end - .001 && o.start < a.end - .001)) o.lane = id; else if (!L?.includes(o)) A.emit('toast', 'There is already a sound at that moment on this row.'); } else o.track = n;
};
tl.addEventListener('pointercancel', () => { drag = null; A.renderTimeline(); });
tl.addEventListener('pointerup', () => { $('snapL')?.remove(); if (drag && drag.moved) { if (drag.to) land(drag.to); if (drag.order) A.moveCuts(drag.items.filter(i => i.t === 'cut').map(i => i.o), drag.before, drag.after); A.changed('drag'); A.renderInspector(); } drag = null; });

/* ---------- inspector ---------- */
const col = (k, v, label) => `<label for="i_${k}">${label}</label><div class="swatch"><input type="color" id="i_${k}" data-k="${k}" value="${esc(v)}"></div>`;
const field = (k, label, html) => `<label for="i_${k}">${label}</label>${html}`;
const rng = (k, v, min, max, step, label, fmt = x => x) => `<label for="i_${k}">${label} <span class="hint" id="iv_${k}">${fmt(v)}</span></label><input type="range" id="i_${k}" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${v}">`;
const sel = (k, v, opts, label) => field(k, label, `<select id="i_${k}" data-k="${k}">${Object.entries(opts).map(([a, b]) => `<option value="${a}"${String(v) === a ? ' selected' : ''}>${esc(b)}</option>`).join('')}</select>`);
const txt = (k, v, label, ph = '') => field(k, label, `<input type="text" id="i_${k}" data-k="${k}" value="${esc(v)}" placeholder="${esc(ph)}">`);
const chk = (k, v, label) => `<label class="chk"><input type="checkbox" id="i_${k}" data-k="${k}"${v ? ' checked' : ''}> ${label}</label>`;
const num = (k, v, label, step = .1) => field(k, label, `<input type="number" id="i_${k}" data-k="${k}" value="${(+v).toFixed(2)}" step="${step}" min="0">`);
let editing = false;
const pct = v => Math.round(v * 100) + '%', deg = v => Math.round(v) + '°', spd = v => +(+v).toFixed(2) + 'x', secs = v => +v ? (+v).toFixed(1) + 's' : 'Off';
/* fade sliders: a = field for the start, b = for the end */
const fades = (o, a, b, len, title = 'Fade (dissolve)') => { const m = Math.max(.5, Math.min(5, Math.floor((len || 5) * 10) / 10)); return `<h3>${title}</h3>${rng(a, o[a] || 0, 0, Math.max(m, o[a] || 0), .1, 'Fade in', secs)}${rng(b, o[b] || 0, 0, Math.max(m, o[b] || 0), .1, 'Fade out', secs)}`; };
/* transition into this cut */
const cutTrans = o => {
  if (A.P.cuts.indexOf(o) < 1) return '<h3>Transition</h3><p class="hint">Transitions go between two cuts. Pick the second cut, or press the small + between two cuts on the timeline.</p>';
  const T = A.TRANS[o.trans];
  return `<h3>Transition into this cut</h3><button data-act="pickTrans" class="wide" style="margin-top:0">${esc(T?.n || 'None')} ▸</button>${T ? rng('transDur', o.transDur || T.d, .1, 2, .05, 'Length', v => (+v).toFixed(2) + 's') : ''}<div class="row2b"><button data-act="transAll">Use on all cuts</button>${T ? '<button data-act="transPlay">▶ Play it</button>' : ''}</div>`;
};
/* keyframes: add at the playhead, jump between them, ready-made moves */
const MOVES1 = { slowin: 'Slow zoom in', slowout: 'Slow zoom out', left: 'Glide left', right: 'Glide right', up: 'Glide up', beat: 'Zoom in, then back' };
const keyBar = (o, cut) => {
  const K = o.keys || [], on = K.length && A.nearKey(o);
  return `<h3>Keyframes (movement)</h3><p class="hint">${K.length ? K.length + ' keyframe' + (K.length > 1 ? 's' : '') + '. Move the playhead, change a slider, and a new one is added by itself.' : 'Put the playhead where the movement starts and add a keyframe. Then go to where it ends and change the sliders.'}</p>
   <div class="krow"><button data-act="kPrev" aria-label="Previous keyframe" ${K.length ? '' : 'disabled'}>◀</button><button data-act="kAdd" class="${on ? 'on' : ''}">${on ? '◆ Remove this keyframe' : '◇ Add keyframe here'}</button><button data-act="kNext" aria-label="Next keyframe" ${K.length ? '' : 'disabled'}>▶</button></div>
   ${K.length > 1 ? sel('ease', o.ease || '', { '': 'Smooth', linear: 'Steady speed', hold: 'Jump (no movement)' }, 'Movement feel') : ''}${cut || (o.type === 'media' && o.full) ? `<label for="kPre">Ready-made movement</label><select id="kPre"><option value="">Choose…</option>${Object.entries(MOVES1).filter(([k]) => cut || k.startsWith('slow') || k === 'beat').map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select>` : ''}${K.length ? '<button data-act="kClear" class="wide">Remove all keyframes</button>' : ''}`;
};
A.keyMove = (o, id) => {
  const cut = 'clip' in o && 'in' in o, a = cut ? o.in : 0, b = cut ? o.out : o.end - o.start, z = +o.z || 1, x = +o.x || 0, y = +o.y || 0, S = (p, q, r) => ({ t: +p.toFixed(3), z: +(z * q).toFixed(3), ...(cut ? { x: +(x + (r?.[0] || 0)).toFixed(3), y: +(y + (r?.[1] || 0)).toFixed(3), rot: +o.rot || 0 } : { opacity: +(o.opacity ?? 1) }) });
  o.keys = { slowin: [S(a, 1), S(b, 1.2)], slowout: [S(a, 1.2), S(b, 1)], left: [S(a, 1.2, [.09, 0]), S(b, 1.2, [-.09, 0])], right: [S(a, 1.2, [-.09, 0]), S(b, 1.2, [.09, 0])], up: [S(a, 1.2, [0, .09]), S(b, 1.2, [0, -.09])], beat: [S(a, 1), S(a + (b - a) * .35, 1.35), S(a + (b - a) * .7, 1.35), S(b, 1)] }[id] || [];
  o.ease = id.startsWith('slow') ? 'linear' : '';
};
const linkBox = o => { if (!o.cut || !A.P.cuts.some(c => c.snd === o.cut)) return ''; const q = A.syncOff(o), d = q ? o.start - q.at : 0; return `<h3>Sound and picture</h3><p class="hint">${!q ? 'This sound is separate from its picture.' : Math.abs(d) < .02 ? 'Separate, and still matching the lips.' : `The sound is ${Math.abs(d).toFixed(2)}s ${d > 0 ? 'later' : 'earlier'} than its picture.`}</p>${q && Math.abs(d) >= .02 ? '<button data-act="resync" class="wide">Match the lips again</button>' : ''}<button data-act="relink" class="wide">Link with the picture again</button>`; };
A.renderInspector = () => {
  const o = A.findSel(), t = A.sel && A.sel.type, many = A.sels.length > 1, now = (f, d = 0) => A.keyAt(o, f, A.keyTime(o)) ?? d;
  let h = '';
  if (!o) {
    const a = A.P.audio;
    const W = A.wholeTab === 'color' && A.colorPanel ? 'color' : 'sound', tabs = A.colorPanel ? `<div class="its" role="tablist">${[['sound', 'Sound'], ['color', 'Color']].map(([k, n]) => `<button role="tab" data-whole="${k}" aria-selected="${W === k}">${n}</button>`).join('')}</div>` : '';
    h = W === 'color' ? tabs + A.colorPanel() : `${tabs}<h3>Sound of the whole video</h3>${rng('voice', a.voice, 0, 1.6, .05, 'Voice / clip audio', v => Math.round(v * 100) + '%')}${rng('music', a.music, 0, 1, .02, 'Music', v => Math.round(v * 100) + '%')}
     ${a.musicFile ? fades(a, 'fadeIn', 'fadeOut', 5, 'Fade the music (dissolve)') : ''}<h3>Cleaner sound</h3>${sel('clean', A.P.settings.clean || 0, { 0: 'Off', .6: 'Light', 1: 'Strong' }, 'Clean up background noise')}${chk('duck', +A.P.settings.duck < 1, 'Lower the music while someone is talking')}
     <button data-act="norm" class="wide">Normalize loudness (even out all clips)</button>
     <p class="hint">${A.music ? 'Music: ' + esc(A.music.file.name) : a.musicFile ? 'Music file missing: ' + esc(a.musicFile) : 'No music yet. Add it in Audio (left).'}</p>
     <h3>Tips</h3><p class="hint">Click anything on the timeline to change it here. Shift-click to pick many, then drag one edge and they all follow. Things snap to each other; hold Option to move freely. All keys are in More, then Keyboard shortcuts.</p>`;
  } else if (many && !A.sels.every(s => s.type === t)) {
    h = `<h3>${A.sels.length} items selected</h3><p class="hint">Drag one edge on the timeline and they all follow. ⌘G groups them so they always move together.</p><div class="row2b"><button data-act="group">Group (⌘G)</button><button data-act="del" class="warn">Delete all</button></div>`;
  } else if (t === 'cut') {
    const c = A.P.clips.find(x => x.id === o.clip);
    const T = A.inspTab || 'video', fz = o.freeze > 0, bar = `<div class="its" role="tablist">${[['video', 'Video'], ['audio', 'Audio'], ['speed', 'Speed'], ['anim', 'Animation'], ['adjust', 'Adjust']].map(([k, n]) => `<button role="tab" data-it="${k}" aria-selected="${T === k}">${n}</button>`).join('')}</div>`;
    h = bar + `<div class="ip"><p class="hint" style="margin-top:0">${many ? A.sels.length + ' cuts selected' : 'Clip ' + clipNo(o.clip) + ': ' + esc(c?.file)}</p>` + (T === 'audio' ? (fz ? '<p class="hint">A frozen picture has no sound.</p>' : (o.snd ? '<h3>Sound</h3><p class="hint">The sound of this clip is separate. Move the picture and the sound stays; click the sound on its Audio track to change it.</p><button data-act="relink" class="wide">Link the sound again</button>' : `<h3>Volume</h3>${rng('vol', o.vol ?? 1, 0, 2, .05, 'Volume of this cut', pct)}${fades(o, 'sIn', 'sOut', (o.out - o.in) / A.cutSpeed(o))}<h3>Sound and picture</h3><button data-act="unlink" class="wide" style="margin-top:0">Unlink the sound</button><p class="hint">Then you can move the sound without the picture, or the picture without the sound.</p>`) + `<p class="hint">Volume of the whole video, music and noise cleaning: click an empty spot on the timeline.</p>`)
      : T === 'speed' ? (fz ? `<h3>Freeze</h3>${rng('freeze', o.freeze, .1, 10, .1, 'Hold the picture for', v => (+v).toFixed(1) + 's')}` : `<h3>Speed</h3>${rng('speed', o.speed || 1, .25, 4, .05, 'Speed', spd)}<div class="krow four">${[.5, 1, 1.5, 2].map(v => `<button data-act="spd" data-v="${v}" class="${(o.speed || 1) === v ? 'on' : ''}">${v}x</button>`).join('')}</div><h3>Freeze</h3><button data-act="freeze" class="wide" style="margin-top:0">Freeze the picture at the playhead</button>`)
      : T === 'anim' ? cutTrans(o) + (fz ? '' : keyBar(o, true))
      : T === 'adjust' ? '<h3>Only this clip</h3><button data-act="clipFilter" class="wide" style="margin-top:0">Put a color filter on this clip</button>' + (A.colorPanel ? A.colorPanel() : '')
      : `<h3>Zoom and position</h3>${rng('z', now('z', 1), .5, 4, .01, 'Zoom', pct)}${rng('x', now('x'), -1, 1, .005, 'Left / right', pct)}${rng('y', now('y'), -1, 1, .005, 'Up / down', pct)}${rng('rot', now('rot'), -180, 180, 1, 'Turn', deg)}
     ${chk('flip', o.flip, 'Mirror (flip left and right)')}${chk('zoom', o.zoom, 'Punch-in zoom (110%)')}<h3 id="cropHead">Crop</h3>${[['cropL', 'Left'], ['cropR', 'Right'], ['cropT', 'Top'], ['cropB', 'Bottom']].map(([k, n]) => rng(k, o[k] || 0, 0, .45, .005, n, pct)).join('')}<button data-act="viewReset" class="wide">Reset zoom, position and crop</button>${fz ? '' : `<h3>Length</h3>${num('in', o.in, 'Starts at (clip seconds)')}${num('out', o.out, 'Ends at (clip seconds)')}`}`) + `</div>
     <div class="row2b sep"><button data-act="split">Split at playhead</button><button data-act="del" class="warn">Delete</button></div>`;
  } else if (t === 'cap') {
    h = `<h3>Caption</h3>${txt('t', o.t, 'Text')}${num('a', o.a, 'Starts (clip seconds)')}${num('z', o.z, 'Ends (clip seconds)')}
     <p class="hint">The look, font and size of all captions are in Captions (left).</p><div class="row2b"><button data-act="del" class="warn">Delete caption</button></div>`;
  } else if (t === 'layer') {
    const common = `${rng('x', now('x'), 0, 1, .01, 'Left ↔ right', v => Math.round(v * 100) + '%')}${rng('y', now('y'), 0, 1, .01, 'Up ↕ down', v => Math.round(v * 100) + '%')}${rng('size', now('size'), 24, 160, 1, 'Size', v => Math.round(v) + 'px')}${sel('anim', o.anim, A.ANIMS, 'Animation')}${num('start', o.start, 'Starts (seconds)')}${num('end', o.end, 'Ends (seconds)')}`;
    if (A.isFx(o)) h = A.fxPanel(o, now);
    else if (o.type === 'media') { const xx = A.xel[o.id]; h = `<h3>${o.kind === 'image' ? 'Photo' : 'Video'} layer</h3><p class="hint">${esc(fname(o.file))}${A.fileOf(o) ? '' : ' — file missing. Put it back in the extras folder.'}</p>${chk('full', o.full, 'Fill the whole screen (b-roll)')}${o.full ? rng('z', now('z', 1), 1, 4, .01, 'Zoom', pct) : rng('scale', now('scale'), .1, 1, .01, 'Size', v => Math.round(v * 100) + '%') + rng('x', now('x'), 0, 1, .01, 'Left ↔ right', v => Math.round(v * 100) + '%') + rng('y', now('y'), 0, 1, .01, 'Up ↕ down', v => Math.round(v * 100) + '%') + chk('border', o.border, 'White border + shadow')}${rng('opacity', now('opacity', 1), 0, 1, .02, 'Opacity', v => Math.round(v * 100) + '%')}${o.kind === 'video' ? rng('vol', o.vol ?? 0, 0, 1.5, .05, 'Its sound', v => Math.round(v * 100) + '%') + (o.vol > 0 ? fades(o, 'fadeIn', 'fadeOut', o.end - o.start, 'Fade its sound (dissolve)') : '') + num('in', o.in || 0, 'Starts from (video seconds)') : ''}${sel('anim', o.anim || 'none', { none: 'No animation', fade: 'Fade', pop: 'Pop in', slide: 'Slide up' }, 'Animation')}${num('start', o.start, 'Starts (seconds)')}${num('end', o.end, 'Ends (seconds)')}${xx && xx.dur ? `<p class="hint">Video length ${A.fmtT(xx.dur)}</p>` : ''}`; }
    else if (o.type === 'sticker') { const st = A.STICKERS[o.sticker] || {}; h = `<h3>Sticker</h3><button data-act="pickSticker" class="wide" style="margin-top:0">${esc(st.n || 'Choose')} ▸</button>${st.t ? txt('text', o.text || st.t, st.t.includes('|') ? 'Text (put | between the two parts)' : 'Text inside') : ''}${st.c ? col('color', o.color || st.c, 'Color') : ''}${rng('size', now('size'), 60, 1200, 5, 'Size', v => Math.round(v) + 'px')}${rng('rot', now('rot'), -180, 180, 1, 'Rotate', deg)}${rng('x', now('x'), 0, 1, .01, 'Left ↔ right', v => Math.round(v * 100) + '%')}${rng('y', now('y'), 0, 1, .01, 'Up ↕ down', v => Math.round(v * 100) + '%')}${num('start', o.start, 'Starts (seconds)')}${num('end', o.end, 'Ends (seconds)')}<p class="hint">Drag it on the video to move it. Pull the round corner to resize and turn it.</p>`; }
    else if (o.type === 'card') h = `<h3>Card</h3>${txt('title', o.title, 'Title')}${txt('sub', o.sub || '', 'Small line (optional)')}${sel('theme', o.theme || 'dark', A.CARD_THEMES, 'Card color')}${common}`;
    else h = `<h3>Text${o.role ? ' · ' + o.role : ''}</h3>${txt('text', o.text, 'Text')}${sel('style', o.style, Object.fromEntries(Object.entries(A.STY).map(([k, v]) => [k, v.n])), 'Look')}<label>Font</label><button data-act="pickFont" class="wide" style="margin-top:0">${esc(A.FONTS[o.font]?.n || 'From the look')} ▸</button><label>Word movement</label><button data-act="pickMove" class="wide" style="margin-top:0">${esc(A.MOVES[o.move]?.n || 'None')} ▸</button>${A.MOVES[o.move]?.ac ? col('accent', o.accent || A.MOVES[o.move].ac, 'Movement color') : ''}${common}${sel('sfx', o.sfx || 'none', { auto: 'Auto: ' + A.soundName(A.autoSound(o)), ...A.SFX_NAMES, none: 'No sound' }, 'Sound')}${o.sfx && o.sfx !== 'none' && (o.sfx !== 'auto' || A.autoSound(o)) ? `<button data-act="hearTx" class="wide" style="margin-top:0">▶ Hear it</button>${rng('sfxVol', o.sfxVol ?? 1, 0, 2, .05, 'Volume of the sound', pct)}<p class="hint">${A.textQuiet(o.id) ? 'Quiet here, because another sound plays at almost the same moment. Pick a sound yourself to hear it anyway.' : 'It gets softer by itself while someone is talking.'}</p>` : ''}${rng('rot', now('rot'), -180, 180, 1, 'Rotate', deg)}${chk('behind', o.behind, 'Put text behind me (person)')}${chk('autoColor', o.autoColor, 'Auto color (dark/light background)')}`;
    if (!many) h += keyBar(o);
    h += `<div class="row2b"><button data-act="dup">Duplicate (⌘D)</button><button data-act="del" class="warn">Delete</button></div>`;
  } else if (t === 'aud') {
    const xx = A.xel[o.id];
    h = `<h3>${o.src ? 'Sound of a clip' : 'Audio track'}</h3><p class="hint">${esc(fname(o.file))}${A.fileOf(o) ? '' : ' — file missing. Put it back in the ' + (o.src ? 'video' : 'extras') + ' folder.'}</p>${rng('vol', o.vol, 0, o.src ? 2 : 1.5, .05, 'Volume', v => Math.round(v * 100) + '%')}${fades(o, 'fadeIn', 'fadeOut', o.end - o.start)}<p class="hint">You can also drag the round dots on the block.</p>${linkBox(o)}<h3>Place</h3>${num('start', o.start, 'Starts (seconds)')}${num('end', o.end, 'Ends (seconds)')}${num('in', o.in || 0, 'Starts from (file seconds)')}${xx && xx.dur ? `<p class="hint">File length ${A.fmtT(xx.dur)}</p>` : ''}<div class="row2b"><button data-act="dup">Duplicate (⌘D)</button><button data-act="del" class="warn">Delete</button></div>`;
  } else if (t === 'sfx') {
    h = `<h3>Sound effect</h3>${sel('name', o.name, A.SFX_NAMES, 'Sound')}${rng('vol', o.vol, 0, 1.5, .05, 'Volume', v => Math.round(v * 100) + '%')}${num('at', o.at, 'Plays at (seconds)')}<div class="row2b"><button data-act="hear">▶ Hear it</button><button data-act="del" class="warn">Delete</button></div>`;
  } else if (t === 'note') {
    h = `<h3>Note · ${A.fmtT(o.at)}</h3>${txt('text', o.text, 'What to change')}${sel('status', o.status, { open: 'Not sent yet', sent: 'Sent to AI', done: 'Done', question: 'AI has a question' }, 'Status')}
     ${o.reply ? `<p class="reply"><b>AI editor:</b> ${esc(o.reply)}</p>` : ''}<div class="row2b"><button data-act="del" class="warn">Delete note</button></div>`;
  }
  const sameSel = insp._s === JSON.stringify(A.sels), top = insp.scrollTop; insp._s = JSON.stringify(A.sels); insp.innerHTML = h; insp.scrollTop = sameSel ? top : 0;
  A.emit('inspect', o, t, many);
  A.renderNotes();
};
const goKey = d => { const o = A.findSel(), t = A.keyTime(o), L = d > 0 ? o.keys.filter(k => k.t > t + .02)[0] : o.keys.filter(k => k.t < t - .02).pop(); if (!L) return; const s = 'clip' in o && 'in' in o ? A.timeline().find(s => s.cut === o) : null; A.seek((s ? s.start + (A.clamp(L.t, o.in, s.srcEnd) - o.in) / A.cutSpeed(o) : o.start + L.t) + .001).then(A.renderInspector); };
/* keep the sliders and the diamond button right when the playhead moves over an item with keyframes */
let lastK = 0; A.on('time', () => { const o = A.findSel(); if (!o || !o.keys?.length || A.state.busy || editing || insp.contains(document.activeElement) && document.activeElement.type === 'text') return; clearTimeout(lastK); lastK = setTimeout(() => { if (!editing && A.findSel() === o) A.renderInspector(); }, 60); });
insp.addEventListener('input', e => {
  if (e.target.id === 'kPre') { const v = e.target.value; if (!v) return; A.snap('movement', true); A.selObjs().filter(x => x.s.type === A.sel.type).forEach(({ o }) => A.keyMove(o, v)); A.changed('inspector'); A.renderTimeline(); A.renderInspector(); A.redraw(); return; }
  const k = e.target.dataset.k; if (!k || k === 'colorAmt') return;
  if (!editing) { A.snap('edit', true); editing = true; }
  const el = e.target;
  let v = el.type === 'checkbox' ? el.checked : el.type === 'range' || el.type === 'number' ? +el.value : el.value;
  const objs = A.selObjs().filter(x => x.s.type === (A.sel && A.sel.type));
  const an = A.sel && A.sel.type === 'cut' && ['in', 'out', 'speed', 'freeze'].includes(k) ? A.anchors(objs.map(x => x.o)) : null;
  if (!objs.length) { if (k === 'clean') { A.P.settings.clean = +v; if (+v && !A.state.busy) A.audio(); } else if (k === 'duck') A.P.settings.duck = v ? .35 : 1; else A.P.audio[k] = v; A.setGains(); }
  else objs.forEach(({ o }) => { if (k in o || ['z', 'x', 'y', 'flip', 'ease', 'transDur', 'opacity', 'behind', 'autoColor', 'sub', 'theme', 'border', 'fadeIn', 'fadeOut', 'sIn', 'sOut', 'soft', 'top', 'amount', 'rot', 'color', 'accent', 'speed', 'vol', 'sfx', 'sfxVol', ...A.CROPS].includes(k)) { if ((k === 'text' || k === 't' || k === 'title' || k === 'in' || k === 'out' || k === 'a' || k === 'z' || k === 'start' || k === 'end' || k === 'at') && o !== A.findSel()) return; A.setVal(o, k, v); } if (k === 'out' && o.clip) o.out = Math.max(o.in + .1, o.out); });
  if (an) A.follow(an);
  const prim = A.findSel(); if (prim && A.sel.type === 'note' && k === 'text' && prim.status === 'question') { prim.status = 'open'; }
  const lab = $('iv_' + k); if (lab) lab.textContent = el.type === 'range' ? (k === 'size' ? v + 'px' : k === 'rot' ? v + '°' : /^(fadeIn|fadeOut|sIn|sOut)$/.test(k) ? secs(v) : k === 'transDur' || k === 'soft' ? v.toFixed(2) + 's' : k === 'freeze' ? v.toFixed(1) + 's' : k === 'speed' ? spd(v) : Math.round(v * 100) + '%') : '';
  A.changed('inspector'); A.renderTimeline(); A.redraw();
  if (k === 'vol') A.setGains();
  if (k === 'full') A.renderInspector();
  if (A.sel?.type === 'layer' && prim?.type === 'text' && (k === 'sfx' || k === 'anim')) { A.renderInspector(); A.hearText(prim); }
});
insp.addEventListener('change', () => { editing = false; const o = A.findSel(); if (o && o.keys?.length) A.renderInspector(); });
insp.addEventListener('click', e => {
  const it = e.target.dataset; if (it.it) { A.inspTab = it.it; insp.scrollTop = 0; A.renderInspector(); return; } if (it.whole) { A.wholeTab = it.whole; insp.scrollTop = 0; A.renderInspector(); return; }
  const a = e.target.dataset.act; if (!a) return; const o = A.findSel();
  if (a === 'del') A.deleteSel();
  else if (a === 'split') A.splitAt(A.state.t);
  else if (a === 'freeze') A.freezeAt(A.state.t);
  else if (a === 'spd') { A.snap('speed', true); const an = A.anchors(A.selObjs().map(x => x.o)); A.selObjs().filter(x => x.s.type === 'cut' && !x.o.freeze).forEach(({ o }) => o.speed = +e.target.dataset.v); A.follow(an); A.changed('inspector'); A.renderTimeline(); A.renderInspector(); A.redraw(); }
  else if (a === 'clipFilter') A.showTab('filters');
  else if (a === 'hear') A.previewSfx(o.name);
  else if (a === 'hearTx') A.hearText(o);
  else if (a === 'dup') A.duplicate();
  else if (a === 'group') A.groupSel();
  else if (a === 'unlink') A.unlinkSel();
  else if (a === 'relink') A.relinkSel();
  else if (a === 'resync') A.resync();
  else if (a === 'norm') A.normalizeLoudness();
  else if (a === 'pickTrans') A.pickTrans(o);
  else if (a === 'transAll') { const n = A.setTrans(o.trans || '', true); const L = A.P.cuts.slice(1); L.forEach(c => c.transDur = o.transDur); A.changed('transition'); A.emit('toast', o.trans ? `${A.TRANS[o.trans].n} is now on all ${n} cuts. ⌘Z brings the old ones back.` : 'All transitions removed. ⌘Z brings them back.'); A.renderTimeline(); A.redraw(); }
  else if (a === 'transPlay') { const s = A.timeline().find(s => s.cut === o); if (s && !A.state.busy) { A.playTo(Math.max(0, s.start - 1), Math.min(A.total(), s.start + 1)); } }
  else if (a === 'viewReset') { A.snap('reset', true); A.selObjs().filter(x => x.s.type === 'cut').forEach(({ o }) => Object.assign(o, { z: 1, x: 0, y: 0, rot: 0, flip: false, zoom: false, keys: [], cropL: 0, cropR: 0, cropT: 0, cropB: 0 })); A.changed('inspector'); A.renderTimeline(); A.renderInspector(); A.redraw(); }
  else if (a === 'kAdd') { A.snap('keyframe', true); const k = A.nearKey(o); if (k && o.keys.length) { if (o.keys.length === 1) for (const f in k) if (f !== 't') o[f] = k[f]; o.keys = o.keys.filter(q => q !== k); } else A.addKey(o); A.changed('inspector'); A.renderTimeline(); A.renderInspector(); A.redraw(); }
  else if (a === 'kClear') { A.snap('keyframe', true); o.keys = []; A.changed('inspector'); A.renderTimeline(); A.renderInspector(); A.redraw(); }
  else if (a === 'kPrev') goKey(-1);
  else if (a === 'kNext') goKey(1);
  else if (a === 'pickFont') A.pickFont(o.font, v => A.setSel('font', v));
  else if (a === 'pickMove') A.pickMove(o.move, v => A.setSel('move', v), o.text);
  else if (a === 'pickSticker') A.pickSticker(o.sticker, v => A.setSel('sticker', v));
});

/* change one field on every selected layer of the same kind */
A.setSel = (k, v) => { const p = A.findSel(); if (!p) return; A.snap('edit', true); A.selObjs().filter(x => x.s.type === 'layer' && x.o.type === p.type).forEach(({ o }) => { o[k] = v; if (k === 'move') o.accent = ''; if (k === 'sticker') { o.color = ''; o.text = ''; } if (k === 'fx') { o.color = ''; if (A.EFFECTS[v].m) o.amount = 1; } }); A.changed('inspector'); A.renderTimeline(); A.renderInspector(); A.redraw(); };

/* ---------- add things at the playhead ---------- */
const topTrack = () => -1;
A.addText = (text = 'Your text') => { A.snap('add text', true); const t = A.state.t, l = { id: A.uid(), type: 'text', text, start: t, end: t + 2.5, x: .5, y: .3, size: 84, style: 'box', anim: 'pop', behind: false, autoColor: false, sfx: A.textSfxOn() ? 'auto' : 'none', sfxVol: 1, track: topTrack() }; A.P.layers.push(l); A.changed('add text'); A.hearText(l); A.select('layer', l.id); setTimeout(() => { const i = $('i_text'); i && i.select(); }, 30); };
A.addCard = () => { A.snap('add card', true); const t = A.state.t, l = { id: A.uid(), type: 'card', title: 'Title here', sub: 'small line', theme: 'dark', start: t, end: t + 3, x: .5, y: .42, size: 60, anim: 'slide', track: topTrack() }; A.P.layers.push(l); A.changed('add card'); A.select('layer', l.id); };
A.addSticker = id => { A.snap('add sticker', true); const t = A.state.t, l = { id: A.uid(), type: 'sticker', sticker: id, text: '', color: '', start: t, end: t + 2.5, x: .5, y: .4, size: 320, rot: 0, anim: 'pop', track: topTrack() }; A.P.layers.push(l); A.changed('add sticker'); A.select('layer', l.id); A.seek(Math.min(t + .7, Math.max(t, A.total() - .05))); };
A.addSfx = name => { A.snap('add sfx', true); const s = { id: A.uid(), name, at: A.state.t, vol: .8 }; A.P.sfx.push(s); A.changed('add sfx'); A.select('sfx', s.id); A.previewSfx(name); };
A.addNote = text => { A.snap('add note', true); const n = { id: A.uid(), at: +A.state.t.toFixed(2), text: text || '', status: 'open' }; A.P.notes.push(n); A.changed('add note'); A.select('note', n.id); return n; };

/* ---------- notes panel ---------- */
A.renderNotes = () => {
  const N = [...A.P.notes].sort((a, b) => a.at - b.at), open = N.filter(n => n.status === 'open').length;
  const lab = { open: 'not sent', sent: 'with AI', done: 'done', question: 'question' };
  $('notesList').innerHTML = N.length ? N.map(n => `<li class="st-${n.status}" data-id="${n.id}"><button class="nt">${A.fmtT(n.at)}</button><div><div>${esc(n.text) || '<i>empty note</i>'}</div>${n.reply ? `<div class="reply">AI: ${esc(n.reply)}</div>` : ''}</div><span class="tag">${lab[n.status] || esc(n.status)}</span></li>`).join('') : '<li class="hint">No notes yet. Pause where you want a change, then press + Note.</li>';
  $('bSend').disabled = !open; $('bSend').textContent = open ? `Send ${open} note${open > 1 ? 's' : ''} to AI editor` : 'Send to AI editor';
};
$('notesList').addEventListener('click', e => { const li = e.target.closest('li[data-id]'); if (!li) return; const n = A.P.notes.find(x => x.id === li.dataset.id); if (n) { A.seek(n.at); A.select('note', n.id); } });
$('notesList').addEventListener('keydown', e => e.stopPropagation());
})();
