import { Field } from "./UI.jsx";
import React, { useRef, useState } from "react";

export default function PropertyControl({ control, name, value, setting, hideLabel = false }) {
  const [draft, setDraft] = useState(null),
    [error, setError] = useState(""),
    [editing, setEditing] = useState(false);
  const {
    label,
    unit,
    step,
    sliderRange: [min, max],
    hardRange: [hardMin, hardMax],
  } = control;
  const outside = value < min || value > max;
  const progress = Math.max(
    0,
    Math.min(100, ((value - min) / (max - min)) * 100),
  );
  const commit = () => {
    if (draft === null) return true;
    const next = Number(draft);
    if (
      draft.trim() === "" ||
      !Number.isFinite(next) ||
      next < hardMin ||
      next > hardMax
    ) {
      setError(`Enter a value from ${hardMin} to ${hardMax}${unit}.`);
      return false;
    }
    setting(name, next, true);
    setDraft(null);
    setError("");
    return true;
  };
  const selectOnPointerUp = useRef(false);
  const hint = `control-hint-${name}`;
  return (
    <Field className={`property-control${hideLabel ? " property-control--unlabelled" : ""}`} hideLabel={hideLabel} label={label} controlId={`setting-${name}`}>
      <div
        className={`filled-control${editing ? " is-editing" : ""}`}
        style={{ "--control-fill": `${progress}%` }}
      >
        <input
          id={`setting-${name}`}
          name={name}
          type="range"
          min={min}
          max={max}
          step={step}
          value={Math.max(min, Math.min(max, value))}
          aria-describedby={hint}
          aria-valuetext={`${value}${unit}${outside ? `; outside recommended range ${min} to ${max}` : ""}`}
          onChange={(e) => {
            setDraft(null);
            setError("");
            setting(name, +e.target.value, false);
          }}
          onPointerUp={() => setting(name, null, true)}
          onKeyUp={() => setting(name, null, true)}
        />
        <div className="filled-value">
          <input
            className="control-number"
            name={`${name}-value`}
            type="number"
            aria-label={`${label} value`}
            aria-describedby={hint}
            aria-invalid={!!error}
            min={hardMin}
            max={hardMax}
            step={step}
            value={draft ?? value}
            onFocus={(e) => {
              setEditing(true);
              e.currentTarget.select();
            }}
            onPointerDown={(e) => {
              setEditing(true);
              selectOnPointerUp.current = document.activeElement !== e.currentTarget;
            }}
            onPointerUp={(e) => {
              if (selectOnPointerUp.current) e.currentTarget.select();
              selectOnPointerUp.current = false;
            }}
            onPointerCancel={() => { selectOnPointerUp.current = false; }}
            onChange={(e) => {
              setEditing(true);
              setDraft(e.target.value);
              setError("");
            }}
            onBlur={() => {
              commit();
              setEditing(false);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (commit()) setEditing(false);
              }
              if (e.key === "Escape") {
                e.preventDefault();
                setDraft(null);
                setError("");
                setEditing(false);
              }
            }}
          />
          <span>{unit}</span>
        </div>
      </div>
      <div
        id={hint}
        className={error || outside ? "control-hint text-helper" : "sr-only"}
        role={error ? "alert" : undefined}
      >
        {error ||
          `${outside ? "Custom value · " : ""}Drag the bar or type a value. Slider range ${min}–${max}${unit}. Type ${hardMin}–${hardMax}${unit}.`}
      </div>
    </Field>
  );
}
