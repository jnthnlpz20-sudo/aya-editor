/* Aya Editor — the big pickers (fonts, word movements, stickers) and moving things right on the video. */
(() => {
const A = window.A, $ = A.$, esc = A.esc, store = A.store, W = A.W, H = A.H;

/* ---------- picker: moving tiles, search, favorites ---------- */
const dlg = $('pick'), list = $('pickList'); let P = null, tiles = [], raf = 0, t0 = 0;
const favs = k => store.get('fav_' + k, []);
function build() {
  const q = $('pickQ').value.trim().toLowerCase(), fv = favs(P.key), all = P.items.filter(x => !q || (x.n + ' ' + (x.k || '') + ' ' + (P.groups[x.g] || '')).toLowerCase().includes(q));
  const tile = x => `<div class="pi"><button type="button" data-id="${x.id}" aria-pressed="${(P.cur || '') === x.id}"><canvas width="${P.w}" height="${P.h}"></canvas><span>${esc(x.n)}</span></button>${x.id ? `<button type="button" class="fv" data-fav="${x.id}" aria-pressed="${fv.includes(x.id)}" aria-label="Favorite: ${esc(x.n)}">${fv.includes(x.id) ? '★' : '☆'}</button>` : ''}${x.del ? `<button type="button" class="fv dl" data-del="${x.id}" aria-label="Delete the preset ${esc(x.n)}" title="Delete this preset">✕</button>` : ''}</div>`;
  const sec = (t, L) => L.length ? `<h3>${esc(t)}</h3><div class="pg${P.small ? ' sm' : ''}">${L.map(tile).join('')}</div>` : '';
  const keep = list.scrollTop;
  list.innerHTML = (all.length ? sec('Favorites', all.filter(x => x.id && fv.includes(x.id))) + (P.none && !q ? sec('Default', [P.none]) : '') + Object.entries(P.groups).map(([g, n]) => sec(n, all.filter(x => x.g === g))).join('') : '<p class="hint">Nothing found. Try another word.</p>');
  list.scrollTop = keep;
  tiles = [...list.querySelectorAll('canvas')].map(c => ({ c, g: c.getContext('2d'), x: P.items.concat(P.none || []).find(i => i.id === c.closest('button').dataset.id) }));
}
function tick(now) {
  if (!dlg.open) { raf = 0; return; }
  const b = list.getBoundingClientRect(), t = (now - t0) / 1000 + .9;
  for (const { c, g, x } of tiles) { const r = c.getBoundingClientRect(); if (r.bottom < b.top || r.top > b.bottom) continue; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, P.w, P.h); g.save(); P.draw(g, x, t); g.restore(); }
  raf = requestAnimationFrame(tick);
}
A.openPick = open; function open(o) { if (A.state.busy) A.stop(); P = o; $('pickT').textContent = o.title; $('pickQ').value = ''; build(); list.scrollTop = 0; dlg.showModal(); t0 = performance.now(); A.loadFonts(); if (!raf) raf = requestAnimationFrame(tick); }
$('pickQ').oninput = build; $('pickX').onclick = () => dlg.close();
dlg.addEventListener('keydown', e => e.stopPropagation());
dlg.addEventListener('click', e => {
  if (e.target === dlg) { dlg.close(); return; }
  const dl = e.target.closest('[data-del]'); if (dl) { P.drop(dl.dataset.del); P.items = P.items.filter(x => x.id !== dl.dataset.del); build(); return; }
  const f = e.target.closest('[data-fav]'); if (f) { const id = f.dataset.fav, L = favs(P.key); store.set('fav_' + P.key, L.includes(id) ? L.filter(x => x !== id) : [...L, id]); build(); return; }
  const b = e.target.closest('button[data-id]'); if (b) { dlg.close(); P.pick(b.dataset.id); }
});
const ent = o => Object.entries(o).map(([id, x]) => ({ id, ...x }));
const sample = t => (t || '').split(/\s+/).slice(0, 4).join(' ') || 'This is your caption';
A.pickFont = (cur, pick) => open({ key: 'fonts', title: 'Choose a font', cur, pick, w: 300, h: 130, groups: { all: 'All fonts' }, none: { id: '', n: 'From the look' }, items: ent(A.FONTS).map(x => ({ ...x, g: 'all' })), draw: (g, x) => A.styled(g, x.id ? 'So pretty, omg!' : 'Same as the look', 34, 150, 65, 270, 'clean', { font: x.id }) });
A.pickMove = (cur, pick, text) => { const s = sample(text), n = s.split(' ').length; open({ key: 'moves', title: 'Choose a movement', cur, pick, w: 300, h: 160, groups: A.MOVE_GROUPS, none: { id: '', n: 'From the look' }, items: ent(A.MOVES), draw: (g, x, t) => { const d = n * .38, u = t % (d + 1); A.styled(g, s, 38, 150, 80, 260, 'outline', { move: x.id, prog: Math.min(.999, u / d), dur: d, t: u }); } }); };
A.pickSticker = (cur, pick) => open(A.optSticker(cur, pick)); A.optSticker = (cur, pick) => ({ key: 'stickers', title: 'Choose a sticker', cur, pick, w: 200, h: 200, small: 1, groups: A.STICKER_GROUPS, items: ent(A.STICKERS), draw: (g, x, t) => { g.translate(100, 100); g.scale(1.65, 1.65); A.stickerArt(g, x.id, t % 2.8); } });
/* transitions: the tiles use the two real pictures of this cut */
A.pickTrans = async cut => { const o = await A.optTrans(cut); if (o) open(o); };
A.optTrans = async cut => {
  const tl = A.timeline(), i = tl.findIndex(s => s.cut === cut); if (i < 1) return null; const W2 = 135, H2 = 168, pics = [];
  for (const [c, src] of [[tl[i - 1].cut, tl[i - 1].srcEnd - .04], [cut, cut.in]]) { const k = document.createElement('canvas'); k.width = W2; k.height = H2; const g = k.getContext('2d'), m = A.media[c.clip]; g.translate(0, -20); g.scale(W2 / W, W2 / W); if (m && m.el) { const q = A.altOf(m); if (Math.abs(q.el.currentTime - src) > .005 || q.el.readyState < 2) { q.el.currentTime = src; await Promise.race([A.once(q.el, 'seeked'), new Promise(r => setTimeout(r, 1500))]); } A.frameOf(g, q.el, c, src); } pics.push(k); }
  // two almost equal pictures (a jump cut): show the second one mirrored in black and white, so the movement is easy to see
  const px = pics.map(k => { const q = document.createElement('canvas'); q.width = q.height = 12; const g = q.getContext('2d', { willReadFrequently: true }); g.drawImage(k, 0, 0, 12, 12); return g.getImageData(0, 0, 12, 12).data; }); let df = 0; px[0].forEach((v, i) => df += Math.abs(v - px[1][i]));
  if (df / px[0].length < 22) { const k = document.createElement('canvas'); k.width = W2; k.height = H2; const g = k.getContext('2d'); g.translate(W2, 0); g.scale(-1, 1); g.filter = 'grayscale(1) brightness(1.2)'; g.drawImage(pics[1], 0, 0); pics[1] = k; }
  return ({ key: 'trans', title: 'Choose a transition', cur: cut.trans || '', w: W2, h: H2, small: 1, groups: A.TRANS_GROUPS, none: { id: '', n: 'None' }, items: ent(A.TRANS).map((x, i) => ({ ...x, o: (i % 7) * .23 })),
    pick: id => { A.setTrans(id); if (id) { const s = A.timeline().find(s => s.cut === cut); if (s) A.playTo(Math.max(0, s.start - .8), Math.min(A.total(), s.start + .9)).then(() => A.seek(s.start)); } else A.redraw(); },
    draw: (g, x, t) => { if (!x.id) { g.drawImage(t % 2 < 1 ? pics[0] : pics[1], 0, 0); return; } const d = x.d * 1.5, L = d + .7, u = (t + x.o) % (L * 2), back = u > L, v = (u % L) - .35, p = A.clamp(v / d, 0, 1), [a, b] = back ? [pics[1], pics[0]] : pics; if (p <= 0) g.drawImage(a, 0, 0); else if (p >= 1) g.drawImage(b, 0, 0); else x.f(g, a, b, p, W2, H2); } });
};
/* color filters and effects: the tiles show the real video at the playhead */
const here = async (w, h) => {
  const k = document.createElement('canvas'); k.width = w; k.height = h; const g = k.getContext('2d'), z = Math.max(w / W, h / H), i = A.cutAt(A.state.t), el = i && A.media[i.cut.clip]?.el;
  g.fillStyle = '#6d6a72'; g.fillRect(0, 0, w, h); g.translate((w - W * z) / 2, (h - H * z) * .4); g.scale(z, z);
  if (el && el.videoWidth) { const s = A.P.settings, keep = [s.color, s.colorAdj]; s.color = 'none'; s.colorAdj = {}; A.frameOf(g, el, i.cut, i.src); [s.color, s.colorAdj] = keep; }
  else { const q = g.createLinearGradient(0, 0, W, H); ['#f6c9a8', '#d96c6c', '#4f7f5c', '#3d6fb0', '#1c1b22'].forEach((c, n) => q.addColorStop(n / 4, c)); g.fillStyle = q; g.fillRect(0, 0, W, H); }
  return k;
};
A.pickLook = async (...a) => open(await A.optLook(...a));
A.optLook = async (cur, pick, { title, whole } = {}) => {
  const w = 135, h = 168, im = await here(w, h), mine = A.myLooks(), done = new Map();
  const items = [...(whole && A.P.settings.grade ? [{ id: 'match', n: 'Match inspo', g: 'basic', k: 'copy style' }] : []), ...mine.map(x => ({ id: x.id, n: x.n, g: 'mine', del: 1, my: x })), ...ent(A.LOOKS)];
  return ({ key: 'looks', title, cur: cur || (whole ? 'none' : ''), pick, w, h, small: 1, groups: A.LOOK_GROUPS, none: { id: 'none', n: whole ? 'Original' : 'No filter' }, items, drop: A.dropLook,
    draw: (g, x) => { let c = done.get(x.id); if (!c) { c = document.createElement('canvas'); c.width = w; c.height = h; const q = c.getContext('2d'); q.drawImage(im, 0, 0); if (x.id === 'match') { const s = A.P.settings, o = s.color; s.color = 'match'; q.filter = A.filterFor(A.media[A.cutAt(A.state.t)?.cut.clip]?.el); s.color = o; q.drawImage(im, 0, 0); q.filter = 'none'; } else if (x.id !== 'none') A.grade(q, x.my ? { look: x.my.look, amount: x.my.amount, adj: x.my.adj } : { look: x.id }); done.set(x.id, c); } g.drawImage(c, 0, 0); } });
};
A.pickEffect = async (...a) => open(await A.optEffect(...a));
A.optEffect = async (cur, pick) => {
  const w = 135, h = 168, im = await here(w, h), B = document.createElement('canvas'); B.width = w; B.height = h; const q = B.getContext('2d');
  return ({ key: 'fx', title: 'Choose an effect', cur, pick, w, h, small: 1, groups: A.FX_GROUPS, items: ent(A.EFFECTS),
    draw: (g, x, t) => { const d = x.L ? x.L : 2.6, u = t % (d + (x.L ? .8 : 0)); q.setTransform(1, 0, 0, 1, 0, 0); q.globalAlpha = 1; q.drawImage(im, 0, 0); q.setTransform(w / W, 0, 0, h / H, 0, 0); A.effect(q, { fx: x.id, amount: x.m ? 1 : .8 }, Math.min(x.L ? u : t, x.L ? d : 1e9), x.L ? d : x.g === 'basic' ? 2.6 : 6); g.drawImage(B, 0, 0); } });
};
$('bAddSticker').onclick = () => A.pickSticker('', id => A.addSticker(id));

/* ---------- caption font + movement ---------- */
const setCap = (k, v) => { A.snap('settings', true); A.P.settings[k] = v; if (k === 'capMove') A.P.settings.capAccent = ''; A.changed('settings'); capUI(); A.redraw(); };
function capUI() { const s = A.P.settings, m = A.MOVES[s.capMove]; $('bCapFont').textContent = (A.FONTS[s.capFont]?.n || 'From the look') + ' ▸'; $('bCapMove').textContent = (m?.n || 'From the look') + ' ▸'; $('capAccRow').hidden = !m?.ac; if (m?.ac) $('capAcc').value = s.capAccent || m.ac; }
$('bCapFont').onclick = () => A.pickFont(A.P.settings.capFont, v => setCap('capFont', v));
$('bCapMove').onclick = () => A.pickMove(A.P.settings.capMove, v => setCap('capMove', v));
let acc = false; $('capAcc').oninput = () => { if (!acc) { A.snap('settings', true); acc = true; } A.P.settings.capAccent = $('capAcc').value; A.changed('settings'); A.redraw(); }; $('capAcc').onchange = () => { acc = false; };
const sync = A.syncSettingsUI; A.syncSettingsUI = () => { sync(); capUI(); }; A.on('change', capUI); capUI();

/* ---------- move, resize and turn things right on the video ---------- */
const cv = A.cv, box = $('box'), mc = document.createElement('canvas'); mc.width = mc.height = 8; const mg = mc.getContext('2d');
A.layerBox = l => {
  if (A.isFx(l)) return null;
  if (l.type === 'sticker') return { w: l.size * .96, h: l.size * .96 };
  if (l.type === 'card') { const s = l.size || 60; return { w: 840, h: s * 1.3 + (l.sub ? s * .95 : 0) + 64 }; }
  if (l.type === 'media') { const x = A.xel[l.id]; if (l.full || !x || !(x.w > 0)) return null; const w = W * (+l.scale || .6); return { w, h: w * x.h / x.w }; }
  const r = A.styled(mg, l.text || ' ', l.size || 80, 0, 0, 860, l.style || 'box', { font: l.font }) || { w: 80, h: 80 }; return { w: r.w + 30, h: r.h + 10 };
};
const selLayer = () => { const s = A.sel, o = s && s.type === 'layer' && A.findSel(); return o && A.state.t >= o.start && A.state.t < o.end ? o : null; };
function place() {
  const l0 = !A.state.busy && selLayer(), l = l0 && A.layerAt(l0, A.state.t), r = l && A.layerBox(l); box.hidden = !r; if (!r) return;
  box.style.cssText = `left:${(l.x - r.w / W / 2) * 100}%;top:${(l.y - r.h / H / 2) * 100}%;width:${r.w / W * 100}%;height:${r.h / H * 100}%;transform:rotate(${+l.rot || 0}deg)`;
}
A.on('time', place); A.on('busy', place); A.on('change', place);
const ri = A.renderInspector; A.renderInspector = () => { ri(); place(); };
const at = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; };
const hit = p => { const L = A.visibleLayers(A.state.t), top = [...L.filter(l => l.type === 'media'), ...L.filter(l => l.type !== 'media')].reverse(), cur = selLayer(), T = A.state.t; if (cur && L.includes(cur)) top.unshift(cur); return top.find(l0 => { const l = A.layerAt(l0, T), r = A.layerBox(l); if (!r) return false; const a = -(+l.rot || 0) * Math.PI / 180, dx = p.x - l.x * W, dy = p.y - l.y * H, x = dx * Math.cos(a) - dy * Math.sin(a), y = dx * Math.sin(a) + dy * Math.cos(a); return Math.abs(x) < Math.max(40, r.w / 2) && Math.abs(y) < Math.max(40, r.h / 2); }); };
let d = null; const guide = (v, h) => { $('gv').style.display = v ? 'block' : 'none'; $('gh').style.display = h ? 'block' : 'none'; };
cv.addEventListener('pointerdown', e => { if (A.state.busy || e.button) return; const p = at(e), l = hit(p);
  if (!l) { const s = A.sel && A.sel.type === 'cut' && A.cutAt(A.state.t), c = s && s.cut.id === A.sel.id ? s.cut : null; if (!c) { if (A.sel) A.select(null); return; } d = { cut: c, p, x: A.keyAt(c, 'x', s.src) || 0, y: A.keyAt(c, 'y', s.src) || 0 }; cv.setPointerCapture(e.pointerId); e.preventDefault(); return; }
  if (selLayer() !== l) A.select('layer', l.id); const q = A.layerAt(l, A.state.t); d = { l, p, x: q.x, y: q.y }; cv.setPointerCapture(e.pointerId); e.preventDefault(); });
