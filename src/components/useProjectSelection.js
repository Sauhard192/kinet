import { useCallback, useEffect, useMemo, useRef, useState } from "react";

const DRAG_START = 5, // px before a press becomes a drag box
  LONG_PRESS_MS = 450,
  TOUCH_SLOP = 10, // px a finger may drift during a long press
  EDGE = 48; // px from the top/bottom where dragging scrolls the page
// Presses here keep their own behaviour and never start a drag box.
const CONTROLS = "a, input, summary, details, .projects-page-actions, button:not(.project-library-open)";

// Selecting projects on the home page: a mouse drag draws a box over the
// cards, a long press starts selecting on touch. `contentRef` is the scrolling
// page, `boxRef` the drag box inside it; cards carry data-project-id.
export default function useProjectSelection({ records, enabled, contentRef, boxRef }) {
  const [ids, setIds] = useState(() => new Set());
  // Projects deleted elsewhere drop out by themselves.
  const selected = useMemo(() => records.filter((row) => ids.has(row.id)), [records, ids]);
  const current = useRef(ids);
  current.current = ids;
  // Swallows the click that follows a drag or long press.
  const skipClick = useRef(false);

  const clear = useCallback(() => setIds((old) => (old.size ? new Set() : old)), []);
  const selectAll = () => setIds(new Set(records.map((row) => row.id)));
  const toggle = useCallback((id) => setIds((old) => {
    const next = new Set(old);
    if (!next.delete(id)) next.add(id);
    return next;
  }), []);

  useEffect(() => { if (!enabled) clear(); }, [enabled, clear]);

  useEffect(() => {
    const content = contentRef.current, box = boxRef.current;
    if (!enabled || !content || !box) return;
    let press = null, frame = 0, longPress = 0, touching = false;

    // A pointer position in the page's own (scrolled) coordinates.
    const point = (x, y) => {
      const rect = content.getBoundingClientRect();
      return { x: x - rect.left + content.scrollLeft, y: y - rect.top + content.scrollTop };
    };
    const update = () => {
      const end = point(press.x, press.y), { start, width, height } = press;
      const clamp = (value, max) => Math.min(max, Math.max(0, value));
      const x = clamp(end.x, width), y = clamp(end.y, height);
      const left = Math.min(start.x, x), right = Math.max(start.x, x),
        top = Math.min(start.y, y), bottom = Math.max(start.y, y);
      Object.assign(box.style, { left: `${left}px`, top: `${top}px`, width: `${right - left}px`, height: `${bottom - top}px` });
      const next = new Set(press.base);
      for (const card of press.cards) {
        if (card.left < right && card.right > left && card.top < bottom && card.bottom > top) next.add(card.id);
      }
      setIds((old) => (old.size === next.size && [...next].every((id) => old.has(id)) ? old : next));
    };
    const scrollAtEdge = () => {
      const rect = content.getBoundingClientRect();
      const over = Math.min(0, press.y - rect.top - EDGE) + Math.max(0, press.y - rect.bottom + EDGE);
      if (over) { content.scrollTop += Math.max(-16, Math.min(16, over / 3)); update(); }
      frame = requestAnimationFrame(scrollAtEdge);
    };
    const begin = () => {
      press.dragging = true;
      press.base = press.adding ? current.current : new Set();
      press.width = content.scrollWidth;
      press.height = content.scrollHeight;
      press.cards = [...content.querySelectorAll("[data-project-id]")].map((el) => {
        const rect = el.getBoundingClientRect(), a = point(rect.left, rect.top);
        return { id: el.dataset.projectId, left: a.x, top: a.y, right: a.x + rect.width, bottom: a.y + rect.height };
      });
      box.hidden = false;
      frame = requestAnimationFrame(scrollAtEdge);
    };
    const finish = () => {
      cancelAnimationFrame(frame);
      clearTimeout(longPress);
      box.hidden = true;
      press = null;
    };
    const down = (e) => {
      skipClick.current = false;
      touching = e.pointerType === "touch";
      if (press || e.button !== 0 || !e.isPrimary || e.target.closest(CONTROLS)) return;
      const card = e.target.closest("[data-project-id]");
      if (touching) {
        if (!card) return;
        press = { x: e.clientX, y: e.clientY, touch: true };
        longPress = setTimeout(() => {
          skipClick.current = true;
          navigator.vibrate?.(10);
          toggle(card.dataset.projectId);
        }, LONG_PRESS_MS);
        return;
      }
      // The page's own scrollbar.
      if (e.clientX > content.getBoundingClientRect().left + content.clientWidth) return;
      press = { x: e.clientX, y: e.clientY, fromX: e.clientX, fromY: e.clientY, start: point(e.clientX, e.clientY),
        onCard: Boolean(card), adding: e.shiftKey || e.metaKey || e.ctrlKey };
    };
    const move = (e) => {
      if (!press || !e.isPrimary) return;
      if (press.touch) {
        if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > TOUCH_SLOP) finish();
        return;
      }
      press.x = e.clientX; press.y = e.clientY;
      if (!press.dragging) {
        if (Math.hypot(press.x - press.fromX, press.y - press.fromY) < DRAG_START) return;
        begin();
      }
      update();
    };
    const up = () => {
      if (!press) return;
      if (press.dragging) skipClick.current = true;
      // A plain click on empty space clears the selection.
      else if (!press.touch && !press.onCard && !press.adding) clear();
      finish();
    };
    const cancel = () => { if (press) finish(); };
    const scrolled = () => { if (press?.dragging) update(); };
    const click = (e) => {
      if (!skipClick.current) return;
      skipClick.current = false;
      e.preventDefault(); e.stopPropagation();
    };
    const noTextSelection = (e) => { if (press) e.preventDefault(); };
    // Android opens its own menu on a long press.
    const menu = (e) => { if (touching && e.target.closest("[data-project-id]")) e.preventDefault(); };
    content.addEventListener("pointerdown", down);
    content.addEventListener("click", click, true);
    content.addEventListener("scroll", scrolled);
    content.addEventListener("selectstart", noTextSelection);
    content.addEventListener("contextmenu", menu);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("blur", cancel);
    return () => {
      cancel();
      content.removeEventListener("pointerdown", down);
      content.removeEventListener("click", click, true);
      content.removeEventListener("scroll", scrolled);
      content.removeEventListener("selectstart", noTextSelection);
      content.removeEventListener("contextmenu", menu);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("blur", cancel);
    };
  }, [enabled, contentRef, boxRef, clear, toggle]);

  return { selected, isSelected: (id) => ids.has(id), toggle, clear, selectAll };
}
