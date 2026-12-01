import { shadowStyle } from "./shadow.js";
import { cardAspect, centeredCrop, imageSize } from "./crop.js";
import { settingsAt } from "./model.js";
import { motionLayout } from "./motion/index.js";
const cache = new Map();
function imageFor(src) {
  if (!src) return null;
  if (!cache.has(src)) {
    const i = new Image();
    i.src = src;
    cache.set(src, i);
  }
  const i = cache.get(src);
  return i.complete && i.naturalWidth ? i : null;
}
// Pre-shrunk copies of each still image, each half the size of the last.
// Canvas drawImage samples a big image drawn small with a plain bilinear
// filter, so thin bright details (lines, text, grain) skip pixels unevenly
// and shimmer as a card moves. Drawing from the copy nearest the on-screen
// size keeps every shrink under 2x, which the filter handles cleanly.
const mipCache = new WeakMap();
function mipLevel(img, level) {
  if (level <= 0 || !(img instanceof HTMLImageElement)) return img;
  let levels = mipCache.get(img);
  if (!levels) mipCache.set(img, (levels = [img]));
  for (let k = levels.length; k <= level; k++) {
    const prev = levels[k - 1],
      { width, height } = imageSize(prev);
    if (width < 16 || height < 16) return prev;
    const next = document.createElement("canvas");
    next.width = Math.max(1, Math.round(width / 2));
    next.height = Math.max(1, Math.round(height / 2));
    const g = next.getContext("2d");
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = "high";
    g.drawImage(prev, 0, 0, next.width, next.height);
    levels.push(next);
  }
  return levels[level];
}
// Copy `crop` of `img` from the given pre-shrunk copy: [source, sx, sy, sw, sh].
function cropFrom(img, level, crop) {
  const source = mipLevel(img, level),
    full = imageSize(img),
    small = imageSize(source),
    kx = small.width / full.width,
    ky = small.height / full.height;
  return [source, crop.x * kx, crop.y * ky, crop.width * kx, crop.height * ky];
}
// Scratch layer for blending faded cards, reused by every card.
let layer;
// Draw the `crop` part of `img` into the (w × h) card at the origin. Between
// two pre-shrunk sizes, blend the larger and smaller copy by how far the
// on-screen size sits between them. Picking just one copy lets thin lines
// flash sharp then soft as a card moves or scales; the blend keeps them steady.
function drawCard(ctx, img, crop, w, h) {
  if (!(img instanceof HTMLImageElement)) {
    ctx.drawImage(img, crop.x, crop.y, crop.width, crop.height, -w / 2, -h / 2, w, h);
    return;
  }
  const m = ctx.getTransform(),
    onScreen = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) * Math.min(w, h),
    perPixel = Math.min(crop.width, crop.height) / Math.max(1, onScreen),
    exact = Math.max(0, Math.log2(perPixel)),
    level = Math.floor(exact),
    mix = exact - level,
    near = cropFrom(img, level, crop),
    far = cropFrom(img, level + 1, crop),
    dest = [-w / 2, -h / 2, w, h];
  if (mix <= 0.01 || far[0] === near[0]) {
    ctx.drawImage(...near, ...dest);
    return;
  }
  const alpha = ctx.globalAlpha;
  if (alpha >= 0.999) {
    // Opaque card: the smaller copy simply goes on top at the blend amount.
    // It is enlarged, which a plain bilinear filter does cleanly; the "high"
    // setting would switch to a much slower bicubic filter for no visible gain.
    ctx.drawImage(...near, ...dest);
    ctx.globalAlpha = mix;
    ctx.imageSmoothingQuality = "medium";
    ctx.drawImage(...far, ...dest);
    ctx.imageSmoothingQuality = "high";
    ctx.globalAlpha = alpha;
    return;
  }
  // Faded card: blend at full opacity on a layer in screen space, then copy
  // it pixel for pixel, so the card's opacity applies once, not twice.
  const xs = [], ys = [];
  for (const [u, v] of [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]) {
    xs.push(m.a * u + m.c * v + m.e);
    ys.push(m.b * u + m.d * v + m.f);
  }
  const left = Math.max(0, Math.floor(Math.min(...xs)) - 2),
    top = Math.max(0, Math.floor(Math.min(...ys)) - 2),
    width = Math.min(ctx.canvas.width, Math.ceil(Math.max(...xs)) + 2) - left,
    height = Math.min(ctx.canvas.height, Math.ceil(Math.max(...ys)) + 2) - top;
  if (!(width > 0 && height > 0)) return;
  layer ??= document.createElement("canvas");
  if (layer.width < width || layer.height < height) {
    layer.width = Math.max(layer.width, width);
    layer.height = Math.max(layer.height, height);
  }
  const g = layer.getContext("2d");
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  g.clearRect(0, 0, width, height);
  g.setTransform(m.a, m.b, m.c, m.d, m.e - left, m.f - top);
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "high";
  g.drawImage(...near, ...dest);
  g.globalAlpha = mix;
  g.imageSmoothingQuality = "medium";
  g.drawImage(...far, ...dest);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(layer, 0, 0, width, height, left, top, width, height);
  ctx.restore();
}
function cover(ctx, img, x, y, w, h) {
  const scale = Math.max(w / img.width, h / img.height);
  ctx.drawImage(
    img,
    x + (w - img.width * scale) / 2,
    y + (h - img.height * scale) / 2,
    img.width * scale,
    img.height * scale,
  );
}
const placeholderSources = Array.from({ length: 9 }, (_, index) =>
  `${import.meta.env.BASE_URL}assets/images/placeholders/placeholder-${String(index + 1).padStart(2, "0")}.png`,
);

