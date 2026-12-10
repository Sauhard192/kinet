// Favourite templates: a browser-wide preference (not part of any project),
// shared by the home page's Templates tab and the editor's template panel.
import { useEffect, useState } from "react";
import { templates } from "./model.js";

const KEY = "kinet-favorite-templates";
const EVENT = "kinet-favorites";
const known = new Set(templates.map((t) => t.name));

export function loadFavorites() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(list) ? list.filter((name) => known.has(name)) : [];
  } catch {
    return [];
  }
}
// Add or remove one template; every open view updates.
export function toggleFavorite(name) {
  const list = loadFavorites();
  const next = list.includes(name) ? list.filter((n) => n !== name) : [...list, name];
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable: the change lasts for this page only */
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: next }));
  return next;
}
// The current favourites, kept in sync across components and browser tabs.
export function useFavorites() {
  const [list, setList] = useState(loadFavorites);
  useEffect(() => {
    const local = (e) => setList(e.detail);
    const other = (e) => { if (e.key === KEY) setList(loadFavorites()); };
    window.addEventListener(EVENT, local);
    window.addEventListener("storage", other);
    return () => {
      window.removeEventListener(EVENT, local);
      window.removeEventListener("storage", other);
    };
  }, []);
  return list;
}
