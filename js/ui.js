/* Aya Auto Editor — UI wiring: settings, presets/templates, footage list, export, XML, keys,
   notes, Send to AI, style copier, standards & inspo, install as app. */
(() => {
const A = window.A, $ = A.$, esc = A.esc, store = A.store;
A.VERSION = '3.0.0';
A.CHANGES = [
  ['3.0.0', 'A new look, laid out like CapCut: everything you can add is on the left, the video is in the middle, and what you clicked is on the right. AI edit has My plan and a chat, so you can tell the AI editor what you want, see its changes, and undo them. While the AI is editing, your buttons rest so nothing gets lost. Wrap up remembers what you changed, so the next edit starts closer to your style. Carousel makes photo and text pages for TikTok, with designs like Scrapbook, Checklist, Day by time and Honest review. The timeline shows pictures and sound waves, things snap into place, and tracks can be hidden, locked or muted. Press + Video layer or + Audio layer to add an empty layer beside your video or your sound, then drag b-roll, a song or a voice onto it. Any sound can fade in and out, and you can unlink the sound of a clip to move it without the picture. New text comes with a sound that fits its movement and gets softer while you talk. Record a voice-over, use iPhone photos, and change the keyboard shortcuts in More.'],
  ['2.4.0', 'Projects (top left): every video you edit is listed there, so you can go back to it, or to an older version of it. Your edit saves by itself, even before you pick a folder, and comes back if the browser closes. Captions now follow your voice word by word, and no longer get stuck repeating one word. For an older video, press Redo captions. Every cut has its own speed, volume, crop and freeze: click a cut to find them. Sound: clean up background noise, and lower the music while someone is talking (click an empty spot on the timeline). 78 transitions: press the small + between two cuts on the timeline and pick one; the samples use your own video. Click a cut to zoom, move, turn or mirror the picture, or drag it right on the video. 88 color filters: + Filter colors one part of the video, and Color of the whole video colors all of it, with sliders to fine-tune and presets you can save. 108 effects: + Effect adds light leaks, glitch, VHS, sparkles, split screen and more as their own block on the timeline. Keyframes make a cut, text, sticker or photo move, and there are ready-made moves like Slow zoom in. Export in 4K or 60 fps (next to Safe zone). Playing no longer stops at every cut. New caption looks: pick the look, the font (42) and the movement (81) separately, for captions and for text, with ways to leave the screen too. + Sticker adds 86 moving stickers: arrows, speech bubbles, reactions, shopping, beauty, daily life and more. Change their color, size, angle and the words inside. Drag text, cards, stickers and pictures right on the video, and pull the round corner to resize. Drag a cut on the timeline to move it. Text, stickers and sounds now stay with their moment when you delete a cut or change the speed. Export is much faster, and the window no longer has to stay visible. A warning shows when your video is over the max length.'],
  ['2.3.1', 'Fixes: Copy style reads captions on dark videos correctly and handles screen recordings better. ✓ Check keeps your text inside the video when it fixes things. Premiere export opens 4K phone clips and small pictures at the right size and in the right place, and links mono voice recordings.'],
  ['2.3.0', 'Video, photo and audio layers: + Video / photo puts b-roll or a picture-in-picture over your video, + Audio adds music or sound on its own track. Copy style now copies the exact caption and hook look (color, outline or box, CAPS, size, position) and matches the colors. ✓ Check finds text under the TikTok buttons, too small or too quick to read, with one-click fixes. New animations (zoom out, blur in, word by word), slow push-in zoom, and Cover saves a cover image.'],
  ['2.2.0', 'Remove retakes: when you say a line again, only your last take stays (Auto edit → Remove retakes).'],
  ['2.1.0', 'Update files (.ayapack) from Jonathan: new templates, checklist and defaults in one click. Check for app update button.'],
  ['2.0.0', 'Project folders, layered timeline, notes + AI editor, text behind you, cards, sound effects, normalize loudness, safe zones for all platforms, install as app.']
];
$('ver').textContent = 'v' + A.VERSION;

/* ---------- toast + modal ---------- */
addEventListener('close', () => document.body.append($('toast')), true);   // a message shown in a window stays when that window closes
let tt; A.on('toast', m => { const t = $('toast'); (document.querySelector('dialog[open]') || document.body).append(t); t.textContent = m; t.style.display = 'block'; clearTimeout(tt); tt = setTimeout(() => t.style.display = 'none', 4200); });
A.modal = (html, own) => { $('modalCard').innerHTML = html; $('modal').classList.add('on'); if (own || html.includes('id="mdX"')) return; $('modalCard').innerHTML = html + '<div class="row2b"><button id="mClose" class="go">OK</button></div>'; $('modal').classList.add('on'); $('mClose').onclick = () => $('modal').classList.remove('on'); };
$('modal').addEventListener('click', e => { if (e.target.id === 'modal') $('modal').classList.remove('on'); });
const say = t => { $('msg').textContent = t; A.emit('say', t); };

/* ---------- tabs ---------- */
function tab(std) { document.body.classList.toggle('std', !!std); const car = A.P && A.P.kind === 'carousel'; $('vEdit').style.display = std || car ? 'none' : 'grid'; $('vCar').hidden = std || !car; $('vStd').style.display = std ? 'block' : 'none'; $('tabEdit').hidden = !std; ['bProjects', 'bFolder', 'bCheck', 'bWrap', 'bExpMenu'].forEach(i => $(i).style.display = std ? 'none' : ''); history.replaceState(null, '', std ? '#standards' : location.pathname + location.search); }
A.showStd = tab; $('tabEdit').onclick = () => tab(false); $('tabStd').onclick = () => tab(true); if (location.hash === '#standards') tab(true);

/* ---------- looks lists ---------- */
document.querySelectorAll('.stySel').forEach(s => { s.innerHTML = Object.entries(A.STY).map(([k, x]) => `<option value="${k}">${esc(x.n)}</option>`).join(''); });
$('s_platform').innerHTML = Object.entries(A.SAFE).map(([k, x]) => `<option value="${k}">${esc(x.n)}</option>`).join('');
$('sfxAdd').innerHTML = '<option value="">+ Sound effect</option>' + Object.entries(A.SFX_NAMES).map(([k, n]) => `<option value="${k}">${esc(n)}</option>`).join('');

/* ---------- settings <-> UI ---------- */
const sEls = [...document.querySelectorAll('[data-s]')];
A.syncSettingsUI = () => { const s = A.P.settings; sEls.forEach(el => { const v = s[el.dataset.s]; if (v === undefined) return; if (el.type === 'checkbox') el.checked = !!v; else el.value = v; }); drawCards(); drawSafe(); };
let sEditing = false;
sEls.forEach(el => {
  el.addEventListener('input', () => {
    const k = el.dataset.s; if (!sEditing) { A.snap('settings', true); sEditing = true; }
    let v = el.type === 'checkbox' ? el.checked : el.type === 'range' || el.type === 'number' ? +el.value : el.value;
    if (['speed', 'maxLen', 'capSize', 'capWords', 'gap', 'expFps'].includes(k)) v = +v;
    const an = k === 'speed' ? A.anchors() : null; A.P.settings[k] = v; if (an) A.follow(an);
    if (k === 'capWords') A.regroupCaptions();
    if (k === 'platform') drawSafe();
    if (k === 'capStyle' || k === 'brand') drawCards();
    if (['cut', 'sens', 'gap', 'zoom'].includes(k) && A.P.cuts.length) $('autoMsg').textContent = 'Press Make my edit again to apply the new cut settings (your manual changes will be redone; ⌘Z brings them back).';
    if (k === 'hookText' || k === 'hookStyle' || k === 'hookSec' || k === 'ctaText') syncRoleLayers(k);
    A.changed('settings');
  });
  el.addEventListener('change', () => { sEditing = false; });
});
/* hook/cta settings also update their text layers directly */
function syncRoleLayers(k) {
  const s = A.P.settings, hook = A.P.layers.find(l => l.role === 'hook'), cta = A.P.layers.find(l => l.role === 'cta');
  if (hook) { if (k === 'hookText') hook.text = s.hookText; if (k === 'hookStyle') hook.style = s.hookStyle; if (k === 'hookSec') hook.end = hook.start + (+s.hookSec || 3); }
  if (cta && k === 'ctaText') cta.text = s.ctaText;
}

/* ---------- presets / templates ---------- */
const BUILT = {
  'Talking / kwento': { hookSec: 3, hookStyle: 'box', cut: true, sens: 50, gap: .4, zoom: true, fit: 'fill', color: 'bright', speed: 1, maxLen: 60, capStyle: 'classic', capSize: 68, capWords: 5, autoSfx: true, music: .1 },
  'Product review': { hookSec: 3, hookStyle: 'color', cut: true, sens: 55, gap: .4, zoom: true, fit: 'fill', color: 'bright', speed: 1.1, maxLen: 60, capStyle: 'bold', capSize: 68, capWords: 5, ctaText: 'Check the yellow basket', autoSfx: true, music: .12 },
  'GRWM / vlog': { hookSec: 3, hookStyle: 'soft', cut: false, sens: 50, gap: .7, zoom: false, fit: 'blur', color: 'warm', speed: 1, maxLen: 90, capStyle: 'soft', capSize: 68, capWords: 8, autoSfx: false, music: .35 },
  'Fast & punchy': { hookSec: 2.5, hookStyle: 'yellow', cut: true, sens: 65, gap: .25, zoom: true, fit: 'fill', color: 'bright', speed: 1.2, maxLen: 30, capStyle: 'word', capSize: 80, capWords: 3, ctaText: 'Follow for more', autoSfx: true, music: .15 }
};
/* templates saved by v1 used slightly different names: convert */
const fromV1 = o => { const r = { ...o }; if ('cta' in r) { r.ctaText = r.cta; delete r.cta; } if ('musicVol' in r) { r.music = r.musicVol / 100; delete r.musicVol; } if ('voiceVol' in r) { r.voice = r.voiceVol / 100; delete r.voiceVol; } ['speed', 'maxLen', 'capSize', 'capWords', 'gap', 'expFps'].forEach(k => { if (k in r) r[k] = +r[k]; }); delete r.preset; return r; };
function presetList() { const mine = store.get('presets', {}); const sel = $('preset'), cur = sel.value; sel.innerHTML = Object.keys(mine).map(k => `<option value="m:${esc(k)}">★ ${esc(k)}</option>`).join('') + Object.keys(BUILT).map(k => `<option value="b:${esc(k)}">${esc(k)}</option>`).join(''); if (cur) sel.value = cur; }
A.applyPreset = o => { A.snap('preset', true); o = fromV1(o); const { music, voice, ...s } = o; const an = A.anchors(); Object.assign(A.P.settings, { capFont: '', capMove: '', capAccent: '', colorAmt: 1, colorAdj: {} }, JSON.parse(JSON.stringify(s))); A.follow(an); if (music != null) A.P.audio.music = music; if (voice != null) A.P.audio.voice = voice; A.setGains(); A.syncSettingsUI(); A.changed('preset'); };
$('preset').onchange = () => { const v = $('preset').value, n = v.slice(2), o = v[0] === 'm' ? store.get('presets', {})[n] : BUILT[n]; if (o) A.applyPreset(o); A.P.settings.preset = n; store.set('lastPreset', v); };
$('savePreset').onclick = () => { const name = 'Aya Standard'; const p = store.get('presets', {}); const { hookText, preset, ...rest } = A.P.settings; p[name] = { ...rest, music: A.P.audio.music, voice: A.P.audio.voice }; store.set('presets', p); presetList(); $('preset').value = 'm:' + name; store.set('lastPreset', 'm:' + name); A.emit('toast', 'Saved as your template "Aya Standard". New videos start with it.'); };

/* ---------- caption look cards ---------- */
function drawCards() {
  const cur = A.P.settings.capStyle; A.applyBrand();
  $('styGrid').innerHTML = Object.entries(A.STY).filter(([k]) => k === 'copied' ? !!A.P.settings.capCustom : k !== 'copiedHook').map(([k, x]) => `<button type="button" data-st="${k}" aria-pressed="${cur === k}"><canvas width="300" height="150"></canvas><span>${esc(x.n)}</span></button>`).join('');
  $('styGrid').querySelectorAll('button').forEach(b => { const g = b.querySelector('canvas').getContext('2d'), gr = g.createLinearGradient(0, 0, 300, 150); gr.addColorStop(0, '#5b6b7a'); gr.addColorStop(1, '#2b2f36'); g.fillStyle = gr; g.fillRect(0, 0, 300, 150); A.styled(g, 'this is your caption', 36, 150, 75, 270, b.dataset.st, { prog: .55, dur: 1 }); });
}
$('styGrid').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const el = $('s_capStyle'), sx = A.STY[b.dataset.st]; el.value = b.dataset.st; if (sx && sx.mode !== 'line') A.P.settings.capMove = ''; el.dispatchEvent(new Event('input')); el.dispatchEvent(new Event('change')); });

