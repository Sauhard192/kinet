import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ratios } from "../engine/model.js";
import { draw, prepareRenderer, pick } from "../engine/renderEngine.js";
import { usesThree } from "../engine/layout3d.js";
import { logoBounds } from "../engine/renderer.js";
import { freePlacement } from "../engine/logo.js";
import LogoOverlay from "./LogoOverlay.jsx";
// Smoother 3D edges on desktop; phones skip it to keep playback fast.
const STAGE_SUPERSAMPLE = matchMedia("(pointer: fine)").matches ? 2 : 1;
// Phones and tablets: the preview renders at no more than 2x density (a
// phone's 2.6-3x costs up to twice the pixels for little visible gain), and
// faded cards take the lighter draw path. Exports are unaffected.
const TOUCH = matchMedia("(pointer: coarse)").matches;
const MAX_DENSITY = TOUCH ? 2 : Infinity;
// Adaptive preview resolution: while playing, if frames keep arriving slower
// than this (under 25fps), the preview drops its resolution a step, down to
// MIN_RENDER_SCALE. It resets on a new template or a resize. Kept below 30fps
// so a battery saver's 30fps cap isn't mistaken for a slow device.
const SLOW_FRAME_MS = 40;
const RENDER_SCALE_STEP = 0.8;
const MIN_RENDER_SCALE = 0.5;

