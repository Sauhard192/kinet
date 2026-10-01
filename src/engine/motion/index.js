import sourceDefaults from "../templateDefaults.json" with { type: "json" };
import { settingsAt, ratios, templates } from "../model.js";
import { mod, TAU } from "./math.js";
import * as depth from "./depth.js";
import { curvedParallax } from "./curvedParallax.js";
import { cylinderRoll } from "./cylinder.js";
import * as orbit from "./orbits.js";
import * as scene from "./scenes.js";
import * as flat from "./flat.js";

// Explicit per-template dispatch: no fallback to a generic animation family.
export const motions = {
  "Ring Orbit": [depth.ringOrbit, "three"],
  "Sphere Wall": [depth.curvedWall, "three"],
  "Globe Gallery": [depth.orbitGlobe, "three"],
  "Sphere Cascade": [depth.sphereCascade, "three"],
  "Cylinder Roll": [cylinderRoll, "three"],
  "Curved Parallax": [curvedParallax, "three"],
  "Spiral Stream": [depth.spiral, "three"],
  "Depth Stack Scroll": [depth.depthScroll, "three"],
  "Cover Ring": [(e) => depth.coverRing(e), "three"],
  "Cover Ring Vertical": [(e) => depth.coverRing(e, true), "three"],
  "Triple Scene": [scene.tripleScene, "three"],
  "Collage Reel": [scene.collageReel, "three"],
  "Fan Shuffle": [scene.fanShuffle, "three"],
  "Sweep Ring": [scene.sweepRing, "three"],
  "Grid Zoom Strip": [flat.gridZoomStrip, "flat"],
  "Spread Rows": [(e) => flat.spread(e), "flat"],
  "Spread Columns": [(e) => flat.spread(e, true), "flat"],
  "Iso Cascade": [(e) => depth.isoCascade(e), "three"],
  "Iso Focus": [(e) => depth.isoCascade(e, true), "three"],
  "Iso Orbit": [depth.isoOrbit, "three"],
  "Orbit Showcase": [(e) => orbit.orbitShowcase(e), "three"],
  "Orbit Bloom": [(e) => orbit.orbitShowcase(e, true), "three"],
  "Orbit Carousel": [orbit.orbitCarousel, "three"],
  "Photo Orbit": [orbit.photoOrbit, "three"],
  "Focus Orbit": [orbit.focusOrbit, "three"],
  "Vortex Spin": [orbit.vortex, "three"],
  "Wheel Spin": [(e) => orbit.wheel(e), "three"],
  "Wheel Spin Bottom": [(e) => orbit.wheel(e, "bottom"), "three"],
  "Card Totem": [(e) => depth.ribbon(e, true), "three"],
  "Film Strip": [(e) => depth.ribbon(e), "three"],
  "Wheel Carousel": [(e) => orbit.wheel(e, "carousel"), "three"],
  "Cover Flow": [(e) => orbit.coverFlow(e), "three"],
  "Cover Flow Vertical": [(e) => orbit.coverFlow(e, true), "three"],
  "Carousel Flow": [orbit.carouselFlow, "three"],
  "Diagonal Carousel": [flat.diagonalCarousel, "flat"],
  "Focus Slider": [orbit.focusSlider, "three"],
  "Mosaic Marquee": [flat.mosaicMarquee, "flat"],
  "Hero Reel": [flat.heroReel, "flat"],
  "Grid Reveal": [(e) => flat.gridReveal(e), "flat"],
  "Spotlight Zoom": [flat.spotlightZoom, "flat"],
  "Flip Grid": [depth.flipGrid, "three"],
  "Pop Grid": [(e) => flat.gridReveal(e, true), "flat"],
  "Ticker Loop": [flat.ticker, "flat"],
  "Ticker Tilt": [depth.tickerTilt, "three"],
  "Column Drift": [flat.columnDrift, "flat"],
  "Feed Scroll": [flat.feedScroll, "flat"],
  "Center Stage": [scene.centerStage, "three"],
  "Focus Shift": [flat.focusShift, "flat"],
  "Deck Peel": [scene.deckPeel, "three"],
  "Zoom Parallax": [flat.zoomParallax, "flat"],
  "Diagonal Wipe": [(e) => flat.wipe(e, "diagonal"), "flat"],
  "Stripe Reveal": [(e) => flat.wipe(e, "stripe"), "flat"],
  "Split Reveal": [flat.splitReveal, "flat"],
  "Mosaic Wipe": [(e) => flat.wipe(e, "mosaic"), "flat"],
  "Stack Slide": [scene.stackSlide, "three"],
  "Cascade Drop": [scene.cascadeDrop, "three"],
  "Cascade Deck": [scene.cascadeDeck, "three"],
  "Image Trail": [scene.imageTrail, "three"],
  "Poster Burst": [scene.posterBurst, "three"],
  "Card Toss": [scene.cardToss, "three"],
  "Position Dance": [scene.positionDance, "three"],
};
// Match the exposed Tilt controls, plus existing globe/bloom tilt behavior.
const compositionTilt = new Set([
  ...templates
    .filter((t) =>
      ["ring", "vertical", "wall", "grid", "flip", "pop"].includes(t.kind),
    )
    .map((t) => t.name),
  "Globe Gallery",
  "Orbit Bloom",
]);
export function motionLayout(project, time, { aspectFor } = {}) {
  const entry = motions[project.template];
  if (!entry) throw Error(`Unknown motion template: ${project.template}`);
  const s = settingsAt(project, time),
    ref = sourceDefaults[project.template].params;
  const phase = mod(time / project.duration),
    aspect = ratios[project.ratio] || 1;
  const fixedRatio =
    ratios[project.cardRatio] ||
    (project.cardRatio === "Frame" ? aspect : null);
  const aspects = Array.from({ length: Math.max(1, project.count) }, (_, i) => {
    const media = project.media?.[i];
    const intrinsic =
      aspectFor?.(i) ??
      (media?.width && media?.height ? media.width / media.height : 480 / 560);
    return (
      fixedRatio ||
      (Number.isFinite(intrinsic) && intrinsic > 0 ? intrinsic : 480 / 560)
    );
  });
  const ratio = Math.min(...aspects);
  // Padding is a 2D-only control; old 3D saved values remain loadable but inert.
  const padding = entry[1] === "three" ? 0 : s.padding;
  const referencePadding = entry[1] === "three" ? 0 : (ref.padding || 6);
  const size = Math.max(0.01, (s.cardSize / 10) * (1 - padding / 150));
  const fw = 10 * Math.max(1, aspect),
    fh = 10 * Math.max(1, 1 / aspect);
  const e = {
    p: project,
    s,
    ref,
    phase,
    t: phase * TAU,
    n: project.count,
    ratio,
    aspect: (i) => aspects[mod(i, aspects.length)],
    size,
    fw,
    fh,
    cards: [],
    rotation: [0, 0, 0],
  };
  e.width = (w) =>
    Math.max(
      0.001,
      (w * (s.cardSize / (ref.cardSize || 21)) * (1 - padding / 150)) /
        (1 - referencePadding / 150),
    );
  e.fitWidth = Math.max(
    0.05,
    Math.min(fw, fh * ratio) * (1 - (padding / 100) * 2),
  );
  e.pose = (i, v = {}) => ({
    i: mod(i, Math.max(1, e.n)),
    x: 0,
    y: 0,
    z: 0,
    rx: 0,
    ry: 0,
    rz: 0,
    scale: 1,
    width: size,
    height: 0,
    surface: 0,
    opacity: 1,
    shade: 1,
    bend: 0,
    clipX: 0,
    clipY: 0,
    clipW: 1,
    clipH: 1,
    diagonal: 0,
    ...v,
  });
  e.add = (i, v) => e.cards.push(e.pose(i, v));
  if (e.n > 0) entry[0](e);
  if (!["Sphere Wall", "Sphere Cascade", "Cylinder Roll", "Curved Parallax", "Globe Gallery"].includes(project.template) && compositionTilt.has(project.template)) {
    const angle = (-s.tilt * Math.PI) / 180;
    if (entry[1] === "three") {
      // Three.js applies this parent rotation to positions and card faces together.
      e.rotation[2] += angle;
    } else {
      // Bake the same rigid transform into flat poses so drawing and picking agree.
      const cos = Math.cos(angle),
        sin = Math.sin(angle);
      for (const card of e.cards) {
        const { x, y } = card;
        card.x = x * cos - y * sin;
        card.y = x * sin + y * cos;
        card.rz += angle;
      }
    }
  }
  return {
    cards: e.cards,
    occluder: e.occluder,
    size,
    ratio,
    settings: s,
    rotation: e.rotation,
    kind: entry[1],
  };
}
