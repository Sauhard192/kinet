import React, { useEffect, useRef } from "react";

const MIN_THUMB = 32;
const INSET = 2;

// A thin scrollbar drawn over a scroll container's content, so it never
// takes width from the content (the native one would squeeze the panel
// whenever it appears, e.g. when switching tabs). Give the container the
// class "has-overlay-scrollbar" in its JSX (React owns className, so it
// can't be added here) to hide its native bar; wheel, touch and keyboard scrolling
// stay native. Render it as the container's FIRST child: a zero-height
// sticky strip keeps the track pinned to the visible area while the
// content scrolls under it.
// scrollRef: ref to the scrolling element.
export default function OverlayScrollbar({ scrollRef }) {
  const thumbRef = useRef(null);
  useEffect(() => {
    const scroller = scrollRef.current,
      thumb = thumbRef.current;
    if (!scroller || !thumb) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const view = scroller.clientHeight,
        total = scroller.scrollHeight,
        track = view - INSET * 2;
      if (total <= view + 1 || track <= 0) {
        thumb.hidden = true;
        return;
      }
      thumb.hidden = false;
      const size = Math.max(MIN_THUMB, (track * view) / total),
        progress = scroller.scrollTop / (total - view);
      thumb.style.height = `${size}px`;
      thumb.style.transform = `translateY(${INSET + progress * (track - size)}px)`;
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    scroller.addEventListener("scroll", update, { passive: true });
    // Content height changes: tab switches, collapsing sections, images.
    const resize = new ResizeObserver(schedule);
    resize.observe(scroller);
    const watchChildren = () => {
      for (const child of scroller.children) resize.observe(child);
    };
    watchChildren();
    const mutations = new MutationObserver(() => {
      watchChildren();
      schedule();
    });
    mutations.observe(scroller, { childList: true, subtree: true });
    scroller.addEventListener("transitionend", schedule);
    return () => {
      cancelAnimationFrame(frame);
      scroller.removeEventListener("scroll", update);
      scroller.removeEventListener("transitionend", schedule);
      resize.disconnect();
      mutations.disconnect();
    };
  }, [scrollRef]);

  // Drag the thumb to scroll.
  const onPointerDown = (e) => {
    const scroller = scrollRef.current,
      thumb = thumbRef.current;
    if (!scroller || e.button !== 0) return;
    e.preventDefault();
    thumb.setPointerCapture(e.pointerId);
    thumb.classList.add("is-dragging");
    const startY = e.clientY,
      startTop = scroller.scrollTop,
      track = scroller.clientHeight - INSET * 2 - thumb.offsetHeight,
      range = scroller.scrollHeight - scroller.clientHeight;
    const move = (ev) => {
      if (track > 0) scroller.scrollTop = startTop + ((ev.clientY - startY) / track) * range;
    };
    const up = () => {
      thumb.classList.remove("is-dragging");
      thumb.removeEventListener("pointermove", move);
      thumb.removeEventListener("pointerup", up);
      thumb.removeEventListener("pointercancel", up);
    };
    thumb.addEventListener("pointermove", move);
    thumb.addEventListener("pointerup", up);
    thumb.addEventListener("pointercancel", up);
  };

  return (
    <div className="overlay-scrollbar" aria-hidden="true">
      <div ref={thumbRef} className="overlay-scrollbar-thumb" hidden onPointerDown={onPointerDown} />
    </div>
  );
}
