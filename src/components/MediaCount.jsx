import React, { useRef, useState } from "react";
import Button from "./Button.jsx";

export default function MediaCount({ value, onCommit }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(value));
  const finished = useRef(false);

  const finish = (cancel = false) => {
    if (finished.current) return;
    finished.current = true;
    setEditing(false);
    const parsed = Number(draft);
    if (cancel || !draft.trim() || !Number.isFinite(parsed)) return;
    const count = Math.max(1, Math.min(24, Math.round(parsed)));
    if (count !== value) onCommit(count);
  };

  return editing ? (
    <input
      className="media-count-value media-count-input"
      type="text"
      inputMode="numeric"
      aria-label="Number of images (1–24)"
      value={draft}
      ref={(input) => { if (input) input.focus(); }}
      onFocus={(event) => event.target.select()}
      onChange={(event) => setDraft(event.target.value)}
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
        setEditing(true);
      }}
    >{value}</Button>
  );
}
