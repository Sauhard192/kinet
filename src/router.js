// Page addresses, so the browser's Back / Forward and refresh work:
//   /                      home, Projects
//   /templates             home, all templates
//   /templates/<group>     home, one template group (e.g. /templates/orbit)
//   /favorites             home, favourite templates
//   /editor/<project-id>   the editor, on that project
// Paths sit under the site's base (/kinet/ on GitHub Pages). Moving between
// pages adds a history entry; edits inside the editor never do.
import { useEffect, useState } from "react";
import { groups } from "./engine/model.js";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const EVENT = "kinet-route";

const slug = (name) => name.toLowerCase().replace(/&/g, " ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const groupBySlug = new Map(groups.map((g) => [slug(g.name), g.name]));

// { page: "projects" | "templates" | "editor", filter?, projectId? }
export function parseRoute(pathname = location.pathname) {
  let path = pathname.startsWith(BASE) ? pathname.slice(BASE.length) : pathname;
  const parts = path.split("/").filter(Boolean).map((part) => {
    try { return decodeURIComponent(part); } catch { return part; }
  });
  if (parts[0] === "editor" && parts[1]) return { page: "editor", projectId: parts[1] };
  if (parts[0] === "favorites") return { page: "templates", filter: "favorites" };
  if (parts[0] === "templates")
    return { page: "templates", filter: (parts[1] && groupBySlug.get(parts[1])) || "all" };
  return { page: "projects" };
}

export function routePath(route) {
  if (route.page === "editor") return `/editor/${encodeURIComponent(route.projectId)}`;
  if (route.page === "templates") {
    if (route.filter === "favorites") return "/favorites";
    if (route.filter && route.filter !== "all") return `/templates/${slug(route.filter)}`;
    return "/templates";
  }
  return "/";
}

// Go to a page: a new history entry, or `replace` the current one.
export function navigate(route, { replace = false } = {}) {
  const url = BASE + routePath(route);
  if (url !== location.pathname) history[replace ? "replaceState" : "pushState"](null, "", url);
  window.dispatchEvent(new Event(EVENT));
}

// The current page; updates on navigate() and on Back / Forward.
export function useRoute() {
  const [route, setRoute] = useState(() => parseRoute());
  useEffect(() => {
    const update = () =>
      setRoute((old) => {
        const next = parseRoute();
        return JSON.stringify(old) === JSON.stringify(next) ? old : next;
      });
    window.addEventListener("popstate", update);
    window.addEventListener(EVENT, update);
    // Tidy an unknown address (e.g. /templates/nope) to the page it shows.
    const canonical = BASE + routePath(parseRoute());
    if (canonical !== location.pathname && location.pathname !== BASE + "/" && location.pathname !== BASE)
      history.replaceState(null, "", canonical);
    return () => {
      window.removeEventListener("popstate", update);
      window.removeEventListener(EVENT, update);
    };
  }, []);
  return route;
}
