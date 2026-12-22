/* Aya Auto Editor — UI wiring: settings, presets/templates, footage list, export, XML, keys,
   notes, Send to AI, style copier, standards & inspo, install as app. */
(() => {
const A = window.A, $ = A.$, esc = A.esc, store = A.store;
A.VERSION = '2.2.0';
A.CHANGES = [
  ['2.2.0', 'Remove retakes: when you say a line again, only your last take stays (Auto edit → Remove retakes).'],
  ['2.1.0', 'Update files (.ayapack) from Jonathan: new templates, checklist and defaults in one click. Check for app update button.'],
  ['2.0.0', 'Project folders, layered timeline, notes + AI editor, text behind you, cards, sound effects, normalize loudness, safe zones for all platforms, install as app.']
];
$('ver').textContent = 'v' + A.VERSION;

/* ---------- toast + modal ---------- */
let tt; A.on('toast', m => { const t = $('toast'); t.textContent = m; t.style.display = 'block'; clearTimeout(tt); tt = setTimeout(() => t.style.display = 'none', 4200); });
A.modal = html => { $('modalCard').innerHTML = html + '<div class="row2b"><button id="mClose" class="go">OK</button></div>'; $('modal').classList.add('on'); $('mClose').onclick = () => $('modal').classList.remove('on'); };
$('modal').addEventListener('click', e => { if (e.target.id === 'modal') $('modal').classList.remove('on'); });
const say = t => { $('msg').textContent = t; };

/* ---------- tabs ---------- */
function tab(std) { $('vEdit').style.display = std ? 'none' : 'grid'; $('vStd').style.display = std ? 'block' : 'none'; $('tabEdit').setAttribute('aria-pressed', !std); $('tabStd').setAttribute('aria-pressed', std); history.replaceState(null, '', std ? '#standards' : location.pathname + location.search); }
$('tabEdit').onclick = () => tab(false); $('tabStd').onclick = () => tab(true); if (location.hash === '#standards') tab(true);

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
    if (['speed', 'maxLen', 'capSize', 'capWords', 'gap'].includes(k)) v = +v;
    A.P.settings[k] = v;
    if (k === 'capWords') A.regroupCaptions();
    if (k === 'platform') drawSafe();
    if (k === 'capStyle') drawCards();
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
const fromV1 = o => { const r = { ...o }; if ('cta' in r) { r.ctaText = r.cta; delete r.cta; } if ('musicVol' in r) { r.music = r.musicVol / 100; delete r.musicVol; } if ('voiceVol' in r) { r.voice = r.voiceVol / 100; delete r.voiceVol; } ['speed', 'maxLen', 'capSize', 'capWords', 'gap'].forEach(k => { if (k in r) r[k] = +r[k]; }); delete r.preset; return r; };
function presetList() { const mine = store.get('presets', {}); const sel = $('preset'), cur = sel.value; sel.innerHTML = Object.keys(mine).map(k => `<option value="m:${esc(k)}">★ ${esc(k)}</option>`).join('') + Object.keys(BUILT).map(k => `<option value="b:${esc(k)}">${esc(k)}</option>`).join(''); if (cur) sel.value = cur; }
A.applyPreset = o => { A.snap('preset', true); o = fromV1(o); const { music, voice, ...s } = o; Object.assign(A.P.settings, s); if (music != null) A.P.audio.music = music; if (voice != null) A.P.audio.voice = voice; A.setGains(); A.syncSettingsUI(); A.changed('preset'); };
$('preset').onchange = () => { const v = $('preset').value, n = v.slice(2), o = v[0] === 'm' ? store.get('presets', {})[n] : BUILT[n]; if (o) A.applyPreset(o); A.P.settings.preset = n; store.set('lastPreset', v); };
$('savePreset').onclick = () => { const name = 'Aya Standard'; const p = store.get('presets', {}); const { hookText, preset, ...rest } = A.P.settings; p[name] = { ...rest, music: A.P.audio.music, voice: A.P.audio.voice }; store.set('presets', p); presetList(); $('preset').value = 'm:' + name; store.set('lastPreset', 'm:' + name); A.emit('toast', 'Saved as your template "Aya Standard". New videos start with it.'); };

/* ---------- caption look cards ---------- */
function drawCards() {
  const cur = A.P.settings.capStyle; A.applyBrand();
  $('styGrid').innerHTML = Object.entries(A.STY).map(([k, x]) => `<button type="button" data-st="${k}" aria-pressed="${cur === k}"><canvas width="300" height="150"></canvas><span>${esc(x.n)}</span></button>`).join('');
  $('styGrid').querySelectorAll('button').forEach(b => { const g = b.querySelector('canvas').getContext('2d'), gr = g.createLinearGradient(0, 0, 300, 150); gr.addColorStop(0, '#5b6b7a'); gr.addColorStop(1, '#2b2f36'); g.fillStyle = gr; g.fillRect(0, 0, 300, 150); A.styled(g, 'this is your caption', 36, 150, 75, 270, b.dataset.st, { prog: .55, dur: 1 }); });
}
$('styGrid').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const el = $('s_capStyle'); el.value = b.dataset.st; el.dispatchEvent(new Event('input')); el.dispatchEvent(new Event('change')); });

