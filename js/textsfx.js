/* Aya Editor — a sound that belongs to a text. layer.sfx = 'auto' (fits the movement) | a name of A.SFX_NAMES | 'none'; no field = an older text, no sound.
   Nothing is stored in A.P.sfx: the sounds are worked out from the text, so they follow it when it is moved, copied or deleted. */
(() => {
const A = window.A;
const BY_MOVE = { pop: 'pop', bounce: 'pop', spring: 'pop', drop: 'pop', burst: 'pop', hue: 'pop', slam: 'boom', echo: 'whoosh', zoom: 'whoosh', unblur: 'whoosh', rise: 'swipe', flip: 'swipe', typing: 'keys', stars: 'sparkle', shine: 'sparkle' };
const BY_ANIM = { pop: 'pop', slide: 'swipe', zoomout: 'whoosh', blur: 'whoosh', words: 'words', type: 'keys' };   // fade and none stay silent
const NAME = { keys: 'Typing', words: 'Word clicks' }, LEVEL = { pop: .5, swipe: .4, whoosh: .4, boom: .5, sparkle: .4, ding: .4, click: .5, rise: .35 };
const TALK = .45;      // times the level while somebody talks
A.autoSound = l => BY_MOVE[l.move] || BY_ANIM[l.anim || 'pop'] || '';
A.soundName = k => NAME[k] || A.SFX_NAMES[k] || 'no sound';
const list = (l, k, talk) => {
  const v = +(l.sfxVol ?? 1), dur = l.end - l.start, put = (name, at, m = 1) => ({ name, at, vol: v * m * LEVEL[name] * (talk.some(([a, b]) => at < b && at + .3 > a) ? TALK : 1), of: l.id });
  if (k === 'keys') { const n = String(l.text || '').length, T = Math.min(dur, l.move === 'typing' ? Math.min(dur * .6, n * .05) : n * .045), c = Math.min(60, Math.max(1, Math.round(T / .09))); return Array.from({ length: c }, (_, i) => put('click', l.start + i * T / c, .55 + .3 * ((i * 7) % 5) / 4)); }
  if (k === 'words') { const c = Math.min(30, String(l.text || '').split(/\s+/).filter(Boolean).length, Math.ceil(dur / .18)); return Array.from({ length: c }, (_, i) => put('click', l.start + i * .18, .8)); }
  return [put(k, l.start + (k === 'boom' && l.move === 'slam' ? .12 : 0))];
};
let memo = null; const work = () => {
  if (memo) return memo; const out = [], quiet = new Set(), L = A.P.layers.filter(l => l.type === 'text' && l.sfx && l.sfx !== 'none' && !l.hide).sort((a, b) => a.start - b.start), talk = L.length && A.talkLine ? A.talkLine() : []; let last = -9;
  for (const l of L) {
    const auto = l.sfx === 'auto', k = auto ? A.autoSound(l) : l.sfx; if (!k || !NAME[k] && !A.SFX_NAMES[k]) continue;
    if (auto && (l.start - last < .7 || A.P.sfx.some(s => Math.abs(s.at - l.start) < .35))) { quiet.add(l.id); continue; }   // a row of texts must not rattle
    last = l.start; out.push(...list(l, k, talk));
  }
  return memo = { out, quiet };
};
A.on('change', () => memo = null); A.on('project', () => memo = null);
A.sfxFresh = () => { memo = null; };
A.textSounds = () => work().out; A.textQuiet = id => work().quiet.has(id);
/* every sound effect of the video: hers and the ones of the texts */
A.sfxAll = () => { const t = work().out; return t.length ? A.P.sfx.concat(t) : A.P.sfx; };
A.hearText = async l => { const k = l.sfx === 'auto' ? A.autoSound(l) : l.sfx; if (!k || k === 'none' || A.state.busy) return; await A.audio(); await A.makeSfx(48000); list(l, k, []).forEach(q => A.playSfx(q.name, q.vol, q.at - l.start)); };
A.textSfxOn = () => A.store.get('textSfx', true) !== false;
const c = A.$('txSfx'); c.checked = A.textSfxOn(); c.onchange = () => A.store.set('textSfx', c.checked);
})();
