# Kinet visual system

The editor is light-only: rounded white panels on a neutral gray workspace, black controls, restrained pink selection/focus accents, and a rose-to-pink Export button. The dotted canvas workspace and existing panel placement are retained.

`src/styles/tokens.css` defines the palette primitives and semantic roles under `:root`. `src/styles/styles.css` imports it before defining shared typography, components and responsive layouts. There are no dark-theme overrides or theme-switching controls.

## Typography and controls

Inter is self-hosted in `public/fonts/InterVariable.woff2`, with its SIL Open Font License beside it. The font is preloaded and uses `font-display: swap`. No external font request is needed at runtime.

The reusable typography API is `.text-display`, `.text-heading`, `.text-section-title`, `.text-body`, `.text-label`, `.text-control`, `.text-caption`, and `.text-helper`. Component rules reference semantic sizes; shared font definitions reference primitive family/weight/line-height/tracking tokens.

Spacing uses a four-pixel base. Intermediate suffixes preserve needed measurements: `--space-1-25` is 5px, `--space-1-50` is 6px. Use the existing radius, border, shadow, opacity, layer, duration, easing, control-height and icon-size roles before introducing a new token.

Filled property controls keep a native range input for pointer/keyboard interaction, plus an editable number field. The computed `--control-fill` is runtime state, not a theme token. Values remain legible across the black and gray portions through difference blending. The numeric editor stays transparent while focused, preserving the same contrast treatment and position as its display state. Out-of-range values retain the existing validation and recommended-range hint; Enter commits and Escape cancels the draft.

Canvas selection tokens are passed to the 2D renderer and Three shader when Stage becomes ready. The Three selection color is specified in linear RGB. Changing those tokens requires a stage remount/reload.

## Keyframing

Keyframe controls, tracks, callbacks and help text are removed. `settingsAt` ignores keyframe data at every playhead time. Both preview and all export renderers use that resolver. Template motion, playback, seeking, duration and undo/redo still work. Legacy keyframe fields remain valid for file compatibility and are inert.

## Intentional exceptions

- Artwork palettes, fonts, card radii, shading, and template animation values in model/rendering modules are document content. They must remain independent of UI styling and export correctly.
- Responsive breakpoints, structural panel widths, aspect ratios, measured canvas dimensions, SVG path coordinates and one-off layout/effect geometry remain local. CSS media queries cannot use ordinary custom properties.
- Color-code readouts use a fixed 9ch content allowance plus tokenized padding so full hex values align regardless of their glyph widths.
- The workspace dot size/pitch, centering transforms, press scale and accessibility clipping are specific geometry rather than general spacing tokens.
- Font-face family/weight descriptors are font asset metadata; the audit excludes that block.
- Unitless zero, `none`, `inherit`, `transparent`, `auto` and `currentColor` remain CSS keywords/identities.

## Checks

Run `npm run audit:tokens`, `npm test` and `npm run build`. The token audit checks raw UI values, missing references and unused definitions. Font metadata and the document/geometry exceptions above are deliberately excluded.

Browser review covered desktop and mobile layouts, panel scroll containment, filled-slider typing and keyboard adjustment, validation and Escape recovery, template/reset interactions, and the export settings dialog. No page overflow occurred at 360, 768, 1024, 1440 and 1920 CSS pixels. The Prism driver could not run because its Playwright dependency was unavailable; the equivalent viewport sweep and visual inspection used the available browser tools.
