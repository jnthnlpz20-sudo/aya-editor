/* Aya Auto Editor — drawing, text looks, animations, text-behind-person, SFX and the player (preview + export). */
(() => {
const A = window.A, W = A.W, H = A.H;
const cv = A.$('cv'), ctx = cv.getContext('2d');
A.cv = cv; A.ctx = ctx;

/* ---------- looks ---------- */
A.FILT = { none: 'none', bright: 'brightness(1.06) contrast(1.08) saturate(1.15)', warm: 'sepia(.12) saturate(1.18) brightness(1.04)', cool: 'saturate(.95) hue-rotate(-8deg) brightness(1.04) contrast(1.04)' };
A.STY = {
  classic: { n: 'Classic TikTok', f: '800 {s}px "AE TikTok"', fill: '#fff', stroke: '#000', sw: .16, mode: 'line' },
  word:    { n: 'Word pop', f: '800 {s}px "AE TikTok"', fill: '#fff', stroke: '#000', sw: .15, mode: 'word', pop: 1, shadow: 1, scale: 1.3 },
  bold:    { n: 'Bold highlight', f: '900 {s}px "AE Mont"', up: 1, fill: '#fff', stroke: '#000', sw: .2, hi: '#ffd60a', mode: 'highlight', pop: 1, shadow: 1 },
  karaoke: { n: 'Karaoke fill', f: '800 {s}px "AE Poppins"', fill: '#fff', stroke: '#000', sw: .16, hi: '#3df5a0', mode: 'karaoke' },
  outline: { n: 'White + outline', f: '900 {s}px "AE Mont"', fill: '#fff', stroke: '#000', sw: .2, mode: 'line' },
  yellow:  { n: 'Yellow + outline', f: '900 {s}px "AE Mont"', fill: '#ffd60a', stroke: '#000', sw: .2, mode: 'line' },
  box:     { n: 'White box', f: '900 {s}px "AE Mont"', fill: '#111', box: '#fff', mode: 'line' },
  block:   { n: 'Subtitle block', f: '800 {s}px "AE TikTok"', fill: '#fff', box: 'rgba(0,0,0,.62)', mode: 'line', scale: .9 },
  color:   { n: 'Color block', f: '900 {s}px "AE Mont"', up: 1, fill: '#111', box: '#ffd60a', mode: 'line', scale: .9 },
  soft:    { n: 'Soft minimal', f: '800 {s}px "AE Nunito"', low: 1, fill: '#fff', shadow: 1, mode: 'line' },
  serif:   { n: 'Aesthetic serif', f: 'italic 700 {s}px "AE Playfair"', fill: '#fff', shadow: 1, mode: 'line', scale: 1.05 },
  big:     { n: 'Big clean (no outline)', f: '900 {s}px "AE Mont"', up: 1, fill: '#fff', shadow: 1, mode: 'line' },
  copied:  { n: 'Copied from inspo (captions)', f: '800 {s}px "AE TikTok"', fill: '#fff', stroke: '#000', sw: .16, mode: 'line' },
  copiedHook: { n: 'Copied from inspo (hook)', f: '900 {s}px "AE Mont"', fill: '#111', box: '#fff', mode: 'line' }
};
const STY_DEF = { copied: { ...A.STY.copied }, copiedHook: { ...A.STY.copiedHook } };
const setCopied = (k, c) => { const o = A.STY[k]; Object.keys(o).forEach(x => delete o[x]); Object.assign(o, STY_DEF[k], c ? { f: c.f || STY_DEF[k].f, fill: c.fill || '#fff', stroke: c.stroke || null, sw: c.sw || .16, box: c.box || null, hi: c.hi || null, mode: c.mode || 'line', up: c.up ? 1 : 0, shadow: c.shadow ? 1 : 0, pop: c.mode === 'word' || c.mode === 'highlight' ? 1 : 0, scale: 1 } : {}); };
A.applyBrand = () => { setCopied('copied', A.P.settings.capCustom); setCopied('copiedHook', A.P.settings.hookCustom); const b = A.P.settings.brand || '#ffd60a'; A.STY.color.box = b; A.STY.bold.hi = b; const lum = (parseInt(b.slice(1, 3), 16) * .299 + parseInt(b.slice(3, 5), 16) * .587 + parseInt(b.slice(5, 7), 16) * .114) / 255; A.STY.color.fill = lum > .6 ? '#111' : '#fff'; CARD.brand = [b, lum > .6 ? '#111' : '#fff', lum > .6 ? '#2a2a2a' : 'rgba(255,255,255,.85)']; };
A.ANIMS = { pop: 'Pop in', slide: 'Slide up', fade: 'Fade', zoomout: 'Zoom out', blur: 'Blur in', words: 'Word by word', type: 'Typewriter', none: 'No animation' };
A.CARD_THEMES = { dark: 'Dark card', light: 'Light card', brand: 'Brand color card', yellow: 'Yellow card', mint: 'Mint card' };

/* styled text. opt: {prog,dur (caption word timing), color (override fill), chars (typewriter), alpha} */
A.styled = (g, t, size, cx, cy, maxW, id, opt = {}) => {
  const st = A.STY[id] || A.STY.outline; if (!t) return; size *= st.scale || 1;
  let txt = st.up ? t.toUpperCase() : st.low ? t.toLowerCase() : t;
  if (opt.chars != null) txt = txt.slice(0, opt.chars);
  let words = txt.split(/\s+/).filter(Boolean); if (opt.words != null) words = words.slice(0, Math.max(1, opt.words)); if (!words.length) return;
  const prog = opt.prog, dur = opt.dur;
  let ai = -1, wStart = 0;
  if (prog != null && prog >= 0 && st.mode !== 'line') { const tot = words.reduce((a, w) => a + w.length + 1, 0); let acc = 0; for (let i = 0; i < words.length; i++) { const nx = acc + words[i].length + 1; if (prog * tot < nx || i === words.length - 1) { ai = i; wStart = acc / tot; break; } acc = nx; } }
  const list = st.mode === 'word' && ai >= 0 ? [words[ai]] : words;
  let sc = 1; if (st.pop && prog != null && dur) { const age = st.mode === 'word' ? (prog - wStart) * dur : prog * dur; sc = 1 + .16 * Math.max(0, 1 - age / .12); }
  g.save(); if (opt.alpha != null) g.globalAlpha = opt.alpha;
  g.translate(cx, cy); g.scale(sc, sc); g.translate(-cx, -cy);
  g.font = st.f.replace('{s}', size); g.textBaseline = 'middle'; g.textAlign = 'left'; g.lineJoin = 'round';
  const sp = g.measureText(' ').width, L = []; let cur = [], cw = 0;
  list.forEach((w, i) => { const ww = g.measureText(w).width, add = cur.length ? sp + ww : ww; if (cur.length && cw + add > maxW) { L.push({ w: cur, width: cw }); cur = []; cw = 0; } cur.push({ t: w, i: st.mode === 'word' ? ai : i, ww }); cw += cur.length > 1 ? sp + ww : ww; });
  if (cur.length) L.push({ w: cur, width: cw });
  const lh = size * 1.2; let y = cy - (L.length * lh) / 2 + lh / 2;
  const fill = opt.color || st.fill, stroke = opt.color && st.stroke ? (opt.color === '#111' ? '#fff' : '#000') : st.stroke;
  L.forEach(line => {
    let x = cx - line.width / 2;
    if (st.box) { const p = size * .3; g.fillStyle = st.box; g.beginPath(); const bx = x - p, by = y - lh / 2 + 2, bw = line.width + p * 2, bh = lh - 4, r = size * .22; g.roundRect ? g.roundRect(bx, by, bw, bh, r) : g.rect(bx, by, bw, bh); g.fill(); }
    line.w.forEach(w => {
      const on = st.mode === 'highlight' ? w.i === ai : st.mode === 'karaoke' ? w.i <= ai : false;
      if (st.shadow) { g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = size * .25; g.shadowOffsetY = size * .06; }
      if (stroke) { g.lineWidth = size * st.sw; g.strokeStyle = stroke; g.strokeText(w.t, x, y); g.shadowColor = 'transparent'; }
      g.fillStyle = on ? st.hi : (st.box ? st.fill : fill); g.fillText(w.t, x, y + (st.box ? size * .04 : 0)); g.shadowColor = 'transparent';
      x += w.ww + sp;
    });
    y += lh;
  });
  g.restore();
  return { h: L.length * lh, w: Math.max(...L.map(l => l.width)) };
};

/* ---------- video ---------- */
const small = document.createElement('canvas'); small.width = 54; small.height = 96; const sctx = small.getContext('2d');
A.cover = (el, cw, ch, z) => { const vw = el.videoWidth, vh = el.videoHeight, s = Math.max(cw / vw, ch / vh) * z; return [(cw - vw * s) / 2, (ch - vh * s) / 2, vw * s, vh * s]; };
A.videoRect = (el, z) => {
  const s = A.P.settings, vertical = el.videoHeight / el.videoWidth > 1.6;
  if (s.fit === 'blur' && !vertical) { const k = Math.min(W / el.videoWidth, H / el.videoHeight) * z, w = el.videoWidth * k, h = el.videoHeight * k; return [(W - w) / 2, (H - h) / 2, w, h, true]; }
  return [...A.cover(el, W, H, z), false];
};
/* "Match inspo" color: compare this clip's look with the inspo's numbers and nudge it there */
const statMap = new WeakMap(), stc = document.createElement('canvas'); stc.width = 27; stc.height = 48; const stx = stc.getContext('2d', { willReadFrequently: true });
A.statsOf = el => {
  let s = statMap.get(el); if (!s) { s = { n: 0, lum: 0, con: 0, sat: 0, warm: 0, last: -9 }; statMap.set(el, s); }
  if (s.n < 8 && el.readyState >= 2 && Math.abs(el.currentTime - s.last) > .8) {
    s.last = el.currentTime; stx.drawImage(el, ...A.cover(el, 27, 48, 1)); const d = stx.getImageData(0, 0, 27, 48).data, n = d.length / 4; let L = 0, L2 = 0, S = 0, R = 0, B = 0;
    for (let i = 0; i < d.length; i += 4) { const r = d[i], g = d[i + 1], b = d[i + 2], l = .299 * r + .587 * g + .114 * b, mx = Math.max(r, g, b), mn = Math.min(r, g, b); L += l; L2 += l * l; S += mx ? (mx - mn) / mx : 0; R += r; B += b; }
    const m = L / n, add = (k, v) => s[k] = (s[k] * s.n + v) / (s.n + 1);
    add('lum', m); add('con', Math.sqrt(Math.max(1, L2 / n - m * m))); add('sat', S / n); add('warm', (R - B) / n); s.n++;
  }
  return s;
};
A.filterFor = el => {
  const c = A.P.settings.color; if (c !== 'match') return A.FILT[c] || 'none';
  const g = A.P.settings.grade, s = el && A.statsOf(el); if (!g || !s || !s.n) return 'none';
  const b = A.clamp(g.lum / Math.max(1, s.lum), .8, 1.25), k = A.clamp(g.con / Math.max(1, s.con), .8, 1.35), sa = A.clamp(g.sat / Math.max(.02, s.sat), .6, 1.5), dw = g.warm - s.warm;
  return `brightness(${b.toFixed(3)}) contrast(${k.toFixed(3)}) saturate(${sa.toFixed(3)})` + (dw > 6 ? ` sepia(${A.clamp(dw / 120, 0, .25).toFixed(3)})` : dw < -6 ? ` hue-rotate(${A.clamp(dw / 2, -12, 0).toFixed(1)}deg)` : '');
};
function drawVideo(g, el, z) {
  if (!el || !el.videoWidth) { g.fillStyle = '#141416'; g.fillRect(0, 0, W, H); return; }
  const f = A.filterFor(el), r = A.videoRect(el, z);
  if (r[4]) { sctx.drawImage(el, ...A.cover(el, 54, 96, 1)); g.imageSmoothingEnabled = true; g.filter = f === 'none' ? 'brightness(.7)' : f + ' brightness(.7)'; g.drawImage(small, 0, 0, W, H); }
  g.filter = f; g.drawImage(el, r[0], r[1], r[2], r[3]); g.filter = 'none';
}

/* ---------- person cut-out (text behind person) ---------- */
A.seg = { ready: false, busy: false, mask: null, failed: false, inst: null };
A.seg.init = async () => {
  if (A.seg.ready || A.seg.failed) return A.seg.ready;
  if (A.seg.initP) return A.seg.initP;
  A.seg.initP = (async () => {
    try {
      if (!window.SelfieSegmentation) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'lib/seg/selfie_segmentation.js'; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
      const inst = new SelfieSegmentation({ locateFile: f => 'lib/seg/' + f });
      inst.setOptions({ modelSelection: 0, selfieMode: false });
      inst.onResults(r => { A.seg.mask = r.segmentationMask; });
      await inst.initialize(); A.seg.inst = inst; A.seg.ready = true;
    } catch (e) { console.warn('segmentation off', e); A.seg.failed = true; }
    return A.seg.ready;
  })();
  return A.seg.initP;
};
A.seg.update = async el => { if (!A.seg.ready || !el || !el.videoWidth) return; try { await A.seg.inst.send({ image: el }); } catch (e) {} };
const pc = document.createElement('canvas'); pc.width = W; pc.height = H; const pctx = pc.getContext('2d');
function drawPerson(g, el, z) {
  if (!A.seg.mask || !el) return;
  const r = A.videoRect(el, z), f = A.filterFor(el);
  pctx.clearRect(0, 0, W, H); pctx.globalCompositeOperation = 'source-over';
  pctx.filter = 'blur(2px)'; pctx.drawImage(A.seg.mask, r[0], r[1], r[2], r[3]); pctx.filter = 'none';
  pctx.globalCompositeOperation = 'source-in'; pctx.filter = f; pctx.drawImage(el, r[0], r[1], r[2], r[3]); pctx.filter = 'none';
  pctx.globalCompositeOperation = 'source-over';
  g.drawImage(pc, 0, 0);
}

/* ---------- background-aware text color ---------- */
const lc = document.createElement('canvas'); lc.width = 16; lc.height = 8; const lctx = lc.getContext('2d', { willReadFrequently: true });
A.bgLum = (g, x, y, w, h) => {
  try { lctx.drawImage(g.canvas, Math.max(0, x), Math.max(0, y), Math.max(4, w), Math.max(4, h), 0, 0, 16, 8); const d = lctx.getImageData(0, 0, 16, 8).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += .299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2]; return s / (d.length / 4) / 255; } catch (e) { return .3; }
};

/* ---------- layers ---------- */
/* motion: entrances ease out (fast then soft), exits ease in and are quicker; nothing bounces forever */
const easeOut = k => 1 - Math.pow(1 - k, 3), easeIn = k => k * k * k, backOut = k => { const c = 1.6; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
function animState(l, t) {
  const age = t - l.start, left = l.end - t, a = l.anim || 'pop';
  let alpha = 1, dy = 0, sc = 1, chars = null, words = null, blur = 0;
  if (a === 'pop') { const k = A.clamp(age / .3, 0, 1); sc = .6 + .4 * backOut(k); alpha = A.clamp(age / .08, 0, 1); }
  else if (a === 'slide') { const k = easeOut(A.clamp(age / .35, 0, 1)); dy = (1 - k) * 70; alpha = k; }
  else if (a === 'fade') alpha = easeOut(A.clamp(age / .3, 0, 1));
  else if (a === 'zoomout') { const k = easeOut(A.clamp(age / .4, 0, 1)); sc = 1.35 - .35 * k; alpha = A.clamp(age / .2, 0, 1); }
  else if (a === 'blur') { const k = easeOut(A.clamp(age / .35, 0, 1)); blur = (1 - k) * 18; alpha = k; }
  else if (a === 'words') words = 1 + Math.floor(age / .18);
  else if (a === 'type') chars = Math.floor(age / .045);
  if (a !== 'none') { const k = A.clamp(1 - left / .18, 0, 1); if (k > 0) { const e = easeIn(k); alpha *= 1 - e; sc *= 1 - .04 * e; } }
  return { alpha, dy, sc, chars, words, blur };
}
var CARD = { dark: ['rgba(18,18,22,.9)', '#fff', 'rgba(255,255,255,.75)'], light: ['rgba(255,255,255,.95)', '#111', '#444'], yellow: ['#ffd60a', '#111', '#2a2a2a'], mint: ['#3df5a0', '#0b2a1e', '#0b2a1e'] };
function drawCard(g, l, s) {
  const th = CARD[l.theme] || CARD.dark, size = l.size || 60, cx = l.x * W, cy = l.y * H + s.dy, w = 840;
  g.save(); g.globalAlpha = s.alpha; g.translate(cx, cy); g.scale(s.sc, s.sc); g.translate(-cx, -cy);
  g.font = `900 ${size}px "AE Mont"`; const titleW = Math.min(w - 96, g.measureText(l.title || '').width);
  const hasSub = !!(l.sub && l.sub.trim()), h = size * 1.3 + (hasSub ? size * .95 : 0) + 64;
  g.fillStyle = th[0]; g.beginPath(); g.roundRect ? g.roundRect(cx - w / 2, cy - h / 2, w, h, 28) : g.rect(cx - w / 2, cy - h / 2, w, h); g.fill();
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = th[1];
  const tt = l.title || ''; const ty = cy - h / 2 + 32 + size * .65;
  g.fillText(tt, cx, ty, w - 96);
  if (hasSub) { g.font = `800 ${Math.round(size * .6)}px "AE TikTok"`; g.fillStyle = th[2]; g.fillText(l.sub, cx, ty + size * 1.05, w - 96); }
  g.restore();
}
function drawTextLayer(g, l, t, s) {
  let color = null;
  if (l.autoColor) { const lum = A.bgLum(g, l.x * W - 300, l.y * H - 80, 600, 160); color = lum > .62 ? '#111' : '#fff'; }
  g.save(); g.translate(l.x * W, l.y * H + s.dy); g.scale(s.sc, s.sc); g.translate(-l.x * W, -l.y * H);
  if (s.blur > .3) g.filter = `blur(${s.blur.toFixed(1)}px)`;
  A.styled(g, l.text, l.size || 80, l.x * W, l.y * H, 860, l.style || 'box', { color, chars: s.chars, words: s.words, alpha: s.alpha });
  g.filter = 'none';
  g.restore();
}
A.visibleLayers = t => A.P.layers.filter(l => t >= l.start && t < l.end);

/* draw full frame at output time t. info = {cutInfo} (video must already be at the right frame) */
A.compose = (g, t, info, opt = {}) => {
  A.applyBrand();
  const el = info ? A.media[info.cut.clip]?.el : null;
  let z = 1; if (info && info.cut.zoom) { if (A.P.settings.zoomSmooth) { const k = A.clamp((info.src - info.cut.in) / Math.max(.1, info.cut.out - info.cut.in), 0, 1); z = 1 + .08 * (k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2); } else z = 1.1; }
  drawVideo(g, el, z);
  const vis = A.visibleLayers(t);
  const behind = vis.filter(l => l.behind && l.type === 'text');
  behind.forEach(l => drawLayer(g, l, t));
  if (behind.length && A.seg.ready && !opt.noSeg) drawPerson(g, el, z);
  vis.filter(l => l.type === 'media').sort((a, b) => (b.track ?? 0) - (a.track ?? 0)).forEach(l => A.drawMedia(g, l, t));
  // captions
  const s = A.P.settings;
  if (s.autoCap !== false && info && !opt.noCaps) { const k = A.capAt(info.cut.clip, info.src); if (k) A.styled(g, k.t, +s.capSize || 68, W / 2 - 30, (+s.capY || .615) * H, 820, s.capStyle, { prog: (info.src - k.a) / (k.z - k.a), dur: (k.z - k.a) / A.speed() }); }
  vis.filter(l => l.type !== 'media' && !(l.behind && l.type === 'text')).forEach(l => drawLayer(g, l, t));
};
function drawLayer(g, l, t) { const s = animState(l, t); if (l.type === 'card') drawCard(g, l, s); else drawTextLayer(g, l, t, s); }
A.drawCardPreview = drawCard;

/* ---------- SFX (built-in, made in code, no licensing issues) ---------- */
A.SFX_NAMES = { whoosh: 'Whoosh', pop: 'Pop', ding: 'Ding', click: 'Click', boom: 'Boom', rise: 'Riser', swipe: 'Swipe', sparkle: 'Sparkle' };
A.sfxBuf = {};
async function synth(name, sr) {
  const len = { whoosh: .5, pop: .12, ding: 1.1, click: .03, boom: .8, rise: 1.3, swipe: .28, sparkle: .9 }[name] || .5;
  const oc = new OfflineAudioContext(1, Math.ceil(sr * len), sr), T = oc.currentTime;
  const noise = () => { const b = oc.createBuffer(1, Math.ceil(sr * len), sr), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = oc.createBufferSource(); s.buffer = b; return s; };
  const env = (node, a, peak, d) => { const g = oc.createGain(); g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(peak, T + a); g.gain.exponentialRampToValueAtTime(.0005, T + d); node.connect(g); g.connect(oc.destination); return g; };
  if (name === 'whoosh' || name === 'swipe' || name === 'rise') {
    const n = noise(), bp = oc.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2;
    const f0 = name === 'rise' ? 200 : name === 'swipe' ? 1500 : 400, f1 = name === 'rise' ? 5000 : name === 'swipe' ? 6000 : 3200;
    bp.frequency.setValueAtTime(f0, T); bp.frequency.exponentialRampToValueAtTime(f1, T + len * .85); n.connect(bp);
    const g = oc.createGain(); g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(name === 'rise' ? .9 : .8, T + len * (name === 'rise' ? .9 : .35)); g.gain.exponentialRampToValueAtTime(.0005, T + len); bp.connect(g); g.connect(oc.destination); n.start();
  } else if (name === 'pop') { const o = oc.createOscillator(); o.frequency.setValueAtTime(700, T); o.frequency.exponentialRampToValueAtTime(140, T + .1); env(o, .004, .9, .12); o.start(); }
  else if (name === 'ding' || name === 'sparkle') {
    const fr = name === 'ding' ? [1320, 2640, 3960] : [2093, 2637, 3136, 4186];
    fr.forEach((f, i) => { const o = oc.createOscillator(); o.type = 'sine'; o.frequency.value = f; const g = oc.createGain(); const t0 = T + (name === 'sparkle' ? i * .08 : 0); g.gain.setValueAtTime(0, T); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(.35 / (i + 1), t0 + .005); g.gain.exponentialRampToValueAtTime(.0005, t0 + (name === 'ding' ? 1 : .5)); o.connect(g); g.connect(oc.destination); o.start(); });
  } else if (name === 'click') { const n = noise(), hp = oc.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2500; n.connect(hp); env(hp, .001, .8, .03); n.start(); }
  else if (name === 'boom') { const o = oc.createOscillator(); o.frequency.setValueAtTime(90, T); o.frequency.exponentialRampToValueAtTime(38, T + .6); env(o, .005, 1, .8); o.start(); const n = noise(), lp = oc.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 300; n.connect(lp); env(lp, .002, .5, .35); n.start(); }
  return oc.startRendering();
}
A.makeSfx = async sr => { for (const k of Object.keys(A.SFX_NAMES)) if (!A.sfxBuf[k]) A.sfxBuf[k] = await synth(k, sr); };

/* ---------- audio graph ---------- */
let actx = null, dest = null, mon = null, voice = null, mgain = null, fxg = null;
A.audio = async () => {
  if (!actx) {
    actx = new (window.AudioContext || window.webkitAudioContext)(); dest = actx.createMediaStreamDestination();
    mon = actx.createGain(); mon.connect(actx.destination);
    voice = actx.createGain(); voice.connect(dest); voice.connect(mon);
    mgain = actx.createGain(); mgain.connect(dest); mgain.connect(mon);
    fxg = actx.createGain(); fxg.connect(dest); fxg.connect(mon);
    A.makeSfx(actx.sampleRate).catch(() => {});
    A.AC = { actx, dest, mon };
  }
  A.hookExtraAudio && A.hookExtraAudio();
  Object.values(A.media).forEach(m => { if (m.el && !m.node) { m.node = actx.createMediaElementSource(m.el); m.gn = actx.createGain(); m.node.connect(m.gn); m.gn.connect(voice); } });
  if (A.music && !A.music.node) { A.music.node = actx.createMediaElementSource(A.music.el); A.music.node.connect(mgain); }
  A.setGains();
  try { await actx.resume(); } catch (e) {}
  return actx;
};
A.setGains = () => { if (!voice) return; A.P.clips.forEach(c => { const m = A.media[c.id]; if (m && m.gn) m.gn.gain.value = +(c.gain || 1); }); voice.gain.value = +A.P.audio.voice; mgain.gain.value = +A.P.audio.music; mon.gain.value = A.$('hear') && !A.$('hear').checked ? 0 : 1; };
A.playSfx = (name, vol = .8, when = 0) => { if (!actx || !A.sfxBuf[name]) return; const s = actx.createBufferSource(), g = actx.createGain(); s.buffer = A.sfxBuf[name]; g.gain.value = vol; s.connect(g); g.connect(fxg); s.start(actx.currentTime + when); };
A.previewSfx = async n => { await A.audio(); await A.makeSfx(actx.sampleRate); A.playSfx(n, .9); };

/* ---------- player ---------- */
const once = (el, e) => new Promise(r => el.addEventListener(e, r, { once: true }));
A.once = once;
const frame = () => new Promise(r => requestAnimationFrame(r));
A.state = { busy: false, stop: false, t: 0 };
A.needSeg = () => A.P.layers.some(l => l.behind && l.type === 'text');
async function seekEl(el, src) { if (Math.abs(el.currentTime - src) < 0.01 && el.readyState >= 2) return; el.currentTime = src; await once(el, 'seeked'); }
A.seek = async t => {
  const tot = A.total(); t = A.clamp(t, 0, Math.max(0, tot - 0.001)); A.state.t = t; A.emit('time', t);
  const info = A.cutAt(t);
  if (info) { const el = A.media[info.cut.clip]?.el; if (el && el.readyState >= 1) { await seekEl(el, info.src); if (A.needSeg()) { await A.seg.init(); await A.seg.update(el); } } }
  if (A.syncExtras) await A.syncExtras(t, false);
  A.compose(ctx, t, info);
};
A.redraw = () => { if (!A.state.busy) A.seek(A.state.t); };
function pickMime() { const L = ['video/mp4;codecs="avc1.640028,mp4a.40.2"', 'video/mp4;codecs="avc1.4D401F,mp4a.40.2"', 'video/mp4;codecs="avc1.42E01E,mp4a.40.2"', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm']; return L.find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || ''; }
/* play from time `from`; record=true renders the whole video to a file. returns {blob, ext} when recording */
A.play = async ({ from = 0, record = false, onProg } = {}) => {
  if (A.state.busy) return null;
  const st = A.state; st.busy = true; st.stop = false; A.emit('busy', true);
  try {
    await A.audio(); await A.makeSfx(actx.sampleRate).catch(() => {});
    const seg = A.needSeg(); if (seg) await A.seg.init();
    const tl = A.timeline(), total = A.total(), sp = A.speed();
    if (record) from = 0;
    let rec = null, chunks = [], mime = '';
    if (record) {
      mime = pickMime(); if (!mime) throw new Error('This browser can\'t export. Please use Chrome.');
      const stream = new MediaStream([...cv.captureStream(30).getVideoTracks(), ...dest.stream.getAudioTracks()]);
      rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 12e6, audioBitsPerSecond: 192e3 }); rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    }
    const mEl = A.music && A.music.el;
    let lastT = from;
    for (let i = 0; i < tl.length && !st.stop; i++) {
      const s = tl[i]; if (s.end <= from + 1e-4) continue;
      const el = A.media[s.cut.clip]?.el; if (!el) continue;
      const startSrc = s.cut.in + Math.max(0, from - s.start) * sp;
      if (rec && rec.state === 'recording') rec.pause(); if (mEl) mEl.pause(); A.pauseExtras();
      await seekEl(el, startSrc);
      if (seg) await A.seg.update(el);
      const t0 = Math.max(from, s.start); await A.syncExtras(t0, false); A.compose(ctx, t0, { cut: s.cut, src: startSrc });
      el.playbackRate = sp; el.preservesPitch = true;
      await el.play().catch(() => {});
      if (rec) { if (rec.state === 'inactive') rec.start(250); else if (rec.state === 'paused') rec.resume(); }
      if (mEl) { try { mEl.currentTime = t0 % (mEl.duration || 1e9); } catch (e) {} mEl.play().catch(() => {}); }
      A.syncExtras(t0, true);
      let t = t0;
      while (!st.stop) {
        await frame();
        const ct = el.currentTime; t = s.start + (ct - s.cut.in) / sp;
        if (ct >= s.srcEnd - 0.005 || el.ended || t >= total) break;
        for (const fx of A.P.sfx) if (fx.at >= lastT && fx.at < t) A.playSfx(fx.name, fx.vol);
        lastT = t;
        A.syncExtras(t, true);
        if (seg && (!A.lite || (Math.round(t * 30) % 2 === 0) || record)) await A.seg.update(el);
        A.compose(ctx, t, { cut: s.cut, src: ct });
        st.t = t; A.emit('time', t); onProg && onProg(t / total);
      }
      el.pause();
      for (const fx of A.P.sfx) if (fx.at >= lastT && fx.at < s.end) A.playSfx(fx.name, fx.vol);
      lastT = s.end; from = s.end;
    }
    if (mEl) mEl.pause(); A.pauseExtras();
    if (rec && rec.state !== 'inactive') { if (rec.state === 'paused') rec.resume(); const p = once(rec, 'stop'); rec.stop(); await p; }
    if (record && !st.stop) return { blob: new Blob(chunks, { type: mime.split(';')[0] }), ext: mime.includes('mp4') ? 'mp4' : 'webm' };
    return null;
  } finally { st.busy = false; A.emit('busy', false); }
};
A.stop = () => { A.state.stop = true; };
})();
