import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  return (
    await Promise.all(
      entries.map((e) =>
        e.isDirectory() ? walk(join(dir, e.name)) : join(dir, e.name),
      ),
    )
  ).flat();
}
const files = (await walk("src")).filter((p) => /\.(css|jsx|js)$/.test(p));
const sources = await Promise.all(
  files.map(async (path) => ({ path, text: await readFile(path, "utf8") })),
);
const definitions = new Map();
const used = new Set();
const errors = [];
for (const { path, text } of sources) {
  for (const m of text.matchAll(/(?<![\w-])(--[\w-]+)\s*:/g)) definitions.set(m[1], path);
  for (const m of text.matchAll(
    /(?:var\(\s*|getPropertyValue\(["'])(--[\w-]+)/g,
  ))
    used.add(m[1]);
  if (!path.endsWith(".css") || path.endsWith("tokens.css")) continue;
  const css = text
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/@font-face\s*\{[^}]*\}/g, "");
  for (const line of css.split("\n")) {
    if (/#[\da-f]{3,8}\b|(?:rgb|hsl)a?\(/i.test(line))
      errors.push(`${path}: raw color: ${line.trim()}`);
    if (
      /^\s*(?:padding(?:-[\w-]+)?|margin(?:-[\w-]+)?|gap|row-gap|column-gap):.*\b\d+(?:\.\d+)?(?:px|rem|em)\b/.test(
        line,
      )
    )
      errors.push(`${path}: raw spacing: ${line.trim()}`);
    if (
      /^\s*(?:font-size|font-weight|font-family|line-height|letter-spacing|border-radius|box-shadow|opacity|z-index):/.test(
        line,
      ) &&
      !/var\(|:\s*(?:0|none|inherit|normal|auto)\s*;/.test(line)
    )
      errors.push(`${path}: raw style: ${line.trim()}`);
    if (/\b\d+(?:\.\d+)?m?s\b/.test(line))
      errors.push(`${path}: raw duration: ${line.trim()}`);
  }
}
for (const name of used)
  if (!definitions.has(name)) errors.push(`Undefined token: ${name}`);
// Palette shades (--brand-500 etc.) are defined as full scales up front, so
// unused steps are expected there; every other token must be used.
const PALETTE_SHADE = /^--(?:neutral|brand|red|amber|green|pink)-\d+$/;
for (const name of definitions.keys())
  if (!used.has(name) && !PALETTE_SHADE.test(name))
    errors.push(`Unused token: ${name}`);
if (errors.length) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
} else
  console.log(
    `Token audit passed: ${definitions.size} defined and referenced tokens; no raw UI colors, spacing, typography, radii, shadows, opacity, layers, or durations. See STYLE_TOKENS.md for structural/artwork exceptions.`,
  );
