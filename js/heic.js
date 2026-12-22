/* Aya Editor — iPhone photos (HEIC). Chrome cannot open them, but a Mac can decode what is inside (HEVC pictures), so we read the file
   ourselves: find the tiles, let WebCodecs decode them, put them together, turn, and save a JPG copy. No library, nothing leaves the laptop. */
(() => {
const A = window.A;
const isHeic = f => /\.(heic|heif)$/i.test(f.name) || /^image\/hei[cf]/.test(f.type || '');
A.heicToJpeg = async file => {
  const buf = await file.arrayBuffer(), V = new DataView(buf), U = new Uint8Array(buf), tag = p => String.fromCharCode(U[p], U[p + 1], U[p + 2], U[p + 3]);
  const boxes = (a, z) => { const out = []; while (a + 8 <= z) { let n = V.getUint32(a), h = 8; if (n === 1) { n = Number(V.getBigUint64(a + 8)); h = 16; } else if (n === 0) n = z - a; if (n < h) break; out.push({ t: tag(a + 4), a: a + h, z: Math.min(z, a + n) }); a += n; } return out; };
  const meta = boxes(0, buf.byteLength).find(b => b.t === 'meta'); if (!meta) throw new Error('not a HEIC photo'); const M = boxes(meta.a + 4, meta.z), get = t => M.find(b => b.t === t);
  const num = (p, n) => n === 0 ? 0 : n === 2 ? V.getUint16(p) : n === 4 ? V.getUint32(p) : Number(V.getBigUint64(p));
  const pm = get('pitm'), main = U[pm.a] ? V.getUint32(pm.a + 4) : V.getUint16(pm.a + 4);
  const type = {}, ii = get('iinf'); boxes(ii.a + (U[ii.a] ? 8 : 6), ii.z).forEach(b => { const v = U[b.a]; if (v < 2) return; const w = v === 2 ? 2 : 4; type[num(b.a + 4, w)] = tag(b.a + 4 + w + 2); });
  // where the bytes of each item are
  const loc = {}, il = get('iloc'); { let p = il.a; const v = U[p]; p += 4; const os = U[p] >> 4, ls = U[p] & 15, bs = U[p + 1] >> 4, xs = v ? U[p + 1] & 15 : 0; p += 2; const iw = v === 2 ? 4 : 2, n = num(p, iw); p += iw; for (let i = 0; i < n; i++) { const id = num(p, iw); p += iw; let cm = 0; if (v) { cm = V.getUint16(p) & 15; p += 2; } p += 2; const base = num(p, bs); p += bs; const k = V.getUint16(p); p += 2; const ex = []; for (let j = 0; j < k; j++) { p += v ? xs : 0; ex.push([base + num(p, os), num(p + os, ls)]); p += os + ls; } loc[id] = { cm, ex }; } }
  const idat = get('idat'), bytes = id => { const L = loc[id], off = L.cm === 1 ? idat.a : 0, n = L.ex.reduce((a, e) => a + e[1], 0), o = new Uint8Array(n); let q = 0; L.ex.forEach(([a, l]) => { o.set(U.subarray(off + a, off + a + l), q); q += l; }); return o; };
  const ip = boxes(get('iprp').a, get('iprp').z), props = boxes(ip.find(b => b.t === 'ipco').a, ip.find(b => b.t === 'ipco').z), own = {};
  ip.filter(b => b.t === 'ipma').forEach(b => { let p = b.a; const v = U[p], big = U[p + 3] & 1; p += 4; const n = V.getUint32(p); p += 4; for (let i = 0; i < n; i++) { const id = v ? V.getUint32(p) : V.getUint16(p); p += v ? 4 : 2; const k = U[p++]; own[id] = []; for (let j = 0; j < k; j++) { own[id].push(props[(big ? V.getUint16(p) & 0x7fff : U[p] & 0x7f) - 1]); p += big ? 2 : 1; } } });
  const prop = (id, t) => (own[id] || []).find(b => b && b.t === t);
  let W, H, cols = 1, tiles = [main];
  if (type[main] === 'grid') {
    const g = bytes(main), D = new DataView(g.buffer), big = g[1] & 1; cols = g[3] + 1; W = big ? D.getUint32(4) : D.getUint16(4); H = big ? D.getUint32(8) : D.getUint16(6);
    const rf = get('iref'), v = U[rf.a], w = v ? 4 : 2, d = boxes(rf.a + 4, rf.z).find(b => b.t === 'dimg' && num(b.a, w) === main); tiles = Array.from({ length: V.getUint16(d.a + w) }, (_, i) => num(d.a + w + 2 + i * w, w));
  } else { const s = prop(main, 'ispe'); W = V.getUint32(s.a + 4); H = V.getUint32(s.a + 8); }
  if (type[tiles[0]] !== 'hvc1' && type[tiles[0]] !== 'hev1') throw new Error('unknown kind of photo');
  const hv = prop(tiles[0], 'hvcC'), c = U.slice(hv.a, hv.z), sp = prop(tiles[0], 'ispe'), tw = V.getUint32(sp.a + 4), th = V.getUint32(sp.a + 8);
  let comp = new DataView(c.buffer).getUint32(2), rev = 0; for (let i = 0; i < 32; i++) { rev = (rev << 1 | comp & 1) >>> 0; comp >>>= 1; } let cons = [...c.subarray(6, 12)].map(x => x.toString(16).toUpperCase()); while (cons.length && cons[cons.length - 1] === '0') cons.pop();
  const codec = `hvc1.${['', 'A', 'B', 'C'][c[1] >> 6]}${c[1] & 31}.${rev.toString(16).toUpperCase()}.${c[1] >> 5 & 1 ? 'H' : 'L'}${c[12]}${cons.length ? '.' + cons.join('.') : ''}`;
  const col = (own[main] || []).concat(own[tiles[0]] || []).find(b => b && b.t === 'colr'), p3 = col && tag(col.a) === 'prof' && new TextDecoder('utf-16be').decode(U.slice(col.a + 4, col.z - (col.z - col.a) % 2)).includes('P3') || col && new TextDecoder('latin1').decode(U.slice(col.a, col.z)).replace(/\0/g, '').includes('P3');
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d', { colorSpace: 'srgb' }); let err = null, k = 0;
  const cfg = { codec, codedWidth: tw, codedHeight: th, description: c, colorSpace: { primaries: p3 ? 'smpte432' : 'bt709', transfer: 'iec61966-2-1', matrix: 'smpte170m', fullRange: true } }; if (!window.VideoDecoder || !(await VideoDecoder.isConfigSupported(cfg)).supported) throw new Error('this computer cannot open HEIC photos');
  const dec = new VideoDecoder({ output: f => { const i = f.timestamp; g.drawImage(f, i % cols * tw, Math.floor(i / cols) * th, tw, th); f.close(); k++; }, error: e => err = e }); dec.configure(cfg);
  tiles.forEach((id, i) => dec.decode(new EncodedVideoChunk({ type: 'key', timestamp: i, data: bytes(id) }))); await dec.flush().catch(e => err = err || e); if (dec.state !== 'closed') dec.close(); if (err || k < tiles.length) throw err || new Error('the photo is damaged');
  // turn and mirror, in the order the phone wrote them
  let out = cv; for (const b of own[main] || []) { if (!b || (b.t !== 'irot' && b.t !== 'imir')) continue; const a = b.t === 'irot' ? U[b.a] & 3 : 0, q = document.createElement('canvas'), odd = a % 2; q.width = odd ? out.height : out.width; q.height = odd ? out.width : out.height; const x = q.getContext('2d'); x.translate(q.width / 2, q.height / 2); if (b.t === 'irot') x.rotate(-a * Math.PI / 2); else if (U[b.a] & 1) x.scale(-1, 1); else x.scale(1, -1); x.drawImage(out, -out.width / 2, -out.height / 2); out = q; }
  const blob = await new Promise(r => out.toBlob(r, 'image/jpeg', .93)); return new File([blob], file.name.replace(/\.(heic|heif)$/i, '') + '.jpg', { type: 'image/jpeg', lastModified: file.lastModified });
};
A.heicFiles = async files => {
  const out = []; let bad = 0, told = 0; for (const f of files) { if (!isHeic(f)) { out.push(f); continue; } if (!told++) A.emit('toast', 'Opening your iPhone photos…'); try { out.push(await A.heicToJpeg(f)); } catch (e) { console.warn('heic', f.name, e); bad++; } }
  if (bad) A.emit('toast', `${bad} iPhone photo${bad > 1 ? 's' : ''} could not be opened. In Photos on your Mac use File, Export, JPEG, then add that one.`); return out;
};
})();
