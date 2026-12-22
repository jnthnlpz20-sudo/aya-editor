# Aya Editor

TikTok auto editor that runs in Chrome and installs as an app (Install app button, top right).

- One folder per video: drop the clips in, **Open video folder**, **Make my edit**.
- Cuts dead air, Taglish captions (Whisper large-v3 turbo, runs on the Mac), hook/end text, cards, text behind the person, sound effects, music, normalize loudness.
- Layered timeline: every graphic on its own layer, multi-select trim, group (⌘G), copy/paste/duplicate, undo.
- My plan, AI chat or notes → **Send** → Aya's Claude makes the change through the *Aya Editor connector* (`connector/aya-editor.mcpb`, installed once in the Claude app), or in the folder with the *Aya Studio* plugin. The app updates by itself.
- Carousels: text and photos in, one 1080×1920 JPG per page out.
- Wrap up saves what the AI editor should remember. Editable keyboard shortcuts.
- Export MP4 1080×1920 into the folder, or XML + SRT for Premiere / DaVinci.

Files: `index.html`, `js/` (core, render, media, folder, timeline, ui), `asr-worker.js` (captions), `lib/` (Transformers.js 3.8.1 + ONNX Runtime, Tesseract.js 5, MediaPipe Selfie Segmentation, OFL fonts), `sw.js` + `manifest.webmanifest` (install/offline).
Version 3.0.0 — 2026-12-22.
