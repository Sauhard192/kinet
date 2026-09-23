# Motion reference and independent implementation

Reference editor inspected September 20–21, 2026. Public default configuration facts are recorded separately in `src/engine/templateDefaults.json`. Animation functions below are independently authored; the original bundled renderer has not been copied or shipped.

## What changed

The previous implementation routed many named templates to the same generic family. `src/engine/motion/index.js` now explicitly dispatches all 63 names. Each has distinct output, with shared math helpers for periodic time, easing, holds, interpolation and edge fades. The same pure playhead evaluator drives editor playback, scrubbing, default-only gallery previews and exports.

Rendered surfaces are separate from uploaded image slots. A globe may have over a hundred cards but still draw from the first N entries of the shared media list. Repeated cards preserve their media-slot index for selection. Template settings, shared media and project schema remain compatible.

## Implementation map

| Module | Templates and behavior |
| --- | --- |
| `depth.js` | Showcase Stream: tilted, curved rotating ring. Sphere Wall: horizontally moving curved tile wall. Sphere Cascade: denser vertical wall. Totem Wall: cylindrical vertical tile flow. Card Globe: latitude rows of outward-facing tiles. Orbit Globe: upright cards around a rotating sphere. Parallax Totem: vertical scattered layers. Card Tunnel: four perpendicular surfaces advancing through depth. Spiral Stream: a vertically travelling multi-turn helix. Depth Stack Scroll: scattered cards approaching the camera. Cover Ring / Vertical: stepped horizontal and vertical rings. Film Strip / Card Totem: horizontal and vertical curved ribbons. Iso Cascade: diagonal procession. Iso Focus: stepped focus procession. Iso Orbit: floating grid with an oscillating camera-facing plane. Flip Grid: staggered cell rotations and edge-on media changes. Ticker Tilt: opposed rows in a perspective plane. |
| `orbits.js` | Orbit Showcase: upright ring. Orbit Bloom: radial card faces. Orbit Carousel: front-facing depth carousel. Photo Orbit: upright circular arrangement. Focus Orbit: stepped spin with zoom pulses. Vortex Spin: three counter-rotating rings. Wheel Spin: radial card rotation. Wheel Spin Bottom: wheel centered below the frame. Wheel Carousel: large stepped wheel. Cover Flow / Vertical: central focus with tilted side cards. Carousel Flow: broad sliding cards. Focus Slider: alternating side positions and center enlargement. |
| `scenes.js` | Triple Scene: hero row, vertical columns and tilted spread. Collage Reel: scrolling collage and isolated hero. Fan Shuffle: deck, fan, grid and rows. Sweep Ring: hero row, deck, ring and strip. Deck Peel: bent front-card exit. Stack Slide: front-card exit with advancing stack depth. Cascade Drop: incoming rotated cards. Cascade Deck: staggered diagonal expansion. Image Trail: delayed cards along a curved path. Poster Burst: expanding central poster. Card Toss: staggered arcing throws. Position Dance: staggered movement within separate grid cells. Center Stage: large sequential hero slides. |
| `flat.js` | Grid Reveal: staggered cells. Pop Grid: phase-offset pop-ins. Spotlight Zoom: enlarged cell with neighboring cells moving apart. Ticker Loop: opposed tilted rows. Column Drift: alternating vertical columns. Feed Scroll: staggered lanes with flick-style holds. Diagonal Carousel: spaced diagonal cards. Mosaic Marquee: repeating large/small tile groups. Spread Rows / Columns: deck-to-spread transitions. Grid Zoom Strip: grid-to-focused strip. Focus Shift: hero and side rail. Hero Reel: image backdrop and selection strip. Zoom Parallax: image zoom/pan crossfades. Split Reveal: paired panel masks. Diagonal Wipe: slanted mask. Stripe Reveal: staggered strips. Mosaic Wipe: growing tile masks. |

## Rendering details

Three.js uses real mesh depth, cached subdivided curved geometry, per-card alpha and gray/depth shading, centered texture cropping, rounded masks and raycast selection. Canvas 2D uses clipping paths for reveals and respects clipping and rotation when picking. Image cards honor fixed aspect ratios or intrinsic proportions in Auto. Architectural tunnel panels and the Hero Reel backdrop fit their surfaces.


## Fidelity limits

The observed composition and movement types guided these implementations. Exact source equations, camera paths, custom Bézier curves, transition thresholds, motion variants and every source-specific control have not been reproduced. Several dimensions are independently tuned. These templates are closer, distinct recreations—not a claim of source-code extraction or frame-for-frame equivalence. Original sample artwork is not included; gallery previews retain Kinet's varying solid gray cards.

## Card sizing and spacing

`src/engine/motion/sizing.js` calculates card footprints, minimum gaps, grid capacity, media paging and safe ring radii. Auto proportions reserve the tallest active image, including loaded texture dimensions. Gap adds space above a nonzero minimum.

Grid/wall capacity falls as card size increases. Strips increase their pitch. Rings and globes grow while retaining their surface count; the camera stays outside expanding solids, and large compositions may extend beyond the frame. Density changes never delete uploaded media or change the saved slot count. Reduced-capacity layouts cycle the first N slots.

Stacks, fans, collages, trails, tosses, multiscene deck phases and reveal crossfades retain intentional overlap. Three-dimensional front/back occlusion remains natural; these rules prevent intersecting neighboring surfaces rather than requiring every rear face to remain visible.
