import { mod, mix, ease, ramp, pulse, stepped, hash } from "./math.js";
import { footprint, gridCapacity, gridPage } from "./sizing.js";
export function gridReveal(e, pop = false) {
  const baseCols = Math.ceil(Math.sqrt(e.n * (pop ? 1.5 : 1))),
    baseRows = Math.ceil(e.n / baseCols);
  const base = Math.min(
    (e.fw * 0.82) / baseCols,
    ((e.fh * 0.82) / baseRows) * e.ratio,
  );
  const w = e.width(base),
    g = gridCapacity(e, w),
    page = gridPage(e, g.count);
  for (let i = 0; i < g.count; i++) {
    const p = mod(page.phase - (pop ? i / g.count : (i / g.count) * 0.2));
    const show = pop
      ? pulse(p, 0, 0.15, 0.66, 0.9)
      : pulse(p, 0, 0.13, 0.68, 0.96);
    e.add(page.offset + i, {
      x: ((i % g.cols) - (g.cols - 1) / 2) * g.dx,
      y: ((g.rows - 1) / 2 - Math.floor(i / g.cols)) * g.dy,
      width: w,
      scale: 0.001 + 0.999 * show,
      opacity: show,
    });
  }
}
export function spotlightZoom(e) {
  const cols = Math.ceil(Math.sqrt(e.n)),
    w = e.width((Math.min(e.fw, e.fh * e.ratio) * 0.82) / cols),
    g = gridCapacity(e, w);
  const page = gridPage(e, g.count),
    q = page.phase * g.count,
    active = Math.floor(q),
    focus = pulse(mod(q), 0, 0.25, 0.68, 1);
  const hero = mix(w, Math.max(w, e.fitWidth * 0.96), focus),
    f = footprint(e, hero);
  const ax = ((active % g.cols) - (g.cols - 1) / 2) * f.dx,
    ay = ((g.rows - 1) / 2 - Math.floor(active / g.cols)) * f.dy;
  for (let i = 0; i < g.count; i++)
    e.add(page.offset + i, {
      x: ((i % g.cols) - (g.cols - 1) / 2) * f.dx - ax * focus,
      y: ((g.rows - 1) / 2 - Math.floor(i / g.cols)) * f.dy - ay * focus,
      width: i === active ? hero : w,
      shade: i === active ? 1 : 1 - 0.45 * focus,
    });
}
export function ticker(e) {
  const w = e.width(4.2),
    g = gridCapacity(e, w, { overscan: 3, area: 1.3 }),
    angle = -0.105;
  for (let row = 0; row < g.rows; row++)
    for (let col = 0; col < g.cols; col++) {
      const p = e.phase * e.n * (row % 2 ? 1 : -1),
        x = (col - (g.cols - 1) / 2 - mod(p)) * g.dx,
        y = (row - (g.rows - 1) / 2) * g.dy;
      e.add(row * 7 + col + Math.floor(p), {
        x: x * Math.cos(angle) - y * Math.sin(angle),
        y: x * Math.sin(angle) + y * Math.cos(angle),
        rz: angle,
        width: w,
      });
    }
}
export function columnDrift(e) {
  const w = e.width((e.fw - 1.6) / 3),
    g = gridCapacity(e, w, { area: 1 }),
    rows = Math.min(32, g.rows + 3);
  for (let col = 0; col < g.cols; col++)
    for (let row = 0; row < rows; row++) {
      const p = e.phase * e.n * (col % 2 ? -1 : 1);
      e.add(col * 7 + row + Math.floor(p), {
        x: (col - (g.cols - 1) / 2) * g.dx,
        y: (row - (rows - 1) / 2 - mod(p)) * g.dy,
        width: w,
      });
    }
}
export function feedScroll(e) {
  const w = e.width(4.6),
    f = footprint(e, w),
    lanes = Math.min(3, Math.max(1, Math.floor(e.fw / f.dx)));
  const count = Math.min(48, Math.max(3, Math.ceil(e.fh / f.dy) + 3)),
    cursor = stepped(e.phase, e.n, 0.15) * e.n;
  for (let i = 0; i < count; i++) {
    const logical = i + Math.floor(cursor),
      lane = Math.floor(hash(mod(logical, e.n)) * lanes);
    e.add(logical, {
      x: (lane - (lanes - 1) / 2) * f.dx,
      y: (i - (count - 1) / 2 - mod(cursor)) * f.dy,
      width: w,
    });
  }
}
export function diagonalCarousel(e) {
  const w = e.width(3.7),
    f = footprint(e, w),
    total = Math.max(e.n, Math.ceil((e.fw + e.fh) / f.diameter) + 3),
    cursor = e.phase * e.n;
  const pitch = Math.min(f.dx, f.dy);
  for (let i = 0; i < total; i++) {
    const d = (i - (total - 1) / 2 - mod(cursor)) * pitch;
    e.add(i + Math.floor(cursor), { x: d, y: -d, width: w });
  }
}
export function mosaicMarquee(e) {
  const big = e.width(5.5),
    small = e.width(2.55),
    b = footprint(e, big),
    s = footprint(e, small);
  const railOffset = (big + small) / 2 + b.gap,
    groupPitch = big + small + 2 * b.gap;
  const groups = Math.min(24, Math.max(3, Math.ceil(e.fw / groupPitch) + 2)),
    cursor = e.phase * e.n;
  for (let j = 0; j < groups; j++) {
    const x = (j - (groups - 1) / 2 - mod(cursor)) * groupPitch,
      id = (j + Math.floor(cursor)) * 3;
    e.add(id, { x, width: big });
    e.add(id + 1, { x: x + railOffset, y: s.dy / 2, width: small });
    e.add(id + 2, { x: x + railOffset, y: -s.dy / 2, width: small });
  }
}
export function spread(e, vertical = false) {
  const amount = pulse(e.phase, 0.08, 0.4, 0.68, 0.98),
    w = e.width(mix(4, 2.6, amount)),
    g = gridCapacity(e, e.width(2.6)),
    f = footprint(e, w);
  const page = gridPage(e, g.count);
  for (let i = 0; i < g.count; i++) {
    const col = i % g.cols,
      row = Math.floor(i / g.cols),
      stagger = ease(Math.max(0, amount - row * 0.025));
    const x = (col - (g.cols - 1) / 2) * (vertical ? f.dy : f.dx) * stagger,
      y = (row - (g.rows - 1) / 2) * (vertical ? f.dx : f.dy) * stagger;
    e.add(page.offset + i, {
      x: vertical ? y : x,
      y: vertical ? x : y,
      z: -i * 0.003,
      width: w,
    });
  }
}
export function gridZoomStrip(e) {
  const small = e.width(2.8),
    g = gridCapacity(e, small),
    expand = pulse(e.phase, 0.12, 0.35, 0.72, 0.98);
  const w = small * (1 + expand),
    f = footprint(e, w),
    moveX = ramp(expand, 0, 0.7),
    moveY = ramp(expand, 0.7, 1),
    page = gridPage(e, g.count);
  for (let i = 0; i < g.count; i++) {
    const gx = ((i % g.cols) - (g.cols - 1) / 2) * f.dx,
      gy = ((g.rows - 1) / 2 - Math.floor(i / g.cols)) * f.dy;
    const sx = (i - (g.count - 1) / 2) * f.dx - Math.sin(e.t) * f.dx * expand;
    e.add(page.offset + i, {
      x: mix(gx, sx, moveX),
      y: gy * (1 - moveY),
      width: w,
    });
  }
}
export function focusShift(e) {
  const cursor = e.phase * e.n,
    active = Math.floor(cursor),
    transition = ramp(mod(cursor), 0.72, 1);
  const hero = e.width(6.2),
    small = e.width(2.25),
    f = footprint(e, small),
    gap = footprint(e, hero).gap;
  const left = -(small + gap) / 2,
    right = (hero + gap) / 2,
    rows = Math.min(
      Math.max(0, e.n - 1),
      Math.max(1, Math.floor((e.fh * 0.88) / f.dy)),
    );
  e.add(active, { x: e.n === 1 ? 0 : left, width: hero });
  e.add(active + 1, {
    x: e.n === 1 ? 0 : left,
    width: hero,
    z: 0.01,
    opacity: transition,
  });
  for (let j = 0; j < rows; j++)
    e.add(active + 1 + j, {
      x: right,
      y: ((rows - 1) / 2 - j) * f.dy,
      width: small,
    });
}
export function heroReel(e) {
  const cursor = e.phase * e.n,
    active = Math.floor(cursor),
    transition = ramp(mod(cursor), 0.65, 1),
    w = e.width(Math.min(1.15, 8.8 / e.n));
  const f = footprint(e, w, 1.08),
    count = Math.min(e.n, Math.max(1, Math.floor((e.fw * 0.88) / f.dx)));
  e.add(active, {
    width: e.fw * 1.05,
    height: e.fh * 1.05,
    surface: 1,
    z: -1,
    shade: 0.55,
  });
  e.add(active + 1, {
    width: e.fw * 1.05,
    height: e.fh * 1.05,
    surface: 1,
    z: -0.9,
    shade: 0.55,
    opacity: transition,
  });
  for (let i = 0; i < count; i++) {
    const center = Math.floor(count / 2),
      focus = i === center ? 1 - transition : i === center + 1 ? transition : 0;
    e.add(active + i - center, {
      x: (i - (count - 1) / 2) * f.dx,
      y: focus * 0.2,
      width: w,
      scale: 1 + focus * 0.08,
      z: 1,
    });
  }
}
export function zoomParallax(e) {
  const cursor = e.phase * e.n,
    active = Math.floor(cursor),
    f = mod(cursor),
    transition = ramp(f, 0.72, 1);
  e.add(active, {
    width: e.fitWidth * (1.06 + 0.12 * f),
    x: (f - 0.5) * 0.3,
    z: 0,
  });
  e.add(active + 1, {
    width: e.fitWidth * 1.06,
    x: (0.5 - f) * 0.3,
    z: 0.01,
    opacity: transition,
  });
}
export function splitReveal(e) {
  const cursor = e.phase * Math.ceil(e.n / 2),
    pair = Math.floor(cursor) * 2,
    f = mod(cursor),
    w = e.width(4.3),
    pitch = footprint(e, w).dx;
  for (let side = 0; side < 2; side++) {
    e.add(pair + side, { x: (side - 0.5) * pitch, width: w });
    const open = ramp(f, 0.05 + side * 0.14, 0.62 + side * 0.14);
    e.add(pair + side + 2, {
      x: (side - 0.5) * pitch,
      width: w,
      z: 0.01,
      clipX: side ? 1 - open : 0,
      clipW: open,
    });
  }
}

