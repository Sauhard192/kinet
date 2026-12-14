import Button from "./Button.jsx";
import React from "react";
// Icons without a supplied equivalent retain their existing artwork.
const paths = {
  sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5",
  maximize: "M9 3H3v6m12-6h6v6M3 15v6h6m6 0h6v-6",
};
const assets = {
  alert: "alert.svg",
  edit: "edit.svg",
  copy: "copy.svg",
  trash: "trash.svg",
  heart: "heart.svg",
  heartFilled: "heart-filled.svg",
  dotsHorizontal: "more.svg",
  save: "save.svg",
  check: "check.svg",
  selectionCheck: "selection-check.svg",
  image: "image.svg",
  grid: "grid.svg",
  gridFilled: "grid-filled.svg",
  sliders: "sliders.svg",
  slidersFilled: "sliders-filled.svg",
  drag: "drag.svg",
  undo: "undo.svg",
  redo: "redo.svg",
  reset: "reset.svg",
  folder: "folder.svg",
  home: "home.svg",
  play: "play.svg",
  pause: "pause.svg",
  restart: "restart.svg",
  chevron: "chevron-down.svg",
  chevronUp: "chevron-up.svg",
  close: "close.svg",
  export: "export.svg",
  download: "export.svg",
  plus: "plus.svg",
  plusSquare: "plus-square.svg",
  minus: "minus.svg",
  help: "help.svg",
  search: "search.svg",
};

export default function Icon({ name, size = "var(--icon-size-default)" }) {
  if (assets[name]) {
    const source = `url("${import.meta.env.BASE_URL}assets/icons/${assets[name]}")`;
    return (
      <span
        className="ui-icon"
        aria-hidden="true"
        style={{ width: size, height: size, maskImage: source, WebkitMaskImage: source }}
      />
    );
  }
  return (
    <svg
      className="ui-icon-fallback"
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
      <path d={paths[name] || ""} />
    </svg>
  );
}
export function IconButton({ name, label, className = "", iconSize = "var(--icon-size-default)", ...props }) {
  return (
    <Button className={`icon-button ${className}`} title={label} aria-label={label} {...props}>
      <Icon name={name} size={iconSize} />
    </Button>
  );
}
