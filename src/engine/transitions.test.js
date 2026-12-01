import test from "node:test";
import assert from "node:assert/strict";
import { normalizeTransitions, applyTransitions } from "./transitions.js";

const cards = () => [0, 1, 2].map(() => ({ opacity: 1, scale: 1 }));
const project = (transitions) => ({ duration: 10, transitions });

test("saved projects without per-side flags keep both intro and outro on", () => {
  const config = normalizeTransitions({ enabled: true, intro: { duration: 2 }, outro: { duration: 2 } }, 10);
  assert.equal(config.intro.enabled, true);
  assert.equal(config.outro.enabled, true);
  assert.equal(normalizeTransitions(undefined, 10).enabled, false);
});

test("intro and outro can each be switched off", () => {
  const introOnly = project({ enabled: true, intro: { duration: 2 }, outro: { enabled: false, duration: 2 } });
  const atStart = cards(), atEnd = cards();
  applyTransitions(atStart, introOnly, 0, 10, 10);
  applyTransitions(atEnd, introOnly, 9.9, 10, 10);
  assert.ok(atStart.every((c) => c.opacity < 0.01), "intro still plays");
  assert.ok(atEnd.every((c) => c.opacity === 1), "outro is off");

  const outroOnly = project({ enabled: true, intro: { enabled: false, duration: 2 }, outro: { duration: 2 } });
  const start = cards(), end = cards();
  applyTransitions(start, outroOnly, 0, 10, 10);
  applyTransitions(end, outroOnly, 9.99, 10, 10);
  assert.ok(start.every((c) => c.opacity === 1), "intro is off");
  assert.ok(end.every((c) => c.opacity < 0.05), "outro still plays");
});

test("the master switch still turns both off, and only playing sides share the loop", () => {
  const off = cards();
  applyTransitions(off, project({ enabled: false, intro: { duration: 2 }, outro: { duration: 2 } }), 0, 10, 10);
  assert.ok(off.every((c) => c.opacity === 1));
  // A long intro is not shortened to make room for an outro that is off.
  const config = normalizeTransitions({ enabled: true, intro: { duration: 8 }, outro: { enabled: false, duration: 8 } }, 10);
  assert.equal(config.intro.duration, 8);
});
