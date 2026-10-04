import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

export default function HoverTooltip() {
  const ref = useRef(null);
  useEffect(() => {
    const tip = ref.current;
    let timer, target;
    const hide = () => {
      clearTimeout(timer);
      target = null;
      if (tip.matches(":popover-open")) tip.hidePopover();
    };
    const enter = (event) => {
      if (event.pointerType === "touch") return;
      const next = event.target.closest?.("[data-tooltip]");
      if (next === target) return;
      hide();
      if (!next?.dataset.tooltip) return;
      target = next;
      timer = setTimeout(() => {
        if (!next.isConnected || target !== next) return;
        tip.textContent = next.dataset.tooltip;
        tip.showPopover();
        const box = next.getBoundingClientRect();
        const { width, height } = tip.getBoundingClientRect();
        const gap = 8;
        tip.style.left = `${Math.max(gap, Math.min(box.left + (box.width - width) / 2, innerWidth - width - gap))}px`;
        tip.style.top = `${Math.max(gap, box.bottom + gap + height <= innerHeight - gap ? box.bottom + gap : box.top - height - gap)}px`;
      }, 150);
    };
    const leave = (event) => {
      if (target && !target.contains(event.relatedTarget)) hide();
    };
    // Keyboard activity dismisses previews; focus alone never opens them.
    document.addEventListener("pointerover", enter);
    document.addEventListener("pointerout", leave);
    document.addEventListener("pointerdown", hide, true);
    document.addEventListener("keydown", hide, true);
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    return () => {
      hide();
      document.removeEventListener("pointerover", enter);
      document.removeEventListener("pointerout", leave);
      document.removeEventListener("pointerdown", hide, true);
      document.removeEventListener("keydown", hide, true);
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
    };
  }, []);
  return createPortal(<div ref={ref} className="hover-tooltip" role="tooltip" popover="manual" />, document.body);
}
