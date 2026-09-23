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
  padding: control("Padding", 6, [0, 35]),
  radius: control("Corner radius", 3, [0, 45], [0, 50], 0.5),
  tilt: control("Tilt", -28, [-90, 90], [-180, 180], 1, "°"),
  opening: control("Ring opening", 55, [0, 100]),
  ringSize: control("Ring size", 80, [20, 400], [10, 800]),
  cardSize: control("Card size", 21, [8, 100], [1, 200]),
  fade: control("Back fade", 70, [0, 100]),
  perspective: control("Perspective", 18, [0, 100]),
  x: control("X", 0, [-50, 50], [-100, 100]),
  y: control("Y", 0, [-50, 50], [-100, 100]),
  zoom: control("Zoom", 100, [30, 180], [10, 300]),
  gap: control("Gap", 5, [0, 50], [0, 100]),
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
    "Totem Wall",
    "Parallax Totem",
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
ranges(["Card Globe", "Orbit Globe"], {
  cardSize: [8, 50],
  gap: [0, 25],
  perspective: [0, 55],
});
ranges(
  ["Showcase Stream", "Cover Ring", "Cover Ring Vertical", "Orbit Carousel"],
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
ranges(["Card Tunnel", "Spiral Stream", "Depth Stack Scroll"], {
  cardSize: [8, 65],
  gap: [0, 35],
  perspective: [0, 75],
});

const resolvedControls = new Map();
export function getTemplateControls(name) {
  if (resolvedControls.has(name)) return resolvedControls.get(name);
  const params = sourceDefaults[name]?.params || {};
  const mapped = {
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
