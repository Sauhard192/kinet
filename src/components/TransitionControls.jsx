import SelectControl from "./SelectControl.jsx";
import React, { useId } from "react";
import { Field } from "./UI.jsx";
import PropertyControl from "./PropertyControl.jsx";
import { normalizeTransitions } from "../engine/transitions.js";

export default function TransitionControls({ project, change }) {
  const sectionId = useId();
  const config = normalizeTransitions(project.transitions, project.duration);
  const update = (kind, patch, commit = true) => change((p) => {
    const current = normalizeTransitions(p.transitions, p.duration);
    const next = kind ? { ...current, [kind]: { ...current[kind], ...patch } } : { ...current, ...patch };
    if (kind && patch.duration !== undefined) {
      const other = kind === "intro" ? "outro" : "intro";
      next[kind].duration = Math.min(next[kind].duration, p.duration - 0.1);
      // Only a side that plays needs to make room.
      if (next[other].enabled) next[other].duration = Math.min(next[other].duration, p.duration - next[kind].duration);
    }
    return { ...p, transitions: next };
  }, commit);
  // Header switch: the whole feature on or off. Turning it on with both
  // sides off brings both back, so the switch always does something.
  const toggleAll = (enabled) => change((p) => {
    const current = normalizeTransitions(p.transitions, p.duration);
    const revive = enabled && !current.intro.enabled && !current.outro.enabled;
    return { ...p, transitions: {
      ...current,
      enabled,
      ...(revive ? { intro: { ...current.intro, enabled: true }, outro: { ...current.outro, enabled: true } } : {}),
    } };
  });
  return <>
    <label className="switch-label section-switch text-section-title">
      Card intro/outro
      <input type="checkbox" role="switch" checked={config.enabled}
        onChange={(e) => toggleAll(e.target.checked)} />
    </label>
    {config.enabled && <div className="transition-controls">
      {["intro", "outro"].map((kind) => {
        const effect = config[kind];
        const slider = (name, label, value, range, unit, step) => <PropertyControl
          name={`${kind}-${name}`} value={value}
          control={{ label, unit, step, sliderRange: range, hardRange: range }}
          setting={(_, next, commit) => update(kind, next === null ? {} : { [name]: next }, commit)} />;
        return <div className="transition-effect" key={kind}>
          <label className="switch-label transition-switch text-section-title">
            {kind === "intro" ? "Intro" : "Outro"}
            <input type="checkbox" role="switch" checked={effect.enabled}
              aria-controls={`${sectionId}-${kind}`}
              onChange={(e) => update(kind, { enabled: e.target.checked })} />
          </label>
          <div id={`${sectionId}-${kind}`} className="transition-effect-content" hidden={!effect.enabled}>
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
