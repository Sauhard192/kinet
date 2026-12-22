import Button from "./Button.jsx";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { groups, initialProject, templateDefaults } from "../engine/model.js";
import { searchTemplates } from "../engine/templateSearch.js";
import { registerThumbnail } from "../engine/thumbnailScheduler.js";
import { useFavorites } from "../engine/favorites.js";
import { useNewTemplates } from "../engine/newTemplates.js";
import Icon, { IconButton } from "./Icon.jsx";
import { AccordionHeading, EmptyIcon, SelectableCard } from "./UI.jsx";
export function Thumbnail({ name, size = 240 }) {
  const ref = useRef(null);
  useEffect(() => {
    const p = initialProject();
    Object.assign(p, templateDefaults(name), { template: name, media: [] });
    return registerThumbnail(ref.current, p);
  }, [name]);
  return <canvas ref={ref} width={size} height={size} aria-hidden="true" />;
}
export function groupLabel(name) {
  return name.charAt(0) + name.slice(1).toLowerCase().replace(/^d /, "D ");
}
// The Templates tab of the left panel: search filter and grouped template
// cards. Rendered straight into the panel (see LeftPanel).
export default function TemplateBrowser({ current, onSelect, onOpenSearch }) {
  const [closed, setClosed] = useState({});
  const [query, setQuery] = useState("");
  const favorites = useFavorites();
  const newNames = useNewTemplates();
  // Favourites (hearted on the home page) come first as their own group.
  const shownGroups = favorites.length
    ? [{ name: "FAVOURITES", items: favorites.map((name) => [name]) }, ...groups]
    : groups;
  const searching = query.trim() !== "";
  const matches = useMemo(
    () => searching ? new Set(searchTemplates(query).map((t) => t.name)) : null,
    [query, searching],
  );
  return (
    <>
      <div className="template-filter">
        <label className="search-field">
          <Icon name="search" size="var(--icon-size-small)" />
          <input
            type="search"
            aria-label="Filter templates"
            placeholder="Search templates…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Escape") return;
              e.preventDefault();
              if (query) setQuery("");
              else e.currentTarget.blur();
            }}
          />
          {query ? (
            <IconButton name="close" label="Clear search" className="search-clear"
              iconSize="var(--icon-size-small)" onClick={() => setQuery("")} />
          ) : (
            <Button className="search-shortcut keyboard-only" aria-label="Open template search (⌘K)"
              title="Open template search" onClick={onOpenSearch}><kbd>⌘K</kbd></Button>
          )}
        </label>
      </div>
      {searching && !matches.size && (
        <div className="search-empty" role="status">
          <EmptyIcon name="search" compact />
          <p>No templates match “{query.trim()}”</p>
          <Button variant="secondary" onClick={() => setQuery("")}>Clear search</Button>
        </div>
      )}
      {shownGroups.map((g) => {
        const shown = searching ? g.items.filter(([name]) => matches.has(name)).length : g.items.length;
        const expanded = searching || !closed[g.name];
        return (
          <section key={g.name} hidden={searching && !shown}>
            <AccordionHeading
              className="group-heading"
              expanded={expanded}
              onClick={() => {
                if (searching) return;
                setClosed({ ...closed, [g.name]: !closed[g.name] });
              }}
            >
              <span>
                {groupLabel(g.name)}{" "}
                <span className="count">· {shown}</span>
              </span>
            </AccordionHeading>
            {expanded && (
              <div className="template-grid">
                {g.items.map(([name]) => (
                  <SelectableCard
                    as={Button}
                    selected={current === name}
                    key={name}
                    className="template"
                    hidden={searching && !matches.has(name)}
                    aria-pressed={current === name}
                    onClick={() => onSelect(name)}
                  >
                    <Thumbnail name={name} />
                    <span>{name}</span>
                    {newNames.has(name) && <span className="new-tag">New</span>}
                  </SelectableCard>
                ))}
              </div>
            )}
          </section>
        );
      })}
    </>
  );
}
