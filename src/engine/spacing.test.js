import test from "node:test";
import assert from "node:assert/strict";
import { initialProject, templateDefaults } from "./model.js";
import { motionLayout } from "./motion/index.js";
const project = (name) => ({
  ...initialProject(),
  ...templateDefaults(name),
  template: name,
});
function overlaps(a, b, ratio) {
  const axes = [a.rz, b.rz].flatMap((r) => [
    [Math.cos(r), Math.sin(r)],
    [-Math.sin(r), Math.cos(r)],
  ]);
  const corners = (c) => {
    const w = (c.width * c.scale) / 2,
      h = w / ratio;
    return [
      [-w, -h],
      [w, -h],
      [w, h],
      [-w, h],
    ].map(([x, y]) => [
      c.x + x * Math.cos(c.rz) - y * Math.sin(c.rz),
      c.y + x * Math.sin(c.rz) + y * Math.cos(c.rz),
    ]);
  };
  const ac = corners(a),
    bc = corners(b);
  return axes.every(([x, y]) => {
    const aa = ac.map((p) => p[0] * x + p[1] * y),
      bb = bc.map((p) => p[0] * x + p[1] * y);
    return (
      Math.min(Math.max(...aa), Math.max(...bb)) -
        Math.max(Math.min(...aa), Math.min(...bb)) >
      1e-6
    );
  });
}
test("regular layouts reserve separate card footprints throughout motion at small and large sizes", () => {
  for (const name of [
    "Grid Reveal",
    "Pop Grid",
    "Spotlight Zoom",
    "Ticker Loop",
    "Column Drift",
    "Feed Scroll",
    "Diagonal Carousel",
    "Mosaic Marquee",
    "Grid Zoom Strip",
    "Position Dance",
    "Carousel Flow",
    "Focus Slider",
    "Card Totem",
    "Film Strip",
    "Cover Flow Vertical",
  ])
    for (const cardSize of [8, 30, 70, 100])
      for (const cardRatio of ["1:1", "9:16", "16:9"])
        for (const count of [5, 24])
          for (let frame = 0; frame < 24; frame++) {
            const p = { ...project(name), count, cardRatio };
            p.settings = { ...p.settings, cardSize, gap: 0 };
            const l = motionLayout(p, (p.duration * frame) / 24),
              cards = l.cards.filter((c) => c.opacity > 0.05 && c.scale > 0.01);
            for (let i = 0; i < cards.length; i++)
              for (let j = i + 1; j < cards.length; j++)
                assert.ok(
                  !overlaps(cards[i], cards[j], l.ratio),
                  `${name}: size ${cardSize}, ${cardRatio}, frame ${frame}, cards ${i}/${j}`,
                );
          }
});
test("larger cards reduce grid and wall density without changing saved slots or uploads", () => {
  for (const name of [
    "Grid Reveal",
    "Pop Grid",
    "Flip Grid",
    "Sphere Wall",
    "Sphere Cascade",
    "Totem Wall",
    "Parallax Totem",
  ]) {
    const p = {
        ...project(name),
        count: 24,
        media: Array.from({ length: 30 }, (_, i) => ({ id: i })),
      },
      before = structuredClone(p);
    const small = motionLayout(
      { ...p, settings: { ...p.settings, cardSize: 10 } },
      1,
    );
    const large = motionLayout(
      { ...p, settings: { ...p.settings, cardSize: 80 } },
      1,
    );
    assert.ok(large.cards.length < small.cards.length, name);
    assert.deepEqual(p, before);
  }
});
test("rings and globes expand with card size and keep their card count", () => {
  for (const name of [
    "Showcase Stream",
    "Cover Ring",
    "Cover Ring Vertical",
    "Card Globe",
    "Orbit Globe",
    "Photo Orbit",
    "Wheel Spin",
    "Orbit Showcase",
  ]) {
    const p = { ...project(name), count: 12 };
    const small = motionLayout(
      { ...p, settings: { ...p.settings, cardSize: 10 } },
      0,
    );
    const large = motionLayout(
      { ...p, settings: { ...p.settings, cardSize: 100 } },
      0,
    );
    const extent = (l) =>
      Math.max(...l.cards.map((c) => Math.hypot(c.x, c.y, c.z)));
    assert.equal(small.cards.length, large.cards.length, name);
    assert.ok(extent(large) > extent(small), name);
  }
});
test("Auto spacing reserves tall images and Gap expands vertical strips", () => {
  const p = { ...project("Card Totem"), cardRatio: "Auto" };
  const square = motionLayout(p, 1, { aspectFor: () => 1 });
  const tall = motionLayout(p, 1, { aspectFor: (i) => (i % 2 ? 2 : 0.4) });
  const spaced = motionLayout(
    { ...p, settings: { ...p.settings, gap: 80 } },
    1,
    { aspectFor: (i) => (i % 2 ? 2 : 0.4) },
  );
  const pitch = (l) => Math.abs(l.cards[1].y - l.cards[0].y);
  assert.equal(tall.ratio, 0.4);
  assert.ok(pitch(tall) > pitch(square));
  assert.ok(pitch(spaced) > pitch(tall));
  assert.ok(pitch(tall) > tall.cards[0].width / 0.4);
});
test("reduced density still cycles through all active media slots", () => {
  for (const name of [
    "Grid Reveal",
    "Pop Grid",
    "Sphere Wall",
    "Column Drift",
    "Iso Orbit",
    "Depth Stack Scroll",
  ]) {
    const p = { ...project(name), count: 24 };
    p.settings = { ...p.settings, cardSize: 100 };
    const seen = new Set();
    for (let f = 0; f < 240; f++)
      for (const c of motionLayout(p, (p.duration * f) / 240).cards)
        if (c.opacity > 0.1) seen.add(c.i);
    assert.equal(seen.size, p.count, name);
  }
});