/* ---------- safe zones ---------- */
function drawSafe() { const z = (A.SAFE[A.P.settings.platform] || A.SAFE.tiktok).z, p = v => (v / 1920 * 100) + '%', q = v => (v / 1080 * 100) + '%'; $('safe').innerHTML = `<i style="left:0;right:0;top:0;height:${p(z[0])}"></i><i style="left:0;right:0;bottom:0;height:${p(z[2])}"></i><i style="right:0;top:${p(z[0])};bottom:${p(z[2])};width:${q(z[1])}"></i><i style="left:0;top:${p(z[0])};bottom:${p(z[2])};width:${q(z[3])}"></i>`; }
$('safeT').onchange = () => $('safe').classList.toggle('on', $('safeT').checked);
$('hear').onchange = () => A.setGains();

/* ---------- footage ---------- */
function renderClips() {
  $('clips').innerHTML = A.P.clips.map((c, i) => { const m = A.media[c.id] || {}; return `<li data-id="${c.id}">${m.url ? `<video src="${m.url}#t=0.5" muted playsinline preload="metadata"></video>` : '<span class="tag">missing</span>'}<div><div class="nm">${i + 1}. ${esc(c.file)}</div><div class="hint">${c.dur ? A.fmt(c.dur) : '…'}${c.gain && c.gain !== 1 ? ' · level ' + Math.round(20 * Math.log10(c.gain)) + 'dB' : ''}${m.missing ? ' · not found in folder' : m.analyzed ? '' : ' · reading…'}</div></div><div><button data-a="up" aria-label="Move up">↑</button><button data-a="dn" aria-label="Move down">↓</button><button data-a="rm" aria-label="Remove">✕</button></div></li>`; }).join('');
  const miss = A.P.clips.filter(c => A.media[c.id]?.missing).length;
  $('footMsg').textContent = miss ? miss + ' clip(s) are missing from the folder. Put them back with the same name.' : A.P.clips.length ? '' : 'Tip: put all clips for one video in one folder, then use Open video folder (top).';
  updateButtons();
}
$('clips').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const id = b.closest('li').dataset.id, i = A.P.clips.findIndex(c => c.id === id);
  if (b.dataset.a === 'rm') { if (confirmRemove()) A.removeClip(id); return; }
  const j = b.dataset.a === 'up' ? i - 1 : i + 1; if (j < 0 || j >= A.P.clips.length) return;
  A.snap('reorder', true); [A.P.clips[i], A.P.clips[j]] = [A.P.clips[j], A.P.clips[i]];
  // keep the timeline order in clip order
  const order = new Map(A.P.clips.map((c, k) => [c.id, k])); A.P.cuts.sort((a, b) => order.get(a.clip) - order.get(b.clip) || a.in - b.in);
  A.changed('reorder'); renderClips();
});
const confirmRemove = () => true;
const addAndCopy = async files => { const vids = [...files].filter(A.isVideo); if (!vids.length) return; if (A.folder.dir) await A.folder.copyIntoFolder(vids); await A.addFiles(vids); $('autoMsg').textContent = 'Clips added. Press Make my edit.'; };
$('drop').onclick = () => $('fileIn').click(); $('drop').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('fileIn').click(); } };
$('fileIn').onchange = e => { addAndCopy(e.target.files); e.target.value = ''; };
['dragenter', 'dragover'].forEach(t => window.addEventListener(t, e => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) { e.preventDefault(); $('drop').classList.add('over'); } }));
['dragleave', 'drop'].forEach(t => window.addEventListener(t, e => { $('drop').classList.remove('over'); }));
window.addEventListener('drop', e => { if (!e.dataTransfer?.files?.length) return; e.preventDefault(); addAndCopy(e.dataTransfer.files); });
$('musicIn').onchange = async e => { const f = e.target.files[0]; if (!f) return; if (A.folder.dir) await A.folder.copyIntoFolder([f]); A.snap('music', true); A.setMusic(f); A.renderInspector(); e.target.value = ''; };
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
$('bAuto').onclick = async () => {
  if (!A.P.clips.length) { $('autoMsg').textContent = 'Add clips first.'; return; }
  if (!A.allReady()) { $('autoMsg').textContent = 'Still reading the clips… try again in a moment.'; return; }
  $('bAuto').disabled = true;
  try { await A.autoEdit({ onMsg: m => $('autoMsg').textContent = m }); $('capProg').style.width = '0'; if (!A.P.settings.autoCap) $('autoMsg').textContent = 'Done. Press Play to watch it.'; A.seek(0); }
  finally { $('bAuto').disabled = false; }
};

