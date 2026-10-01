import React from "react";
import Button from "./Button.jsx";
import Icon from "./Icon.jsx";

export function PanelHeading({ title, onClose }) {
  return (
    <div className="panel-heading text-panel-title">
      <span>{title}</span>
      <Button className="panel-close" aria-label={`Close ${title.toLowerCase()}`} onClick={onClose}>
        <Icon name="close" />
      </Button>
    </div>
  );
}

export function AccordionHeading({ expanded, children, className = "", ...props }) {
  return (
    <Button className={`accordion-heading ${className}`} aria-expanded={expanded} {...props}>
      <span>{children}</span>
      <Icon name={expanded ? "chevronUp" : "chevron"} size="var(--icon-size-small)" />
    </Button>
  );
}

export function Field({ label, controlId, children, className = "", hideLabel = false }) {
  return (
    <div className={`field ${className}`}>
      <label className="control-label text-label" htmlFor={controlId}>
        {hideLabel ? <span className="sr-only">{label}</span> : label}
      </label>
      {children}
    </div>
  );
}

export function SelectableCard({ as: Element = "div", selected, className = "", ...props }) {
  return (
    <Element
      className={`selectable-card ${className}${selected ? " selected" : ""}`}
      {...props}
    />
  );
}

export function SegmentedControl({ values, items, value, onChange, label, scrollable = false, compact = false }) {
  const options = items || values.map((entry) => ({ value: entry, label: entry }));
  return (
    <div className={`choices${scrollable ? " choices--scrollable" : ""}${compact ? " choices--compact" : ""}`} role="group" aria-label={label}>
      {options.map((item) => (
        <button type="button"
          key={item.value}
          aria-pressed={item.value === value}
          className="choice-option"
          onClick={() => onChange(item.value)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
