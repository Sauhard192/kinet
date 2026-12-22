// The blue "New" tag on recently added templates. A tag goes away for good
// once its template is used, or 30 days after release, and first-time
// visitors see none: everything is new to them. Remembered per browser.
import { useEffect, useState } from "react";

// Release dates. To tag a new template, add it here; entries older than
// NEW_DAYS do nothing and can be deleted.
const NEW_DAYS = 30;
const released = Object.fromEntries(
  [
    ["2026-12-22", [
      "Ribbon Zoom 2", "Paper Carousel 1", "Paper Carousel 2", "Accordion Fold", "Rolodex",
      "Page Turn", "Slot Reels", "Lens Sweep", "Split Flap",
      "Blinds Turn", "Pinboard", "Domino Wave",
    ]],
  ].flatMap(([date, names]) => names.map((name) => [name, Date.parse(date)])),
);

const USED = "kinet-used-new-templates";
const FIRST_VISIT = "kinet-first-visit";
const EVENT = "kinet-new-templates";
// What browsers that used Kinet before first visits were recorded have saved.
const EARLIER_KEYS = ["kinet-active-project", "kinet-local-project-v1", "kinet-recent-templates", "kinet-favorite-templates", "kinet-left-tab"];

// Read once, as the app loads and before it saves anything itself.
const firstVisit = (() => {
  try {
    const saved = localStorage.getItem(FIRST_VISIT);
    if (saved !== null) return Number(saved) || 0;
    const visit = EARLIER_KEYS.some((key) => localStorage.getItem(key) !== null) ? 0 : Date.now();
    localStorage.setItem(FIRST_VISIT, String(visit));
    return visit;
  } catch {
    // Without storage a used tag would come back on every visit: show none.
    return Infinity;
  }
})();

function loadUsed() {
  try {
    const list = JSON.parse(localStorage.getItem(USED));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}
function newTemplates() {
  const used = loadUsed(),
    now = Date.now();
  return new Set(Object.keys(released).filter((name) =>
    released[name] > firstVisit && now < released[name] + NEW_DAYS * 86400000 && !used.includes(name)));
}
// Call when a template is used in the editor; its tag goes everywhere.
export function markTemplateUsed(name) {
  if (!(name in released)) return;
  const used = loadUsed();
  if (used.includes(name)) return;
  try {
    // Only templates still listed above are worth remembering.
    localStorage.setItem(USED, JSON.stringify([...used.filter((n) => n in released), name]));
  } catch {
    /* storage unavailable: no tags are shown then */
  }
  window.dispatchEvent(new Event(EVENT));
}
// The names to tag, kept in sync across components and browser tabs.
export function useNewTemplates() {
  const [names, setNames] = useState(newTemplates);
  useEffect(() => {
    const refresh = () => setNames(newTemplates());
    const other = (e) => { if (e.key === USED) refresh(); };
    // Catches a template used before this effect ran.
    refresh();
    window.addEventListener(EVENT, refresh);
    window.addEventListener("storage", other);
    return () => {
      window.removeEventListener(EVENT, refresh);
      window.removeEventListener("storage", other);
    };
  }, []);
  return names;
}
