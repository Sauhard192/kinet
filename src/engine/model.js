import { normalizeLogo } from "./logo.js";
import { normalizeTransitions } from "./transitions.js";
import {
  defaultSettings,
  getTemplateControls,
  normalizeControlValue,
  assertControlValue,
  templatePanels,
  panelWithoutZoom,
  cardCountTemplates,
} from "./controls.js";
import sourceDefaults from "./templateDefaults.json" with { type: "json" };
export const groups = [
  {
    name: "3D & PERSPECTIVE",
    items: [
      ["Ring Orbit", "ring"],
      ["Sphere Wall", "wall"],
      ["Globe Gallery", "orbit"],
      ["Sphere Cascade", "wall"],
      ["Cylinder Roll", "wall"],
      ["Curved Parallax", "parallax"],
      ["Cards Spiral", "spiral"],
      ["Depth Scroll", "depth"],
      ["Cover Ring", "ring"],
      ["Cover Ring Vertical", "vertical"],
      ["Ribbon Zoom 1", "ribbon"],
      ["Ribbon Zoom 2", "ribbon"],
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
      ["Wheel Spin Bottom", "wheel"],
    ],
  },
  {
    name: "CAROUSEL & FLOW",
    items: [
      ["Paper Carousel 1", "paper"],
      ["Paper Carousel 2", "paper"],
      ["Accordion Fold", "paper"],
      ["Rolodex", "wheel"],
      ["Page Turn", "book"],
      ["Slot Reels", "columns"],
      ["Wheel Carousel", "wheel"],
      ["Cover Flow", "flow"],
      ["Cover Flow Vertical", "vertical"],
      ["Carousel Flow", "flow"],
      ["Diagonal Carousel", "diagonal"],
      ["Focus Slider", "triple"],
      ["Mosaic Marquee", "grid"],
    ],
  },
  {
    name: "GRID",
    items: [
      ["Grid Reveal", "grid"],
      ["Spotlight Zoom", "grid"],
      ["Flip Grid", "flip"],
      ["Lens Sweep", "lens"],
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
      ["Split Flap", "flap"],
      ["Blinds Turn", "blinds"],
      ["Diagonal Wipe", "diagonal"],
      ["Stripe Reveal", "columns"],
      ["Split Reveal", "triple"],
      ["Mosaic Wipe", "grid"],
    ],
  },
  {
    name: "STACK & SCATTER",
    items: [
      ["Pinboard", "scatter"],
      ["Domino Wave", "domino"],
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
// Frame ratio, background, intro/outro, and ordered card media are shared across the project.
// Off-white, the default back of the paper in the Paper Carousels.
export const PAPER_BACK = "#f2eee6";
export const templateFields = [
  "duration",
  "count",
  "cardRatio",
  "shadow",
  "shadowColor",
  "paperBack",
  "settings",
  "texts",
  "keyframes",
];
const panelRatios = { "16:9": "16:9", "1:1": "1:1", "4:3": "4:3", "3:4": "3:4", "4:5": "4:5", "9:16": "9:16", frame: "Frame", auto: "Auto" };
// Cards a Card count template draws: the Card count once set, else the
// template's own default. Never the number of images, so uploading doesn't
// add or remove cards (images repeat or wait in their slots instead).
// Other templates draw one card per media slot.
export function cardsShown(project, settings = project.settings) {
  if (!cardCountTemplates.has(project.template)) return project.count;
  if (settings?.cardCount > 0) return Math.round(settings.cardCount);
  return sourceDefaults[project.template]?.count ?? project.count;
}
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
    transitions: normalizeTransitions(null, source.duration),
    count: source.count,
    bg: p.background || "#101014",
    bg2: "#353941",
    bgMode: "Colour",
    bgImage: null,
    cardRatio: panelRatios[p.cardAspect] && templatePanels[name] ? panelRatios[p.cardAspect] : "1:1",
    shadow: p.shadowEnabled || false,
    shadowColor: "#000000",
    // Paper Carousels: the colour of the paper's back, seen where it curls.
    paperBack: PAPER_BACK,
    settings,
    texts: [],
    logo: null,
    keyframes: {},
  };
}
export const initialProject = () => ({
  version: 2,
  name: "Untitled showcase",
  template: "Ring Orbit",
  ...templateDefaults("Ring Orbit"),
  media: [],
  templateStates: {},
});
export function templateSnapshot(project) {
  const snapshot = structuredClone(
    Object.fromEntries(templateFields.map((key) => [key, project[key]])),
  );
  delete snapshot.settings.gradientAngle;
  delete snapshot.keyframes.gradientAngle;
  return snapshot;
}
// Active shared values win over legacy per-template snapshots.
function preserveSharedSettings(project, next) {
  const keyframes = { ...next.keyframes };
  delete keyframes.gradientAngle;
  if (project.keyframes?.gradientAngle) {
    keyframes.gradientAngle = structuredClone(project.keyframes.gradientAngle);
  }
  return {
    ...next,
    transitions: structuredClone(project.transitions ?? normalizeTransitions(null, project.duration)),
    bg: project.bg,
    bg2: project.bg2,
    bgMode: project.bgMode,
    bgImage: project.bgImage,
    // The logo belongs to the project, not a template. Older saved template
    // states may still carry one; the current logo wins.
    logo: project.logo ?? null,
    settings: { ...next.settings, gradientAngle: project.settings.gradientAngle ?? defaults.gradientAngle },
    keyframes,
  };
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
// Until the user uploads images, each template shows its own default count of
// placeholder cards. Once they have, the count belongs to the project: switching
// or resetting a template keeps it, so placeholders don't reappear and uploaded
// images don't get hidden.
export const hasUploadedMedia = (project) =>
  (project.media ?? []).some((item) => item?.src);
function keepProjectCount(project, next) {
  // Cleared samples (placeholders false) also keep the count: the slots are
  // the user's, empty or not.
  return hasUploadedMedia(project) || project.placeholders === false ? { ...next, count: project.count } : next;
}
export function switchTemplate(project, name) {
  const saved = rememberTemplate(project);
  const next = saved.templateStates[name] ?? templateDefaults(name);
  return {
    ...saved,
    ...keepProjectCount(project, preserveSharedSettings(project, structuredClone(next))),
    ratio: project.ratio,
    template: name,
  };
}
export function resetTemplate(project) {
  return rememberTemplate({
    ...project,
    ...keepProjectCount(project, preserveSharedSettings(project, templateDefaults(project.template))),
    ratio: project.ratio,
  });
}
// Card section settings: the cards' corner radius, size and count (templates
// with their own card count). Card ratio is a project field in the same
// section.
export const cardSettingKeys = new Set(["radius", "cardSize", "spiralCardCount", "depthCards", "deckCards", "cardCount"]);
// Settings shown in other panel sections (Position, Shadow, Background,
// Card), which the Properties section's reset leaves alone.
const otherSectionSettings = new Set(["x", "y", "shadowBlur", "shadowSpread", "shadowOpacity", "shadowX", "shadowY", "gradientAngle", ...cardSettingKeys]);
function propertyDefaults(project) {
  const source = templateDefaults(project.template);
  return Object.fromEntries(
    Object.entries(source.settings).filter(([key]) => !otherSectionSettings.has(key)),
  );
}
// Restore only the Properties section (template motion and layout controls).
export function resetTemplateProperties(project) {
  return rememberTemplate({ ...project, settings: { ...project.settings, ...propertyDefaults(project) } });
}
export function templatePropertiesAtDefaults(project) {
  return Object.entries(propertyDefaults(project)).every(([key, value]) => project.settings[key] === value);
}
function cardDefaults(project) {
  const source = templateDefaults(project.template);
  const settings = Object.fromEntries(
    Object.entries(source.settings).filter(([key]) => cardSettingKeys.has(key)),
  );
  return { settings, cardRatio: source.cardRatio };
}
// Restore only the Card section (corner radius, size, count, card ratio).
export function resetCardSettings(project) {
  const { settings, cardRatio } = cardDefaults(project);
  return rememberTemplate({ ...project, settings: { ...project.settings, ...settings }, cardRatio });
}
export function cardSettingsAtDefaults(project) {
  const { settings, cardRatio } = cardDefaults(project);
  return project.cardRatio === cardRatio &&
    Object.entries(settings).every(([key, value]) => project.settings[key] === value);
}
// The Position section's reset: move the composition back to its template's
// default offset (centre for every current template).
export function resetPosition(project) {
  const { x, y } = templateDefaults(project.template).settings;
  return rememberTemplate({ ...project, settings: { ...project.settings, x, y } });
}
export function positionAtDefaults(project) {
  const { x, y } = templateDefaults(project.template).settings;
  return project.settings.x === x && project.settings.y === y;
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
  const settings = Object.fromEntries(
    Object.entries(project.settings).map(([k, v]) => [
      k,
      normalizeControlValue(project.template, k, v),
    ]),
  );
  // Sphere cameras are fixed; retain legacy saved fields only for compatibility.
  if (["Sphere Wall", "Sphere Cascade", "Cylinder Roll", "Curved Parallax"].includes(project.template)) {
    settings.perspective = 18;
  }
  // Templates without a Zoom control ignore any saved zoom.
  if (panelWithoutZoom.has(project.template)) settings.zoom = 100;
  return settings;
}
// Controls that no longer exist: Film Strip and Card Totem's bend, Slide
// Projector's two, and Lens Sweep's drawn rim. Add to this list whenever a
// control is removed, or projects saved with it stop opening.
const retiredSettings = ["curve", "slideZoom", "lampGlow", "lensRim"];
export function validateProject(p) {
  // Focus Orbit's own card count (ringCards) became the shared Card count.
  // Retired settings are dropped wherever they were saved: every project
  // stores every control, whichever template it uses.
  const cleanSettings = (state) => {
    if (!state) return state;
    const drop = (values) => values && typeof values === "object" && retiredSettings.some((key) => key in values)
      ? Object.fromEntries(Object.entries(values).filter(([key]) => !retiredSettings.includes(key)))
      : values;
    let settings = drop(state.settings);
    if (settings && "ringCards" in settings) {
      const { ringCards, ...rest } = settings;
      settings = { ...rest, cardCount: rest.cardCount ?? ringCards };
    }
    const keyframes = drop(state.keyframes);
    return settings === state.settings && keyframes === state.keyframes ? state
      : { ...state, settings, ...(keyframes ? { keyframes } : {}) };
  };
  p = cleanSettings(p);
  if (p?.templateStates) {
    p = { ...p, templateStates: Object.fromEntries(Object.entries(p.templateStates).map(([name, state]) =>
      [name, cleanSettings(state)])) };
  }
  // Renamed and retired templates: Ribbon Zoom became Ribbon Zoom 1 (and
  // gained a vertical Ribbon Zoom 2); Film Strip and Card Totem were retired
  // for the Ribbon Zooms, which share their sideways and upward travel;
  // Slide Projector for Center Stage, the other single large image.
  for (const [from, to] of [["Ribbon Zoom", "Ribbon Zoom 1"], ["Film Strip", "Ribbon Zoom 1"], ["Card Totem", "Ribbon Zoom 2"], ["Slide Projector", "Center Stage"]]) {
    if (p?.template === from) p = { ...p, template: to, ...(from === "Ribbon Zoom" ? {} : { settings: {} }) };
    if (p?.templateStates?.[from]) {
      const templateStates = { ...p.templateStates };
      if (from === "Ribbon Zoom") templateStates[to] ??= templateStates[from];
      delete templateStates[from];
      p = { ...p, templateStates };
    }
  }
  // Retired Wheel Spin projects open as Wheel Spin Bottom (same controls).
  if (p?.template === "Wheel Spin") p = { ...p, template: "Wheel Spin Bottom" };
  if (p?.templateStates?.["Wheel Spin"]) {
    const templateStates = { ...p.templateStates };
    templateStates["Wheel Spin Bottom"] ??= templateStates["Wheel Spin"];
    delete templateStates["Wheel Spin"];
    p = { ...p, templateStates };
  }
  // Retired Hero Reel projects retain their media and compatible settings.
  if (p?.template === "Hero Reel") p = { ...p, template: "Focus Slider" };
  if (p?.templateStates?.["Hero Reel"]) {
    const templateStates = { ...p.templateStates };
    templateStates["Focus Slider"] ??= templateStates["Hero Reel"];
    delete templateStates["Hero Reel"];
    p = { ...p, templateStates };
  }
  // Older projects used a corner-to-corner gradient. Preserve that direction.
  if (p?.settings && p.settings.gradientAngle === undefined && ratios[p.ratio]) {
    p = { ...p, settings: { ...p.settings,
      gradientAngle: Math.atan2(1,ratios[p.ratio])*180/Math.PI,
    } };
  }
  const migrateParallax = (old) => ({ ...old, settings: { ...old.settings, tiltZ: -(old.settings?.tilt ?? 0), direction: 1, curvature: 20 } });
  if (p?.template === "Parallax Totem") p = { ...migrateParallax(p), template: "Curved Parallax" };
  if (p?.templateStates?.["Parallax Totem"]) {
    const templateStates = { ...p.templateStates };
    templateStates["Curved Parallax"] ??= migrateParallax(templateStates["Parallax Totem"]);
    delete templateStates["Parallax Totem"];
    p = { ...p, templateStates };
  }

  // Retain older Curved Parallax projects after narrowing its curvature range.
  if (p?.template === "Curved Parallax" && Number.isFinite(p.settings?.curvature)) {
    const limit = (v) => Math.max(-150, Math.min(75, v));
    p = { ...p, settings: { ...p.settings, curvature: limit(p.settings.curvature) },
      keyframes: { ...p.keyframes, ...(p.keyframes?.curvature ? {
        curvature: p.keyframes.curvature.map((frame) => ({ ...frame, value: limit(frame.value) })),
      } : {}) } };
  }

  if (p?.template === "Curved Parallax" && Number.isFinite(p.settings?.scatter)) {
    const limit = (v) => Math.max(0, Math.min(30, v));
    p = { ...p, settings: { ...p.settings, scatter: limit(p.settings.scatter) },
      keyframes: { ...p.keyframes, ...(Array.isArray(p.keyframes?.scatter) ? {
        scatter: p.keyframes.scatter.map((frame) => ({ ...frame, value: limit(frame.value) })),
      } : {}) } };
  }

  if (p?.template === "Spiral Stream") p = { ...p, template: "Cards Spiral" };
  if (p?.templateStates?.["Spiral Stream"]) {
    const templateStates = { ...p.templateStates };
    templateStates["Cards Spiral"] ??= templateStates["Spiral Stream"];
    delete templateStates["Spiral Stream"];
    p = { ...p, templateStates };
  }

  if (p?.template === "Depth Stack Scroll") p = { ...p, template: "Depth Scroll" };
  if (p?.templateStates?.["Depth Stack Scroll"]) {
    const templateStates = { ...p.templateStates };
    templateStates["Depth Scroll"] ??= templateStates["Depth Stack Scroll"];
    delete templateStates["Depth Stack Scroll"];
    p = { ...p, templateStates };
  }

  // Retired tunnel projects retain their media/settings using Cards Spiral.
  if (p?.template === "Card Tunnel") p = { ...p, template: "Cards Spiral" };
  if (p?.templateStates?.["Card Tunnel"]) {
    const templateStates = { ...p.templateStates };
    templateStates["Cards Spiral"] ??= templateStates["Card Tunnel"];
    delete templateStates["Card Tunnel"];
    p = { ...p, templateStates };
  }

  if (p?.template === "Totem Wall") {
    p = { ...p, template: "Cylinder Roll", settings: { ...p.settings, tiltZ: -(p.settings?.tilt ?? 0), direction: 1, cylinderSize: 80 } };
  }
  if (p?.templateStates?.["Totem Wall"]) {
    const templateStates = { ...p.templateStates };
    const old = templateStates["Totem Wall"];
    templateStates["Cylinder Roll"] ??= { ...old, settings: { ...old.settings, tiltZ: -(old.settings?.tilt ?? 0), direction: 1, cylinderSize: 80 } };
    delete templateStates["Totem Wall"];
    p = { ...p, templateStates };
  }

  // Preserve active and inactive settings saved under the previous name.
  if (p?.template === "Orbit Globe") p = { ...p, template: "Globe Gallery" };
  if (p?.templateStates?.["Orbit Globe"]) {
    const templateStates = { ...p.templateStates };
    templateStates["Globe Gallery"] ??= templateStates["Orbit Globe"];
    delete templateStates["Orbit Globe"];
    p = { ...p, templateStates };
  }

  // Retired template: keep old files loadable using the remaining globe motion.
  if (p?.template === "Card Globe") p = { ...p, template: "Globe Gallery" };
  if (p?.templateStates?.["Card Globe"]) {
    const templateStates = { ...p.templateStates };
    templateStates["Globe Gallery"] ??= templateStates["Card Globe"];
    delete templateStates["Card Globe"];
    p = { ...p, templateStates };
  }

  if (p?.template === "Globe Gallery" && p.settings) {
    // Bring older saved values into the template-specific size ranges.
    const settings = { ...p.settings };
    if (Number.isFinite(settings.cardSize)) settings.cardSize = Math.max(10, Math.min(25, settings.cardSize));
    if (Number.isFinite(settings.globeSize)) settings.globeSize = Math.max(50, settings.globeSize);
    p = { ...p, settings };
  }
  if (p?.template === "Globe Gallery" && p.settings && p.settings.rowTilt === undefined) {
    p = { ...p, settings: { ...p.settings, rowTilt: p.settings.tilt ?? 30, globeSize: p.settings.globeSize ?? 50 } };
  }
  if (p?.template === "Sphere Cascade" && p.settings && p.settings.cascadeVersion !== 1) {
    p = { ...p, settings: { ...p.settings, curvature: 65, direction: 1, tiltZ: -(p.settings.tilt ?? 0), cascadeVersion: 1 } };
  }
  if (p?.template === "Sphere Wall" && p.settings && p.settings.curvature === undefined) {
    p = { ...p, settings: { ...p.settings, curvature: 65, direction: -1, tiltX: 0, tiltZ: -(p.settings.tilt ?? 0) } };
  }
  if (p?.settings && p.settings.tiltZ === undefined && p.settings.tiltY !== undefined) {
    p = { ...p, settings: { ...p.settings, tiltZ: p.settings.tiltY } };
  }
  // Preserve legacy orientation when migrating the template name.
  if (p?.template === "Showcase Stream") {
    const settings = { ...p.settings };
    settings.tiltX ??= Math.asin(Math.max(-0.95, Math.min(0.95, (settings.opening ?? 55) / 100))) * 180 / Math.PI;
    settings.tiltY ??= 0;
    p = { ...p, template: "Ring Orbit", settings };
  }
  if (p?.templateStates?.["Showcase Stream"]) {
    const templateStates = { ...p.templateStates };
    const legacy = validateProject({ ...p, ...templateStates["Showcase Stream"], template: "Showcase Stream", templateStates: {} });
    templateStates["Ring Orbit"] ??= templateSnapshot(legacy);
    delete templateStates["Showcase Stream"];
    p = { ...p, templateStates };
  }

  // A reverted change briefly saved projects as version 3; their data is
  // version-2 compatible (extra "Frame" card ratios are simply ignored).
  if (p?.version === 3) p = { ...p, version: 2 };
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
  // Bring older radius values into the expanded Cards Spiral range.
  if (Number.isFinite(p.settings.spiralRadius)) {
    const limit = (value) => Math.max(37.5, Math.min(300, value));
    p = { ...p, settings: { ...p.settings, spiralRadius: limit(p.settings.spiralRadius) },
      keyframes: { ...p.keyframes, ...(Array.isArray(p.keyframes.spiralRadius) ? {
        spiralRadius: p.keyframes.spiralRadius.map((frame) => ({ ...frame, value: limit(frame.value) })),
      } : {}) } };
  }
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
    transitions: normalizeTransitions(p.transitions, p.duration),
    settings: { ...templateDefaults(p.template).settings, ...p.settings },
    logo: normalizeLogo(p.logo),
  };
}
