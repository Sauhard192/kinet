import { getTemplateControls } from "../engine/controls.js";
import PropertyControl from "./PropertyControl.jsx";
import { gapTemplates } from "../engine/motion/sizing.js";
import React, { useEffect, useRef, useState } from "react";
import {
  ratios,
  templates,
  resetTemplate,
  moveMedia,
} from "../engine/model.js";
import Icon from "./Icon.jsx";
function Section({ title, children, collapsible = false, initialOpen = true }) {
  const [open, setOpen] = useState(initialOpen);
  return (
    <section className="property-section">
      {collapsible ? (
        <button
          className="section-heading text-section-title"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {title.charAt(0) + title.slice(1).toLowerCase()}
          <span className={open ? "rotated" : ""}>
            <Icon name="chevron" size="var(--icon-size-sm)" />
          </span>
        </button>
      ) : (
        <h3 className="text-section-title">
          {title.charAt(0) + title.slice(1).toLowerCase()}
        </h3>
      )}
      {open && children}
    </section>
  );
}
function Choices({ values, value, onChange, label }) {
  return (
    <div className="choices" aria-label={label}>
      {values.map((v) => (
        <button
          key={v}
          aria-pressed={v === value}
          className={v === value ? "active" : ""}
          onClick={() => onChange(v)}
        >
          {v}
        </button>
      ))}
    </div>
  );
}
export default function Properties({
  project,
  change,
  setting,
  onMedia,
  onBackground,
  selected,
  onSelect,
  onClose,
  notify,
}) {
  const [drag, setDrag] = useState(null);
  const [insertion, setInsertion] = useState(null);
  const [announcement, setAnnouncement] = useState("");
  const panelRef = useRef(null),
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
  const kind = templates.find((t) => t.name === project.template)?.kind;
  const ring = ["ring", "vertical"].includes(kind);
  const grid = ["wall", "grid", "flip", "pop"].includes(kind);
  const controls = getTemplateControls(project.template);
  const slider = (key, label) => (
    <PropertyControl
      key={`${project.template}-${key}`}
      name={key}
      control={label ? { ...controls[key], label } : controls[key]}
      value={project.settings[key]}
      setting={setting}
    />
  );
  return (
    <aside
      ref={panelRef}
      className="properties panel"
      aria-label="Showcase properties"
      onDragOver={(e) => {
        if (dragRef.current === null) return;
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
        if (dragRef.current === null) return;
        e.preventDefault();
        finishDrag();
      }}
    >
      <div className="mobile-panel-heading panel-heading">
        Properties
        <button aria-label="Close properties" onClick={onClose}>
          <Icon name="close" />
        </button>
      </div>
      <Section title="FRAME">
        <div className="frame-options">
          {Object.entries(ratios).map(([name, ratio]) => (
            <button
              key={name}
              title={`Frame ${name}`}
              aria-label={`Frame ${name}`}
              className={project.ratio === name ? "active" : ""}
              aria-pressed={project.ratio === name}
              onClick={() => change((p) => ({ ...p, ratio: name }))}
            >
              <i
                style={{
                  width: `calc(var(--icon-size-frame) * ${Math.min(1, ratio)})`,
                  height: `calc(var(--icon-size-frame) * ${Math.min(1, 1 / ratio)})`,
                }}
              />
              <span>{name}</span>
            </button>
          ))}
        </div>
      </Section>
      <Section title={`MEDIA · ${project.count} SLOTS`}>
        <div className="media-count">
          <span>Number of images</span>
          <div>
            <button
              aria-label="Fewer images"
              disabled={project.count <= 1}
              onClick={() => change((p) => ({ ...p, count: p.count - 1 }))}
            >
              −
            </button>
            <span>{project.count}</span>
            <button
              aria-label="More images"
              disabled={project.count >= 24}
              onClick={() =>
                change((p) => ({
                  ...p,
                  count: p.count + 1,
                  media: p.media,
                }))
              }
            >
              +
            </button>
          </div>
        </div>
        <p className="sr-only" id="media-reorder-help">
          Press Space or Enter to pick up a slot, arrow keys to move, Enter to
          drop, and Escape to cancel.
        </p>
        <div className="sr-only" role="status" aria-live="polite">
          {announcement}
        </div>
        <div className="media-list" ref={listRef}>
          {Array.from({ length: project.count }, (_, i) => (
            <React.Fragment key={i}>
              {dropGap(i)}
              <div
                className={`media-slot ${selected === i ? "selected" : ""}${drag === i ? " is-dragging" : ""}`}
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
                <button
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
                  ⠿
                </button>
                <button
                  className="media-thumb"
                  aria-label={`Upload media to slot ${i + 1}`}
                  onClick={() => onMedia(i)}
                >
                  {project.media[i]?.src ? (
                    <img src={project.media[i].src} alt="" draggable={false} />
                  ) : (
                    <Icon name="plus" size="var(--icon-size-md)" />
                  )}
                </button>
                <button
                  className="slot-info"
                  onClick={() => onSelect(selected === i ? -1 : i)}
                >
                  <strong>Slot {i + 1}</strong>
                  <span>
                    {project.media[i]?.name || "Drop or click to add"}
                  </span>
                </button>
                {project.media[i] && (
                  <button
                    className="remove-media"
                    aria-label={`Clear slot ${i + 1}`}
                    onClick={() =>
                      change((p) => ({
                        ...p,
                        media: p.media.map((m, j) => (j === i ? null : m)),
                      }))
                    }
                  >
                    ×
                  </button>
                )}
              </div>
            </React.Fragment>
          ))}
          {dropGap(project.count)}
        </div>
        <button
          className="subtle-button full"
          onClick={() =>
            change((p) => ({ ...p, media: p.media.map(() => null) }))
          }
        >
          Clear images
        </button>
      </Section>
      <Section title="TIMING">
        <Choices
          values={[5, 10, 15, 20, 30].map(String)}
          value={String(project.duration)}
          onChange={(v) => change((p) => ({ ...p, duration: +v }))}
        />
        <PropertyControl
          name="duration"
          control={{
            label: "Loop duration",
            unit: "s",
            step: 0.5,
            sliderRange: [2, 40],
            hardRange: [1, 60],
          }}
          value={project.duration}
          setting={(_, value, commit) =>
            change(
              (p) => ({ ...p, duration: value === null ? p.duration : value }),
              commit,
            )
          }
        />
      </Section>
      <Section title={project.template.toUpperCase()}>
        <Choices
          values={["Colour", "Gradient", "Image"]}
          value={project.bgMode}
          onChange={(v) => change((p) => ({ ...p, bgMode: v }))}
        />
        {project.bgMode === "Image" ? (
          <button className="upload-background" onClick={onBackground}>
            <Icon name="image" />
            {project.bgImage ? "Replace background" : "Upload background"}
          </button>
        ) : (
          <>
            <label className="color-field">
              <span>Colour</span>
              <input
                aria-label="Background color"
                type="color"
                value={project.bg}
                onChange={(e) => change((p) => ({ ...p, bg: e.target.value }))}
              />
              <code>{project.bg}</code>
            </label>
            {project.bgMode === "Gradient" && (
              <label className="color-field">
                <span>Second colour</span>
                <input
                  aria-label="Second background color"
                  type="color"
                  value={project.bg2}
                  onChange={(e) =>
                    change((p) => ({ ...p, bg2: e.target.value }))
                  }
                />
                <code>{project.bg2}</code>
              </label>
            )}
          </>
        )}
      </Section>
      <Section title="POSITION" collapsible initialOpen={false}>
        {slider("x")}
        {slider("y")}
        {slider("zoom")}
      </Section>
      <section className="property-section controls-section">
        {slider("padding")}
        {slider("radius")}
        {(ring || grid) && slider("tilt", ring ? "Ring tilt" : "Tilt")}
        {ring && slider("opening")}
        {ring && slider("ringSize")}
        {slider("cardSize")}
        {slider("fade")}
        {slider("perspective")}
        {gapTemplates.has(project.template) && slider("gap")}
        <div className="control-label text-label">Card ratio</div>
        <Choices
          values={["Auto", "Frame", "1:1", "4:3", "3:4", "4:5", "16:9", "9:16"]}
          value={project.cardRatio}
          onChange={(v) => change((p) => ({ ...p, cardRatio: v }))}
        />
      </section>
      <Section title="SHADOW">
        <label className="switch-label">
          Card shadows
          <input
            type="checkbox"
            checked={project.shadow}
            onChange={(e) =>
              change((p) => ({ ...p, shadow: e.target.checked }))
            }
          />
        </label>
      </Section>
      <div className="reset-wrap">
        <button
          className="subtle-button full"
          onClick={() => {
            change((p) => resetTemplate(p));
            notify("Template defaults restored");
          }}
        >
          Reset settings
        </button>
      </div>
    </aside>
  );
}
