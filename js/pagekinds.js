/* Aya Editor — carousel designs with their own layout: Scrapbook, Checklist, Day by time, Honest review.
   carousel.js calls A.kindPage(g, p, S, X) for a style with `kind`. Everything comes from head, text, photo (and photo2 in Scrapbook):
   Checklist lists the headlines of the middle pages; a time at the start ("6:30 am Coffee") becomes the label; "+ " and "- " lines and "4/5" make the review.
   X = { wrap, font, pic, heads, lum, SAFE, k } from carousel.js. Returns { box, frame } for the size slider and for dragging the photo. */
(() => {
const A = window.A, L0 = 84, B0 = 1570, rad = d => d * Math.PI / 180, DEF = '#f2c94c';
const lines = t => String(t || '').split('\n').map(s => s.trim()).filter(Boolean);
/* first, middle or last page; ids, because the pickers draw the same page many times */
A.pageRole = p => { const L = A.P.pages, i = L.findIndex(q => q.id === p.id), n = L.length; return i <= 0 ? 'first' : n > 2 && i === n - 1 ? 'last' : 'middle'; };
const mids = () => A.P.pages.filter(q => A.pageRole(q) === 'middle' && q.head.trim()), clean = s => s.trim().replace(/^(?:\d+[.)](?!\d)|[-•*])\s*/, '');

const TIME = /^\s*(\d{1,2}(?::[0-5]\d)?\s*[ap]\.?m\.?|(?:[01]?\d|2[0-3]):[0-5]\d)(?=\s|$|[-–|:,])\s*[-–|:,]?\s*/i;
A.pageTime = p => {
  const get = s => { const m = TIME.exec(s); if (!m) return null; const ap = /([ap])\.?m\.?$/i.exec(m[1]); if (ap && !(parseInt(m[1]) >= 1 && parseInt(m[1]) <= 12)) return null; return { time: ap ? m[1].slice(0, ap.index).trim() + ' ' + ap[1].toLowerCase() + 'm' : m[1], rest: s.slice(m[0].length) }; };
  const h = get(p.head); if (h) return { time: h.time, head: h.rest, text: p.text }; const T = p.text.split('\n'), t = get(T[0] || ''); return t && !t.rest.trim() ? { time: t.time, head: p.head, text: T.slice(1).join('\n') } : { time: '', head: p.head, text: p.text };
};
const RATE = /(?:^|\s)(?:([0-5](?:\.5)?)\s*\/\s*5|([0-5](?:\.5)?)\s*stars?|(★{1,5})(½?)☆*)\s*[.!]?\s*$/i;
A.pageReview = p => {
  let stars = null, head = p.head, answer = ''; const love = [], not = [], rest = [], rate = s => { const m = RATE.exec(s); if (!m || stars != null) return s; const v = m[3] ? m[3].length + (m[4] ? .5 : 0) : +(m[1] ?? m[2]); if (v > 5) return s; stars = v; return s.slice(0, m.index).replace(/[\s:,–-]+$/, ''); };
  for (const l0 of lines(p.text)) { const l = rate(l0); if (!l) continue; const a = /^(?:\+|✓|✅)\s*(.+)/.exec(l), b = /^(?:-|–|✗|❌)\s*(.+)/.exec(l); if (a) love.push(a[1]); else if (b) not.push(b[1]); else if (!answer && A.pageRole(p) !== 'middle' && /^(yes|no|maybe|oo|hindi)[.!]?$/i.test(l)) answer = l; else rest.push(l); }
  head = rate(head); return { stars, head, love, not, answer, text: rest.join('\n') };
};

/* ---------- drawing help ---------- */
A.kindPage = (g, p, S, X) => {
  const role = A.pageRole(p), fnt = (f, z) => X.font(f, z / (A.FONTS[f]?.z || 1)), hf = p.font || S.f, own = p.bg !== DEF, bg = own ? p.bg : role === 'middle' && S.bgm || S.bg, dark = X.lum(bg) < .55;
  let frame = null, box = null; const paper = c => { g.fillStyle = c; g.fillRect(0, 0, 1080, 1920); }, ink = c => dark ? '#ffffff' : c;
  /* the biggest size that fits w and h; a long word gets smaller before it is cut, long links break; if even min is too tall it goes on down to 30, so words never leave the page */
  const fit = (t, f, z0, min, w, h, lh, rows = 99, hard = h) => { t = String(t || '').trim(); if (!t) return { ls: [], h: 0, z: z0, w: 0, lh: 0 }; let z = z0, r; for (; ; z = Math.max(30, z - 4)) { const cut = z <= 34 ? 1 : z <= Math.max(48, z0 * .7) ? 20 : 1e9, ls = X.wrap(g, t, w, fnt(f, z), '', cut); r = { ls, z, lh: z * lh, h: ls.length * z * lh, w: Math.max(0, ...ls.map(l => l.w)) }; if (r.w <= w && r.h <= (z > min ? h : hard) && (ls.length <= rows || z <= min) || z <= 30) return r; } };
  const headline = (z0, min, w, h, lh, rows, hard) => p.size ? fit(this_.head, hf, p.size, p.size, w, h, lh, 99, 1200) : fit(this_.head, hf, z0, min, w, h, lh, rows, hard);
  const put = (t, x, y, c) => { g.fillStyle = c; g.textAlign = 'left'; g.textBaseline = 'middle'; t.ls.forEach((l, i) => l.L.forEach(w => { g.font = w.f; g.fillText(w.t, x + w.x, y + t.lh * (i + .5)); })); return y + t.h; };
  const this_ = { head: p.head }, mark = (t, x, y) => { box = { x: x - 20, y: y - 20, w: Math.max(200, t.w) + 40, h: Math.max(60, t.h) + 40, size: Math.round(t.z), yy: (y + t.h / 2) / 1920, own: S.kind !== 'time' }; };
  const rr = (x, y, w, h, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
  /* a photo in a frame: fills it, keeps the head inside, and the filter colors only the photo */
  const photo = (q, path, x, y, w, h, r = 0, main = 0) => {
    const im = X.pic(path); g.save(); g.beginPath(); g.roundRect(x, y, w, h, r); g.clip(); if (!im) { g.fillStyle = '#b9b2a6'; g.fillRect(x, y, w, h); g.restore(); return; }
    const s = Math.max(w / im.width, h / im.height) * (q.pz || 1), iw = im.width * s, ih = im.height * s, ox = (iw - w) / 2, oy = (ih - h) / 2, hd = X.heads.get(path); let d0 = 0; if (hd && oy > 1) { const t = oy - hd.a * ih + h * .05, b = h + oy - hd.b * ih; d0 = A.clamp(b < t ? t : A.clamp(0, t, b), -oy, oy); }
    const py = q.py || 0, dy = d0 + (py > 0 ? py * (oy - d0) : py * (oy + d0)), dx = (q.px || 0) * ox; if (main) frame = { ox, oy, d0 };
    const at = (G, X0, Y0) => G.drawImage(im, X0 - ox + dx, Y0 - oy + dy, iw, ih);
    if (q.look && q.amt !== 0) { const c = document.createElement('canvas'), k = X.k; c.width = Math.max(2, Math.ceil(w * k)); c.height = Math.max(2, Math.ceil(h * k)); const G = c.getContext('2d'); G.imageSmoothingQuality = 'high'; G.scale(k, k); at(G, 0, 0); A.grade(G, { look: q.look, amount: q.amt }); g.drawImage(c, x, y, w, h); } else at(g, x, y); g.restore();
  };
  const T = { g, p, S, X, role, bg, dark, ink, paper, fit, headline, put, mark, rr, photo, hf, page: this_ }; KIND[S.kind](T); return { box, frame };
};

const KIND = {
  /* ---------- Scrapbook ---------- */
  scrap: ({ g, p, S, X, role, bg, ink, paper, fit, headline, put, mark, photo }) => {
    const C = ink('#3a2f28'), PINK = 'rgba(242,167,160,.8)', GREEN = 'rgba(169,195,160,.8)', cover = A.P.pages[0], text = p.text.trim(), has = p.head.trim(); paper(bg); g.fillStyle = bg === S.bg ? '#e6dac4' : ink('#000000') === '#ffffff' ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.08)'; for (let y = 63; y < 1920; y += 65) g.fillRect(0, y, 1080, 2);
    const tape = (x, y, w, h, a, c) => { g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(rad(a)); g.fillStyle = c; g.fillRect(-w / 2, -h / 2, w, h); g.restore(); };
    const card = (q, path, x, y, w, h, a, [pt, ps, pb], more, main) => { g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(rad(a)); g.save(); g.shadowColor = 'rgba(90,69,44,.25)'; g.shadowBlur = 34 * X.k; g.shadowOffsetY = 14 * X.k; g.fillStyle = '#fff'; g.fillRect(-w / 2, -h / 2, w, h); g.restore(); photo(q, path, -w / 2 + ps, -h / 2 + pt, w - ps * 2, h - pt - pb, 0, main); more?.(w, h); g.restore(); };
    const one = role === 'last' && !p.photo && cover?.photo && cover.id !== p.id ? cover : null;
    if (!p.photo && !one) { const H = headline(150, 84, 820, 620, 1.04, 4), t = fit(text, 'patrick', has ? 76 : 110, 48, 820, has ? 420 : 900, 1.25, 99, B0 - 420 - H.h - 60); tape(90, 330, 210, 62, -6, PINK); if (has) { mark(H, 90, 420); put(H, 90, 420, C); } put(t, 90, has ? 420 + H.h + 60 : 420, C); return; }
    if (!has && !text) { card(one || p, (one || p).photo, 120, 290, 800, 1180, role === 'middle' ? 2 : -3, [32, 32, 140], w => tape(-105, -622, 210, 62, -3, PINK), 1); return; }
    if (role === 'first') {
      const H = headline(124, 76, 800, 400, 1.02, 4), hb = has ? 250 + H.h : 230, y = Math.max(300, hb + 60), cap = text && !text.includes('\n') ? fit(text, 'patrick', 62, 48, 560, 80, 1.2, 1) : null, onCard = cap && cap.ls.length === 1 && cap.z >= 48;
      const t = onCard || !text ? null : fit(text, 'patrick', 62, 48, 800, 240, 1.25, 99, 430), w = t ? 620 : 700, end = t ? B0 - t.h - 60 : 1450, h = Math.max(320, Math.min(t ? 860 : 1010, end - y));
      card(p, p.photo, 120, y, w, h, -3, [28, 28, 120], (w, h) => { tape(-w / 2 + 240, -h / 2 - 30, 210, 62, -3, PINK); if (!t) tape(w / 2 - 120, h / 2 - 60, 210, 62, -35, GREEN); if (onCard) put(cap, -w / 2 + 60, h / 2 - 60 - cap.h / 2, '#3a2f28'); }, 1);
      if (has) { mark(H, 90, 250); put(H, 90, 250, C); const z = H.ls.at(-1); if (A.P.pages.length > 1 && H.ls.length <= 3 && 90 + z.w < 670) { g.save(); g.translate(690, y - 130); g.scale(1.05, 1.05); g.strokeStyle = '#d9574a'; g.lineWidth = 9; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D('M8 48C60 20 120 22 184 42M150 14l36 28-40 26')); g.restore(); } } if (t) put(t, 90, y + h + 50, C); return;
    }
    if (role === 'middle') {
      const two = !!p.photo2; let H = headline(112, 72, two ? 480 : 800, two ? 125 : 360, 1.05, two ? 1 : 3), gap = two ? 160 : 60; if (two && has && (H.ls.length > 1 || H.w > 420)) { H = headline(112, 72, 800, 360, 1.05, 3); gap = 250; } if (two && !has) gap = 250;
      const t = fit(text, 'patrick', 62, 48, 800, 420, 1.25, 99, 620), need = (has ? H.h : 0) + (has && text ? 20 : 0) + t.h, y1 = Math.min(text && has ? (two ? 940 : 1030) : two ? 1060 : 1180, B0 - need - gap), h = Math.max(300, y1 - 250);
      card(p, p.photo, two ? 110 : 150, 250, two ? 640 : 720, h, 2, [28, 28, 120], (w, h) => tape(-105, -h / 2 - 30, 210, 62, 2, GREEN), 1); if (two) card({ look: p.look, amt: p.amt }, p.photo2, 560, 250 + h - 180, 350, 400, -5, [20, 20, 60], (w, h) => tape(-50, -h / 2 - 25, 140, 50, -4, PINK));
      let y = 250 + h + gap; if (has) { mark(H, 90, y); y = put(H, 90, y, C) + 20; } put(t, 90, y, C); return;
    }
    const H = headline(124, 76, 820, 400, 1.02, 4), y = has ? 250 + H.h + 97 : 300, pair = !one && cover?.photo && cover.photo !== p.photo, ch = pair ? 580 : 600, t = fit(text, 'patrick', 76, 48, 800, Math.max(200, B0 - y - ch - 110), 1.25, 99, 480), max = B0 - (text ? t.h + 90 : 40), k = Math.min(1.25, Math.max(.5, (max - y) / ch));
    if (has) { mark(H, 90, 250); put(H, 90, 250, C); } g.save(); g.translate(text ? 90 : 90, y); const K = Math.min(k, pair ? 1.03 : 1.2); g.scale(K, K); X = { ...X, k: X.k * K };
    if (pair) { card(p, p.photo, 10, 0, 410, 480, -4, [22, 22, 70], (w, h) => tape(-75, -h / 2 - 25, 170, 54, -4, PINK), 1); card(cover, cover.photo, 410, 100, 410, 480, 3, [22, 22, 70], (w, h) => tape(-75, -h / 2 - 25, 170, 54, 3, GREEN)); } else card(one || p, (one || p).photo, 110, 20, 560, 580, -3, [26, 26, 100], (w, h) => tape(-95, -h / 2 - 28, 190, 58, -3, PINK), 1);
    g.restore(); put(t, 90, y + ch * K + 75, C);
  },

  /* ---------- Checklist ---------- */
  check: ({ g, p, S, role, bg, dark, ink, paper, fit, headline, put, mark, rr, photo, hf }) => {
    const GR = '#2f6f62', HC = ink('#24312b'), TC = dark ? '#ffffff' : '#4d5f56', LN = dark ? 'rgba(255,255,255,.25)' : '#dfe6dc', has = p.head.trim(), text = p.text.trim(); paper(bg);
    const tick = (x, y, z, on) => { const e = z / 76; if (on) rr(x, y, z, z, 20 * e, dark ? '#5fb7a4' : GR); else { g.strokeStyle = dark ? '#ffffff' : GR; g.lineWidth = 7 * e; g.beginPath(); g.roundRect(x + 3.5 * e, y + 3.5 * e, z - 7 * e, z - 7 * e, 17 * e); g.stroke(); } if (on) { g.strokeStyle = '#fff'; g.lineWidth = 9 * e; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(x + 21 * e, y + 40 * e); g.lineTo(x + 34 * e, y + 53 * e); g.lineTo(x + 57 * e, y + 25 * e); g.stroke(); g.lineCap = 'butt'; } };
    if (role === 'middle') {
      const M = mids(), n = M.findIndex(q => q.id === p.id) + 1, bar = n > 0 && M.length > 1, low = bar ? 1400 : B0, W = has ? 725 : 850, H = headline(88, 60, W, 300, 1.12, 3), top = p.photo ? 80 : 120, hh = has ? Math.max(91, H.h) : 0;
      let ph = p.photo ? (!has && !text ? 1500 : text ? 800 : 1080) : 180, room = low - ph - top - hh - (has ? 40 : 0); const slack = p.photo ? Math.max(0, ph - 480) : 0, z0 = p.photo ? 58 : 68, t = fit(text, 'nunito', z0, 48, 850, room, 1.35, 99, room + slack); if (t.h > room) ph -= t.h - room;
      if (p.photo) photo(p, p.photo, 0, 0, 1080, ph, 0, 1); else { g.fillStyle = GR; g.fillRect(0, 0, 1080, 180); } let y = ph + top;
      if (has) { tick(L0, y + Math.max(0, H.lh / 2 - 45.5), 91, true); mark(H, 209, y); put(H, 209, y + (H.ls.length === 1 ? (91 - H.h) / 2 : 0), HC); y += hh + 40; } put(t, L0, y, TC);
      if (bar) { rr(L0, 1440, 850, 28, 14, LN); rr(L0, 1440, Math.max(28, 850 * n / M.length), 28, 14, dark ? '#5fb7a4' : GR); put(fit(`${n} of ${M.length}`, 'nunito', 48, 48, 400, 70, 1.2), L0, 1484, dark ? '#fff' : GR); } return;
    }
    const last = role === 'last', M = mids().map(q => clean(q.head)), items = M.length ? M : lines(text).map(clean), note = M.length ? text : ''; g.fillStyle = GR; g.fillRect(0, 0, 1080, 180);
    if (!has && !items.length && !note && p.photo) { photo(p, p.photo, 0, 180, 1080, 1320, 0, 1); return; }
    const H = headline(128, 80, 850, 420, 1, 4), y0 = has ? 260 + H.h + 50 : 290, N = fit(note, 'nunito', 58, 48, 850, 160, 1.2, 99, 420), end = note ? Math.min(1400, B0 - N.h - 30) : 1550; if (has) { mark(H, L0, 260); put(H, L0, 260, HC); }
    const row = (s, [z, b, pd]) => { let t = fit(s, 'nunito', z, 48, 850 - b - 34, z * 1.2, 1.12, 1, 1e4); if (t.ls.length > 2) { let q = s; while (q.length > 4 && t.ls.length > 2) { q = q.slice(0, -3).trimEnd(); t = fit(q + '…', 'nunito', 48, 48, 850 - b - 34, 200, 1.12, 9, 1e4); } } return { t, b, pd, h: Math.max(b, t.h) + pd * 2 + 4 }; };
    const sum = R => R.reduce((s, r) => s + r.h, 0), SZ = [[64, 76, 33], [52, 60, 22], [48, 56, 14]]; let R, more = 0; for (const z of items.length > 5 ? SZ.slice(1) : SZ) { const n = items.length > 7 ? 6 : items.length; more = items.length - n; R = items.slice(0, n).map(s => row(s, z)); if (y0 + sum(R) + (more ? 80 : 0) <= end) break; }
    while (R.length > 1 && y0 + sum(R) + (more ? 80 : 0) > end) { R.pop(); more++; }
    let y = y0; for (const r of R) { const mid = y + (r.h - 4) / 2; tick(L0, mid - r.b / 2, r.b, last); put(r.t, L0 + r.b + 34, mid - r.t.h / 2, last ? dark ? 'rgba(255,255,255,.7)' : '#7d8d85' : HC); y += r.h; g.fillStyle = LN; g.fillRect(L0, y - 4, 850, 4); } if (more) put(fit(`and ${more} more`, 'nunito', 52, 48, 850, 80, 1.2), L0, y + 16, TC);
    if (note) put(N, L0, Math.min(1430, B0 - N.h), dark ? '#fff' : GR);
  },

  /* ---------- Day by time ---------- */
  time: ({ g, p, X, role, bg, dark, paper, fit, headline, put, mark, rr, photo, page }) => {
    const q = A.pageTime(p), im = p.photo && X.pic(p.photo), WC = p.photo || dark ? '#ffffff' : '#1b1b1b', solo = q.time && !q.head.trim() && !q.text.trim(); page.head = q.head; paper(p.photo ? '#2a2a30' : bg); if (p.photo) photo(p, p.photo, 0, 0, 1080, 1920, 0, 1);
    const H = role === 'middle' ? headline(96, 64, 850, 420, 1.04, 4) : headline(112, 72, 850, 480, 1.04, 4), t = fit(q.text, 'tiktok', 54, 48, 850, 560, 1.25, 99, 1290 - H.h - 170), lz = solo ? 120 : 84, lh = q.time ? lz + 40 : 0, gap = q.time && !solo ? 26 : 0, tall = lh + gap + H.h + (H.h && t.h ? 20 : 0) + t.h; if (!tall) return;
    let y; if (p.y != null) y = p.y * 1920 - tall / 2; else if (!p.photo) y = 860 - tall / 2; else { y = 1510 - tall; const hd = X.heads.get(p.photo); if (im && hd) { const s = Math.max(1080 / im.width, 1920 / im.height) * (p.pz || 1), ih = im.height * s, oy = (ih - 1920) / 2, top = -oy + (p.py || 0) * oy, a = top + hd.a * ih, b = top + hd.b * ih, hit = v => Math.max(0, Math.min(v + tall, b) - Math.max(v, a)); if (hit(y) > 20 && hit(230) < hit(y)) y = 230; } } y = A.clamp(y, 220, Math.max(220, B0 - tall));
    if (p.photo && p.dark > 0) { const k = Math.min(1.2, p.dark / .6), low = y + tall / 2 > 900, a0 = Math.min(1, .47 * k), a1 = Math.min(1, .8 * k), e = g.createLinearGradient(0, low ? 0 : 1920, 0, low ? 1920 : 0), s = low ? Math.min(.52, (y - 120) / 1920) : Math.min(.52, 1 - (y + tall + 120) / 1920); e.addColorStop(0, `rgba(0,0,0,${a0})`); e.addColorStop(Math.max(.02, Math.min(.3, s * .6)), 'rgba(0,0,0,0)'); e.addColorStop(Math.max(.04, s), 'rgba(0,0,0,0)'); e.addColorStop(Math.max(.06, Math.min(.84, s + .32)), `rgba(0,0,0,${a1})`); e.addColorStop(1, `rgba(0,0,0,${a1})`); g.fillStyle = e; g.fillRect(0, 0, 1080, 1920); }
    mark({ ...H, w: 850, h: tall }, L0, y); let c = y; if (q.time) { const l = fit(q.time, 'tiktok', lz, 48, 780, 200, 1, 1); rr(L0, c, l.w + 68, lh, 22, '#ffe45c'); put(l, L0 + 34, c + (lh - l.h) / 2, '#1b1b1b'); c += lh + gap; } if (H.h) c = put(H, L0, c, WC) + 20; put(t, L0, c, WC);
  },

  /* ---------- Honest review ---------- */
  review: ({ g, p, role, bg, ink, paper, fit, headline, put, mark, rr, photo, page }) => {
    const q = A.pageReview(p), C = ink('#1c1c1c'), F = 'spartan', has = q.head.trim(), boxes = q.love.length + q.not.length > 0; page.head = q.head; paper(bg);
    const star = (x, y, z, c) => { g.save(); g.translate(x, y); g.scale(z / 24, z / 24); g.fillStyle = c; g.fill(new Path2D('M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.9l-6.4 3.5L7 14.3l-5.3-5 7.2-.9z')); g.restore(); };
    const stars = y => { for (let i = 0; i < 5; i++) { const x = L0 + i * 84; star(x, y, 84, '#d9cfa6'); const f = A.clamp(q.stars - i, 0, 1); if (f > 0) { g.save(); g.beginPath(); g.rect(x, y, 84 * f, 84); g.clip(); star(x, y, 84, '#f5b301'); g.restore(); } } return y + 84; }, rated = q.stars != null;
    if (boxes || role === 'middle') {
      if (!boxes) { const H = p.photo ? headline(112, 72, 852, 340, 1, 3) : headline(150, 80, 852, 520, .98, 4), low = B0 - (rated ? 124 : 0); let ph = p.photo ? (!has && !q.text && !rated ? 1500 : q.text ? 860 : 1100) : 350; const hh = has ? H.h + 40 : 0, room = low - ph - 70 - hh, t = fit(q.text, F, p.photo ? 58 : 68, 48, 852, room, 1.3, 99, room + (p.photo ? ph - 420 : 0)); if (t.h > room) ph -= t.h - room; if (p.photo) photo(p, p.photo, 0, 0, 1080, ph, 0, 1); let y = ph + 70; if (has) { mark(H, L0, y); y = put(H, L0, y, C) + 40; } if (t.h) y = put(t, L0, y, C) + 40; if (rated) stars(y); return; }
      const n = fit(q.text, F, 54, 48, 852, 140, 1.25, 99, 260), end = B0 - 70 - (rated ? 90 : 0) - (n.h ? n.h + 10 : 0), H = headline(p.photo ? 84 : 122, 60, 852, p.photo ? 180 : 300, 1, p.photo ? 2 : 3), L = [q.love.length && ['Love', q.love, '#e2f1e0', '#2e7a3a'], q.not.length && ['Not so', q.not, '#fbe3dd', '#b8412c']].filter(Boolean), w = L.length > 1 ? 412 : 852, hh = has ? H.h + 40 : 0;
      let best; for (const [z, gp] of [[52, 56], [48, 36], [44, 26], [40, 20], [34, 16], [30, 12]]) { const B = L.map(b => { const T = b[1].map(s => fit(s, F, z, z, w - 72, 1e4, 1.16)); return { T, gp, h: 40 + 78 + 34 + T.reduce((s, t) => s + t.h + gp, -gp) + 44 }; }), need = Math.max(...B.map(b => b.h)); best = { B, need }; const min = p.photo ? 420 : 200; if (min + 60 + hh + need <= end && (z <= 48 || B.every((b, i) => b.T.every(t => t.ls.length < 3)))) break; }
      let ph = p.photo ? (has ? 640 : 860) : 240; const bh = Math.max(best.need, Math.min(560, end - ph - 60 - hh)); if (p.photo) { ph = A.clamp(end - 60 - hh - bh, 300, ph); photo(p, p.photo, 0, 0, 1080, ph, 0, 1); } let y = ph + 60; if (has) { mark(H, L0, y); y = put(H, L0, y, C) + 40; }
      L.forEach((b, i) => { const x = i ? 524 : L0, B = best.B[i]; rr(x, y, w, bh, 28, b[2]); let c = put(fit(b[0], F, 78, 60, w - 72, 90, 1), x + 36, y + 40, b[3]) + 34; for (const t of B.T) c = put(t, x + 36, c, '#1c1c1c') + B.gp; }); y += bh + 36; if (n.h) y = put(n, L0, y, C) + 20; if (rated) stars(y); return;
    }
    const last = role === 'last' || q.answer, tag = q.answer ? fit(q.answer, F, 150, 90, 700, 160, 1, 1) : null, bare = !has && !q.text && !rated && !tag, gapT = 50;
    const H = p.photo ? headline(last ? 150 : 122, last ? 88 : 76, 852, last ? 440 : 400, .95, last ? 3 : 4) : headline(160, 90, 852, 640, .95, 4), t = fit(q.text, F, 56, 48, 852, 220, 1.25, 99, 520), under = (rated ? 84 + 40 : 0) + (tag ? 230 : 0) + (t.h ? t.h + 30 : 0);
    if (!p.photo) { let y = 420; if (has) { mark(H, L0, y); y = put(H, L0, y, C) + 60; } if (tag) { rr(L0, y, tag.w + 120, 220, 28, '#1c1c1c'); put(tag, L0 + 60, y + 44, '#fff'); y += 265; } if (rated) y = stars(y) + 45; put(t, L0, y, C); return; }
    const max = last ? (tag || t.h || rated ? 560 : 800) : has ? 720 : 900, hTop = has ? H.h + (last ? 60 : 80) : 0, room = B0 - 250 - hTop - under - (last ? 40 : 50), h = bare ? 1250 : A.clamp(room, 300, last ? max : Math.max(max, Math.min(room, 860)));
    let y = 250; if (!last && has) { mark(H, L0, y); y = put(H, L0, y, C) + 80; } photo(p, p.photo, L0, y, 852, h, 28, 1); y += h + (last ? 60 : 50); if (last && has) { mark(H, L0, y); y = put(H, L0, y, C) + 50; } if (tag) { rr(L0, y, tag.w + 120, 190, 28, '#1c1c1c'); put(tag, L0 + 60, y + 28 + (150 - tag.h) / 2, '#fff'); y += 230; } if (rated) y = stars(y) + 40; put(t, L0, y, C);
  }
};
/* one line of help in Edit this page */
A.kindHelp = (p, k) => k === 'check' ? A.pageRole(p) === 'middle' ? '' : `The list comes from the headlines of your middle pages.${p.photo ? ' This design uses the photo on the middle pages only.' : ''}` : k === 'time' ? 'Start the headline with the time, like: 6:30 am Coffee first' : k === 'review' ? 'Start a line with + for what you love and - for what you don’t. Type 4/5 for stars.' + (A.pageRole(p) === 'last' ? ' Type Yes or No on its own line for a big answer.' : '') : '';
})();
