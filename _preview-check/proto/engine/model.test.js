import test from "node:test";
import assert from "node:assert/strict";
import {
  valueAt,
  settingsAt,
  initialProject,
  validateProject,
  templates,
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
  p.settings.x = 7;
  for (const time of [0, 5, 10, 20]) assert.equal(settingsAt(p, time).x, 7);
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
