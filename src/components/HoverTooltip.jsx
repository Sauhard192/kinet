import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

// One shared tooltip for every element with `data-tooltip` (Button's `title`
// and IconButton's `label` set it). It opens on hover and on keyboard focus.
export default function HoverTooltip() {
  const ref = useRef(null);
  useEffect(() => {
    const tip = ref.current;
    let timer, target, mode;
    const hide = () => {
      clearTimeout(timer);
      target = null;
      mode = null;
      if (tip.matches(":popover-open")) tip.hidePopover();
    };
    const show = (next, how, delay) => {
      hide();
      target = next;
      mode = how;
      timer = setTimeout(() => {
        if (!next.isConnected || target !== next) return;
        tip.textContent = next.dataset.tooltip;
        tip.showPopover();
        place();
      }, delay);
    };
    const place = () => {
      const box = target.getBoundingClientRect();
      const { width, height } = tip.getBoundingClientRect();
      const gap = 8;
      tip.style.left = `${Math.max(gap, Math.min(box.left + (box.width - width) / 2, innerWidth - width - gap))}px`;
      tip.style.top = `${Math.max(gap, box.bottom + gap + height <= innerHeight - gap ? box.bottom + gap : box.top - height - gap)}px`;
    };
    // Focus can scroll its element into view; keep that tooltip attached.
    const scroll = () => {
      if (mode === "focus" && target?.isConnected) {
        if (tip.matches(":popover-open")) place();
      } else hide();
    };
    const enter = (event) => {
      if (event.pointerType === "touch") return;
      const next = event.target.closest?.("[data-tooltip]");
      if (next === target) return;
      if (mode === "focus" && !next) return;
      if (!next?.dataset.tooltip) return hide();
      show(next, "hover", 150);
    };
    const leave = (event) => {
      if (mode === "hover" && target && !target.contains(event.relatedTarget)) hide();
    };
    // Keyboard focus shows the tooltip too; focus from a click does not.
    const focus = (event) => {
      const next = event.target.closest?.("[data-tooltip]");
      let keyboard = false;
      try {
        keyboard = event.target.matches(":focus-visible");
      } catch {
        keyboard = false;
      }
      // A dialog moving focus to its first button as it opens is not the
      // user choosing that button: only focus moved within the dialog counts.
      const dialog = event.target.closest?.("dialog");
      if (dialog && !dialog.contains(event.relatedTarget)) return;
      if (keyboard && next?.dataset.tooltip) show(next, "focus", 0);
    };
    const blur = (event) => {
      if (mode === "focus" && target && !target.contains(event.relatedTarget)) hide();
    };
    // Escape closes any tooltip; other keys only dismiss hover previews.
    const key = (event) => {
      if (event.key === "Escape" || mode === "hover") hide();
    };
    document.addEventListener("pointerover", enter);
    document.addEventListener("pointerout", leave);
    document.addEventListener("pointerdown", hide, true);
    document.addEventListener("keydown", key, true);
    document.addEventListener("focusin", focus);
    document.addEventListener("focusout", blur);
    window.addEventListener("scroll", scroll, true);
    window.addEventListener("resize", hide);
    return () => {
      hide();
      document.removeEventListener("pointerover", enter);
      document.removeEventListener("pointerout", leave);
      document.removeEventListener("pointerdown", hide, true);
      document.removeEventListener("keydown", key, true);
      document.removeEventListener("focusin", focus);
      document.removeEventListener("focusout", blur);
      window.removeEventListener("scroll", scroll, true);
      window.removeEventListener("resize", hide);
    };
  }, []);
  return createPortal(<div ref={ref} className="hover-tooltip" role="tooltip" popover="manual" />, document.body);
}