/* ---------- safe zones ---------- */
function drawSafe() { const z = (A.SAFE[A.P.settings.platform] || A.SAFE.tiktok).z, p = v => (v / 1920 * 100) + '%', q = v => (v / 1080 * 100) + '%'; $('safe').innerHTML = `<i style="left:0;right:0;top:0;height:${p(z[0])}"></i><i style="left:0;right:0;bottom:0;height:${p(z[2])}"></i><i style="right:0;top:${p(z[0])};bottom:${p(z[2])};width:${q(z[1])}"></i><i style="left:0;top:${p(z[0])};bottom:${p(z[2])};width:${q(z[3])}"></i>`; }
$('safeT').onchange = () => $('safe').classList.toggle('on', $('safeT').checked);
$('hear').onchange = () => A.setGains();

/* ---------- footage ---------- */
const shots = new Map();   // small picture of each photo or video on top
const card = (x, i) => `<li class="cd${x.miss ? ' miss' : ''}" data-id="${esc(x.id)}" data-kind="${x.kind}" title="${esc(x.name)}${x.title || ''}">${x.miss ? '<span class="im"></span>' : x.kind === 'image' ? `<img class="im" src="${x.url}" alt="" draggable="false">` : x.kind === 'audio' ? '<span class="im ic" style="display:grid">' + A.icon('audio', 30) + '</span>' : `<video class="im" src="${x.url}#t=0.5" muted playsinline preload="metadata"></video>`}<span class="q">${x.q}</span><button class="ad" data-a="add" aria-label="Put ${esc(x.name)} on the timeline" title="Put it on the timeline">+</button><span class="mo">${x.kind === 'clip' ? '<button data-a="up" aria-label="Move earlier">←</button><button data-a="dn" aria-label="Move later">→</button>' : ''}<button data-a="rm" aria-label="Remove ${esc(x.name)}">✕</button></span><div class="nm">${esc(x.name)}</div></li>`;
const urlOf = A.urlOf = p => { const f = A.xfiles[p]; if (!f) return ''; if (!shots.has(f)) shots.set(f, URL.createObjectURL(f)); return shots.get(f); };
let clipsH = '';
function renderClips() {
  const main = A.P.clips.map((c, i) => { const m = A.media[c.id] || {}; return { id: c.id, kind: 'clip', name: c.file, url: m.url, miss: !m.url, q: m.missing ? 'Missing' : !m.url ? '…' : (c.dur ? A.fmt(c.dur) : '…') + (m.analyzed ? '' : ' · reading'), title: c.gain && c.gain !== 1 ? ' · level ' + Math.round(20 * Math.log10(c.gain)) + 'dB' : '' }; });
  const ext = A.binFiles().map(p => { const f = A.xfiles[p], kind = f ? A.kindOf(f) : /\.(mp3|wav|m4a|aac|ogg|flac)$/i.test(p) ? 'audio' : 'image'; return { id: p, kind, name: p.split('/').pop(), url: urlOf(p), miss: !f, q: !f ? 'Missing' : kind === 'image' ? 'Photo' : kind === 'audio' ? 'Sound' : 'Video on top' }; });
  const h = [...main, ...ext].map(card).join(''); if (h !== clipsH || !$('clips').children.length) $('clips').innerHTML = clipsH = h;
  const miss = A.P.clips.filter(c => A.media[c.id]?.missing).length;
  $('footMsg').textContent = miss ? miss + ' clip(s) are missing from the folder. Put them back with the same name.' : A.P.clips.length ? A.P.cuts.length ? '' : 'Next: press + on a clip to edit it yourself, or open AI edit and press Make my edit.' : 'Tip: put all clips for one video in one folder, then use Open video folder (top).';
  updateButtons();
}
$('clips').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const id = b.closest('li').dataset.id, i = A.P.clips.findIndex(c => c.id === id);
  if (i < 0) { const f = A.xfiles[id]; if (b.dataset.a === 'add') { if (f) A.addFromBin(id); else A.emit('toast', 'This file is missing from the extras folder.'); } if (b.dataset.a === 'rm') A.removeExtra(id); return; }
  if (b.dataset.a === 'add') { A.addClipCut(id); return; }
  if (b.dataset.a === 'rm') { A.removeClip(id); A.emit('toast', 'Clip removed from this video. The file stays in your folder. ⌘Z brings it back.'); return; }
  const j = b.dataset.a === 'up' ? i - 1 : i + 1; if (j < 0 || j >= A.P.clips.length) return;
  A.snap('reorder', true); [A.P.clips[i], A.P.clips[j]] = [A.P.clips[j], A.P.clips[i]];
  // keep the timeline order in clip order
  const an = A.anchors();
  const order = new Map(A.P.clips.map((c, k) => [c.id, k])); A.P.cuts.sort((a, b) => order.get(a.clip) - order.get(b.clip) || a.in - b.in); A.follow(an);
  A.changed('reorder'); renderClips();
});
const addAndCopy = async files => { const vids = [...files].filter(A.isVideo); if (!vids.length) return; if (A.folder.real()) await A.folder.copyIntoFolder(vids); await A.addFiles(vids); if (!A.folder.real()) A.folder.copyIntoFolder(vids); $('autoMsg').textContent = 'Clips added. Press Make my edit.'; };
/* anything dropped or chosen: videos become clips, photos and sounds wait in the Media list */
A.importFiles = async files => { files = await A.heicFiles([...files]); const vids = files.filter(f => A.kindOf(f) === 'video'), ext = files.filter(f => ['image', 'audio'].includes(A.kindOf(f))), bad = files.length - vids.length - ext.length; if (vids.length) await addAndCopy(vids); for (const f of ext) await A.addToBin(f); if (ext.length) A.emit('toast', A.P.clips.length ? 'Added to Media. Press + or drag it to the timeline.' : 'Added to Media. Now import your main video clip.'); if (bad) A.emit('toast', bad + ' file(s) were skipped. Use videos, photos or sounds.'); renderClips(); };
$('drop').onclick = () => $('fileIn').click(); $('drop').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('fileIn').click(); } };
$('fileIn').onchange = e => { const f = [...e.target.files]; e.target.value = ''; A.importFiles(f); };
['dragenter', 'dragover'].forEach(t => window.addEventListener(t, e => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) { e.preventDefault(); $('drop').classList.add('over'); } }));
['dragleave', 'drop'].forEach(t => window.addEventListener(t, e => { $('drop').classList.remove('over'); }));
window.addEventListener('drop', async e => {
  if (!e.dataTransfer?.files?.length) return; e.preventDefault(); if (A.P.kind === 'carousel') return;
  const files = await A.heicFiles([...e.dataTransfer.files]), onTl = !!e.target.closest?.('#tl'), at = onTl ? A.tlTimeAt(e) : A.state.t, row = onTl ? A.dropRow(e, at) : {};
  const extras = files.filter(f => { const k = A.kindOf(f); return k === 'audio' || k === 'image' || (k === 'video' && onTl && A.P.clips.length); });
  if (!onTl) return A.importFiles(files);
  const clips = files.filter(f => !extras.includes(f));
  if (clips.length) await addAndCopy(clips);
  let t = at; for (const f of extras) { const k = A.kindOf(f), snd = k === 'audio' || (k === 'video' && row.as === 'audio'), it = await A.addMediaFile(f, t, snd ? 'audio' : '', f === extras[0] && snd === (row.as === 'audio') ? row.to : -1); if (it && !snd) t = it.end; }
});
const addExtras = async (files, kind) => { if (!A.P.clips.length) { A.emit('toast', 'Add your main clips first, then add layers on top.'); return; } files = await A.heicFiles(files); let t = A.state.t; for (const f of files) { const it = await A.addMediaFile(f, t); if (it && kind !== 'audio') t = it.end; } };
$('mediaIn').onchange = e => { const f = [...e.target.files]; e.target.value = ''; addExtras(f, 'media'); };
$('audioIn').onchange = e => { const f = [...e.target.files]; e.target.value = ''; addExtras(f, 'audio'); };
$('musicIn').onchange = async e => { const f = e.target.files[0]; if (!f) return; await A.folder.copyIntoFolder([f]); A.snap('music', true); A.setMusic(f); A.renderInspector(); e.target.value = ''; };
$('srtIn').onchange = async e => {
  const f = e.target.files[0]; if (!f) return; e.target.value = '';
  const ts = t => { const m = t.trim().match(/(\d+):(\d+):(\d+)[,.](\d+)/); return m ? (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]) + (+m[4]) / 1000 : 0; };
  const lines = (await f.text()).replace(/\r/g, '').split(/\n\s*\n/).map(b => { const L = b.trim().split('\n'), k = L.findIndex(l => l.includes('-->')); if (k < 0) return null; const [a, z] = L[k].split('-->'); return { a: ts(a), z: ts(z), t: L.slice(k + 1).join(' ').replace(/<[^>]+>/g, '').trim() }; }).filter(x => x && x.t);
  A.snap('srt', true); let off = 0; const out = [];
  A.P.clips.forEach(c => { lines.forEach(l => { if (l.a >= off && l.a < off + c.dur) out.push({ id: A.uid(), clip: c.id, a: l.a - off, z: Math.min(c.dur, l.z - off), t: l.t }); }); off += c.dur; });
  A.P.captions = out; A.P.settings.autoCap = true; A.syncSettingsUI(); A.changed('srt'); A.emit('toast', out.length + ' caption lines loaded from ' + f.name);
};

