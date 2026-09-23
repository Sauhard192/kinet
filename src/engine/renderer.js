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
export function sampleCard(index, mono = false) {
  const key = `sample-${index % 8}-${mono}`;
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement("canvas");
  c.width = 480;
  c.height = mono ? 480 : 560;
  const x = c.getContext("2d");
  const n = index % 8;
  const colors = [
    "#dfe3cf",
    "#333c2f",
    "#777f4b",
    "#c1cbb9",
    "#ececdf",
    "#2e4145",
    "#969f7b",
    "#182d29",
  ];
  x.fillStyle = mono
    ? [
        "#77797e",
        "#92949a",
        "#818388",
        "#a2a4aa",
        "#898b90",
        "#b0b2b7",
        "#96989d",
        "#74767c",
      ][n]
    : colors[n];
  x.fillRect(0, 0, 480, 560);
  if (!mono) {
    x.fillStyle = n % 2 ? "#e4e8d7" : "#303729";
    x.font = "22px Arial";
    x.fillText("NORTH / STUDIO", 32, 45);
    if (n === 0 || n === 4) {
      for (let a = 0; a < 9; a++) {
        let theta = (a / 9) * Math.PI * 2;
        x.beginPath();
        x.ellipse(
          240 + Math.cos(theta) * 76,
          253 + Math.sin(theta) * 76,
          29,
          45,
          theta,
          0,
          Math.PI * 2,
        );
        x.fill();
      }
      x.font = "bold 57px Arial";
      x.fillText(n === 0 ? "form &" : "beyond", 32, 435);
      x.fillText(n === 0 ? "feeling." : "ordinary.", 32, 495);
    } else if (n === 1 || n === 5) {
      const g = x.createLinearGradient(0, 120, 400, 430);
      g.addColorStop(0, "#b2c7b7");
      g.addColorStop(0.5, "#607965");
      g.addColorStop(1, "#1f3630");
      x.fillStyle = g;
      x.fillRect(30, 95, 420, 365);
      for (let j = 0; j < 7; j++) {
        x.strokeStyle = "#c2d0b980";
        x.lineWidth = 2;
        x.beginPath();
        x.ellipse(240, 270, 50 + j * 18, 100 + j * 12, -0.45, 0, Math.PI * 2);
        x.stroke();
      }
      x.fillStyle = "#e4e8d7";
      x.font = "bold 36px Arial";
      x.fillText("A quieter kind", 30, 505);
      x.fillText("of bold.", 30, 545);
    } else if (n === 2 || n === 6) {
      x.fillStyle = "#e6e8dd";
      x.fillRect(30, 90, 420, 380);
      const g = x.createLinearGradient(50, 120, 430, 420);
      g.addColorStop(0, "#abc0b7");
      g.addColorStop(0.5, "#677c61");
      g.addColorStop(1, "#203e32");
      x.fillStyle = g;
      x.fillRect(54, 114, 372, 250);
      for (let j = 0; j < 14; j++) {
        x.fillStyle = `rgba(220,231,183,${0.1 + (j % 3) * 0.13})`;
        x.beginPath();
        x.arc(
          60 + j * 30,
          250 + Math.sin(j * 2) * 72,
          30 + (j % 4) * 10,
          0,
          Math.PI * 2,
        );
        x.fill();
      }
      x.fillStyle = "#303729";
      x.font = "bold 40px Arial";
      x.fillText("north ave", 235, 442);
      x.font = "18px Arial";
      x.fillText("A NEW PERSPECTIVE", 30, 525);
    } else {
      x.fillStyle = "#dce1ca";
      for (let j = 0; j < 6; j++) {
        x.beginPath();
        x.ellipse(240, 270, 170 - j * 22, 170 - j * 22, 0, 0, Math.PI * 2);
        x.fillStyle = j % 2 ? colors[n] : "#dce1ca";
        x.fill();
      }
      x.fillStyle = n % 2 ? "#e4e8d7" : "#303729";
      x.font = "bold 50px Arial";
      x.fillText("Good things", 30, 490);
      x.fillText("take shape.", 30, 543);
    }
  }
  cache.set(key, c);
  return c;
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
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = mono ? "#111115" : project.bg;
  if (project.bgMode === "Gradient") {
    let g = ctx.createLinearGradient(0, 0, width, height);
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
    ctx.globalAlpha = c.opacity;
    ctx.beginPath();
    ctx.roundRect(
      -w / 2,
      -h / 2,
      w,
      h,
      Math.min(w, h) * Math.min(0.5, s.radius / 100),
    );
    if (project.shadow) {
      ctx.shadowColor = "#0006";
      ctx.shadowBlur = w * 0.12;
      ctx.shadowOffsetY = w * 0.025;
      ctx.fillStyle = "#333";
      ctx.fill();
    }
    ctx.clip();
    ctx.shadowColor = "transparent";
    const left = c.clipX * w - w / 2,
      top = c.clipY * h - h / 2,
      cw = c.clipW * w,
      ch = c.clipH * h;
    ctx.beginPath();
    if (c.diagonal) {
      ctx.moveTo(-w / 2, -h / 2);
      ctx.lineTo(-w / 2 + cw - c.diagonal * w, -h / 2);
      ctx.lineTo(-w / 2 + cw, h / 2);
      ctx.lineTo(-w / 2, h / 2);
      ctx.closePath();
    } else ctx.rect(left, top, cw, ch);
    ctx.clip();
    const dimensions = imageSize(img),
      crop = centeredCrop(dimensions.width, dimensions.height, w / h);
    ctx.drawImage(
      img,
      crop.x,
      crop.y,
      crop.width,
      crop.height,
      -w / 2,
      -h / 2,
      w,
      h,
    );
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
