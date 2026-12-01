// Throwaway helpers for the sliced-card edge investigation.
import * as CUR from "/src/engine/renderer.js";
import * as PROTO from "/_preview-check/proto/engine/renderer.js";
import * as BEFORE from "/_preview-check/renderer-before.js";
import { templateDefaults } from "/src/engine/model.js";
export { CUR, PROTO, BEFORE };

export const mk = (T, extra = {}) => ({ version: 2, name: "t", template: T, ...templateDefaults(T), media: [], templateStates: {}, ...extra });

export async function rend(mod, T, t, { size = 1276, mono = false, extra = {}, proto = {}, settings = null } = {}) {
  window.__proto = proto;
  const p = mk(T, extra);
  if (settings) Object.assign(p.settings, settings);
  await mod.prepareMedia(p);
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d", { willReadFrequently: true });
  mod.render(g, size, size, p, t, { mono });
  window.__proto = {};
  return c;
}

export async function upload(name, canvas) {
  const b = await new Promise((r) => canvas.toBlob(r, "image/png"));
  return (await fetch("http://127.0.0.1:5199/" + name, { method: "POST", body: b })).text();
}

// Nearest-neighbour zoom of a region, several canvases side by side (or stacked).
export function montage(cs, [x, y, w, h], k = 4, vertical = false) {
  const out = document.createElement("canvas");
  out.width = vertical ? w * k : cs.length * (w * k + 6) - 6;
  out.height = vertical ? cs.length * (h * k + 6) - 6 : h * k;
  const g = out.getContext("2d");
  g.fillStyle = "#fff";
  g.fillRect(0, 0, out.width, out.height);
  g.imageSmoothingEnabled = false;
  cs.forEach((c, j) => g.drawImage(c, x, y, w, h, vertical ? 0 : j * (w * k + 6), vertical ? j * (h * k + 6) : 0, w * k, h * k));
  return out;
}

const lum = (d, i) => 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
// Sub-pixel top edge per column, scanning down from y0 within [x0, x1).
// Returns the residual of the edge from a smooth local fit (window ±win):
// a smooth curve gives ~0; a staircase gives roughly step/√12 RMS.
export function edgeRoughness(c, x0, x1, y0, y1, win = 6) {
  const g = c.getContext("2d"), d = g.getImageData(0, 0, c.width, c.height).data, W = c.width;
  const bg = lum(d, (y0 * W + x0) * 4);
  const ys = [];
  for (let x = x0; x < x1; x++) {
    let e = null;
    for (let y = y0; y < y1 - 3; y++) {
      const L = lum(d, (y * W + x) * 4);
      if (L - bg > 6) {
        const inside = lum(d, ((y + 3) * W + x) * 4);
        const cov = Math.max(0, Math.min(1, (L - bg) / Math.max(1, inside - bg)));
        e = y + 1 - cov;
        break;
      }
    }
    ys.push(e);
  }
  let s2 = 0, n = 0, mx = 0;
  for (let k = win; k < ys.length - win; k++) {
    if (ys[k] == null) continue;
    // Local quadratic fit by least squares over the window.
    let S = [0, 0, 0, 0, 0], T = [0, 0, 0], ok = true;
    for (let j = -win; j <= win; j++) {
      const v = ys[k + j];
      if (v == null || Math.abs(v - ys[k]) > 6) { ok = false; break; }
      const t = j, t2 = t * t;
      S[0] += 1; S[1] += t; S[2] += t2; S[3] += t2 * t; S[4] += t2 * t2;
      T[0] += v; T[1] += v * t; T[2] += v * t2;
    }
    if (!ok) continue;
    const A = [[S[0], S[1], S[2]], [S[1], S[2], S[3]], [S[2], S[3], S[4]]];
    const det = (M) => M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1]) - M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0]) + M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0]);
    const D = det(A);
    const A0 = A.map((r, i) => [T[i], r[1], r[2]]);
    const fit = det(A0) / D;
    const r = ys[k] - fit;
    s2 += r * r; n++; mx = Math.max(mx, Math.abs(r));
  }
  return { rms: +Math.sqrt(s2 / Math.max(1, n)).toFixed(3), max: +mx.toFixed(2), columns: n };
}