/* ---------- auto edit ---------- */
A.on('capprog', (p, m) => { $('capProg').style.width = (p * 100) + '%'; $('autoMsg').textContent = m; });
$('bRecap').onclick = async () => {
  if (A.capBusy || A.state.busy) return; const say = m => { $('autoMsg').textContent = $('capMsg').textContent = m; };
  if (!A.P.clips.some(c => A.media[c.id]?.pcm)) return say('Add a clip first.');
  $('bRecap').disabled = $('bAuto').disabled = true; $('bRecap').textContent = 'Writing captions…';
  try { if (await A.makeCaptions({ onMsg: say, force: true })) { A.emit('toast', 'New captions are ready. ⌘Z brings the old ones back.'); A.renderTimeline(); A.redraw(); } }
  finally { $('bRecap').disabled = $('bAuto').disabled = false; $('bRecap').textContent = 'Redo captions'; }
};
/* captions from before v2.4.0 where the engine got stuck on one word */
A.on('clips', () => { const c = A.P.clips.find(c => A.media[c.id]?.pcm && !A.media[c.id].told && A.stuck(c.raw)); if (!c || A.capBusy) return; A.media[c.id].told = 1; const m = 'Some captions in this video repeat the same word by mistake. Press Redo captions (Captions, then Words) to write them again.'; $('autoMsg').textContent = m; A.emit('toast', m); });
$('bAuto').onclick = async () => {
  if (!A.P.clips.length) { $('autoMsg').textContent = 'Add clips first.'; return; }
  if (!A.allReady()) { $('autoMsg').textContent = 'Still reading the clips… try again in a moment.'; return; }
  $('bAuto').disabled = true;
  try { await A.autoEdit({ onMsg: m => $('autoMsg').textContent = m }); $('capProg').style.width = '0'; if (!A.P.settings.autoCap) $('autoMsg').textContent = 'Done. Press Play to watch it.'; A.seek(0); A.setBase(); }
  finally { $('bAuto').disabled = false; }
};

/* ---------- transport + export ---------- */
function updateButtons() { const ok = A.P.cuts.length > 0 && !A.state.busy, car = A.P.kind === 'carousel'; $('bPlay').disabled = !A.P.cuts.length; $('bExport').disabled = !ok; $('bXml').disabled = !ok; $('bCheck').disabled = !ok && !car; $('bCover').disabled = !A.P.clips.length; $('bPlay').innerHTML = A.icon(A.state.busy ? 'pause' : 'play', 22); $('bPlay').setAttribute('aria-label', A.state.busy ? 'Pause' : 'Play'); }
A.on('busy', updateButtons);
A.togglePlay = () => { if (A.state.busy) { A.stop(); return; } let from = A.state.t; if (from >= A.total() - .05) from = 0; A.play({ from, onProg: p => $('prog').style.width = (p * 100) + '%' }).catch(e => A.emit('toast', e.message)).finally(() => { $('prog').style.width = '0'; }); };
$('bPlay').onclick = A.togglePlay;
const baseName = () => { const d = new Date(); return 'aya_' + d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '_' + ((A.P.settings.hookText || A.P.name || 'video').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'video'); };
$('bExport').onclick = async () => {
  if (A.P.settings.autoCap && A.P.clips.some(c => A.media[c.id]?.pcm && !A.P.captions.some(k => k.clip === c.id))) { say('Writing captions first…'); const ok = await A.makeCaptions({ onMsg: say }); if (!ok) return; }
  await A.loadFonts(); $('out').innerHTML = ''; say('Exporting…'); A.exporting = true;
  try {
    const r = await A.exportVideo({ onProg: p => { $('prog').style.width = (p * 100) + '%'; say(`Exporting… ${Math.round(p * 100)}%`); } }); $('prog').style.width = '0';
    if (!r) { say('Stopped.'); return; }
    const name = baseName() + '.' + r.ext, u = URL.createObjectURL(r.blob);
    let where = ''; if (A.folder.real()) { try { where = await A.folder.saveExport(name, r.blob); } catch (e) {} }
    $('out').innerHTML = `<video src="${u}" controls playsinline></video>${where ? `<p><b>Saved in your folder:</b> ${esc(where)}</p>` : ''}<a href="${u}" download="${esc(name)}">Download (${(r.blob.size / 1048576).toFixed(1)} MB)</a><p class="hint">${r.ext === 'mp4' ? `MP4, ${A.P.settings.expRes === '4k' ? '2160×3840 (4K)' : '1080×1920'}, ${A.P.settings.expFps} fps, ready to upload.` : 'This browser made a WebM file; for MP4 use Chrome on a Mac.'}</p>`;
    A.addLog('Exported ' + name); A.changed('export'); say('Done! Check it, then upload.');
  } catch (e) { say(e.message); } finally { A.exporting = false; }
};

