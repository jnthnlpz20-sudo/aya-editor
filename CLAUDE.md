# Aya Editor — notes for Claude Code

A browser video editor for Aya (TikTok creator @mariahrvrlpz, 13" MacBook Air M5, Chrome). Goal: she never has to edit by hand. Built by Jonathan (senior video editor, writes in Taglish) with Claude.

## Talk
- To Jonathan: Taglish, short, plain words. He's not a programmer; explain results, not code.
- Everything Aya sees (app text, toasts, guides, her Claude's replies): **English**, short and simple. On-screen video text stays in her video's language.

## How it runs
- Static site on GitHub Pages (this repo, `main` → Actions `pages.yml`). Installable PWA (`manifest.webmanifest`, network-first `sw.js`). No build step, no server.
- Local test: `python3 -m http.server 8765` in the repo, open `http://localhost:8765/` in Chrome.
- Engines are self-hosted in `lib/` (Transformers.js + Whisper large-v3 turbo in `asr-worker.js`, Tesseract OCR, MediaPipe selfie segmentation, fonts). Don't switch to CDNs.

## Code map (`js/`, plain scripts sharing `window.A`)
- `core.js` — project model (`A.P`, saved as `project.json`), timeline math, undo, `A.normalize` (validates files Claude edits).
- `render.js` — caption/text looks (`A.STY`, incl. `copied`/`copiedHook` from `settings.capCustom/hookCustom`), animations, color filters (`match` grade), person cut-out, SFX synth, audio graph, player + MediaRecorder export.
- Captions: `A.transcribeClip` (media.js) cuts the clip into 18–28 s pieces, retries a piece where Whisper got stuck on one word (`A.stuck`), then `A.wordTimes` asks `asr-worker.js` + `js/ctc.js` (wav2vec2, Apache-2.0, ~90 MB, downloaded once) when each word is said (`raw[i].wt`) and drops lines that do not fit the sound. `align.js` is the fallback and is used for older projects.
- `align.js` — caption timing. `A.alignWords(raw, pcm, dur)` lays the words of each Whisper sentence over the sound (Whisper's own sentence start can be seconds early). Captions keep `w` (word starts, seconds after the caption start) and `wd` (length it was made for); `A.syncOld` fixes older projects once (`clip.sync`).
- `sound.js` + `lib/rnnoise/` — noise cleaner (worklet in preview, `A.denoise` in export) and music ducking (`A.talkLine`, `A.duckAt`).
- Use `A.cutSpeed(cut)`, never `A.speed()`, for time inside a cut. A freeze is a cut of `A.FRZ` clip seconds shown for `cut.freeze` seconds.
- `trans.js` — `A.TRANS` (78 transitions, `f: (g, a, b, p, w, h)`), `A.transAt(t)`, `A.otherOf`. `cut.trans` plays half before and half after the start of that cut; total length never changes. The second picture is a frozen frame: in preview it comes from the clip's second player (`A.altOf`), in export from `reader.still`.
- `looks.js` — the picture engine (WebGL2): `A.LOOKS` (88 color filters, our own values), `A.ADJ` sliders, `A.gradeColor` → a 33³ color table, `A.grade(g, …)`, `A.effect(g, …)`, `A.drawFx`. No WebGL2 = simple CSS colors and no effects. The old bright/warm/cool/match on the whole video still use the canvas filter, so old projects look the same.
- `effects.js` — `A.EFFECTS` (108; `s` = shader line, `o` = 2D drawing), `+ Filter` / `+ Effect`, their inspector, `A.colorPanel` (whole video: `settings.color`, `colorAmt`, `colorAdj`), own presets (localStorage `looks`). Layers `type: 'filter' | 'effect'` draw after media and before text, or after text with `top`.
- Keyframes: `keys` on cuts (t = clip seconds) and layers (t = seconds after its start). Read with `A.keyAt` / `A.layerAt` / `A.viewOf`; write with `A.setVal` so a moving value lands on a key.
- `A.hiDpi(g, K)` scales blur and shadows for the 4K export (`settings.expRes`, `expFps`).
- `styles.js` — fonts (`A.FONTS`), word movements (`A.MOVES`), extra looks added to `A.STY`, `A.fxStyled`. Everything is a function of time, so preview = export. Blur and glow are drawn small (`soft`) to stay fast.
- `stickers.js` — `A.STICKERS`, our own drawings (layers of type `sticker`).
- `moves.js` — more movements that paint the whole caption (`fx: c => …`; layout `c` is built in `A.fxStyled`). Loads after `stickers.js` (uses `A.stickerKit`). Group `out` plays in the last 0.65 s.
- `export.js` — `A.exportVideo`: fast export with `lib/mediabunny` + WebCodecs, sound mixed offline (`A.mixdown`); falls back to the MediaRecorder export in `render.js`.
- Sound of a text (`textsfx.js`): `layer.sfx` auto | name | none. Worked out by `A.textSounds()`, never stored in `A.P.sfx`; play and export use `A.sfxAll()`.
- Layers follow cuts: take `A.anchors()` before changing cuts or speed, then call `A.follow(an)` (core.js).
- `pick.js` — picker dialog (search, favorites) and drag/resize/rotate on the video.
- `extras.js` — video/photo layers (`layers[].type === 'media'`) and extra audio tracks (`P.audios`); files in the folder's `extras/`.
- `layers.js` — unlinked sound (`A.detach` / `A.attach`: an item of `P.audios` with `src` = clip id, `cut` = link key, `speed`; its cuts keep `snd` = the key and `vol` 0), fades (`cuts[].sIn/sOut`, `audios/layers.fadeIn/fadeOut`, `audio.fadeIn/fadeOut`), empty layers (`P.spare` = {v, a} counts, `A.addLayerRow`, `A.spareRows`, `A.useSpare`), `A.dropRow` (which row a file lands on). Video/photo layers have their own rows right above Video; sounds keep their row in `audios[].lane`. Rows must not move during a drag: the new row is applied on release (`land` in timeline.js). Get a file with `A.fileOf(item)`, never `A.xfiles[item.file]`. Never put a `clip` key on an audio item (that is how cuts are recognised). Pass the cuts you change to `A.anchors([...])` so their unlinked sound stays.
- `media.js` — clips, audio analysis, auto edit, remove retakes, captions worker, music.
- `folder.js` — File System Access folder, autosave, watches `project.json` for Claude's edits, Send to AI.
  Auto save: `jot` (localStorage `unsaved.<id>`, at once) → `write` (project.json, under a second) → versions. A video without a folder lives in browser storage (OPFS `projects/<id>`, `F.private`); use `F.real()` when a real folder is needed. `F.unload` clears everything of the open video before another one opens.
- `projects.js` — Projects window: list of all videos and older versions (IndexedDB `aya-projects`; last 25 per video), rename, find older projects, save to a folder. Removing a folder project never touches its files.
- `timeline.js` — timeline rows, drag/trim, multi-select, inspector.
- v3.0.0 layout: `shell.js` (left tabs `A.showTab(tab, sub)`, right tabs `A.showRight`, menus, dialogs `A.openDlg`), `icons.js`, `lanes.js` (thumbnails, waveforms, hide/lock/mute rows, snapping, markers, drag from the library, voice-over), `diff.js` (what changed between two versions).
- `lock.js` — only Aya or the AI edits at a time. `A.locked` while `request.wait` is on or the plugin's `ai/working.json` is fresh (30 min); every edit goes through `A.lockPass`. Also one window per project (`#cover`, Use it here) and `A.peek` (See before).
- `bridge.js` + `connector/src` — the Claude connector. The `.mcpb` runs a small MCP server (4 tools) and a local port 127.0.0.1:47831 that the page long-polls (only our own page addresses are let in). `A.applyAI(P, changes)` works on a copy, all or nothing; `aya_edit` writes project.json as `updatedBy:'claude'` so lock, See before, Undo and Wrap up work as always. After a change in `connector/src`: bump both versions there and run `connector/build.sh`. A new field that Claude should know: add it to `HOWV`/`HOWC` in bridge.js. No private info in the connector (public repo).
- `chat.js` — My plan and AI chat, kept in `ai/chat.json` (not in the project, so undo never erases it). `A.askAI` writes AI_REQUEST.md, clip sheets and learnings; Claude answers in `P.answer`. `A.claudeLink` (lock.js) opens `claude://cowork/new?q=&folder=`; Aya pastes the folder's place once (localStorage `paths`).
- `learn.js` — Wrap up and My learnings (localStorage `learn`, `ai/learnings.md`). Two videos, or written by Aya = rule.
- `keys.js` — `A.ACT` (everything a key can do) and three key sets; Aya's changes in localStorage `keys`.
- `carousel.js` — `P.kind === 'carousel'`: `P.pages`, `P.car`, `A.PSTYLES`, `A.drawPage` (preview = export), `A.exportPages` (1080×1920 JPGs). `pagekinds.js` — the four styles with `kind` (scrap, check, time, review): own layout per first/middle/last page, `A.kindPage`, `A.pageTime`, `A.pageReview`; loads before carousel.js. `heic.js` — iPhone photos to JPG with WebCodecs, no library.
- `ui.js` — settings, presets, export, Premiere XML (`A.buildXml`), inspo copier (`A.copyStyle`), updates (.ayapack), ✓ Check (`A.checkEdit`), Cover.

## Rules
- `project.json` is also edited by Aya's Claude (plugin skill aya-ai-editor). Keep the schema backward compatible; any new field needs a default in `A.normalize` and a line in the plugin's `project-schema.md`.
- Never move, rename or delete Aya's video files. The app only writes `project.json`, `exports/`, `ai/`, `extras/`.
- No passwords, keys or tokens anywhere. Never sign in to Aya's TikTok or accounts.
- Every release: bump `A.VERSION` + add a plain-English line to `A.CHANGES` (ui.js), `version.json`, `CACHE` in `sw.js`, and every `?v=` in `index.html` and `asr-worker.js` (without it, browsers mix old and new files after an update). Then commit and push; her app updates itself.
- Templates/checklist/inspo updates for Aya go as a `.ayapack` file: `python3 tools/make_pack.py` (see `tools/packs/aya-starter.json`).
- Check before push: `node --check js/*.js`, open the app, run Make my edit on a real clip, play, export, open the export.

## Aya's Claude plugin (aya-studio)
Not in this repo (public repo; the plugin has Aya's private channel facts). Its source is the `aya-studio.plugin` file (a zip): unzip it to `../aya-studio-plugin/`, edit, bump `.claude-plugin/plugin.json` version, zip it again, and Jonathan sends it to Aya (Claude → Plugins → upload).

## Still to test on the real Mac
MP4 export (Chrome on Mac should give H.264/AAC MP4), upload to TikTok, caption and retake speed on the M5, voice notes (mic), video/audio layers playback and export, plugin install on Aya's Claude Pro.
