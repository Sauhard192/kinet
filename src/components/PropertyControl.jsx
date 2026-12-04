import { Field } from "./UI.jsx";
import React, { useEffect, useRef, useState } from "react";

// A number with only the decimals its step needs, plus its unit ("0.1s", "10%").
export function formatValue(value, step = 1, unit = "") {
  const decimals = (String(step).split(".")[1] || "").length;
  return `${Number(Number(value).toFixed(decimals))}${unit}`;
}
export const rangeText = ([min, max], step, unit) => `${formatValue(min, step)}–${formatValue(max, step, unit)}`;
// What a typed draft means: an error to show while typing, or the value to
// apply (clamped to the limits, with a note when it had to move).
export function readTyped(draft, [min, max], step, unit) {
  const range = rangeText([min, max], step, unit);
  const next = Number(draft);
  if (draft.trim() === "" || !Number.isFinite(next)) return { error: "Enter a number", range };
  if (next < min) return { error: `Use ${range}`, range, value: min, note: `Set to ${formatValue(min, step, unit)} (min)` };
  if (next > max) return { error: `Use ${range}`, range, value: max, note: `Set to ${formatValue(max, step, unit)} (max)` };
  return { range, value: next };
}
// A short-lived neutral note ("Set to 10% (min)"): it goes on the next click
// or tap anywhere, or after a few seconds. (The click that commits a value by
// blurring the field comes before the note exists, so it doesn't clear it.)
export function useNote() {
  const [note, setNote] = useState("");
  useEffect(() => {
    if (!note) return;
    const clear = () => setNote("");
    const timer = setTimeout(clear, 4000);
    document.addEventListener("pointerdown", clear, true);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("pointerdown", clear, true);
    };
  }, [note]);
  return [note, setNote];
}

export default function PropertyControl({ control, name, value, setting, hideLabel = false }) {
  const [draft, setDraft] = useState(null),
    [note, setNote] = useNote(),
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
  // Errors show live while typing; nothing shows for a valid value.
  const typed = draft === null ? null : readTyped(draft, [hardMin, hardMax], step, unit);
  const error = typed?.error || "";
  // Enter or blur: apply, clamping out-of-range numbers to the nearest limit.
  // Without a number, blur puts back the applied value; Enter keeps the error.
  const commit = (leaving) => {
    if (draft === null) return true;
    if (typed.value === undefined) {
      if (leaving) setDraft(null);
      return leaving;
    }
    setting(name, typed.value, true);
    setDraft(null);
    setNote(typed.note || "");
    return true;
  };
  // Shown at the slider's precision (e.g. 33 rather than 33.36701296923175);
  // while typing, the draft is shown exactly as typed.
  const shown = draft ?? formatValue(value, step);
  const selectOnPointerUp = useRef(false);
  const hint = `control-hint-${name}`;
  return (
    <Field className={`property-control${hideLabel ? " property-control--unlabelled" : ""}`} hideLabel={hideLabel} label={label} controlId={`setting-${name}`}>
      <div className={`control-value${editing ? " is-editing" : ""}${error ? " is-invalid" : ""}`}>
        <span className="control-field">
        {/* An invisible copy of the text sizes the field, so the whole value always shows. */}
        <span className="control-measure" aria-hidden="true">{shown || "0"}</span>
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
          value={shown}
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
            setNote("");
          }}
          onBlur={() => {
            commit(true);
            setEditing(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (commit(false)) setEditing(false);
            }
            if (e.key === "Escape") {
              e.preventDefault();
              setDraft(null);
              setEditing(false);
            }
          }}
        />
        </span>
        {unit && <span className="control-unit" aria-hidden="true">{unit}</span>}
      </div>
      <input
        id={`setting-${name}`}
        className="control-slider"
        name={name}
        type="range"
        min={min}
        max={max}
        step={step}
        style={{ "--control-progress": progress / 100 }}
        value={Math.max(min, Math.min(max, value))}
        aria-describedby={hint}
        aria-valuetext={`${value}${unit}${outside ? `; outside recommended range ${min} to ${max}` : ""}`}
        onChange={(e) => {
          setDraft(null);
          setNote("");
          setting(name, +e.target.value, false);
        }}
        onPointerUp={() => setting(name, null, true)}
        onKeyUp={() => setting(name, null, true)}
      />
      <div
        id={hint}
        className={error ? "control-hint control-hint--error text-helper" : note ? "control-hint text-helper" : "sr-only"}
        role={error ? "alert" : undefined}
      >
        {error || note || `Type ${rangeText([hardMin, hardMax], step, unit)}`}
      </div>
    </Field>
  );
}
