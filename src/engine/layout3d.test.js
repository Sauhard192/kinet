import test from "node:test";
import assert from "node:assert/strict";
import { initialProject, templates } from "./model.js";
import { layout3d, usesThree } from "./layout3d.js";
import { numbersFinite } from "./testHelpers.js";
test("perspective, globe, carousel and flip templates select Three.js; isometric, orbit, carousel, grid and spotlight ones are 2D", () => {
  for (const name of [
    "Ring Orbit",
    "Sphere Wall",
  ])
    assert.ok(usesThree({ ...initialProject(), template: name }), name);
  for (const name of [
    "Grid Reveal",
    "Pop Grid",
    "Column Drift",
    "Diagonal Wipe",
    "Iso Cascade",
    "Iso Focus",
    "Iso Orbit",
    "Orbit Showcase",
    "Orbit Bloom",
    "Photo Orbit",
    "Focus Orbit",
    "Vortex Spin",
    "Wheel Spin",
    "Wheel Spin Bottom",
    "Card Totem",
    "Film Strip",
    "Wheel Carousel",
    "Cover Flow",
    "Cover Flow Vertical",
    "Carousel Flow",
    "Focus Slider",
    "Flip Grid",
    "Ticker Tilt",
    "Center Stage",
    "Deck Peel",
  ])
    assert.equal(
      usesThree({ ...initialProject(), template: name }),
      false,
      name,
    );
});
test("3D transforms stay finite across templates, counts and extreme settings", () => {
  for (const template of templates) {
    const p = initialProject();
    p.template = template.name;
    if (!usesThree(p)) continue;
    for (const count of [1, 12, 24]) {
      p.count = count;
      p.settings.perspective = 50;
      p.settings.cardSize = 60;
      for (const time of [0, 4, 8, 12, 16]) {
        const { cards, size } = layout3d(p, time);
        assert.ok(cards.length > 0 && cards.length <= 256);
        assert.ok(
          cards.every((c) => Number.isInteger(c.i) && c.i >= 0 && c.i < count),
        );
        assert.ok(size > 0);
        for (const card of cards)
          assert.ok(numbersFinite(card), template.name);
      }
    }
  }
});
test("all 3D layouts are deterministic, animate, and return to their starting pose", () => {
  for (const template of templates) {
    const p = { ...initialProject(), template: template.name };
    if (!usesThree(p)) continue;
    assert.deepEqual(layout3d(p, 0), layout3d(p, p.duration), template.name);
    assert.deepEqual(layout3d(p, 2), layout3d(p, 2));
    assert.notDeepEqual(
      layout3d(p, 0).cards,
      layout3d(p, 3).cards,
      template.name,
    );
  }
});
test("3D preview and export ignore legacy keyframes", () => {
  const p = initialProject();
  p.keyframes.cardSize = [
    { time: 0, value: 10 },
    { time: 10, value: 30 },
  ];
  for (const time of [0, 5, 10])
    assert.equal(layout3d(p, time).settings.cardSize, p.settings.cardSize);
});
