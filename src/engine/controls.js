import sourceDefaults from "./templateDefaults.json" with { type: "json" };

const control = (
  label,
  value,
  sliderRange,
  hardRange = sliderRange,
  step = 1,
  unit = "%",
) => ({ label, default: value, sliderRange, hardRange, step, unit });
export const sharedControls = {
  shadowBlur: control("Blur", 1.4, [0, 10], [0, 20], 0.1),
  shadowSpread: control("Spread", 0, [-10, 10], [-10, 10], 0.1),
  shadowOpacity: control("Opacity", 25, [0, 100]),
  shadowX: control("X offset", 0, [-10, 10], [-50, 50], 0.1),
  shadowY: control("Y offset", 1.3, [-10, 10], [-50, 50], 0.1),
  gradientAngle: control("Gradient angle", 45, [0, 360], [0, 360], 1, "°"),
  padding: control("Padding", 6, [0, 35]),
  radius: control("Corner radius", 3, [0, 45], [0, 50], 0.5),
  tiltX: control("Tilt X", 33.36701296923175, [-90, 90], [-180, 180], 1, "°"),
  tiltY: control("Legacy tilt Y", 0, [-90, 90], [-180, 180], 1, "°"),
  tiltZ: control("Tilt Z", 0, [-90, 90], [-180, 180], 1, "°"),
  tilt: control("Tilt", -28, [-90, 90], [-180, 180], 1, "°"),
  opening: control("Ring opening", 55, [0, 100]),
  scatter: control("Scatter", 70, [0, 100]),
  sizeVar: control("Size variation", 30, [0, 100]),
  parallax: control("Parallax", 50, [0, 100]),
  edgeFade: control("Edge fade", 0, [0, 100]),
  cylinderSize: control("Cylinder size", 80, [30, 160], [20, 200]),
  globeSize: control("Globe size", 50, [20, 120], [10, 200]),
  rowTilt: control("Row tilt", 30, [-90, 90], [-180, 180], 1, "°"),
  ringSize: control("Ring size", 80, [20, 400], [10, 800]),
  cardSize: control("Card size", 21, [8, 100], [1, 200]),
  sizeContrast: control("Size contrast", 24, [0, 100]),
  fade: control("Back fade", 70, [0, 100]),
  perspective: control("Perspective", 18, [0, 100]),
  x: control("X", 0, [-50, 50], [-100, 100]),
  y: control("Y", 0, [-50, 50], [-100, 100]),
  zoom: control("Zoom", 100, [30, 180], [10, 300]),
  gap: control("Gap", 5, [0, 50], [0, 100]),
  curvature: control("Curvature", 65, [-100, 100]),
  cascadeVersion: control("Cascade version", 1, [1, 1], [1, 1], 1, ""),
  direction: control("Direction", -1, [-1, 1], [-1, 1], 2, ""),
};
export const defaultSettings = Object.fromEntries(
  Object.entries(sharedControls).map(([k, c]) => [k, c.default]),
);

// Recommended editing ranges, not clipping limits. Defaults remain reference-derived.
export const templateOverrides = {};
function ranges(names, values) {
  for (const name of names)
    templateOverrides[name] = {
      ...templateOverrides[name],
      ...Object.fromEntries(
        Object.entries(values).map(([key, sliderRange]) => [
          key,
          { sliderRange },
        ]),
      ),
    };
}
ranges(
  [
    "Sphere Wall",
    "Sphere Cascade",
    "Cylinder Roll",
    "Curved Parallax",
    "Ticker Tilt",
  ],
  { cardSize: [8, 60], gap: [0, 30], perspective: [0, 60] },
);
ranges(
  [
    "Grid Reveal",
    "Pop Grid",
    "Flip Grid",
    "Spotlight Zoom",
    "Grid Zoom Strip",
    "Position Dance",
  ],
  { cardSize: [8, 70], gap: [0, 35], perspective: [0, 60] },
);
ranges(["Globe Gallery"], {
  cardSize: [8, 50],
  gap: [0, 25],
  perspective: [0, 55],
});
ranges(
  ["Ring Orbit", "Cover Ring", "Cover Ring Vertical", "Orbit Carousel"],
  {
    cardSize: [8, 70],
    gap: [0, 35],
    ringSize: [30, 250],
    opening: [10, 85],
    perspective: [0, 70],
  },
);
ranges(
  [
    "Card Totem",
    "Film Strip",
    "Cover Flow",
    "Cover Flow Vertical",
    "Carousel Flow",
    "Focus Slider",
    "Diagonal Carousel",
    "Mosaic Marquee",
    "Ticker Loop",
    "Column Drift",
    "Feed Scroll",
  ],
  { cardSize: [8, 80], gap: [0, 40], perspective: [0, 65] },
);
ranges(["Spiral Stream", "Depth Stack Scroll"], {
  cardSize: [8, 65],
  gap: [0, 35],
  perspective: [0, 75],
});

