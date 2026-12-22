import TransitionControls from "./TransitionControls.jsx";
import { PanelHeading, AccordionHeading, SegmentedControl } from "./UI.jsx";
import Button from "./Button.jsx";
import ColorField from "./ColorField.jsx";
import LogoControls from "./LogoControls.jsx";
import { getTemplateControls, templatePanels, panelWithoutRatio, panelWithoutZoom, cardCountTemplates } from "../engine/controls.js";
import PropertyControl from "./PropertyControl.jsx";
import { gapTemplates } from "../engine/motion/sizing.js";
const isoTemplates = new Set(["Iso Cascade", "Iso Focus", "Iso Orbit"]);
import { usesThree } from "../engine/layout3d.js";
import React, { useRef, useState } from "react";
import OverlayScrollbar from "./OverlayScrollbar.jsx";
import {
  ratios,
  groups,
  templates,
  resetTemplate,
  resetTemplateProperties,
  templatePropertiesAtDefaults,
  resetCardSettings,
  cardSettingsAtDefaults,
  cardSettingKeys,
  resetPosition,
  positionAtDefaults,
  cardsShown,
  PAPER_BACK,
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
  onBackground,
  onLogo,
  onMarginPreview,
  onClose,
  notify,
}) {
  const panelRef = useRef(null);
  const kind = templates.find((t) => t.name === project.template)?.kind;
  const ring = ["ring", "vertical"].includes(kind);
  const grid = ["wall", "grid", "flip", "pop"].includes(kind);
  const controls = getTemplateControls(project.template);
  const panel = templatePanels[project.template];
  // Panel entries that apply right now (some only show for certain choices).
  const panelEntries = (panel || []).filter((entry) => {
    const rule = entry.when || entry[2];
    return !rule || rule.values.includes(Math.round(project.settings[rule.key] ?? controls[rule.key].default));
  });
  // Card section controls: corner radius, card size, a card count where the
  // template has one, and card ratio. Everything else stays in Properties.
  const isCardEntry = (entry) => Array.isArray(entry) && cardSettingKeys.has(entry[0]);
  const cardSliders = panel
    ? [["radius"], ...panelEntries.filter(isCardEntry)]
    : [
        ["radius"],
        project.template !== "Iso Orbit" && ["cardSize"],
        project.template === "Cards Spiral" && ["spiralCardCount"],
      ].filter(Boolean);
  const showCardRatio = !(panel && panelWithoutRatio.has(project.template));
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
      className="properties panel has-overlay-scrollbar"
      aria-label="Showcase properties"
    >
      <OverlayScrollbar scrollRef={panelRef} />
      <PanelHeading title="Properties" onClose={onClose} />
      <Section title="FRAME">
        {/* Same segmented control as Background type: a grey track with a
            white highlight that slides; each option shows its frame shape. */}
        <SegmentedControl
          label="Frame ratio"
          className="choices--frame"
          items={Object.entries(ratios).map(([name, ratio]) => ({
            value: name,
            ariaLabel: `Frame ${name}`,
            label: (
              <>
                <i
                  aria-hidden="true"
                  style={{
                    width: `calc(var(--icon-size-frame) * ${Math.min(1, ratio)})`,
                    height: `calc(var(--icon-size-frame) * ${Math.min(1, 1 / ratio)})`,
                  }}
                />
                <span>{name}</span>
              </>
            ),
          }))}
          value={project.ratio}
          onChange={(name) => change((p) => ({ ...p, ratio: name }))}
        />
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
          <Button variant="tonal" className="upload-background" onClick={onBackground}>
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
        title="Logo"
        collapsible
        actions={project.logo && (
          <IconButton
            name="trash"
            size="sm"
            className="section-action"
            iconSize="var(--icon-size-default)"
            label="Remove logo"
            onClick={() => {
              change((p) => ({ ...p, logo: null }));
              notify("Logo removed");
            }}
          />
        )}
      >
        <LogoControls logo={project.logo} change={change} onLogo={onLogo} onMarginPreview={onMarginPreview} />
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
        title="Card"
        collapsible
        actions={
          <IconButton
            name="reset"
            size="sm"
            className="section-action"
            iconSize="var(--icon-size-default)"
            label="Reset to defaults"
            aria-label="Reset card settings to defaults"
            disabled={cardSettingsAtDefaults(project)}
            onClick={() => {
              change((p) => resetCardSettings(p));
              notify("Card settings reset");
            }}
          />
        }
      >
        {cardSliders.map(([key, label]) => (
          <React.Fragment key={key}>{slider(key, label || undefined)}</React.Fragment>
        ))}
        {/* Card count shows the template's default until set (stored 0). */}
        {cardCountTemplates.has(project.template) && (
          <PropertyControl
            key={`${project.template}-cardCount`}
            name="cardCount"
            control={controls.cardCount}
            value={cardsShown(project)}
            setting={setting}
          />
        )}
        {showCardRatio && <>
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
          {panelEntries.filter((entry) => !isCardEntry(entry)).map((entry) => entry.choice ? <div key={entry.choice}>
            <div className="control-label text-label">{entry.label}</div>
            <SegmentedControl scrollable label={entry.label} items={entry.options.map(([value, label]) => ({ value, label }))} value={Math.round(project.settings[entry.choice] ?? controls[entry.choice].default)} onChange={(v) => change((p) => ({...p, settings: {...p.settings, [entry.choice]: v}}))} />
          </div> : slider(entry[0], entry[1] || undefined))}
          {/^Paper Carousel/.test(project.template) && (
            <ColorField label="Back colour" value={project.paperBack || PAPER_BACK}
              onChange={(paperBack) => change((p) => ({ ...p, paperBack }))} />
          )}
        </> : <>
        {slider("zoom")}
        {!usesThree(project) && !isoTemplates.has(project.template) && slider("padding")}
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
    </aside>
  );
}
