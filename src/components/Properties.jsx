import { getTemplateControls } from "../engine/controls.js";
import PropertyControl from "./PropertyControl.jsx";
import { gapTemplates } from "../engine/motion/sizing.js";
import React, { useState } from "react";
import {
  ratios,
  defaults,
  templates,
  resetTemplate,
  moveMedia,
} from "../engine/model.js";
import Icon, { IconButton } from "./Icon.jsx";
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
  onLogo,
  selected,
  onSelect,
  onClose,
  notify,
}) {
  const [drag, setDrag] = useState(null);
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
    <aside className="properties panel" aria-label="Showcase properties">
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
        <div className="media-list">
          {Array.from({ length: project.count }, (_, i) => (
            <div
              className={`media-slot ${selected === i ? "selected" : ""}`}
              key={i}
              draggable
              onDragStart={(e) => {
                setDrag(i);
                e.dataTransfer.effectAllowed = "move";
              }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (e.dataTransfer.files.length) {
                  onMedia(i, e.dataTransfer.files);
                  return;
                }
                if (drag !== null && drag !== i)
                  change((p) => {
                    const m = moveMedia(p.media, drag, i);
                    return { ...p, media: m };
                  });
                setDrag(null);
              }}
            >
              <button
                className="drag-handle"
                title="Move slot up"
                aria-label={`Move slot ${i + 1} up`}
                disabled={i === 0}
                onClick={() =>
                  change((p) => {
                    const m = [...p.media];
                    [m[i - 1], m[i]] = [m[i], m[i - 1]];
                    return { ...p, media: m };
                  })
                }
              >
                ⠿
              </button>
              <button
                className="media-thumb"
                aria-label={`Upload media to slot ${i + 1}`}
                onClick={() => onMedia(i)}
              >
                {project.media[i]?.src ? (
                  <img src={project.media[i].src} alt="" />
                ) : (
                  <Icon name="plus" size="var(--icon-size-md)" />
                )}
              </button>
              <button
                className="slot-info"
                onClick={() => onSelect(selected === i ? -1 : i)}
              >
                <strong>Slot {i + 1}</strong>
                <span>{project.media[i]?.name || "Drop or click to add"}</span>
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
          ))}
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
      <Section title="TEXT" collapsible>
        {project.texts.map((text, i) => (
          <div className="text-editor" key={text.id}>
            <div className="text-title">
              <input
                aria-label={`Text ${i + 1}`}
                value={text.content}
                onChange={(e) =>
                  change((p) => ({
                    ...p,
                    texts: p.texts.map((t) =>
                      t.id === text.id ? { ...t, content: e.target.value } : t,
                    ),
                  }))
                }
              />
              <IconButton
                name="trash"
                label={`Delete text ${i + 1}`}
                onClick={() =>
                  change((p) => ({
                    ...p,
                    texts: p.texts.filter((t) => t.id !== text.id),
                  }))
                }
              />
            </div>
            <div className="text-options">
              <label>
                Size
                <input
                  aria-label={`Text ${i + 1} size`}
                  type="number"
                  min="1"
                  max="30"
                  value={text.size}
                  onChange={(e) =>
                    change((p) => ({
                      ...p,
                      texts: p.texts.map((t) =>
                        t.id === text.id
                          ? {
                              ...t,
                              size: Math.max(1, Math.min(30, +e.target.value)),
                            }
                          : t,
                      ),
                    }))
                  }
                />
              </label>
              <label>
                Y
                <input
                  aria-label={`Text ${i + 1} vertical position`}
                  type="number"
                  min="0"
                  max="100"
                  value={text.y}
                  onChange={(e) =>
                    change((p) => ({
                      ...p,
                      texts: p.texts.map((t) =>
                        t.id === text.id ? { ...t, y: +e.target.value } : t,
                      ),
                    }))
                  }
                />
              </label>
              <input
                aria-label={`Text ${i + 1} color`}
                type="color"
                value={text.color}
                onChange={(e) =>
                  change((p) => ({
                    ...p,
                    texts: p.texts.map((t) =>
                      t.id === text.id ? { ...t, color: e.target.value } : t,
                    ),
                  }))
                }
              />
            </div>
          </div>
        ))}
        <button
          className="subtle-button full"
          onClick={() =>
            change((p) => ({
              ...p,
              texts: [
                ...p.texts,
                {
                  id: crypto.randomUUID(),
                  content: "Your next great idea.",
                  size: 6,
                  x: 50,
                  y: 85,
                  color: "#f1f1eb",
                },
              ],
            }))
          }
        >
          + Add text
        </button>
      </Section>
      <Section title="LOGO" collapsible>
        <button className="upload-logo" onClick={onLogo}>
          <Icon name="image" />
          {project.logo ? "Replace logo" : "Upload logo"}
          <span>PNG, JPG, SVG</span>
        </button>
        {project.logo && (
          <button
            className="subtle-button full"
            onClick={() => change((p) => ({ ...p, logo: null }))}
          >
            Remove logo
          </button>
        )}
      </Section>
      <Section title={project.template.toUpperCase()}>
        <Choices
          values={["Colour", "Gradient", "Image"]}
          value={project.bgMode}
          onChange={(v) => change((p) => ({ ...p, bgMode: v }))}
        />
        {project.bgMode === "Image" ? (
          <button className="upload-logo" onClick={onBackground}>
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
