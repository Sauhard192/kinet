import { templates } from "./model.js";

// Shared template matching for the Templates panel filter and the ⌘K search.
// Every query word must match the name, group or motion kind; name matches
// rank above group/kind matches, and loose letter matches rank last.
const words = (text) => text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

function nameMatch(name, token) {
  const lower = name.toLowerCase();
  if (lower.startsWith(token)) return { score: 100, indices: range(0, token.length) };
  const wordStart = new RegExp(`(^|[^a-z0-9])${escape(token)}`).exec(lower);
  if (wordStart) {
    const at = wordStart.index + wordStart[1].length;
    return { score: 80, indices: range(at, at + token.length) };
  }
  const at = lower.indexOf(token);
  if (at >= 0) return { score: 60, indices: range(at, at + token.length) };
  return null;
}

// Letters in order, starting at a word start: "cvfl" → Cover Flow.
function looseMatch(name, token) {
  if (token.length < 2) return null;
  const lower = name.toLowerCase();
  const indices = [];
  let i = 0;
  for (const ch of token) {
    while (i < lower.length && lower[i] !== ch) i++;
    if (i >= lower.length) return null;
    indices.push(i++);
  }
  const first = indices[0];
  if (first > 0 && /[a-z0-9]/.test(lower[first - 1])) return null;
  return { score: 20, indices };
}

function range(from, to) {
  return Array.from({ length: to - from }, (_, i) => from + i);
}

function escape(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchTemplate(template, tokens) {
  const groupWords = words(template.group);
  let score = 0;
  const indices = new Set();
  for (const token of tokens) {
    const named = nameMatch(template.name, token);
    let best = named?.score ?? 0;
    if (!named) {
      if (groupWords.some((w) => w.startsWith(token)) || template.group.toLowerCase().includes(token)) best = 40;
      else if (template.kind.startsWith(token)) best = 30;
    }
    const loose = best ? null : looseMatch(template.name, token);
    if (!best && !loose) return null;
    score += best || loose.score;
    (named || loose)?.indices.forEach((i) => indices.add(i));
  }
  return { ...template, score, indices: [...indices].sort((a, b) => a - b) };
}

/** Ranked matches for a query; an empty query returns every template unranked. */
export function searchTemplates(query, list = templates) {
  const tokens = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!tokens.length) return list.map((t) => ({ ...t, score: 0, indices: [] }));
  return list
    .map((t, order) => {
      const match = matchTemplate(t, tokens);
      return match && { ...match, order };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score || a.order - b.order);
}

/** Remainder that completes the query to a template name, or "". */
export function completeTemplate(query, results) {
  if (!query || /\s$/.test(query)) return "";
  const lower = query.toLowerCase();
  const hit = results.find((t) => t.name.toLowerCase().startsWith(lower));
  return hit ? hit.name.slice(query.length) : "";
}

/** Splits a name into plain and highlighted runs for rendering. */
export function highlightRuns(name, indices) {
  const marked = new Set(indices);
  const runs = [];
  for (let i = 0; i < name.length; i++) {
    const hit = marked.has(i);
    const last = runs[runs.length - 1];
    if (last && last.hit === hit) last.text += name[i];
    else runs.push({ text: name[i], hit });
  }
  return runs;
}
