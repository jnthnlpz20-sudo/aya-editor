/* Aya Editor — fonts, word movements and extra color looks for captions and text layers.
   Every movement is a pure function of time, so the preview and the export always match. */
(() => {
const A = window.A;

/* ---------- fonts (all free: SIL OFL / Apache, see lib/fonts/LICENSES.txt). z evens out how big each font looks ---------- */
A.FONTS = {
  tiktok:  { n: 'TikTok Sans', f: '800 {s}px "AE TikTok"', z: 1 },
  mont:    { n: 'Montserrat', f: '900 {s}px "AE Mont"', z: 1 },
  poppins: { n: 'Poppins', f: '800 {s}px "AE Poppins"', z: 1 },
  nunito:  { n: 'Nunito', f: '800 {s}px "AE Nunito"', z: 1 },
  playfair:{ n: 'Playfair Italic', f: 'italic 700 {s}px "AE Playfair"', z: 1.05 },
  anton:   { n: 'Anton', f: '400 {s}px "AE Anton"', z: 1.08 },
  bebas:   { n: 'Bebas Neue', f: '400 {s}px "AE Bebas"', z: 1.25 },
  archivo: { n: 'Archivo Black', f: '400 {s}px "AE Archivo"', z: .95 },
  opensans:{ n: 'Open Sans', f: '800 {s}px "AE OpenSans"', z: 1 },
  sigmar:  { n: 'Sigmar One', f: '400 {s}px "AE Sigmar"', z: .85 },
  coiny:   { n: 'Coiny', f: '400 {s}px "AE Coiny"', z: 1.05 },
  dynapuff:{ n: 'DynaPuff', f: '600 {s}px "AE DynaPuff"', z: .95 },
  bangers: { n: 'Bangers', f: '400 {s}px "AE Bangers"', z: 1.15 },
  corben:  { n: 'Corben', f: '700 {s}px "AE Corben"', z: .92 },
  caveat:  { n: 'Caveat', f: '700 {s}px "AE Caveat"', z: 1.3 },
  amatic:  { n: 'Amatic SC', f: '700 {s}px "AE Amatic"', z: 1.4 },
  marker:  { n: 'Permanent Marker', f: '400 {s}px "AE Marker"', z: 1 },
  pacifico:{ n: 'Pacifico', f: '400 {s}px "AE Pacifico"', z: .95 },
  instrument: { n: 'Instrument Serif', f: 'italic 400 {s}px "AE Instrument"', z: 1.2 },
  elite:   { n: 'Special Elite', f: '400 {s}px "AE Elite"', z: .95 },
  luckiest: { n: 'Luckiest Guy', f: '400 {s}px "AE LuckiestGuy"', z: 1 },
  lilita: { n: 'Lilita One', f: '400 {s}px "AE LilitaOne"', z: 1.08 },
  fredoka: { n: 'Fredoka', f: '700 {s}px "AE Fredoka"', z: 1.05 },
  baloo: { n: 'Baloo 2', f: '800 {s}px "AE Baloo2"', z: 1.08 },
  titan: { n: 'Titan One', f: '400 {s}px "AE TitanOne"', z: 0.92 },
  chewy: { n: 'Chewy', f: '400 {s}px "AE Chewy"', z: 1.12 },
  bungee: { n: 'Bungee', f: '400 {s}px "AE Bungee"', z: 0.85 },
  oswald: { n: 'Oswald', f: '700 {s}px "AE Oswald"', z: 1.05 },
  spartan: { n: 'League Spartan', f: '800 {s}px "AE LeagueSpartan"', z: 1.08 },
  righteous: { n: 'Righteous', f: '400 {s}px "AE Righteous"', z: 1 },
  shrikhand: { n: 'Shrikhand', f: '400 {s}px "AE Shrikhand"', z: 0.98 },
  abril: { n: 'Abril Fatface', f: '400 {s}px "AE AbrilFatface"', z: 1.05 },
  dmserif: { n: 'DM Serif Display', f: '400 {s}px "AE DMSerifDisplay"', z: 1.08 },
  lobster: { n: 'Lobster', f: '400 {s}px "AE Lobster"', z: 1.12 },
  dancing: { n: 'Dancing Script', f: '700 {s}px "AE DancingScript"', z: 1.2 },
  satisfy: { n: 'Satisfy', f: '400 {s}px "AE Satisfy"', z: 1.15 },
  gochi: { n: 'Gochi Hand', f: '400 {s}px "AE GochiHand"', z: 1.2 },
  patrick: { n: 'Patrick Hand', f: '400 {s}px "AE PatrickHand"', z: 1.2 },
  indie: { n: 'Indie Flower', f: '400 {s}px "AE IndieFlower"', z: 1.08 },
  courier: { n: 'Courier Prime', f: '700 {s}px "AE CourierPrime"', z: 1.02 },
  monoton: { n: 'Monoton', f: '400 {s}px "AE Monoton"', z: 0.85 },
  pixel: { n: 'Press Start 2P', f: '400 {s}px "AE PressStart2P"', z: 0.62 }
};
/* canvas text does not wait for fonts, so load them all early (about 1 MB) */
A.loadFonts = () => A.fontsP || (A.fontsP = Promise.all(Object.values(A.FONTS).map(x => document.fonts.load(x.f.replace('{s}', 40), 'Añ₱').catch(() => {}))));

/* ---------- extra looks: same list as the caption looks, so they work for captions, hook and text ---------- */
Object.assign(A.STY, {
  dblout:   { n: 'Double outline', f: '900 {s}px "AE Mont"', fill: '#fff', stroke: '#000', sw: .2, mode: 'line', fx: { stroke2: '#ff3868' } },
  thick:    { n: 'Thick 3D', f: '900 {s}px "AE Mont"', fill: '#fff', mode: 'line', fx: { thick: '#ff3868' } },
  gradient: { n: 'Gradient', f: '900 {s}px "AE Mont"', fill: '#fff', stroke: '#000', sw: .2, mode: 'line', fx: { grad: ['#fff27a', '#ff4f8b'] } },
  neon:     { n: 'Neon', f: '800 {s}px "AE Poppins"', fill: '#ffe3f0', mode: 'line', fx: { glow: '#ff4fa0', gk: 1 } },
  hollow:   { n: 'Outline only', f: '900 {s}px "AE Mont"', fill: '#fff', mode: 'line', fx: { hollow: 1 } },
  offset:   { n: 'Offset shadow', f: '900 {s}px "AE Mont"', fill: '#fff', stroke: '#000', sw: .2, mode: 'line', fx: { off: '#ffd60a' } },
  clean:    { n: 'Clean, no outline', f: '800 {s}px "AE TikTok"', fill: '#fff', shadow: 1, mode: 'line', fx: {} }
});

/* ---------- helpers ---------- */
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), out = x => 1 - Math.pow(1 - cl(x), 3), back = x => { x = cl(x) - 1; return 1 + 2.7 * x * x * x + 1.7 * x * x; };
const el = x => x <= 0 ? 0 : x >= 1 ? 1 : 1 + Math.pow(2, -9 * x) * Math.sin((x * 9 - .75) * 2.09), rnd = n => { const v = Math.sin(n * 127.1) * 43758.5; return v - Math.floor(v); };
A.fxMath = { cl, out, back, el, rnd };
const lum = c => { const m = /^#(..)(..)(..)/.exec(c); return m ? (parseInt(m[1], 16) * .299 + parseInt(m[2], 16) * .587 + parseInt(m[3], 16) * .114) / 255 : 1; };
const inkOn = c => lum(c) > .6 ? '#16080c' : '#fff';
const HUE = ['#ffd60a', '#5ee6ff', '#8dff7a', '#ff9bd2', '#ffb35c'], PINK = '#ff3868', YEL = '#ffd60a', RED = '#ff2d4f', DRED = '#a3122e';

/* ---------- movements. w(age of the word, is it being said now, word number, seconds, accent color) says how one word looks ----------
   ac = accent color used when she did not pick one. one = one word at a time, ch = letter by letter */
A.MOVE_GROUPS = { in: 'Words coming in', hi: 'Highlight the spoken word', loop: 'Always moving (best for hooks and titles)', out: 'Words going out (at the end)' };
A.MOVES = {
  pop:    { g: 'in', n: 'One word at a time', one: 1, w: a => ({ s: 1 + .18 * (1 - cl(a / .12)) }) },
  build:  { g: 'in', n: 'Words add up', w: a => ({ a: a > 0 ? cl(a / .08) : 0 }) },
  blink:  { g: 'in', n: 'Soft blink', one: 1, w: a => ({ a: .25 + .75 * cl(a / .2) }) },
  dim:    { g: 'in', n: 'Dim to bright', w: a => ({ a: .3 + .7 * cl(a / .16) }) },
  bounce: { g: 'in', n: 'Bounce', w: a => ({ a: cl(a / .06), dy: a > 0 ? -Math.abs(Math.sin(a * 11)) * .45 * Math.exp(-a * 6) : 0, s: back(a / .22) }) },
  slam:   { g: 'in', n: 'Slam down', w: a => ({ a: cl(a / .1), s: 2.3 - 1.3 * out(a / .2), blur: 6 * (1 - cl(a / .18)) }) },
  echo:   { g: 'in', n: 'Growing echo', one: 1, w: a => ({ s: back(a / .16), ghost: cl(a / .42) }) },
  unblur: { g: 'in', n: 'Blur to clear', w: a => ({ a: cl(a / .15), blur: 11 * (1 - out(a / .32)) }) },
  zoom:   { g: 'in', n: 'Zoom out', line: 1, w: (a, o, i, t) => ({ a: cl(t / .2), s: 1.45 - .45 * out(t / .45) }) },
  rise:   { g: 'in', n: 'Rise up', w: a => ({ a: cl(a / .16), dy: .8 * (1 - out(a / .28)) }) },
  drop:   { g: 'in', n: 'Letters drop in', ch: (a, k) => { const b = a - k * .035; return { a: cl(b / .1), dy: -.9 * (1 - back(b / .26)) }; } },
  spring: { g: 'in', n: 'Spring', w: a => ({ a: cl(a / .05), sx: el(a / .55), sy: 2 - el(a / .55) }) },
  flip:   { g: 'in', n: 'Flip', w: a => ({ a: cl(a / .05), sy: Math.max(.02, back(a / .3)) }) },
  typing: { g: 'in', n: 'Typewriter with cursor', type: 1 },

  karaoke:{ g: 'hi', n: 'Karaoke fill', ac: '#3df5a0', w: (a, o, i, t, c) => a > 0 ? { fill: c } : {} },
  hi:     { g: 'hi', n: 'Color change', ac: YEL, w: (a, o, i, t, c) => o ? { fill: c } : {} },
  box:    { g: 'hi', n: 'Box that follows', ac: PINK, w: (a, o, i, t, c) => o ? { box: c, bs: back(a / .16), fill: inkOn(c), ns: inkOn(c) !== '#fff' } : {} },
  red:    { g: 'hi', n: 'Small CAPS + dark red', ac: DRED, up: 1, sz: .72, w: (a, o, i, t, c) => o ? { box: c, bs: 1, ns: 1, fill: inkOn(c) } : {} },
  wipe:   { g: 'hi', n: 'Highlighter marker', ac: YEL, w: (a, o, i, t, c) => a > 0 ? { wipe: out(a / .22), wc: c, ...(a > .1 ? { fill: inkOn(c), ns: 1 } : {}) } : {} },
  under:  { g: 'hi', n: 'Underline', ac: RED, w: (a, o, i, t, c) => o ? { under: out(a / .2), lc: c } : {} },
  circle: { g: 'hi', n: 'Hand-drawn circle', ac: RED, w: (a, o, i, t, c) => o ? { circle: out(a / .32), lc: c } : {} },
  strike: { g: 'hi', n: 'Strike-through', ac: RED, w: (a, o, i, t, c) => o ? { strike: out(a / .2), lc: c } : {} },
  glow:   { g: 'hi', n: 'Light up', ac: '#6fe9ff', w: (a, o, i, t, c) => o ? { glow: c, fill: '#fff', s: 1 + .08 * (1 - cl(a / .25)), ns: 1 } : {} },
  hue:    { g: 'hi', n: 'Every word a new color', w: (a, o, i) => ({ a: cl(a / .05), fill: HUE[i % 5], s: back(a / .18) }) },
  big:    { g: 'hi', n: 'Word gets bigger', w: (a, o) => o ? { s: 1 + .16 * back(a / .14), z: 1 } : {} },
  fonts:  { g: 'hi', n: 'Mixed fonts', w: (a, o, i) => ({ a: cl(a / .08), font: i % 2 ? 'playfair' : null }) },
  stack:  { g: 'hi', n: 'Stacked with one big word', ac: YEL, stack: 1 },
  burst:  { g: 'hi', n: 'Surprise lines', ac: YEL, one: 1, w: (a, o, i, t, c) => ({ s: back(a / .15), burst: cl(a / .3), lc: c }) },
  sel:    { g: 'hi', n: 'Selection box + cursor', one: 1, w: a => ({ s: .75 + .25 * back(a / .2), sel: 1 }) },

  shake:  { g: 'loop', n: 'Shaky', w: (a, o, i, t) => { const k = Math.floor(t * 14) + i * 9; return { dx: (rnd(k) - .5) * .1, dy: (rnd(k + 5) - .5) * .1, r: (rnd(k + 8) - .5) * .07 }; } },
  wave:   { g: 'loop', n: 'Wave', ch: (a, k, n, t) => ({ dy: Math.sin(t * 6 - n * .55) * .17 }) },
  pulse:  { g: 'loop', n: 'Pulsing glow', ac: PINK, w: (a, o, i, t, c) => ({ glow: c, gk: .5 + .5 * Math.sin(t * 6), fill: '#fff', ns: 1, s: 1 + .03 * Math.sin(t * 6) }) },
  rgb:    { g: 'loop', n: 'RGB glitch', w: (a, o, i, t) => { const k = Math.floor(t * 10); return { rgb: rnd(k) > .45 ? .05 + .07 * rnd(k + i) : .02, dx: rnd(k + 2) > .8 ? .06 : 0 }; } },
  flick:  { g: 'loop', n: 'Flickering light', w: (a, o, i, t) => ({ a: rnd(Math.floor(t * 16) + i * 7) > .25 ? 1 : .3, glow: '#fff3c4', gk: .05 }) },
  shine:  { g: 'loop', n: 'Passing shine', ac: '#ff9db6', w: (a, o, i, t, c) => ({ shine: c }) },
  stars:  { g: 'loop', n: 'Sparkling stars', ac: YEL, stars: 1, w: () => ({}) },
  sway:   { g: 'loop', n: 'Swaying letters', ch: (a, k, n, t) => ({ r: Math.sin(t * 5 + n) * .16 }) }
};

/* ---------- a small side canvas for looks that need their own blending (outline only, RGB) ---------- */
const sc = document.createElement('canvas'), sg = sc.getContext('2d');
const side = (g, w, q, draw) => { const p = Math.ceil(q * .5), cw = Math.ceil(w + p * 2), ch = Math.ceil(q * 2.2); if (sc.width < cw) sc.width = cw; if (sc.height < ch) sc.height = ch; sg.setTransform(1, 0, 0, 1, 0, 0); sg.globalCompositeOperation = 'source-over'; sg.clearRect(0, 0, sc.width, sc.height); sg.font = g.font; sg.textBaseline = 'middle'; sg.lineJoin = 'round'; sg.translate(p, ch / 2); draw(sg); g.drawImage(sc, 0, 0, cw, ch, -p, -ch / 2, cw, ch); };

/* blur and glow are slow at full size, so draw them small and stretch: looks the same, many times faster */
const lo = document.createElement('canvas'), lg = lo.getContext('2d');
const soft = (g, w, q, k, pad, draw) => { const cw = Math.ceil((w + pad * 2) * k), ch = Math.ceil((q * 1.4 + pad * 2) * k); if (lo.width < cw) lo.width = cw; if (lo.height < ch) lo.height = ch; lg.setTransform(1, 0, 0, 1, 0, 0); lg.clearRect(0, 0, lo.width, lo.height); lg.save(); lg.font = g.font; lg.textBaseline = 'middle'; lg.lineJoin = 'round'; lg.scale(k, k); lg.translate(pad, q * .7 + pad); draw(lg); lg.restore(); g.drawImage(lo, 0, 0, cw, ch, -pad, -q * .7 - pad, cw / k, ch / k); };

/* one piece of text. x = left edge, y = middle, q = size, w = width, o = look */
const paint = (g, s, x, y, q, o, w) => {
  if (o.a != null && o.a <= 0) return;
  if (o.pass === 1) o = { ...o, box: 0, wipe: null, ns: 1, only: 1 }; else if (o.pass === 2 && o.glow) o = { ...o, glow: 0 };
  g.save(); g.globalAlpha *= o.a ?? 1; g.translate(x + w / 2 + (o.dx || 0) * q, y + (o.dy || 0) * q); g.rotate(o.r || 0); g.scale((o.s ?? 1) * (o.sx ?? 1), (o.s ?? 1) * (o.sy ?? 1)); g.translate(-w / 2, 0);
  const bl = (o.blur || 0) * q / 70;
  if (bl > .4) { const k = bl > 4 ? .3 : .5; soft(g, w, q, k, bl * 3 + q * .3, c => { c.filter = `blur(${(bl * k).toFixed(2)}px)`; paint(c, s, 0, 0, q, { ...o, a: 1, dx: 0, dy: 0, r: 0, s: 1, sx: 1, sy: 1, blur: 0 }, w); }); g.restore(); return; }
  const p = q * .18, bar = (c, k) => { g.fillStyle = c; g.beginPath(); g.roundRect(-p, -q * .6, (w + p * 2) * k, q * 1.2, q * .16); g.fill(); };
  if (o.box) { g.save(); g.translate(w / 2, 0); g.scale(o.bs, o.bs); g.translate(-w / 2, 0); bar(o.box, 1); g.restore(); }
  if (o.wipe != null) bar(o.wc, o.wipe);
  if (o.ghost != null && o.ghost < 1) { g.save(); g.globalAlpha *= .4 * (1 - o.ghost); g.translate(w / 2, 0); g.scale(1 + o.ghost * 1.3, 1 + o.ghost * 1.3); g.fillStyle = '#fff'; g.fillText(s, -w / 2, 0); g.restore(); }
  if (o.rgb) { side(g, w, q, c => { c.strokeStyle = '#000'; c.lineWidth = q * .2; c.strokeText(s, 0, 0); c.fillStyle = '#000'; c.fillText(s, 0, 0); c.globalCompositeOperation = 'lighter'; [['#f00', -1], ['#0f0', 0], ['#00f', 1]].forEach(([f, k]) => { c.fillStyle = f; c.fillText(s, k * o.rgb * q, 0); }); }); g.restore(); return; }
  if (o.hollow && !o.ns) { side(g, w, q, c => { c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = q * .25; c.strokeText(s, 0, 0); c.strokeStyle = o.fill || '#fff'; c.lineWidth = q * .17; c.strokeText(s, 0, 0); c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; c.fillText(s, 0, 0); }); }
  else {
    if (o.off && !o.ns) { g.fillStyle = g.strokeStyle = o.off; g.lineWidth = q * .2; g.strokeText(s, q * .13, q * .13); g.fillText(s, q * .13, q * .13); }
    if (o.stroke2 && !o.ns) { g.strokeStyle = o.stroke2; g.lineWidth = q * .42; g.strokeText(s, 0, 0); }
    if (o.thick && !o.ns) for (let k = 3; k > 0; k--) { g.strokeStyle = g.fillStyle = k > 2 ? '#24060f' : o.thick; g.lineWidth = q * .1; const y = [0, .05, .11, .16][k] * q; g.strokeText(s, 0, y); g.fillText(s, 0, y); }
    if (o.shadow && !o.ns) { g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = q * .28; g.shadowOffsetY = q * .06; }
    if (o.stroke && !o.ns) { g.strokeStyle = o.stroke; g.lineWidth = q * (o.sw || .16); g.strokeText(s, 0, 0); g.shadowColor = 'transparent'; }
    let f = o.fill || '#fff'; if (o.grad && !o.fixed) { f = g.createLinearGradient(0, -q * .4, 0, q * .4); f.addColorStop(0, o.grad[0]); f.addColorStop(1, o.grad[1]); }
    if (o.shg) f = o.shg(g, x);
    if (o.glow) { const b = q * (.5 + .7 * (o.gk ?? 1)), k = .2; soft(g, w, q, k, b * 1.5, c => { c.shadowColor = o.glow; c.shadowBlur = b * k; c.fillStyle = o.glow; for (let i = 0; i < 3; i++) c.fillText(s, 0, 0); }); }
    g.fillStyle = f;
    if (!o.only) g.fillText(s, 0, 0); g.shadowColor = 'transparent'; g.shadowOffsetY = 0;
  }
  if (o.only) { g.restore(); return; }
  g.lineCap = 'round';
  if (o.under) { g.strokeStyle = o.lc; g.lineWidth = q * .12; g.beginPath(); g.moveTo(0, q * .58); g.lineTo(w * o.under, q * .58); g.stroke(); }
  if (o.strike) { g.strokeStyle = o.lc; g.lineWidth = q * .14; g.beginPath(); g.moveTo(-q * .1, q * .05); g.lineTo((w + q * .1) * o.strike, -q * .03); g.stroke(); }
  if (o.circle) { g.strokeStyle = o.lc; g.lineWidth = q * .09; g.beginPath(); g.ellipse(w / 2, 0, w / 2 + q * .28, q * .72, -.06, -2.4, -2.4 + 6.7 * o.circle); g.stroke(); }
  if (o.burst != null) { g.strokeStyle = o.lc; g.lineWidth = q * .1; for (const h of [0, 1]) for (let k = -1; k < 2; k++) { const an = (h ? 0 : Math.PI) + k * .5 * (h ? 1 : -1) - (h ? .5 : -.5), cx = h ? w + q * .12 : -q * .12, r1 = q * (.2 + .25 * o.burst), r2 = r1 + q * .35 * Math.sin(Math.PI * cl(.25 + o.burst * .6)); g.beginPath(); g.moveTo(cx + Math.cos(an) * r1, -q * .25 + Math.sin(an) * r1); g.lineTo(cx + Math.cos(an) * r2, -q * .25 + Math.sin(an) * r2); g.stroke(); } }
  if (o.sel) { const a = -q * .25, b = -q * .65, c = w + q * .5, d = q * 1.3; g.strokeStyle = '#5ab1ff'; g.lineWidth = q * .04; g.strokeRect(a, b, c, d); g.fillStyle = '#fff'; for (const u of [0, 1]) for (const v of [0, 1]) { const e = q * .13; g.fillRect(a + c * u - e / 2, b + d * v - e / 2, e, e); g.strokeRect(a + c * u - e / 2, b + d * v - e / 2, e, e); } const X = a + c, Z = b + d; g.beginPath(); g.moveTo(X, Z); g.lineTo(X + q * .42, Z + q * .2); g.lineTo(X + q * .2, Z + q * .25); g.lineTo(X + q * .1, Z + q * .45); g.closePath(); g.fill(); g.strokeStyle = '#24060f'; g.stroke(); }
  g.restore();
};

/* when each word starts. Captions: spread over the time she says them. Text layers: a quick reading pace, or the whole time for one word at a time */
const startsOf = (ws, dur, cap, spread) => {
  const tot = ws.reduce((a, w) => a + w.length + 1, 0); let acc = 0;
  if (cap || spread) return ws.map(w => { const s = acc / tot * dur; acc += w.length + 1; return s; });
  const st = Math.min(.3, dur * .55 / ws.length); return ws.map((w, i) => i * st);
};

/* same call as A.styled, plus opt.font, opt.move, opt.accent, opt.t (seconds since the text appeared) */
A.fxStyled = (g, text, size, cx, cy, maxW, id, opt = {}) => {
  const st = A.STY[id] || A.STY.outline, mv = A.MOVES[opt.move] || {}, F = A.FONTS[opt.font], cap = opt.prog != null;
  const dur = opt.dur || 2.5, t = opt.t ?? (cap ? opt.prog * dur : dur), acc = opt.accent || mv.ac || YEL;
  const up = st.up || mv.up; let txt = up ? text.toUpperCase() : st.low ? text.toLowerCase() : text; if (opt.chars != null) txt = txt.slice(0, opt.chars);
  let ws = txt.split(/\s+/).filter(Boolean); if (opt.words != null) ws = ws.slice(0, Math.max(1, opt.words)); if (!ws.length) return;
  let q = size * (st.mode === 'word' ? 1 : st.scale || 1) * (F ? F.z : 1) * (mv.sz || 1);
  const base = { fill: opt.color || st.fill, stroke: opt.color && st.stroke ? (opt.color === '#111' ? '#fff' : '#000') : st.stroke, sw: st.sw, shadow: st.shadow, ...(st.fx || {}) };
  const font = F ? F.f : st.f, set = (z, k) => { g.font = (k && A.FONTS[k] ? A.FONTS[k].f : font).replace('{s}', z); };
  const N = ws.length, S = opt.starts && opt.starts.length === ws.length ? opt.starts : startsOf(ws, dur, cap, mv.one); let cur = 0; while (cur < N - 1 && t >= S[cur + 1]) cur++;
  const look = o => { const r = { ...base, ...o }; if (o.fill) r.fixed = 1; return r; };
  g.save(); if (opt.alpha != null) g.globalAlpha *= opt.alpha; g.textBaseline = 'middle'; g.textAlign = 'left'; g.lineJoin = 'round'; set(q);
  const boxLine = (x, y, w, z) => { if (!st.box) return; const p = z * .3; g.fillStyle = st.box; g.beginPath(); g.roundRect(x - p, y - z * .6 + 2, w + p * 2, z * 1.2 - 4, z * .22); g.fill(); };
  const done = (w, h) => { g.restore(); return { w, h }; };

  if (mv.fx) {
    if (st.box) { delete base.fill; Object.assign(base, { fill: '#fff', stroke: '#000', sw: .18 }); }
    const LH = mv.lh || 1.32, W = maxW * 1.16, sg = z => z * .3; if (mv.fit) { const w = g.measureText(ws.join(' ')).width; q *= Math.min(1.25, W * mv.fit / w); set(q); }
    const L = [[]]; let x = 0; ws.forEach((s, i) => { const w = g.measureText(s).width; if (!mv.fit && x + w > maxW && L[L.length - 1].length) { L.push([]); x = 0; } L[L.length - 1].push({ s, i, w }); x += w + sg(q); });
    const H = Math.max(q * 5, (L.length + 2) * q * LH), words = [], chars = [], lines = []; let n = 0;
    L.forEach((l, li) => { const lw = l.reduce((a, b) => a + b.w + sg(q), -sg(q)); let X = (W - lw) / 2; const y = H / 2 + (li - (L.length - 1) / 2) * q * LH; lines.push({ x: X, y, w: lw }); l.forEach(a => { Object.assign(a, { x: X, y, li }); words.push(a); let c0 = X; [...a.s].forEach(k => { const w = g.measureText(k).width; chars.push({ s: k, x: c0, y, w, n: n++, i: a.i, li }); c0 += w; }); X += a.w + sg(q); }); });
    const wide = Math.max(...lines.map(l => l.w)), z = wide > maxW ? maxW / wide : 1, ex = Math.min(.65, dur * .4);
    g.translate(cx, cy); g.scale(z, z); g.translate(-W / 2, -H / 2);
    const c = { g, W, H, q, t, N, words, chars, lines, S, dur, cur, ac: acc, fill: base.fill, NC: chars.length, k: Math.min(1, dur * .45 / (chars.length * .05)), end: cap ? S[N - 1] + (dur - S[N - 1]) * .6 : Math.min(dur * .7, S[N - 1] + .35), e: mv.g === 'out' ? cl((t - (dur - ex)) / ex) : 0,
      set: v => { set(v); g.textAlign = 'left'; }, put: (p, o) => { set(q); g.textAlign = 'left'; paint(g, p.s, p.x, p.y, q, look(o), p.w); }, W1: F => words.forEach(p => c.put(p, F(t - S[p.i], p.i === cur && t >= S[p.i], p))), C1: F => chars.forEach(p => c.put(p, F(p))) };
    mv.fx(c); return done(wide * z, lines.length * q * LH * z);
  }
  if (mv.stack) {
    const k = ws.reduce((m, w, i) => w.length >= ws[m].length ? i : m, 0), L = [[0, ws.slice(0, k)], [k, [ws[k]], 1], [k + 1, ws.slice(k + 1)]].filter(l => l[1].length);
    let H = 0, W1 = 0; const R = L.map(([n, l, big]) => { const s = l.join(' '); let z = big ? q * 1.5 : q * .8; set(z); let w = g.measureText(s).width; if (w > maxW) { z *= maxW / w; w = maxW; } const r = { s, w, z, n, big, y: H + z * .6 }; H += z * 1.2; W1 = Math.max(W1, w); return r; });
    R.forEach(r => { const a = t - S[r.n]; if (a < 0) return; set(r.z); const y = cy - H / 2 + r.y; boxLine(cx - r.w / 2, y, r.w, r.z); paint(g, r.s, cx - r.w / 2, y, r.z, look({ a: cl(a / .08), s: back(a / .18), ...(r.big && !st.box ? { fill: acc } : {}) }), r.w); });
    return done(W1, H);
  }
  if (mv.one) { q *= 1.35; set(q); let w = g.measureText(ws[cur]).width; if (w > maxW) { q *= maxW / w; set(q); w = maxW; } boxLine(cx - w / 2, cy, w, q); paint(g, ws[cur], cx - w / 2, cy, q, look(mv.w(t - S[cur], true, cur, t, acc)), w); return done(w, q * 1.2); }

  const all = ws.map((s, i) => { const o = mv.w ? mv.w(t - S[i], i === cur && t >= S[i], i, t, acc) : {}; set(q, o.font); return { s, i, o, w: g.measureText(s).width }; }); set(q);
  const sp = g.measureText(' ').width * (st.box ? 1 : 1.08), L = [[]]; let x = 0; all.forEach(a => { if (x + a.w > maxW && L[L.length - 1].length) { L.push([]); x = 0; } L[L.length - 1].push(a); x += a.w + sp; });
  // one word wider than the line: shrink so nothing leaves the screen
  const wide = Math.max(...all.map(a => a.w)), kz = wide > maxW ? maxW / wide : 1, lh = q * 1.24, lw = L.map(l => l.reduce((s, a) => s + a.w + sp, -sp)), W0 = Math.max(...lw), H0 = L.length * lh;
  if (kz < 1) { g.translate(cx, cy); g.scale(kz, kz); g.translate(-cx, -cy); }
  const ops = [], put = (s, x, y, o, w) => ops.push({ s, x, y, o, w }), tot = ws.reduce((a, w) => a + w.length + 1, -1), typeEnd = cap ? S[N - 1] + (dur - S[N - 1]) * .6 : Math.min(dur * .6, tot * .05), shown = mv.type ? Math.floor(cl(t / Math.max(.05, typeEnd)) * tot + .001) : 1e9;
  let n = 0, cnt = 0, caret = null;
  L.forEach((l, li) => {
    let X = cx - lw[li] / 2; const y = cy + (li - (L.length - 1) / 2) * lh, x0 = cx - W0 / 2;
    if (mv.line) { const o = all[0].o; g.save(); g.globalAlpha *= o.a; g.translate(cx, cy); g.scale(o.s, o.s); g.translate(-cx, -cy); boxLine(X, y, lw[li], q); l.forEach(a => { set(q); paint(g, a.s, X, y, q, look({}), a.w); X += a.w + sp; }); g.restore(); return; }
    if (mv.type ? shown > cnt : mv.g !== 'in' || t >= S[l[0].i]) boxLine(X, y, lw[li], q);
    l.forEach(a => {
      const age = t - S[a.i], o = a.o; set(q, o.font);
      if (mv.type) {
        const s = a.s.slice(0, Math.max(0, shown - cnt)); const sw = g.measureText(s).width; if (s) put(s, X, y, look({}), sw);
        if (shown >= cnt && shown <= cnt + a.s.length && (t < typeEnd || Math.floor(t * 3) % 2 === 0)) caret = [X + sw + q * .06, y - q * .5, q * .09, q];
        cnt += a.s.length + 1;
      } else if (mv.ch) { let c0 = X; [...a.s].forEach((c, k) => { const cw = g.measureText(c).width; put(c, c0, y, look(mv.ch(age, k, n++, t)), cw); c0 += cw; }); }
      else {
        if (o.shine) o.shg = (g, px) => { const c = x0 + (t / 1.6 % 1) * W0 * 1.4 - W0 * .2 - px, k = g.createLinearGradient(c - q, 0, c + q, q * .4); k.addColorStop(0, o.shine); k.addColorStop(.5, '#fff'); k.addColorStop(1, o.shine); return k; };
        put(a.s, X, y, look(o), a.w);
      }
      X += a.w + sp;
    });
  });
  // glow goes under all the words, so it never washes out the word beside it; the biggest word goes on top
  const each = pass => ops.forEach(p => { set(q, p.o.font); paint(g, p.s, p.x, p.y, q, pass ? { ...p.o, pass } : p.o, p.w); });
  ops.sort((a, b) => (a.o.z || 0) - (b.o.z || 0)); if (ops.some(p => p.o.glow)) { ops.filter(p => p.o.glow).forEach(p => { set(q, p.o.font); paint(g, p.s, p.x, p.y, q, { ...p.o, pass: 1 }, p.w); }); each(2); } else each(0);
  if (caret) { g.fillStyle = base.fill; g.fillRect(...caret); }
  if (mv.stars) for (let k = 0; k < 9; k++) { const c = t * 1.3 + rnd(k), r = Math.sin(Math.PI * (c % 1)) * q * .32, m = Math.floor(c) * 13 + k, px = cx + (rnd(m) - .5) * (W0 + q), py = cy + (rnd(m + 3) - .5) * (H0 + q * .4); g.fillStyle = k % 2 ? acc : '#fff'; g.beginPath(); for (let j = 0; j < 8; j++) { const an = j * Math.PI / 4, u = j % 2 ? r * .22 : r; g.lineTo(px + Math.cos(an) * u, py + Math.sin(an) * u); } g.fill(); }
  return done(W0 * kz, H0 * kz);
};
})();
