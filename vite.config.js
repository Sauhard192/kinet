import { defineConfig } from "vite";

// GitHub Pages serves the site from /kinet/; local dev stays at the root.
export default defineConfig(({ command, isPreview }) => ({
  base: command === "build" || isPreview ? "/kinet/" : "/",
}));