/* ---------- transport + export ---------- */
function updateButtons() { const ok = A.P.cuts.length > 0 && !A.state.busy; $('bPlay').disabled = !A.P.cuts.length; $('bExport').disabled = !ok; $('bXml').disabled = !ok; $('bPlay').textContent = A.state.busy ? '⏸ Pause' : '▶ Play'; }
A.on('busy', updateButtons);
A.togglePlay = () => { if (A.state.busy) { A.stop(); return; } let from = A.state.t; if (from >= A.total() - .05) from = 0; A.play({ from, onProg: p => $('prog').style.width = (p * 100) + '%' }).catch(e => say(e.message)).finally(() => { $('prog').style.width = '0'; }); };
$('bPlay').onclick = A.togglePlay;
const baseName = () => { const d = new Date(); return 'aya_' + d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '_' + ((A.P.settings.hookText || A.P.name || 'video').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'video'); };
$('bExport').onclick = async () => {
  if (A.P.settings.autoCap && A.P.clips.some(c => A.media[c.id]?.pcm && !A.P.captions.some(k => k.clip === c.id))) { say('Writing captions first…'); const ok = await A.makeCaptions({ onMsg: say }); if (!ok) return; }
  $('out').innerHTML = ''; say('Exporting… keep this window open and visible.');
  try {
    const r = await A.play({ record: true, onProg: p => $('prog').style.width = (p * 100) + '%' }); $('prog').style.width = '0';
    if (!r) { say('Stopped.'); return; }
    const name = baseName() + '.' + r.ext, u = URL.createObjectURL(r.blob);
    let where = ''; if (A.folder.dir) { try { where = await A.folder.saveExport(name, r.blob); } catch (e) {} }
    $('out').innerHTML = `<video src="${u}" controls playsinline></video>${where ? `<p><b>Saved in your folder:</b> ${esc(where)}</p>` : ''}<a href="${u}" download="${esc(name)}">Download (${(r.blob.size / 1048576).toFixed(1)} MB)</a><p class="hint">${r.ext === 'mp4' ? 'MP4, 1080×1920, ready for TikTok.' : 'This browser made a WebM file; for MP4 use Chrome on a Mac.'}</p>`;
    A.addLog('Exported ' + name); A.changed('export'); say('Done! Check it, then upload.');
  } catch (e) { say(e.message); }
};

