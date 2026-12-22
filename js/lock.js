/* Aya Editor — one editor at a time.
   1. While the AI is editing (A.P.request.wait, or ai/working.json from the plugin) nothing else can change the project: A.locked.
   2. A project is open for editing in one browser window only (navigator.locks): F.away = this window only looks. */
(() => {
const A = window.A, $ = A.$, F = A.folder, ban = $('banner');

/* ---------- the AI is editing ---------- */
const OFF = ['bCheck', 'bWrap', 'bExpMenu'];
const inert = on => { [$('left'), document.querySelector('.tbar'), $('insp'), $('chatF')].forEach(e => e.inert = on); if (A.carInert) A.carInert(on); OFF.forEach(i => $(i).inert = on); $('projName').style.pointerEvents = on ? 'none' : ''; document.body.classList.toggle('locked', on); $('stage').classList.toggle('lk', on); };
const show = () => {
  const w = F.working, peek = A.peeking; ban.hidden = !A.locked; const host = A.P.kind === 'carousel' ? $('vCar') : $('stage'); if (ban.parentNode !== host) host.prepend(ban); if (!A.locked) return;
  const key = peek ? 'peek' : w ? 'w' + (w.what || '') : 's'; if (ban.dataset.k === key) return; ban.dataset.k = key;
  ban.innerHTML = peek ? '<div><b>This is how it was before the AI changed it</b>You can play it. Nothing is saved while you look.</div><button data-b="back">Back to the new one</button>'
    : `<div><b>${w ? 'AI is editing your ' + (A.P.kind === 'carousel' ? 'carousel' : 'video') : 'Your request is with Claude'}</b>${w ? (w.what ? A.esc(String(w.what).slice(0, 90)) + '. ' : '') + 'You can play it. Editing is paused until it is done.' : (A.claudeOn() ? 'Press Enter in Claude to start.' : 'In Claude, allow the folder and press Enter to start.') + ' Editing is paused until it is done.'}</div><button data-b="open">Open Claude</button><button data-b="stop">Cancel</button>`;
};
A.lockNow = () => { A.lockCopy = JSON.stringify(A.P); if (!A.locked) { A.locked = true; inert(true); $('noteBox').classList.remove('on'); A.renderTimeline(); } show(); };
A.unlock = () => { if (!A.locked) return; A.locked = false; A.lockCopy = ''; inert(false); show(); delete ban.dataset.k; A.renderTimeline(); A.renderInspector(); A.emit('unlocked'); if (F.dir && !F.opening) F.save(true); };
const judge = () => { if (A.peeking) return; if (F.dir && ((A.P.request && A.P.request.wait) || F.working)) A.lockNow(); else A.unlock(); };
A.judgeLock = judge;
/* the plugin writes ai/working.json when it starts and {done:true} when it ends, so talking straight to Claude locks the app too */
A.on('tick', async () => {
  let w = null; if (F.real()) try { const d = await F.dir.getDirectoryHandle('ai'), r = await F.readText('working.json', d); if (r) { const j = JSON.parse(r.text), at = +new Date(j.at) || r.mod; if (!j.done && Date.now() - at < 30 * 60000 && at > (F.stopAt || 0)) w = j; } } catch (e) {}
  F.working = w; judge();
});
A.on('project', () => { F.working = null; judge(); }); A.on('sent', judge); A.on('claude', () => { judge(); });
A.on('blocked', () => A.emit('toast', 'The AI is editing. Wait until it is done, or press Cancel.'));
A.claudeMsg = () => `Aya AI Editor: ${A.P.request && A.P.request.kind === 'learn' ? 'look at how I edited and find what you can learn, in' : A.P.request && A.P.request.text ? 'do my request in' : 'do my notes in'} "${F.name}"`;
/* Claude opens with the message typed and the video folder attached. Chrome never tells a page where a folder is,
   so Aya pastes its place once; a folder beside a known one is found by its name. Claude always asks to allow the folder. */
const clean = p => String(p || '').trim().replace(/^['"]|['"]$/g, '').replace(/\/+$/, ''), fits = p => /^\/(Users|Volumes)\/.+/.test(p) && p.split('/').pop().normalize() === F.name.normalize();
A.folderPath = () => { if (!F.real()) return null; const P = A.store.get('paths', {}), p = P[F.id]; if (p && fits(p)) return { path: p, sure: true }; return P._up ? { path: P._up + '/' + F.name, sure: false } : null; };
A.setFolderPath = p => { p = clean(p); if (!fits(p)) return false; A.store.set('paths', { ...A.store.get('paths', {}), [F.id]: p, _up: p.slice(0, p.lastIndexOf('/')) }); return true; };
A.claudeLink = () => { const p = A.folderPath(); return p ? `claude://cowork/new?q=${encodeURIComponent(A.claudeMsg())}&folder=${encodeURIComponent(p.path)}` : `claude://cowork/new?q=${encodeURIComponent(A.claudeMsg())}`; };
A.goTo = url => { const a = document.createElement('a'); a.href = url; a.click(); };
A.openClaude = () => { if (A.claudeOn()) { A.tellClaude(A.claudeMsg() + ' (use the Aya Editor connector)'); return; } if (!A.folderPath()) { A.showSend(); return; } A.goTo(A.claudeLink()); A.emit('toast', 'Claude is opening. Allow the folder, then press Enter.'); };
A.cancelAI = async () => {
  const r = A.P.request; F.stopAt = Date.now(); F.working = null; A.lockPass = true;
  try { A.P.request = { ...(r || { id: A.uid() }), wait: false, cancelled: true }; A.P.notes.forEach(n => { if (n.status === 'sent' && r?.notes?.includes(n.id)) n.status = 'open'; }); A.changed('cancel AI'); if (F.real()) try { const d = await F.sub('ai'); await F.writeFile('working.json', JSON.stringify({ done: true, cancelled: true, at: new Date().toISOString() }), d); } catch (e) {} await F.save(true); } finally { A.lockPass = false; }
  A.unlock(); A.emit('cancelled', r); A.emit('toast', 'Canceled. You can edit again.');
};
ban.addEventListener('click', e => { const b = e.target.dataset.b; if (b === 'open') A.openClaude(); if (b === 'stop') A.cancelAI(); if (b === 'back') A.peek(null); });

/* look at an older state without changing anything */
let real = null;
A.peek = async text => {
  if (A.state.busy) { A.stop(); await new Promise(r => setTimeout(r, 150)); }
  if (text) { if (A.locked) return; await F.flush(); real = A.P; A.peeking = true; A.lockPass = true; A.P = A.normalize({ ...JSON.parse(text), id: real.id }); A.sels = []; }
  else { if (!A.peeking) return; A.P = real; real = null; A.lockPass = true; }
  await F.attach(); await A.loadExtrasFromFolder(); if (text) { A.emit('change', 'peek'); A.lockPass = false; A.lockNow(); } else { A.peeking = false; A.lockPass = false; A.unlock(); A.emit('change', 'peek'); judge(); } A.syncSettingsUI(); A.setGains(); A.redraw();
};

/* while locked: no dropping, pasting or dragging on the video */
const no = e => { if (!A.locked) return; e.preventDefault(); e.stopPropagation(); if (e.type !== 'pointerdown' && e.type !== 'dragover') A.emit('blocked'); };
['drop', 'paste', 'cut'].forEach(t => addEventListener(t, no, true)); ['cv', 'boxH'].forEach(i => $(i).addEventListener('pointerdown', no, true));

/* ---------- one window per project ---------- */
let own = null; const bc = 'BroadcastChannel' in window ? new BroadcastChannel('aya-editor') : null, cov = $('cover');
A.unclaim = () => { if (own) { const o = own; own = null; o.free(); } cov.hidden = true; };
A.claim = async (id, steal) => {
  if (own && own.id === id) return true; A.unclaim(); if (!navigator.locks) return true;
  return new Promise(res => { const o = { id, free: () => {} };
    navigator.locks.request('aya-project-' + id, steal ? { steal: true } : { ifAvailable: true }, l => { if (!l) { res(false); return; } own = o; res(true); return new Promise(r => o.free = r); })
      .catch(() => { if (own === o) { own = null; if (F.id === id) { F.away = true; if (A.state.busy) A.stop(); A.emit('away', 'moved'); } } res(false); }); });
};
if (bc) bc.onmessage = async e => { const m = e.data || {}; if (m.flush && own && own.id === m.flush) { if (A.peeking) await A.peek(null); await F.flush(); bc.postMessage({ flushed: m.flush }); } if (m.flushed && waiting) waiting(m.flushed); };
let waiting = null;
A.on('away', why => {
  cov.hidden = false; cov.innerHTML = `<div><h2>${why === 'moved' ? 'You are now editing this in another window' : 'This one is already open in another window'}</h2><p class="hint" style="font-size:14px">Edit in one window only, so no work gets lost.</p><div class="row2b" style="justify-content:center"><button class="go" data-c="here">Use it here</button><button data-c="other">Open another project</button></div></div>`;
});
cov.addEventListener('click', async e => {
  const c = e.target.dataset.c; if (!c) return;
  if (c === 'other') { await F.blank(); A.showProjects(); return; }
  e.target.disabled = true; const id = F.id;
  if (bc) await Promise.race([new Promise(r => { waiting = x => x === id && r(); bc.postMessage({ flush: id }); }), new Promise(r => setTimeout(r, 2500))]); waiting = null;
  if (await A.claim(id, true)) { try { await F.open(F.dir, { id, priv: F.private }); cov.hidden = true; } catch (x) { A.emit('toast', x.message); } }
});
})();