/* ---------- XML + SRT for Premiere / DaVinci ---------- */
const xe = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
const srtTime = t => { const ms = Math.max(0, Math.round(t * 1000)), h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`; };
A.chans = {};   // file path -> number of audio channels (0 = no sound)
A.readChannels = async () => {
  const L = [...A.P.layers.filter(l => l.type === 'media' && l.kind !== 'image'), ...A.P.audios].map(i => [i.file, A.fileOf(i)]);
  if (A.P.audio.musicFile && A.music?.file) L.push([A.P.audio.musicFile, A.music.file]);
  for (const [p, f] of L) { if (!f || p in A.chans) continue; try { A.chans[p] = (await new OfflineAudioContext(1, 8000, 8000).decodeAudioData(await f.arrayBuffer())).numberOfChannels; } catch (e) { A.chans[p] = 0; } }
};
A.buildXml = name => {
  const FPS = 30, fr = t => Math.round(t * FPS), rate = `<rate><timebase>${FPS}</timebase><ntsc>FALSE</ntsc></rate>`, max = A.maxLen();
  let pos = 0, nA = 0; const segs = [];   // au = place on the sound track; 0 = no sound here (frozen, muted, or unlinked: that sound has its own track)
  for (const c of A.P.cuts) { if (pos >= fr(max)) break; const fz = +c.freeze > 0, len = Math.min(fz ? fr(c.freeze) : fr(c.out) - fr(c.in), fr(max) - pos), a = fz ? Math.max(0, Math.min(fr(c.in), fr(A.P.clips.find(q => q.id === c.clip)?.dur || 1e6) - len)) : fr(c.in); if (len < 2) continue; segs.push({ c, fz, au: fz || c.snd || +(c.vol ?? 1) === 0 ? 0 : ++nA, inF: a, outF: a + len, st: pos, en: pos + len }); pos += len; }
  // Premiere shows files at their own size: scale each one to the 1080x1920 frame (4K phone clips would look zoomed in 2x)
  const fitOf = (w, h) => { if (!w || !h) return 1; const a = 1080 / w, b = 1920 / h; return A.P.settings.fit === 'blur' && h / w <= 1.6 ? Math.min(a, b) : Math.max(a, b); };
  const motion = (k, pos) => (Math.abs(k - 1) < .004 && !pos) ? '' : `<filter><effect><name>Basic Motion</name><effectid>basic</effectid><effectcategory>motion</effectcategory><effecttype>motion</effecttype><mediatype>video</mediatype><parameter><parameterid>scale</parameterid><name>Scale</name><valuemin>0</valuemin><valuemax>1000</valuemax><value>${+(k * 100).toFixed(1)}</value></parameter>${pos ? `<parameter><parameterid>center</parameterid><name>Center</name><value><horiz>${pos[0].toFixed(5)}</horiz><vert>${pos[1].toFixed(5)}</vert></value></parameter>` : ''}</effect></filter>`;
  const seen = new Set(), clipOf = id => A.P.clips.find(c => c.id === id), idx = id => A.P.clips.findIndex(c => c.id === id) + 1;
  const fileEl = id => { const c = clipOf(id), fid = 'file-' + idx(id); if (seen.has(fid)) return `<file id="${fid}"/>`; seen.add(fid); return `<file id="${fid}"><name>${xe(c.file)}</name><pathurl>file://localhost/${xe(encodeURIComponent(c.file))}</pathurl>${rate}<duration>${fr(c.dur)}</duration><media><video><samplecharacteristics><width>${c.w}</width><height>${c.h}</height></samplecharacteristics></video><audio><samplecharacteristics><depth>16</depth><samplerate>48000</samplerate></samplecharacteristics><channelcount>${A.media[id]?.ch || 2}</channelcount></audio></media></file>`; };
  const link = (i, au) => !au ? '' : `<link><linkclipref>v-${i}</linkclipref><mediatype>video</mediatype><trackindex>1</trackindex><clipindex>${i}</clipindex></link><link><linkclipref>a-${i}</linkclipref><mediatype>audio</mediatype><trackindex>1</trackindex><clipindex>${au}</clipindex></link>`;
  const v = segs.map((g, i) => `<clipitem id="v-${i + 1}"><name>${xe(clipOf(g.c.clip).file)}</name><enabled>TRUE</enabled><duration>${fr(clipOf(g.c.clip).dur)}</duration>${rate}<start>${g.st}</start><end>${g.en}</end><in>${g.inF}</in><out>${g.outF}</out>${fileEl(g.c.clip)}${motion(fitOf(clipOf(g.c.clip).w, clipOf(g.c.clip).h) * (g.c.zoom ? 1.1 : 1) * (g.c.z || 1), g.c.x || g.c.y ? [(g.c.x || 0) * 1080 / (clipOf(g.c.clip).w || 1080), (g.c.y || 0) * 1920 / (clipOf(g.c.clip).h || 1920)] : null)}${link(i + 1, g.au)}</clipitem>`).join('');
  const a = segs.map((g, i) => !g.au ? '' : `<clipitem id="a-${i + 1}"><name>${xe(clipOf(g.c.clip).file)}</name><enabled>TRUE</enabled><duration>${fr(clipOf(g.c.clip).dur)}</duration>${rate}<start>${g.st}</start><end>${g.en}</end><in>${g.inF}</in><out>${g.outF}</out><file id="file-${idx(g.c.clip)}"/><sourcetrack><mediatype>audio</mediatype><trackindex>1</trackindex></sourcetrack>${link(i + 1, g.au)}</clipitem>`).join('');
  // Premiere refuses to link a file when the channel count is wrong (mono voice recordings)
  const chOf = p => A.chans[p] ?? 2;
  const mus = A.P.audio.musicFile && !A.row('music').mute ? `<track><clipitem id="m-1"><name>${xe(A.P.audio.musicFile)}</name><enabled>TRUE</enabled>${rate}<start>0</start><end>${pos}</end><in>0</in><out>${pos}</out><file id="file-music"><name>${xe(A.P.audio.musicFile)}</name><pathurl>file://localhost/${xe(encodeURIComponent(A.P.audio.musicFile))}</pathurl>${rate}<media><audio><channelcount>${chOf(A.P.audio.musicFile) || 2}</channelcount></audio></media></file><sourcetrack><mediatype>audio</mediatype><trackindex>1</trackindex></sourcetrack></clipitem></track>` : '';
  const pathUrl = p => 'file://localhost/' + String(p).split('/').map(encodeURIComponent).join('/'), fid = p => 'x-' + String(p).replace(/[^a-z0-9]/gi, '_'), seenX = new Set();
  const xFile = (p, kind, dur) => { if (seenX.has(p)) return `<file id="${xe(fid(p))}"/>`; seenX.add(p); const x = Object.values(A.xel).find(e => String(e.path).endsWith(p)) || {}; return `<file id="${xe(fid(p))}"><name>${xe(p.split('/').pop())}</name><pathurl>${xe(pathUrl(p))}</pathurl>${rate}<duration>${fr(x.dur || dur || 10)}</duration><media>${kind !== 'audio' ? `<video><samplecharacteristics><width>${x.w || 1080}</width><height>${x.h || 1920}</height></samplecharacteristics></video>` : ''}${kind !== 'image' && chOf(p) ? `<audio><channelcount>${chOf(p)}</channelcount></audio>` : ''}</media></file>`; };
  const mediaMotion = l => { const x = A.xel[l.id] || {}, w = x.w || 1080, h = x.h || 1920; if (l.full) return motion(Math.max(1080 / w, 1920 / h)); const k = (+l.scale || .6) * 1080 / w; return motion(k, [(l.x - .5) * 1080 / w, (l.y - .5) * 1920 / h]); };
  const ml = A.P.layers.filter(l => l.type === 'media' && !l.hide && l.start < max).sort((a, b) => a.start - b.start), vTracks = [];
  ml.forEach(l => { let tr = vTracks.find(T => T.end <= l.start); if (!tr) { tr = { end: 0, items: [] }; vTracks.push(tr); } tr.items.push(l); tr.end = l.end; });
  const vx = vTracks.map((T, ti) => `<track>${T.items.map((l, i) => { const st = fr(l.start), en = Math.min(fr(l.end), pos), inF = fr(l.in || 0); return `<clipitem id="mx-${ti}-${i}"><name>${xe(l.file.split('/').pop())}</name><enabled>TRUE</enabled>${rate}<start>${st}</start><end>${en}</end><in>${inF}</in><out>${inF + en - st}</out>${xFile(l.file, l.kind, l.end - l.start + (l.in || 0))}${mediaMotion(l)}</clipitem>`; }).join('')}</track>`).join('');
  const ax = A.P.audios.filter(a => !a.hide && a.start < max).map((a, i) => { const st = fr(a.start), en = Math.min(fr(a.end), pos), inF = fr(a.in || 0); return `<track><clipitem id="ax-${i}"><name>${xe(a.file.split('/').pop())}</name><enabled>TRUE</enabled>${rate}<start>${st}</start><end>${en}</end><in>${inF}</in><out>${inF + en - st}</out>${xFile(a.file, a.src ? 'video' : 'audio', a.src ? A.P.clips.find(c => c.id === a.src)?.dur : a.end - a.start + (a.in || 0))}<sourcetrack><mediatype>audio</mediatype><trackindex>1</trackindex></sourcetrack></clipitem></track>`; }).join('');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE xmeml>\n<xmeml version="4"><sequence id="seq-1"><name>${xe(name)}</name><duration>${pos}</duration>${rate}<media><video><format><samplecharacteristics>${rate}<width>1080</width><height>1920</height><pixelaspectratio>square</pixelaspectratio><anamorphic>FALSE</anamorphic><fielddominance>none</fielddominance></samplecharacteristics></format><track>${v}</track>${vx}</video><audio><numOutputChannels>2</numOutputChannels><format><samplecharacteristics><depth>16</depth><samplerate>48000</samplerate></samplecharacteristics></format><track>${a}</track>${mus}${ax}</audio></media></sequence></xmeml>`;
  const lines = [];
  segs.forEach(g => { const s0 = g.inF / 30, s1 = g.outF / 30, off = g.st / 30; A.P.captions.filter(k => k.clip === g.c.clip && k.t.trim()).forEach(k => { if (g.fz) { if (k.a <= g.c.in && k.z > g.c.in) lines.push({ a: off, z: g.en / 30, t: k.t.trim() }); return; } const x = Math.max(s0, k.a), y = Math.min(s1, k.z); if (y - x > .05) lines.push({ a: off + x - s0, z: off + y - s0, t: k.t.trim() }); }); });
  for (let i = lines.length - 1; i > 0; i--) { const p = lines[i - 1], q = lines[i]; if (p.t === q.t && q.a - p.z < .1) { p.z = q.z; lines.splice(i, 1); } }
  const srt = lines.map((l, i) => `${i + 1}\n${srtTime(l.a)} --> ${srtTime(l.z)}\n${l.t}\n`).join('\n');
  return { xml, srt, lines: lines.length, cuts: segs.length, total: pos / 30 };
};
$('bXml').onclick = async () => {
  $('xmlOut').textContent = 'Making the Premiere file…'; await A.readChannels();
  const base = baseName(), r = A.buildXml(base);
  const xb = new Blob([r.xml], { type: 'application/xml' }), sb = new Blob([r.srt], { type: 'text/plain' });
  let saved = ''; if (A.folder.real()) { try { await A.folder.writeFile(base + '.xml', xb); if (r.lines) await A.folder.writeFile(base + '.srt', sb); saved = 'Saved next to your clips: ' + base + '.xml' + (r.lines ? ' + .srt' : ''); } catch (e) {} }
  $('xmlOut').innerHTML = `<p>${saved ? esc(saved) + '<br>' : ''}<a href="${URL.createObjectURL(xb)}" download="${esc(base)}.xml">Download .xml</a>${r.lines ? ` · <a href="${URL.createObjectURL(sb)}" download="${esc(base)}.srt">Download captions .srt</a>` : ''}</p><p>${r.cuts} cuts, ${A.fmt(r.total)}, 1080×1920 at 30 fps. Import the .xml in Premiere (File → Import) or DaVinci (File → Import → Timeline). If Premiere says media is missing, click Locate and pick the file in this video folder; it finds the rest by itself. Text layers, transitions, keyframes, speed, volume, color, filters and effects stay in Aya Editor.${A.P.cuts.some(c => +c.freeze > 0) ? ' <b>A frozen picture plays as normal video there</b>, with the same length and no sound: use Frame Hold in Premiere or Freeze Frame in DaVinci.' : ''}</p>`;
};

/* ---------- timeline toolbar + keys ---------- */
$('bUndo').onclick = A.undo; $('bRedo').onclick = A.redo;
$('bSplit').onclick = () => A.splitAt(A.state.t); $('bDel').onclick = A.deleteSel;
$('bAddText').onclick = () => A.addText(); $('bAddCard').onclick = A.addCard;
$('sfxAdd').onchange = e => { if (e.target.value) A.addSfx(e.target.value); e.target.value = ''; };
/* ---------- notes ---------- */
const voiceOn = v => { $('bVoice').classList.toggle('rec', v); };
function openNote() { if (A.state.busy) A.stop(); $('noteAt').textContent = A.fmtT(A.state.t); $('noteIn').value = ''; $('noteBox').classList.add('on'); setTimeout(() => $('noteIn').focus(), 20); }
$('noteIn').addEventListener('keydown', e => { if (e.key === 'Enter') { const v = $('noteIn').value.trim(); $('noteBox').classList.remove('on'); if (v) A.addNote(v); } else if (e.key === 'Escape') $('noteBox').classList.remove('on'); });
$('bNote').onclick = openNote;
let recOn = false;
async function startVoice() { if (recOn) return; if (A.state.busy) A.stop(); try { await A.voiceStart(); recOn = true; voiceOn(true); A.emit('toast', '● Recording your note… Click the microphone again when you are done.'); } catch (e) { A.emit('toast', 'Microphone not allowed. Allow it in Chrome, or type your note.'); } }
async function stopVoice() { if (!recOn) return; recOn = false; voiceOn(false); A.emit('toast', 'Writing your note…'); const at = A.state.t; try { const text = await A.voiceStop(); if (text) { A.seek(at); A.addNote(text); } else A.emit('toast', 'Didn\'t catch that. Try again.'); } catch (e) { A.emit('toast', 'Voice note failed: ' + e.message); } }
$('bVoice').onclick = () => recOn ? stopVoice() : startVoice(); Object.assign(A, { openNote, startVoice, stopVoice });
A.on('claude', () => { A.renderNotes(); const q = A.P.notes.filter(n => n.status === 'question'); if (q.length) A.emit('toast', 'Claude has ' + q.length + ' question(s) in your notes.'); });

/* ---------- folder ---------- */
$('bFolder').onclick = async () => { try { await A.folder.pick(); } catch (e) { if (e.name !== 'AbortError') A.emit('toast', e.message); } };
A.on('project', () => { if (!document.body.classList.contains('std')) tab(false); A.syncSettingsUI(); renderClips(); A.sels = []; A.renderTimeline(); A.renderInspector(); A.seek(0); });

/* ---------- re-render on any change ---------- */
let raf = 0;
A.on('change', what => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { A.renderTimeline(); if (!document.activeElement || !$('insp').contains(document.activeElement)) A.renderInspector(); else A.renderNotes(); updateButtons(); A.redraw(); if (what === 'undo' || what === 'redo' || what === 'lock') { A.syncSettingsUI(); } renderClips.t = clearTimeout(renderClips.t) || setTimeout(renderClips, what === 'undo' || what === 'redo' ? 0 : 250); }); });
A.on('clips', () => { renderClips(); A.redraw(); });
A.on('history', () => { $('bUndo').disabled = !A.canUndo(); $('bRedo').disabled = !A.canRedo(); });

/* ---------- inspo style copier ---------- */
const nearest = (v, opts) => opts.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a);
let tessW = null;
async function ocrWorker() { if (tessW) return tessW; if (!window.Tesseract) return null; const base = new URL('lib/tess/', location.href).href; tessW = await Tesseract.createWorker(['eng', 'tgl'], 1, { workerPath: base + 'worker.min.js', corePath: base, langPath: base + 'lang', workerBlobURL: false }).catch(() => null); return tessW; }
const cdist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), lumOf = c => .299 * c[0] + .587 * c[1] + .114 * c[2];
const hex = c => '#' + c.map(x => Math.round(A.clamp(x, 0, 255)).toString(16).padStart(2, '0')).join('');
/* look of one line of on-screen text: fill, outline, box, highlight, weight, case, height */
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];
const satOf = c => { const mx = Math.max(...c), mn = Math.min(...c); return mx ? (mx - mn) / mx : 0; };
function measureText(cx, b, FW, FH, text) {
  const bx0 = Math.max(0, b.x0), by0 = Math.max(0, b.y0), bx1 = Math.min(FW, b.x1), by1 = Math.min(FH, b.y1), bw = bx1 - bx0, bh = by1 - by0;
  if (bh < 6 || bw < 10) return null;
  const pad = Math.max(3, Math.round(bh * .45)), X0 = Math.max(0, bx0 - pad), Y0 = Math.max(0, by0 - pad), X1 = Math.min(FW, bx1 + pad), Y1 = Math.min(FH, by1 + pad), ew = X1 - X0, eh = Y1 - Y0;
  const e = cx.getImageData(X0, Y0, ew, eh).data, ring = [];
  for (let y = 0; y < eh; y++) for (let x = 0; x < ew; x++) { const gx = x + X0, gy = y + Y0; if (gx >= bx0 && gx < bx1 && gy >= by0 && gy < by1) continue; const i = (y * ew + x) * 4; ring.push([e[i], e[i + 1], e[i + 2]]); }
  const d = cx.getImageData(bx0, by0, bw, bh).data, inner = []; for (let i = 0; i < d.length; i += 4) inner.push([d[i], d[i + 1], d[i + 2]]);
  const med = arr => [0, 1, 2].map(k => { const v = arr.map(p => p[k]).sort((x, y) => x - y); return v[v.length >> 1]; });
  const rm = ring.length ? med(ring) : med(inner);
  // a box = a flat patch right around the text that is different from what's further out
  const ringAt = (p0, p1) => { const o = []; for (let y = 0; y < eh; y++) for (let x = 0; x < ew; x++) { const gx = x + X0, gy = y + Y0, dx = Math.max(bx0 - gx, gx - bx1 + 1, 0), dy = Math.max(by0 - gy, gy - by1 + 1, 0), dd = Math.max(dx, dy); if (dd > p0 && dd <= p1) { const i = (y * ew + x) * 4; o.push([e[i], e[i + 1], e[i + 2]]); } } return o; };
  const nr = ringAt(0, Math.max(2, Math.round(bh * .12))), fr = ringAt(Math.round(pad * .75), pad), nm = nr.length ? med(nr) : rm, fm = fr.length ? med(fr) : rm;
  const dev = (a, m) => a.reduce((s, p) => s + cdist(p, m), 0) / Math.max(1, a.length), nd = dev(nr, nm), fd = dev(fr, fm);
  const nearIn = inner.filter(p => cdist(p, nm) < 45).length / inner.length;
  const box = nr.length > 20 && nd < 24 && nearIn > .3 && (cdist(nm, fm) > 45 || fd > nd * 2 + 12 || (nd < 12 && fd < 12 && lumOf(nm) > 75)) ? nm : null;   // plain dark background with no visible edge is not a box
  let C = [[...rm], inner.reduce((a, p) => lumOf(p) > lumOf(a) ? p : a, inner[0]).slice(), inner.reduce((a, p) => lumOf(p) < lumOf(a) ? p : a, inner[0]).slice()], lab = new Uint8Array(inner.length);
  for (let it = 0; it < 8; it++) { const S = C.map(() => [0, 0, 0, 0]); inner.forEach((p, i) => { let bi = 0, bd = 1e9; C.forEach((c, k) => { const dd = cdist(p, c); if (dd < bd) { bd = dd; bi = k; } }); lab[i] = bi; S[bi][0] += p[0]; S[bi][1] += p[1]; S[bi][2] += p[2]; S[bi][3]++; }); C = C.map((c, k) => S[k][3] ? [S[k][0] / S[k][3], S[k][1] / S[k][3], S[k][2] / S[k][3]] : c); }
  const cnt = [0, 1, 2].map(k => lab.reduce((s, x) => s + (x === k), 0));
  let bgK = 0, bd = 1e9; C.forEach((c, k) => { const dd = cdist(c, box || rm); if (dd < bd) { bd = dd; bgK = k; } });
  let txt = [0, 1, 2].filter(k => k !== bgK && cnt[k] > inner.length * .03).sort((x, y) => cnt[y] - cnt[x]);
  if (!txt.length) return null;
  // the text color is the bright or colorful group (an outline is the dark one)
  if (txt.length > 1 && !box && lumOf(C[txt[0]]) < 70 && lumOf(C[txt[1]]) > 110) txt = [txt[1], txt[0]];
  // small text on a busy background: a clean white group beats a skin- or cloth-colored one
  if (!box && txt.length > 1 && lumOf(C[txt[0]]) < 185) { const w = txt.find(k => lumOf(C[k]) > 195 && satOf(C[k]) < .2 && cnt[k] > inner.length * .08); if (w !== undefined && w !== txt[0]) txt = [w, ...txt.filter(k => k !== w)]; }
  const fill = C[txt[0]];
  let stroke = null, sw = 0, hi = null;
  if (!box && lumOf(fill) > 100) {
    const isF = new Uint8Array(inner.length); inner.forEach((p, i) => { if (cdist(p, fill) < 75) isF[i] = 1; });
    const adjAt = (x, y, r) => DIRS.some(([dx, dy]) => { const xx = x + dx * r, yy = y + dy * r; return xx >= 0 && xx < bw && yy >= 0 && yy < bh && isF[yy * bw + xx]; });
    const scan = r => { let near = 0, dark = 0, acc = [0, 0, 0]; for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { const i = y * bw + x; if (isF[i] || !adjAt(x, y, r)) continue; near++; const p = inner[i]; if (lumOf(p) < 75) { dark++; acc[0] += p[0]; acc[1] += p[1]; acc[2] += p[2]; } } return { near, ratio: near ? dark / near : 0, col: dark ? acc.map(v => v / dark) : null }; };
    const r1 = scan(Math.max(1, Math.round(bh * .05)));
    if (r1.near > 20 && r1.ratio > .55) {
      stroke = r1.col; const far = scan(Math.max(4, Math.round(bh * .4))).ratio;
      if (far > .8) sw = .18;   // dark background: can't see how thick, use a normal outline
      else { let t = 1; for (const k of [.08, .11, .15, .2]) { const r = Math.max(2, Math.round(bh * k)); if (scan(r).ratio > .5) t = r; else break; } sw = A.clamp(2 * t / (bh / .74), .08, .26); }
    }
  }
  if (!stroke && txt.length > 1) { const o = C[txt[1]]; if (cdist(o, fill) > 120 && cnt[txt[1]] > inner.length * .12 && (satOf(o) > .35 || satOf(fill) > .35) && lumOf(o) > 90) hi = o; }
  const letters = (text || '').replace(/[^A-Za-zÑñ]/g, ''), up = letters.length > 3 && letters.replace(/[^A-ZÑ]/g, '').length / letters.length > .7;
  const dens = txt.reduce((s, k) => s + cnt[k], 0) / inner.length;
  // real letter height from the text-colored pixels (OCR boxes can be loose)
  let r0 = -1, r1h = -1; for (let y = 0; y < bh; y++) { let c = 0; for (let x = 0; x < bw; x++) if (cdist(inner[y * bw + x], fill) < 75) c++; if (c > Math.max(2, bw * .01)) { if (r0 < 0) r0 = y; r1h = y; } }
  const th = r0 >= 0 ? Math.min(bh, r1h - r0 + 1) : bh;
  return { fill, stroke, sw, box, hi, up, heavy: dens > .36, h: th / FH * 1920 };
}
/* keep the look that repeats across frames (real captions), drop one-off text (usernames, signs, UI) */
function bestGroup(M, minFrames) {
  const q = c => c ? c.map(x => Math.round(x / 48)).join('.') : '-';
  // most of the line must be real words; hair, clothes and patterns read as scraps like "B a yf"
  const wordy = t => { const all = t.replace(/\s/g, '').length, w = (t.match(/[A-Za-zÑñ'’]{3,}/g) || []).join('').length; return all > 0 && w / all >= .55; };
  const ok = M.filter(m => m.conf >= 55 && wordy(m.text) && !/tiktok|capcut|@|\.com|\badd 1st\b|reposted|see translation/i.test(m.text) && m.text.replace(/[^A-Za-zÑñ]/g, '').length >= 3);
  const G = {}; ok.forEach(m => { const k = Math.round(m.y / .06) + '|' + q(m.fill) ; (G[k] = G[k] || []).push(m); });
  const score = g => new Set(g.map(m => m.t)).size * 10 + g.length;
  const best = Object.values(G).sort((a, b) => score(b) - score(a))[0];
  return best && new Set(best.map(m => m.t)).size >= minFrames ? best : [];
}
function mergeLook(M, avgW) {
  if (!M.length) return null;
  const mid = a => { const v = [...a].sort((x, y) => x - y); return v[v.length >> 1]; }, vote = a => { const c = {}; a.forEach(x => c[x] = (c[x] || 0) + 1); return Object.keys(c).sort((x, y) => c[y] - c[x])[0]; };
  const q = c => c ? hex(c.map(x => Math.round(x / 24) * 24)) : 'none';
  const has = k => M.filter(m => m[k]).length > M.length / 2;
  const pick = k => { const ok = M.filter(m => m[k]); if (!ok.length) return null; const top = vote(ok.map(m => q(m[k]))); const g = ok.filter(m => q(m[k]) === top); return hex([0, 1, 2].map(i => mid(g.map(m => m[k][i])))); };
  const box = has('box') ? pick('box') : null, stroke = !box && has('stroke') ? pick('stroke') : null, hi = M.filter(m => m.hi).length >= Math.max(1, M.length / 3) ? pick('hi') : null;
  // white text caught while fading in looks gray: gray captions are almost always white
  const whiten = c => { if (!c) return c; const v = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); return lumOf(v) > 150 && satOf(v) < .12 ? '#ffffff' : c; };
  const fill = whiten(pick('fill')) || '#ffffff', up = has('up'), heavy = has('heavy'), y = mid(M.map(m => m.y));
  const size = A.clamp(Math.round(mid(M.map(m => m.h)) / (up ? .74 : .92)), 40, 150);
  const mode = avgW && avgW <= 1.3 ? 'word' : hi ? 'highlight' : 'line';
  const look = { f: (heavy ? '900 {s}px "AE Mont"' : '800 {s}px "AE TikTok"'), fill, stroke, sw: stroke ? +mid(M.filter(m => m.stroke).map(m => m.sw)).toFixed(2) : 0, box, hi, mode, up, shadow: !box && !stroke };
  const nm = c => { const [r, g, b] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), l = .299 * r + .587 * g + .114 * b, mx = Math.max(r, g, b), mn = Math.min(r, g, b); if (mx - mn < 40) return l > 200 ? 'white' : l < 60 ? 'black' : 'gray'; return r > 180 && g > 150 && b < 110 ? 'yellow' : g > r && g > b ? 'green' : b > r && b > g ? 'blue' : r > g * 1.6 && b > g ? 'pink' : r > g ? (g > 100 ? 'orange' : 'red') : 'colored'; };
  const say = `${nm(fill)} ${up ? 'CAPS' : 'text'}${box ? ' on a ' + nm(box) + ' box' : stroke ? ' with ' + nm(stroke) + ' outline' : ' with shadow'}${hi ? ', ' + nm(hi) + ' highlight word' : ''}, ${heavy ? 'heavy' : 'bold'} font, size ${size}`;
  return { look, size, y: +A.clamp(y, .08, .9).toFixed(3), say };
}
A.copyStyle = async (file, label, onP = () => {}) => {
  const url = URL.createObjectURL(file), v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.src = url; $('hidden').appendChild(v);
  try {
    await A.once(v, 'loadedmetadata'); if (!isFinite(v.duration)) { v.currentTime = 1e9; await A.once(v, 'seeked'); } const dur = v.duration; if (!(dur > 0 && isFinite(dur))) throw new Error('no video');
    // a phone screen recording is taller than 9:16: the video is the top part, with TikTok's own text and buttons over it
    const recd = v.videoHeight / v.videoWidth > 1.95, VH = recd ? .906 : 1;
    const N = Math.min(360, Math.max(40, Math.round(dur * 5))), st = dur / N, sc = document.createElement('canvas'); sc.width = 36; sc.height = 64; const sx = sc.getContext('2d', { willReadFrequently: true });
    let prev = null, diffs = [], R = 0, G = 0, B = 0, Sat = 0, Lu = 0, Lu2 = 0, k = 0;
    for (let i = 0; i < N; i++) { v.currentTime = Math.min(dur - .05, i * st + st / 2); await A.once(v, 'seeked'); sx.drawImage(v, 0, 0, v.videoWidth, v.videoHeight * VH, 0, 0, 36, 64); const d = sx.getImageData(0, 0, 36, 64).data, g = new Float32Array(d.length / 4); for (let j = 0, q = 0; j < d.length; j += 4, q++) { const r = d[j], gg = d[j + 1], b = d[j + 2]; g[q] = .299 * r + .587 * gg + .114 * b; R += r; G += gg; B += b; const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b); Sat += mx ? (mx - mn) / mx : 0; Lu += g[q]; Lu2 += g[q] * g[q]; k++; } if (prev) { let s = 0; for (let q = 0; q < g.length; q++) s += Math.abs(g[q] - prev[q]); diffs.push(s / g.length); } prev = g; onP(i / N * .55); }
    const sd = [...diffs].sort((a, b) => a - b), med = sd[Math.floor(sd.length / 2)] || 0, thr = Math.max(14, med * 3); let cuts = 0, last = -9;
    diffs.forEach((x, i) => { const t = (i + 1) * st; if (x > thr && x >= (diffs[i - 1] || 0) && x >= (diffs[i + 1] || 0) && t - last > .3) { cuts++; last = t; } });
    const shot = dur / (cuts + 1); R /= k; B /= k; Sat /= k; Lu /= k; const Con = Math.sqrt(Math.max(1, Lu2 / k - Lu * Lu));
    let music = false, startsTalking = null;
    try { const ab = await new OfflineAudioContext(1, 16000, 16000).decodeAudioData(await file.arrayBuffer()); const a = ab.getChannelData(0), win = 320, db = []; for (let i = 0; i + win <= a.length; i += win) { let s = 0; for (let j = i; j < i + win; j++) s += a[j] * a[j]; db.push(10 * Math.log10(s / win + 1e-10)); } const so = [...db].sort((x, y) => x - y), q = p => so[Math.floor(p * (so.length - 1))]; music = q(.1) > -38; const th = q(.1) + (q(.9) - q(.1)) * .5, f = db.findIndex(x => x > th); startsTalking = f < 0 ? null : f * .02; } catch (e) {}
    onP(.6);
    let hook = '', capM = [], hookM = [], capFrame = null; const frames = {};
    const ow = await ocrWorker();
    const fc = document.createElement('canvas'); fc.width = 720; fc.height = Math.round(v.videoHeight * 720 / v.videoWidth); const fx = fc.getContext('2d', { willReadFrequently: true });
    const PADO = 48, oc = document.createElement('canvas'); oc.width = fc.width + PADO * 2; oc.height = fc.height + PADO * 2; { const g = oc.getContext('2d'); g.fillStyle = '#808080'; g.fillRect(0, 0, oc.width, oc.height); }
    if (ow) {
      const times = [.5, 1.3, 2.4].filter(t => t < dur).concat([.3, .42, .55, .68, .8, .92].map(f => f * dur));
      for (let i = 0; i < times.length; i++) {
        v.currentTime = times[i]; await A.once(v, 'seeked'); fx.drawImage(v, 0, 0, fc.width, fc.height);
        const isHook = i < 3 && times[i] < 3, getLines = d => (d.blocks || []).flatMap(b => (b.paragraphs || []).flatMap(p => p.lines || [])).filter(l => l.confidence > 55 && /[a-z]{2,}/i.test(l.text));
        // OCR misses text that touches the frame edge, so read a padded copy and shift the boxes back
        oc.getContext('2d').drawImage(fc, PADO, PADO);
        const { data } = await ow.recognize(oc, {}, { blocks: true }).catch(() => ({ data: {} }));
        const lines = getLines(data).map(l => ({ ...l, bbox: { x0: l.bbox.x0 - PADO, x1: l.bbox.x1 - PADO, y0: l.bbox.y0 - PADO, y1: l.bbox.y1 - PADO } })).filter(l => l.bbox.y1 > 0 && l.bbox.y0 < fc.height);
        lines.forEach(l => {
          const yc = (l.bbox.y0 + l.bbox.y1) / 2 / fc.height, m = measureText(fx, l.bbox, fc.width, fc.height, l.text);
          const clean = l.text.trim().split(/\s+/).filter(w => /^[A-Za-zÑñ'’-]{2,}[?!.,]?$|^\d+$/.test(w)).join(' ');
          if (!m || m.h > 280) return; m.y = yc; m.t = times[i]; m.text = l.text.trim(); m.conf = l.confidence;
          if (recd) { if (yc < .13 || yc > .765 || (l.bbox.x0 + l.bbox.x1) / 2 > fc.width * .84) return; m.y = yc / VH; m.h /= VH; }
          if (isHook && yc < .45) { m.clean = clean; hookM.push(m); }
          else if (yc >= .4 && yc < .9) { m.clean = clean; capM.push(m); }
        });
        frames[times[i]] = fc.toDataURL('image/jpeg', .7); onP(.6 + .4 * (i + 1) / times.length);
      }
    }
    if (!capFrame) { v.currentTime = dur * .5; await A.once(v, 'seeked'); fx.drawImage(v, 0, 0, fc.width, fc.height); capFrame = fc.toDataURL('image/jpeg', .7); }
    const set = { maxLen: [15, 30, 60, 90, 180].find(x => x >= dur - 1) || 9999 };
    if (shot < 1.6) Object.assign(set, { cut: true, gap: .25, zoom: true, speed: 1.1, sens: 60 }); else if (shot < 3.5) Object.assign(set, { cut: true, gap: .4, zoom: true, speed: 1, sens: 50 }); else Object.assign(set, { cut: true, gap: .7, zoom: false, speed: 1 });
    set.color = 'match'; set.colorAmt = 1; set.colorAdj = {}; set.grade = { lum: Lu, con: Con, sat: Sat, warm: R - B };
    set.music = music ? .28 : .1; set.autoCap = capM.length > 0 || A.P.settings.autoCap;
    const capG = bestGroup(capM, 2), hookG = bestGroup(hookM, 1), perT = {}; capG.forEach(m => perT[m.t] = (perT[m.t] || 0) + (m.clean ? m.clean.split(' ').length : 0));
    const wl = Object.values(perT).filter(Boolean), avgW = wl.length ? wl.reduce((a, b) => a + b, 0) / wl.length : 0;
    if (capG.length) capFrame = frames[capG[0].t];
    const cap = mergeLook(capG, avgW), hk = mergeLook(hookG, 4);
    hook = hookG.length ? hookG.sort((a, b) => b.conf - a.conf)[0].clean || '' : ''; if (hook.split(' ').filter(w => w.replace(/[^A-Za-zÑñ]/g, '').length >= 3).length < 2) hook = '';   // misread scraps are not a hook
    if (cap) { set.capCustom = cap.look; set.capStyle = 'copied'; set.capFont = set.capMove = set.capAccent = ''; set.capSize = cap.size; set.capY = cap.y; set.capWords = avgW <= 1.3 ? 1 : avgW <= 2.4 ? 2 : avgW <= 3.8 ? 3 : avgW <= 6.5 ? 5 : 8; }
    if (hk) { set.hookCustom = hk.look; set.hookStyle = 'copiedHook'; set.hookSize = hk.size; set.hookY = hk.y; set.hookSec = 3; }
    const name = 'Copied: ' + (label ? label + ' · ' : '') + file.name.replace(/\.[^.]+$/, '').slice(0, 22);
    const p = store.get('presets', {}); p[name] = set; store.set('presets', p); presetList();
    const notes = [`${A.fmt(dur)} long → max length ${set.maxLen === 9999 ? 'no limit' : set.maxLen + 's'}`, `${cuts} cuts, about ${shot.toFixed(1)}s per shot → ${shot < 1.6 ? 'fast jumpy cuts + zoom + 1.1x' : shot < 3.5 ? 'normal cuts + zoom' : 'relaxed cuts, no zoom'}`, cap ? `Captions: ${cap.say}, ${set.capWords === 1 ? 'one word at a time' : set.capWords + ' words at a time'}, ${Math.round(cap.y * 100)}% down the screen` : 'No captions spotted', hk ? `Hook text: ${hk.say}, ${Math.round(hk.y * 100)}% down${hook ? ` (theirs said "${hook.slice(0, 60)}")` : ''}` : 'No hook text spotted at the start', `Color: matched to theirs (${Lu > 140 ? 'bright' : Lu < 95 ? 'dark/moody' : 'medium'}, ${R - B > 10 ? 'warm' : R - B < -6 ? 'cool' : 'neutral'}, ${Sat > .38 ? 'colorful' : Sat < .22 ? 'muted' : 'normal'} colors)${music ? ' · music under the voice' : ''}`];
    if (recd) notes.unshift('This looks like a screen recording, so the TikTok buttons can confuse the copy. For a closer match, use Share → Save video in TikTok and copy that file.');
    return { name, set, notes, hook, capFrame, short: notes.slice(recd ? 2 : 1, recd ? 4 : 3).join('; ') };
  } finally { v.remove(); URL.revokeObjectURL(url); }
};
/* side by side: their frame and yours with the copied look */
function compareHtml(r) {
  try {
    const c = document.createElement('canvas'); c.width = A.W; c.height = A.H; const g = c.getContext('2d');
    const info = A.cutAt(A.state.t), c0 = A.P.clips[0], el0 = c0 && A.media[c0.id]?.el;
    A.compose(g, A.state.t, info || (el0 ? { cut: { clip: c0.id, in: 0, out: c0.dur }, src: el0.currentTime } : null), { noSeg: true });
    const s = A.P.settings;
    if (s.capCustom && !A.P.captions.length) A.styled(g, 'this is how your captions will look', +s.capSize, A.W / 2 - 30, (+s.capY || .615) * A.H, 820, 'copied', { prog: .5, dur: 1 });
    if (s.hookCustom) A.styled(g, s.hookText || 'Your hook here', +s.hookSize || 84, A.W / 2, (+s.hookY || .22) * A.H, 860, 'copiedHook');
    const t = document.createElement('canvas'); t.width = 270; t.height = 480; t.getContext('2d').drawImage(c, 0, 0, 270, 480);
    return `<div class="cmp"><figure><img src="${r.capFrame}" alt="Their video"><figcaption>Theirs</figcaption></figure><figure><img src="${t.toDataURL('image/jpeg', .75)}" alt="Your video with the copied look"><figcaption>Yours</figcaption></figure></div>`;
  } catch (e) { return ''; }
}
document.querySelector('.copyIn').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  $('copyBar').hidden = false; $('copyOut').textContent = 'Studying ' + f.name + '… (about a minute)';
  const r = await A.copyStyle(f, '', x => $('copyProg').style.width = (x * 100) + '%').catch(err => ({ err }));
  $('copyBar').hidden = true; $('copyProg').style.width = '0';
  if (r.err) { $('copyOut').textContent = 'Could not read that video. Try an MP4 file.'; return; }
  $('preset').value = 'm:' + r.name; $('preset').onchange();
  $('copyOut').innerHTML = '<b>Copied into template "' + esc(r.name) + '":</b><ul>' + r.notes.map(n => '<li>' + esc(n) + '</li>').join('') + '</ul>' + compareHtml(r) + 'Write your own hook. Theirs is only a guide. Press <b>Make my edit</b> to use it.';
  inspo.unshift({ l: '(file) ' + f.name, n: r.short, g: 'Other', p: r.name }); drawInspo();
};

/* ---------- standards & inspo ---------- */
const DEF_CHK = ['Hook in the first 3 seconds (says right away why to keep watching)', '9:16 vertical, 1080×1920', 'No text covered by app buttons (turn on Safe zone)', 'Captions or on-screen text (many people watch on mute)', 'No long pauses or dead parts', 'Clear audio, not drowned out by music', 'Question or call-to-action at the end or in the caption', 'Paid partnership toggle + #ad if sponsored'];
let chk = store.get('chk', null) || DEF_CHK.map(t => ({ t, d: false }));
function drawChk() { $('chkList').innerHTML = chk.map((c, i) => `<li><input type="checkbox" data-i="${i}" ${c.d ? 'checked' : ''} aria-label="Done"><span>${esc(c.t)}</span><button class="x" data-x="${i}" aria-label="Remove">✕</button></li>`).join(''); store.set('chk', chk); }
$('chkList').addEventListener('click', e => { const t = e.target; if (t.dataset.x !== undefined) { chk.splice(+t.dataset.x, 1); drawChk(); } else if (t.type === 'checkbox') { chk[+t.dataset.i].d = t.checked; store.set('chk', chk); } });
$('chkAdd').onclick = () => { const v = $('chkNew').value.trim(); if (!v) return; chk.push({ t: v, d: false }); $('chkNew').value = ''; drawChk(); };
$('chkNew').onkeydown = e => { if (e.key === 'Enter') $('chkAdd').click(); };
$('chkReset').onclick = () => { chk.forEach(c => c.d = false); drawChk(); };
let inspo = store.get('inspo', []);
function drawInspo() { $('inList').innerHTML = inspo.length ? inspo.map((x, i) => `<li><div>${/^https:\/\//.test(x.l) ? `<a href="${esc(x.l)}" target="_blank" rel="noopener">${esc(x.l.replace(/^https?:\/\/(www\.)?/, '').slice(0, 48))}</a>` : esc(x.l)}<span class="tag">${esc(x.g)}</span>${x.p ? `<span class="tag">template: ${esc(x.p)}</span>` : ''}<div>${esc(x.n)}</div></div><button class="x" data-x="${i}" aria-label="Remove">✕</button></li>`).join('') : '<li><span class="hint">No inspo yet. Add your first reference.</span></li>'; store.set('inspo', inspo); }
$('inList').addEventListener('click', e => { const x = e.target.dataset.x; if (x !== undefined) { inspo.splice(+x, 1); drawInspo(); } });
$('inFile').onchange = () => { const f = $('inFile').files[0]; $('inFileName').textContent = f ? 'Will copy the style of: ' + f.name : ''; };
$('inAdd').onclick = async () => { const l = $('inLink').value.trim(), f = $('inFile').files[0]; let n = $('inNote').value.trim(); if (!l && !n && !f) return; let preset = ''; if (f) { $('inAdd').disabled = true; $('inFileName').textContent = 'Studying the video… about a minute.'; const r = await A.copyStyle(f, $('inTag').value).catch(() => null); $('inAdd').disabled = false; if (r) { preset = r.name; n = (n ? n + ' · ' : '') + r.short; $('inFileName').textContent = 'Done. Template "' + r.name + '" is ready in Edit.'; } else $('inFileName').textContent = 'Could not read that video. Try an MP4 file.'; } inspo.unshift({ l: l || '(no link)', n, g: $('inTag').value, p: preset }); $('inLink').value = $('inNote').value = ''; $('inFile').value = ''; drawInspo(); };
$('bkCopy').onclick = async () => { const t = JSON.stringify({ presets: store.get('presets', {}), looks: store.get('looks', []), learn: store.get('learn', []), keys: store.get('keys', {}), chk, inspo }); $('bkText').value = t; try { await navigator.clipboard.writeText(t); $('bkMsg').textContent = 'Copied. Paste it into your notes or send it to yourself.'; } catch (e) { $('bkText').select(); $('bkMsg').textContent = 'Copy the text in the box.'; } };
$('bkLoad').onclick = () => { try { const o = JSON.parse($('bkText').value); if (o.presets) store.set('presets', o.presets); if (Array.isArray(o.looks)) store.set('looks', o.looks); if (Array.isArray(o.learn)) store.set('learn', o.learn); if (o.keys && typeof o.keys === 'object') { store.set('keys', o.keys); A.emit('keys'); } if (o.chk) chk = o.chk; if (o.inspo) inspo = o.inspo; drawChk(); drawInspo(); presetList(); $('bkMsg').textContent = 'Backup loaded.'; } catch (e) { $('bkMsg').textContent = 'That backup text isn\'t valid.'; } };

/* ---------- updates: app version + update files (.ayapack) ---------- */
$('appVer').textContent = A.VERSION;
$('newsList').innerHTML = A.CHANGES.map(([v, t]) => `<li><b>${esc(v)}</b> — ${esc(t)}</li>`).join('');
const seen = store.get('seenVersion', null);
if (seen && seen !== A.VERSION) setTimeout(() => A.modal(`<h2>Aya Editor updated to ${esc(A.VERSION)}</h2><p>${esc((A.CHANGES.find(c => c[0] === A.VERSION) || ['', 'Small fixes.'])[1])}</p>`), 800);
store.set('seenVersion', A.VERSION);
function drawPacks() { const P = store.get('packs', []); $('packList').innerHTML = P.length ? P.map(p => `<li><span class="tag">${esc(p.version)}</span><span>${esc(p.name)} · ${esc(new Date(p.loaded).toLocaleDateString())}</span><span></span></li>`).join('') : ''; }
drawPacks();
A.applyPack = pk => {
  if (!pk || pk.type !== 'aya-pack') throw new Error('This is not an Aya Editor update file.');
  if (pk.minApp && pk.minApp.localeCompare(A.VERSION, undefined, { numeric: true }) > 0) throw new Error('This update needs app version ' + pk.minApp + ' or newer. Press Check for app update first.');
  const done = [];
  if (pk.templates && typeof pk.templates === 'object') { const p = store.get('presets', {}); for (const [k, v] of Object.entries(pk.templates)) if (v && typeof v === 'object') p[String(k).slice(0, 60)] = v; store.set('presets', p); presetList(); done.push(Object.keys(pk.templates).length + ' template(s)'); }
  if (pk.defaultTemplate) { store.set('lastPreset', 'm:' + pk.defaultTemplate); done.push('default template: ' + pk.defaultTemplate); }
  if (Array.isArray(pk.checklist)) { if (pk.replaceChecklist) chk = pk.checklist.map(t => ({ t: String(t), d: false })); else pk.checklist.forEach(t => { if (!chk.some(c => c.t === t)) chk.push({ t: String(t), d: false }); }); drawChk(); done.push('checklist'); }
  if (Array.isArray(pk.inspo)) { pk.inspo.forEach(x => { if (x && !inspo.some(y => y.l === x.l && y.n === x.n)) inspo.push({ l: String(x.l || '(no link)'), n: String(x.n || ''), g: String(x.g || 'Other'), p: String(x.p || '') }); }); drawInspo(); done.push('inspo'); }
  if (pk.defaults && typeof pk.defaults === 'object') { const d = { ...store.get('defaults', {}), ...pk.defaults }; store.set('defaults', d); Object.assign(A.DEFAULTS, d); done.push('default settings'); }
  const P = store.get('packs', []).filter(x => x.name !== pk.name); P.unshift({ name: pk.name || 'Update', version: pk.version || '', loaded: Date.now() }); store.set('packs', P.slice(0, 20)); drawPacks();
  return done;
};
$('packIn').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { const pk = JSON.parse(await f.text()), done = A.applyPack(pk); $('updMsg').textContent = 'Loaded: ' + done.join(', ') + '.'; A.modal(`<h2>${esc(pk.name || 'Update')} loaded ✓</h2>${pk.message ? `<p>${esc(pk.message)}</p>` : ''}<p class="hint">Added: ${esc(done.join(', '))}.</p>`); }
  catch (err) { $('updMsg').textContent = err.message; }
};
$('bCheckUpd').onclick = async () => {
  $('updMsg').textContent = 'Checking…';
  try { const r = await navigator.serviceWorker?.getRegistration(); if (r) await r.update(); const res = await fetch('version.json?ts=' + Date.now(), { cache: 'no-store' }); const v = (await res.json()).version;
    if (v && v !== A.VERSION) { $('updMsg').textContent = 'New version ' + v + ' found. Restarting…'; setTimeout(() => location.reload(), 800); } else $('updMsg').textContent = 'You have the latest version (' + A.VERSION + ').'; }
  catch (err) { $('updMsg').textContent = 'Could not check (offline?). It will update next time it is online.'; }
};
/* saved defaults from update files apply to new projects */
Object.assign(A.DEFAULTS, store.get('defaults', {}));

/* ---------- install as app ---------- */
let deferred = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; $('bInstall').hidden = false; });
$('bInstall').onclick = async () => { if (!deferred) return; deferred.prompt(); await deferred.userChoice; deferred = null; $('bInstall').hidden = true; };
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

