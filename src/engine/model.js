import {
  defaultSettings,
  getTemplateControls,
  normalizeControlValue,
  assertControlValue,
} from "./controls.js";
import sourceDefaults from "./templateDefaults.json" with { type: "json" };
export const groups = [
  {
    name: "3D & PERSPECTIVE",
    items: [
      ["Showcase Stream", "ring"],
      ["Sphere Wall", "wall"],
      ["Card Globe", "globe"],
      ["Orbit Globe", "orbit"],
      ["Sphere Cascade", "wall"],
      ["Totem Wall", "wall"],
      ["Parallax Totem", "parallax"],
      ["Card Tunnel", "tunnel"],
      ["Spiral Stream", "spiral"],
      ["Depth Stack Scroll", "depth"],
      ["Cover Ring", "ring"],
      ["Cover Ring Vertical", "vertical"],
    ],
  },
  {
    name: "MULTISCENE",
    items: [
      ["Triple Scene", "triple"],
      ["Collage Reel", "collage"],
      ["Fan Shuffle", "fan"],
      ["Sweep Ring", "orbit"],
      ["Grid Zoom Strip", "grid"],
      ["Spread Rows", "rows"],
      ["Spread Columns", "columns"],
    ],
  },
  {
    name: "ISOMETRIC",
    items: [
      ["Iso Cascade", "iso"],
      ["Iso Focus", "iso"],
      ["Iso Orbit", "iso"],
    ],
  },
  {
    name: "ORBIT",
    items: [
      ["Orbit Showcase", "orbit"],
      ["Orbit Bloom", "bloom"],
      ["Orbit Carousel", "ring"],
      ["Photo Orbit", "orbit"],
      ["Focus Orbit", "orbit"],
      ["Vortex Spin", "spiral"],
      ["Wheel Spin", "wheel"],
      ["Wheel Spin Bottom", "wheel"],
    ],
  },
  {
    name: "CAROUSEL & FLOW",
    items: [
      ["Card Totem", "columns"],
      ["Film Strip", "rows"],
      ["Wheel Carousel", "wheel"],
      ["Cover Flow", "flow"],
      ["Cover Flow Vertical", "vertical"],
      ["Carousel Flow", "flow"],
      ["Diagonal Carousel", "diagonal"],
      ["Focus Slider", "triple"],
      ["Mosaic Marquee", "grid"],
      ["Hero Reel", "triple"],
    ],
  },
  {
    name: "GRID",
    items: [
      ["Grid Reveal", "grid"],
      ["Spotlight Zoom", "grid"],
      ["Flip Grid", "flip"],
      ["Pop Grid", "pop"],
      ["Ticker Loop", "rows"],
      ["Ticker Tilt", "diagonal"],
      ["Column Drift", "columns"],
      ["Feed Scroll", "columns"],
    ],
  },
  {
    name: "SPOTLIGHT & FOCUS",
    items: [
      ["Center Stage", "triple"],
      ["Focus Shift", "flow"],
      ["Deck Peel", "stack"],
      ["Zoom Parallax", "parallax"],
    ],
  },
  {
    name: "REVEAL & WIPE",
    items: [
      ["Diagonal Wipe", "diagonal"],
      ["Stripe Reveal", "columns"],
      ["Split Reveal", "triple"],
      ["Mosaic Wipe", "grid"],
    ],
  },
  {
    name: "STACK & SCATTER",
    items: [
      ["Stack Slide", "stack"],
      ["Cascade Drop", "stack"],
      ["Cascade Deck", "fan"],
      ["Image Trail", "spiral"],
      ["Poster Burst", "bloom"],
      ["Card Toss", "scatter"],
      ["Position Dance", "scatter"],
    ],
  },
];
export const templates = groups.flatMap((g) =>
  g.items.map(([name, kind]) => ({ name, kind, group: g.name })),
);
export const ratios = {
  "16:9": 16 / 9,
  "4:3": 4 / 3,
  "1:1": 1,
  "4:5": 4 / 5,
  "3:4": 3 / 4,
  "9:16": 9 / 16,
};
export const defaults = { ...defaultSettings };
// Frame ratio and ordered card media are shared across the project.
export const templateFields = [
  "duration",
  "count",
  "bg",
  "bg2",
  "bgMode",
  "bgImage",
  "cardRatio",
  "shadow",
  "settings",
  "texts",
  "logo",
  "keyframes",
];
export function templateDefaults(name) {
  const source = sourceDefaults[name];
  if (!source) throw Error("Unknown template.");
  const p = source.params;
  const settings = Object.fromEntries(
    Object.entries(getTemplateControls(name)).map(([key, control]) => [
      key,
      control.default,
    ]),
  );
  return {
    ratio: "1:1",
    duration: source.duration,
    count: source.count,
    bg: p.background || "#101014",
    bg2: "#353941",
    bgMode: "Colour",
    bgImage: null,
    cardRatio:
      p.cardAspect === "auto"
        ? "Auto"
        : p.cardAspect === "frame"
          ? "Frame"
          : p.cardAspect || "Auto",
    shadow: p.shadowEnabled || false,
    settings,
    texts: [],
    logo: null,
    keyframes: {},
  };
}
export const initialProject = () => ({
  version: 2,
  name: "Untitled showcase",
  template: "Showcase Stream",
  ...templateDefaults("Showcase Stream"),
  media: [],
  templateStates: {},
});
export function templateSnapshot(project) {
  return structuredClone(
    Object.fromEntries(templateFields.map((key) => [key, project[key]])),
  );
}
export function rememberTemplate(project) {
  return {
    ...project,
    templateStates: {
      ...project.templateStates,
      [project.template]: templateSnapshot(project),
    },
  };
}
export function switchTemplate(project, name) {
  const saved = rememberTemplate(project);
  const next = saved.templateStates[name] ?? templateDefaults(name);
  return {
    ...saved,
    ...structuredClone(next),
    ratio: project.ratio,
    template: name,
  };
}
export function resetTemplate(project) {
  return rememberTemplate({
    ...project,
    ...templateDefaults(project.template),
    ratio: project.ratio,
  });
}
export function moveMedia(media, from, to) {
  const next = [...media];
  while (next.length <= Math.max(from, to)) next.push(null);
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}
export function valueAt(points, time, fallback) {
  if (!points?.length) return fallback;
  const p = [...points].sort((a, b) => a.time - b.time);
  if (time <= p[0].time) return p[0].value;
  for (let i = 1; i < p.length; i++) {
    if (time <= p[i].time) {
      const t = (time - p[i - 1].time) / (p[i].time - p[i - 1].time);
      return p[i - 1].value + (p[i].value - p[i - 1].value) * t;
    }
  }
  return p.at(-1).value;
}
// Keyframing is disabled for preview and every export renderer.
// Legacy keyframe data remains valid but never changes the current settings.
export function settingsAt(project) {
  return Object.fromEntries(
    Object.entries(project.settings).map(([k, v]) => [
      k,
      normalizeControlValue(project.template, k, v),
    ]),
  );
}
export function validateProject(p) {
  if (
    !p ||
    ![1, 2].includes(p.version) ||
    !templates.some((t) => t.name === p.template) ||
    !ratios[p.ratio] ||
    !Number.isFinite(p.duration) ||
    p.duration < 1 ||
    p.duration > 60 ||
    !Number.isInteger(p.count) ||
    p.count < 1 ||
    p.count > 24 ||
    !Array.isArray(p.media) ||
    !Array.isArray(p.texts) ||
    !p.settings ||
    !p.keyframes
  )
    throw Error("This file is not a valid showcase project.");
  for (const [key, value] of Object.entries(p.settings))
    assertControlValue(p.template, key, value);
  for (const [key, list] of Object.entries(p.keyframes)) {
    if (
      !Array.isArray(list) ||
      list.some((k) => !Number.isFinite(k.time) || !Number.isFinite(k.value))
    )
      throw Error("Invalid keyframes.");
    for (const frame of list) assertControlValue(p.template, key, frame.value);
  }
  const states = {};
  if (
    p.templateStates !== undefined &&
    (typeof p.templateStates !== "object" ||
      p.templateStates === null ||
      Array.isArray(p.templateStates))
  )
    throw Error("Invalid saved template settings.");
  for (const [name, snapshot] of Object.entries(p.templateStates || {})) {
    if (!sourceDefaults[name] || !snapshot || typeof snapshot !== "object")
      throw Error("Invalid saved template.");
    const checked = validateProject({
      ...initialProject(),
      ...snapshot,
      ratio: p.ratio, // Ignore legacy per-template frame ratios.
      version: 2,
      template: name,
      media: [],
      templateStates: {},
    });
    states[name] = templateSnapshot(checked);
  }
  return {
    ...initialProject(),
    ...p,
    version: 2,
    templateStates: states,
    settings: { ...templateDefaults(p.template).settings, ...p.settings },
  };
}