export default function Stage({
  project,
  projectRef,
  clock,
  canvasRef,
  onSelect,
  onMove,
  onMedia,
  // Image files dropped on the preview fill the empty slots.
  onDropFiles = () => {},
  // The logo: whether it is selected, and its edits (see LogoOverlay).
  logoPicked = false,
  showLogoMargin = false,
  onLogoPick = () => {},
  onLogo = () => {},
  onLogoReplace = () => {},
  onLogoRemove = () => {},
  // Slot hovered in the media list: fade every card that isn't showing it.
  focusSlot = -1,
  // Reports the slot of the card under the mouse, so its list row can light up.
  // Hovering the canvas never fades cards.
  onCanvasSlot = () => {},
}) {
  const [renderError, setRenderError] = useState("");
  const [ready, setReady] = useState(false);
  const [bounds, setBounds] = useState({ width: 500, height: 500 });
  // The preview canvas's size in real screen pixels, so it is drawn 1:1 and
  // the browser never has to shrink it (which made thin lines flicker and
  // edges look jagged). Exports render separately at full size.
  const [pixels, setPixels] = useState(null);
  // Fraction of `pixels` the preview renders at (see SLOW_FRAME_MS).
  const [renderScale, setRenderScale] = useState(1);
  useEffect(() => setRenderScale(1), [project.template, pixels]);
  // Slot-name tooltip for the card under the mouse; hidden while dragging.
  const [tipSlot, setTipSlot] = useState(-1);
  const [dragging, setDragging] = useState(false);
  const tip = useRef(null),
    mouse = useRef({ x: 0, y: 0 });
  // Follow the mouse directly, without re-rendering on every move.
  const placeTip = (el = tip.current) => {
    if (!el) return;
    const { x, y } = mouse.current;
    el.style.left = `${Math.max(8, Math.min(x + 14, innerWidth - el.offsetWidth - 8))}px`;
    el.style.top = `${Math.min(y + 18, innerHeight - el.offsetHeight - 8)}px`;
  };
  const wrap = useRef(null),
    hits = useRef([]),
    drag = useRef(null),
    // Mouse position over the canvas in canvas pixels, or null when outside.
    pointer = useRef(null),
    // Slot of the card under the mouse, and the latest props for the draw loop.
    canvasSlot = useRef(-1),
    // Pending arrow-key nudge: a burst of nudges is committed as one undo step.
    nudge = useRef(null),
    latest = useRef({ focusSlot, onCanvasSlot });
  latest.current = { focusSlot, onCanvasSlot };
  // Canvas pixel position of a pointer event.
  const canvasPoint = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * e.currentTarget.width,
      y: ((e.clientY - rect.top) / rect.height) * e.currentTarget.height,
    };
  };
  // nudge.current: { timer, commit } for the composition or the logo.
  const commitNudge = () => {
    if (!nudge.current) return;
    clearTimeout(nudge.current.timer);
    const { commit } = nudge.current;
    nudge.current = null;
    commit();
  };
  const scheduleNudge = (commit) => {
    if (nudge.current && nudge.current.commit !== commit) commitNudge();
    clearTimeout(nudge.current?.timer);
    nudge.current = { commit, timer: setTimeout(commitNudge, 600) };
  };
  useEffect(() => () => clearTimeout(nudge.current?.timer), []);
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
    let frame;
    // Frame pacing while playing: smoothed gap between drawn frames.
    let lastPlayDraw = 0,
      pace = 0,
      paced = 0,
      lastScaleDrop = 0;
    let lastProject,
      lastTime,
      lastSize,
      lastFocus,
      lastPick,
      lastPointer,
      lastDraw = 0;
    const tick = () => {
      const c = canvasRef.current;
      // Cards move under a still mouse, so re-check the card under it whenever
      // the frame or the pointer changes, not only on mouse moves.
      const at = pointer.current;
      if (c && at) {
        // Each mouse event stores a fresh pointer object, so re-entering at the
        // same spot still counts as a change.
        const key = `${clock.current.time},${c.width}`;
        if (at !== lastPointer || key !== lastPick || lastProject !== projectRef.current) {
          lastPointer = at;
          lastPick = key;
          const slot = pick(c.width, c.height, projectRef.current, clock.current.time, at.x, at.y, hits.current);
          if (slot !== canvasSlot.current) {
            canvasSlot.current = slot;
            latest.current.onCanvasSlot(slot);
            setTipSlot(slot);
          }
        }
      }
      if (
        c &&
        (lastProject !== projectRef.current ||
          lastTime !== clock.current.time ||
          lastSize !== c.width + "x" + c.height ||
          lastFocus !== latest.current.focusSlot ||
          performance.now() - lastDraw > 250)
      ) {
        try {
          draw(
            c.getContext("2d"),
            c.width,
            c.height,
            projectRef.current,
            clock.current.time,
            { hitboxes: hits.current, focusSlot: latest.current.focusSlot, supersample: STAGE_SUPERSAMPLE, lite: TOUCH },
          );
        } catch (error) {
          setRenderError(error.message);
          setReady(false);
          return;
        }
        const now = performance.now();
        if (lastTime !== clock.current.time && lastPlayDraw && document.visibilityState === "visible") {
          const gap = now - lastPlayDraw;
          // Ignore pauses (tab switches, the first frame after a seek).
          if (gap < 100) {
            pace = paced ? pace * 0.9 + gap * 0.1 : gap;
            paced++;
          }
          if (paced > 45 && pace > SLOW_FRAME_MS && now - lastScaleDrop > 1500) {
            setRenderScale((s) => Math.max(MIN_RENDER_SCALE, s * RENDER_SCALE_STEP));
            lastScaleDrop = now;
            pace = paced = 0;
          }
        }
        lastPlayDraw = lastTime !== clock.current.time ? now : 0;
        lastDraw = now;
        lastProject = projectRef.current;
        lastTime = clock.current.time;
        lastSize = c.width + "x" + c.height;
        lastFocus = latest.current.focusSlot;
      }
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [ready]);
  useEffect(() => {
    const observer = new ResizeObserver((entries) => {
      // Can fire once more as the editor unmounts (e.g. going home).
      if (!wrap.current) return;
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
      const dpr = window.devicePixelRatio || 1,
        density = Math.min(dpr, MAX_DENSITY) / dpr;
      const exact = entry?.devicePixelContentBoxSize?.[0];
      const box = entry?.contentRect || canvas.getBoundingClientRect();
      // Prefer the browser's exact pixel size; fall back to CSS size × density
      // when it is missing or disagrees (some browsers report CSS pixels).
      const near = (a, b) => a && Math.abs(a - b) <= 2;
      const width = Math.round(near(exact?.inlineSize, box.width * dpr) ? exact.inlineSize : box.width * dpr),
        height = Math.round(near(exact?.blockSize, box.height * dpr) ? exact.blockSize : box.height * dpr);
      if (width > 0 && height > 0) {
        const w = Math.round(width * density),
          h = Math.round(height * density);
        setPixels((p) => (p && p.width === w && p.height === h ? p : { width: w, height: h }));
      }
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
  // Stable commit callbacks (a pending nudge compares them), calling the
  // latest props.
  const edits = useRef(null);
  edits.current = { onMove, onLogo };
  const commitMove = useRef(() => edits.current.onMove(null, null, true)).current;
  const commitLogo = useRef(() => edits.current.onLogo({}, true)).current;
  const ratio = ratios[project.ratio];
  const stageWidth = Math.min(bounds.width, bounds.height * ratio);
  // Until the canvas is measured, fall back to the old fixed 1920px size.
  const canvasWidth = pixels ? Math.round(pixels.width * renderScale) : Math.round(1920 * (ratio >= 1 ? 1 : ratio)),
    canvasHeight = pixels ? Math.round(pixels.height * renderScale) : Math.round(1920 * (ratio >= 1 ? 1 / ratio : 1));
  return (
    <div className="stage-area" ref={wrap}>
      <div className="preview-frame" style={{ width: stageWidth }}>
        <h2 className="preview-template-title text-section-title">{project.template}</h2>
      <div
        className="canvas-wrap"
        style={{ width: stageWidth, height: stageWidth / ratio }}
        onDragOver={(e) => {
          if (!e.dataTransfer.types.includes("Files")) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = "copy";
        }}
        onDrop={(e) => {
          if (!e.dataTransfer.files.length) return;
          e.preventDefault();
          onDropFiles(e.dataTransfer.files);
        }}
      >
        <canvas
          ref={canvasRef}
          data-renderer={usesThree(project) ? "threejs" : "canvas2d"}
          width={canvasWidth}
          height={canvasHeight}
          aria-label={`${project.template} preview. Click a card to select it; drag or use the arrow keys to move the composition; double-click a card to replace its image.`}
          tabIndex={0}
          onDoubleClick={(e) => {
            // Replace the card under the pointer; the background does nothing.
            const { x, y } = canvasPoint(e);
            const slot = pick(e.currentTarget.width, e.currentTarget.height, projectRef.current, clock.current.time, x, y, hits.current);
            if (slot >= 0) onMedia(slot);
          }}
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
            // Hover only follows a mouse or pen; touch has no hover.
            if (e.pointerType !== "touch") {
              mouse.current = { x: e.clientX, y: e.clientY };
              placeTip();
              const rect = e.currentTarget.getBoundingClientRect();
              pointer.current = {
                x: ((e.clientX - rect.left) / rect.width) * e.currentTarget.width,
                y: ((e.clientY - rect.top) / rect.height) * e.currentTarget.height,
              };
            }
            const d = drag.current;
            if (!d) return;
            const dx = e.clientX - d.clientX,
              dy = e.clientY - d.clientY;
            // A click that wobbles a pixel or two only selects a card.
            if (!d.moved && Math.hypot(dx, dy) < 3) return;
            if (!d.moved) setDragging(true);
            d.moved = true;
            onMove(d.x + (dx / d.width) * 100, d.y + (dy / d.height) * 100, false);
          }}
          onPointerUp={() => {
            // Record the whole drag as one undo step.
            if (drag.current?.moved) onMove(null, null, true);
            drag.current = null;
            setDragging(false);
          }}
          onPointerLeave={() => {
            pointer.current = null;
            setTipSlot(-1);
            if (canvasSlot.current !== -1) {
              canvasSlot.current = -1;
              latest.current.onCanvasSlot(-1);
            }
          }}
          onPointerCancel={() => {
            if (drag.current?.moved) onMove(null, null, true);
            drag.current = null;
            setDragging(false);
          }}
          onKeyDown={(e) => {
            const logoBox = logoPicked && logoBounds(projectRef.current, e.currentTarget.width, e.currentTarget.height);
            if (logoBox && (e.key === "Delete" || e.key === "Backspace")) {
              e.preventDefault();
              onLogoRemove();
              return;
            }
            if (!e.key.startsWith("Arrow") || e.metaKey || e.ctrlKey || e.altKey) return;
            e.preventDefault();
            const step = e.shiftKey ? 10 : 1,
              dx = e.key === "ArrowRight" ? step : e.key === "ArrowLeft" ? -step : 0,
              dy = e.key === "ArrowDown" ? step : e.key === "ArrowUp" ? -step : 0;
            if (logoBox) {
              // Nudge the selected logo by screen pixels; this unpins it.
              const k = e.currentTarget.width / e.currentTarget.getBoundingClientRect().width;
              onLogo(freePlacement({ ...logoBox, x: logoBox.x + dx * k, y: logoBox.y + dy * k }, e.currentTarget.width, e.currentTarget.height), false);
              scheduleNudge(commitLogo);
              return;
            }
            const { x, y } = projectRef.current.settings;
            onMove(x + dx, y + dy, false);
            // Nudges less than 600 ms apart (or a held key) form one undo step.
            scheduleNudge(commitMove);
          }}
          onBlur={commitNudge}
        />
        <LogoOverlay
          logo={project.logo}
          width={canvasWidth}
          height={canvasHeight}
          // Screen pixels per canvas pixel: the canvas's own CSS width (the
          // frame's border sits outside it).
          scale={(canvasRef.current?.clientWidth || stageWidth) / canvasWidth}
          picked={logoPicked}
          showMargin={showLogoMargin}
          onPick={onLogoPick}
          onLogo={onLogo}
          onReplace={onLogoReplace}
          onFocusCanvas={() => canvasRef.current?.focus({ preventScroll: true })}
        />
        {tipSlot >= 0 && !dragging && createPortal(
          <div ref={(el) => { tip.current = el; placeTip(el); }} className="hover-tooltip canvas-tooltip" aria-hidden="true">
            Slot {tipSlot + 1}
          </div>,
          document.body,
        )}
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
