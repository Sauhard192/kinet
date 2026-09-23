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
  onZoom,
  onMedia,
}) {
  const [renderError, setRenderError] = useState("");
  const [ready, setReady] = useState(false);
  const [bounds, setBounds] = useState({ width: 500, height: 500 });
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
    const selectionStyle = {
      color: ui.getPropertyValue("--color-canvas-selection").trim(),
      width: parseFloat(ui.getPropertyValue("--border-width-selection")),
      linear: ui
        .getPropertyValue("--color-canvas-selection-linear")
        .trim()
        .split(/\s+/)
        .map(Number),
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
              selectionStyle,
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
      setBounds({ width: r.width, height: r.height - 10 });
    });
    observer.observe(wrap.current);
    return () => observer.disconnect();
  }, []);
  const ratio = ratios[project.ratio];
  const stageWidth = Math.min(bounds.width, bounds.height * ratio);
  return (
    <div className="stage-area" ref={wrap}>
      <div
        className="canvas-wrap"
        style={{ width: stageWidth, height: stageWidth / ratio }}
      >
        <canvas
          ref={canvasRef}
          data-renderer={usesThree(project) ? "threejs" : "canvas2d"}
          width={Math.round(1920 * (ratio >= 1 ? 1 : ratio))}
          height={Math.round(1920 * (ratio >= 1 ? 1 / ratio : 1))}
          aria-label={`${project.template} preview. Drag to move the composition; double-click a card to replace its image.`}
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
              x: project.settings.x,
              y: project.settings.y,
              width: rect.width,
              height: rect.height,
            };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!drag.current) return;
            const d = drag.current;
            onMove(
              d.x + ((e.clientX - d.clientX) / d.width) * 100,
              d.y + ((e.clientY - d.clientY) / d.height) * 100,
              false,
            );
          }}
          onPointerUp={() => {
            if (drag.current) {
              onMove(null, null, true);
              drag.current = null;
            }
          }}
          onPointerCancel={() => {
            drag.current = null;
            onMove(null, null, true);
          }}
          onKeyDown={(e) => {
            if (e.key.startsWith("Arrow")) {
              e.preventDefault();
              onMove(
                project.settings.x +
                  (e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0),
                project.settings.y +
                  (e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0),
                true,
              );
            }
          }}
        />
      </div>
      {!ready && (
        <div className="renderer-notice" role="status">
          {renderError || "Loading 3D preview…"}
        </div>
      )}
      <div className="stage-hint">
        {selected >= 0
          ? `Slot ${selected + 1} selected · double-click to replace`
          : "Drag to position · Space to play"}
        <button
          className="zoom-button"
          onClick={() => onZoom(project.settings.zoom === 100 ? 125 : 100)}
          title="Toggle preview zoom"
        >
          {Math.round(project.settings.zoom)}%
        </button>
      </div>
    </div>
  );
}
