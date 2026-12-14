# Kinet

Kinet is a motion editor for animated image showcases. Drop in your images, pick a template, tune the motion, and export a video, all in the browser. There's no account, no backend and no upload: your images and projects stay on your machine.

Built with React, Vite and Three.js.

## Features

- **60 animated templates** in nine groups: 3D & perspective, multiscene, isometric, orbit, carousel & flow, grid, spotlight & focus, reveal & wipe, and stack & scatter. Each has its own motion, and every preview is rendered live from the project rather than played from a recording.
- **Live editing**: play, pause, restart and scrub; change duration and frame ratio (16:9, 4:3, 1:1, 4:5, 3:4, 9:16); per-template controls for size, spacing, tilt, depth and more.
- **Your media**: upload one image or many at once, reorder by dragging, replace a card by double-clicking it, and change how many slots a template uses. Large images are re-encoded to WebP on import.
- **Styling**: corner radius, card ratio, shadows, solid, gradient or image backgrounds, plus text and a logo overlay.
- **Projects**: undo/redo, autosave, a project library with rename, duplicate and delete, and `.kinet.json` backup files you can import again.
- **Video export**: MP4 or WebM at 720p, 1080p, 2K or 4K, 30 or 60 fps, with one to four loops. Export renders each frame at an exact timestamp, so the result doesn't depend on how fast your machine plays the preview.

## Run locally

```sh
npm install
npm run dev
```

Open the address Vite prints.

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Build the production site into `dist/` |
| `npm run preview` | Serve the production build at `/kinet/` |
| `npm test` | Run the engine tests (motion, rendering, controls, project files, export settings) |

## Deployment

Every push to `main` builds the site and publishes it to GitHub Pages through `.github/workflows/deploy.yml`. The site is served from `/kinet/`, which `vite.config.js` sets as the base path for builds.

## How it works

- **Rendering**: 10 depth-based templates render with Three.js (real meshes, a perspective camera and depth testing); the other 50 use Canvas 2D. Three.js is only loaded when a 3D template is first shown. The stage, gallery previews and exports all share the same renderer, so what you see is what you export.
- **Export**: Kinet first tries the browser's built-in WebCodecs encoder (H.264 for MP4, VP9 or VP8 for WebM). If that isn't available, it falls back to FFmpeg compiled to WebAssembly, which is slower and downloads about 30 MB the first time.
- **Storage**: projects are saved in your browser (IndexedDB) with a 100 MiB library limit; see `PROJECT_STORAGE.md`. Saved projects belong to that browser, so use a `.kinet.json` backup to move a project elsewhere. Only import backup files you trust.

## Project structure

- `src/App.jsx`: project state, history, playback clock, saving and file handling.
- `src/components/`: header, template gallery, stage, properties panel, timeline and dialogs.
- `src/engine/model.js`: template registry, defaults, project validation and migrations.
- `src/engine/motion/`: per-template motion, as pure functions of time and settings.
- `src/engine/renderer.js`: Canvas 2D rendering, image cropping and reveal masks.
- `src/engine/threeRenderer.js`, `layout3d.js`, `renderEngine.js`: the Three.js renderer and the switch between 2D and 3D.
- `src/engine/thumbnailScheduler.js`: animates the gallery previews that are on screen, at up to 24 fps.
- `src/engine/export.js`, `nativeExport.js`, `renderVideo.js`, `loadEncoder.js`: video export (WebCodecs first, FFmpeg fallback).
- `src/engine/controls.js`: control labels, ranges and limits per template.
- `src/engine/projectLibrary.js`, `mediaImport.js`: the project library and image import.
- `src/styles/`: styles and design tokens.

## Browser support

Kinet needs a recent desktop browser with WebGL for the 3D templates. Unsupported browsers show a message instead of a fallback. Desktop is the priority; small screens get collapsible Templates and Properties drawers.

## License

[MIT](LICENSE): use, change and share it however you like.

Kinet includes third-party software under other licences, notably the FFmpeg fallback encoder (GPL-2.0-or-later) and Mediabunny (MPL-2.0). See [third-party notices](public/third-party-notices.txt); the same file is served with the site at `/third-party-notices.txt`.