templateOverrides["Globe Gallery"] = {
  ...templateOverrides["Globe Gallery"],
  cardSize: { default: 25, sliderRange: [10, 25], hardRange: [10, 25] },
  globeSize: { sliderRange: [50, 120], hardRange: [50, 200] },
  gap: { default: 25 },
};
templateOverrides["Sphere Wall"] = {
  ...templateOverrides["Sphere Wall"],
  tiltX: { default: 0 },
  tiltZ: { default: 0 },
  curvature: { default: 65 },
  gap: { default: 12, sliderRange: [0, 50] },
};
templateOverrides["Sphere Cascade"] = {
  ...templateOverrides["Sphere Cascade"],
  ...templateOverrides["Sphere Wall"],
  direction: { default: 1 },
};
templateOverrides["Cylinder Roll"] = {
  ...templateOverrides["Cylinder Roll"],
  tiltZ: { default: 0 },
  direction: { default: 1 },
  gap: { default: 12, sliderRange: [0, 50] },
};
templateOverrides["Curved Parallax"] = {
  ...templateOverrides["Curved Parallax"],
  tiltZ: { default: 0 }, direction: { default: 1 },
  curvature: { default: 20, sliderRange: [-150, 75], hardRange: [-150, 75] },
  scatter: { default: 30, sliderRange: [0, 30], hardRange: [0, 30] },
  fade: { default: 30 },
  cardSize: { default: 28, sliderRange: [12, 60], hardRange: [1, 200] },
  zoom: { default: 100, sliderRange: [50, 180], hardRange: [10, 300] },
  gap: { default: 25, sliderRange: [0, 100], hardRange: [0, 100] },
};
const resolvedControls = new Map();
export function getTemplateControls(name) {
  if (resolvedControls.has(name)) return resolvedControls.get(name);
  const params = sourceDefaults[name]?.params || {};
  const mapped = {
    scatter: "scatter", sizeVar: "sizeVar", parallax: "parallax", edgeFade: "edgeFade",
    globeSize: "globeSize",
    rowTilt: "rowTilt",
    padding: "padding",
    radius: "cornerRadius",
    tilt: params.ringTilt !== undefined ? "ringTilt" : "tilt",
    opening: "ringDepth",
    ringSize: params.ringWidth !== undefined ? "ringWidth" : "ringSize",
    cardSize: "cardSize",
    fade: params.backFade !== undefined ? "backFade" : "depthFade",
    perspective: "perspective",
    gap: "gap",
    x: "offsetX",
    y: "offsetY",
  };
  const result = Object.fromEntries(
    Object.entries(sharedControls).map(([key, shared]) => {
      const override = templateOverrides[name]?.[key] || {};
      const value = override.default ?? params[mapped[key]] ?? shared.default;
      const range = override.sliderRange || shared.sliderRange;
      return [
        key,
        {
          ...shared,
          ...override,
          default: value,
          sliderRange: [Math.min(range[0], value), Math.max(range[1], value)],
          hardRange: [...(override.hardRange || shared.hardRange)],
        },
      ];
    }),
  );
  for (const c of Object.values(result)) {
    Object.freeze(c.sliderRange);
    Object.freeze(c.hardRange);
    Object.freeze(c);
  }
  Object.freeze(result);
  resolvedControls.set(name, result);
  return result;
}
export function normalizeControlValue(name, key, value) {
  const c = getTemplateControls(name)[key];
  if (!c) throw Error(`Unknown control: ${key}`);
  if (!Number.isFinite(value))
    throw Error(`Invalid ${c.label.toLowerCase()} value.`);
  return Math.max(c.hardRange[0], Math.min(c.hardRange[1], value));
}
export function assertControlValue(name, key, value) {
  if (normalizeControlValue(name, key, value) !== value) {
    const c = getTemplateControls(name)[key];
    throw Error(
      `${c.label} must be between ${c.hardRange[0]} and ${c.hardRange[1]}.`,
    );
  }
}
