# Kinet design system

The application keeps two CSS files: `src/styles/tokens.css` and `src/styles/styles.css`.

## Architecture

`tokens.css` contains ordered foundations (palette, spacing, type, shape and motion), semantic roles (surface, text, border, feedback and actions), and shared density/layout decisions. Components consume semantic roles. Spacing primitives remain appropriate for local layout. Do not add a component token simply to rename an existing role.

`styles.css` holds typography, base elements, layout, component rules and responsive treatment. No styling framework or component stylesheet hierarchy is required.

Shared React parts are `Button.jsx` and `UI.jsx` (PanelHeading, AccordionHeading, Field, SelectableCard). They preserve native buttons/labels and existing event handlers. Feature components continue to own application state, uploads, selection, slider validation and drag/drop. IconButton uses the same Button component. Button variants are quiet, secondary, primary and export; feature classes provide layout only where possible.

## Interaction contract

- Default: neutral surfaces and borders.
- Hover: subtle neutral surface or black accordion text; no accordion background.
- Selected: black border and default white surface, taking precedence over hover.
- Keyboard focus: gray ring. Pointer interaction suppresses ordinary focus rings.
- Numeric editing: the value box turns white with a gray inset ring, even after pointer focus. Sliders are fills only (no outlines); keyboard focus rings the thumb.
- Dragging: dimmed source, black insertion line and animated gap. Reduced motion disables transitions.
- Invalid: error treatment and existing explanatory text.
- Disabled: subdued controls with native disabled semantics.
- Brand: orange/pink is reserved for the Export gradient. Document artwork colors remain independent.

## Density and typography

Desktop control sizes are 24px small, 28px default and 32px comfortable. Touch targets use 44px through centralized density overrides for narrow screens and coarse pointers. Compact property rows retain the approved 10px gap; slider controls add 8px to it (18px between sliders) and keep a tight 2px between their label/value row and the track. Media/template cards have intrinsic content height rather than a forced button height.

Normal spacing follows a 4px rhythm. 1px/2px allowances are optical adjustments; 10px is an intentional compact row exception. Panel heading/content padding and scrollbar insets have separate shared roles. Rounded controls/cards use 8px; canvas 12px; panels 16px.

Typography classes define family, size, weight, line height and tracking together. Numeric editors use tabular figures. Mobile numeric text remains larger. Tiny badges and micro labels retain their explicit roles rather than forcing all text into the same size.

## Runtime values and exceptions

Slider `--control-progress` (0–1) belongs to the component and is set from live state; the track fill ends at the thumb's centre. Selected cards on the canvas are not outlined, so the canvas has no selection colour. Artwork palettes, geometry, responsive breakpoints, aspect ratios, intrinsic text widths, drag pointer coordinates and animation content are not UI theme tokens.

## Maintenance

Use existing semantic roles before creating new ones. Change shared components when behavior must remain consistent across features. Avoid generic hover overrides that accidentally recolor specialized buttons. Keep selection and keyboard/editing focus distinct.

This migration was implemented without running tests, builds, token audits or browser checks, at the user's request. Earlier verification records describe earlier versions; they do not validate this migration.
