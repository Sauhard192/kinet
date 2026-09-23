import React from "react";
const paths = {
  undo: "M9 5 4 10l5 5 M4 10h9a6 6 0 0 1 0 12",
  redo: "m15 5 5 5-5 5 M20 10h-9a6 6 0 0 0 0 12",
  folder: "M3 6h7l2 3h9v11H3Z",
  sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5",
  play: "m9 5 11 7-11 7Z",
  pause: "M8 5v14M16 5v14",
  restart: "M5 5v14M19 5 8 12l11 7Z",
  chevron: "m7 10 5 5 5-5",
  close: "m6 6 12 12M6 18 18 6",
  download: "M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5",
  image: "M3 3h18v18H3Z M3 17l6-6 4 4 3-3 5 5 M15 7h.01",
  grid: "M3 3h7v7H3Zm11 0h7v7h-7ZM3 14h7v7H3Zm11 0h7v7h-7Z",
  sliders: "M4 6h16M4 18h16M8 3v6m8 6v6",
  trash: "M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7",
  plus: "M12 5v14M5 12h14",
  check: "m5 12 4 4L19 6",
  help: "M9 8a3 3 0 1 1 5 2c-2 1-2 2-2 4M12 18h.01",
  maximize: "M9 3H3v6m12-6h6v6M3 15v6h6m6 0h6v-6",
  save: "M5 3h12l4 4v14H3V3Zm2 0v6h10V3M7 21v-8h10v8",
};
export default function Icon({ name, size = "var(--icon-size-default)" }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="var(--icon-stroke-width)"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name] || paths.grid} />
    </svg>
  );
}
export function IconButton({ name, label, ...props }) {
  return (
    <button className="icon-button" title={label} aria-label={label} {...props}>
      <Icon name={name} />
    </button>
  );
}