/* ---------- boot ---------- */
(async () => {
  presetList();
  const last = store.get('lastPreset', 'b:Talking / kwento'), opts = [...$('preset').options].map(o => o.value);
  $('preset').value = opts.includes(last) ? last : opts[0];
  A.on('fresh', usePreset); usePreset();
  function usePreset() { const v = $('preset').value, o = v[0] === 'm' ? store.get('presets', {})[v.slice(2)] : BUILT[v.slice(2)]; if (o) { Object.assign(A.P.settings, (({ music, voice, ...s }) => s)(fromV1(o))); if (o.music != null) A.P.audio.music = o.music; } }
  A.syncSettingsUI(); drawChk(); drawInspo(); renderClips(); A.renderTimeline(); A.renderInspector(); A.redraw();
  if (document.fonts) Promise.all(['800 40px "AE TikTok"', '900 40px "AE Mont"', '800 40px "AE Poppins"', '800 40px "AE Nunito"', 'italic 700 40px "AE Playfair"'].map(f => document.fonts.load(f))).then(() => { drawCards(); A.redraw(); }).catch(() => {});
  A.loadFonts().then(() => { drawCards(); A.redraw(); });
  const lite = await A.detectPower(); if (lite) $('autoMsg').textContent += ' This laptop is on the lighter side, so preview runs a little lighter; exports are full quality.';
  if (!A.folder.supported) A.emit('toast', 'Open this in Chrome on a laptop to save projects to a folder.');
})();
})();

