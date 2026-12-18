# Aya Auto Editor

Drag-and-drop TikTok auto editor that runs fully in the browser (Chrome on a laptop works best).

- Drop clips → auto-cuts dead air, crops to 9:16 (1080×1920), punch-in zooms
- Auto captions (Tagalog / Taglish / English) with Whisper large-v3 turbo, run on the computer itself; videos are never uploaded
- Hook text, end text, music, color looks, presets, pre-post checklist, inspo board

The caption engine (about 760 MB) downloads from Hugging Face the first time and stays cached in the browser.

Files: `index.html` (the tool), `asr-worker.js` (captions), `lib/` (Transformers.js 3.8.1 + ONNX Runtime web build).