export function sampleCard(index, mono = false) {
  if (!mono) {
    const image = imageFor(placeholderSources[index % placeholderSources.length]);
    if (image) return image;
  }
  // Neutral cards remain available for template diagrams and while images load.
  const key = `sample-neutral-${index % 8}`;
  if (cache.has(key)) return cache.get(key);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 480;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = [
    "#77797e", "#92949a", "#818388", "#a2a4aa",
    "#898b90", "#b0b2b7", "#96989d", "#74767c",
  ][index % 8];
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  cache.set(key, canvas);
  return canvas;
}
export function cardTexture(project, i, mono) {
  return mono
    ? sampleCard(i, true)
    : imageFor(project.media[i % project.count]?.src) || sampleCard(i, false);
}
export function render(
  ctx,
  width,
  height,
  project,
  time,
  { mono = false, selected = -1, hitboxes = [], selectionStyle } = {},
) {
  const s = settingsAt(project, time);
  const shadow = shadowStyle(project, s, width, height);
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = mono ? "#111115" : project.bg;
  if (project.bgMode === "Gradient") {
    // Canvas coordinates: 0° points right; 90° points down.
    const angle = (s.gradientAngle ?? Math.atan2(height,width)*180/Math.PI)*Math.PI/180;
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const extent = (Math.abs(width*dx)+Math.abs(height*dy))/2;
    const g = ctx.createLinearGradient(
      width/2-dx*extent, height/2-dy*extent,
      width/2+dx*extent, height/2+dy*extent,
    );
    g.addColorStop(0, project.bg);
    g.addColorStop(1, project.bg2);
    ctx.fillStyle = g;
  }
  ctx.fillRect(0, 0, width, height);
  if (project.bgMode === "Image") {
    let bg = imageFor(project.bgImage);
    if (bg) cover(ctx, bg, 0, 0, width, height);
  }
  const unit = ((Math.min(width, height) / 10) * s.zoom) / 100;
  const cx = width * (0.5 + s.x / 100),
    cy = height * (0.5 + s.y / 100);
  const { cards } = motionLayout(project, time, {
    aspectFor: (i) => cardAspect(project, cardTexture(project, i, mono)),
  });
  cards.sort((a, b) => a.z - b.z);
  hitboxes.length = 0;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  for (const c of cards) {
    if (c.opacity < 0.001 || c.scale < 0.001 || c.clipW <= 0 || c.clipH <= 0)
      continue;
    const img = cardTexture(project, c.i, mono);
    const w = c.width * c.scale * unit,
      h =
        (c.surface && c.height
          ? c.height
          : c.width / cardAspect(project, img)) *
        c.scale *
        unit;
    const x = cx + c.x * unit,
      y = cy - c.y * unit,
      angle = -c.rz;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    // Vertical shear (isometric faces): local (u, v) draws at (u, v + shear * u).
    // A full card matrix (isometric planes) takes precedence over plain shear.
    const local = c.matrix || (c.shear ? [1, c.shear, 0, 1] : null);
    if (local) ctx.transform(local[0], local[1], local[2], local[3], 0, 0);
    ctx.globalAlpha = c.opacity;
    ctx.beginPath();
    ctx.roundRect(
      -w / 2,
      -h / 2,
      w,
      h,
      // A bent card's outline carries the rounded corners itself.
      c.outline ? 0 : Math.min(w, h) * Math.min(0.5, s.radius / 100),
    );
    if (project.shadow) {
      if (!shadow.spread) {
        ctx.shadowColor = shadow.rgba;
        ctx.shadowBlur = shadow.blur;
        ctx.shadowOffsetX = shadow.x;
        ctx.shadowOffsetY = shadow.y;
        ctx.fillStyle = "#333";
        ctx.fill();
      } else {
        const sw = w + 2 * shadow.spread, sh = h + 2 * shadow.spread;
        if (sw > 0 && sh > 0) {
          const shape = new Path2D();
          const radius = Math.max(0, Math.min(sw / 2, sh / 2,
            Math.min(w, h) * Math.min(0.5, s.radius / 100) + shadow.spread));
          shape.roundRect(-sw / 2, -sh / 2, sw, sh, radius);
          ctx.save();
          // Convert the screen-aligned offset into the card's rotated coordinates.
          ctx.translate(shadow.x * Math.cos(angle) + shadow.y * Math.sin(angle),
            -shadow.x * Math.sin(angle) + shadow.y * Math.cos(angle));
          ctx.filter = `blur(${shadow.blur}px)`;
          ctx.fillStyle = shadow.rgba;
          ctx.fill(shape);
          ctx.restore();
        }
      }
    }
    ctx.clip();
    if (c.outline) {
      // Clip to the card's shared outline (card space before the matrix), so
      // every slice of a bent card follows one smooth edge.
      const [a, b, m, d] = local || [1, 0, 0, 1],
        det = a * d - b * m || 1;
      ctx.beginPath();
      c.outline.forEach(([px, py], k) => {
        const X = px * unit,
          Y = py * unit;
        (k ? ctx.lineTo : ctx.moveTo).call(ctx, (d * X - m * Y) / det, (a * Y - b * X) / det);
      });
      ctx.closePath();
      ctx.clip();
    }
    ctx.shadowColor = "transparent";
    const left = c.clipX * w - w / 2,
      top = c.clipY * h - h / 2,
      cw = c.clipW * w,
      ch = c.clipH * h;
    ctx.beginPath();
    if (c.clipPoly) {
      // Arbitrary convex clip, points in card-local fractions (0..1).
      c.clipPoly.forEach(([px, py], k) => (k ? ctx.lineTo : ctx.moveTo).call(ctx, px * w - w / 2, py * h - h / 2));
      ctx.closePath();
    } else if (c.diagonal) {
      ctx.moveTo(-w / 2, -h / 2);
      ctx.lineTo(-w / 2 + cw - c.diagonal * w, -h / 2);
      ctx.lineTo(-w / 2 + cw, h / 2);
      ctx.lineTo(-w / 2, h / 2);
      ctx.closePath();
    } else ctx.rect(left, top, cw, ch);
    ctx.clip();
    if (c.fill) {
      // A plain colour layer (e.g. a wipe's glowing edge), not an image card.
      ctx.fillStyle = c.fill;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.restore();
      continue;
    }
    const dimensions = imageSize(img),
      crop = centeredCrop(dimensions.width, dimensions.height, w / h);
    drawCard(ctx, img, crop, w, h);
    if (c.shade < 1) {
      ctx.fillStyle = `rgba(0,0,0,${1 - c.shade})`;
      ctx.fillRect(-w / 2, -h / 2, w, h);
    }
    if (selected === c.i) {
      if (selectionStyle) ctx.strokeStyle = selectionStyle.color;
      if (selectionStyle) ctx.lineWidth = selectionStyle.width;
      ctx.strokeRect(-w / 2, -h / 2, w, h);
    }
    ctx.restore();
    hitboxes.push({
      i: c.i,
      x: x - w / 2,
      y: y - h / 2,
      w,
      h,
      cx: x,
      cy: y,
      angle,
      clipX: c.clipX,
      clipY: c.clipY,
      clipW: c.clipW,
      clipH: c.clipH,
      diagonal: c.diagonal,
      local: c.matrix || (c.shear ? [1, c.shear, 0, 1] : null),
      radius: Math.min(0.5, s.radius / 100),
      opacity: c.opacity,
    });
  }
  renderOverlay(ctx, width, height, project);
  return hitboxes;
}

export function renderOverlay(ctx, width, height, project) {
  const min = Math.min(width, height);
  for (const text of project.texts) {
    ctx.save();
    ctx.fillStyle = text.color;
    ctx.font = `${text.weight || 600} ${(min * text.size) / 100}px Arial`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      text.content,
      (width * text.x) / 100,
      (height * text.y) / 100,
      width * 0.9,
    );
    ctx.restore();
  }
  const logo = imageFor(project.logo);
  if (logo) {
    let w = min * 0.12;
    ctx.drawImage(
      logo,
      width - w - min * 0.04,
      min * 0.04,
      w,
      (w * logo.height) / logo.width,
    );
  }
}

export async function prepareMedia(project) {
  const sources = [
    ...placeholderSources,
    ...project.media.map((m) => m?.src),
    project.logo,
    project.bgImage,
  ].filter(Boolean);
  await Promise.all(
    sources.map((src) => {
      imageFor(src);
      const image = cache.get(src);
      return image.decode().catch(() => {});
    }),
  );
}