/* ---------- XML + SRT for Premiere / DaVinci ---------- */
const xe = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
const srtTime = t => { const ms = Math.max(0, Math.round(t * 1000)), h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`; };
A.buildXml = name => {
  const FPS = 30, fr = t => Math.round(t * FPS), rate = `<rate><timebase>${FPS}</timebase><ntsc>FALSE</ntsc></rate>`, max = A.maxLen();
  let pos = 0; const segs = [];
  for (const c of A.P.cuts) { if (pos >= fr(max)) break; const a = fr(c.in), len = Math.min(fr(c.out) - a, fr(max) - pos); if (len < 2) continue; segs.push({ c, inF: a, outF: a + len, st: pos, en: pos + len }); pos += len; }
  const seen = new Set(), clipOf = id => A.P.clips.find(c => c.id === id), idx = id => A.P.clips.findIndex(c => c.id === id) + 1;
  const fileEl = id => { const c = clipOf(id), fid = 'file-' + idx(id); if (seen.has(fid)) return `<file id="${fid}"/>`; seen.add(fid); return `<file id="${fid}"><name>${xe(c.file)}</name><pathurl>file://localhost/${xe(encodeURIComponent(c.file))}</pathurl>${rate}<duration>${fr(c.dur)}</duration><media><video><samplecharacteristics><width>${c.w}</width><height>${c.h}</height></samplecharacteristics></video><audio><samplecharacteristics><depth>16</depth><samplerate>48000</samplerate></samplecharacteristics><channelcount>2</channelcount></audio></media></file>`; };
  const link = i => `<link><linkclipref>v-${i}</linkclipref><mediatype>video</mediatype><trackindex>1</trackindex><clipindex>${i}</clipindex></link><link><linkclipref>a-${i}</linkclipref><mediatype>audio</mediatype><trackindex>1</trackindex><clipindex>${i}</clipindex></link>`;
  const v = segs.map((g, i) => `<clipitem id="v-${i + 1}"><name>${xe(clipOf(g.c.clip).file)}</name><enabled>TRUE</enabled><duration>${fr(clipOf(g.c.clip).dur)}</duration>${rate}<start>${g.st}</start><end>${g.en}</end><in>${g.inF}</in><out>${g.outF}</out>${fileEl(g.c.clip)}${g.c.zoom ? '<filter><effect><name>Basic Motion</name><effectid>basic</effectid><effectcategory>motion</effectcategory><effecttype>motion</effecttype><mediatype>video</mediatype><parameter><parameterid>scale</parameterid><name>Scale</name><valuemin>0</valuemin><valuemax>1000</valuemax><value>110</value></parameter></effect></filter>' : ''}${link(i + 1)}</clipitem>`).join('');
  const a = segs.map((g, i) => `<clipitem id="a-${i + 1}"><name>${xe(clipOf(g.c.clip).file)}</name><enabled>TRUE</enabled><duration>${fr(clipOf(g.c.clip).dur)}</duration>${rate}<start>${g.st}</start><end>${g.en}</end><in>${g.inF}</in><out>${g.outF}</out><file id="file-${idx(g.c.clip)}"/><sourcetrack><mediatype>audio</mediatype><trackindex>1</trackindex></sourcetrack>${link(i + 1)}</clipitem>`).join('');
  const mus = A.P.audio.musicFile ? `<track><clipitem id="m-1"><name>${xe(A.P.audio.musicFile)}</name><enabled>TRUE</enabled>${rate}<start>0</start><end>${pos}</end><in>0</in><out>${pos}</out><file id="file-music"><name>${xe(A.P.audio.musicFile)}</name><pathurl>file://localhost/${xe(encodeURIComponent(A.P.audio.musicFile))}</pathurl>${rate}<media><audio><channelcount>2</channelcount></audio></media></file><sourcetrack><mediatype>audio</mediatype><trackindex>1</trackindex></sourcetrack></clipitem></track>` : '';
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE xmeml>\n<xmeml version="4"><sequence id="seq-1"><name>${xe(name)}</name><duration>${pos}</duration>${rate}<media><video><format><samplecharacteristics>${rate}<width>1080</width><height>1920</height><pixelaspectratio>square</pixelaspectratio><anamorphic>FALSE</anamorphic><fielddominance>none</fielddominance></samplecharacteristics></format><track>${v}</track></video><audio><numOutputChannels>2</numOutputChannels><format><samplecharacteristics><depth>16</depth><samplerate>48000</samplerate></samplecharacteristics></format><track>${a}</track>${mus}</audio></media></sequence></xmeml>`;
  const lines = [];
  segs.forEach(g => { const s0 = g.inF / 30, s1 = g.outF / 30, off = g.st / 30; A.P.captions.filter(k => k.clip === g.c.clip && k.t.trim()).forEach(k => { const x = Math.max(s0, k.a), y = Math.min(s1, k.z); if (y - x > .05) lines.push({ a: off + x - s0, z: off + y - s0, t: k.t.trim() }); }); });
  for (let i = lines.length - 1; i > 0; i--) { const p = lines[i - 1], q = lines[i]; if (p.t === q.t && q.a - p.z < .1) { p.z = q.z; lines.splice(i, 1); } }
  const srt = lines.map((l, i) => `${i + 1}\n${srtTime(l.a)} --> ${srtTime(l.z)}\n${l.t}\n`).join('\n');
  return { xml, srt, lines: lines.length, cuts: segs.length, total: pos / 30 };
};
$('bXml').onclick = async () => {
  const base = baseName(), r = A.buildXml(base);
  const xb = new Blob([r.xml], { type: 'application/xml' }), sb = new Blob([r.srt], { type: 'text/plain' });
  let saved = ''; if (A.folder.dir) { try { await A.folder.writeFile(base + '.xml', xb); if (r.lines) await A.folder.writeFile(base + '.srt', sb); saved = 'Saved next to your clips: ' + base + '.xml' + (r.lines ? ' + .srt' : ''); } catch (e) {} }
  $('xmlOut').innerHTML = `<p>${saved ? esc(saved) + '<br>' : ''}<a href="${URL.createObjectURL(xb)}" download="${esc(base)}.xml">Download .xml</a>${r.lines ? ` · <a href="${URL.createObjectURL(sb)}" download="${esc(base)}.srt">Download captions .srt</a>` : ''}</p><p>${r.cuts} cuts, ${A.fmt(r.total)}, 1080×1920 at 30 fps. Import the .xml in Premiere (File → Import) or DaVinci (File → Import → Timeline) from the same folder as the clips. Text layers, speed and color stay in Aya Editor.</p>`;
};

/* ---------- timeline toolbar + keys ---------- */
$('bUndo').onclick = A.undo; $('bRedo').onclick = A.redo;
$('bSplit').onclick = () => A.splitAt(A.state.t); $('bDel').onclick = A.deleteSel;
$('bAddText').onclick = () => A.addText(); $('bAddCard').onclick = A.addCard;
$('sfxAdd').onchange = e => { if (e.target.value) A.addSfx(e.target.value); e.target.value = ''; };
const typing = e => /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && e.target.type !== 'checkbox' && e.target.type !== 'range';
let vDown = false;
window.addEventListener('keydown', e => {
  if ($('noteBox').classList.contains('on') || typing(e) || $('modal').classList.contains('on')) return;
  const mod = e.metaKey || e.ctrlKey, k = e.key.toLowerCase();
  if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? A.redo() : A.undo(); }
  else if (mod && k === 'y') { e.preventDefault(); A.redo(); }
  else if (mod && k === 'c') { if (A.copySel()) e.preventDefault(); }
  else if (mod && k === 'v') { e.preventDefault(); A.paste(); }
  else if (mod && k === 'd') { e.preventDefault(); A.duplicate(); }
  else if (mod && k === 'g') { e.preventDefault(); A.groupSel(); }
  else if (mod) return;
  else if (k === ' ') { e.preventDefault(); A.togglePlay(); }
  else if (k === 's') A.splitAt(A.state.t);
  else if (k === 'backspace' || k === 'delete') { e.preventDefault(); A.deleteSel(); }
  else if (k === 'n') { e.preventDefault(); openNote(); }
  else if (k === 'v' && !vDown && !e.repeat) { vDown = true; startVoice(); }
  else if (k === 'arrowleft' || k === 'arrowright') { e.preventDefault(); A.seek(A.state.t + (k === 'arrowleft' ? -1 : 1) * (e.shiftKey ? 1 : 1 / 30)); }
  else if (k === 'escape') A.select(null);
});
window.addEventListener('keyup', e => { if (e.key.toLowerCase() === 'v' && vDown) { vDown = false; stopVoice(); } });

/* ---------- notes ---------- */
function openNote() { if (A.state.busy) A.stop(); $('noteAt').textContent = A.fmtT(A.state.t); $('noteIn').value = ''; $('noteBox').classList.add('on'); setTimeout(() => $('noteIn').focus(), 20); }
$('noteIn').addEventListener('keydown', e => { if (e.key === 'Enter') { const v = $('noteIn').value.trim(); $('noteBox').classList.remove('on'); if (v) A.addNote(v); } else if (e.key === 'Escape') $('noteBox').classList.remove('on'); });
$('bNote').onclick = openNote;
let recOn = false;
async function startVoice() { if (recOn) return; if (A.state.busy) A.stop(); try { await A.voiceStart(); recOn = true; $('bVoice').textContent = '● Recording… (release V / click)'; } catch (e) { A.emit('toast', 'Microphone not allowed. Allow it in Chrome, or press N to type.'); } }
async function stopVoice() { if (!recOn) return; recOn = false; $('bVoice').textContent = '… writing your note'; const at = A.state.t; try { const text = await A.voiceStop(); if (text) { A.seek(at); A.addNote(text); } else A.emit('toast', 'Didn\'t catch that. Try again.'); } catch (e) { A.emit('toast', 'Voice note failed: ' + e.message); } $('bVoice').textContent = '🎙 Voice (V)'; }
$('bVoice').onclick = () => recOn ? stopVoice() : startVoice();
$('bSend').onclick = async () => {
  if (!A.folder.dir) { A.modal('<h2>Choose a folder first</h2><p>The AI editor works on the video folder on your Mac. Press <b>Open video folder</b> (top), pick the folder with your clips, then send again.</p>'); return; }
  try {
    const n = await A.folder.sendToAI(); A.renderNotes(); A.renderTimeline();
    const msg = `Aya AI Editor: do my notes in "${A.folder.name}"`;
    A.modal(`<h2>${n} note${n > 1 ? 's' : ''} sent ✓</h2><p>Now open the <b>Claude</b> app and say:</p><div class="say" id="sayTxt">${esc(msg)}</div><button id="bCopySay">Copy message</button><p class="hint">Keep this editor open. When Claude saves, the edit updates here by itself and each note shows Claude's reply. ⌘Z undoes it if you don't like it.</p>`);
    $('bCopySay').onclick = async () => { try { await navigator.clipboard.writeText(msg); $('bCopySay').textContent = 'Copied ✓'; } catch (e) {} };
  } catch (e) { A.emit('toast', e.message); }
};
A.on('claude', () => { A.renderNotes(); const q = A.P.notes.filter(n => n.status === 'question'); if (q.length) A.emit('toast', 'Claude has ' + q.length + ' question(s) in your notes.'); });

/* ---------- folder ---------- */
$('bFolder').onclick = async () => { try { await A.folder.pick(); } catch (e) { if (e.name !== 'AbortError') A.emit('toast', e.message); } };
A.on('project', () => { $('projName').textContent = A.folder.name || A.P.name; A.syncSettingsUI(); renderClips(); A.sels = []; A.renderTimeline(); A.renderInspector(); A.seek(0); });
A.on('saved', () => { $('saveState').textContent = 'Saved ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); });

/* ---------- re-render on any change ---------- */
let raf = 0;
A.on('change', what => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { A.renderTimeline(); if (!document.activeElement || !$('insp').contains(document.activeElement)) A.renderInspector(); else A.renderNotes(); updateButtons(); A.redraw(); if (what === 'undo' || what === 'redo') { A.syncSettingsUI(); renderClips(); } }); });
A.on('clips', () => { renderClips(); A.redraw(); });
A.on('history', () => { $('bUndo').disabled = !A.canUndo(); $('bRedo').disabled = !A.canRedo(); });

/* ---------- inspo style copier ---------- */
const nearest = (v, opts) => opts.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a);
function pixStyle(cx, b) { const w = Math.max(1, b.x1 - b.x0), h = Math.max(1, b.y1 - b.y0), d = cx.getImageData(b.x0, b.y0, w, h).data; let wh = 0, ye = 0, n = d.length / 4; for (let i = 0; i < d.length; i += 4) { const r = d[i], g = d[i + 1], bl = d[i + 2]; if (r > 215 && g > 215 && bl > 215) wh++; else if (r > 195 && g > 165 && bl < 120) ye++; } return wh / n > .5 ? 'box' : ye / n > .07 ? 'yellow' : 'outline'; }
let tessW = null;
async function ocrWorker() { if (tessW) return tessW; if (!window.Tesseract) return null; const base = new URL('lib/tess/', location.href).href; tessW = await Tesseract.createWorker(['eng', 'tgl'], 1, { workerPath: base + 'worker.min.js', corePath: base, langPath: base + 'lang', workerBlobURL: false }).catch(() => null); return tessW; }
A.copyStyle = async (file, label, onP = () => {}) => {
  const url = URL.createObjectURL(file), v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.src = url; $('hidden').appendChild(v);
  try {
    await A.once(v, 'loadedmetadata'); if (!isFinite(v.duration)) { v.currentTime = 1e9; await A.once(v, 'seeked'); } const dur = v.duration; if (!(dur > 0 && isFinite(dur))) throw new Error('no video');
    const N = Math.min(360, Math.max(40, Math.round(dur * 5))), st = dur / N, sc = document.createElement('canvas'); sc.width = 36; sc.height = 64; const sx = sc.getContext('2d', { willReadFrequently: true });
    let prev = null, diffs = [], R = 0, G = 0, B = 0, Sat = 0, Lu = 0, k = 0;
    for (let i = 0; i < N; i++) { v.currentTime = Math.min(dur - .05, i * st + st / 2); await A.once(v, 'seeked'); sx.drawImage(v, 0, 0, 36, 64); const d = sx.getImageData(0, 0, 36, 64).data, g = new Float32Array(d.length / 4); for (let j = 0, q = 0; j < d.length; j += 4, q++) { const r = d[j], gg = d[j + 1], b = d[j + 2]; g[q] = .299 * r + .587 * gg + .114 * b; R += r; G += gg; B += b; const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b); Sat += mx ? (mx - mn) / mx : 0; Lu += g[q]; k++; } if (prev) { let s = 0; for (let q = 0; q < g.length; q++) s += Math.abs(g[q] - prev[q]); diffs.push(s / g.length); } prev = g; onP(i / N * .55); }
    const sd = [...diffs].sort((a, b) => a - b), med = sd[Math.floor(sd.length / 2)] || 0, thr = Math.max(14, med * 3); let cuts = 0, last = -9;
    diffs.forEach((x, i) => { const t = (i + 1) * st; if (x > thr && x >= (diffs[i - 1] || 0) && x >= (diffs[i + 1] || 0) && t - last > .3) { cuts++; last = t; } });
    const shot = dur / (cuts + 1); R /= k; B /= k; Sat /= k; Lu /= k;
    let music = false, startsTalking = null;
    try { const ab = await new OfflineAudioContext(1, 16000, 16000).decodeAudioData(await file.arrayBuffer()); const a = ab.getChannelData(0), win = 320, db = []; for (let i = 0; i + win <= a.length; i += win) { let s = 0; for (let j = i; j < i + win; j++) s += a[j] * a[j]; db.push(10 * Math.log10(s / win + 1e-10)); } const so = [...db].sort((x, y) => x - y), q = p => so[Math.floor(p * (so.length - 1))]; music = q(.1) > -38; const th = q(.1) + (q(.9) - q(.1)) * .5, f = db.findIndex(x => x > th); startsTalking = f < 0 ? null : f * .02; } catch (e) {}
    onP(.6);
    let hook = '', capStyles = [], hookStyles = [], sizes = [], words = [];
    const ow = await ocrWorker();
    if (ow) {
      const times = [.5, 1.3, 2.4].filter(t => t < dur).concat([.3, .42, .55, .68, .8, .92].map(f => f * dur));
      const fc = document.createElement('canvas'); fc.width = 720; fc.height = Math.round(v.videoHeight * 720 / v.videoWidth); const fx = fc.getContext('2d', { willReadFrequently: true });
      for (let i = 0; i < times.length; i++) {
        v.currentTime = times[i]; await A.once(v, 'seeked'); fx.drawImage(v, 0, 0, fc.width, fc.height);
        const { data } = await ow.recognize(fc, {}, { blocks: true }).catch(() => ({ data: {} }));
        const lines = (data.blocks || []).flatMap(b => (b.paragraphs || []).flatMap(p => p.lines || [])).filter(l => l.confidence > 55 && /[a-z]{2,}/i.test(l.text));
        const isHook = i < 3 && times[i] < 3; let capW = 0;
        lines.forEach(l => { const yc = (l.bbox.y0 + l.bbox.y1) / 2 / fc.height, hgt = (l.bbox.y1 - l.bbox.y0) / fc.height * 1920, sty = pixStyle(fx, l.bbox); const clean = l.text.trim().split(/\s+/).filter(w => /^[A-Za-zÑñ'’-]{2,}[?!.,]?$|^\d+$/.test(w)).join(' ');
          if (isHook && yc < .45) { if (clean && !hook.includes(clean)) hook += (hook ? ' ' : '') + clean; hookStyles.push(sty); } else if (yc >= .45 && yc < .88) { capStyles.push(sty); sizes.push(hgt); capW += clean ? clean.split(' ').length : 0; } });
        if (capW) words.push(capW); onP(.6 + .4 * (i + 1) / times.length);
      }
    }
    const vote = a => { const c = {}; a.forEach(x => c[x] = (c[x] || 0) + 1); return Object.keys(c).sort((x, y) => c[y] - c[x])[0]; };
    const avgW = words.length ? words.reduce((a, b) => a + b, 0) / words.length : 0, avgH = sizes.length ? sizes.reduce((a, b) => a + b, 0) / sizes.length : 0;
    const set = { maxLen: [15, 30, 60, 90, 180].find(x => x >= dur - 1) || 9999 };
    if (shot < 1.6) Object.assign(set, { cut: true, gap: .25, zoom: true, speed: 1.1, sens: 60 }); else if (shot < 3.5) Object.assign(set, { cut: true, gap: .4, zoom: true, speed: 1, sens: 50 }); else Object.assign(set, { cut: true, gap: .7, zoom: false, speed: 1 });
    const warm = R - B, lum = Lu / 255; set.color = warm > 14 ? 'warm' : warm < -6 ? 'cool' : (lum > .5 && Sat > .3) ? 'bright' : 'none';
    set.music = music ? .28 : .1; set.autoCap = capStyles.length > 0 || A.P.settings.autoCap;
    if (capStyles.length) set.capStyle = vote(capStyles); if (avgH) set.capSize = nearest(avgH * 1.3, [58, 68, 80]); if (avgW) set.capWords = avgW <= 3.5 ? 3 : avgW <= 6.5 ? 5 : 8;
    if (hookStyles.length) { set.hookStyle = vote(hookStyles); set.hookSec = 3; }
    const name = 'Copied: ' + (label ? label + ' · ' : '') + file.name.replace(/\.[^.]+$/, '').slice(0, 22);
    const p = store.get('presets', {}); p[name] = set; store.set('presets', p); presetList();
    const lab = { box: 'white box', outline: 'white with outline', yellow: 'yellow' };
    const notes = [`${A.fmt(dur)} long → max length ${set.maxLen === 9999 ? 'no limit' : set.maxLen + 's'}`, `${cuts} cuts, about ${shot.toFixed(1)}s per shot → ${shot < 1.6 ? 'fast jumpy cuts + zoom + 1.1x' : shot < 3.5 ? 'normal cuts + zoom' : 'relaxed cuts, no zoom'}`, capStyles.length ? `Captions: ${lab[set.capStyle] || set.capStyle}, about ${Math.round(avgW) || '?'} words at a time` : 'No captions spotted', hook ? `Hook text on screen: "${hook.slice(0, 80)}" (${lab[set.hookStyle] || set.hookStyle})` : 'No hook text spotted at the start', `Look: ${set.color === 'none' ? 'natural' : set.color}${music ? ' · music under the voice' : ''}${startsTalking != null ? ` · talking starts at ${startsTalking.toFixed(1)}s` : ''}`];
    return { name, set, notes, hook, short: notes.slice(1, 3).join('; ') };
  } finally { v.remove(); URL.revokeObjectURL(url); }
};
document.querySelector('.copyIn').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  $('copyBar').hidden = false; $('copyOut').textContent = 'Studying ' + f.name + '… (about a minute)';
  const r = await A.copyStyle(f, '', x => $('copyProg').style.width = (x * 100) + '%').catch(err => ({ err }));
  $('copyBar').hidden = true; $('copyProg').style.width = '0';
  if (r.err) { $('copyOut').textContent = 'Could not read that video. Try an MP4 file.'; return; }
  $('preset').value = 'm:' + r.name; $('preset').onchange();
  $('copyOut').innerHTML = '<b>Copied into template "' + esc(r.name) + '":</b><ul>' + r.notes.map(n => '<li>' + esc(n) + '</li>').join('') + '</ul>Write your own hook. Theirs is only a guide. Press Make my edit to use it.';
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
$('bkCopy').onclick = async () => { const t = JSON.stringify({ presets: store.get('presets', {}), chk, inspo }); $('bkText').value = t; try { await navigator.clipboard.writeText(t); $('bkMsg').textContent = 'Copied. Paste it into your notes or send it to yourself.'; } catch (e) { $('bkText').select(); $('bkMsg').textContent = 'Copy the text in the box.'; } };
$('bkLoad').onclick = () => { try { const o = JSON.parse($('bkText').value); if (o.presets) store.set('presets', o.presets); if (o.chk) chk = o.chk; if (o.inspo) inspo = o.inspo; drawChk(); drawInspo(); presetList(); $('bkMsg').textContent = 'Backup loaded.'; } catch (e) { $('bkMsg').textContent = 'That backup text isn\'t valid.'; } };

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
  const v = $('preset').value, o = v[0] === 'm' ? store.get('presets', {})[v.slice(2)] : BUILT[v.slice(2)]; if (o) { Object.assign(A.P.settings, (({ music, voice, ...s }) => s)(fromV1(o))); if (o.music != null) A.P.audio.music = o.music; }
  A.syncSettingsUI(); drawChk(); drawInspo(); renderClips(); A.renderTimeline(); A.renderInspector(); A.redraw();
  if (document.fonts) Promise.all(['800 40px "AE TikTok"', '900 40px "AE Mont"', '800 40px "AE Poppins"', '800 40px "AE Nunito"', 'italic 700 40px "AE Playfair"'].map(f => document.fonts.load(f))).then(() => { drawCards(); A.redraw(); }).catch(() => {});
  const lite = await A.detectPower(); if (lite) $('autoMsg').textContent += ' This laptop is on the lighter side, so preview runs a little lighter; exports are full quality.';
  if (!A.folder.supported) A.emit('toast', 'Open this in Chrome on a laptop to save projects to a folder.');
  const lastDir = A.folder.supported ? await A.folder.lastName() : '';
  if (lastDir) { const b = document.createElement('button'); b.textContent = 'Open "' + lastDir + '" again'; b.onclick = async () => { try { if (await A.folder.reopenLast()) b.remove(); } catch (e) { A.emit('toast', e.message); } }; $('bFolder').after(b); }
})();
})();
