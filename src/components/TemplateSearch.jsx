import React, { useEffect, useMemo, useRef, useState } from "react";
import { templates } from "../engine/model.js";
import { completeTemplate, highlightRuns, searchTemplates } from "../engine/templateSearch.js";
import Icon from "./Icon.jsx";
import Modal from "./Modal.jsx";
import { groupLabel, Thumbnail } from "./Gallery.jsx";

function Row({ template, index, active, current, onPick, onHover }) {
  const ref = useRef(null);
  useEffect(() => {
    if (active) ref.current.scrollIntoView({ block: "nearest" });
  }, [active]);
  return (
    <li
      ref={ref}
      id={`template-search-option-${index}`}
      role="option"
      aria-selected={active}
      className={`template-search-row${active ? " active" : ""}`}
      onPointerMove={() => onHover(index)}
      onPointerDown={(e) => e.preventDefault()}
      onClick={() => onPick(template.name)}
    >
      <Thumbnail name={template.name} size={96} />
      <span className="template-search-name">
        {highlightRuns(template.name, template.indices).map((run, i) =>
          run.hit ? <mark key={i}>{run.text}</mark> : <React.Fragment key={i}>{run.text}</React.Fragment>,
        )}
      </span>
      {current === template.name && <Icon name="selectionCheck" size="var(--icon-size-default)" />}
      <span className="template-search-group">{groupLabel(template.group)}</span>
    </li>
  );
}

export default function TemplateSearch({ current, recent, onSelect, onClose }) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const results = useMemo(() => searchTemplates(query), [query]);
  const searching = query.trim() !== "";
  // An empty query lists recent templates first, then everything else.
  const sections = useMemo(() => {
    if (searching) return [{ label: null, items: results }];
    const recentItems = recent
      .map((name) => templates.find((t) => t.name === name))
      .filter(Boolean)
      .map((t) => ({ ...t, indices: [] }));
    const rest = results.filter((t) => !recent.includes(t.name));
    return recentItems.length
      ? [{ label: "Recent", items: recentItems }, { label: "All templates", items: rest }]
      : [{ label: null, items: rest }];
  }, [searching, results, recent]);
  const flat = sections.flatMap((s) => s.items);
  const completion = completeTemplate(query, results);
  useEffect(() => setActive(0), [query]);
  const pick = (name) => {
    onSelect(name);
    onClose();
  };
  const onKeyDown = (e) => {
    if (e.nativeEvent.isComposing) return;
    // Keys that close the dialog stop here so the editor's own shortcuts
    // (which see the dialog as already closed) don't act on them too.
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      e.stopPropagation();
      onClose();
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!flat.length) return;
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((i) => (i + step + flat.length) % flat.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      if (flat[active]) pick(flat[active].name);
    } else if (completion && (e.key === "Tab" ||
      (e.key === "ArrowRight" && e.currentTarget.selectionStart === query.length))) {
      e.preventDefault();
      // Take the template's own capitalization, not what was typed.
      setQuery(results.find((t) => t.name.toLowerCase().startsWith(query.toLowerCase())).name);
    } else if (e.key === "Tab") {
      e.preventDefault();
    } else if (e.key === "Escape") {
      // Clear first; a second Escape closes the dialog.
      e.preventDefault();
      e.stopPropagation();
      if (query) setQuery("");
      else onClose();
    }
  };
  let index = -1;
  return (
    <Modal className="template-search-dialog" title="Search templates" hideHeader hideClose onClose={onClose}>
      <div className="template-search-input">
        <Icon name="search" />
        <div className="template-search-field">
          <span className="template-search-ghost" aria-hidden="true">
            <span>{query}</span>{completion}
          </span>
          <input
            autoFocus
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls="template-search-results"
            aria-autocomplete="both"
            aria-activedescendant={flat[active] ? `template-search-option-${active}` : undefined}
            aria-label="Search templates"
            placeholder="Search for a template…"
            spellCheck="false"
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
          />
        </div>
        <kbd className="keyboard-only">esc</kbd>
      </div>
      <ul id="template-search-results" role="listbox" aria-label="Templates" className="template-search-results">
        {sections.map((section) => (
          <React.Fragment key={section.label || "results"}>
            {section.label && <li role="presentation" className="template-search-label">{section.label}</li>}
            {section.items.map((t) => {
              index++;
              return (
                <Row key={`${section.label}-${t.name}`} template={t} index={index} active={index === active}
                  current={current} onPick={pick} onHover={setActive} />
              );
            })}
          </React.Fragment>
        ))}
        {!flat.length && (
          <li role="presentation" className="template-search-empty">No templates match “{query.trim()}”</li>
        )}
      </ul>
      <div className="template-search-footer keyboard-only" aria-hidden="true">
        <span><kbd>↑</kbd><kbd>↓</kbd> Move</span>
        <span><kbd>↵</kbd> Apply</span>
        <span><kbd>tab</kbd> Complete</span>
      </div>
    </Modal>
  );
}
