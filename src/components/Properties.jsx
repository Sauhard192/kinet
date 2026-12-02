import TransitionControls from "./TransitionControls.jsx";
import { PanelHeading, AccordionHeading, SelectableCard, SegmentedControl } from "./UI.jsx";
import Button from "./Button.jsx";
import MediaSlotPreview from "./MediaSlotPreview.jsx";
import MediaCount from "./MediaCount.jsx";
import ColorField from "./ColorField.jsx";
import { getTemplateControls, templatePanels, panelWithoutRatio, panelWithoutZoom } from "../engine/controls.js";
import PropertyControl, { useNote } from "./PropertyControl.jsx";
import { gapTemplates } from "../engine/motion/sizing.js";
const isoTemplates = new Set(["Iso Cascade", "Iso Focus", "Iso Orbit"]);
import { usesThree } from "../engine/layout3d.js";
import React, { useEffect, useRef, useState } from "react";
import {
  ratios,
  groups,
  templates,
  resetTemplate,
  resetTemplateProperties,
  templatePropertiesAtDefaults,
  resetPosition,
  positionAtDefaults,
  moveMedia,
} from "../engine/model.js";
import Icon, { IconButton } from "./Icon.jsx";
const gridTemplates = new Set(
  groups.find((group) => group.name === "GRID").items.map(([name]) => name),
);

const carouselFlowTemplates = new Set(
  groups.find((group) => group.name === "CAROUSEL & FLOW").items.map(([name]) => name),
);

