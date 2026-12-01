import test from "node:test";
import assert from "node:assert/strict";
import { render } from "./renderer.js";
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
      assert.ok(hits.length <= 256);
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

test("card aspect changes remain effective in panel and reveal layouts", () => {
  for (const template of ["Focus Shift", "Split Reveal", "Mosaic Wipe"]) {
    for (const cardRatio of ["16:9", "3:4", "Auto"]) {
      const p = {
        ...initialProject(),
        ...templateDefaults(template),
        template,
        cardRatio,
      };
      const hits = render(context(), 1080, 1080, p, 0.2);
      assert.ok(hits.length > 0, template);
      const expected = cardRatio === "Auto" ? 480 / 560 : ratios[cardRatio];
      assert.ok(
        hits.every((h) => Math.abs(h.w / h.h - expected) < 1e-9),
        template + " " + cardRatio,
      );
    }
  }
});

test("selection uses supplied UI tokens without adding a border to exports", () => {
  const p = {
    ...initialProject(),
    ...templateDefaults("Focus Shift"),
    template: "Focus Shift",
  };
  const hits = render(context(), 1080, 1080, p, 0.2);
  assert.ok(hits.length);
  const ctx = context();
  const borders = [];
  ctx.strokeRect = () => borders.push([ctx.strokeStyle, ctx.lineWidth]);
  render(ctx, 1080, 1080, p, 0.2, {
    selected: hits[0].i,
    selectionStyle: { color: "rebeccapurple", width: 5 },
  });
  assert.ok(borders.length);
  assert.ok(
    borders.every(([color, width]) => color === "rebeccapurple" && width === 5),
  );
  borders.length = 0;
  render(ctx, 1080, 1080, p, 0.2);
  assert.equal(borders.length, 0);
});
