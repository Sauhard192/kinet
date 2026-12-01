import React, { useRef, useState } from "react";
import Button from "./Button.jsx";
import { readTyped } from "./PropertyControl.jsx";

const limits = [1, 24];

// onStatus({ error }) while typing something unusable, onStatus({ note })
// after a number was moved to a limit, onStatus(null) otherwise. The parent
// shows it, since this field is remounted whenever the count changes.
export default function MediaCount({ value, onCommit, onStatus = () => {}, describedBy }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(value));
  const finished = useRef(false);
  const typed = readTyped(draft, limits, 1, "");

  // Enter or blur: apply, clamped to 1–24. Without a number, the field goes
  // back to the current count.
  const finish = (cancel = false) => {
    if (finished.current) return;
    finished.current = true;
    setEditing(false);
    if (cancel || typed.value === undefined) return onStatus(null);
    const count = Math.round(typed.value);
    onStatus(typed.note ? { note: typed.note } : null);
    if (count !== value) onCommit(count);
  };

  return editing ? (
    <input
      className="media-count-value media-count-input"
      type="text"
      inputMode="numeric"
      aria-label="Number of images (1–24)"
      aria-invalid={!!typed.error}
      aria-describedby={describedBy}
      value={draft}
      ref={(input) => { if (input) input.focus(); }}
      onFocus={(event) => event.target.select()}
      onChange={(event) => {
        setDraft(event.target.value);
        const next = readTyped(event.target.value, limits, 1, "");
        onStatus(next.error ? { error: next.error } : null);
      }}
      onBlur={() => finish()}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Enter" || event.key === "Escape") {
          event.preventDefault();
          finish(event.key === "Escape");
        }
      }}
    />
  ) : (
    <Button
      size="sm"
      className="media-count-value"
      aria-label={`Number of images: ${value}. Click to edit`}
      onClick={() => {
        finished.current = false;
        setDraft(String(value));
        onStatus(null);
        setEditing(true);
      }}
    >{value}</Button>
  );
}
