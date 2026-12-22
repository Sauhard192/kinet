import React, { useEffect, useRef, useState } from "react";
import Button from "./Button.jsx";
import Icon, { IconButton } from "./Icon.jsx";
import { SelectableCard } from "./UI.jsx";
import { moveMedia, templateDefaults } from "../engine/model.js";
import { placeholderSrc } from "../engine/renderer.js";

// The Media tab of the left panel: upload, image count, and the slot list
// (drag or keyboard to reorder, drop files on a slot, hover links the slot
// with its cards on the stage).
export default function MediaPanel({
  project,
  change,
  onMedia,
  selected,
  onSelect,
  // Slot of the card under the mouse on the canvas: its row lights up.
  linkedSlot = -1,
  // Reports the hovered row, so the canvas can fade the other cards.
  onListSlot = () => {},
  scrollRef,
}) {
  // A row can disappear mid-hover (tab switched, panel closed); never leave
  // cards faded.
  useEffect(() => () => onListSlot(-1), []);
  // Sample images fill empty slots until Clear images turns them off; with
  // them off and no images left, the list is one "Add images" card.
  const samples = project.placeholders !== false,
    filled = project.media.slice(0, project.count).filter((m) => m?.src).length,
    cleared = !samples && filled === 0;
  const [drag, setDrag] = useState(null);
  const [insertion, setInsertion] = useState(null);
  const [announcement, setAnnouncement] = useState("");
  // The scrolling panel, for auto-scroll while dragging a slot.
  const panelRef = scrollRef,
    listRef = useRef(null);
  const dragRef = useRef(null),
    insertionRef = useRef(null),
    pointerY = useRef(null);
  const keyboardDrag = useRef(false);
  const preview = (position) => {
    insertionRef.current = position;
    setInsertion(position);
  };
  const cancelDrag = () => {
    dragRef.current = null;
    pointerY.current = null;
    keyboardDrag.current = false;
    setDrag(null);
    preview(null);
  };
  const targetAt = (y) => {
    const cards = [...listRef.current.querySelectorAll(".media-slot")];
    const index = cards.findIndex((card) => {
      const box = card.getBoundingClientRect();
      return y < box.top + box.height / 2;
    });
    preview(index < 0 ? cards.length : index);
  };
  const finishDrag = () => {
    const from = dragRef.current,
      boundary = insertionRef.current;
    if (from === null || boundary === null) return cancelDrag();
    const to = boundary > from ? boundary - 1 : boundary;
    if (to !== from) {
      change((p) => ({ ...p, media: moveMedia(p.media, from, to) }));
      if (selected === from) onSelect(to);
      else if (from < selected && selected <= to) onSelect(selected - 1);
      else if (to <= selected && selected < from) onSelect(selected + 1);
    }
    setAnnouncement(`Slot ${from + 1} moved to position ${to + 1}.`);
    const restoreFocus = keyboardDrag.current;
    cancelDrag();
    if (restoreFocus)
      requestAnimationFrame(() =>
        listRef.current?.querySelectorAll(".drag-handle")[to]?.focus(),
      );
  };
  useEffect(() => {
    if (drag === null) return;
    let frame;
    const tick = () => {
      if (pointerY.current !== null && panelRef.current) {
        const panel = panelRef.current,
          box = panel.getBoundingClientRect();
        const y = pointerY.current,
          edge = 56;
        const speed =
          y < box.top + edge
            ? -Math.min(10, (box.top + edge - y) / 5)
            : y > box.bottom - edge
              ? Math.min(10, (y - box.bottom + edge) / 5)
              : 0;
        if (speed) {
          panel.scrollTop += speed;
          targetAt(y);
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [drag]);
  const handleReorderKey = (e, i) => {
    if ([" ", "Enter", "ArrowUp", "ArrowDown", "Escape"].includes(e.key))
      e.stopPropagation();
    if (dragRef.current === null) {
      if (e.key !== " " && e.key !== "Enter") return;
      e.preventDefault();
      keyboardDrag.current = true;
      dragRef.current = i;
      setDrag(i);
      preview(i);
      setAnnouncement(
        `Picked up slot ${i + 1}. Use arrow keys to move, Enter to drop, Escape to cancel.`,
      );
      return;
    }
    if (!keyboardDrag.current) return;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      cancelDrag();
      setAnnouncement("Reordering cancelled.");
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      finishDrag();
    } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const from = dragRef.current,
        boundary = insertionRef.current;
      const current = boundary > from ? boundary - 1 : boundary;
      const to = Math.max(
        0,
        Math.min(project.count - 1, current + (e.key === "ArrowDown" ? 1 : -1)),
      );
      preview(to > from ? to + 1 : to);
      setAnnouncement(`Drop position ${to + 1} of ${project.count}.`);
      listRef.current
        .querySelectorAll(".media-slot")
        [to]?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "Tab") cancelDrag();
  };
  const dropGap = (position) => (
    <div
      aria-hidden="true"
      className={`media-drop-gap${drag !== null && insertion === position && position !== drag && position !== drag + 1 ? " active" : ""}`}
    />
  );
  // Bring the selected slot into view, e.g. after double-clicking its card.
  useEffect(() => {
    if (selected >= 0)
      listRef.current?.querySelectorAll(".media-slot")[selected]?.scrollIntoView({ block: "nearest" });
  }, [selected]);
  return (
    <div
      className="media-panel"
      onDragOver={(e) => {
        if (dragRef.current === null) {
          // Files dropped anywhere on the tab fill the empty slots.
          if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; }
          return;
        }
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        pointerY.current = e.clientY;
        targetAt(e.clientY);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          pointerY.current = null;
          preview(null);
        }
      }}
      onDrop={(e) => {
        if (dragRef.current === null) {
          if (e.dataTransfer.files.length) { e.preventDefault(); onMedia("bulk", e.dataTransfer.files); }
          return;
        }
        e.preventDefault();
        finishDrag();
      }}
    >
      <Button variant="tonal" className="full media-upload-button" onClick={()=>onMedia("bulk")}><Icon name="plus" />Upload images</Button>
      {/* Image count beside its label. Clear images removes every image and
          the sample images, leaving one empty slot to add images to; from
          there, Use samples brings the template's sample images back. */}
      <div className="media-count">
        <span>Number of images <span className="media-count-value">{samples ? project.count : filled}</span></span>
        {cleared ? (
          <Button size="sm" variant="secondary"
            onClick={() => {
              change((p) => ({ ...p, media: [], count: templateDefaults(p.template).count, placeholders: true }));
              setAnnouncement("Sample images restored.");
            }}
          >
            Use samples
          </Button>
        ) : (
          <Button size="sm" variant="secondary"
            onClick={() => {
              change((p) => ({ ...p, media: [], count: 1, placeholders: false }));
              onSelect(-1);
              setAnnouncement("Images cleared.");
            }}
          >
            Clear images
          </Button>
        )}
      </div>
      <p className="sr-only" id="media-reorder-help">
        Press Space or Enter to pick up a slot, arrow keys to move, Enter to
        drop, and Escape to cancel.
      </p>
      <div className="sr-only" role="status" aria-live="polite">
        {announcement}
      </div>
      {!cleared && (
      <div className="media-list" ref={listRef}>
        {Array.from({ length: project.count }, (_, i) => (
          <React.Fragment key={i}>
            {dropGap(i)}
            <SelectableCard
              onMouseEnter={() => onListSlot(i)}
              onMouseLeave={() => onListSlot(-1)}
              onFocus={() => onListSlot(i)}
              onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) onListSlot(-1); }}
              selected={selected === i}
              className={`media-slot${drag === i ? " is-dragging" : ""}${linkedSlot === i ? " is-linked" : ""}`}
              onDragOver={(e) => {
                if (e.dataTransfer.types.includes("Files"))
                  e.preventDefault();
              }}
              onDrop={(e) => {
                if (e.dataTransfer.files.length) {
                  e.preventDefault();
                  e.stopPropagation();
                  onMedia(i, e.dataTransfer.files);
                }
              }}
            >
              <Button
                className="drag-handle"
                title="Drag to reorder"
                aria-label={`Reorder slot ${i + 1}`}
                aria-describedby="media-reorder-help"
                aria-pressed={drag === i}
                draggable
                onDragStart={(e) => {
                  keyboardDrag.current = false;
                  dragRef.current = i;
                  setDrag(i);
                  preview(i);
                  e.dataTransfer.effectAllowed = "move";
                  e.dataTransfer.setData("text/plain", String(i));
                  e.dataTransfer.setDragImage(
                    e.currentTarget.closest(".media-slot"),
                    24,
                    24,
                  );
                }}
                onDragEnd={cancelDrag}
                onKeyDown={(e) => handleReorderKey(e, i)}
              >
                <Icon name="drag" size="var(--icon-size-small)" />
              </Button>
              <Button
                className="media-thumb"
                aria-label={`Upload media to slot ${i + 1}`}
                onClick={() => onMedia(i)}
              >
                {project.media[i]?.src ? (
                  <img src={project.media[i].src} alt="" draggable={false} />
                ) : samples ? (
                  <img className="is-sample" src={placeholderSrc(i)} alt="" draggable={false} />
                ) : (
                  <Icon name="plus" size="var(--icon-size-default)" />
                )}
              </Button>
              <Button
                className="slot-info"
                // An empty slot opens the file picker; a filled one only
                // toggles selection, so its image stays.
                onClick={() => {
                  if (project.media[i]) onSelect(selected === i ? -1 : i);
                  else onMedia(i);
                }}
              >
                <strong>Slot {i + 1}</strong>
                <span>
                  {project.media[i]?.name || (samples ? "Sample image" : "Drop or click to add")}
                </span>
              </Button>
              {/* One action per row: the trash removes the slot, image and all.
                  The last slot can't go, so there it only clears the image. */}
              <IconButton
                className="remove-media"
                name="trash"
                label={project.count <= 1 ? `Clear slot ${i + 1}` : `Delete slot ${i + 1}`}
                disabled={project.count <= 1 && !project.media[i]}
                onClick={() => {
                  if (project.count <= 1) {
                    change((p) => ({ ...p, media: p.media.map((m, j) => (j === i ? null : m)) }));
                    setAnnouncement(`Slot ${i + 1} cleared.`);
                    return;
                  }
                  change((p) => ({
                    ...p,
                    // Empty the slot before moving it past the end, so its
                    // image doesn't come back when a slot is added later.
                    media: moveMedia(p.media.map((m, j) => (j === i ? null : m)), i, p.count - 1),
                    count: p.count - 1,
                  }));
                  if (selected === i) onSelect(-1);
                  else if (selected > i && selected < project.count) onSelect(selected - 1);
                  setAnnouncement(`Slot ${i + 1} deleted.`);
                }}
              />
            </SelectableCard>
          </React.Fragment>
        ))}
        {dropGap(project.count)}
      </div>
      )}
      {/* Always last: an empty card that picks any number of images (they
          fill empty slots, then add new ones). Gone once all 24 are used. */}
      {filled < 24 && (
        <Button className="media-slot media-add" onClick={() => onMedia("bulk")}>
          <span className="media-thumb"><Icon name="plus" size="var(--icon-size-default)" /></span>
          <span className="slot-info">
            <strong>Add images</strong>
            <span>Choose one or more</span>
          </span>
        </Button>
      )}
    </div>
  );
}
