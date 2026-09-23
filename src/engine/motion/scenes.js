import { footprint, ringRadius, gridCapacity } from "./sizing.js";
import {
  TAU,
  mod,
  ease,
  ramp,
  pulse,
  mix,
  hash,
  signed,
  stepped,
  edge,
  blendPose,
} from "./math.js";

// Interpolate whole compositions so scrubbing and exports see the same transitions.
function composition(e, poses, times) {
  const p = e.phase;
  let j = times.findIndex((t) => t > p) - 1;
  if (j < 0) j = times.length - 2;
  const t = ramp(p, times[j] + (times[j + 1] - times[j]) * 0.35, times[j + 1]);
  for (let i = 0; i < poses[j].length; i++)
    e.cards.push(blendPose(poses[j][i], poses[j + 1][i], t));
}
export function tripleScene(e) {
  const total = Math.max(18, e.n),
    all = [[], [], [], []];
  for (let i = 0; i < total; i++) {
    const col = i % 3,
      row = Math.floor(i / 3),
      count = Math.ceil(total / 3),
      d = signed(i - e.phase * e.n, e.n);
    all[0].push(
      e.pose(i, {
        x: d * footprint(e, e.width(5.8)).dx,
        width: e.width(5.8),
        opacity: i < e.n && Math.abs(d) < 2 ? 1 : 0,
      }),
    );
    all[1].push(
      e.pose(i, {
        x: (col - 1) * footprint(e, e.width(3.05)).dx,
        y:
          (mod(row / count + e.phase * (col % 2 ? -1 : 1)) * count -
            count / 2) *
          footprint(e, e.width(3.05)).dy,
        width: e.width(3.05),
      }),
    );
    all[2].push(
      e.pose(i, {
        x: (col - 1) * footprint(e, e.width(5)).diameter,
        y:
          (row - (count - 1) / 2) * footprint(e, e.width(5)).diameter +
          (col - 1) * 1.1,
        width: e.width(5),
        rz: -0.29,
      }),
    );
    all[3].push(all[0][i]);
  }
  composition(e, all, [0, 0.3, 0.65, 1]);
}
export function collageReel(e) {
  const total = Math.max(24, e.n),
    focus = pulse(e.phase, 0.12, 0.3, 0.65, 0.85),
    active = Math.floor(e.phase * e.n);
  for (let i = 0; i < total; i++) {
    const row = Math.floor(i / 4),
      col = i % 4,
      d = signed(i - active, total);
    const a = e.pose(i, {
      x: (col - 1.5) * 3.4 + (row % 2) * 1.3,
      y: (mod(row / 6 + e.phase) * 6 - 3) * 2.4,
      width: e.width(3.8),
      z: (col % 2) * 0.1,
    });
    const b = e.pose(i, {
      x: d * 9,
      y: 0,
      width: e.width(5.2),
      rz: 0.12 * Math.sin(e.t),
      ry: 0.25 * Math.sin(e.t),
      opacity: Math.abs(d) < 0.5 ? 1 : 0,
    });
    e.cards.push(blendPose(a, b, focus));
  }
}
export function fanShuffle(e) {
  const total = Math.max(18, e.n),
    all = [[], [], [], [], []];
  for (let i = 0; i < total; i++) {
    const deck = i % 6,
      stack = Math.floor(i / 6),
      row = Math.floor(i / 3),
      col = i % 3;
    all[0].push(
      e.pose(i, {
        x: deck * 0.06,
        y: deck * 0.07,
        z: -deck * 0.04,
        width: e.width(4),
        opacity: stack === 0 ? 1 : 0,
      }),
    );
    all[1].push(
      e.pose(i, {
        x: (deck - 2.5) * 1.05,
        y: -Math.abs(deck - 2.5) * 0.3,
        z: -deck * 0.03,
        rz: (deck - 2.5) * -0.13,
        width: e.width(4),
        opacity: stack === 0 ? 1 : 0,
      }),
    );
    all[2].push(
      e.pose(i, {
        x:
          (col - 1) * footprint(e, e.width(3.1)).dx + Math.sin(e.t + row) * 0.7,
        y: (row - 2.5) * footprint(e, e.width(3.1)).dy,
        width: e.width(3.1),
      }),
    );
    all[3].push(
      e.pose(i, {
        x: (col - 1) * 4.5,
        y: Math.sin(e.t + col) * 0.4,
        z: -row * 0.05,
        width: e.width(3.8),
        ry: (col - 1) * 0.18,
      }),
    );
    all[4].push(all[0][i]);
  }
  composition(e, all, [0, 0.18, 0.45, 0.78, 1]);
}
export function sweepRing(e) {
  const all = [[], [], [], [], []];
  for (let i = 0; i < e.n; i++) {
    const d = signed(i - e.phase * e.n, e.n),
      a = TAU * (i / e.n + e.phase);
    all[0].push(
      e.pose(i, {
        x: d * footprint(e, e.width(6)).dx,
        width: e.width(6),
        opacity: Math.abs(d) < 2 ? 1 : 0,
      }),
    );
    all[1].push(
      e.pose(i, {
        x: (i - (e.n - 1) / 2) * 0.3,
        z: -i * 0.03,
        width: e.width(6),
        opacity: 1,
      }),
    );
    all[2].push(
      e.pose(i, {
        x: Math.sin(a) * ringRadius(e, e.n, e.width(3), 3.6),
        y: Math.cos(a) * ringRadius(e, e.n, e.width(3), 3.6),
        width: e.width(3),
        z: Math.cos(a) * 0.1,
      }),
    );
    all[3].push(
      e.pose(i, {
        x: d * footprint(e, e.width(3)).dx,
        width: e.width(3),
        opacity: Math.abs(d) < 3 ? 1 : 0,
      }),
    );
    all[4].push(all[0][i]);
  }
  composition(e, all, [0, 0.26, 0.6, 0.82, 1]);
}
export function deckPeel(e) {
  const cursor = e.phase * e.n,
    active = Math.floor(cursor),
    f = mod(cursor),
    peel = ramp(f, 0.42, 0.95);
  for (let j = e.n - 1; j >= 0; j--) {
    const front = j === 0;
    e.add(active + j, {
      x: front ? peel * 6 : 0,
      y: Math.max(0, j - peel) * 0.32 + (front ? peel * 0.9 : 0),
      z: -Math.max(0, j - peel) * 0.06,
      ry: front ? -peel * 1.45 : 0,
      rz: front ? -peel * 0.16 : 0,
      scale: 1 - Math.max(0, j - peel) * 0.018,
      opacity: front ? 1 - ramp(f, 0.8, 1) : 1,
      bend: front ? peel * 0.9 : 0,
    });
  }
}
export function stackSlide(e) {
  const cursor = e.phase * e.n,
    active = Math.floor(cursor),
    f = mod(cursor),
    move = ramp(f, 0.42, 0.95);
  for (let j = Math.min(e.n - 1, 4); j >= 0; j--)
    e.add(active + j, {
      y: Math.max(0, j - move) * 0.15 + (j === 0 ? -move * 12 : 0),
      z: -Math.max(0, j - move) * 0.08,
      width: e.width(8.2),
      scale: Math.pow(0.95, Math.max(0, j - move)),
      opacity: j === 0 ? 1 - ramp(f, 0.8, 1) : 1,
    });
}
export function cascadeDrop(e) {
  const cursor = e.phase * e.n,
    active = Math.floor(cursor),
    f = mod(cursor),
    drop = ramp(f, 0.05, 0.6);
  for (let j = 2; j >= 0; j--)
    e.add(active - j, {
      y: j === 0 ? mix(12, 0, drop) : 0,
      z: -j * 0.05,
      rz:
        (hash(mod(active - j, e.n)) - 0.5) * 0.18 +
        (j === 0 ? (1 - drop) * 0.5 : 0),
      width: e.width(7.8),
      opacity: j === 0 ? drop : 1,
    });
}
export function cascadeDeck(e) {
  const spread = pulse(e.phase, 0.03, 0.3, 0.62, 0.94),
    drift = Math.sin(e.t) * 0.3;
  for (let i = e.n - 1; i >= 0; i--) {
    const delay = ramp(spread, (i / e.n) * 0.2, 0.8 + (i / e.n) * 0.2),
      d = i - (e.n - 1) / 2;
    e.add(i, {
      x: d * 0.65 * delay,
      y: -d * 0.65 * delay + drift,
      z: -i * 0.03,
      width: e.width(3.8),
      scale: 1 - 0.05 * delay,
    });
  }
}
export function imageTrail(e) {
  const length = 24;
  for (let i = length - 1; i >= 0; i--) {
    const p = e.phase - i * 0.009,
      a = p * TAU;
    e.add(Math.floor(mod(p) * e.n), {
      x: Math.sin(a) * 4,
      y: Math.sin(a * 2) * 2.8,
      z: -i * 0.005,
      scale: 1 - (i / length) * 0.75,
      opacity: 1 - i / length,
    });
  }
}
export function posterBurst(e) {
  const cursor = e.phase * e.n,
    active = Math.floor(cursor),
    f = mod(cursor),
    grow = ramp(f, 0, 0.72);
  e.add(active - 1, { width: e.width(10.8), z: -0.05 });
  e.add(active, { width: e.width(0.1 + 10.7 * grow), rz: (1 - grow) * 0.1 });
}
export function cardToss(e) {
  for (let i = 0; i < e.n; i++) {
    const p = mod(e.phase + i / e.n),
      flight = ramp(p, 0.03, 0.83),
      visible = edge(p, 0.18);
    e.add(i, {
      x:
        (hash(i) - 0.5) * 7 +
        Math.sin(flight * Math.PI) * (hash(i + 7) - 0.5) * 3,
      y: -8 + Math.sin(flight * Math.PI) * 11,
      z: hash(i + 5) * 0.25,
      rz: (flight - 0.5) * 0.45 * (hash(i + 9) > 0.5 ? 1 : -1),
      scale: 0.8 + hash(i + 1) * 0.4,
      opacity: visible,
    });
  }
}
export function positionDance(e) {
  const cols = Math.ceil(Math.sqrt(e.n)),
    rows = Math.ceil(e.n / cols),
    f = footprint(e, e.size, 1.3);
  const dx = f.dx + e.size * 0.4,
    dy = f.dy + (e.size / e.ratio) * 0.4;
  for (let i = 0; i < e.n; i++)
    e.add(i, {
      x: ((i % cols) - (cols - 1) / 2) * dx + Math.sin(e.t + i) * e.size * 0.15,
      y:
        ((rows - 1) / 2 - Math.floor(i / cols)) * dy +
        ((Math.cos(e.t + i) * e.size) / e.ratio) * 0.15,
      scale: 0.85 + (0.4 * (Math.sin(e.t + i * 0.7) + 1)) / 2,
    });
}
export function centerStage(e) {
  const q = e.phase * e.n,
    active = Math.floor(q),
    f = mod(q),
    transition = ramp(f, 0.6, 1);
  e.add(active, {
    x: -transition * footprint(e, e.width(8)).dx,
    width: e.width(8),
    opacity: 1 - transition,
  });
  e.add(active + 1, {
    x: (1 - transition) * footprint(e, e.width(8)).dx,
    width: e.width(8),
    opacity: transition,
  });
}
