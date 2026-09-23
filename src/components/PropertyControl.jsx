import React, { useState } from "react";

export default function PropertyControl({ control, name, value, setting }) {
  const [draft, setDraft] = useState(null),
    [error, setError] = useState("");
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
    if (draft === null) return;
    const next = Number(draft);
    if (
      draft.trim() === "" ||
      !Number.isFinite(next) ||
      next < hardMin ||
      next > hardMax
    ) {
      setError(`Enter a value from ${hardMin} to ${hardMax}${unit}.`);
      return;
    }
    setting(name, next, true);
    setDraft(null);
    setError("");
  };
  const hint = `control-hint-${name}`;
  return (
    <div className="property-control">
      <label className="control-label text-label" htmlFor={`setting-${name}`}>
        {label}
      </label>
      <div
        className="filled-control"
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
            onChange={(e) => {
              setDraft(e.target.value);
              setError("");
            }}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                commit();
              }
              if (e.key === "Escape") {
                e.preventDefault();
                setDraft(null);
                setError("");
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
    </div>
  );
}
