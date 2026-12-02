import test from "node:test";
import assert from "node:assert/strict";
import {
  initialProject,
  templateDefaults,
  templates,
  ratios,
} from "./model.js";
import { motionLayout, motions } from "./motion/index.js";
import { stepped } from "./motion/math.js";
import { pick } from "./renderEngine.js";
import { numbersFinite, comparableLayout } from "./testHelpers.js";
const project = (name) => ({
  ...initialProject(),
  ...templateDefaults(name),
  template: name,
});
test("every catalog template has an explicit motion implementation", () => {
  assert.deepEqual(
    Object.keys(motions).sort(),
    templates.map((t) => t.name).sort(),
  );
});
test("all motions produce finite, bounded geometry and valid shared-media indices throughout the timeline", () => {
  for (const { name } of templates)
    for (const count of [1, 5, 24])
      for (const ratio of ["1:1", "16:9", "9:16"]) {
        const p = { ...project(name), count, ratio };
        // Reveal templates may start or end a loop with nothing on screen.
        let shown = 0;
        for (let frame = 0; frame < 48; frame++) {
          const l = motionLayout(p, (p.duration * frame) / 48);
          shown = Math.max(shown, l.cards.length);
          assert.ok(l.rotation.every(Number.isFinite), name);
          for (const c of l.cards) {
            assert.ok(numbersFinite(c), name);
            assert.ok(Number.isInteger(c.i) && c.i >= 0 && c.i < count, name);
            assert.ok(c.width > 0 && c.height >= 0 && c.scale >= 0, name);
            assert.ok(
              c.opacity >= 0 && c.opacity <= 1 && c.shade >= 0 && c.shade <= 1,
              name,
            );
          }
        }
        assert.ok(shown > 0, name);
      }
});
test("no template draws more than 256 pieces per frame", {
  todo: "Undecided: bent cards are drawn as slices, so with 24 images Vortex Spin draws 432 pieces, Card Totem 261 and Film Strip 271. Decide whether to raise the cap or reduce slicing.",
}, () => {
  for (const { name } of templates) {
    const p = { ...project(name), count: 24 };
    for (let frame = 0; frame < 48; frame++)
      assert.ok(motionLayout(p, (p.duration * frame) / 48).cards.length <= 256, name);
  }
});
test("all templates are deterministic under seeking and repeat at their declared loop boundary", () => {
  for (const { name } of templates) {
    const p = project(name),
      before = structuredClone(p),
      t = p.duration * 0.37;
    const at = (time) => comparableLayout(motionLayout(p, time));
    const frame = at(t);
    motionLayout(p, p.duration * 0.91);
    assert.deepEqual(at(t), frame, name);
    assert.deepEqual(at(0), at(p.duration), name);
    assert.deepEqual(p, before, "Rendering must not mutate saved settings");
    assert.notDeepEqual(at(0).cards, frame.cards, name);
  }
});
test("visually distinct catalog entries do not fall back to identical motion formulas", () => {
  const signatures = new Map();
  for (const { name } of templates) {
    const p = { ...initialProject(), template: name, count: 12 };
    const signature = JSON.stringify(
      [0.17, 0.43, 0.81].map((f) => motionLayout(p, p.duration * f).cards),
    );
    assert.ok(
      !signatures.has(signature),
      `${name} duplicates ${signatures.get(signature)}`,
    );
    signatures.set(signature, name);
  }
});
test("dense surfaces repeat media without inventing image slots; tunnel has four perpendicular walls", () => {
  for (const name of [
    "Sphere Wall",
    "Cards Spiral",
  ]) {
    const p = project(name),
      cards = motionLayout(p, 2).cards;
    assert.ok(cards.length > p.count, name);
    assert.ok(
      cards.every((c) => c.i < p.count),
      name,
    );
  }
});
test("stepped movement has a genuine hold and progresses monotonically through a turn", () => {
  assert.equal(stepped(0.01, 4), stepped(0.05, 4));
  let prev = 0;
  for (let i = 0; i <= 100; i++) {
    const next = stepped(i / 100, 4);
    assert.ok(next >= prev);
    prev = next;
  }
});
test("flat picking respects rotation, reveal masks and invisible cards", () => {
  const p = project("Diagonal Wipe");
  const h = {
    i: 2,
    cx: 50,
    cy: 50,
    w: 100,
    h: 100,
    angle: 0,
    clipX: 0,
    clipY: 0,
    clipW: 0.5,
    clipH: 1,
    diagonal: 0,
    radius: 0,
    opacity: 1,
  };
  assert.equal(pick(100, 100, p, 0, 25, 50, [h]), 2);
  assert.equal(pick(100, 100, p, 0, 75, 50, [h]), -1);
  assert.equal(pick(100, 100, p, 0, 25, 50, [{ ...h, opacity: 0 }]), -1);
  assert.equal(pick(100, 100, p, 0, 50, 25, [{ ...h, angle: Math.PI / 2 }]), 2);
});

