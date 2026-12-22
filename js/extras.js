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
    const f = A.xfiles[it.file], cur = A.xel[it.id];
    if (!f) { if (!cur) A.xel[it.id] = { path: it.file, missing: true }; return; }
    if (cur && cur.path === it.file && !cur.missing) return;
    if (cur && cur.el && cur.el.remove) cur.el.remove();
    const kind = A.kindOf(f), url = URL.createObjectURL(f), x = A.xel[it.id] = { path: it.file, kind, ready: false };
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
  for (const id in A.xel) { const x = A.xel[id]; if (!x.el || x.kind === 'image' || x.node) continue; try { x.node = ac.actx.createMediaElementSource(x.el); x.gn = ac.actx.createGain(); x.gn.gain.value = 0; x.node.connect(x.gn); x.gn.connect(ac.dest); x.gn.connect(ac.mon); x.el.muted = false; } catch (e) {} }
};
const itemsAll = () => [...A.P.layers.filter(l => l.type === 'media' && l.kind !== 'image'), ...A.P.audios];
const gainAt = (it, t) => { const v = +(it.vol ?? (it.type === 'media' ? 0 : 1)); const fi = +it.fadeIn || 0, fo = +it.fadeOut || 0; let k = 1; if (fi > 0) k = Math.min(k, (t - it.start) / fi); if (fo > 0) k = Math.min(k, (it.end - t) / fo); return v * A.clamp(k, 0, 1); };
/* keep extra elements at the right time. playing=false: exact seek (await); true: let them run, fix drift */
A.syncExtras = async (t, playing) => {
  const waits = [];
  for (const it of itemsAll()) {
    const x = A.xel[it.id]; if (!x || !x.ready || !x.el) continue;
    const on = t >= it.start && t < it.end, want = (+it.in || 0) + (t - it.start);
    if (x.gn) x.gn.gain.value = on ? gainAt(it, t) : 0;
    if (!on || want >= x.dur - .03) { if (!x.el.paused) x.el.pause(); if (!playing && x.kind === 'video' && on) { x.el.currentTime = Math.max(0, x.dur - .05); } continue; }
    if (playing) {
      if (x.el.paused) { x.el.currentTime = want; x.el.play().catch(() => {}); }
      else if (Math.abs(x.el.currentTime - want) > .25) x.el.currentTime = want;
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
    const k = Math.max(W / x.w, H / x.h) * s.sc, w = x.w * k, h = x.h * k;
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
A.addMediaFile = async (file, at = A.state.t) => {
  const kind = A.kindOf(file); if (!kind) return null;
  const path = 'extras/' + file.name; A.xfiles[path] = file;
  if (A.folder.dir) { try { const d = await A.folder.sub('extras'); try { await d.getFileHandle(file.name); } catch (e) { await A.folder.writeFile(file.name, file, d); } } catch (e) { console.warn(e); } }
  let dur = 4;
  if (kind !== 'image') dur = await new Promise(res => { const el = document.createElement(kind === 'audio' ? 'audio' : 'video'); el.preload = 'metadata'; el.onloadedmetadata = () => res(el.duration || 4); el.onerror = () => res(4); el.src = URL.createObjectURL(file); });
  A.snap('add ' + kind, true);
  let item;
  if (kind === 'audio') {
    const len = Math.min(dur, Math.max(1, (A.total() || dur) - at));
    item = { id: A.uid(), file: path, start: +at.toFixed(2), end: +(at + len).toFixed(2), in: 0, vol: .8, fadeIn: 0, fadeOut: .5 };
    A.P.audios.push(item); A.changed('add audio'); A.select('aud', item.id);
  } else {
    const len = kind === 'image' ? 3 : Math.min(dur, 5);
    item = { id: A.uid(), type: 'media', kind, file: path, start: +at.toFixed(2), end: +(at + len).toFixed(2), in: 0, full: true, x: .5, y: .3, scale: .6, opacity: 1, vol: 0, anim: 'none', track: -1 };
    A.P.layers.push(item); A.changed('add ' + kind); A.select('layer', item.id);
  }
  A.emit('toast', kind === 'audio' ? 'Audio added on its own track. Drag it to move; drag its edges to trim.' : (kind === 'image' ? 'Photo' : 'Video') + ' layer added over your video. Untick "Fill the whole screen" for a small picture-in-picture.');
  return item;
};
/* load extra files from the folder after opening a project */
A.loadExtrasFromFolder = async () => {
  if (!A.folder.dir) return;
  const paths = [...new Set([...A.P.layers.filter(l => l.type === 'media').map(l => l.file), ...A.P.audios.map(a => a.file)])];
  for (const p of paths) { if (A.xfiles[p]) continue; try { let d = A.folder.dir; const parts = p.split('/'); for (const s of parts.slice(0, -1)) d = await d.getDirectoryHandle(s); A.xfiles[p] = await (await d.getFileHandle(parts[parts.length - 1])).getFile(); } catch (e) {} }
  A.ensureExtras();
};
A.missingExtras = () => [...A.P.layers.filter(l => l.type === 'media'), ...A.P.audios].filter(i => !A.xfiles[i.file]).map(i => i.file);
})();
