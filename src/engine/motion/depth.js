import { TAU, mod, clamp, hash, edge, stepped } from "./math.js";
import {
  footprint,
  gridCapacity,
  ringRadius,
  gapFor,
  gridPage,
} from "./sizing.js";

export function showcase(e) {
  const r = ringRadius(e, e.n, e.size, e.s.ringSize / 20, { tangent: true });
  e.rotation = [Math.asin(clamp(e.s.opening / 100, -0.95, 0.95)), 0, 0];
  for (let i = 0; i < e.n; i++) {
    const a = TAU * (i / e.n + e.phase);
    e.add(i, { x: Math.sin(a) * r, z: Math.cos(a) * r, ry: a, bend: 0.22 });
  }
}
export function coverRing(e, vertical = false) {
  const r = ringRadius(e, e.n, e.size, e.s.ringSize / 20, {
    tangent: true,
    vertical,
  });
  const progress = stepped(e.phase, e.n, 0.35);
  for (let i = 0; i < e.n; i++) {
    const a = TAU * (i / e.n - progress),
      axis = Math.sin(a) * r;
    e.add(i, {
      x: vertical ? 0 : axis,
      y: vertical ? axis : 0,
      z: (Math.cos(a) - 1) * r,
      rx: vertical ? -a : 0,
      ry: vertical ? 0 : a,
    });
  }
}
export function sphereWall(e, variant = "wall") {
  const vertical = variant !== "wall",
    w = e.width(variant === "cascade" ? 1.28 : 2.25);
  const { cols, rows, dx, dy } = gridCapacity(e, w, {
    overscan: 3,
    area: 1.15,
  });
  const cursor = e.phase * e.n,
    shift = mod(cursor),
    offset = Math.floor(cursor);
  const xr = Math.max(16, cols * dx * 1.25),
    yr = Math.max(20, rows * dy * 1.25);
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) {
      const x = (col - (cols - 1) / 2 - (vertical ? 0 : shift)) * dx * 1.08;
      const y = (row - (rows - 1) / 2 + (vertical ? shift : 0)) * dy * 1.08;
      const ax = x / xr,
        ay = variant === "totem" ? 0 : y / yr;
      const index = vertical
        ? (row - offset) * 7 + col
        : row * 7 + col + offset;
      e.add(index, {
        x: xr * Math.sin(ax),
        y: variant === "totem" ? y : yr * Math.sin(ay),
        z: -(1 - Math.cos(ax)) * xr - (1 - Math.cos(ay)) * yr,
        ry: ax,
        rx: -ay,
        width: w,
        bend: 0.08,
      });
    }
}
export function globe(e, orbit = false) {
  if (orbit) {
    const w = e.width(2.8),
      points = [];
    for (let i = 0; i < e.n; i++) {
      const lat = Math.asin(-1 + (2 * (i + 0.5)) / e.n),
        a = i * Math.PI * (3 - Math.sqrt(5)) - e.t;
      points.push({
        x: Math.sin(a) * Math.cos(lat),
        y: Math.sin(lat),
        z: Math.cos(a) * Math.cos(lat),
      });
    }
    let minimum = 2;
    for (let i = 0; i < points.length; i++)
      for (let j = 0; j < i; j++)
        minimum = Math.min(
          minimum,
          Math.hypot(
            points[i].x - points[j].x,
            points[i].y - points[j].y,
            points[i].z - points[j].z,
          ),
        );
    const r = Math.max(2.7, footprint(e, w).diameter / minimum);
    points.forEach((p, i) =>
      e.add(i, { x: p.x * r, y: p.y * r, z: p.z * r, width: w }),
    );
    return;
  }
  // Card dimensions are computed from the reference radius, never the expanded
  // radius. Otherwise growing the globe would grow its cards again recursively.
  const base = 3.9,
    rows = 12,
    bands = [];
  let radius = base;
  for (let row = 0; row < rows; row++) {
    const lat = -Math.PI / 2 + ((row + 0.5) * Math.PI) / rows,
      cols = Math.max(3, Math.round(18 * Math.cos(lat)));
    const w = e.width(((TAU * base * Math.cos(lat)) / cols) * 0.82),
      f = footprint(e, w);
    radius = Math.max(
      radius,
      f.dx / (2 * Math.cos(lat) * Math.tan(Math.PI / cols)),
      f.dy / (2 * Math.tan(Math.PI / (2 * rows))),
    );
    bands.push({ lat, cols, w });
  }
  let slot = 0;
  bands.forEach(({ lat, cols, w }, row) => {
    for (let col = 0; col < cols; col++) {
      const a = TAU * (col / cols - e.phase) + ((row % 2) * Math.PI) / cols;
      e.add(slot++, {
        x: Math.sin(a) * Math.cos(lat) * radius,
        y: Math.sin(lat) * radius,
        z: Math.cos(a) * Math.cos(lat) * radius,
        rx: -lat,
        ry: a,
        width: w,
        bend: 0.18,
      });
    }
  });
}
export function parallaxTotem(e) {
  const maxW = e.width(3.4),
    g = gridCapacity(e, maxW, { overscan: 2 }),
    cursor = e.phase * e.n;
  for (let row = 0; row < g.rows; row++)
    for (let col = 0; col < g.cols; col++) {
      const logical = row + Math.floor(cursor),
        id = logical * g.cols + col;
      e.add(id, {
        x: (col - (g.cols - 1) / 2) * g.dx,
        y: (row - (g.rows - 1) / 2 - mod(cursor)) * g.dy,
        z: -hash(col + 5) * 0.8,
        width: maxW * (0.7 + 0.25 * hash(col + 2)),
        ry: (hash(col) - 0.5) * 0.12,
      });
    }
}
export function tunnel(e) {
  const panel = e.width(4.8),
    gap = gapFor(e, panel),
    half = Math.max(4.4, panel * 0.9),
    stride = panel + gap;
  const layers = Math.min(24, Math.max(3, Math.ceil(64 / stride))),
    cursor = e.phase * e.n;
  for (let layer = 0; layer < layers; layer++)
    for (let side = 0; side < 4; side++) {
      const z = 5 - (layer + mod(cursor)) * stride;
      e.add((layer - Math.floor(cursor)) * 4 + side, {
        x: side === 0 ? -half : side === 2 ? half : 0,
        y: side === 1 ? half : side === 3 ? -half : 0,
        z,
        ry: side % 2 === 0 ? Math.PI / 2 : 0,
        rx: side % 2 === 1 ? Math.PI / 2 : 0,
        width: side % 2 === 0 ? panel : 2 * half - gap,
        height: side % 2 === 0 ? 2 * half - gap : panel,
        surface: 1,
      });
    }
}
export function spiral(e) {
  const count = 24,
    turns = 3.75,
    w = e.width(3.3),
    f = footprint(e, w);
  const r = ringRadius(e, Math.ceil(count / turns), w, e.s.ringSize / 22, {
    tangent: true,
  });
  const height = Math.max(28, count * f.dy);
  for (let i = 0; i < count; i++) {
    const p = mod(i / count + e.phase),
      a = p * TAU * turns;
    e.add(i, {
      x: Math.sin(a) * r,
      y: (0.5 - p) * height,
      z: Math.cos(a) * r - 1,
      ry: a,
      width: w,
      bend: 0.6,
      opacity: edge(p, 0.045),
    });
  }
}
export function depthScroll(e) {
  const w = e.width(2.5),
    f = footprint(e, w),
    count = Math.min(72, Math.max(8, Math.floor(90 / f.diameter)));
  const cursor = e.phase * e.n;
  for (let i = 0; i < count; i++) {
    const logical = i - Math.floor(cursor),
      identity = mod(logical, e.n),
      p = (i + mod(cursor)) / count,
      a = hash(identity + 3) * TAU,
      r = (1.3 + hash(identity + 8) * 9) * Math.max(1, w / 2.5);
    e.add(logical, {
      x: Math.cos(a) * r,
      y: Math.sin(a) * r,
      z: -58 + p * 64,
      width: w,
      opacity: edge(p, 0.08),
    });
  }
}
export function ribbon(e, vertical = false) {
  const w = e.width(vertical ? 3.4 : 3.2),
    f = footprint(e, w),
    pitch = (vertical ? f.dy : f.dx) * 1.15;
  const amount = Math.max(e.n, Math.ceil((vertical ? e.fh : e.fw) / pitch) + 4),
    cursor = e.phase * e.n;
  for (let j = 0; j < amount; j++) {
    const v = (j - (amount - 1) / 2 - mod(cursor)) * pitch,
      angle = clamp(v / 24, -0.9, 0.9);
    e.add(j + Math.floor(cursor), {
      x: vertical ? 0 : v,
      y: vertical ? -v : 0,
      z: -v * v * 0.025,
      rx: vertical ? angle : 0,
      ry: vertical ? 0 : -angle,
      width: w,
    });
  }
}
export function isoCascade(e, focus = false) {
  const progress = focus ? stepped(e.phase, e.n, 0.48) : e.phase,
    w = e.width(4.2),
    f = footprint(e, w, focus ? 1.32 : 1);
  const pitch = f.diameter;
  for (let i = 0; i < e.n; i++) {
    const d = mod(i / e.n + progress) * e.n - e.n / 2;
    e.add(i, {
      x: d * pitch,
      y: d * pitch * 0.4,
      z: -Math.abs(d) * 0.4,
      ry: -0.65,
      rx: 0.08,
      rz: -0.13,
      width: w,
      scale: focus ? 1 + 0.32 * Math.exp(-d * d) : 1,
      opacity: edge((d + e.n / 2) / e.n, 0.06),
    });
  }
}
export function isoOrbit(e) {
  const w = e.width(1.65),
    g = gridCapacity(e, w, { area: 0.7 }),
    count = Math.min(g.count, e.n);
  const cols = Math.min(g.cols, Math.ceil(Math.sqrt(count))),
    rows = Math.ceil(count / cols);
  e.rotation = [0.95, 0.15, Math.sin(e.t) * 0.26 - 0.3];
  const page = gridPage(e, count),
    offset = page.offset;
  for (let i = 0; i < count; i++)
    e.add(i + offset, {
      x: ((i % cols) - (cols - 1) / 2) * g.dx,
      y: (Math.floor(i / cols) - (rows - 1) / 2) * g.dy,
      z: 0.12 * Math.sin(e.t + i * 0.65),
      opacity: count < e.n ? edge(page.phase, 0.08) : 1,
      width: w,
    });
}
export function flipGrid(e) {
  const w = e.width(Math.min(4.25, 4.25 * e.ratio)),
    g = gridCapacity(e, w);
  for (let cell = 0; cell < g.count; cell++) {
    const q = e.phase * e.n + cell * 0.18,
      cycle = Math.floor(q),
      f = mod(q),
      turn = stepped(f, 1, 0.45) * TAU;
    e.add(cell + cycle + (turn > Math.PI / 2 ? 1 : 0), {
      x: ((cell % g.cols) - (g.cols - 1) / 2) * g.dx,
      y: ((g.rows - 1) / 2 - Math.floor(cell / g.cols)) * g.dy,
      width: w,
      ry: turn,
    });
  }
}
export function tickerTilt(e) {
  const w = e.width(2.9),
    g = gridCapacity(e, w, { overscan: 3, area: 1.3 }),
    cursor = e.phase * e.n;
  e.rotation = [(e.s.tilt * Math.PI) / 180, 0, 0];
  for (let row = 0; row < g.rows; row++)
    for (let col = 0; col < g.cols; col++) {
      const progress = cursor * (row % 2 ? 1 : -1);
      e.add(row * 7 + col + Math.floor(progress), {
        x: (col - (g.cols - 1) / 2 - mod(progress)) * g.dx,
        y: (row - (g.rows - 1) / 2) * g.dy,
        width: w,
      });
    }
}
