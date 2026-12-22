/* Aya Editor — color looks (filters), fine-tuning and the picture engine for effects. All values and drawings are our own.
   A.LOOKS[id] = {n: name, g: group, k: search words, …color values}. The same values are used by the sliders (A.ADJ).
   The engine runs on the graphics chip (WebGL2). Everything depends only on the picture and the time, so preview = export. */
(() => {
const A = window.A, cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };

/* ---------- the sliders: key: [label, lowest, highest, group] ---------- */
A.ADJ = {
  temp: ['Cooler ↔ warmer', -1, 1], tint: ['Green ↔ pink', -1, 1], sat: ['Color strength', -1, 1], vib: ['Color in dull areas', -1, 1],
  exp: ['Brightness', -1, 1], con: ['Contrast', -1, 1], hi: ['Bright areas', -1, 1], sh: ['Dark areas', -1, 1], wh: ['Whites', -1, 1], bl: ['Blacks', -1, 1], fade: ['Faded', 0, 1],
  sharp: ['Sharpen', 0, 1], clar: ['Detail', -1, 1], glow: ['Soft glow', 0, 1], vig: ['Dark edges', 0, 1], grain: ['Film grain', 0, 1]
};
A.BANDS = { red: 'Red', orange: 'Orange (skin)', yellow: 'Yellow', green: 'Green', aqua: 'Aqua', blue: 'Blue', purple: 'Purple', pink: 'Pink' };
const HUE = { red: 0, orange: 28, yellow: 58, green: 120, aqua: 180, blue: 222, purple: 272, pink: 322 }, BK = Object.keys(HUE), HS = Object.values(HUE);
/* only known values, inside their limits, no zeros */
A.cleanAdj = a => {
  const o = {}; if (!a || typeof a !== 'object') return o;
  for (const k in A.ADJ) { const v = cl(+a[k] || 0, A.ADJ[k][1], A.ADJ[k][2]); if (v) o[k] = +v.toFixed(3); }
  if (a.hsl && typeof a.hsl === 'object') { const h = {}; for (const b of BK) if (Array.isArray(a.hsl[b])) { const v = [0, 1, 2].map(i => +cl(+a.hsl[b][i] || 0, -1, 1).toFixed(3)); if (v.some(Boolean)) h[b] = v; } if (Object.keys(h).length) o.hsl = h; }
  return o;
};
A.hasAdj = a => !!a && Object.keys(a).length > 0;

/* ---------- looks ---------- */
A.LOOK_GROUPS = { mine: 'My presets', basic: 'Clean and simple', face: 'Portrait and skin', life: 'Everyday life', food: 'Food', movie: 'Movie', film: 'Old film', warm: 'Warm', cool: 'Cool', mono: 'Black and white', night: 'Night', trip: 'Travel and nature', season: 'Holidays' };
A.LOOKS = {
/* clean and simple (the first three are the looks the app always had) */
bright:   { n: 'Bright & clean', g: 'basic', k: 'default natural', css: [['b', 1.06], ['c', 1.08], ['s', 1.15]] },
warm:     { n: 'Warm', g: 'basic', k: 'yellow', css: [['p', .12], ['s', 1.18], ['b', 1.04]] },
cool:     { n: 'Cool', g: 'basic', k: 'blue', css: [['s', .95], ['h', -8], ['b', 1.04], ['c', 1.04]] },
clear:    { n: 'Clear day', g: 'basic', k: 'hd sharp crisp', exp: .12, con: .16, vib: .3, clar: .25, sharp: .3 },
fresh:    { n: 'Fresh air', g: 'basic', k: 'light airy white', exp: .22, con: -.06, sh: .3, vib: .2, temp: -.08 },
pop:      { n: 'Color pop', g: 'basic', k: 'vivid strong', con: .2, sat: .22, vib: .4, exp: .06 },
softday:  { n: 'Soft day', g: 'basic', k: 'low contrast pastel', con: -.2, exp: .12, sh: .25, sat: -.08, fade: .12 },
deep:     { n: 'Deep and rich', g: 'basic', k: 'dark contrast', con: .3, exp: -.06, sat: .12, bl: -.2, clar: .15 },
matte:    { n: 'Matte', g: 'basic', k: 'faded flat', fade: .4, con: .1, sat: -.12 },
/* portrait */
porcelain:{ n: 'Porcelain', g: 'face', k: 'white skin pale beauty', exp: .2, con: -.05, tint: .08, hsl: { orange: [.05, -.22, .22], red: [0, -.1, .08] }, glow: .18 },
honey:    { n: 'Honey skin', g: 'face', k: 'gold tan glow', temp: .2, exp: .08, hsl: { orange: [.03, .14, .08], yellow: [-.15, .05, 0] }, hs: [1, .85, .6, .1], glow: .12 },
peach:    { n: 'Peach', g: 'face', k: 'pink warm cute', temp: .1, tint: .16, exp: .14, con: -.08, hs: [1, .8, .72, .16], fade: .08 },
blush:    { n: 'Blush', g: 'face', k: 'pink rosy', tint: .24, exp: .12, sh: .15, hsl: { red: [-.05, .15, .06], orange: [-.12, .05, .08] } },
studio:   { n: 'Studio light', g: 'face', k: 'clean professional', exp: .1, con: .14, clar: .12, sat: -.05, hsl: { orange: [0, -.06, .12] }, vig: .18 },
bronze:   { n: 'Bronze', g: 'face', k: 'tan summer', temp: .26, con: .2, exp: -.04, hsl: { orange: [-.05, .2, -.1] }, ss: [.35, .2, .1, .12] },
milk:     { n: 'Milk tea', g: 'face', k: 'beige brown korean', temp: .14, sat: -.25, exp: .14, fade: .2, hs: [1, .9, .78, .12], ss: [.45, .33, .25, .12] },
cream:    { n: 'Cream', g: 'face', k: 'soft beige ivory', temp: .12, sat: -.14, exp: .18, con: -.14, glow: .25, hs: [1, .94, .82, .14] },
rosy:     { n: 'Rose mist', g: 'face', k: 'dreamy pink soft', tint: .18, con: -.18, exp: .16, glow: .45, fade: .14, hs: [1, .82, .88, .14] },
dewy:     { n: 'Dewy', g: 'face', k: 'glow fresh kbeauty', exp: .16, hi: .12, vib: .15, temp: -.05, tint: .05, glow: .32, hsl: { orange: [.04, -.08, .16] } },
/* everyday life */
morning:  { n: 'Slow morning', g: 'life', k: 'soft window light', temp: .16, exp: .16, con: -.12, sh: .22, fade: .16, hs: [1, .92, .74, .12] },
cafe:     { n: 'Café', g: 'life', k: 'coffee brown', temp: .18, sat: -.16, con: .12, ss: [.36, .26, .18, .18], fade: .14, exp: .02 },
linen:    { n: 'Linen', g: 'life', k: 'white home minimal', sat: -.28, exp: .2, con: -.08, temp: .06, fade: .1 },
garden:   { n: 'Garden', g: 'life', k: 'green plants', hsl: { green: [.12, .1, .06], yellow: [.2, 0, .04] }, exp: .1, vib: .15, temp: .05 },
sage:     { n: 'Sage', g: 'life', k: 'muted green calm', hsl: { green: [.1, -.42, .08], yellow: [.04, -.34, 0], blue: [0, -.25, 0] }, sat: -.1, fade: .2, con: .04, exp: .08 },
candy:    { n: 'Candy', g: 'life', k: 'pastel cute sweet', exp: .2, con: -.16, vib: .35, tint: .12, ss: [.5, .4, .75, .12], hs: [1, .84, .92, .12] },
denim:    { n: 'Denim', g: 'life', k: 'blue street', temp: -.14, sat: -.08, con: .16, ss: [.18, .28, .48, .16], hsl: { orange: [0, .06, .04] } },
street:   { n: 'Street snap', g: 'life', k: 'flash city contrast', con: .32, exp: .08, clar: .3, sat: -.06, vig: .24, sharp: .25 },
sunday:   { n: 'Lazy Sunday', g: 'life', k: 'faded warm', temp: .14, fade: .3, sat: -.1, exp: .1, grain: .14 },
lilac:    { n: 'Lilac', g: 'life', k: 'purple lavender', tint: .16, temp: -.12, exp: .12, ss: [.45, .35, .7, .16], hs: [.94, .86, 1, .1], fade: .1 },
/* food */
yummy:    { n: 'Yummy', g: 'food', k: 'tasty appetizing', temp: .12, exp: .1, sat: .12, vib: .25, clar: .2, hsl: { red: [.05, .15, .02], orange: [0, .18, .06], yellow: [-.08, .12, .05] } },
crispy:   { n: 'Crispy', g: 'food', k: 'fried detail sharp', temp: .16, con: .22, clar: .45, sharp: .4, hsl: { orange: [0, .15, 0], yellow: [-.12, .1, 0] } },
bakery:   { n: 'Bakery', g: 'food', k: 'bread golden soft', temp: .26, exp: .12, con: -.05, glow: .16, hs: [1, .88, .62, .12], fade: .08 },
salad:    { n: 'Fresh salad', g: 'food', k: 'green healthy vegetables', exp: .16, temp: -.06, vib: .2, hsl: { green: [.08, .25, .08], yellow: [.12, .1, .04], red: [0, .15, 0] } },
dessert:  { n: 'Dessert', g: 'food', k: 'sweet cake pink', exp: .18, tint: .1, con: -.08, vib: .22, hs: [1, .9, .9, .1], glow: .14 },
dinner:   { n: 'Dinner table', g: 'food', k: 'dark restaurant moody', exp: -.1, con: .24, temp: .18, clar: .2, vig: .4, sat: .06, ss: [.25, .16, .1, .14] },
/* movie */
teal:     { n: 'Teal and orange', g: 'movie', k: 'cinema blockbuster', con: .18, ss: [.05, .38, .45, .26], hs: [1, .76, .5, .16], hsl: { orange: [0, .12, .04], blue: [-.25, -.1, 0], green: [.4, -.3, 0] } },
bleach:   { n: 'Silver screen', g: 'movie', k: 'bleach bypass gritty', con: .42, sat: -.5, clar: .3, bl: -.1, grain: .12 },
drama:    { n: 'Drama', g: 'movie', k: 'dark serious', con: .26, exp: -.14, sat: -.24, ss: [.12, .2, .3, .16], vig: .36, clar: .16 },
oldtown:  { n: 'Old town', g: 'movie', k: 'green yellow vintage', temp: .16, tint: -.18, sat: -.16, con: .14, ss: [.16, .26, .14, .16], fade: .12 },
desert:   { n: 'Desert road', g: 'movie', k: 'orange sand western', temp: .38, con: .2, sat: -.05, hsl: { blue: [-.35, -.35, 0], green: [-.4, -.3, 0] }, hs: [1, .8, .45, .14], ss: [.3, .18, .12, .1] },
matrix:   { n: 'Green code', g: 'movie', k: 'hacker sci-fi', tint: -.4, temp: -.06, con: .26, sat: -.2, ss: [.02, .3, .12, .2], exp: -.04 },
romance:  { n: 'Love story', g: 'movie', k: 'soft pink warm', temp: .14, tint: .14, con: -.06, glow: .34, exp: .08, hs: [1, .84, .76, .14], fade: .12 },
winter:   { n: 'Cold case', g: 'movie', k: 'blue crime dark', temp: -.34, sat: -.26, con: .24, exp: -.08, ss: [.08, .16, .34, .18], vig: .26 },
pastelm:  { n: 'Pastel hotel', g: 'movie', k: 'pink symmetrical', exp: .14, con: -.04, vib: .24, temp: .12, tint: .16, hsl: { blue: [-.2, -.1, .12], green: [.15, -.2, .1] }, hs: [1, .84, .78, .16], fade: .1 },
neonm:    { n: 'Neon city', g: 'movie', k: 'purple blue cyber', con: .24, ss: [.2, .06, .5, .26], hs: [.5, .95, 1, .1], sat: .16, tint: .12, temp: -.14 },
/* old film */
gold200:  { n: 'Golden roll', g: 'film', k: 'analog yellow 90s', temp: .22, con: .1, fade: .18, grain: .26, vib: .12, hs: [1, .88, .56, .14], ss: [.2, .3, .24, .08] },
portrait4:{ n: 'Portrait roll', g: 'film', k: 'analog skin soft', temp: .08, con: -.04, exp: .1, sat: -.08, grain: .16, hsl: { orange: [.04, -.05, .08], green: [.12, -.2, .04] }, fade: .12, ss: [.26, .32, .4, .1] },
green9:   { n: 'Green roll', g: 'film', k: 'analog tokyo', tint: -.2, temp: -.04, con: .08, fade: .2, grain: .22, sat: -.06, ss: [.12, .32, .26, .14], hs: [1, .96, .84, .08] },
throwaway:{ n: 'Party camera', g: 'film', k: 'disposable flash 2000s', con: .28, exp: .1, sat: .12, temp: .06, grain: .3, vig: .36, ss: [.1, .22, .26, .12] },
instant:  { n: 'Instant photo', g: 'film', k: 'polaroid', fade: .34, con: -.04, temp: .1, tint: -.06, sat: -.12, exp: .1, ss: [.2, .32, .42, .16], hs: [1, .92, .74, .14] },
seventies:{ n: 'Seventies', g: 'film', k: '70s brown retro', temp: .34, sat: -.18, fade: .28, grain: .24, ss: [.36, .2, .1, .18], hs: [1, .84, .5, .14] },
eighties: { n: 'Eighties', g: 'film', k: '80s pink retro', tint: .24, con: .12, sat: .14, fade: .22, grain: .18, ss: [.34, .12, .46, .18], hs: [1, .8, .7, .1] },
ccd:      { n: 'Old digicam', g: 'film', k: 'ccd y2k 2000s', temp: -.12, con: .2, exp: .14, sat: .06, sharp: .5, grain: .14, hi: .15, tint: .06 },
dusty:    { n: 'Dusty box', g: 'film', k: 'faded brown memory', fade: .46, sat: -.34, temp: .18, grain: .34, vig: .24 },
/* warm */
golden:   { n: 'Golden hour', g: 'warm', k: 'sunset sun', temp: .34, exp: .06, vib: .16, hs: [1, .8, .44, .2], glow: .16 },
sunset:   { n: 'Sunset', g: 'warm', k: 'orange pink sky', temp: .3, tint: .2, con: .1, hs: [1, .66, .44, .22], ss: [.36, .16, .4, .16] },
amber:    { n: 'Amber', g: 'warm', k: 'orange cozy', temp: .42, sat: -.06, con: .08, ss: [.36, .2, .06, .12] },
candle:   { n: 'Candle light', g: 'warm', k: 'cozy dark night', temp: .44, exp: -.06, con: .1, vig: .42, glow: .24, hs: [1, .76, .38, .16] },
cinnamon: { n: 'Cinnamon', g: 'warm', k: 'brown autumn', temp: .24, sat: -.14, con: .16, hsl: { green: [-.6, -.2, 0], yellow: [-.35, .05, 0] }, ss: [.4, .22, .12, .14] },
/* cool */
ocean:    { n: 'Ocean', g: 'cool', k: 'blue sea', temp: -.22, vib: .2, exp: .06, hsl: { blue: [-.12, .2, .02], aqua: [.05, .2, .04] }, ss: [.04, .26, .42, .12] },
ice:      { n: 'Ice', g: 'cool', k: 'white blue frozen', temp: -.3, exp: .22, sat: -.24, con: .04, hs: [.84, .94, 1, .14] },
mint:     { n: 'Mint', g: 'cool', k: 'green fresh', tint: -.16, temp: -.12, exp: .16, con: -.08, hs: [.86, 1, .94, .14], ss: [.2, .46, .42, .1], fade: .1 },
rainy:    { n: 'Rainy day', g: 'cool', k: 'grey sad', temp: -.2, sat: -.34, exp: -.04, con: .04, fade: .16, ss: [.26, .32, .42, .14] },
bluehour: { n: 'Blue hour', g: 'cool', k: 'evening dusk', temp: -.36, exp: -.08, con: .12, ss: [.1, .14, .46, .2], hs: [1, .86, .76, .1] },
/* black and white */
bw:       { n: 'Classic black and white', g: 'mono', k: 'bw gray', mono: [.3, .59, .11], con: .14 },
noir:     { n: 'Noir', g: 'mono', k: 'bw dark detective', mono: [.45, .45, .1], con: .56, exp: -.08, vig: .46, grain: .16 },
bwsoft:   { n: 'Soft gray', g: 'mono', k: 'bw light', mono: [.4, .5, .1], con: -.14, exp: .16, fade: .22 },
bwskin:   { n: 'Bright skin gray', g: 'mono', k: 'bw portrait beauty', mono: [.7, .3, 0], con: .18, exp: .08, glow: .16 },
bwfilm:   { n: 'News photo', g: 'mono', k: 'bw film grain old', mono: [.3, .59, .11], con: .34, grain: .5, clar: .2 },
sepia:    { n: 'Sepia', g: 'mono', k: 'brown old photo', mono: [.35, .55, .1], ss: [.36, .22, .1, .3], hs: [1, .9, .7, .2], fade: .12 },
bluebw:   { n: 'Blue print', g: 'mono', k: 'cyanotype', mono: [.3, .59, .11], ss: [.04, .18, .5, .42], hs: [.86, .95, 1, .16], con: .12 },
/* night */
nightcl:  { n: 'Clean night', g: 'night', k: 'dark brighten low light', sh: .42, exp: .16, con: .12, hi: -.2, sat: .06, bl: -.12 },
midnight: { n: 'Midnight', g: 'night', k: 'blue dark', temp: -.28, exp: -.1, con: .28, ss: [.06, .1, .4, .2], hs: [1, .88, .7, .1], bl: -.12 },
club:     { n: 'Night out', g: 'night', k: 'party purple pink', con: .24, tint: .22, sat: .2, ss: [.34, .04, .46, .24], hs: [1, .74, .84, .1] },
citylight:{ n: 'City lights', g: 'night', k: 'orange blue street', con: .2, sh: .18, ss: [.04, .22, .4, .22], hs: [1, .8, .5, .2], glow: .22, vib: .16 },
gasstation:{ n: 'Gas station', g: 'night', k: 'green retro neon', tint: -.26, con: .2, temp: -.08, ss: [.02, .3, .26, .2], glow: .26, grain: .16 },
/* travel */
tropical: { n: 'Tropical', g: 'trip', k: 'beach summer palm', exp: .1, vib: .3, temp: .1, con: .1, hsl: { blue: [-.25, .22, .04], aqua: [0, .25, .06], green: [.05, .15, 0] } },
bluesky:  { n: 'Blue sky', g: 'trip', k: 'landscape clouds', hsl: { blue: [-.06, .35, -.1], aqua: [.1, .2, 0] }, con: .12, clar: .22, exp: .04, hi: -.12 },
forest:   { n: 'Forest', g: 'trip', k: 'green trees', hsl: { green: [.1, .12, -.12], yellow: [.24, -.05, -.06] }, con: .16, temp: -.04, ss: [.08, .24, .2, .14], clar: .16 },
island:   { n: 'Island time', g: 'trip', k: 'beach soft faded', exp: .16, temp: .12, fade: .16, hsl: { blue: [-.3, -.08, .12], aqua: [-.05, .05, .1] }, con: -.04, hs: [1, .94, .78, .1] },
mountain: { n: 'Mountain air', g: 'trip', k: 'landscape crisp', clar: .36, con: .16, temp: -.1, sat: -.04, exp: .06, sharp: .25 },
roadtrip: { n: 'Road trip', g: 'trip', k: 'warm faded', temp: .2, fade: .18, con: .1, hsl: { blue: [-.2, -.12, .04], green: [-.15, -.2, 0] }, grain: .12 },
/* holidays */
xmas:     { n: 'Christmas lights', g: 'season', k: 'holiday red green pasko', temp: .22, con: .12, glow: .32, hsl: { red: [0, .28, 0], green: [.12, .14, -.08] }, hs: [1, .86, .56, .14] },
snowy:    { n: 'Snowy', g: 'season', k: 'winter white', temp: -.16, exp: .22, sat: -.14, con: .04, hsl: { red: [0, .3, 0] }, hs: [.92, .97, 1, .1] },
fireworks:{ n: 'New Year night', g: 'season', k: 'party gold celebration', con: .26, vib: .3, glow: .3, sh: .12, ss: [.1, .08, .34, .18], hs: [1, .86, .5, .16] },
valentine:{ n: 'Valentine', g: 'season', k: 'love pink red', tint: .2, temp: .08, exp: .1, glow: .26, hsl: { red: [-.03, .22, .02], pink: [0, .2, .04] }, hs: [1, .84, .86, .14] },
halloween:{ n: 'Halloween', g: 'season', k: 'orange purple spooky', con: .26, exp: -.08, ss: [.24, .06, .4, .24], hs: [1, .66, .24, .18], vig: .34 },
autumn:   { n: 'Autumn leaves', g: 'season', k: 'orange fall', temp: .22, con: .1, hsl: { green: [-.7, .1, 0], yellow: [-.4, .2, 0], orange: [-.06, .15, 0] } }
};

/* ---------- one color → another color ---------- */
const lumi = (r, g, b) => .2126 * r + .7152 * g + .0722 * b;
const cssStep = { b: (c, v) => c.map(x => cl(x * v)), c: (c, v) => c.map(x => cl((x - .5) * v + .5)),
  s: (c, v) => { const [r, g, b] = c; return [r * (.213 + .787 * v) + g * (.715 - .715 * v) + b * (.072 - .072 * v), r * (.213 - .213 * v) + g * (.715 + .285 * v) + b * (.072 - .072 * v), r * (.213 - .213 * v) + g * (.715 - .715 * v) + b * (.072 + .928 * v)].map(x => cl(x)); },
  p: (c, v) => { const [r, g, b] = c, q = 1 - v; return [r * (.393 + .607 * q) + g * (.769 - .769 * q) + b * (.189 - .189 * q), r * (.349 - .349 * q) + g * (.686 + .314 * q) + b * (.168 - .168 * q), r * (.272 - .272 * q) + g * (.534 - .534 * q) + b * (.131 + .869 * q)].map(x => cl(x)); },
  h: (c, d) => { const a = d * Math.PI / 180, C = Math.cos(a), S = Math.sin(a), [r, g, b] = c; return [r * (.213 + C * .787 - S * .213) + g * (.715 - C * .715 - S * .715) + b * (.072 - C * .072 + S * .928), r * (.213 - C * .213 + S * .143) + g * (.715 + C * .285 + S * .14) + b * (.072 - C * .072 - S * .283), r * (.213 - C * .213 - S * .787) + g * (.715 - C * .715 + S * .715) + b * (.072 + C * .928 + S * .072)].map(x => cl(x)); } };
const toHsl = (r, g, b) => { const M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m; if (d < 1e-5) return [0, 0, l]; const s = d / (1 - Math.abs(2 * l - 1) + 1e-6); let h = M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, Math.min(1, s), l]; };
const fromHsl = (h, s, l) => { h = ((h % 360) + 360) % 360; const f = n => { const k = (n + h / 30) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return [f(0), f(8), f(4)]; };
A.gradeColor = (P, r, g, b) => {
  let c = [r, g, b]; if (P.css) for (const [f, v] of P.css) c = cssStep[f](c, v);
  const { temp: T = 0, tint: N = 0, exp: E = 0, con: K = 0, hi = 0, sh = 0, wh = 0, bl = 0, sat = 0, vib = 0, fade = 0 } = P;
  if (T || N || E) {
    let q = c.map(x => Math.pow(x, 2.2)); const l0 = lumi(...q);
    q = [q[0] * (1 + .42 * T + .16 * N), q[1] * (1 + .03 * T - .2 * N), q[2] * (1 - .5 * T + .16 * N)]; const k = l0 / Math.max(1e-5, lumi(...q)) * Math.pow(2, E * 1.5);
    c = q.map(x => { x *= k; if (E > 0 && x > .7) x = .7 + .3 * (1 - Math.exp(-(x - .7) / .3)) / (1 - Math.exp(-1 - E * 2)); return Math.pow(cl(x), 1 / 2.2); });
  }
  if (K > 0) c = c.map(x => { const s = x < .47 ? .47 * Math.pow(x / .47, 1 + K * 1.15) : 1 - .53 * Math.pow((1 - x) / .53, 1 + K * 1.15); return s; }); else if (K < 0) c = c.map(x => .5 + (x - .5) * (1 + K * .62));
  if (hi || sh || wh || bl) { const L = lumi(...c), d = hi * .26 * sm(.35, .95, L) * (hi > 0 ? 1 - L * .6 : 1) + sh * .3 * sm(.62, .05, L) * cl(L * 5) + wh * .22 * Math.pow(L, 4) + bl * .16 * Math.pow(1 - L, 5); c = c.map(x => cl(x + d * (.4 + .6 * Math.min(2.4, x / Math.max(.02, L))))); }
  if (P.hsl) {
    let [h, s, l] = toHsl(...c), dh = 0, ds = 0, dl = 0;
    if (s > .001) { for (let i = 0; i < 8; i++) { const a = HS[i], z = HS[(i + 1) % 8] + (i === 7 ? 360 : 0), q = h; if (q >= a && q < z) { const w = sm(0, 1, (q - a) / (z - a)), A1 = P.hsl[BK[i]], B1 = P.hsl[BK[(i + 1) % 8]]; if (A1) { dh += A1[0] * (1 - w); ds += A1[1] * (1 - w); dl += A1[2] * (1 - w); } if (B1) { dh += B1[0] * w; ds += B1[1] * w; dl += B1[2] * w; } break; } }
      const w = sm(.02, .25, s); c = fromHsl(h + dh * 40 * w, cl(s * (1 + ds * (ds > 0 ? .9 : 1) * w)), cl(l + dl * .28 * w * (1 - Math.abs(2 * l - 1) * .5))); }
  }
  if (sat || vib) { const L = lumi(...c), S = Math.max(...c) - Math.min(...c), k = Math.max(0, (1 + sat) * (1 + vib * (1 - cl(S * 1.5)) * .9)); c = c.map(x => cl(L + (x - L) * k)); }
  if (P.mono) { const L = cl(c[0] * P.mono[0] + c[1] * P.mono[1] + c[2] * P.mono[2]); c = [L, L, L]; }
  if (P.ss || P.hs) { const L = lumi(...c); for (const [q, w] of [[P.ss, Math.pow(1 - L, 1.6)], [P.hs, Math.pow(L, 1.4)]]) if (q) { const m = lumi(q[0], q[1], q[2]); c = c.map((x, i) => cl(x + (q[i] - m) * q[3] * w * 1.5)); } }
  if (fade) c = c.map(x => x * (1 - .26 * fade) + .17 * fade);
  return c;
};

/* ---------- engine ---------- */
const N = 33, VS = `#version 300 es
in vec2 a;out vec2 u;void main(){u=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}`;
const HEAD = `#version 300 es
precision highp float;precision highp sampler3D;
in vec2 u;out vec4 O;uniform sampler2D T;uniform vec2 R;uniform float t,d,k,mx;uniform vec3 C;
const float PI=3.14159265;
#define A (R.x/R.y)
#define sm smoothstep
float h1(float n){n=fract(n*.1031);n*=n+33.33;n*=n+n;return fract(n);}
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*ns(p);p=p*2.03+7.1;a*=.5;}return s;}
float lm(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
vec3 v(vec2 p){return textureLod(T,p,0.).rgb;}
vec3 vs(vec2 p,float l){return textureLod(T,p,l).rgb;}
vec3 scr(vec3 a,vec3 b){return 1.-(1.-a)*(1.-clamp(b,0.,1.));}
vec3 hue(float h){return clamp(abs(fract(h+vec3(0.,.6667,.3333))*6.-3.)-1.,0.,1.);}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
vec3 bl(vec2 p,float r){if(r*R.y<.8)return v(p);float lod=max(0.,log2(r*R.y*.3));vec3 s=vec3(0.);for(int i=0;i<28;i++){float a=float(i)*2.39996,q=sqrt((float(i)+.5)/28.)*r;s+=textureLod(T,p+vec2(cos(a)/A,sin(a))*q,lod).rgb;}return s/28.;}
`;
const GRADE = HEAD + `uniform sampler3D L1,L2;uniform float on1,on2,amt;uniform float sharp,clar,glow,vig,grain;
vec3 lut(sampler3D L,vec3 c){return texture(L,clamp(c,0.,1.)*${((N - 1) / N).toFixed(8)}+${(.5 / N).toFixed(8)}).rgb;}
void main(){vec3 o=v(u),c=o;vec2 px=vec2(1.2/1080.,1.2/1920.);
 if(sharp>0.){vec3 b=(v(u+vec2(px.x,0.))+v(u-vec2(px.x,0.))+v(u+vec2(0.,px.y))+v(u-vec2(0.,px.y)))*.25;c+=clamp((c-b)*sharp*2.4,-.16,.16);}
 if(clar!=0.||glow>0.){vec3 b=bl(u,.03);if(clar!=0.){float L=lm(c);c+=clamp((L-lm(b))*clar*.85,-.2,.2)*(1.-abs(2.*L-1.)*.6);}if(glow>0.){vec3 g=b*b*1.15;c=mix(c,scr(c,g),glow*.75);c=mix(c,b,glow*.18);}}
 c=clamp(c,0.,1.);if(on1>0.)c=mix(c,lut(L1,c),amt);if(on2>0.)c=lut(L2,c);
 if(vig>0.){vec2 q=(u-.5)*vec2(1.,1.12);c*=1.-vig*.85*sm(.28,.86,length(q)*1.25);}
 if(grain>0.){vec2 g=floor(u*vec2(A,1.)*1100.);float s=floor(t*24.);float n=h2(g+s*17.3)+h2(g+s*31.7+91.)-1.;n=mix(n,ns(u*vec2(A,1.)*560.+s*13.1)*2.-1.,.45);c+=n*grain*.2*(1.-.65*lm(c));}
 O=vec4(mix(o,clamp(c,0.,1.),mx),1.);}`;
let dead = null;
const mk = () => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 8; const gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }); if (!gl) return null;
  const E = { cv, gl, prog: new Map(), lut: new Map(), lost: false }; cv.addEventListener('webglcontextlost', e => { e.preventDefault(); E.lost = true; });
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  E.tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, E.tex); for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT], [gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const get = (id, src) => { let p = E.prog.get(id); if (p) return p; const h = gl.createProgram(); gl.attachShader(h, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(h, sh(gl.FRAGMENT_SHADER, src)); gl.bindAttribLocation(h, 0, 'a'); gl.linkProgram(h); if (!gl.getProgramParameter(h, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(h)); p = { h, u: {} }; E.prog.set(id, p); return p; };
  const loc = (p, n) => n in p.u ? p.u[n] : (p.u[n] = gl.getUniformLocation(p.h, n));
  E.table = (key, P) => {
    let x = E.lut.get(key); if (x) { E.lut.delete(key); E.lut.set(key, x); return x; } x = gl.createTexture(); const D = new Float32Array(N * N * N * 4); let i = 0;
    for (let b = 0; b < N; b++) for (let g = 0; g < N; g++) for (let r = 0; r < N; r++) { const c = A.gradeColor(P, r / (N - 1), g / (N - 1), b / (N - 1)); D[i++] = c[0]; D[i++] = c[1]; D[i++] = c[2]; D[i++] = 1; }
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_3D, x); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA16F, N, N, N, 0, gl.RGBA, gl.FLOAT, D); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, w, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    E.lut.set(key, x); if (E.lut.size > 130) { const o = E.lut.keys().next().value; gl.deleteTexture(E.lut.get(o)); E.lut.delete(o); } return x;
  };
  /* src = canvas; result is in E.cv (same size) */
  E.run = (src, id, code, U, mip, tabs = []) => {
    const w = src.width, h = src.height; if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } const p = get(id, code);
    gl.viewport(0, 0, w, h); gl.useProgram(p.h); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, E.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform1i(loc(p, 'T'), 0); tabs.forEach((x, i) => { gl.activeTexture(gl.TEXTURE1 + i); gl.bindTexture(gl.TEXTURE_3D, x); gl.uniform1i(loc(p, 'L' + (i + 1)), 1 + i); }); gl.uniform2f(loc(p, 'R'), w, h);
    for (const n in U) { const q = loc(p, n); if (q === null) continue; const x = U[n]; Array.isArray(x) ? gl.uniform3f(q, ...x) : gl.uniform1f(q, x); }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  return E;
};
/* one engine for the big picture, one for the small tiles, so they never fight over the size */
const eng = {}; A.fxEngine = w => { const k = w >= 400 ? 'big' : 'small'; if (dead) return null; let E = eng[k]; if (E && E.lost) E = eng[k] = null; if (!E) { E = eng[k] = mk(); if (!E) { dead = true; console.warn('no WebGL2'); setTimeout(() => A.emit('toast', 'Filters and effects need graphics acceleration. Turn it on in Chrome: Settings → System.'), 50); return null; } } return E; };
A.fxPut = (g, E) => { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none'; g.drawImage(E.cv, 0, 0); g.restore(); };
A.fxHead = HEAD;

/* ---------- color the whole picture on g ---------- */
const SP = ['sharp', 'clar', 'glow', 'vig', 'grain'];
A.grade = (g, { look, amount = 1, adj, mix = 1, t = 0 }) => {
  const L = A.LOOKS[look], on = L && amount > 0, ad = A.hasAdj(adj); if ((!on && !ad) || mix <= 0) return false;
  const E = A.fxEngine(g.canvas.width);
  if (!E) { const q = L || {}, s = (q.mono ? 0 : 1 + (q.sat || 0)) , f = `brightness(${(1 + (q.exp || 0) + (adj?.exp || 0)).toFixed(2)}) contrast(${(1 + (q.con || 0) * .6 + (adj?.con || 0) * .6).toFixed(2)}) saturate(${Math.max(0, s + (adj?.sat || 0)).toFixed(2)})`; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = cl(mix * (on ? amount : 1)); g.filter = f; g.drawImage(g.canvas, 0, 0); g.restore(); return false; }
  try {
    const U = { t, amt: on ? amount : 0, on1: on ? 1 : 0, on2: ad ? 1 : 0, mx: cl(mix) }; for (const k of SP) U[k] = cl((on ? (L[k] || 0) * amount : 0) + (ad ? adj[k] || 0 : 0), k === 'clar' ? -1 : 0, 1);
    E.run(g.canvas, 'grade', GRADE, U, U.clar || U.glow, [E.table(on ? 'L' + look : 'none', on ? L : {}), E.table(ad ? 'A' + JSON.stringify(adj) : 'none', ad ? adj : {})]); A.fxPut(g, E); return E;
  } catch (e) { console.error('grade', e); return false; }
};

/* ---------- effect layers ---------- */
const hex = c => { const m = /^#?([0-9a-f]{6})$/i.exec(c || ''); const n = m ? parseInt(m[1], 16) : 0xffffff; return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
/* e = {fx, amount, speed, color}, t = seconds since it started, d = its length */
A.effect = (g, e, t, d, mix = 1) => {
  const X = A.EFFECTS[e.fx]; if (!X || mix <= 0) return; const k = cl(+(e.amount ?? 1)), s = +e.speed || 1, C = e.color || X.c || '#ffffff'; if (k <= 0) return;
  if (X.s) { const E = A.fxEngine(g.canvas.width); if (!E) return; try { E.run(g.canvas, 'fx:' + e.fx, HEAD + (X.h || '') + 'void main(){vec3 o=v(u);vec2 q=(u-.5)*vec2(A,1.);' + X.s + (X.m ? 'o=mix(v(u),o,k);' : '') + 'O=vec4(mix(v(u),clamp(o,0.,1.),mx),1.);}', { t: X.steady ? t : t * s, d, k, mx: cl(mix), C: hex(C) }, X.b); A.fxPut(g, E); } catch (err) { console.error('effect ' + e.fx, err); A.fxErr = e.fx + ': ' + err.message; } }
  if (X.o) { g.save(); g.globalAlpha = cl(mix); X.o(g, t * s, k, C, d, t); g.restore(); }
};
/* filter and effect layers at time t; top = the ones that also cover the text */
A.isFx = l => l.type === 'filter' || l.type === 'effect';
A.drawFx = (g, L, t, top) => {
  const M = l => { const s = +l.soft || 0; return s > 0 ? sm(0, 1, Math.min((t - l.start) / s, (l.end - t) / s)) : 1; }, by = (a, b) => (b.track ?? 0) - (a.track ?? 0), F = L.filter(l => A.isFx(l) && !!l.top === top);
  F.filter(l => l.type === 'filter').sort(by).forEach(l => A.grade(g, { look: l.look, amount: +(l.amount ?? 1), adj: l.adj, mix: M(l), t }));
  F.filter(l => l.type === 'effect').sort(by).forEach(l => A.effect(g, l, t - l.start, l.end - l.start, M(l)));
};
})();
