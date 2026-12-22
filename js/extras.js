/* Aya Editor — extra layers: b-roll / overlay videos and photos (layers of type 'media')
   and extra audio tracks (A.P.audios). Files live in the video folder under extras/. */
(() => {
const A = window.A, W = A.W, H = A.H, hid = A.$('hidden');
const IMG = /\.(png|jpe?g|webp|gif|bmp|avif)$/i, AUD = /\.(mp3|wav|m4a|aac|ogg|oga|flac|aif|aiff|opus)$/i;
A.kindOf = f => ((f.type || '').startsWith('image') || IMG.test(f.name)) ? 'image' : ((f.type || '').startsWith('audio') || AUD.test(f.name)) ? 'audio' : A.isVideo(f) ? 'video' : null;
A.xfiles = {};   // path -> File
A.xel = {};      // item id -> {path, el, kind, dur, w, h, ready, node, gn}

/* make sure every media layer / audio item has a playable element */
A.ensureExtras = () => {
  const items = [...A.P.layers.filter(l => l.type === 'media'), ...A.P.audios], ids = new Set(items.map(i => i.id));
  for (const id in A.xel) if (!ids.has(id)) { const x = A.xel[id]; if (x.el && x.el.pause) x.el.pause(); if (x.el && x.el.remove) x.el.remove(); delete A.xel[id]; }
  items.forEach(it => {
    const f = A.fileOf(it), cur = A.xel[it.id], path = (it.src || '') + it.file;
    if (!f) { if (!cur) A.xel[it.id] = { path, missing: true }; return; }
    if (cur && cur.path === path && !cur.missing) return;
    if (cur && cur.el && cur.el.remove) cur.el.remove();
    const kind = A.kindOf(f), url = URL.createObjectURL(f), x = A.xel[it.id] = { path, src: !!it.src, voice: !!it.src && it.type !== 'media', kind, ready: false };
    if (kind === 'image') { const im = new Image(); im.onload = () => { x.el = im; x.w = im.naturalWidth; x.h = im.naturalHeight; x.dur = 0; x.ready = true; A.redraw(); }; im.onerror = () => x.error = true; im.src = url; return; }
    const el = document.createElement(kind === 'audio' ? 'audio' : 'video'); el.src = url; el.preload = 'auto'; el.playsInline = true; el.muted = true; hid.appendChild(el); x.el = el;
    el.addEventListener('loadedmetadata', () => { x.dur = el.duration; x.w = el.videoWidth || 0; x.h = el.videoHeight || 0; x.ready = true; A.hookExtraAudio(); A.redraw(); }, { once: true });
    el.addEventListener('error', () => x.error = true, { once: true });
  });
};
A.on('change', () => A.ensureExtras());

/* audio: every extra element goes through its own gain into the mix (and the export) */
A.hookExtraAudio = () => {
  const ac = A.AC; if (!ac) return;
  for (const id in A.xel) { const x = A.xel[id]; if (!x.el || x.kind === 'image' || x.node) continue; try { x.node = ac.actx.createMediaElementSource(x.el); x.gn = ac.actx.createGain(); x.gn.gain.value = 0; x.node.connect(x.gn); if (x.voice) x.gn.connect(ac.voice); else { x.gn.connect(ac.dest); x.gn.connect(ac.mon); } x.el.muted = false; } catch (e) {} }
};
A.gainAt = (it, t) => gainAt(it, t);
const itemsAll = () => [...A.P.layers.filter(l => l.type === 'media' && l.kind !== 'image'), ...A.P.audios];
const gainAt = (it, t) => { if (it.hide) return 0; const v = +(it.vol ?? (it.type === 'media' ? 0 : 1)); const fi = +it.fadeIn || 0, fo = +it.fadeOut || 0; let k = 1; if (fi > 0) k = Math.min(k, (t - it.start) / fi); if (fo > 0) k = Math.min(k, (it.end - t) / fo); return v * A.clamp(k, 0, 1) * (it.src ? +A.P.clips.find(c => c.id === it.src)?.gain || 1 : 1); };
/* keep extra elements at the right time. playing=false: exact seek (await); true: let them run, fix drift */
A.syncExtras = async (t, playing) => {
  const waits = [];
  for (const it of itemsAll()) {
    const x = A.xel[it.id]; if (!x || !x.ready || !x.el) continue;
    const on = t >= it.start && t < it.end, sp = +it.speed || 1, want = (+it.in || 0) + (t - it.start) * sp;
    if (x.gn) x.gn.gain.value = on ? gainAt(it, t) : 0;
    if (!on || want >= x.dur - .03) { if (!x.el.paused) x.el.pause(); if (!playing && x.kind === 'video' && on) { x.el.currentTime = Math.max(0, x.dur - .05); } continue; }
    if (playing) {
      const off = want - x.el.currentTime; x.el.preservesPitch = true;
      if (x.el.paused) { x.el.playbackRate = sp; if (Math.abs(off) > .02) x.el.currentTime = want; x.el.play().catch(() => {}); }
      else if (Math.abs(off) > .25) x.el.currentTime = want;
      else { const r = A.clamp(sp * (Math.abs(off) > .03 ? 1 + A.clamp(off, -.08, .08) : 1), .0625, 16); if (Math.abs(x.el.playbackRate - r) > .004) x.el.playbackRate = r; }   // small slips are caught up without a click, so an unlinked voice stays on the lips
    } else {
      if (!x.el.paused) x.el.pause();
      if (Math.abs(x.el.currentTime - want) > .02) { x.el.currentTime = want; if (x.kind === 'video') waits.push(A.once(x.el, 'seeked')); }
    }
  }
  if (waits.length) await Promise.race([Promise.all(waits), new Promise(r => setTimeout(r, 1500))]);
};
A.pauseExtras = () => { for (const id in A.xel) { const x = A.xel[id]; if (x.el && x.el.pause) x.el.pause(); if (x.gn) x.gn.gain.value = 0; } };

/* drawing a media layer */
function anim(l, t) { const age = t - l.start, left = l.end - t, a = l.anim || 'none'; let al = 1, dy = 0, sc = 1; if (a === 'fade') al = A.clamp(age / .3, 0, 1); else if (a === 'pop') { const k = A.clamp(age / .22, 0, 1); sc = k < .7 ? .7 + .38 * (k / .7) : 1.08 - .08 * ((k - .7) / .3); al = A.clamp(age / .08, 0, 1); } else if (a === 'slide') { const k = A.clamp(age / .3, 0, 1), e = 1 - Math.pow(1 - k, 3); dy = (1 - e) * 120; al = e; } if (a !== 'none') al *= A.clamp(left / .15, 0, 1); return { al, dy, sc }; }
A.drawMedia = (g, l, t) => {
  const x = A.xel[l.id]; if (!x || !x.ready || !x.el || !(x.w > 0)) return;
  const s = anim(l, t);
  g.save(); g.globalAlpha = A.clamp(+(l.opacity ?? 1), 0, 1) * s.al;
  if (l.full) {
    const k = Math.max(W / x.w, H / x.h) * s.sc * (+l.z || 1), w = x.w * k, h = x.h * k;
    g.drawImage(x.el, (W - w) / 2, (H - h) / 2 + s.dy, w, h);
  } else {
    const w = W * A.clamp(+l.scale || .6, .05, 2) * s.sc, h = w * x.h / x.w, cx = l.x * W, cy = l.y * H + s.dy, r = +(l.round ?? 28);
    g.beginPath(); g.roundRect ? g.roundRect(cx - w / 2, cy - h / 2, w, h, r) : g.rect(cx - w / 2, cy - h / 2, w, h);
    if (l.border) { g.save(); g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 30; g.fillStyle = '#fff'; g.fill(); g.restore(); }
    g.clip(); g.drawImage(x.el, cx - w / 2, cy - h / 2, w, h);
    if (l.border) { g.lineWidth = 10; g.strokeStyle = '#fff'; g.stroke(); }
  }
  g.restore();
};

/* adding */
/* a second file with the same name but other content gets its own name */
const place = async file => {
  let name = file.name, path = 'extras/' + name, n = 2; const dot = name.lastIndexOf('.') < 1 ? name.length : name.lastIndexOf('.');
  while (A.xfiles[path] && A.xfiles[path].size !== file.size) { name = file.name.slice(0, dot) + ' ' + n++ + file.name.slice(dot); path = 'extras/' + name; }
  await A.folder.ensure();
  if (A.folder.dir) { try { const d = await A.folder.sub('extras'); let have = null; try { have = await (await d.getFileHandle(name)).getFile(); } catch (e) {} while (have && have.size !== file.size) { name = file.name.slice(0, dot) + ' ' + n++ + file.name.slice(dot); have = null; try { have = await (await d.getFileHandle(name)).getFile(); } catch (e) {} } path = 'extras/' + name; if (!have) await A.folder.writeFile(name, file, d); } catch (e) { A.emit('toast', 'Could not keep a copy of ' + file.name + ': ' + e.message); } }
  A.xfiles[path] = file; return path;
};
A.keepFile = place;
/* the Media list: photos and sounds, used or not */
A.binFiles = () => [...new Set([...A.P.bin, ...A.P.layers.filter(l => l.type === 'media' && !l.src).map(l => l.file), ...A.P.audios.filter(a => !a.src).map(a => a.file)])];
A.addToBin = async file => { const path = await place(file); if (!A.P.bin.includes(path)) { A.snap('add to media', true); A.P.bin.push(path); A.changed('media list'); } return path; };
A.removeExtra = path => { A.snap('remove', true); const n = A.P.layers.length + A.P.audios.length; A.P.bin = A.P.bin.filter(p => p !== path); A.P.layers = A.P.layers.filter(l => l.type !== 'media' || l.src || l.file !== path); A.P.audios = A.P.audios.filter(a => a.src || a.file !== path); const k = n - A.P.layers.length - A.P.audios.length; A.sels = []; A.changed('remove'); A.renderInspector(); A.redraw(); A.emit('toast', (k ? 'Removed from the list and from the timeline.' : 'Removed from the list.') + ' The file stays in the extras folder. ⌘Z brings it back.'); };
/* put a whole clip on the video track: at the end, or between the two cuts closest to `at` */
A.addClipCut = (id, at) => {
  const c = A.P.clips.find(x => x.id === id), m = c && A.media[id]; if (!c) return; if (!m || !m.file || !(c.dur > 0)) { A.emit('toast', m?.missing ? 'This clip is missing from the folder.' : 'Still reading this clip. Try again in a moment.'); return; }
  if (A.row('video').lock) { A.emit('toast', 'The video track is locked. Press its lock to open it.'); return; }
  A.snap('add clip', true); const an = A.anchors(), tl = A.timeline(); let i = A.P.cuts.length;
  if (at != null) { const s = tl.find(s => at < (s.start + s.end) / 2); if (s) i = A.P.cuts.indexOf(s.cut); }
  const cut = A.normalize({ cuts: [{ clip: id, in: 0, out: c.dur }] }).cuts[0]; A.P.cuts.splice(i, 0, cut); A.follow(an); A.changed('add clip'); A.select('cut', cut.id); const s = A.timeline().find(s => s.cut === cut); if (s) A.seek(s.start + .02); return cut;
};
A.addMediaFile = async (file, at = A.state.t, as, to = -1) => {
  let kind = A.kindOf(file); if (!kind || (as === 'audio' && kind === 'image')) return null; if (as === 'audio') kind = 'audio';   // the sound of a video file
  const path = file._path || await place(file);
  let dur = 4;
  if (kind !== 'image') dur = await new Promise(res => { const el = document.createElement(kind === 'audio' ? 'audio' : 'video'); el.preload = 'metadata'; el.onloadedmetadata = () => res(el.duration || 4); el.onerror = () => res(4); el.src = URL.createObjectURL(file); });
  A.snap('add ' + kind, true);
  if (!A.P.bin.includes(path)) A.P.bin.push(path);
  let item;
  if (kind === 'audio') {
    const len = Math.min(dur, Math.max(1, (A.total() || dur) - at));
    item = { id: A.uid(), file: path, start: +at.toFixed(2), end: +(at + len).toFixed(2), in: 0, vol: .8, fadeIn: 0, fadeOut: .5 };
    if (to >= 0) item.lane = to; else A.useSpare('a', item); A.P.audios.push(item); A.changed('add audio'); A.select('aud', item.id);
  } else {
    const len = kind === 'image' ? 3 : Math.min(dur, 5);
    item = { id: A.uid(), type: 'media', kind, file: path, start: +at.toFixed(2), end: +(at + len).toFixed(2), in: 0, full: true, x: .5, y: .3, scale: .6, opacity: 1, vol: 0, anim: 'none', track: to };
    if (to < 0) A.useSpare('v', item); A.P.layers.push(item); A.changed('add ' + kind); A.select('layer', item.id);
  }
  A.emit('toast', kind === 'audio' ? 'Audio added on its own track. Drag it to move; drag its edges to trim.' : (kind === 'image' ? 'Photo' : 'Video') + ' layer added over your video. Untick "Fill the whole screen" for a small picture-in-picture.');
  return item;
};
/* a file from the Media list goes on the timeline */
A.addFromBin = (path, at = A.state.t, as, to) => { const f = A.xfiles[path]; if (!f) { A.emit('toast', 'This file is missing from the extras folder.'); return; } if (!A.P.cuts.length) { A.emit('toast', 'Put your main video clip on the timeline first.'); return; } return A.addMediaFile(Object.assign(f, { _path: path }), at, as, to); };
/* load extra files from the folder after opening a project */
A.loadExtrasFromFolder = async () => {
  if (!A.folder.dir) return;
  const paths = [...new Set([...A.P.bin, ...A.P.pages.flatMap(p => [p.photo, p.photo2]).filter(Boolean), ...(A.P.car.inspo || []), ...A.P.layers.filter(l => l.type === 'media' && !l.src).map(l => l.file), ...A.P.audios.filter(a => !a.src).map(a => a.file)])];
  for (const p of paths) { if (A.xfiles[p]) continue; try { let d = A.folder.dir; const parts = p.split('/'); for (const s of parts.slice(0, -1)) d = await d.getDirectoryHandle(s); A.xfiles[p] = await (await d.getFileHandle(parts[parts.length - 1])).getFile(); } catch (e) {} }
  A.ensureExtras(); A.emit('clips');
};
A.missingExtras = () => [...A.P.layers.filter(l => l.type === 'media'), ...A.P.audios].filter(i => !i.src && !A.xfiles[i.file]).map(i => i.file);
})();
