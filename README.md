# Kinet motion editor

Kinet is a modular React + Vite + Three.js motion editor for animated image showcases. Runs entirely in the browser; no login, API keys, or backend required.

## Run locally

```sh
npm install
npm run dev
```

Open the local address printed by Vite. `npm run build` produces the production bundle in `dist`; `npm run preview` serves it. `npm test` runs the engine tests (motion, rendering, controls, project validation and export settings) with Node's built-in test runner. `export-qa.html` is a small manual page for checking local video export.

## Inspected structure and behavior

Kinet uses a light header, a two-column grouped template gallery, a central animated preview with a dotted workspace, and a separately scrolling property inspector. Rounded white panels sit on a gray workspace. Inter typography, black controls, and pink accents provide the visual hierarchy. Playback supports play/pause, restart and seeking. Keyframing is disabled. Narrow layouts retain the Templates and Properties drawers.

The original appears to be a client-side application with a time-driven canvas or GPU rendering surface and template-specific parameter schemas. This is an inference from observed behavior, not a claim about its private implementation.

## Implemented

- All 63 observed template names, grouped as in the reference, each dispatched to an explicit, independently authored motion implementation. Each preview is rendered from project state rather than prerecorded video.
- Live canvas animation, pause/play, restart, scrubbing, duration changes and frame aspect ratios.
- Canvas selection, composition dragging and keyboard positioning; double-click a card to upload an image.
- Image uploads (including multiple files), slot count changes, drag reordering, accessible move-up controls and removal.
- Appearance sliders, background colour/gradient/image, card aspect ratio, shadows, text and logo.
- Template-driven motion with playback and seeking; keyframe editing and evaluation are disabled.
- Undo/redo, light-only UI, browser autosave, JSON backup/import and new projects.
- A local project library page with multiple projects, rename, duplicate, delete and composition thumbnails, stored in IndexedDB with a 100 MiB cap (see `PROJECT_STORAGE.md`).
- Bulk image upload with storage-limit checks and a report of skipped or failed files.
- MP4 and WebM video export at 720p, 1080p, 2K or 4K, 30 or 60 fps, and one to four loops, with progress and cancellation. Export settings are remembered between sessions.
- Responsive side drawers, keyboard shortcuts, native focus-trapped dialogs and reduced-motion startup.

## Practical differences

The template motions are approximations rather than reverse-engineered algorithms. All 63 templates now have distinct motion outputs; small math and geometry helpers are shared. See `MOTION_REFERENCE.md` for the implementation scope and fidelity limits. Depth-based templates now use actual Three.js meshes, a perspective camera, GPU depth testing, rounded card masks, and sRGB image textures. 45 templates use Three.js; 18 planar layouts and reveal masks use Canvas 2D. Sample artwork is generated procedurally. No account/cloud sync, video uploads, audio, GIF encoding or proprietary export pipeline is included. Video export renders each frame at a fixed timestamp rather than recording in real time, so output does not depend on playback speed. It first tries the browser's native WebCodecs encoder through mediabunny (H.264 for MP4, VP9 or VP8 for WebM, hardware-accelerated where available). If native encoding is unavailable or fails, it falls back to FFmpeg compiled to WebAssembly (libx264 at CRF 18 for MP4, libvpx for WebM), which encodes in small batches and joins the segments. The FFmpeg fallback is slower. Images are stored as data URLs inside the project; the 100 MiB library cap or browser quota can block a save, in which case the previous saved version is kept and JSON backup remains available. Imported projects should be treated as trusted local files.

## Architecture

- `src/App.jsx`: project state, history, playback clock, persistence and file workflows.
- `src/components/`: header composition, gallery, stage, inspector, timeline and dialogs.
- `src/engine/model.js`: template registry, defaults, project validation and interpolation.
- `src/engine/renderer.js`: original sample artwork, image cropping, reveal masks and deterministic canvas rendering.
- `src/engine/motion/`: per-template motion registry, pure time-based choreography, easing and composition helpers.
- `src/engine/export.js`: video export entry point; tries native encoding, then falls back to FFmpeg.
- `src/engine/nativeExport.js`: WebCodecs encoding through mediabunny.
- `src/engine/renderVideo.js`, `loadEncoder.js`: FFmpeg.wasm fallback encoder (worker files in `public/assets/encoder/`).
- `src/engine/exportSettings.js`: export formats, resolutions, frame rates, dimensions and bitrate estimates.
- `src/engine/projectLibrary.js`: IndexedDB project library and storage limit.
- `src/engine/mediaImport.js`: single and bulk image import.
- `src/engine/controls.js`: control labels, ranges and limits per template.
- `src/styles/styles.css`: editor styles, shared typography, layout and responsive drawers.

Sample artwork is generated locally. No third-party reference editor source code or assets are bundled.

## Three.js rendering and live gallery previews

The renderer is lazy-loaded. All 3D scenes, exported frames and visible gallery cards share one WebGL context and a bounded texture cache. The finished WebGL frame is composited into a 2D output canvas with the existing background, text and logo, keeping video export consistent with the preview. Flat templates bypass Three.js. Camera orbit controls and additional lighting effects have not been added.

- `layout3d.js` computes deterministic world-space transforms from the playhead and interpolated settings.
- `threeRenderer.js` owns the camera, scene, rounded card materials, depth testing, texture lifecycle and raycast selection.
- `renderEngine.js` selects Three.js or Canvas 2D consistently for the stage, thumbnails and exports.
- `thumbnailScheduler.js` animates visible cards at up to 24 fps, independently of stage playback; offscreen cards and hidden tabs pause. Reduced-motion preferences use static previews.

Desktop previews use a 1920px longest edge. Desktop quality is prioritized; dedicated mobile GPU tuning remains deferred. Three.js requires WebGL support; unsupported browsers show a message rather than silently substituting simulated 3D. Existing project files and browser saves remain compatible.
