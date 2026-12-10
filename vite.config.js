import { copyFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vite";

// GitHub Pages only knows real files, so opening or refreshing an app page
// such as /kinet/templates would 404. A copy of the app as 404.html makes
// GitHub serve the app for any path; the app then reads the address itself
// (see src/router.js).
const pagesFallback = () => ({
  name: "pages-404-fallback",
  apply: "build",
  writeBundle(options) {
    const out = options.dir || resolve("dist");
    copyFileSync(resolve(out, "index.html"), resolve(out, "404.html"));
  },
});

// GitHub Pages serves the site from /kinet/; local dev stays at the root.
export default defineConfig(({ command, isPreview }) => ({
  base: command === "build" || isPreview ? "/kinet/" : "/",
  plugins: [pagesFallback()],
}));
