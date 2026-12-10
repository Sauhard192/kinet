import React, { useEffect, useLayoutEffect, useRef } from "react";
import Button from "./Button.jsx";
import Icon from "./Icon.jsx";

/* Empty-state art: three template cards that fan out, with the state's
   icon in a round badge in front. Compact for narrow panels; tone
   "favorite" tints the badge like the hearts. */
export function EmptyIcon({ name, compact = false, tone = "brand" }) {
  return (
    <span className={`empty-art empty-art--${tone}${compact ? " empty-art--compact" : ""}`} aria-hidden="true">
      <i className="empty-card" />
      <i className="empty-card" />
      <i className="empty-card" />
      <span className="empty-badge"><Icon name={name} size="var(--icon-size-empty)" /></span>
    </span>
  );
}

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

// A highlight that slides onto the pressed option ([aria-pressed="true"]) of
// a group: returns refs for the group and the highlight element. `key`
// changes (the selected value, the option count) trigger the slide.
export function useSlidingHighlight(key, count) {
  const group = useRef(null),
    pill = useRef(null),
    // Whether the highlight already sits on an option (else it appears in place).
    placed = useRef(false);
  // Move the highlight onto the pressed option. `animate`: slide there;
  // otherwise jump (first show, or the group itself resized).
  const place = (animate) => {
    const box = group.current,
      mark = pill.current;
    if (!box || !mark) return;
    const on = box.querySelector('[aria-pressed="true"]');
    if (!on || !on.offsetWidth) {
      mark.style.opacity = "0";
      placed.current = false;
      return;
    }
    const jump = !animate || !placed.current;
    if (jump) mark.style.transition = "none";
    mark.style.opacity = "1";
    mark.style.width = `${on.offsetWidth}px`;
    mark.style.height = `${on.offsetHeight}px`;
    mark.style.transform = `translate(${on.offsetLeft}px, ${on.offsetTop}px)`;
    if (jump) {
      mark.getBoundingClientRect(); // apply the jump before re-enabling motion
      mark.style.transition = "";
    }
    placed.current = true;
  };
  useLayoutEffect(() => place(true), [key, count]);
  // Labels or the panel can change size (fonts load, panel opens, wrapping).
  useEffect(() => {
    const observer = new ResizeObserver(() => place(false));
    observer.observe(group.current);
    for (const option of group.current.children) observer.observe(option);
    return () => observer.disconnect();
  }, [count]);
  return { group, pill };
}

export function SegmentedControl({ values, items, value, onChange, label, scrollable = false, compact = false, className = "" }) {
  const options = items || values.map((entry) => ({ value: entry, label: entry }));
  const { group, pill } = useSlidingHighlight(value, options.length);
  return (
    <div ref={group} className={`choices choices--slider${scrollable ? " choices--scrollable" : ""}${compact ? " choices--compact" : ""}${className ? ` ${className}` : ""}`} role="group" aria-label={label}>
      {/* The selection highlight: one pill that slides between options. */}
      <span ref={pill} className="choice-highlight" aria-hidden="true" />
      {options.map((item) => (
        <button type="button"
          key={item.value}
          aria-label={item.ariaLabel}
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

// Filter pills: a wrapping (or, on phones, scrolling) row of squircle
// pills; the selected one is filled dark by a highlight that slides between
// them. items: [{ value, label, count?, icon? }].
export function FilterPills({ items, value, onChange, label }) {
  const { group, pill } = useSlidingHighlight(value, items.length);
  // Counts seen on the previous render: a changed count ticks (pops) in.
  const counts = useRef({});
  const previous = counts.current;
  counts.current = Object.fromEntries(items.map((item) => [item.value, item.count]));
  return (
    <div ref={group} className="filter-pills" role="group" aria-label={label}>
      <span ref={pill} className="filter-pill-highlight" aria-hidden="true" />
      {items.map((item) => (
        <button
          type="button"
          key={item.value}
          // Lets other parts of the page find a pill (e.g. a heart flying to
          // Favourites).
          data-value={item.value}
          className="filter-pill"
          aria-pressed={item.value === value}
          onClick={() => onChange(item.value)}
        >
          {item.icon && <Icon name={item.icon} size="var(--icon-size-tab)" />}
          {item.label}
          {item.count !== undefined && (
            <span
              key={item.count}
              className={`filter-pill-count${item.value in previous && previous[item.value] !== item.count ? " is-ticked" : ""}`}
            >
              {item.count}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
