import React, { useEffect, useRef, useState } from "react";
import { ANCHORS, LOGO_LIMITS, freePlacement, logoBox } from "../engine/logo.js";

const CORNERS = ["top-left", "top-right", "bottom-left", "bottom-right"];
// Snap distance, in screen pixels.
const SNAP = 6;

// Index of the value in `list` within `tolerance` of `value` (closest), or -1.
function nearest(list, value, tolerance) {
  let best = -1;
  list.forEach((v, i) => {
    if (Math.abs(v - value) <= tolerance && (best < 0 || Math.abs(v - value) < Math.abs(list[best] - value))) best = i;
  });
  return best;
}

// The logo on the stage: an invisible box over the canvas drawing that can be
// hovered, selected, dragged (snapping to the centre lines and the margin
// positions) and resized from its corners. It is editor-only; the logo
// itself is drawn into the canvas, so exports never show this box.
// width / height: canvas pixels; scale: screen pixels per canvas pixel.
export default function LogoOverlay({ logo, width, height, scale, picked, showMargin = false, onPick, onLogo, onReplace, onFocusCanvas }) {
  const [aspect, setAspect] = useState(null);
  const [guides, setGuides] = useState(null);
  const drag = useRef(null);
  const src = logo?.src;
  useEffect(() => {
    if (!src) return;
    let live = true;
    const image = new Image();
    image.onload = () => {
      if (live) setAspect((image.naturalWidth || image.width || 1) / (image.naturalHeight || image.height || 1));
    };
    image.src = src;
    return () => {
      live = false;
    };
  }, [src]);
  if (!logo || !aspect || !(scale > 0)) return null;
  const box = logoBox(logo, width, height, aspect);
  const margin = (Math.min(width, height) * logo.margin) / 100;

  const begin = (e, mode, corner) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    onPick(true);
    onFocusCanvas();
    drag.current = { mode, corner, clientX: e.clientX, clientY: e.clientY, box, size: logo.size, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e) => {
    const d = drag.current;
    if (!d) return;
    const dx = (e.clientX - d.clientX) / scale,
      dy = (e.clientY - d.clientY) / scale;
    // A click that wobbles a pixel or two only selects the logo.
    if (!d.moved && Math.hypot(e.clientX - d.clientX, e.clientY - d.clientY) < 3) return;
    d.moved = true;
    const { w, h } = d.box;
    if (d.mode === "move") {
      let x = d.box.x + dx,
        y = d.box.y + dy;
      // Snap the box to the margin edges and the centre; Alt places freely.
      const cols = [margin, (width - w) / 2, width - w - margin],
        rows = [margin, (height - h) / 2, height - h - margin];
      const col = e.altKey ? -1 : nearest(cols, x, SNAP / scale),
        row = e.altKey ? -1 : nearest(rows, y, SNAP / scale);
      if (col >= 0) x = cols[col];
      if (row >= 0) y = rows[row];
      setGuides({
        x: col >= 0 ? [margin, width / 2, width - margin][col] : null,
        y: row >= 0 ? [margin, height / 2, height - margin][row] : null,
      });
      // Snapped both ways: pin it there, so it keeps its spot on resize.
      onLogo(col >= 0 && row >= 0 ? { anchor: ANCHORS[row * 3 + col] } : freePlacement({ x, y, w, h }, width, height), false);
      return;
    }
    // Resize from a corner; the opposite corner stays put (an anchored logo
    // keeps its pin instead). The aspect ratio is always kept.
    const left = d.corner.endsWith("left"),
      top = d.corner.startsWith("top");
    const fx = left ? d.box.x + w : d.box.x,
      fy = top ? d.box.y + h : d.box.y;
    const px = (left ? d.box.x : d.box.x + w) + dx,
      py = (top ? d.box.y : d.box.y + h) + dy;
    const grow = Math.max(Math.abs(px - fx) / w, Math.abs(py - fy) / h);
    const [lo, hi] = LOGO_LIMITS.size;
    const size = Math.max(lo, Math.min(hi, Math.round(d.size * grow * 10) / 10)),
      k = size / d.size,
      nw = w * k,
      nh = h * k;
    if (logo.anchor) onLogo({ size }, false);
    else onLogo({ size, ...freePlacement({ x: left ? fx - nw : fx, y: top ? fy - nh : fy, w: nw, h: nh }, width, height) }, false);
  };
  const end = () => {
    // Record the whole drag as one undo step.
    if (drag.current?.moved) onLogo({}, true);
    drag.current = null;
    setGuides(null);
  };
  const px = (v) => `${v * scale}px`;
  return (
    <>
      {/* While moving the logo or its Margin slider: the margin's edge, where
          the pin positions sit. */}
      {(guides || showMargin) && (
        <div
          className="logo-margin"
          style={{ left: px(margin), top: px(margin), right: px(margin), bottom: px(margin) }}
          aria-hidden="true"
        />
      )}
      {guides?.x != null && <div className="logo-guide logo-guide--v" style={{ left: px(guides.x) }} aria-hidden="true" />}
      {guides?.y != null && <div className="logo-guide logo-guide--h" style={{ top: px(guides.y) }} aria-hidden="true" />}
      <div
        className={`logo-frame${picked ? " is-picked" : ""}`}
        style={{ left: px(box.x), top: px(box.y), width: px(box.w), height: px(box.h) }}
        aria-label="Logo. Drag to move, drag a corner to resize, double-click to replace."
        data-tooltip={picked ? undefined : "Logo"}
        onPointerDown={(e) => begin(e, "move")}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        onDoubleClick={onReplace}
      >
        {picked &&
          CORNERS.map((corner) => (
            <span
              key={corner}
              className={`logo-handle logo-handle--${corner}`}
              onPointerDown={(e) => begin(e, "resize", corner)}
              onPointerMove={move}
              onPointerUp={end}
              onPointerCancel={end}
            />
          ))}
      </div>
    </>
  );
}
