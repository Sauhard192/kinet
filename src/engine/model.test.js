import test from "node:test";
import assert from "node:assert/strict";
import {
  valueAt,
  settingsAt,
  initialProject,
  validateProject,
  templates,
  switchTemplate,
  templateDefaults,
  resetTemplateProperties,
  resetCardSettings,
  templatePropertiesAtDefaults,
  resetPosition,
  positionAtDefaults,
} from "./model.js";
test("keyframes interpolate independent of insertion order and hold outside the range", () => {
  const p = [
    { time: 8, value: 80 },
    { time: 2, value: 20 },
  ];
  assert.equal(valueAt(p, 5, 0), 50);
  assert.equal(valueAt(p, 0, 0), 20);
  assert.equal(valueAt(p, 12, 0), 80);
  assert.equal(valueAt([], 5, 12), 12);
});
test("keyframes are inert at every playback time", () => {
  const p = initialProject();
  p.keyframes.x = [
    { time: 0, value: -20 },
    { time: 10, value: 20 },
  ];
  const plain = initialProject();
  for (const time of [0, 5, 10, 20])
    assert.deepEqual(settingsAt(p, time), settingsAt(plain, time));
  assert.equal(settingsAt(p, 5).radius, 3);
});
test("project roundtrip retains media, text and animation", () => {
  const p = initialProject();
  p.media[0] = { src: "data:image/png;base64,test", name: "test.png" };
  p.texts.push({
    id: "a",
    content: "Hello",
    size: 5,
    x: 50,
    y: 80,
    color: "#ffffff",
  });
  p.keyframes.tilt = [{ time: 0, value: 0 }];
  assert.deepEqual(validateProject(JSON.parse(JSON.stringify(p))), p);
});
test("rejects malformed and unsupported projects", () => {
  assert.throws(() => validateProject({}));
  for (const patch of [
    { duration: 0 },
    { count: 100 },
    { ratio: "bad" },
    { template: "bad" },
    { settings: { x: NaN } },
    { keyframes: { x: [{ time: "oops", value: 3 }] } },
  ])
    assert.throws(() => validateProject({ ...initialProject(), ...patch }));
});
test("all template names are unique", () =>
  assert.equal(new Set(templates.map((t) => t.name)).size, templates.length));
test("Properties reset restores template controls only", () => {
  const p = switchTemplate(initialProject(), "Iso Cascade");
  assert.ok(templatePropertiesAtDefaults(p));
  const defaults = templateDefaults("Iso Cascade");
  const edited = {
    ...p,
    count: 4,
    duration: 7,
    shadow: true,
    cardRatio: defaults.cardRatio === "16:9" ? "1:1" : "16:9",
    settings: { ...p.settings, zoom: 150, isoTilt: 10, isoMotion: 1, x: 12, y: -5, shadowBlur: 6, gradientAngle: 90 },
  };
  assert.ok(!templatePropertiesAtDefaults(edited));
  const reset = resetTemplateProperties(edited);
  assert.ok(templatePropertiesAtDefaults(reset));
  assert.equal(reset.settings.zoom, defaults.settings.zoom);
  assert.equal(reset.settings.isoTilt, defaults.settings.isoTilt);
  assert.equal(reset.settings.isoMotion, defaults.settings.isoMotion);
  // Card ratio belongs to the Card section now: its own reset restores it.
  assert.equal(reset.cardRatio, edited.cardRatio);
  assert.equal(resetCardSettings(edited).cardRatio, defaults.cardRatio);
  // Other sections (Position, Shadow, Background) and project-level values
  // are untouched.
  assert.deepEqual([reset.settings.x, reset.settings.y, reset.settings.shadowBlur, reset.settings.gradientAngle], [12, -5, 6, 90]);
  assert.deepEqual([reset.count, reset.duration, reset.shadow], [4, 7, true]);
  // The remembered template state matches what is shown.
  assert.equal(reset.templateStates["Iso Cascade"].settings.zoom, defaults.settings.zoom);
});
test("Position offsets reach rendering and the Position reset re-centres only them", () => {
  const p = initialProject();
  p.settings.x = 12;
  p.settings.y = -5;
  p.settings.radius = 9;
  assert.deepEqual([settingsAt(p, 3).x, settingsAt(p, 3).y], [12, -5]);
  assert.equal(positionAtDefaults(p), false);
  const reset = resetPosition(p);
  assert.deepEqual([reset.settings.x, reset.settings.y], [0, 0]);
  assert.equal(reset.settings.radius, 9);
  assert.equal(positionAtDefaults(reset), true);
});
