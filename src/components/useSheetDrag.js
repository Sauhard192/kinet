import { useEffect } from "react";

// Phones and tablets show the Templates, Media and Properties panels as
// bottom sheets. Dragging a sheet by its heading (handle and title) works like
// mobile editors: down closes it (or, when full height, returns it to half),
// up opens it to full height. The sheet follows the finger while dragging.
const CLOSE_PX = 80,
  EXPAND_PX = 50,
  SHEETS = ".gallery > .panel-heading, .properties > .panel-heading";

export default function useSheetDrag({ open, full, onFull, onClose }) {
  useEffect(() => {
    if (!open) return;
    let drag = null;
    const down = (e) => {
      const heading = e.target.closest?.(SHEETS);
      // Buttons in the heading (close, tabs) keep their own taps.
      if (!heading || e.target.closest("button") || !matchMedia("(max-width: 1024px)").matches) return;
      const sheet = heading.parentElement;
      drag = { sheet, y: e.clientY, dy: 0, id: e.pointerId };
      sheet.classList.add("is-dragging");
      heading.setPointerCapture?.(e.pointerId);
    };
    const move = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      drag.dy = e.clientY - drag.y;
      // Follows the finger down; resists upward drags (a hint, not a move).
      const y = drag.dy > 0 ? drag.dy : drag.dy / 4;
      drag.sheet.style.transform = `translateY(${y}px)`;
    };
    const up = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const { sheet, dy } = drag;
      drag = null;
      sheet.classList.remove("is-dragging");
      sheet.style.transform = "";
      if (dy > CLOSE_PX) full ? onFull(false) : onClose();
      else if (dy < -EXPAND_PX && !full) onFull(true);
    };
    document.addEventListener("pointerdown", down);
    document.addEventListener("pointermove", move);
    document.addEventListener("pointerup", up);
    document.addEventListener("pointercancel", up);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerup", up);
      document.removeEventListener("pointercancel", up);
    };
  }, [open, full, onFull, onClose]);
}
