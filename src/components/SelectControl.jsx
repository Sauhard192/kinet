import React, { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Icon from "./Icon.jsx";

export default function SelectControl({ id, label, value, options, onChange }) {
  const listId = useId();
  const trigger = useRef(null), menu = useRef(null);
  const [position, setPosition] = useState(null);
  const [active, setActive] = useState(0);
  const open = () => {
    const rect = trigger.current.getBoundingClientRect();
    setActive(Math.max(0, options.indexOf(value)));
    setPosition({ left: rect.left, width: rect.width, top: rect.bottom + 4 });
  };
  useEffect(() => {
    if (!position) return;
    const node = menu.current;
    node.showPopover?.();
    const height = node.getBoundingClientRect().height;
    const rect = trigger.current.getBoundingClientRect();
    node.style.top = `${rect.bottom + height + 8 > window.innerHeight ? Math.max(8, rect.top - height - 4) : rect.bottom + 4}px`;
    const outside = (event) => {
      if (!trigger.current?.contains(event.target) && !node.contains(event.target)) setPosition(null);
    };
    const dismiss = () => setPosition(null);
    document.addEventListener("pointerdown", outside);
    window.addEventListener("resize", dismiss);
    window.addEventListener("scroll", dismiss, true);
    return () => {
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("resize", dismiss);
      window.removeEventListener("scroll", dismiss, true);
    };
  }, [position]);
  const choose = (index) => { onChange(options[index]); setPosition(null); trigger.current.focus(); };
  return <>
    <button ref={trigger} id={id} type="button" className="select-trigger"
      role="combobox" aria-label={label} aria-expanded={!!position} aria-haspopup="listbox"
      aria-controls={position ? listId : undefined}
      aria-activedescendant={position ? `${listId}-${active}` : undefined}
      onBlur={() => setPosition(null)}
      onClick={() => position ? setPosition(null) : open()}
      onKeyDown={(event) => {
        if (["ArrowDown", "ArrowUp", "Home", "End", "Enter", " ", "Escape"].includes(event.key)) {
          event.preventDefault(); event.stopPropagation();
          if (event.key === "Escape") { setPosition(null); return; }
          if (!position) { open(); return; }
          if (event.key === "Enter" || event.key === " ") choose(active);
          else if (event.key === "Home") setActive(0);
          else if (event.key === "End") setActive(options.length - 1);
          else setActive((index) => (index + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length);
        } else if (event.key.length === 1) {
          const index = options.findIndex((option) => option.toLowerCase().startsWith(event.key.toLowerCase()));
          if (index >= 0) { event.preventDefault(); if (position) setActive(index); else onChange(options[index]); }
        }
      }}>
      <span>{value}</span><Icon name="chevron" size="var(--icon-size-small)" />
    </button>
    {position && createPortal(<div ref={menu} id={listId} role="listbox" aria-label={label}
      popover="manual" className="select-menu" style={position}
      onPointerDown={(event) => event.preventDefault()}>
      {options.map((option, index) => <div key={option} id={`${listId}-${index}`} role="option"
        aria-selected={option === value} className={`select-option${index === active ? " is-active" : ""}`}
        onPointerMove={() => setActive(index)} onClick={() => choose(index)}>
        <span>{option}</span>{option === value && <Icon name="selectionCheck" size="var(--icon-size-small)" />}
      </div>)}
    </div>, document.body)}
  </>;
}
