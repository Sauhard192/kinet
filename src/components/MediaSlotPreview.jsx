import React, { useEffect } from "react";
import { createPortal } from "react-dom";

export default function MediaSlotPreview({ anchor, media, onDismiss }) {
  useEffect(() => {
    const onKey = (event) => { if (event.key === "Escape") onDismiss(); };
    window.addEventListener("scroll", onDismiss, true);
    window.addEventListener("resize", onDismiss);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("scroll", onDismiss, true);
      window.removeEventListener("resize", onDismiss);
      window.removeEventListener("keydown", onKey);
    };
  }, [onDismiss]);
  const box = anchor.getBoundingClientRect();
  // Keep the preview left of the slot and inside the viewport.
  const size = Math.min(240, box.left - 24, window.innerHeight - 24);
  if (size < 64) return null;
  const top = Math.max(12, Math.min(box.top + box.height / 2 - size / 2, window.innerHeight - size - 12));
  return createPortal(
    <div className="media-slot-preview" role="tooltip" style={{ left: box.left - size - 12, top, width: size, height: size }}>
      <img src={media.src} alt={media.name || "Media preview"} draggable={false} />
    </div>,
    document.body,
  );
}
