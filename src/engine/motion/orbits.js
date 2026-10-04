import { TAU, mod, stepped, signed, edge, pulse } from "./math.js";
import { footprint, ringRadius } from "./sizing.js";
export function orbitShowcase(e, bloom = false) {
  const f = footprint(e, e.size),
    r = ringRadius(e, e.n, e.size, e.s.ringSize / 20),
    h = Math.max(bloom ? 1.25 : 1.3, r);
  for (let i = 0; i < e.n; i++) {
    const a = TAU * (i / e.n + e.phase),
      front = (Math.cos(a) + 1) / 2;
    e.add(i, {
      x: Math.sin(a) * r,
      y: Math.cos(a) * h,
      z: (front - 1) * Math.max(3, f.diameter),
      ry: bloom ? a + Math.PI / 2 : 0,
      rz: bloom ? -0.5 : 0,
      rx: bloom ? -0.25 : 0,
      shade: 0.55 + 0.45 * front,
    });
  }
}
export function orbitCarousel(e) {
  const w = e.width(4.9),
    r = ringRadius(e, e.n, w, 3.5);
  for (let i = 0; i < e.n; i++) {
    const a = TAU * (i / e.n - stepped(e.phase, e.n, 0.3));
    e.add(i, {
      x: Math.sin(a) * r,
      z: (Math.cos(a) - 1) * r,
      width: w,
      shade: 0.6 + (0.4 * (Math.cos(a) + 1)) / 2,
    });
  }
}
export function photoOrbit(e) {
  const r = ringRadius(e, e.n, e.size, 2.8);
  for (let i = 0; i < e.n; i++) {
    const a = TAU * (i / e.n - e.phase);
    e.add(i, { x: Math.sin(a) * r, y: Math.cos(a) * r, z: i * 0.002 });
  }
}
export function focusOrbit(e) {
  const spin = stepped(e.phase, 5, 0.25),
    focus = pulse(mod(e.phase * 5), 0.03, 0.22, 0.72, 0.99);
  const r = ringRadius(e, e.n, e.size, e.s.ringSize / 20),
    zoom = 1 + 1.4 * focus;
  for (let i = 0; i < e.n; i++) {
    const a = TAU * (i / e.n - spin);
    e.add(i, {
      x: Math.sin(a) * r * zoom,
      y: (Math.cos(a) * r - r * focus) * zoom,
      z: Math.cos(a) * 0.1,
      scale: zoom,
    });
  }
}
export function vortex(e) {
  const f = footprint(e, e.size, 1.24),
    inner = ringRadius(e, e.n, e.size * 1.24, e.s.ringSize / 12);
  for (let ring = 0; ring < 3; ring++)
    for (let i = 0; i < e.n; i++) {
      const a = TAU * (i / e.n + (ring % 2 ? -e.phase : e.phase)) + ring * 0.3,
        r = inner + ring * f.diameter;
      e.add(i, {
        x: Math.cos(a) * r,
        y: Math.sin(a) * r,
        z: -ring * 2.4,
        rz: a - Math.PI / 2,
        rx: 0.3,
        scale: 1 + ring * 0.12,
        bend: 0.28,
      });
    }
}
export function wheel(e, variant = "spin") {
  const bottom = variant === "bottom",
    carousel = variant === "carousel",
    progress = carousel ? stepped(e.phase, e.n, 0.4) : e.phase;
  const radius = ringRadius(
    e,
    e.n,
    e.size,
    carousel ? 6.5 : bottom ? 5.2 : 3.2,
  );
  for (let i = 0; i < e.n; i++) {
    const a = TAU * (i / e.n - progress);
    e.add(i, {
      x: Math.sin(a) * radius,
      y: Math.cos(a) * radius - (carousel ? radius : bottom ? radius : 0),
      rz: -a,
      z: -i * 0.001,
      scale: carousel ? 0.94 : 1,
    });
  }
}
export function coverFlow(e, vertical = false) {
  const cursor = stepped(e.phase, e.n, 0.4) * e.n,
    f = footprint(e, e.size),
    pitch = vertical ? f.dy : f.dx;
  for (let i = 0; i < e.n; i++) {
    const d = signed(i - cursor, e.n),
      amount = Math.min(1, Math.abs(d)),
      axis = d * pitch;
    e.add(i, {
      x: vertical ? 0 : axis,
      y: vertical ? -axis : 0,
      z: -amount * 0.9,
      ry: vertical ? 0 : -Math.sign(d) * amount * 0.7,
      rx: vertical ? -Math.sign(d) * amount * 0.7 : 0,
      scale: 1 - 0.12 * amount,
      opacity: edge((d + e.n / 2) / e.n, 0.05),
    });
  }
}
export function carouselFlow(e) {
  const cursor = stepped(e.phase, e.n, 0.22) * e.n,
    w = e.width(8),
    f = footprint(e, w),
    contrast = Math.max(0, Math.min(100, e.s.sizeContrast ?? 24)) / 100,
    backFade = Math.max(0, Math.min(100, e.s.fade ?? 0)) / 100;
  for (let i = 0; i < e.n; i++) {
    const d = signed(i - cursor, e.n),
      recession = 1 - Math.exp(-d * d * 3);
    e.add(i, {
      x: d * f.dx,
      width: w,
      // All centers share the same depth, so zero contrast also means equal projected widths.
      scale: 1 - 0.75 * contrast * recession,
      // This flat carousel expresses depth through focus rather than z position.
      // Preserve the wrap transition independently of the user-controlled fade.
      opacity: edge((d + e.n / 2) / e.n, 0.04) * (1 - backFade * recession),
    });
  }
}
export function focusSlider(e) {
  const cursor = stepped(e.phase, e.n, 0.25) * e.n,
    w = e.width(7.7),
    f = footprint(e, w);
  for (let i = 0; i < e.n; i++) {
    const d = signed(i - cursor, e.n),
      focus = Math.exp(-d * d * 4);
    e.add(i, {
      x: d * f.dx,
      y: Math.sign(d) * (i % 2 ? 1 : -1) * (1 - focus) * f.h * 0.25,
      width: w,
      scale: 0.5 + 0.5 * focus,
      z: focus,
      opacity: edge((d + e.n / 2) / e.n, 0.04),
    });
  }
}
