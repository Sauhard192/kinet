import SelectControl from "./SelectControl.jsx";
import React, { useId, useState } from "react";
import { AccordionHeading, Field } from "./UI.jsx";
import PropertyControl from "./PropertyControl.jsx";
import { normalizeTransitions } from "../engine/transitions.js";

export default function TransitionControls({ project, change }) {
  const [expanded, setExpanded] = useState({ intro: true, outro: true });
  const sectionId = useId();
  const config = normalizeTransitions(project.transitions, project.duration);
  const update = (kind, patch, commit = true) => change((p) => {
    const current = normalizeTransitions(p.transitions, p.duration);
    const next = kind ? { ...current, [kind]: { ...current[kind], ...patch } } : { ...current, ...patch };
    if (kind && patch.duration !== undefined) {
      const other = kind === "intro" ? "outro" : "intro";
      next[kind].duration = Math.min(next[kind].duration, p.duration - 0.1);
      next[other].duration = Math.min(next[other].duration, p.duration - next[kind].duration);
    }
    return { ...p, transitions: next };
  }, commit);
  return <>
    <label className="switch-label">Intro / outro<input type="checkbox" checked={config.enabled}
      onChange={(e) => update(null, { enabled: e.target.checked })} /></label>
    {config.enabled && <div className="transition-controls">
      {["intro", "outro"].map((kind) => {
        const effect = config[kind];
        const slider = (name, label, value, range, unit, step) => <PropertyControl
          name={`${kind}-${name}`} value={value}
          control={{ label, unit, step, sliderRange: range, hardRange: range }}
          setting={(_, next, commit) => update(kind, next === null ? {} : { [name]: next }, commit)} />;
        return <div className="transition-effect" key={kind}>
          <AccordionHeading className="text-section-title" expanded={expanded[kind]}
            aria-controls={`${sectionId}-${kind}`}
            onClick={() => setExpanded((current) => ({ ...current, [kind]: !current[kind] }))}>
            {kind === "intro" ? "Intro" : "Outro"}
          </AccordionHeading>
          <div id={`${sectionId}-${kind}`} className="transition-effect-content" hidden={!expanded[kind]}>
          <Field className="transition-select" label="Animation style" controlId={`${sectionId}-${kind}-style`}>
            <SelectControl id={`${sectionId}-${kind}-style`} label={`${kind} animation style`}
              value={effect.style} options={["Fade", "Scale + fade", "Slide + fade"]}
              onChange={(style) => update(kind, { style })} />
          </Field>
          {effect.style === "Slide + fade" && <Field className="transition-select" label="Direction" controlId={`${sectionId}-${kind}-direction`}>
            <SelectControl id={`${sectionId}-${kind}-direction`} label={`${kind} direction`}
              value={effect.direction} options={["Up", "Down", "Left", "Right"]}
              onChange={(direction) => update(kind, { direction })} />
          </Field>}
          {slider("duration", "Duration", effect.duration, [0.1, project.duration - 0.1], "s", 0.1)}
          <Field className="transition-select" label="Stagger" controlId={`${sectionId}-${kind}-stagger`}>
            <SelectControl id={`${sectionId}-${kind}-stagger`} label={`${kind} stagger`}
              value={effect.stagger ? "Staggered" : "Together"} options={["Together", "Staggered"]}
              onChange={(value) => update(kind, { stagger: value === "Staggered" })} />
          </Field>
          {effect.stagger && slider("amount", "Stagger amount", effect.amount, [0, 90], "%", 1)}
          </div>
        </div>;
      })}
    </div>}
  </>;
}
