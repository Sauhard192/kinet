import React, { useMemo, useState } from "react";
import Button from "./Button.jsx";
import Icon, { IconButton } from "./Icon.jsx";
import { EmptyIcon, FilterPills } from "./UI.jsx";
import { Thumbnail, groupLabel } from "./Gallery.jsx";
import { groups } from "../engine/model.js";
import { searchTemplates } from "../engine/templateSearch.js";
import { toggleFavorite, useFavorites } from "../engine/favorites.js";
import { useNewTemplates } from "../engine/newTemplates.js";
import TemplatePreview from "./TemplatePreview.jsx";

const allTemplates = groups.flatMap((g) => g.items.map(([name]) => ({ name, group: g.name })));
const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
// Favouriting pop (in the spirit of Shop's heart): the heart squeezes in,
// springs past full size and settles, while a soft ring spreads from the
// button. Replays on every favourite.
// ring: false skips the ring (e.g. on the sidebar item).
export function popHeart(button, { ring = true } = {}) {
  if (reducedMotion()) return;
  const icon = button.querySelector(".ui-icon") || button;
  icon.animate(
    [
      { transform: "scale(1)" },
      { transform: "scale(0.7)", offset: 0.18 },
      { transform: "scale(1.28)", offset: 0.5 },
      { transform: "scale(0.94)", offset: 0.75 },
      { transform: "scale(1)" },
    ],
    { duration: 520, easing: "cubic-bezier(0.33, 1, 0.68, 1)" },
  );
  if (ring) button.animate(
    [
      { boxShadow: "var(--shadow-control), 0 0 0 0 color-mix(in srgb, var(--favorite) 45%, transparent)" },
      { boxShadow: "var(--shadow-control), 0 0 0 10px color-mix(in srgb, var(--favorite) 0%, transparent)" },
    ],
    { duration: 520, delay: 90, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
  );
}

// Home page Templates tab: every template in a grid, filtered by group (or
// Favourites) with squircle pills, plus search. Clicking a card opens a large
// preview, where "Use this template" starts a new project; the heart saves it
// to Favourites.
// filter / onFilter: the selected filter, owned by the home page so the
// sidebar and the pills stay in step.
export default function TemplatesView({ busy, onUse, filter, onFilter: setFilter, searchRef }) {
  const favorites = useFavorites();
  const newNames = useNewTemplates();
  const [query, setQuery] = useState("");
  const [previewing, setPreviewing] = useState(null);
  const searching = query.trim() !== "";
  const matches = useMemo(
    () => (searching ? new Set(searchTemplates(query).map((t) => t.name)) : null),
    [query, searching],
  );
  const shown = allTemplates.filter(
    (t) =>
      (filter === "all" || (filter === "favorites" ? favorites.includes(t.name) : t.group === filter)) &&
      (!matches || matches.has(t.name)),
  );
  const pills = [
    { value: "all", label: "All", count: allTemplates.length },
    { value: "favorites", label: "Favourites", icon: "heartFilled", count: favorites.length },
    ...groups.map((g) => ({ value: g.name, label: groupLabel(g.name), count: g.items.length })),
  ];
  return (
    <div className="home-templates">
      <div className="projects-page-heading">
        <h1>Templates <span>{allTemplates.length}</span></h1>
        <label className="search-field home-template-search">
          <Icon name="search" size="var(--icon-size-small)" />
          <input
            type="search"
            ref={searchRef}
            aria-label="Search templates"
            aria-keyshortcuts="Meta+K Control+K /"
            placeholder="Search templates…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              // Esc clears the search, then leaves the field.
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
            <kbd className="search-shortcut-hint keyboard-only" aria-hidden="true">⌘K</kbd>
          )}
        </label>
      </div>
      {/* Stays at the top while the grid scrolls. */}
      <div className="home-template-filters">
        <FilterPills label="Template groups" items={pills} value={filter} onChange={setFilter} />
      </div>
      {shown.length === 0 ? (
        <div className="projects-empty home-templates-empty" role="status">
          {filter === "favorites" && !favorites.length ? (
            <>
              <EmptyIcon name="heart" tone="favorite" />
              <h2>No favourites yet</h2>
              <p>Tap the heart on any template to save it here.</p>
              <Button variant="secondary" size="lg" onClick={() => setFilter("all")}>Browse all templates</Button>
            </>
          ) : (
            <>
              <EmptyIcon name="search" />
              <h2>No templates match</h2>
              <p>Try another search or group.</p>
              <Button variant="secondary" size="lg" onClick={() => { setQuery(""); setFilter("all"); }}>Show all templates</Button>
            </>
          )}
        </div>
      ) : (
        <div className="home-template-grid">
          {shown.map(({ name, group }) => {
            const favorite = favorites.includes(name);
            return (
              <article className="home-template-card" key={name}>
                <button
                  className="home-template-open"
                  onClick={() => setPreviewing(name)}
                  aria-haspopup="dialog"
                  aria-label={`Preview ${name}${newNames.has(name) ? " (new)" : ""}`}
                >
                  <span className="home-template-preview">
                    <Thumbnail name={name} size={320} />
                    {newNames.has(name) && <span className="new-tag">New</span>}
                  </span>
                  <span className="home-template-name">{name}</span>
                  <span className="home-template-group">{groupLabel(group)}</span>
                </button>
                <IconButton
                  name={favorite ? "heartFilled" : "heart"}
                  label={favorite ? `Remove ${name} from favourites` : `Add ${name} to favourites`}
                  aria-pressed={favorite}
                  className={`home-template-favorite${favorite ? " is-favorite" : ""}`}
                  onClick={(e) => {
                    const button = e.currentTarget;
                    toggleFavorite(name);
                    if (favorite) return;
                    popHeart(button);
                  }}
                />
              </article>
            );
          })}
        </div>
      )}
      {previewing && (
        <TemplatePreview
          // Unfavouriting in the Favourites view can drop the template from
          // the grid; keep it steppable while its preview is open.
          templates={shown.some((t) => t.name === previewing) ? shown : [...shown, allTemplates.find((t) => t.name === previewing)]}
          name={previewing}
          onChange={setPreviewing}
          onClose={() => setPreviewing(null)}
          onUse={onUse}
          busy={busy}
        />
      )}
    </div>
  );
}
