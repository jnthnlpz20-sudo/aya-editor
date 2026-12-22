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
- `extras.js` — video/photo layers (`layers[].type === 'media'`) and extra audio tracks (`P.audios`); files in the folder's `extras/`.
- `media.js` — clips, audio analysis, auto edit, remove retakes, captions worker, music.
- `folder.js` — File System Access folder, autosave, watches `project.json` for Claude's edits, Send to AI.
- `timeline.js` — timeline rows, drag/trim, multi-select, inspector.
- `ui.js` — settings, presets, export, Premiere XML (`A.buildXml`), inspo copier (`A.copyStyle`), updates (.ayapack), ✓ Check (`A.checkEdit`), Cover.

## Rules
- `project.json` is also edited by Aya's Claude (plugin skill aya-ai-editor). Keep the schema backward compatible; any new field needs a default in `A.normalize` and a line in the plugin's `project-schema.md`.
- Never move, rename or delete Aya's video files. The app only writes `project.json`, `exports/`, `ai/`, `extras/`.
- No passwords, keys or tokens anywhere. Never sign in to Aya's TikTok or accounts.
- Every release: bump `A.VERSION` + add a plain-English line to `A.CHANGES` (ui.js), `version.json`, and `CACHE` in `sw.js`. Then commit and push; her app updates itself.
- Templates/checklist/inspo updates for Aya go as a `.ayapack` file: `python3 tools/make_pack.py` (see `tools/packs/aya-starter.json`).
- Check before push: `node --check js/*.js`, open the app, run Make my edit on a real clip, play, export, open the export.

## Aya's Claude plugin (aya-studio)
Not in this repo (public repo; the plugin has Aya's private channel facts). Its source is the `aya-studio.plugin` file (a zip): unzip it to `../aya-studio-plugin/`, edit, bump `.claude-plugin/plugin.json` version, zip it again, and Jonathan sends it to Aya (Claude → Plugins → upload).

## Still to test on the real Mac
MP4 export (Chrome on Mac should give H.264/AAC MP4), upload to TikTok, caption and retake speed on the M5, voice notes (mic), video/audio layers playback and export, plugin install on Aya's Claude Pro.
