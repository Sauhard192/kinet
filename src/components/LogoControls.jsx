import React from "react";
import Button from "./Button.jsx";
import Icon from "./Icon.jsx";
import PropertyControl from "./PropertyControl.jsx";
import { ANCHORS, LOGO_LIMITS } from "../engine/logo.js";

const anchorLabel = (anchor) =>
  anchor === "center" ? "Centre" : anchor.split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");

// Logo section body: add / replace the image, then size, opacity and a 3×3
// grid that pins it to a corner, edge or the centre. Dragging the logo on the
// stage places it freely.
// onMarginPreview(live): true while the Margin slider moves, false once it
// settles, so the stage can show the margin's edge.
export default function LogoControls({ logo, change, onLogo, onMarginPreview = () => {} }) {
  const acceptDrop = {
    onDragOver: (e) => {
      if (!e.dataTransfer.types.includes("Files")) return;
      e.preventDefault();
      e.stopPropagation();
      e.dataTransfer.dropEffect = "copy";
    },
    onDrop: (e) => {
      if (!e.dataTransfer.files.length) return;
      e.preventDefault();
      e.stopPropagation();
      onLogo(e.dataTransfer.files);
    },
  };
  if (!logo)
    return (
      <>
        <Button variant="tonal" className="upload-background" onClick={() => onLogo()} {...acceptDrop}>
          <Icon name="image" />
          Add logo
        </Button>
        <p className="control-hint text-helper logo-hint">PNG, SVG or WebP with a transparent background works best.</p>
      </>
    );
  const update = (patch, commit = true) =>
    change((p) => (p.logo ? { ...p, logo: { ...p.logo, ...patch } } : p), commit);
  const slider = (key, label, unit) => (
    <PropertyControl
      name={`logo-${key}`}
      control={{ label, unit, step: 1, sliderRange: LOGO_LIMITS[key], hardRange: LOGO_LIMITS[key] }}
      value={logo[key]}
      setting={(_, value, commit) => {
        if (key === "margin") onMarginPreview(!commit);
        if (value === null) update({}, commit);
        else update({ [key]: value }, commit);
      }}
    />
  );
  return (
    <>
      <div className="logo-file" {...acceptDrop}>
        <img className="logo-file-thumb" src={logo.src} alt="" />
        <span className="logo-file-name" title={logo.name}>{logo.name}</span>
        <Button variant="secondary" size="sm" onClick={() => onLogo()}>Replace</Button>
      </div>
      {slider("size", "Size", "%")}
      {slider("opacity", "Opacity", "%")}
      <div className="logo-anchor-row">
        <span className="logo-anchor-label">Pin to</span>
        <div className="logo-anchor-grid" role="group" aria-label="Pin logo to">
          {ANCHORS.map((anchor) => (
            <button
              key={anchor}
              type="button"
              className="logo-anchor"
              aria-pressed={logo.anchor === anchor}
              aria-label={anchorLabel(anchor)}
              data-tooltip={anchorLabel(anchor)}
              onClick={() => update({ anchor })}
            />
          ))}
        </div>
      </div>
      {slider("margin", "Margin", "%")}
      <p className="control-hint text-helper logo-hint">
        {logo.anchor ? "Margin is the gap to the frame edge." : "Placed freely. Pick a grid position to pin it to an edge."} Drag the logo on the stage to move it.
      </p>
    </>
  );
}