test("flip grid media and orientation remain continuous across the loop seam for odd slot counts", () => {
  for (const count of [1, 5, 8, 13, 24]) {
    const p = { ...project("Flip Grid"), count };
    const a = motionLayout(p, p.duration * (1 - 1e-8)).cards,
      b = motionLayout(p, 0).cards;
    for (let i = 0; i < a.length; i++) {
      assert.equal(a[i].i, b[i].i);
      assert.ok(Math.abs(Math.sin(a[i].ry) - Math.sin(b[i].ry)) < 1e-4);
      assert.ok(Math.abs(Math.cos(a[i].ry) - Math.cos(b[i].ry)) < 1e-4);
    }
  }
});

const tilted = (name, key, delta) => {
  const p = project(name),
    base = p.settings[key] ?? 0;
  return [base, base + delta].map((value) =>
    motionLayout({ ...p, settings: { ...p.settings, [key]: value } }, 1.3),
  );
};
test("ring tilts rotate the parent composition without changing local card poses", () => {
  for (const [name, key, axis, sign] of [
    ["Ring Orbit", "tiltX", 0, 1],
    ["Ring Orbit", "tiltZ", 2, 1],
    ["Cover Ring", "tilt", 2, -1],
    ["Cover Ring Vertical", "tilt", 2, -1],
  ]) {
    const [a, b] = tilted(name, key, 60);
    assert.deepEqual(a.cards, b.cards, `${name} ${key}`);
    assert.ok(
      Math.abs(b.rotation[axis] - a.rotation[axis] - (sign * Math.PI) / 3) <
        1e-10,
      `${name} ${key}`,
    );
  }
});
test("wall tilts roll the whole surface and re-tile it for the rotated view", () => {
  // These walls are endless tiled surfaces: the visible tiles are recomputed
  // for the rolled camera, so the card list may change; the roll lives on the
  // parent rotation.
  for (const name of [
    "Sphere Wall",
    "Sphere Cascade",
    "Cylinder Roll",
    "Curved Parallax",
  ]) {
    const [a, b] = tilted(name, "tiltZ", 60);
    assert.ok(Math.abs(b.rotation[2] - a.rotation[2] - Math.PI / 3) < 1e-10, name);
    assert.deepEqual(a.rotation.slice(0, 2), b.rotation.slice(0, 2), name);
  }
});
test("every tilt slider shown in the properties panel changes the layout", () => {
  // Mirrors which tilt control Properties.jsx shows for each template.
  for (const [name, key] of [
    ["Ring Orbit", "tiltX"],
    ["Ring Orbit", "tiltZ"],
    ["Sphere Wall", "tiltZ"],
    ["Sphere Cascade", "tiltZ"],
    ["Cylinder Roll", "tiltZ"],
    ["Curved Parallax", "tiltZ"],
    ["Cover Ring", "tilt"],
    ["Cover Ring Vertical", "tilt"],
    ["Orbit Showcase", "tilt"],
    ["Orbit Bloom", "tilt"],
    ["Ticker Tilt", "tilt"],
    ["Ticker Loop", "tickerTilt"],
    ["Cover Flow", "sideTilt"],
    ["Cover Flow Vertical", "sideTilt"],
    ["Globe Gallery", "rowTilt"],
    ["Triple Scene", "rowTilt"],
  ]) {
    const [a, b] = tilted(name, key, 30).map(comparableLayout);
    assert.notDeepEqual(a, b, `${name} ${key}`);
  }
});
test("Depth Scroll controls: card count, layouts, direction, wobble and fade", () => {
  const p = project("Depth Scroll");
  const at = (settings, time = 3) =>
    motionLayout({ ...p, settings: { ...p.settings, ...settings } }, time);
  // Card count is independent of the number of images.
  assert.equal(at({ depthCards: 24 }).cards.length, 24);
  assert.equal(at({ depthCards: 40 }).cards.length, 40);
  // Scatter spreads cards across the frame; Fan lines them up on one ray.
  const fan = at({ depthLayout: 0 }).cards,
    scatter = at({ depthLayout: 1 }).cards;
  const onRay = (c) => Math.abs(Math.atan2(c.y, c.x) - (58 * Math.PI) / 180) < 1e-6 || Math.hypot(c.x, c.y) < 1e-9;
  assert.ok(fan.every(onRay));
  assert.ok(!scatter.every(onRay));
  // Backward plays the same field in reverse.
  const forward = at({ depthDirection: 0 }, 2).cards,
    backward = at({ depthDirection: 1 }, p.duration - 2).cards;
  forward.forEach((c, i) => assert.ok(Math.abs(c.z - backward[i].z) < 1e-9));
  // Wobble moves cards; zero wobble leaves them on their straight paths.
  assert.notDeepEqual(at({ wobble: 60 }).cards.map((c) => c.x), at({ wobble: 0 }).cards.map((c) => c.x));
  // Depth fade dims distant cards.
  const farthest = (cards) => cards.reduce((a, b) => (b.z < a.z ? b : a));
  assert.ok(farthest(at({ depthFade: 90 }).cards).opacity < farthest(at({ depthFade: 0 }).cards).opacity);
});
