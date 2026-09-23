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
        for (let frame = 0; frame < 48; frame++) {
          const l = motionLayout(p, (p.duration * frame) / 48);
          assert.ok(l.cards.length > 0 && l.cards.length <= 256, name);
          assert.ok(l.rotation.every(Number.isFinite), name);
          for (const c of l.cards) {
            assert.ok(Object.values(c).every(Number.isFinite), name);
            assert.ok(Number.isInteger(c.i) && c.i >= 0 && c.i < count, name);
            assert.ok(c.width > 0 && c.height >= 0 && c.scale >= 0, name);
            assert.ok(
              c.opacity >= 0 && c.opacity <= 1 && c.shade >= 0 && c.shade <= 1,
              name,
            );
          }
        }
      }
});
test("all templates are deterministic under seeking and repeat at their declared loop boundary", () => {
  for (const { name } of templates) {
    const p = project(name),
      before = structuredClone(p),
      t = p.duration * 0.37;
    const frame = motionLayout(p, t);
    motionLayout(p, p.duration * 0.91);
    assert.deepEqual(motionLayout(p, t), frame, name);
    assert.deepEqual(motionLayout(p, 0), motionLayout(p, p.duration), name);
    assert.deepEqual(p, before, "Rendering must not mutate saved settings");
    assert.notDeepEqual(motionLayout(p, 0).cards, frame.cards, name);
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
    "Card Globe",
    "Card Tunnel",
    "Spiral Stream",
  ]) {
    const p = project(name),
      cards = motionLayout(p, 2).cards;
    assert.ok(cards.length > p.count, name);
    assert.ok(
      cards.every((c) => c.i < p.count),
      name,
    );
  }
  const cards = motionLayout(project("Card Tunnel"), 2).cards;
  assert.ok(cards.some((c) => Math.abs(c.rx) > 1));
  assert.ok(cards.some((c) => Math.abs(c.ry) > 1));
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

test("3D Tilt rotates the parent composition without changing local card poses", () => {
  for (const name of [
    "Showcase Stream",
    "Sphere Wall",
    "Sphere Cascade",
    "Totem Wall",
    "Cover Ring",
    "Cover Ring Vertical",
    "Flip Grid",
    "Orbit Carousel",
    "Cover Flow Vertical",
    "Card Globe",
    "Orbit Globe",
    "Orbit Bloom",
  ]) {
    const p = project(name);
    const a = motionLayout({ ...p, settings: { ...p.settings, tilt: 0 } }, 1.3);
    const b = motionLayout(
      { ...p, settings: { ...p.settings, tilt: 60 } },
      1.3,
    );
    assert.deepEqual(a.cards, b.cards, name);
    assert.ok(
      Math.abs(b.rotation[2] - a.rotation[2] + Math.PI / 3) < 1e-10,
      name,
    );
    assert.deepEqual(a.rotation.slice(0, 2), b.rotation.slice(0, 2), name);
  }
});
test("flat Tilt rotates centers and faces together, preserving distances", () => {
  for (const name of [
    "Grid Reveal",
    "Pop Grid",
    "Spotlight Zoom",
    "Grid Zoom Strip",
    "Mosaic Marquee",
    "Mosaic Wipe",
  ]) {
    const p = project(name);
    const a = motionLayout({ ...p, settings: { ...p.settings, tilt: 0 } }, 1.3);
    const b = motionLayout(
      { ...p, settings: { ...p.settings, tilt: 90 } },
      1.3,
    );
    a.cards.forEach((c, i) => {
      const d = b.cards[i];
      assert.ok(Math.abs(d.x - c.y) < 1e-9, name);
      assert.ok(Math.abs(d.y + c.x) < 1e-9, name);
      assert.ok(Math.abs(d.rz - c.rz + Math.PI / 2) < 1e-9, name);
      assert.equal(d.width, c.width, name);
    });
  }
});
