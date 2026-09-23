# Template defaults and scope

Default data was inspected in publicly served reference template definitions.

`src/engine/templateDefaults.json` records the extracted configuration values for all 63 templates. No source renderer implementation was copied. Slot counts, durations, card aspect presets, backgrounds and matching numeric controls are initialized from these values. Frame defaults are square, matching the reference editor’s initial project frame.

Kinet uses independently written, per-template motion implementations. Curved surfaces, staged compositions, stepped carousels, flips and reveal masks are implemented. Original-only controls such as configurable camera waypoints, custom Bézier editors, motion/direction variants and some template-specific dimensions are not yet exposed. Their reference values remain in the data. Kinet's composition Zoom still has a different meaning from the source's template-dependent zoom. Supported configuration defaults match the reference data; animation timing, geometry and scene transition thresholds remain approximations. See `MOTION_REFERENCE.md`.

Each project has one shared ordered card-media list and independent settings snapshots for templates. Selecting an unedited template initializes its defaults. Selecting an edited one restores its settings and restarts playback. Hidden media survives smaller slot counts. Reset restores only the current template's defaults, leaving the shared media and other templates untouched. Gallery previews always use defaults and solid gray samples, never saved edits or uploaded images.

Project schema version 2 adds templateStates; version 1 imports preserve the previously active template's settings and initialize other templates on first visit. Existing browser storage is migrated on load. Auto aspect uses each image's intrinsic proportions; fixed ratios center-crop without stretching. Background and logo uploads are template-local.

## Control configuration

`src/engine/controls.js` is the single resolver for control labels, units, increments, defaults, recommended slider ranges and hard limits. `sharedControls` defines shared behavior; `templateOverrides` assigns recommended ranges to named layouts. `getTemplateControls(name)` merges these with the existing reference defaults in `templateDefaults.json`. Defaults always remain reachable within the recommended slider range.

`PropertyControl.jsx` renders the slider and numeric input. Enter or blur commits a typed value; Escape discards the draft. Custom values outside the recommended slider range remain saved, with a visible hint. Invalid numeric drafts show an inline error and never change the project. The slider thumb rests at its nearest endpoint for a custom value; merely focusing or releasing it does not clamp that value.

Edits and static setting evaluation use `normalizeControlValue`; project imports validate hard limits with `assertControlValue`, including inactive template snapshots and keyframes. Imports reject invalid hard-limit values instead of silently rewriting them. Recommended ranges never constrain saved values. Keyframe data is accepted for file compatibility but ignored by preview and export; template motion still plays. Fractional imported values are preserved; step controls the editing increment.

Initial recommendations: card size 8–60 for walls, 8–50 for globes, 8–70 for grids/rings, and 8–80 for strips/flows; templates without overrides retain the shared range. These are Kinet editing recommendations, not claims about source editor limits. Numeric card size permits 1–200. Shared tilt sliders remain −90° to 90°, with numeric entry to ±180°.

## Shared project frame

The top-level `ratio` is shared across all templates. Switching or resetting a template preserves it; card ratios remain template-specific. Loading older projects discards stored template frame ratios and keeps the active project frame. New projects still start square.