/* ---------- Check my edit: Art Director + Motion Artist standards, with one-click fixes ---------- */
(() => {
const A = window.A, $ = A.$, esc = A.esc, W = A.W, H = A.H;
const mc = document.createElement('canvas'); mc.width = W; mc.height = H; const mg = mc.getContext('2d');
/* where a text/card layer sits on screen (px) */
const rectOf = l => {
  if (l.type === 'card') { const s = l.size || 60, h = s * 1.3 + (l.sub ? s * .95 : 0) + 64; return { x0: l.x * W - 420, x1: l.x * W + 420, y0: l.y * H - h / 2, y1: l.y * H + h / 2 }; }
  mg.clearRect(0, 0, W, H); const r = A.styled(mg, l.text || ' ', l.size || 80, l.x * W, l.y * H, 860, l.style || 'box', { font: l.font }) || { w: 0, h: 0 };
  return { x0: l.x * W - r.w / 2 - 8, x1: l.x * W + r.w / 2 + 8, y0: l.y * H - r.h / 2, y1: l.y * H + r.h / 2 };
};
const capRect = () => { const s = A.P.settings, sz = +s.capSize || 68, h = sz * 1.2 * 2; return { x0: 100, x1: W - 160, y0: (+s.capY || .615) * H - h / 2, y1: (+s.capY || .615) * H + h / 2 }; };
const hit = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
const name = l => '"' + String(l.type === 'card' ? l.title : l.type === 'sticker' ? A.STICKERS[l.sticker]?.n || 'Sticker' : l.type === 'filter' ? 'Color filter' : l.type === 'effect' ? A.EFFECTS[l.fx]?.n || 'Effect' : l.text || '').slice(0, 28) + '"';
A.checkEdit = () => {
  const s = A.P.settings, z = (A.SAFE[s.platform] || A.SAFE.tiktok).z, safe = { x0: z[3], x1: W - z[1], y0: z[0], y1: H - z[2] }, out = [];
  const tot = A.total(), txt = A.P.layers.filter(l => l.type !== 'media' && l.type !== 'sticker' && !A.isFx(l) && l.start < tot);
  txt.forEach(l => {
    const r = rectOf(l), len = Math.min(l.end, tot) - l.start, chars = String(l.type === 'card' ? (l.title || '') + (l.sub || '') : l.text || '').length;
    if (r.y0 < safe.y0 || r.y1 > safe.y1 || r.x0 < safe.x0 - 20 || r.x1 > safe.x1 + 20) out.push({ who: 'Art Director', msg: `${name(l)} goes under the ${A.SAFE[s.platform]?.n || 'TikTok'} buttons or edge.`, fix: () => { const r = rectOf(l), h = (r.y1 - r.y0) / H, w = (r.x1 - r.x0) / W; l.y = A.clamp(l.y, safe.y0 / H + h / 2, safe.y1 / H - h / 2); l.x = A.clamp(l.x, safe.x0 / W + w / 2, safe.x1 / W - w / 2); } });
    if (l.type === 'text' && (l.size || 80) < 48) out.push({ who: 'Art Director', msg: `${name(l)} is too small to read on a phone (${l.size}px, use 48+).`, fix: () => l.size = 56 });
    const need = Math.max(l.role === 'hook' ? 1.5 : .5, chars / 17);
    if (len < need - .05) out.push({ who: 'Motion Artist', msg: `${name(l)} is on screen ${len.toFixed(1)}s; it needs about ${need.toFixed(1)}s to read.`, fix: () => { l.end = +(l.start + need).toFixed(2); if (l.end > tot) { l.end = +tot.toFixed(2); l.start = +Math.max(0, tot - need).toFixed(2); } } });
    if (s.autoCap !== false && A.P.captions.length && hit(r, capRect())) out.push({ who: 'Art Director', msg: `${name(l)} sits on top of the captions.`, fix: () => { const h = (r.y1 - r.y0) / H, c = capRect(); l.y = A.clamp(c.y0 / H - h / 2 - .02, safe.y0 / H + h / 2, 1); } });
  });
  for (let i = 0; i < txt.length; i++) for (let j = i + 1; j < txt.length; j++) { const a = txt[i], b = txt[j]; if (a.start < b.end && b.start < a.end && hit(rectOf(a), rectOf(b))) out.push({ who: 'Art Director', msg: `${name(a)} and ${name(b)} cover each other.`, fix: () => {
    const n = Math.max(b.role === 'hook' ? 1.5 : .8, String(b.type === 'card' ? (b.title || '') + (b.sub || '') : b.text || '').length / 17);
    if (a.end + n <= tot) { b.start = Math.max(b.start, a.end); b.end = +Math.min(tot, Math.max(b.end, b.start + n)).toFixed(2); return; }
    // no time left after the first one: put them one above the other instead
    const ra = rectOf(a), rb = rectOf(b), h = rb.y1 - rb.y0, up = ra.y0 - h - 24, down = ra.y1 + 24, c = capRect(), free = y => y >= safe.y0 && y + h <= safe.y1 && !(s.autoCap !== false && A.P.captions.length && y < c.y1 && c.y0 < y + h);
    const y = free(up) ? up : free(down) ? down : null; if (y !== null) b.y = +((y + h / 2) / H).toFixed(4); else { b.end = +tot.toFixed(2); b.start = +Math.max(0, tot - n).toFixed(2); a.end = Math.max(a.start + .5, Math.min(a.end, b.start)); }
  } }); }
  A.P.layers.filter(l => l.type !== 'media' && tot > 0 && l.start >= tot).forEach(l => out.push({ who: 'Motion Artist', msg: `${name(l)} starts after the video ends, so nobody will see it.`, fix: () => { const n = Math.min(tot, Math.max(1.5, l.end - l.start)); l.end = +tot.toFixed(2); l.start = +(tot - n).toFixed(2); } }));
  if (A.hiddenTail() > .05) out.push({ who: 'Motion Artist', msg: `Your video is longer than Max length, so the last ${A.fmtT(A.hiddenTail())} will not be exported.`, fix: () => { const need = tot + A.hiddenTail(); s.maxLen = [60, 90, 180, 9999].find(v => v >= need); } });
  const starts = txt.map(l => l.start).sort((x, y) => x - y); for (let i = 1; i < starts.length; i++) if (Math.abs(starts[i] - starts[i - 1]) < .03) { out.push({ who: 'Motion Artist', msg: 'Two graphics pop in at the exact same moment. A small delay reads better.', fix: () => { const same = txt.filter(l => Math.abs(l.start - starts[i]) < .03); same.forEach((l, k) => { l.start += k * .15; }); } }); break; }
  if (s.autoCap !== false && A.P.captions.length) { const c = capRect(); if (c.y1 > safe.y1 || c.y0 < safe.y0) out.push({ who: 'Art Director', msg: 'Captions are too low; the TikTok caption and buttons cover them.', fix: () => s.capY = +((safe.y1 - (c.y1 - c.y0) / 2 - 10) / H).toFixed(3) }); if ((+s.capSize || 68) < 48) out.push({ who: 'Art Director', msg: 'Captions are too small to read on a phone.', fix: () => s.capSize = 58 }); }
  if (!txt.some(l => l.start < .6) && !(s.hookText || '').trim()) out.push({ who: 'Art Director', msg: 'No hook text in the first second. Most people decide in the first 3 seconds.', fix: null });
  if (A.P.audio.musicFile && +A.P.audio.music > .4) out.push({ who: 'Motion Artist', msg: 'Music is loud. Keep it under the voice (around 10–25%).', fix: () => A.P.audio.music = .2 });
  if (A.P.sfx.length > tot / 2) out.push({ who: 'Motion Artist', msg: `${A.P.sfx.length} sound effects in ${Math.round(tot)}s is a lot. Keep them for reveals and punchlines.`, fix: null });
  return out;
};
let last = [];
A.showCheck = () => {
  last = A.checkEdit(); const insp = $('insp');
  insp.innerHTML = `<h3>Check my edit</h3>${last.length ? `<p class="hint">${last.length} thing${last.length > 1 ? 's' : ''} to look at. ⌘Z undoes a fix.</p><ul class="chkList">${last.map((x, i) => `<li><b>${esc(x.who)}:</b> ${esc(x.msg)} ${x.fix ? `<button data-fix="${i}">Fix</button>` : ''}</li>`).join('')}</ul>${last.some(x => x.fix) ? '<button data-fix="all" class="go wide">Fix all</button>' : ''}` : '<p>✅ All good: text inside the safe zone, big enough, on screen long enough, nothing covering the captions.</p>'}`;
};
$('insp').addEventListener('click', e => {
  const f = e.target.dataset.fix; if (f === undefined) return; A.snap('fix', true);
  if (f === 'all') { for (let k = 0; k < 8; k++) { const L = A.checkEdit().filter(x => x.fix); if (!L.length) break; L.forEach(x => x.fix()); } } else last[+f] && last[+f].fix && last[+f].fix();
  A.changed('fix'); A.syncSettingsUI(); A.setGains && A.setGains(); A.renderTimeline(); A.redraw(); setTimeout(A.showCheck, 60);
});
$('bCheck').onclick = () => { A.sels = []; A.renderTimeline(); A.showCheck(); };

/* ---------- Save cover: this frame as a TikTok cover PNG (no captions) ---------- */
$('bCover').onclick = async () => {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), t = A.state.t;
  const info = A.cutAt(t), c0 = A.P.clips[0], el0 = c0 && A.media[c0.id]?.el;
  A.compose(g, t, info || (el0 ? { cut: { clip: c0.id, in: 0, out: c0.dur }, src: el0.currentTime } : null), { noCaps: true });
  const s = A.P.settings; if (!A.visibleLayers(t).some(l => l.type === 'text' || l.type === 'card') && (s.hookText || '').trim()) A.styled(g, s.hookText.trim(), Math.max(96, +s.hookSize || 84), W / 2, H * .42, 900, s.hookStyle || 'box');
  const blob = await new Promise(r => c.toBlob(r, 'image/png')), nm = 'cover_' + A.fmt(t).replace(':', 'm') + 's.png';
  if (A.folder.real()) { const p = await A.folder.saveExport(nm, blob); A.emit('toast', 'Cover saved: ' + p + ' (use it when you upload, if the app lets you pick a cover image)'); }
  else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nm; a.click(); }
};
})();
