import React, { useEffect, useRef, useState } from "react";
import { ratios } from "../engine/model.js";
import { draw, prepareRenderer, pick } from "../engine/renderEngine.js";
import { usesThree } from "../engine/layout3d.js";
export default function Stage({
  project,
  projectRef,
  clock,
  canvasRef,
  selected,
  onSelect,
  onMove,
  onMedia,
}) {
  const [renderError, setRenderError] = useState("");
  const [ready, setReady] = useState(false);
  const [bounds, setBounds] = useState({ width: 500, height: 500 });
  // The preview canvas's size in real screen pixels, so it is drawn 1:1 and
  // the browser never has to shrink it (which made thin lines flicker and
  // edges look jagged). Exports render separately at full size.
  const [pixels, setPixels] = useState(null);
  const wrap = useRef(null),
    hits = useRef([]),
    drag = useRef(null),
    latest = useRef({ selected });
  latest.current = { selected };
  useEffect(() => {
    let cancelled = false;
    setReady(false);
    setRenderError("");
    prepareRenderer(project)
      .then(() => {
        if (!cancelled) setReady(true);
      })
      .catch(() => {
        if (!cancelled)
          setRenderError(
            "3D rendering is unavailable. Enable hardware acceleration or try another browser.",
          );
      });
    return () => {
      cancelled = true;
    };
  }, [project.template]);
  useEffect(() => {
    if (!ready) return;
    const ui = getComputedStyle(wrap.current);
    const selectionColor = ui.getPropertyValue("--canvas-selection").trim();
    // Resolve any CSS color syntax through the browser, then convert sRGB for Three.
    const colorContext = document.createElement("canvas").getContext("2d");
    colorContext.canvas.width = colorContext.canvas.height = 1;
    colorContext.fillStyle = selectionColor;
    colorContext.fillRect(0, 0, 1, 1);
    const channels = colorContext.getImageData(0, 0, 1, 1).data;
    const selectionStyle = {
      color: selectionColor,
      width: parseFloat(ui.getPropertyValue("--border-width-selection")),
      linear: Array.from(channels).slice(0, 3).map((channel) => {
        const value = channel / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      }),
    };
    let frame;
    let lastProject,
      lastTime,
      lastSelected,
      lastSize,
      lastDraw = 0;
    const tick = () => {
      const c = canvasRef.current;
      if (
        c &&
        (lastProject !== projectRef.current ||
          lastTime !== clock.current.time ||
          lastSelected !== latest.current.selected ||
          lastSize !== c.width + "x" + c.height ||
          performance.now() - lastDraw > 250)
      ) {
        try {
          draw(
            c.getContext("2d"),
            c.width,
            c.height,
            projectRef.current,
            clock.current.time,
            {
              selected: latest.current.selected,
              hitboxes: hits.current,
              // The outline width is in CSS pixels; the canvas is in screen pixels.
              selectionStyle: {
                ...selectionStyle,
                width: selectionStyle.width * (c.width / Math.max(1, c.clientWidth)),
              },
            },
          );
        } catch (error) {
          setRenderError(error.message);
          setReady(false);
          return;
        }
        lastDraw = performance.now();
        lastProject = projectRef.current;
        lastTime = clock.current.time;
        lastSelected = latest.current.selected;
        lastSize = c.width + "x" + c.height;
      }
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [ready]);
  useEffect(() => {
    const observer = new ResizeObserver((entries) => {
      const r = entries[0].contentRect;
      const titleSpace = parseFloat(getComputedStyle(wrap.current).getPropertyValue("--space-8"));
      setBounds({ width: r.width, height: Math.max(0, r.height - titleSpace) });
    });
    observer.observe(wrap.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const measure = (entry) => {
      const dpr = window.devicePixelRatio || 1;
      const exact = entry?.devicePixelContentBoxSize?.[0];
      const box = entry?.contentRect || canvas.getBoundingClientRect();
      // Prefer the browser's exact pixel size; fall back to CSS size × density
      // when it is missing or disagrees (some browsers report CSS pixels).
      const near = (a, b) => a && Math.abs(a - b) <= 2;
      const width = Math.round(near(exact?.inlineSize, box.width * dpr) ? exact.inlineSize : box.width * dpr),
        height = Math.round(near(exact?.blockSize, box.height * dpr) ? exact.blockSize : box.height * dpr);
      if (width > 0 && height > 0)
        setPixels((p) => (p && p.width === width && p.height === height ? p : { width, height }));
    };
    const observer = new ResizeObserver((entries) => measure(entries[0]));
    try {
      observer.observe(canvas, { box: "device-pixel-content-box" });
    } catch {
      observer.observe(canvas);
    }
    // Moving to a screen with a different pixel density, or zooming the page.
    const onResize = () => measure();
    window.addEventListener("resize", onResize);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", onResize);
    };
  }, []);
  const ratio = ratios[project.ratio];
  const stageWidth = Math.min(bounds.width, bounds.height * ratio);
  // Until the canvas is measured, fall back to the old fixed 1920px size.
  const canvasWidth = pixels?.width || Math.round(1920 * (ratio >= 1 ? 1 : ratio)),
    canvasHeight = pixels?.height || Math.round(1920 * (ratio >= 1 ? 1 / ratio : 1));
  return (
    <div className="stage-area" ref={wrap}>
      <div className="preview-frame" style={{ width: stageWidth }}>
        <h2 className="preview-template-title text-section-title">{project.template}</h2>
      <div
        className="canvas-wrap"
        style={{ width: stageWidth, height: stageWidth / ratio }}
      >
        <canvas
          ref={canvasRef}
          data-renderer={usesThree(project) ? "threejs" : "canvas2d"}
          width={canvasWidth}
          height={canvasHeight}
          aria-label={`${project.template} preview. Click a card to select it; drag or use the arrow keys to move the composition; double-click a card to replace its image.`}
          tabIndex={0}
          onDoubleClick={() => onMedia(selected >= 0 ? selected : 0)}
          onPointerDown={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const x =
                ((e.clientX - rect.left) / rect.width) * e.currentTarget.width,
              y =
                ((e.clientY - rect.top) / rect.height) * e.currentTarget.height;
            onSelect(
              pick(
                e.currentTarget.width,
                e.currentTarget.height,
                projectRef.current,
                clock.current.time,
                x,
                y,
                hits.current,
              ),
            );
            drag.current = {
              clientX: e.clientX,
              clientY: e.clientY,
              x: projectRef.current.settings.x,
              y: projectRef.current.settings.y,
              width: rect.width,
              height: rect.height,
              moved: false,
            };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d) return;
            const dx = e.clientX - d.clientX,
              dy = e.clientY - d.clientY;
            // A click that wobbles a pixel or two only selects a card.
            if (!d.moved && Math.hypot(dx, dy) < 3) return;
            d.moved = true;
            onMove(d.x + (dx / d.width) * 100, d.y + (dy / d.height) * 100, false);
          }}
          onPointerUp={() => {
            // Record the whole drag as one undo step.
            if (drag.current?.moved) onMove(null, null, true);
            drag.current = null;
          }}
          onPointerCancel={() => {
            if (drag.current?.moved) onMove(null, null, true);
            drag.current = null;
          }}
          onKeyDown={(e) => {
            if (!e.key.startsWith("Arrow")) return;
            e.preventDefault();
            const { x, y } = projectRef.current.settings;
            onMove(
              x + (e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0),
              y + (e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0),
              true,
            );
          }}
        />
      </div>
      </div>
      {!ready && (
        <div className="renderer-notice" role="status">
          {renderError || "Loading 3D preview…"}
        </div>
      )}
    </div>
  );
}
