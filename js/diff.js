/* Aya Editor — what changed between two versions of a project, in plain words.
   A.changesOf(a, b) → [{at, what}] for the chat. A.lessonsOf(a, b) → [{key, text, why, scope, set?}] for Wrap up. Both only read. */
(() => {
const A = window.A;
const by = L => new Map((L || []).map(x => [x.id, x])), near = (a, b, d = .02) => Math.abs((+a || 0) - (+b || 0)) <= d, s1 = n => (+n).toFixed(1).replace(/\.0$/, ''), pl = (n, w) => n + ' ' + w + (n === 1 ? '' : 's'), pc = v => Math.round(v * 100) + '%';
const names = { text: 'text', card: 'card', sticker: 'sticker', filter: 'color filter', effect: 'effect', media: 'picture on top' };
const nameOf = l => l.type === 'sticker' ? 'the ' + (A.STICKERS[l.sticker]?.n || 'sticker').toLowerCase() + ' sticker' : l.type === 'filter' ? 'the ' + (A.LOOKS[l.look]?.n || 'color') + ' filter' : l.type === 'effect' ? 'the ' + (A.EFFECTS[l.fx]?.n || '') + ' effect' : l.type === 'media' ? String(l.file).split('/').pop() : 'the ' + l.type + ' "' + String(l.text || l.title || '').slice(0, 40) + '"';
const lineOf = p => { let t = 0; const sp = +p.settings?.speed || 1; return (p.cuts || []).map(c => { const len = c.freeze > 0 ? c.freeze : (c.out - c.in) / (sp * (+c.speed || 1)), q = { c, start: t, len }; t += len; return q; }); };
const total = L => L.reduce((a, q) => a + q.len, 0), med = a => a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : 0;
const top = (L, f) => { const m = {}; (L || []).forEach(x => { const k = f(x); if (k) m[k] = (m[k] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1])[0] || ['', 0]; };

A.changesOf = (a, b) => {
  const out = [], add = (at, what) => out.push({ at: at == null ? null : +(+at).toFixed(2), what });
  if (b.kind === 'carousel') {
    const pa = by(a.pages), n = (b.pages || []).length - (a.pages || []).length; if (n) add(null, (n > 0 ? 'Added ' : 'Removed ') + pl(Math.abs(n), 'page'));
    (b.pages || []).forEach((p, i) => { const o = pa.get(p.id); if (!o) return; if (o.head !== p.head || o.text !== p.text) add(null, `Page ${i + 1}: new words`); else if (JSON.stringify(o) !== JSON.stringify(p)) add(null, `Page ${i + 1}: new design`); }); return out;
  }
  const la = lineOf(a), lb = lineOf(b), ca = new Map(la.map(q => [q.c.id, q])), cb = new Map(lb.map(q => [q.c.id, q])), ta = total(la), tb = total(lb);
  const gone = la.filter(q => !cb.has(q.c.id)), fresh = lb.filter(q => !ca.has(q.c.id));
  if (gone.length) add(null, `Removed ${pl(gone.length, 'clip part')}`); if (fresh.length) add(fresh[0].start, `Added ${pl(fresh.length, 'clip part')}`);
  lb.forEach(q => { const o = ca.get(q.c.id); if (o && !near(o.len, q.len, .05)) add(q.start, `This part went from ${s1(o.len)}s to ${s1(q.len)}s`); });
  const oa = la.map(q => q.c.id).filter(i => cb.has(i)), ob = lb.map(q => q.c.id).filter(i => ca.has(i)); if (oa.join() !== ob.join()) add(0, 'Moved clips to another order');
  let z = 0, tr = 0; lb.forEach(q => { const o = ca.get(q.c.id)?.c; if (!o) return; if (!near(o.z ?? 1, q.c.z ?? 1) || !!o.zoom !== !!q.c.zoom || !near(o.x, q.c.x, .005) || !near(o.y, q.c.y, .005) || JSON.stringify(o.keys || []) !== JSON.stringify(q.c.keys || [])) z++; if ((o.trans || '') !== (q.c.trans || '')) tr++; }); if (z) add(null, `Changed the zoom or position on ${pl(z, 'clip')}`); if (tr) add(null, `Changed ${pl(tr, 'transition')}`);
  for (const [k, n, tOf, nm] of [['layers', 'layer', l => l.start, nameOf], ['sfx', 'sound', x => x.at, x => 'a ' + (A.SFX_NAMES[x.name] || x.name).toLowerCase() + ' sound'], ['audios', 'sound', x => x.start, x => String(x.file).split('/').pop()]]) {
    const ma = by(a[k]), mb = by(b[k]); (b[k] || []).forEach(x => { const o = ma.get(x.id); if (!o) add(tOf(x), 'Added ' + nm(x)); else { const { start, end, at, track, ...p } = o, { start: s2, end: e2, at: at2, track: t2, ...q } = x; if (JSON.stringify(p) !== JSON.stringify(q)) add(tOf(x), 'Changed ' + nm(x)); } }); (a[k] || []).forEach(x => { if (!mb.has(x.id)) add(tOf(x), 'Removed ' + nm(x)); });
  }
  const ka = by(a.captions), ce = (b.captions || []).filter(c => ka.has(c.id) && ka.get(c.id).t !== c.t); if (ce.length) add(null, ce.length === 1 ? `Fixed a caption: "${ce[0].t.slice(0, 40)}"` : `Fixed ${ce.length} captions`);
  const S = a.settings || {}, T = b.settings || {}, lab = { capStyle: 'caption look', capSize: 'caption size', capWords: 'words per caption', capY: 'caption position', capFont: 'caption font', capMove: 'caption movement', color: 'color of the whole video', speed: 'video speed', clean: 'noise cleaning', duck: 'music while talking', maxLen: 'max length' }; for (const k in lab) if (JSON.stringify(S[k] ?? '') !== JSON.stringify(T[k] ?? '')) add(null, 'Changed the ' + lab[k]);
  if (!near(a.audio?.music, b.audio?.music, .005)) add(null, `Music is ${b.audio.music > a.audio.music ? 'louder' : 'lower'} (${pc(b.audio.music)})`); if ((a.audio?.musicFile || '') !== (b.audio?.musicFile || '')) add(null, 'Changed the music'); if (!near(a.audio?.voice, b.audio?.voice, .005)) add(null, 'Changed the voice volume');
  if (!near(ta, tb, .3) && out.length) add(null, `The video is ${s1(tb)}s now (it was ${s1(ta)}s)`); return out;
};

/* what Aya's own changes say about her taste. a = made by the AI or Make my edit, b = after her changes */
A.lessonsOf = (a, b) => {
  const out = [], add = (key, text, why, o = {}) => out.push({ key, text, why, scope: 'all', ...o });
  if (b.kind === 'carousel') {
    const pa = by(a.pages), P = (b.pages || []).filter(p => pa.has(p.id)), ch = (f, d) => P.filter(p => JSON.stringify(pa.get(p.id)[f] ?? d) !== JSON.stringify(p[f] ?? d)), C = { scope: 'carousel' };
    const st = ch('style'); if (st.length >= 2 || st.length && P.length < 3) { const [k, n] = top(st, p => p.style); if (n > 1 || P.length < 3) add('car.style:' + k, `Carousel style: ${A.PSTYLES[k]?.n || k}`, `You chose it on ${pl(n, 'page')}`, { ...C, car: { style: k } }); }
    const f = ch('font', ''); if (f.length >= 2) { const [k] = top(f, p => p.font); if (k) add('car.font:' + k, `Carousel font: ${A.FONTS[k]?.n || k}`, 'You changed the font', C); }
    const z = P.filter(p => pa.get(p.id).size && p.size && Math.abs(p.size / pa.get(p.id).size - 1) > .08); if (z.length >= 2) { const up = z.filter(p => p.size > pa.get(p.id).size).length > z.length / 2; add('car.size:' + up, `Carousel text a little ${up ? 'bigger' : 'smaller'} than usual`, `You changed it on ${pl(z.length, 'page')}`, C); }
    const y = P.filter(p => Math.abs((p.y ?? .6) - (pa.get(p.id).y ?? .6)) > .08); if (y.length >= 2) { const m = med(y.map(p => p.y)); add('car.y:' + (m < .4 ? 'top' : m > .6 ? 'low' : 'mid'), `Carousel text ${m < .4 ? 'near the top' : m > .6 ? 'in the lower part' : 'in the middle'}`, `You moved it on ${pl(y.length, 'page')}`, C); } return out;
  }
  const S = a.settings || {}, T = b.settings || {}, dif = k => JSON.stringify(S[k] ?? '') !== JSON.stringify(T[k] ?? ''), W = n => +n === 1 ? '1 word at a time' : n + ' words at a time';
  if (dif('capWords')) add('capWords', `Captions: ${W(T.capWords)}`, `You changed it from ${S.capWords} to ${T.capWords}`, { set: { capWords: T.capWords } });
  if (dif('capStyle')) add('capStyle', `Caption look: ${A.STY[T.capStyle]?.n || T.capStyle}`, `It was ${A.STY[S.capStyle]?.n || S.capStyle}`, T.capStyle === 'copied' ? {} : { set: { capStyle: T.capStyle } });
  if (dif('capSize')) add('capSize', `Captions a little ${T.capSize > S.capSize ? 'bigger' : 'smaller'} (${T.capSize})`, `It was ${S.capSize}`, { set: { capSize: T.capSize } });
  if (dif('capFont') && T.capFont) add('capFont', `Caption font: ${A.FONTS[T.capFont]?.n || T.capFont}`, 'You changed the font', { set: { capFont: T.capFont } });
  if (dif('capMove') && T.capMove) add('capMove', `Caption movement: ${A.MOVES[T.capMove]?.n || T.capMove}`, 'You picked this movement', { set: { capMove: T.capMove } });
  if (Math.abs((T.capY ?? .615) - (S.capY ?? .615)) > .02) add('capY', `Captions ${T.capY < S.capY ? 'higher' : 'lower'} on the screen`, 'You moved them', { set: { capY: T.capY } });
  if (dif('color')) add('color', T.color === 'none' ? 'No color filter on the whole video' : `Color of the whole video: ${A.LOOKS[T.color]?.n || 'Match inspo'}`, `It was ${S.color === 'none' ? 'Original' : A.LOOKS[S.color]?.n || S.color}`, T.color === 'match' ? {} : { set: { color: T.color } });
  if (dif('speed')) add('speed', `Video speed: ${T.speed}x`, `It was ${S.speed}x`, { set: { speed: T.speed } });
  if (!near(a.audio?.music, b.audio?.music, .015)) add('music', `Music at ${pc(b.audio.music)}`, `You made it ${b.audio.music > a.audio.music ? 'louder' : 'lower'} (it was ${pc(a.audio.music)})`, { music: b.audio.music });
  if ((+S.duck < 1) !== (+T.duck < 1)) add('duck', +T.duck < 1 ? 'Lower the music while I talk' : 'Do not lower the music while I talk', 'You changed this', { set: { duck: T.duck } });
  const la = lineOf(a), lb = lineOf(b), ia = new Map(la.map(q => [q.c.id, q])), ib = new Map(lb.map(q => [q.c.id, q]));
  if (la.length && lb.length && lb[0].c.id !== la[0].c.id && ia.has(lb[0].c.id) && ib.has(la[0].c.id)) { const cap = (b.captions || []).find(k => k.clip === lb[0].c.clip && k.z > lb[0].c.in && k.a < lb[0].c.out); add('first', cap ? `Start the video with the part "${cap.t.slice(0, 50)}"` : 'Start with a different part than the first thing I filmed', 'You moved this clip to the front', { scope: 'video' }); }
  const L = q => q.filter(x => !(x.c.freeze > 0)).map(x => x.len), m1 = med(L(la)), m2 = med(L(lb)); if (la.length > 2 && lb.length > 2 && Math.abs(m2 - m1) > .4 && Math.abs(m2 / m1 - 1) > .2) add('clipLen', `Clips about ${s1(m2)} seconds long`, `${m2 < m1 ? 'Shorter' : 'Longer'} than before (${s1(m1)})`);
  const cut = la.filter(q => !ib.has(q.c.id)).length; if (cut >= 3 && cut / la.length > .2) add('tight', 'Cut more: keep only the strongest parts', `You removed ${cut} parts`);
  const ma = by(a.layers), mb = by(b.layers), del = (a.layers || []).filter(l => !mb.has(l.id)), nu = (b.layers || []).filter(l => !ma.has(l.id));
  for (const t of ['sticker', 'effect', 'filter']) { const f = t === 'sticker' ? 'sticker' : t === 'effect' ? 'fx' : 'look', D = del.filter(l => l.type === t), N = nu.filter(l => l.type === t), lab = k => (t === 'sticker' ? A.STICKERS[k]?.n : t === 'effect' ? A.EFFECTS[k]?.n : A.LOOKS[k]?.n) || k;
    if (D.length && !N.length && !(b.layers || []).some(l => l.type === t)) add('no.' + t, `No ${t === 'filter' ? 'color filters' : t + 's'}`, `You removed ${D.length} that ${D.length === 1 ? 'was' : 'were'} added for you`); else if (D.length) { const [k, n] = top(D, l => l[f]); if (k && !N.some(l => l[f] === k)) add(`no.${t}:${k}`, `No ${lab(k)} ${t}`, `You removed ${n}`); }
    if (N.length) { const [k, n] = top(N, l => l[f]); if (k) add(`${t}:${k}`, `${lab(k)} ${t}`, `You added ${n === 1 ? 'it' : 'it ' + n + ' times'}`); } }
  const tn = nu.filter(l => l.type === 'text'), tc = (b.layers || []).filter(l => l.type === 'text' && ma.has(l.id) && ((ma.get(l.id).font || '') !== (l.font || '') || ma.get(l.id).style !== l.style)), [tf, tnn] = top([...tn, ...tc], l => l.font ? 'f:' + l.font : l.style ? 's:' + l.style : ''); if (tf && (tc.length || tnn > 1)) { const k = tf.slice(2); add('textLook:' + tf, tf[0] === 'f' ? `${A.FONTS[k]?.n || k} font for text` : `Text look: ${A.STY[k]?.n || k}`, `You used it on ${pl(tnn, 'text')}`, tf[0] === 's' && tc.some(l => l.role === 'hook') ? { set: { hookStyle: k } } : {}); }
  const sa = by(a.sfx), sb = by(b.sfx), sd = (a.sfx || []).filter(x => !sb.has(x.id)), sn = (b.sfx || []).filter(x => !sa.has(x.id)); if (sd.length >= 2 && sd.length >= (a.sfx || []).length * .6 && !sn.length) add('sfxLess', 'Fewer sound effects', `You removed ${sd.length}`, (b.sfx || []).length ? {} : { set: { autoSfx: false } }); if (sn.length) { const [k, n] = top(sn, x => x.name); add('sfx:' + k, `${A.SFX_NAMES[k] || k} sound effect`, `You added ${n === 1 ? 'it' : 'it ' + n + ' times'}`); }
  const tr = lb.filter(q => ia.has(q.c.id) && q.c.trans && (ia.get(q.c.id).c.trans || '') !== q.c.trans), [tk, tkn] = top(tr, q => q.c.trans); if (tk) add('trans:' + tk, `Transition: ${A.TRANS[tk]?.n || tk}`, `You put it on ${pl(tkn, 'cut')}`); const tg = la.filter(q => q.c.trans && ib.has(q.c.id) && !ib.get(q.c.id).c.trans); if (tg.length >= 2 && !tk) add('no.trans', 'Fewer transitions', `You removed ${tg.length}`);
  const ka = by(a.captions), fix = {}; (b.captions || []).forEach(c => { const o = ka.get(c.id); if (!o || o.t === c.t) return; const x = o.t.split(/\s+/), y = c.t.split(/\s+/); if (x.length === y.length) x.forEach((w, i) => { const p = w.replace(/[.,!?"]/g, ''), q = y[i].replace(/[.,!?"]/g, ''); if (p && q && p !== q && p.toLowerCase() !== q.toLowerCase()) fix[p] = q; }); }); Object.entries(fix).slice(0, 4).forEach(([p, q]) => add('word:' + p.toLowerCase(), `Write "${q}", not "${p}"`, 'You fixed this caption'));
  return out;
};
})();
