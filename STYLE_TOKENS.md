# Kinet design system

The application keeps two CSS files: `src/styles/tokens.css` and `src/styles/styles.css`.

## Architecture

`tokens.css` contains ordered foundations (palette, spacing, type, shape and motion), semantic roles (surface, text, border, feedback and actions), and shared density/layout decisions. Components consume semantic roles. Spacing primitives remain appropriate for local layout. Do not add a component token simply to rename an existing role.

`styles.css` holds typography, base elements, layout, component rules and responsive treatment. No styling framework or component stylesheet hierarchy is required.

Shared React parts are `Button.jsx` and `UI.jsx` (PanelHeading, AccordionHeading, Field, SelectableCard). They preserve native buttons/labels and existing event handlers. Feature components continue to own application state, uploads, selection, slider validation and drag/drop. IconButton uses the same Button component. Button variants are tertiary (quiet), secondary, strong and primary; feature classes provide layout only where possible. Each screen has one primary (brand blue) button for its main action; strong (solid near-black) is for a section's own main control, such as Play, so it doesn't compete with it.

## Interaction contract

- Default: neutral surfaces and borders.
- Hover: subtle neutral surface or black accordion text; no accordion background.
- Selected: black border and default white surface, taking precedence over hover.
- Keyboard focus: gray ring. Pointer interaction suppresses ordinary focus rings.
- Numeric editing: the value box turns white with a gray inset ring, even after pointer focus. Sliders are fills only (no outlines); keyboard focus rings the thumb.
- Dragging: dimmed source, black insertion line and animated gap. Reduced motion disables transitions.
- Invalid: error treatment and existing explanatory text.
- Disabled: subdued controls with native disabled semantics.
- Stage selection: objects selected on the preview itself (the logo) get a blue `--stage-selection` bounding box, corner handles and snap guides, so they read against any composition. While the logo moves, its margin edge shows as a red `--stage-margin` outline. Panel selection stays black.
- Brand: blue (`--action-primary`, brand 500) marks primary buttons only. Controls that are "on" (slider fills, switches, checkboxes, selected pills, drag insertion lines) use the neutral `--control-active`. Document artwork colors remain independent.

## Density and typography

Desktop control sizes are 24px small, 28px default and 32px comfortable. Full-width panel action buttons (Add logo, Upload images, Clear images, Reset all template settings) are 40px (`--button-height-panel`). Touch targets use 44px through centralized density overrides for narrow screens and coarse pointers. Compact property rows retain the approved 10px gap; slider controls add 8px to it (18px between sliders) and keep a tight 2px between their label/value row and the track. Media/template cards have intrinsic content height rather than a forced button height.

Normal spacing follows a 4px rhythm. 1px/2px allowances are optical adjustments; 10px is an intentional compact row exception. Panel heading/content padding and scrollbar insets have separate shared roles. Rounded controls/cards use 8px; canvas 12px; panels 16px.

Typography classes define family, size, weight, line height and tracking together. Numeric editors use tabular figures. Mobile numeric text remains larger. The type scale is six sizes: 11, 12, 13, 16, 20 and 24px. Nothing is smaller than 11px. Panel titles share the 13px body size and stand out by weight; within the compact UI, hierarchy comes from weight and colour rather than one-pixel size steps.

## Colour

Following Refactoring UI, every shade is defined up front in `tokens.css`; never derive one with `color-mix()` (the only exception is the translucent banner-button hover). Scales run 100 (lightest, tinted backgrounds) to 900 (darkest, text), with 500 as the base that works as a button background. Saturation rises toward the light and dark ends.

| Scale | Shades | Use |
|---|---|---|
| `neutral` | 0, 50–900 | Cool greys (~218°), no true black. Almost everything. |
| `brand` | 100–900 | Blue matched to the landing site (500 `#1668f2`, 600 `#0e58d4`, 100 `#eaf2ff`). Primary buttons. |
| `red`, `amber`, `green` | 100, 300, 500, 700, 900 | Danger, warning, success. Light shade for backgrounds, dark shade for text on them. |
| `pink` | 100, 400, 500 | Favourite hearts. |

Unused shades are expected and the token audit allows them; add a new shade only when no existing one works. Key contrasts on white: secondary text (neutral 600) 5.7:1, brand 500 button 4.9:1. Warning text on its background (amber 900 on 100) is 7:1.

## Borders and elevation

Borders are used where they carry meaning or help a dense panel scan, not by default:

- Properties sections are split by a quiet `--border-subtle` line.
- Selection, focus and invalid states keep their rings.
- Fields (inputs, selects, search) are filled with `--surface-control` and show a border only on focus or error. On the grey page they are white instead.
- Cards on the grey page (templates, projects) have no border; they lift with `--shadow-canvas` on hover.
- Floating surfaces (menus, tooltips, colour picker, toasts, notices) use `--shadow-popover`, whose faint ring stands in for a border.

## Breakpoints

CSS can't read custom properties inside media queries, so these widths are typed in each rule. Use only these:

| Tier | Query | What changes |
|---|---|---|
| Tablet | `(max-width: 1024px)` | Editor side panels become overlays opened from the bottom bar, with a close button |
| Phone | `(max-width: 760px)` (inverse `min-width: 761px`) | Mobile layouts: editor compact top bar, home sidebar as tabs, floating project actions, 2-column template grid |
| Small phone | `(max-width: 480px)` | Tighter stage, transport, bottom bar and dialog spacing |
| Touch | `(pointer: coarse)` | Touch-size controls; keyboard hints hidden (also on phones) |
| Wide | `(min-width: 1700px)` | Roomier editor layout |

Card grids fit themselves (`auto-fill` with a minimum card width) instead of adding breakpoints; the home template grid tops out at 5 per row.

## Runtime values and exceptions

Slider `--control-progress` (0–1) belongs to the component and is set from live state; the track fill ends at the thumb's centre. Selected cards on the canvas are not outlined, so the canvas has no selection colour. Artwork palettes, geometry, responsive breakpoints, aspect ratios, intrinsic text widths, drag pointer coordinates and animation content are not UI theme tokens.

## Maintenance

Use existing semantic roles before creating new ones. Change shared components when behavior must remain consistent across features. Avoid generic hover overrides that accidentally recolor specialized buttons. Keep selection and keyboard/editing focus distinct.

This migration was implemented without running tests, builds, token audits or browser checks, at the user's request. Earlier verification records describe earlier versions; they do not validate this migration.