export function wipe(e, variant) {
  const cursor = e.phase * e.n,
    active = Math.floor(cursor),
    f = mod(cursor),
    w = e.fitWidth;
  e.add(active, { width: w });
  if (variant === "diagonal") {
    const open = ramp(f, 0.25, 0.92);
    e.add(active + 1, {
      width: w,
      z: 0.01,
      clipW: open * 1.25,
      diagonal: 0.25,
    });
  } else if (variant === "stripe") {
    for (let strip = 0; strip < 7; strip++) {
      const open = ramp(f, 0.12 + strip * 0.045, 0.6 + strip * 0.045);
      e.add(active + 1, {
        width: w,
        z: 0.01,
        clipX: strip / 7,
        clipW: 1 / 7,
        clipH: open,
      });
    }
  } else {
    for (let row = 0; row < 4; row++)
      for (let col = 0; col < 4; col++) {
        const open = ramp(
          f,
          0.1 + (row + col) * 0.04,
          0.57 + (row + col) * 0.04,
        );
        e.add(active + 1, {
          width: w,
          z: 0.01,
          clipX: (col + 0.5 - open * 0.5) / 4,
          clipY: (row + 0.5 - open * 0.5) / 4,
          clipW: open / 4,
          clipH: open / 4,
        });
      }
  }
}