// Collapsible sections remember whether they were open, per section name.
const sectionKey = (name) => `kinet.section.${name}`;
function readOpen(name, fallback) {
  try {
    const value = localStorage.getItem(sectionKey(name));
    return value === null ? fallback : value === "1";
  } catch {
    return fallback;
  }
}
function Section({ title, children, collapsible = false, initialOpen = true, actions = null, storageName, ...props }) {
  const label = title === title.toUpperCase() ? title.charAt(0) + title.slice(1).toLowerCase() : title;
  // Media's title carries its slot count, so it can pass a stable name.
  const name = storageName || label;
  const [open, setOpen] = useState(() => (collapsible ? readOpen(name, initialOpen) : true));
  const toggle = () => {
    setOpen(!open);
    try {
      localStorage.setItem(sectionKey(name), open ? "0" : "1");
    } catch {
      // Storage may be unavailable (private mode); the section still toggles.
    }
  };
  const heading = collapsible ? (
    <AccordionHeading className="section-heading text-section-title" expanded={open} onClick={toggle}>
      {label}
    </AccordionHeading>
  ) : (
    <h3 className="text-section-title">{label}</h3>
  );
  return (
    <section className="property-section" {...props}>
      {actions ? (
        // Actions sit right after the title text; the heading button still
        // spans the row (title to chevron), so the rest of it toggles.
        <div className={`section-heading-row${open ? "" : " collapsed"}`}>
          {heading}
          <span className="section-heading-sizer text-section-title" aria-hidden="true">{label}</span>
          <span className="section-heading-actions">{actions}</span>
        </div>
      ) : heading}
      {open && children}
    </section>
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
  const [hoveredSlot, setHoveredSlot] = useState(null);
  // Image count field messages live here: the field remounts on every change.
  const [countError, setCountError] = useState("");
  const [countNote, setCountNote] = useNote();
  const countStatus = (status) => {
    setCountError(status?.error || "");
    setCountNote(status?.note || "");
  };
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
  const panel = templatePanels[project.template];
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
      <PanelHeading title="Properties" onClose={onClose} />
      <Section title="FRAME">
        <div className="frame-options">
          {Object.entries(ratios).map(([name, ratio]) => (
            <Button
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
            </Button>
          ))}
        </div>
      </Section>
      <Section title={`MEDIA · ${project.count} SLOTS`} collapsible storageName="Media"
        onDragOver={(e)=> { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect="copy"; } }}
        onDrop={(e)=> { if (e.dataTransfer.files.length) { e.preventDefault(); e.stopPropagation(); onMedia("bulk",e.dataTransfer.files); } }}>
        <Button variant="secondary" className="full media-upload-button" onClick={()=>onMedia("bulk")}><Icon name="plus" />Upload images</Button>
        <div className="media-count">
          <span>Number of images</span>
          <div className="media-count-controls">
            <IconButton name="minus" size="sm" variant="secondary"
              label="Fewer images"
              disabled={project.count <= 1}
              onClick={() => change((p) => ({ ...p, count: p.count - 1 }))}
            />
            <MediaCount
              key={`${project.id}:${project.template}:${project.count}`}
              value={project.count}
              onStatus={countStatus}
              describedBy={countError || countNote ? "media-count-hint" : undefined}
              onCommit={(count) => {
                change((p) => ({ ...p, count }));
                if (selected >= count) onSelect(-1);
              }}
            />
            <IconButton name="plus" size="sm" variant="secondary"
              label="More images"
              disabled={project.count >= 24}
              onClick={() =>
                change((p) => ({
                  ...p,
                  count: p.count + 1,
                  media: p.media,
                }))
              }
            />
            {/* Message sits right under the count box, centred on the group. */}
            {(countError || countNote) && (
              <p
                id="media-count-hint"
                className={`control-hint text-helper media-count-hint${countError ? " control-hint--error" : ""}`}
                role={countError ? "alert" : undefined}
              >
                {countError || countNote}
              </p>
            )}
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
              <SelectableCard
                onMouseEnter={(e) => setHoveredSlot({ index: i, anchor: e.currentTarget })}
                onMouseLeave={() => setHoveredSlot(null)}
                onFocus={(e) => setHoveredSlot({ index: i, anchor: e.currentTarget })}
                onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setHoveredSlot(null); }}
                onPointerDown={() => setHoveredSlot(null)}
                selected={selected === i}
                className={`media-slot${drag === i ? " is-dragging" : ""}`}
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
                  ) : (
                    <Icon name="plus" size="var(--icon-size-default)" />
                  )}
                </Button>
                <Button
                  className="slot-info"
                  onClick={() => onSelect(selected === i ? -1 : i)}
                >
                  <strong>Slot {i + 1}</strong>
                  <span>
                    {project.media[i]?.name || "Drop or click to add"}
                  </span>
                </Button>
                {project.media[i] && (
                  <Button
                    className="remove-media"
                    aria-label={`Clear slot ${i + 1}`}
                    onClick={() =>
                      change((p) => ({
                        ...p,
                        media: p.media.map((m, j) => (j === i ? null : m)),
                      }))
                    }
                  >
                    <Icon name="close" />
                  </Button>
                )}
                {!project.media[i] && (
                  <IconButton
                    className="remove-media"
                    name="trash"
                    label={`Delete slot ${i + 1}`}
                    disabled={project.count <= 1}
                    onClick={() => {
                      setHoveredSlot(null);
                      change((p) => ({
                        ...p,
                        media: moveMedia(p.media, i, p.count - 1),
                        count: p.count - 1,
                      }));
                      if (selected === i) onSelect(-1);
                      else if (selected > i && selected < project.count) onSelect(selected - 1);
                      setAnnouncement(`Slot ${i + 1} deleted.`);
                    }}
                  />
                )}
              </SelectableCard>
            </React.Fragment>
          ))}
          {dropGap(project.count)}
        </div>
        <Button variant="secondary" className="subtle-button full"
          onClick={() =>
            change((p) => ({ ...p, media: p.media.map(() => null) }))
          }
        >
          Clear images
        </Button>
      </Section>
      <Section title="Loop Duration">
        <SegmentedControl
          values={[5, 10, 15, 20, 30].map(String)}
          value={String(project.duration)}
          onChange={(v) => change((p) => ({ ...p, duration: +v }))}
        />
        <PropertyControl
          name="duration"
          hideLabel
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
      {/* The section's header is its own on/off switch, not an accordion. */}
      <section className="property-section">
        <TransitionControls project={project} change={change} />
      </section>
      <Section title="Background">
        <SegmentedControl
          compact
          values={["Colour", "Gradient", "Image"]}
          value={project.bgMode}
          onChange={(v) => change((p) => ({ ...p, bgMode: v }))}
        />
        {project.bgMode === "Image" ? (
          <Button className="upload-background" onClick={onBackground}>
            <Icon name="image" />
            {project.bgImage ? "Replace background" : "Upload background"}
          </Button>
        ) : (
          <>
            {project.bgMode === "Gradient" && slider("gradientAngle")}
            <ColorField label="Colour" value={project.bg}
              onChange={(bg) => change((p) => ({ ...p, bg }))} />
            {project.bgMode === "Gradient" && (
              <ColorField label="Second colour" value={project.bg2}
                onChange={(bg2) => change((p) => ({ ...p, bg2 }))} />
            )}
          </>
        )}
      </Section>
      <Section
        title="Position"
        collapsible
        initialOpen={false}
        actions={
          <IconButton
            name="reset"
            size="sm"
            className="section-action"
            iconSize="var(--icon-size-default)"
            label="Reset to defaults"
            aria-label="Reset position to centre"
            disabled={positionAtDefaults(project)}
            onClick={() => {
              change((p) => resetPosition(p));
              notify("Position reset");
            }}
          />
        }
      >
        {slider("x")}
        {slider("y")}
      </Section>
      <Section
        title="Properties"
        collapsible
        className="property-section controls-section"
        actions={
          <IconButton
            name="reset"
            size="sm"
            className="section-action"
            iconSize="var(--icon-size-default)"
            label="Reset to defaults"
            aria-label="Reset properties to defaults"
            disabled={templatePropertiesAtDefaults(project)}
            onClick={() => {
              change((p) => resetTemplateProperties(p));
              notify("Properties reset");
            }}
          />
        }
      >
        {panel ? <>
          {!panelWithoutZoom.has(project.template) && slider("zoom")}
          {slider("radius")}
          {panel.filter((entry) => {
            const rule = entry.when || entry[2];
            return !rule || rule.values.includes(Math.round(project.settings[rule.key] ?? controls[rule.key].default));
          }).map((entry) => entry.choice ? <div key={entry.choice}>
            <div className="control-label text-label">{entry.label}</div>
            <SegmentedControl scrollable label={entry.label} items={entry.options.map(([value, label]) => ({ value, label }))} value={Math.round(project.settings[entry.choice] ?? controls[entry.choice].default)} onChange={(v) => change((p) => ({...p, settings: {...p.settings, [entry.choice]: v}}))} />
          </div> : slider(entry[0], entry[1] || undefined))}
        </> : <>
        {slider("zoom")}
        {!usesThree(project) && !isoTemplates.has(project.template) && slider("padding")}
        {slider("radius")}
        {project.template === "Ring Orbit" && <>
          <div className="control-label text-label">Direction</div>
          <SegmentedControl compact label="Direction" items={[{value: 0, label: "Left → right"}, {value: 1, label: "Right → left"}]} value={Math.round(project.settings.orbitDirection ?? 0)} onChange={(orbitDirection) => change((p) => ({...p, settings: {...p.settings, orbitDirection}}))} />
        </>}
        {["Sphere Wall", "Sphere Cascade", "Cylinder Roll", "Curved Parallax"].includes(project.template) ? slider("tiltZ", "Tilt") : project.template === "Ring Orbit" ? <>{slider("tiltX")}{slider("tiltZ")}</> : (ring || grid) && slider("tilt", ring ? "Ring tilt" : "Tilt")}
        {ring && !["Ring Orbit", "Cover Flow Vertical", "Cover Ring", "Cover Ring Vertical"].includes(project.template) && slider("opening")}
        {ring && project.template !== "Cover Flow Vertical" && slider("ringSize")}
        {["Sphere Wall", "Sphere Cascade", "Curved Parallax"].includes(project.template) && slider("curvature")}
        {project.template === "Globe Gallery" && <>{slider("rowTilt")}{slider("globeSize")}</>}
        {project.template === "Cylinder Roll" && slider("cylinderSize")}
        {project.template === "Curved Parallax" && <>{slider("scatter")}{slider("sizeVar")}{slider("parallax")}{slider("fade", "Back fade")}</>}
        {project.template !== "Iso Orbit" && slider("cardSize")}
        {isoTemplates.has(project.template) && project.template !== "Iso Orbit" && <>
          {slider("isoTilt")}
          {slider("isoSpacing")}
        </>}
        {project.template === "Iso Focus" && <>
          {slider("focusGap")}
          {slider("centerScale")}
        </>}
        {project.template === "Iso Orbit" && <>
          {slider("isoSpacing")}
          {slider("isoTilt")}
        </>}
        {(project.template === "Iso Cascade" || project.template === "Iso Orbit") && <>
          <div className="control-label text-label">Motion</div>
          <SegmentedControl compact label="Motion" items={project.template === "Iso Orbit" ? [{value: 0, label: "Swing"}, {value: 1, label: "Full spin"}] : [{value: 0, label: "Continuous"}, {value: 1, label: "Stepped"}]} value={project.settings.isoMotion ?? 0} onChange={(isoMotion) => change((p) => ({...p, settings: {...p.settings, isoMotion}}))} />
        </>}
        {project.template === "Iso Orbit" && <>
          {(project.settings.isoMotion ?? 0) === 0 && slider("swingAngle")}
          {slider("float")}
        </>}
        {project.template !== "Iso Orbit" && isoTemplates.has(project.template) && <>
          <div className="control-label text-label">Direction</div>
          <SegmentedControl scrollable label="Direction" items={project.template === "Iso Focus" ? [{value: 1, label: "Down-left"}, {value: 0, label: "Up-right"}] : [{value: 0, label: "Up-right"}, {value: 1, label: "Down-left"}, {value: 2, label: "Down-right"}, {value: 3, label: "Up-left"}]} value={project.settings.isoDirection ?? (project.template === "Iso Focus" ? 1 : 0)} onChange={(isoDirection) => change((p) => ({...p, settings: {...p.settings, isoDirection}}))} />
        </>}
        {project.template === "Carousel Flow" && slider("sizeContrast")}
        {project.template === "Cards Spiral" && <>
          {slider("spiralTurns")}
          {slider("spiralCardCount")}
          {slider("spiralRadius")}
          {slider("fade", "Back fade")}
          {slider("perspective")}
          {slider("tilt", "Tilt")}
          {slider("cardDepthScale")}
        </>}
        {!["Globe Gallery", "Cards Spiral"].includes(project.template) && gapTemplates.has(project.template) && slider("gap")}
        {!gridTemplates.has(project.template) && !["Curved Parallax", "Cover Flow Vertical", "Cards Spiral"].includes(project.template) && !isoTemplates.has(project.template) && slider("fade")}
        {!carouselFlowTemplates.has(project.template) && !["Sphere Wall", "Sphere Cascade", "Cylinder Roll", "Curved Parallax", "Cards Spiral"].includes(project.template) && !isoTemplates.has(project.template) && slider("perspective")}

        {["Sphere Wall", "Sphere Cascade", "Cylinder Roll", "Curved Parallax"].includes(project.template) && <>
          <div className="control-label text-label">Direction</div>
          <SegmentedControl compact label="Direction" items={["Cylinder Roll", "Curved Parallax"].includes(project.template) ? [{value: 1, label: "Up"}, {value: -1, label: "Down"}] : project.template === "Sphere Cascade" ? [{value: 1, label: "Up"}, {value: -1, label: "Down"}] : [{value: -1, label: "Left"}, {value: 1, label: "Right"}]} value={project.settings.direction ?? (["Sphere Cascade", "Cylinder Roll", "Curved Parallax"].includes(project.template) ? 1 : -1)} onChange={(direction) => change((p) => ({...p, settings: {...p.settings, direction}}))} />
        </>}
        
        
        </>}
        {!(panel && panelWithoutRatio.has(project.template)) && <>
        <div className="control-label text-label">Card ratio</div>
        <SegmentedControl
          scrollable
          label="Card ratio"
          values={["Auto", "Frame", "1:1", "4:3", "3:4", "4:5", "16:9", "9:16"]}
          value={project.cardRatio}
          onChange={(v) => change((p) => ({ ...p, cardRatio: v }))}
        />
        </>}
      </Section>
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
        {project.shadow && <div className="shadow-controls">
          {slider("shadowBlur")}
          {slider("shadowSpread")}
          <ColorField label="Shadow color" value={project.shadowColor || "#000000"}
            onChange={(shadowColor) => change((p) => ({ ...p, shadowColor }))} />
          {slider("shadowOpacity")}
          {slider("shadowX")}
          {slider("shadowY")}
        </div>}
      </Section>
      <div className="reset-wrap">
        <Button variant="secondary" className="subtle-button full"
          onClick={() => {
            change((p) => resetTemplate(p));
            notify("Template defaults restored");
          }}
        >
          Reset all template settings
        </Button>
      </div>
      {hoveredSlot && drag === null && project.media[hoveredSlot.index]?.src && (
        <MediaSlotPreview anchor={hoveredSlot.anchor} media={project.media[hoveredSlot.index]} onDismiss={() => setHoveredSlot(null)} />
      )}
    </aside>
  );
}
