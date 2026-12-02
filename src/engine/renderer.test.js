import test from "node:test";
import assert from "node:assert/strict";
import { render, sampleCard, FOCUS_DIM } from "./renderer.js";
import {
  initialProject,
  templates,
  templateDefaults,
  ratios,
} from "./model.js";
function context() {
  return new Proxy(
    {
      createLinearGradient: () => ({ addColorStop() {} }),
      roundRect(x, y, w, h, r) {
        assert.ok([x, y, w, h, r].every(Number.isFinite));
        assert.ok(
          w >= 0 && h >= 0 && r >= 0,
          "Card dimensions must never be negative",
        );
      },
    },
    {
      get: (target, key) => target[key] || (() => {}),
      set: (target, key, value) => {
        target[key] = value;
        return true;
      },
    },
  );
}
globalThis.document = {
  createElement: () => ({ width: 480, height: 560, getContext: context }),
};
// Node has no image decoding: images stay "loading", so cards fall back to
// the neutral sample canvas above.
globalThis.HTMLImageElement ??= class {
  complete = false;
  naturalWidth = 0;
};
globalThis.Image ??= globalThis.HTMLImageElement;
test("every template renders with maximum perspective and card counts across playback", () => {
  for (const template of templates) {
    const p = initialProject();
    p.template = template.name;
    p.count = 24;
    p.settings.perspective = 50;
    p.settings.cardSize = 60;
    for (const t of [0, 4, 8, 12, 16]) {
      const hits = [];
      render(context(), 1080, 1080, p, t, { hitboxes: hits });
      // The per-frame piece cap is tracked as a todo in motion.test.js.
      assert.ok(
        hits.every((h) => Number.isInteger(h.i) && h.i >= 0 && h.i < p.count),
      );
      assert.ok(
        hits.every((h) => h.w > 0 && h.h > 0),
        template.name,
      );
    }
  }
});

test("card aspect changes remain effective in panel layouts", () => {
  // Grid, reveal and panel-fill templates (panelWithoutRatio) ignore card ratio
  // by design, so check templates whose cards keep their own shape.
  const sample = sampleCard(0, true);
  for (const template of ["Stack Slide", "Focus Slider", "Card Toss"]) {
    for (const cardRatio of ["16:9", "3:4", "Auto"]) {
      const p = {
        ...initialProject(),
        ...templateDefaults(template),
        template,
        cardRatio,
      };
      const hits = render(context(), 1080, 1080, p, 0.2);
      assert.ok(hits.length > 0, template);
      const expected =
        cardRatio === "Auto" ? sample.width / sample.height : ratios[cardRatio];
      assert.ok(
        hits.every((h) => Math.abs(h.w / h.h - expected) < 1e-9),
        template + " " + cardRatio,
      );
    }
  }
});

test("cards are drawn without any outline, including bent and sliced cards", () => {
  for (const template of ["Focus Shift", "Card Totem", "Cover Flow", "Iso Cascade", "Diagonal Wipe"]) {
    const p = { ...initialProject(), ...templateDefaults(template), template };
    const ctx = context();
    let strokes = 0;
    ctx.stroke = ctx.strokeRect = () => strokes++;
    const hits = render(ctx, 1080, 1080, p, 0.2);
    assert.ok(hits.length, template);
    assert.equal(strokes, 0, template);
  }
});

test("hovering a slot fades every other card and keeps all of that slot's cards", () => {
  const p = { ...initialProject(), ...templateDefaults("Stack Slide"), template: "Stack Slide" };
  const plain = render(context(), 1080, 1080, p, 2).map((h) => ({ ...h }));
  const focused = render(context(), 1080, 1080, p, 2, { focusSlot: plain[0].i });
  assert.equal(focused.length, plain.length);
  for (const h of focused) {
    const before = plain.find((b) => b.i === h.i && b.cx === h.cx && b.cy === h.cy);
    if (h.i === plain[0].i) assert.equal(h.opacity, before.opacity);
    else assert.ok(Math.abs(h.opacity - before.opacity * FOCUS_DIM) < 1e-12);
  }
  // Without a hovered slot (exports, previews) nothing is faded.
  assert.deepEqual(render(context(), 1080, 1080, p, 2).map((h) => h.opacity), plain.map((h) => h.opacity));
});
