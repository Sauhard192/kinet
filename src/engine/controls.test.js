import test from "node:test";
import assert from "node:assert/strict";
import { getTemplateControls, normalizeControlValue } from "./controls.js";
import {
  templates,
  templateDefaults,
  initialProject,
  validateProject,
  switchTemplate,
  settingsAt,
} from "./model.js";
test("every template default lies inside recommended and hard ranges", () => {
  for (const { name } of templates)
    for (const [key, c] of Object.entries(getTemplateControls(name))) {
      assert.ok(
        c.hardRange[0] <= c.sliderRange[0] &&
          c.sliderRange[1] <= c.hardRange[1],
        `${name} ${key} limits`,
      );
      assert.ok(
        c.default >= c.sliderRange[0] && c.default <= c.sliderRange[1],
        `${name} ${key} default`,
      );
      assert.equal(templateDefaults(name).settings[key], c.default);
    }
});
test("layout ranges vary while general controls remain shared", () => {
  const wall = getTemplateControls("Sphere Wall"),
    strip = getTemplateControls("Film Strip");
  assert.notDeepEqual(wall.cardSize.sliderRange, strip.cardSize.sliderRange);
  assert.deepEqual(wall.tilt.sliderRange, strip.tilt.sliderRange);
  assert.deepEqual(wall.tilt.hardRange, strip.tilt.hardRange);
  assert.equal(normalizeControlValue("Sphere Wall", "cardSize", 90), 90);
  assert.equal(normalizeControlValue("Sphere Wall", "cardSize", 999), 200);
  assert.throws(() => normalizeControlValue("Sphere Wall", "cardSize", NaN));
});
test("custom values and keyframes survive roundtrip and template switching beyond slider ranges", () => {
  let p = {
    ...initialProject(),
    ...templateDefaults("Sphere Wall"),
    template: "Sphere Wall",
  };
  p.settings.cardSize = 120;
  p.keyframes.cardSize = [
    { time: 0, value: 110 },
    { time: 10, value: 150 },
  ];
  p = validateProject(JSON.parse(JSON.stringify(p)));
  assert.equal(p.settings.cardSize, 120);
  assert.equal(settingsAt(p, 5).cardSize, 120);
  p = switchTemplate(switchTemplate(p, "Film Strip"), "Sphere Wall");
  assert.equal(p.settings.cardSize, 120);
  assert.equal(p.keyframes.cardSize[1].value, 150);
});
test("imports reject unsafe settings and keyframes including inactive templates", () => {
  const p = initialProject();
  p.settings.cardSize = 201;
  assert.throws(() => validateProject(p), /Card size/);
  p.settings.cardSize = 21;
  p.keyframes.gap = [{ time: 1, value: -1 }];
  assert.throws(() => validateProject(p), /Gap/);
  p.keyframes = {};
  p.templateStates = {
    "Sphere Wall": {
      ...templateDefaults("Sphere Wall"),
      settings: {
        ...templateDefaults("Sphere Wall").settings,
        perspective: 101,
      },
    },
  };
  assert.throws(() => validateProject(p), /Perspective/);
});
