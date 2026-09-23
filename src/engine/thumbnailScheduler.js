import { draw, prepareRenderer } from "./renderEngine.js";
const entries = new Set();
let frame = 0,
  last = 0;
function tick(now) {
  if (!document.hidden && now - last > 1000 / 24) {
    last = now;
    for (const entry of entries) {
      if (!entry.visible || !entry.ready) continue;
      const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduced && entry.painted) continue;
      try {
        draw(
          entry.canvas.getContext("2d"),
          entry.canvas.width,
          entry.canvas.height,
          entry.project,
          reduced ? 2 : (now / 1000) % entry.project.duration,
          { mono: true },
        );
        entry.painted = true;
      } catch {
        entry.ready = false;
      }
    }
  }
  frame = entries.size ? requestAnimationFrame(tick) : 0;
}
export function registerThumbnail(canvas, project) {
  const entry = {
    canvas,
    project,
    visible: false,
    ready: false,
    painted: false,
  };
  entries.add(entry);
  let disposed = false;
  const observer = new IntersectionObserver(
    ([e]) => {
      entry.visible = e.isIntersecting;
      entry.painted = false;
      if (entry.visible && !entry.ready)
        prepareRenderer(project)
          .then(() => {
            if (!disposed) entry.ready = true;
          })
          .catch(() => {
            canvas.title = "3D preview unavailable";
          });
    },
    { threshold: 0.01 },
  );
  observer.observe(canvas);
  if (!frame) frame = requestAnimationFrame(tick);
  return () => {
    disposed = true;
    observer.disconnect();
    entries.delete(entry);
    if (!entries.size) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  };
}