cv.addEventListener('pointermove', e => {
  if (!d) { if (!A.state.busy) cv.style.cursor = hit(at(e)) ? 'move' : A.sel?.type === 'cut' ? 'grab' : ''; return; } const p = at(e), dx = p.x - d.p.x, dy = p.y - d.p.y; if (!d.on) { if (Math.hypot(dx, dy) < 8) return; A.snap('move', true); d.on = true; }
  if (d.cut) { let x = A.clamp(d.x + dx / W, -1, 1), y = A.clamp(d.y + dy / H, -1, 1); if (Math.abs(x) < .012) x = 0; if (Math.abs(y) < .008) y = 0; guide(!x, !y); A.setVal(d.cut, 'x', +x.toFixed(4)); A.setVal(d.cut, 'y', +y.toFixed(4)); A.redraw(); return; }
  let x = A.clamp(d.x + dx / W, 0, 1), y = A.clamp(d.y + dy / H, 0, 1); const v = Math.abs(x - .5) < .012, h = Math.abs(y - .5) < .008; if (v) x = .5; if (h) y = .5; guide(v, h); A.setVal(d.l, 'x', +x.toFixed(4)); A.setVal(d.l, 'y', +y.toFixed(4)); A.redraw();
});
const end = () => { guide(); if (d && d.on) { A.changed('move'); A.renderInspector(); } d = null; }; cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
cv.addEventListener('dblclick', () => { const i = $('i_text') || $('i_title'); if (i) { i.focus(); i.select(); } });
let z = null; const hd = $('boxH');
hd.addEventListener('pointerdown', e => { const l = selLayer(); if (!l) return; const p = at(e), k = l.type === 'media' ? 'scale' : 'size', q = A.layerAt(l, A.state.t); z = { l, q, k, v: +q[k] || 80, rot: +q.rot || 0, r: Math.hypot(p.x - q.x * W, p.y - q.y * H) || 1, a: Math.atan2(p.y - q.y * H, p.x - q.x * W) }; hd.setPointerCapture(e.pointerId); e.preventDefault(); });
hd.addEventListener('pointermove', e => {
  if (!z) return; if (!z.on) { A.snap('resize', true); z.on = true; } const l = z.l, q = z.q, p = at(e), m = l.type === 'sticker' ? [60, 1400] : z.k === 'scale' ? [.1, 1] : [24, 200];
  const nv = A.clamp(z.v * Math.hypot(p.x - q.x * W, p.y - q.y * H) / z.r, ...m); A.setVal(l, z.k, z.k === 'scale' ? +nv.toFixed(3) : Math.round(nv));
  if (l.type === 'sticker' || l.type === 'text') { let r = z.rot + (Math.atan2(p.y - q.y * H, p.x - q.x * W) - z.a) * 180 / Math.PI; r = ((r + 540) % 360) - 180; A.setVal(l, 'rot', Math.abs(r) < 5 ? 0 : Math.round(r)); }
  A.redraw();
});
const zend = () => { if (z && z.on) { A.changed('resize'); A.renderInspector(); } z = null; }; hd.addEventListener('pointerup', zend); hd.addEventListener('pointercancel', zend);
})();
